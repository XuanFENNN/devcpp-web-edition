import { test, expect } from "@playwright/test";
import {
  openIDE,
  importSource,
  compileRun,
  output,
  enter,
  exited,
} from "./helpers";
import { examples } from "../../src/examples";
test("real C/C++ standard library and input acceptance suite", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openIDE(page);
  const cases = [
    {
      name: "hello.c",
      source: '#include <stdio.h>\nint main(void){puts("C Hello World");}',
      expected: "C Hello World",
    },
    {
      name: "hello.cpp",
      source:
        '#include <iostream>\nint main(){std::cout<<"C++ Hello World"<<std::endl;}',
      expected: "C++ Hello World",
    },
    {
      name: "cin.cpp",
      source:
        '#include <iostream>\nint main(){int a,b;std::cout<<"First: ";std::cin>>a;std::cout<<"Second: ";std::cin>>b;std::cout<<a*b<<std::endl;}',
      prompt: "First:",
      input: ["6", "7"],
      expected: "42",
    },
    {
      name: "getline.cpp",
      source:
        '#include <iostream>\n#include <string>\nint main(){std::string s;std::cout<<"Name: ";std::getline(std::cin,s);std::cout<<"Hello "<<s<<std::endl;}',
      prompt: "Name:",
      input: ["Ada Lovelace"],
      expected: "Hello Ada Lovelace",
    },
    {
      name: "text.c",
      source:
        '#include <stdio.h>\nint main(void){char s[100];printf("Text: ");fflush(stdout);fgets(s,100,stdin);printf("Line=%s",s);int c=getchar();fprintf(stderr,"Char=%c\\n",c);puts("done");}',
      prompt: "Text:",
      input: ["with spaces", "Q"],
      expected: "Char=Q",
    },
    {
      name: "recursive.c",
      source:
        '#include <stdio.h>\nlong f(int n){return n<2?1:n*f(n-1);}\nint main(void){printf("factorial=%ld\\n",f(10));}',
      expected: "factorial=3628800",
    },
    {
      name: "math.c",
      source:
        '#include <stdio.h>\n#include <math.h>\nint main(void){volatile double x=81;printf("sqrt=%.0f sin=%.0f\\n",sqrt(x),sin(0));}',
      expected: "sqrt=9 sin=0",
    },
    {
      name: "中文.c",
      source:
        '#include <stdio.h>\nint main(void){puts("你好，世界！Hello 中文");}',
      expected: "你好，世界！Hello 中文",
    },
    {
      name: "vector.cpp",
      source: examples["C++ STL 排序"].content,
      prompt: undefined,
      input: ["9 3 7 1 8 2 6 4 10 5"],
      expected: "1 2 3 4 5 6 7 8 9 10",
    },
    {
      name: "selection.c",
      source: examples["选择排序（截图示例）"].content,
      input: ["9 3 7 1 8 2 6 4 10 5"],
      expected: "1 2 3 4 5 6 7 8 9 10",
    },
    {
      name: "changed.c",
      source: examples["选择排序（截图示例）"].content
        .replaceAll("10", "5")
        .replace("i < 9", "i < 4"),
      input: ["22 -4 15 8 0"],
      expected: "-4 0 8 15 22",
    },
    {
      name: "descending.c",
      source: examples["选择排序（截图示例）"].content.replace(
        "a[j] < a[k]",
        "a[j] > a[k]",
      ),
      input: ["10 3 7 1 8 2 6 4 9 5"],
      expected: "10 9 8 7 6 5 4 3 2 1",
    },
    {
      name: "memory.c",
      source:
        '#include <stdlib.h>\n#include <stdio.h>\nint main(void){void *p=malloc(200u*1024u*1024u);puts(p?"unexpected":"memory limited");free(p);}',
      expected: "memory limited",
    },
  ];
  for (const c of cases) {
    await test.step(c.name, async () => {
      await importSource(page, c.name, c.source);
      await compileRun(page);
      if (c.prompt) await expect(output(page)).toContainText(c.prompt);
      for (const input of c.input || []) await enter(page, input);
      await expect(output(page)).toContainText(c.expected);
      await exited(page);
      await page
        .getByRole("button", { name: "关闭控制台", exact: true })
        .click();
    });
  }
  await test.step("custom header", async () => {
    await importSource(page, "custom.h", "#define ANSWER 137\n");
    await importSource(
      page,
      "header.c",
      '#include <stdio.h>\n#include "custom.h"\nint main(void){printf("header=%d\\n",ANSWER);}',
    );
    await compileRun(page);
    await expect(output(page)).toContainText("header=137");
    await exited(page);
    await page.getByRole("button", { name: "关闭控制台", exact: true }).click();
  });
  await test.step("EOF", async () => {
    await importSource(
      page,
      "eof.c",
      '#include <stdio.h>\nint main(void){int c,n=0;while((c=getchar())!=EOF)n++;printf("bytes=%d\\n",n);}',
    );
    await compileRun(page);
    await enter(page, "abc");
    await page.keyboard.press("Control+d");
    await expect(output(page)).toContainText("bytes=4");
    await exited(page);
    await page.getByRole("button", { name: "关闭控制台", exact: true }).click();
  });
  await test.step("trap", async () => {
    await importSource(page, "trap.c", "int main(void){__builtin_trap();}");
    await compileRun(page);
    await expect(output(page)).toContainText("unreachable");
    await expect(
      page.getByRole("dialog", { name: "程序运行控制台" }),
    ).toHaveAttribute("data-finished", "true");
    await page.getByRole("button", { name: "关闭控制台", exact: true }).click();
  });
  await test.step("output limit", async () => {
    await importSource(
      page,
      "output.c",
      '#include <stdio.h>\nint main(void){for(;;)puts("012345678901234567890123456789012345678901234567890123456789");}',
    );
    await compileRun(page);
    await expect(
      page.getByRole("dialog", { name: "程序运行控制台" }),
    ).toHaveAttribute("data-finished", "true");
    await expect(output(page)).toContainText("输出超过");
  });
});
test("all advertised language standard modes compile and execute", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openIDE(page);
  for (const standard of [
    "c89",
    "c99",
    "c11",
    "c17",
    "c++98",
    "c++11",
    "c++14",
    "c++17",
    "c++20",
  ]) {
    await test.step(standard, async () => {
      await page.getByRole("button", { name: "工具[T]", exact: true }).click();
      await page
        .getByRole("menuitem", { name: "编译选项(C)…", exact: true })
        .click();
      await page
        .getByLabel(
          standard.startsWith("c++") ? "C++ 语言标准" : "C 语言标准",
          { exact: true },
        )
        .selectOption(standard);
      await page.getByRole("button", { name: "确定", exact: true }).click();
      await importSource(
        page,
        "std" +
          standard.replace(/\+/g, "p") +
          (standard.startsWith("c++") ? ".cpp" : ".c"),
        '#include <stdio.h>\nint main(void){printf("' +
          standard +
          ' works\\n");return 0;}',
      );
      await compileRun(page);
      await expect(output(page)).toContainText(standard + " works");
      await exited(page);
      await page
        .getByRole("button", { name: "关闭控制台", exact: true })
        .click();
    });
  }
});
