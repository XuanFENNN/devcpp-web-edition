import { expect, type Page } from "@playwright/test";
export async function openIDE(page: Page) {
  await page.goto("/");
  await page.locator(".monaco-editor").waitFor();
  await page.getByRole("tab", { name: "未命名1", exact: true }).waitFor();
}
export async function importSource(page: Page, name: string, content: string) {
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(content),
    });
  await expect(
    page.getByRole("tab", { name: name.replace(/\.cpp$/, ""), exact: true }),
  ).toHaveAttribute("aria-selected", "true");
}
export async function compileRun(page: Page, timeout = 45_000) {
  await page
    .getByRole("button", { name: "编译运行 (F11)", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "程序运行控制台" })
    .waitFor({ timeout });
}
export const output = (page: Page) => page.locator(".xterm-accessibility-tree");
export async function enter(page: Page, text: string) {
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}
export async function exited(page: Page, code = 0) {
  await expect(output(page)).toContainText("return value " + code);
  await expect(
    page.getByRole("dialog", { name: "程序运行控制台" }),
  ).toHaveAttribute("data-finished", "true");
}
