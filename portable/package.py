"""Build a relocatable Windows x64 ZIP from an already-built dist directory."""

import argparse
import hashlib
import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
portable = root / "portable"


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--output", required=True, type=Path)
    args = cli.parse_args()
    output = args.output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    assert not output.exists(), "output already exists"
    go = shutil.which("go")
    if not go:
        cli.error("Install Go 1.24 or later to build the launcher.")
    dist = root / "dist"
    assert (dist / "index.html").is_file(), "run pnpm build first"
    assert (dist / "toolchain/clang.wasm").is_file(), "missing bundled compiler"
    assert (dist / "toolchain/lld.wasm").is_file() and (dist / "toolchain/sysroot.tar").is_file()
    assert any(p.suffix == ".js" for p in (dist / "assets").iterdir())
    goroot = Path(subprocess.check_output([go, "env", "GOROOT"], text=True).strip())
    env = {**os.environ, "CGO_ENABLED": "0", "GOOS": "windows", "GOARCH": "amd64"}
    with tempfile.TemporaryDirectory(prefix="devcpp-launcher-") as temp:
        exe = Path(temp) / "DevCppLocal.exe"
        subprocess.run(
            [go, "build", "-trimpath", "-buildvcs=false", "-ldflags=-s -w", "-o", str(exe), "."],
            cwd=portable, env=env, check=True,
        )
        top = "DevCpp-Web-Portable"
        with zipfile.ZipFile(output, "x", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for filename, path in [
                ("DevCppLocal.exe", exe),
                ("Start-DevCpp.cmd", portable / "Start-DevCpp.cmd"),
                ("README-zh_CN.txt", portable / "README-zh_CN.txt"),
                ("LICENSE", root / "LICENSE"),
                ("THIRD_PARTY_NOTICES.md", root / "THIRD_PARTY_NOTICES.md"),
                ("www/licenses/Go-LICENSE.txt", goroot / "LICENSE"),
            ]:
                archive.write(path, f"{top}/{filename}")
            for path in sorted(dist.rglob("*")):
                if (
                    path.is_file() and not path.is_symlink()
                    and path.suffix not in {".gz", ".map"} and path.name not in {"_headers", ".gitkeep"}
                ):
                    archive.write(path, f"{top}/www/{path.relative_to(dist).as_posix()}")
    with output.open("rb") as f:
        sha = hashlib.file_digest(f, "sha256").hexdigest()
    output.with_suffix(output.suffix + ".sha256").write_text(
        f"{sha}  {output.name}\n", encoding="ascii", newline="\n"
    )
    print(f"{output.name} {output.stat().st_size} bytes sha256={sha}")


if __name__ == "__main__":
    main()
