import type { Diagnostic, SourceFile, Settings } from "../types";
export function shortenCompilerPaths(output: string): string {
  // Only strip the compiler's virtual workspace prefix, preserving relative
  // directories, diagnostic positions and source excerpts verbatim.
  return output.replace(
    /(^|^- 输出文件名: |^In file included from |^\s+from )\/workspace\//gm,
    "$1",
  );
}

export function parseDiagnostics(output: string): Diagnostic[] {
  return output.split(/\r?\n/).flatMap((line) => {
    const match = line.match(
      /^(.+?):(\d+):(\d+):\s+(fatal error|error|warning|note):\s+(.*)$/,
    );
    return match
      ? [
          {
            file: match[1].replace(/^\/workspace\//, ""),
            line: +match[2],
            column: +match[3],
            severity: match[4],
            message: match[5],
          },
        ]
      : [];
  });
}
export function artifactKey(
  file: SourceFile,
  files: SourceFile[],
  settings: Settings,
): string {
  return JSON.stringify([
    file.id,
    file.name,
    file.content,
    files
      .map((f) => [f.name, f.content])
      .sort((a, b) => a[0].localeCompare(b[0])),
    settings.cStandard,
    settings.cppStandard,
  ]);
}
export function validFileName(name: string): boolean {
  return (
    !!name.trim() &&
    !/[<>:"|?*\x00-\x1f]/.test(name) &&
    !name.startsWith("/") &&
    !name.includes("\\") &&
    name.split("/").every((p) => p !== "." && p !== ".." && p !== "")
  );
}
