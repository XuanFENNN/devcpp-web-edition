export interface SourceFile {
  id: string;
  name: string;
  content: string;
  savedContent: string;
}
export interface Settings {
  cStandard: string;
  cppStandard: string;
  fontSize: number;
  tabSize: number;
  insertSpaces: boolean;
  consoleTheme: "win10" | "win11";
  username: string;
  directory: string;
  runLimitSeconds: number;
  compileLimitSeconds: number;
  outputLimitKB: number;
}
export const defaultSettings: Settings = {
  cStandard: "c17",
  cppStandard: "c++17",
  fontSize: 15,
  tabSize: 4,
  insertSpaces: true,
  consoleTheme: "win10",
  username: "stu",
  directory: "Desktop",
  runLimitSeconds: 30,
  compileLimitSeconds: 90,
  outputLimitKB: 1024,
};
export interface Diagnostic {
  file: string;
  line: number;
  column: number;
  severity: string;
  message: string;
}
export interface CompileRequest {
  fileName: string;
  source: string;
  files: Record<string, string>;
  standard: string;
}
export interface CompileResult {
  module: WebAssembly.Module | null;
  output: string;
  elapsed: number;
  binarySize?: number;
}
export interface RuntimeEvent {
  type: "output" | "exit" | "error" | "waiting" | "resumed";
  data?: Uint8Array;
  code?: number;
  elapsed?: number;
  message?: string;
}
