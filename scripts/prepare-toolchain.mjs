import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
const target = new URL("public/toolchain/", root);
await mkdir(target, { recursive: true });
const files = ["clang.js", "clang.wasm", "lld.js", "lld.wasm", "sysroot.tar"];
const manifest = { package: "browsercc@0.1.1", files: [] };
for (const name of files) {
  const source = new URL("node_modules/browsercc/dist/" + name, root);
  const data = await readFile(source);
  await copyFile(source, new URL(name, target));
  manifest.files.push({
    name,
    bytes: data.length,
    sha256: createHash("sha256").update(data).digest("hex"),
  });
}
await writeFile(
  new URL("manifest.json", target),
  JSON.stringify(manifest, null, 2),
);
console.log(
  "Prepared same-origin Clang/LLD + WASI sysroot: " + fileURLToPath(target),
);
