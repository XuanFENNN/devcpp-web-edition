import { test, expect, type Page } from "@playwright/test";
import { openIDE, importSource } from "./helpers";

async function moveCursor(page: Page, line: number, column: number) {
  await page.keyboard.press("Control+Home");
  for (let i = 1; i < line; i++) await page.keyboard.press("ArrowDown");
  for (let i = 1; i < column; i++) await page.keyboard.press("ArrowRight");
}

test("matching brackets show white characters on red and restore syntax colors", async ({ page }, testInfo) => {
  await openIDE(page);
  await importSource(
    page,
    "brackets.c",
    'int main()\n{\n    int a[2] = {0, 1};\n    printf("hello");\n    return 0;\n}\n',
  );
  const characters = page.locator(".view-lines .bracket-match-inline");
  const backgrounds = page.locator(".bracket-match");
  for (const [line, column, pair] of [
    [1, 9, "()"], // Adjacent brackets previously looked like one solid block.
    [3, 10, "[]"],
    [2, 1, "{}"], // The matching brace is on a different line.
    [4, 11, "()"],
  ] as const) {
    await moveCursor(page, line, column);
    await expect.poll(async () => (await characters.allTextContents()).join("")).toBe(pair);
    await expect(backgrounds.first()).toBeVisible();
    for (const character of await characters.all())
      await expect(character).toHaveCSS("color", "rgb(255, 255, 255)");
    for (const background of await backgrounds.all())
      await expect(background).toHaveCSS("background-color", "rgb(255, 0, 0)");
  }
  await page.addStyleTag({ content: ".monaco-editor .cursor{visibility:hidden!important}" });
  const editor = (await page.getByTestId("code-editor").boundingBox())!;
  await page.screenshot({
    path: testInfo.outputPath("bracket-match-100.png"),
    clip: { x: editor.x, y: editor.y, width: Math.min(500, editor.width), height: 200 },
  });
  await moveCursor(page, 1, 1);
  await expect(characters).toHaveCount(0);
  await expect(backgrounds).toHaveCount(0);
  await expect(page.locator(".view-line span").filter({ hasText: /^\{$/ }).last())
    .toHaveCSS("color", "rgb(255, 0, 0)");
});
