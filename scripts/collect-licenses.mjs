import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
const root = new URL("../", import.meta.url),
  target = new URL("licenses/", root);
await mkdir(target, { recursive: true });
const components = [
  ["react", "LICENSE"],
  ["react-dom", "LICENSE"],
  ["monaco-editor", "LICENSE"],
  ["monaco-editor", "ThirdPartyNotices.txt"],
  ["@xterm/xterm", "LICENSE"],
  ["@xterm/addon-fit", "LICENSE"],
  ["@bjorn3/browser_wasi_shim", "LICENSE-MIT"],
  ["@bjorn3/browser_wasi_shim", "LICENSE-APACHE"],
  ["browsercc", "LICENSE"],
];
for (const [name, file] of components)
  await copyFile(
    new URL("node_modules/" + name + "/" + file, root),
    new URL(name.replaceAll("/", "-").replace("@", "") + "-" + file, target),
  );
const upstream = [
  [
    "LLVM-LICENSE.txt",
    "https://raw.githubusercontent.com/llvm/llvm-project/llvmorg-20.1.2/llvm/LICENSE.TXT",
  ],
  [
    "libcxx-LICENSE.txt",
    "https://raw.githubusercontent.com/llvm/llvm-project/llvmorg-20.1.2/libcxx/LICENSE.TXT",
  ],
  [
    "compiler-rt-LICENSE.txt",
    "https://raw.githubusercontent.com/llvm/llvm-project/llvmorg-20.1.2/compiler-rt/LICENSE.TXT",
  ],
  [
    "wasi-libc-LICENSE.txt",
    "https://raw.githubusercontent.com/WebAssembly/wasi-libc/wasi-sdk-25/LICENSE",
  ],
  [
    "Emscripten-LICENSE.txt",
    "https://raw.githubusercontent.com/emscripten-core/emscripten/4.0.7/LICENSE",
  ],
];
for (const [file, url] of upstream) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url + " " + response.status);
  await writeFile(new URL(file, target), await response.text());
}
await mkdir(new URL("public/licenses/", root), { recursive: true });
const { readdir } = await import("node:fs/promises");
for (const file of await readdir(target))
  await copyFile(
    new URL(file, target),
    new URL("public/licenses/" + file, root),
  );
console.log("Dependency and toolchain licenses collected.");
