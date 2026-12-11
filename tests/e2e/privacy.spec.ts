import { expect, test } from "@playwright/test";
import { compileRun, enter, exited, importSource, openIDE, output } from "./helpers";

test("compile and persist source with no write request or third-party API", async ({
  page,
  context,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const coldHttps = origin.startsWith("https:");
  if (coldHttps) test.setTimeout(360_000);
  const requests: { method: string; url: string; body: string | null }[] = [];
  context.on("request", (r) =>
    requests.push({ method: r.method(), url: r.url(), body: r.postData() }),
  );
  const marker = "local_only_dev_cpp_311";
  await openIDE(page);
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  await importSource(
    page,
    "private-test.c",
    '#include <stdio.h>\nint main(void){int n;printf("Input: ");fflush(stdout);' +
      'if(scanf("%d",&n)!=1)return 1;printf("' + marker + '=%d\\n",n+1);return 0;}',
  );
  await compileRun(page, coldHttps ? 300_000 : undefined);
  await expect(output(page)).toContainText("Input:");
  await enter(page, "41");
  await expect(output(page)).toContainText(marker + "=42");
  await exited(page);
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).some(
      (database) => database.name === "devcpp-web-511",
    )))
    .toBe(true);
  await page.reload();
  await expect(page.locator(".view-lines")).toContainText(marker);
  expect(requests.some((r) => r.url.endsWith("/toolchain/clang.wasm"))).toBe(true);
  expect(requests.filter((r) => !["GET", "HEAD"].includes(r.method) ||
    new URL(r.url).origin !== origin || r.body || r.url.includes(marker))).toEqual([]);
});
