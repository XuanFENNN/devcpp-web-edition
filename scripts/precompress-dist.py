"""Prepare pre-compressed production resources without adding any private files."""

import gzip
import shutil
from pathlib import Path

dist = Path(__file__).resolve().parents[1] / "dist"
if not (dist / "index.html").is_file() or not (dist / "toolchain" / "clang.wasm").is_file():
    raise SystemExit("Build dist before compressing it.")

bulk = 0
compressed = 0
for path in sorted(dist.rglob("*")):
    if not path.is_file() or path.suffix not in {".js", ".css", ".wasm", ".tar"}:
        continue
    size = path.stat().st_size
    if size < 1024:
        continue
    target = path.with_name(path.name + ".gz")
    with target.open("wb") as raw, path.open("rb") as source:
        with gzip.GzipFile(filename="", mode="wb", fileobj=raw, compresslevel=6, mtime=0) as out:
            shutil.copyfileobj(source, out, 1024 * 1024)
    bulk += size
    compressed += target.stat().st_size
print(f"Static gzip: {bulk / 2**20:.1f} -> {compressed / 2**20:.1f} MiB")
