import type { CompileRequest, CompileResult } from "../types";
export class CompilerClient {
  private worker?: Worker;
  private reject?: (error: Error) => void;
  async compile(
    job: CompileRequest,
    progress: (s: string) => void,
    timeout: number,
  ): Promise<CompileResult> {
    this.worker ??= new Worker(
      new URL("../workers/compiler.worker.ts", import.meta.url),
      { type: "module" },
    );
    const worker = this.worker;
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout>;
      let compiling = false;
      const arm = () => {
        clearTimeout(timer);
        timer = setTimeout(
          () => this.cancel("编译超时，已停止编译器。"),
          timeout * 1000,
        );
      };
      this.reject = (e) => {
        clearTimeout(timer);
        reject(e);
      };
      arm();
      worker.onmessage = ({ data }) => {
        if (data.type === "progress") {
          progress(data.message);
          if (!compiling) arm();
          if (data.message === "解析编译选项…") compiling = true;
        }
        if (data.type === "result") {
          clearTimeout(timer);
          this.reject = undefined;
          resolve(data.result);
        }
        if (data.type === "error") {
          clearTimeout(timer);
          this.reject = undefined;
          reject(new Error(data.message));
          this.worker?.terminate();
          this.worker = undefined;
        }
      };
      worker.onerror = (e) => {
        this.cancel(e.message || "编译 Worker 异常退出");
      };
      worker.postMessage(job);
    });
  }
  cancel(reason = "编译已取消。") {
    this.worker?.terminate();
    this.worker = undefined;
    this.reject?.(new Error(reason));
    this.reject = undefined;
  }
}
