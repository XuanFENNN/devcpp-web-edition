import { WASI, Fd, ConsoleStdout, wasi } from "@bjorn3/browser_wasi_shim";
import { INPUT_CAPACITY } from "../runtime/input";
const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = async ({ data }) => {
  const { module, input, outputLimitKB, name } = data;
  const header = new Int32Array(input, 0, 4),
    bytes = new Uint8Array(input, 16);
  let total = 0,
    batchBytes = 0,
    batch: Uint8Array[] = [];
  let last = performance.now();
  const flush = () => {
    if (batchBytes) {
      const data = new Uint8Array(batchBytes);
      let off = 0;
      for (const b of batch) {
        data.set(b, off);
        off += b.length;
      }
      scope.postMessage({ type: "output", data }, [data.buffer]);
      batch = [];
      batchBytes = 0;
      last = performance.now();
    }
  };
  class Stdin extends Fd {
    fd_fdstat_get() {
      const stat = new wasi.Fdstat(wasi.FILETYPE_CHARACTER_DEVICE, 0);
      stat.fs_rights_base = BigInt(wasi.RIGHTS_FD_READ);
      return { ret: 0, fdstat: stat };
    }
    fd_read(size: number) {
      if (size === 0) return { ret: 0, data: new Uint8Array() };
      for (;;) {
        const sequence = Atomics.load(header, 3);
        const read = Atomics.load(header, 1),
          write = Atomics.load(header, 0);
        if (write > read) {
          const count = Math.min(size, write - read);
          const result = new Uint8Array(count);
          for (let i = 0; i < count; i++)
            result[i] = bytes[(read + i) % INPUT_CAPACITY];
          Atomics.store(header, 1, read + count);
          return { ret: 0, data: result };
        }
        if (Atomics.load(header, 2)) return { ret: 0, data: new Uint8Array() };
        flush();
        scope.postMessage({ type: "waiting" });
        Atomics.wait(header, 3, sequence);
        scope.postMessage({ type: "resumed" });
      }
    }
  }
  const stdout = new ConsoleStdout((chunk: Uint8Array) => {
    total += chunk.length;
    if (total > outputLimitKB * 1024)
      throw new Error(
        "程序输出超过 " + outputLimitKB + " KB 限制，已停止执行。",
      );
    batch.push(chunk.slice());
    batchBytes += chunk.length;
    if (
      batchBytes >= 8192 ||
      performance.now() - last > 12 ||
      total === chunk.length
    )
      flush();
  });
  let start = 0;
  try {
    const wasiRuntime = new WASI([name], [], [new Stdin(), stdout, stdout]);
    const instance = await WebAssembly.instantiate(module, {
      wasi_snapshot_preview1: wasiRuntime.wasiImport,
    });
    start = performance.now();
    const code = wasiRuntime.start(
      instance as unknown as Parameters<WASI["start"]>[0],
    );
    flush();
    scope.postMessage({
      type: "exit",
      code,
      elapsed: (performance.now() - start) / 1000,
    });
  } catch (error) {
    flush();
    scope.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
      elapsed: start ? (performance.now() - start) / 1000 : 0,
    });
  }
};
