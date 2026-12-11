import { test, expect } from "@playwright/test";
import {
  openIDE,
  importSource,
  compileRun,
  output,
  enter,
  exited,
} from "./helpers";
test("C interactive scanf, measured exit code, console lifecycle and fresh artifact guard", async ({
  page,
}) => {
  await openIDE(page);
  await importSource(
    page,
    "sum.c",
    '#include <stdio.h>\nint main(void){int a,b;printf("Input a: ");fflush(stdout);scanf("%d",&a);printf("Input b: ");fflush(stdout);scanf("%d",&b);printf("Result: %d\\n",a+b);return 7;}',
  );
  await compileRun(page);
  await expect(output(page)).toContainText("Input a:");
  await page.waitForTimeout(300);
  await enter(page, "17");
  await expect(output(page)).toContainText("Input b:");
  await enter(page, "25");
  await expect(output(page)).toContainText("Result: 42");
  await exited(page, 7);
  const text = await output(page).innerText();
  expect(Number(text.match(/after ([\d.]+) seconds/)?.[1])).toBeGreaterThan(
    0.25,
  );
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("dialog", { name: "程序运行控制台" }),
  ).toHaveCount(0);
  await page.locator(".monaco-editor").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type(" ");
  await page.getByRole("button", { name: "运行 (F10)", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Dev-C++", exact: true }),
  ).toContainText("请先编译");
});
test("compiler diagnostics jump to the correct source and real warnings are retained", async ({
  page,
}) => {
  await openIDE(page);
  await importSource(
    page,
    "broken.c",
    "#include <stdio.h>\nint main(void)\n{\n    int n = ;\n    return 0;\n}\n",
  );
  await page.keyboard.press("F9");
  await expect(page.locator(".diagnostics tbody")).toContainText(
    "expected expression",
    { timeout: 100_000 },
  );
  await page.locator(".diagnostics tbody tr").first().dblclick();
  await expect(page.locator(".statusbar")).toContainText("行:　4");
  await expect(
    page.getByRole("dialog", { name: "程序运行控制台" }),
  ).toHaveCount(0);
  await importSource(page, "warning.c", "int main(void){int unused;return 0;}");
  await page.keyboard.press("F9");
  await expect(page.locator("[data-testid=compile-log]")).toContainText(
    "unused variable",
    { timeout: 100_000 },
  );
});
test("files, undo/redo, find, local download and IndexedDB restore", async ({
  page,
}) => {
  await openIDE(page);
  await importSource(page, "hello.c", "int main(void)\n{\n    return 0;\n}\n");
  await page.locator(".monaco-editor").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("// persisted");
  await expect(
    page.getByRole("tab", { name: "* hello.c", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(page.locator(".view-lines")).not.toContainText("persisted");
  await page.keyboard.press("Control+z");
  await expect(
    page.getByRole("tab", { name: "hello.c", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+y");
  await page.keyboard.press("Control+y");
  await expect(
    page.getByRole("tab", { name: "* hello.c", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Control+f");
  await expect(page.locator(".find-widget")).toBeVisible();
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  expect((await download).suggestedFilename()).toBe("hello.c");
  await page.waitForTimeout(600);
  await page.reload();
  await expect(
    page.getByRole("tab", { name: "hello.c", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".view-lines")).toContainText("persisted");
  await page.keyboard.press("Control+n");
  await expect(
    page.getByRole("tab", { name: "未命名2", exact: true }),
  ).toBeVisible();
});
test("window drag, eight resize handles, minimize, maximize and Windows 11 theme", async ({
  page,
}) => {
  await openIDE(page);
  await importSource(
    page,
    "window.c",
    '#include <stdio.h>\nint main(void){puts("waiting");getchar();}',
  );
  await compileRun(page);
  await expect(output(page)).toContainText("waiting");
  const win = page.getByRole("dialog", { name: "程序运行控制台" });
  const before = (await win.boundingBox())!;
  await page.mouse.move(before.x + 150, before.y + 15);
  await page.mouse.down();
  await page.mouse.move(before.x + 80, before.y + 35);
  await page.mouse.up();
  const moved = (await win.boundingBox())!;
  expect(Math.round(moved.x)).toBe(Math.round(before.x - 70));
  expect(Math.round(moved.y)).toBe(Math.round(before.y + 20));
  await expect(win.locator(".resize-handle")).toHaveCount(8);
  const handle = win.locator(".resize-handle.se");
  const hb = (await handle.boundingBox())!;
  await page.mouse.move(hb.x + 4, hb.y + 4);
  await page.mouse.down();
  await page.mouse.move(hb.x - 70, hb.y - 40);
  await page.mouse.up();
  expect((await win.boundingBox())!.width).toBeLessThan(moved.width);
  await page.getByRole("button", { name: "最小化控制台", exact: true }).click();
  await page.locator(".minimized-console").click();
  await expect(win).toBeVisible();
  await page.getByRole("button", { name: "最大化控制台", exact: true }).click();
  expect((await win.boundingBox())!.width).toBe(1280);
  await page.getByRole("button", { name: "最大化控制台", exact: true }).click();
  await page.getByRole("button", { name: "关闭控制台", exact: true }).click();
  await page.getByRole("button", { name: "工具[T]", exact: true }).click();
  await page
    .getByRole("menuitem", { name: "环境选项(E)…", exact: true })
    .click();
  await page.getByRole("button", { name: "控制台", exact: true }).click();
  await page.getByLabel("窗口主题").selectOption("win11");
  await page.getByRole("button", { name: "确定", exact: true }).click();
  await page.getByRole("button", { name: "运行 (F10)", exact: true }).click();
  await expect(win).toHaveClass(/win11/);
  await page.getByRole("button", { name: "关闭控制台", exact: true }).click();
});
test("infinite loop can be stopped and a new program can run immediately", async ({
  page,
}) => {
  await openIDE(page);
  await importSource(page, "loop.c", "int main(void){while(1){}}");
  await compileRun(page);
  await page.getByRole("button", { name: "关闭控制台", exact: true }).click();
  await importSource(
    page,
    "next.c",
    '#include <stdio.h>\nint main(void){puts("recovered");}',
  );
  await compileRun(page);
  await expect(output(page)).toContainText("recovered");
  await exited(page);
});

test("original red brackets, folding and actual overwrite editing", async ({ page }) => {
  await openIDE(page);
  await importSource(page, "colors.c", "int main()\n{\n    int a[10];\n    return 0;\n}\n");
  const brace = page.locator('.view-line span').filter({hasText: /^\{$/}).last();
  await expect(brace).toHaveCSS('color', 'rgb(255, 0, 0)');
  await expect(page.locator('.bracket-highlighting-0')).toHaveCount(0);
  await page.locator('.codicon-folding-expanded').first().click();
  await expect(page.locator('.codicon-folding-collapsed')).toHaveCount(1);
  await page.locator('.codicon-folding-collapsed').click();
  await page.locator('.monaco-editor').click();
  await page.keyboard.press('Control+Home');await page.keyboard.press('Insert');await page.keyboard.type('X');
  await expect(page.locator('.view-lines')).toContainText('Xnt');
  await expect(page.locator('.statusbar')).toContainText('覆盖');
  await page.keyboard.press('Insert');await page.keyboard.type('Y');
  await expect(page.locator('.view-lines')).toContainText('XYnt');
});

test("compiler cancellation releases the worker for the next compilation", async ({ page }) => {
  await openIDE(page);await importSource(page, 'cancel.c', '#include <stdio.h>\nint main(void){puts("after cancellation");}');
  await page.getByRole('button',{name:'编译 (F9)',exact:true}).click();
  await expect(page.getByRole('progressbar', {name:'编译进度'})).not.toHaveAttribute('value');
  await page.getByRole('button',{name:'中止编译',exact:true}).click();
  await expect(page.locator('[data-testid=compile-log]')).toContainText('编译已取消');
  await expect(page.getByRole('button',{name:'中止编译',exact:true})).toBeDisabled();
  await compileRun(page);await expect(output(page)).toContainText('after cancellation');await exited(page);
});

test("execution limit excludes normal input waiting and stops a CPU loop", async ({ page }) => {
  await openIDE(page);await page.getByRole('button',{name:'工具[T]',exact:true}).click();await page.getByRole('menuitem',{name:'环境选项(E)…',exact:true}).click();await page.getByRole('button',{name:'资源限制',exact:true}).click();
  await page.getByLabel('执行时间（秒）').fill('1');await page.getByRole('button',{name:'确定',exact:true}).click();
  await importSource(page,'wait.c','#include <stdio.h>\nint main(void){puts("waiting for you");getchar();puts("resumed");}');await compileRun(page);await expect(output(page)).toContainText('waiting for you');
  await page.waitForTimeout(1400);await expect(page.getByRole('dialog',{name:'程序运行控制台'})).toHaveAttribute('data-finished','false');await enter(page,'x');await expect(output(page)).toContainText('resumed');await exited(page);await page.getByRole('button',{name:'关闭控制台',exact:true}).click();
  await importSource(page,'timeout.c','int main(void){while(1){}}');await compileRun(page);await expect(output(page)).toContainText('程序执行超过 1 秒');
});
