import { describe, it, expect } from "vitest";
import {
  artifactKey,
  parseDiagnostics,
  shortenCompilerPaths,
  validFileName,
} from "../../src/compiler/diagnostics";
import {
  enqueueInput,
  endInput,
  createInputBuffer,
  INPUT_CAPACITY,
} from "../../src/runtime/input";
import { defaultSettings } from "../../src/types";
describe("Clang diagnostics", () => {
  it("shortens virtual compiler paths while preserving source excerpts and diagnostic locations", () => {
    const raw = '/workspace/目录/例子.c:12:9: error: expected expression\n 12 | const char *p="/workspace/keep";\n- 输出文件名: /workspace/program.wasm\n';
    expect(shortenCompilerPaths(raw)).toBe('目录/例子.c:12:9: error: expected expression\n 12 | const char *p="/workspace/keep";\n- 输出文件名: program.wasm\n');
    expect(parseDiagnostics(shortenCompilerPaths(raw))).toEqual(parseDiagnostics(raw));
  });
  it("parses Unicode paths and warnings without treating source excerpts as diagnostics", () => {
    expect(
      parseDiagnostics(
        "/workspace/目录/例子.c:12:9: error: expected expression\n  x = ;\n/workspace/test.cpp:4:2: warning: unused variable [-Wunused-variable]",
      ),
    ).toEqual([
      {
        file: "目录/例子.c",
        line: 12,
        column: 9,
        severity: "error",
        message: "expected expression",
      },
      {
        file: "test.cpp",
        line: 4,
        column: 2,
        severity: "warning",
        message: "unused variable [-Wunused-variable]",
      },
    ]);
  });
  it("invalidates artifacts after a header or compiler standard changes", () => {
    const file = {
        id: "1",
        name: "main.cpp",
        content: '#include "test.h"',
        savedContent: "",
      },
      header = {
        id: "2",
        name: "test.h",
        content: "int n=1;",
        savedContent: "",
      };
    const key = artifactKey(file, [file, header], defaultSettings);
    expect(
      artifactKey(
        file,
        [file, { ...header, content: "int n=2;" }],
        defaultSettings,
      ),
    ).not.toBe(key);
    expect(
      artifactKey(file, [file, header], {
        ...defaultSettings,
        cppStandard: "c++20",
      }),
    ).not.toBe(key);
    expect(
      artifactKey(file, [file, header], { ...defaultSettings, fontSize: 20 }),
    ).toBe(key);
  });
  it("allows relative Unicode headers and rejects traversal and absolute paths", () => {
    for (const name of ["main.c", "目录/头文件.h"])
      expect(validFileName(name)).toBe(true);
    for (const name of [
      "../x.c",
      "/x.c",
      "C:\\x.c",
      "a//b.c",
      "a/./b.h",
      "a/../b.h",
    ])
      expect(validFileName(name)).toBe(false);
  });
});
describe("shared stdin ring", () => {
  it("handles UTF-8 and wraparound while respecting unread bytes", () => {
    const buffer = createInputBuffer(),
      head = new Int32Array(buffer, 0, 4),
      bytes = new Uint8Array(buffer, 16);
    Atomics.store(head, 0, INPUT_CAPACITY - 2);
    Atomics.store(head, 1, INPUT_CAPACITY - 2);
    expect(enqueueInput(buffer, "你好\n")).toBe(true);
    const value = new Uint8Array(7);
    for (let i = 0; i < 7; i++)
      value[i] = bytes[(INPUT_CAPACITY - 2 + i) % INPUT_CAPACITY];
    expect(new TextDecoder().decode(value)).toBe("你好\n");
    expect(Atomics.load(head, 0) - Atomics.load(head, 1)).toBe(7);
    expect(enqueueInput(buffer, "x".repeat(INPUT_CAPACITY))).toBe(false);
    endInput(buffer);
    expect(Atomics.load(head, 2)).toBe(1);
  });
});
