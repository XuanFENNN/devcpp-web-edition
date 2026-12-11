import type { CompileRequest } from "../types";
type EmscriptenModule = { FS: any; callMain: (args: string[]) => number };
type Factory = (options: any) => Promise<EmscriptenModule>;
const scope = self as unknown as DedicatedWorkerGlobalScope;
let resources:
  | Promise<{
      clang: Factory;
      lld: Factory;
      clangWasm: Uint8Array;
      lldWasm: Uint8Array;
      sysroot: Uint8Array;
    }>
  | undefined;
const progress = (message: string) =>
  scope.postMessage({ type: "progress", message });
async function cachedFetch(name: string): Promise<Uint8Array> {
  const url = new URL("/toolchain/" + name, scope.location.origin).href;
  const cache = await caches.open("devcpp-toolchain-browsercc-0.1.1");
  const cached = await cache.match(url);
  if (cached) {
    progress("从缓存加载 " + name);
    return new Uint8Array(await cached.arrayBuffer());
  }
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(
      "工具链加载失败：" + name + " (HTTP " + response.status + ")",
    );
  const total = Number(response.headers.get("content-length"));
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  let last = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (loaded - last > 1024 * 1024 || loaded === total) {
      last = loaded;
      progress(
        "加载 " +
          name +
          " " +
          (loaded / 1048576).toFixed(1) +
          " / " +
          (total / 1048576).toFixed(1) +
          " MB",
      );
    }
  }
  const result = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    await cache.put(
      url,
      new Response(result, {
        headers: {
          "Content-Type": name.endsWith(".wasm")
            ? "application/wasm"
            : "application/octet-stream",
        },
      }),
    );
  } catch {
    /* Compilation still works if cache quota is full. */
  }
  return result;
}
async function load() {
  resources ??= (async () => {
    const base = scope.location.origin + "/toolchain/";
    const [clang, lld, clangWasm, lldWasm, sysroot] = await Promise.all([
      import(/* @vite-ignore */ base + "clang.js"),
      import(/* @vite-ignore */ base + "lld.js"),
      cachedFetch("clang.wasm"),
      cachedFetch("lld.wasm"),
      cachedFetch("sysroot.tar"),
    ]);
    return {
      clang: clang.default,
      lld: lld.default,
      clangWasm,
      lldWasm,
      sysroot,
    };
  })();
  return resources;
}
function populate(module: EmscriptenModule, tar: Uint8Array) {
  const decoder = new TextDecoder();
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    const name = decoder.decode(header.subarray(0, 100)).replace(/\0.*$/, "");
    if (!name) break;
    const size =
      parseInt(
        decoder.decode(header.subarray(124, 136)).replace(/\0.*$/, "").trim(),
        8,
      ) || 0;
    if (!name.endsWith("/")) {
      module.FS.mkdirTree("/" + name.split("/").slice(0, -1).join("/"));
      module.FS.writeFile(
        "/" + name,
        tar.subarray(offset + 512, offset + 512 + size),
      );
    }
    offset += 512 + Math.ceil(size / 512) * 512;
  }
}
function addSources(module: EmscriptenModule, job: CompileRequest) {
  module.FS.mkdirTree("/workspace");
  for (const [name, content] of Object.entries({
    ...job.files,
    [job.fileName]: job.source,
  })) {
    if (name.startsWith("/") || name.split("/").includes(".."))
      throw new Error("无效文件路径");
    module.FS.mkdirTree("/workspace/" + name.split("/").slice(0, -1).join("/"));
    module.FS.writeFile("/workspace/" + name, content);
  }
}
scope.onmessage = async ({ data: job }: MessageEvent<CompileRequest>) => {
  try {
    const bytes = Object.values(job.files).reduce(
      (sum, s) => sum + new TextEncoder().encode(s).length,
      0,
    );
    if (bytes > 5 * 1024 * 1024)
      throw new Error("工作区源文件超过 5 MB 限制。");
    const tools = await load();
    const start = performance.now();
    let output = "";
    let driverOutput = "";
    const options = (
      wasmBinary: Uint8Array,
      printErr: (s: string) => void,
    ) => ({ wasmBinary, printErr, print: printErr, noInitialRun: true });
    progress("解析编译选项…");
    const program = job.fileName.endsWith(".c") ? "clang" : "clang++";
    const driver = await tools.clang({
      ...options(tools.clangWasm, (s) => (driverOutput += s + "\n")),
      thisProgram: program,
    });
    driver.FS.mkdirTree("/lib/wasm32-wasi");
    driver.FS.mkdirTree("/include/c++/v1");
    driver.FS.writeFile("/lib/wasm32-wasi/crt1-command.o", new Uint8Array());
    driver.FS.writeFile("/lib/wasm32-wasi/crt1-reactor.o", new Uint8Array());
    addSources(driver, job);
    const flags = [
      "-x",
      job.fileName.endsWith(".c") ? "c" : "c++",
      "-std=" + job.standard,
      "-O0",
      "-Wall",
      "-Wextra",
      "-fno-color-diagnostics",
      "-fno-exceptions",
      "-I/workspace",
      "-Wl,--max-memory=134217728",
      "-o",
      "/workspace/program.wasm",
    ];
    const driverCode = driver.callMain([
      "/workspace/" + job.fileName,
      ...flags,
      "-###",
    ]);
    if (driverCode !== 0) throw new Error(driverOutput);
    const invocation = (key: string) => {
      const line = driverOutput
        .split("\n")
        .find((l) => l.includes('"' + key + '"'));
      if (!line) throw new Error("无法解析 Clang 工具链调用：" + driverOutput);
      const args = [...line.matchAll(/"([^"]*)"/g)].map((m) => m[1]).slice(1);
      return { args, path: args[args.indexOf("-o") + 1] };
    };
    const cc = invocation("-cc1");
    const ldLine = driverOutput.split("\n").find((l) => l.includes("wasm-ld"));
    if (!ldLine) throw new Error("找不到 wasm-ld 链接命令：" + driverOutput);
    const ldArgs = [...ldLine.matchAll(/"([^"]*)"/g)].map((m) => m[1]).slice(1);
    const err = (s: string) => {
      if (output.length < 1024 * 1024) output += s + "\n";
    };
    progress("Clang 正在编译 " + job.fileName + "…");
    const clang = await tools.clang({
      ...options(tools.clangWasm, err),
      thisProgram: program,
    });
    populate(clang, tools.sysroot);
    addSources(clang, job);
    const code = clang.callMain(cc.args);
    if (code !== 0) {
      scope.postMessage({
        type: "result",
        result: {
          module: null,
          output,
          elapsed: (performance.now() - start) / 1000,
        },
      });
      return;
    }
    const object = clang.FS.readFile(cc.path);
    progress("LLD 正在链接 WASI 标准库…");
    const lld = await tools.lld({
      ...options(tools.lldWasm, err),
      thisProgram: "wasm-ld",
    });
    populate(lld, tools.sysroot);
    lld.FS.mkdirTree("/workspace");
    lld.FS.mkdirTree(cc.path.split("/").slice(0, -1).join("/"));
    lld.FS.writeFile(cc.path, object);
    if (lld.callMain(ldArgs) !== 0) {
      scope.postMessage({
        type: "result",
        result: {
          module: null,
          output,
          elapsed: (performance.now() - start) / 1000,
        },
      });
      return;
    }
    const wasm = lld.FS.readFile("/workspace/program.wasm");
    const module = await WebAssembly.compile(wasm);
    scope.postMessage({
      type: "result",
      result: {
        module,
        output,
        binarySize: wasm.byteLength,
        elapsed: (performance.now() - start) / 1000,
      },
    });
  } catch (error) {
    scope.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
