import { test, expect } from "@playwright/test";
const lesson = "/bai-hoc/xep-cui/";
test("favorites survive removal of the offline copy", async ({
  page,
  context,
}) => {
  await page.goto(lesson);
  await page.locator("#favorite").click();
  await page.locator("[data-download]").click();
  await expect(page.locator("[data-status]")).toContainText("Sẵn sàng");
  await context.setOffline(true);
  await page.goto("/da-luu/");
  await page.locator("#favorites a").click();
  await expect(page.locator("[data-step]:visible")).toHaveCount(7);
  await page.locator("[data-remove]").click();
  await expect(page.locator("[data-status]")).toContainText("Đã xóa");
  await page.goto("/da-luu/");
  await expect(page.locator("#favorites a")).toBeVisible();
});
test("opening a page twice counts only once", async ({ page }) => {
  await page.goto(lesson);
  await page.reload();
  await page.goto("/lo-trinh/");
  await expect(page.locator("#score")).toHaveText("1/216 bài đã xem");
});
test("interrupted download keeps verified copy and no incomplete download is served", async ({
  page,
  context,
}) => {
  await page.goto("/da-luu/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const button = page.locator("[data-download=all]");
  const status = page.locator("[data-status=all]");
  await context.route("**/lessons/xep-cui/3.webp?*", (r) => r.abort());
  await button.click();
  await expect(status).not.toHaveText("");
  await expect(status).toContainText("thất bại");
  await expect(button).toContainText("Tải tiếp");
  await context.route("**/lessons/t9-16/1.webp?*", (r) => r.abort());
  await context.unroute("**/lessons/xep-cui/3.webp?*");
  await button.click();
  await expect(status).toContainText("Sẵn sàng");
  await context.setOffline(true);
  await button.click();
  await expect(status).toContainText("vẫn được giữ");
  await page.goto(lesson);
  await expect(page.locator("[data-step]:visible")).toHaveCount(7);
});

test("explicit downloads survive loss of the temporary WildReady shell cache", async ({
  page,
  context,
}) => {
  await page.goto("/da-luu/");
  await page.locator("[data-download=all]").click();
  await expect(page.locator("[data-status=all]")).toContainText("Sẵn sàng");
  await page.evaluate(async () => {
    for (const name of await caches.keys())
      if (name.startsWith("wildready-core-")) await caches.delete(name);
  });
  await context.setOffline(true);
  const tab = await context.newPage();
  await tab.goto("/");
  await tab.locator("#learn").click();
  await expect(tab.locator("[data-step]:visible")).toHaveCount(7);
  await tab.goto("/da-luu/");
  await expect(tab.locator("[data-status=all]")).toContainText("Sẵn sàng");
});
