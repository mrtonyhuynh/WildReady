import { test, expect } from "@playwright/test";
const lesson = "/bai-hoc/xep-cui/";
test("switch layouts at step five, save a favorite and resume offline", async ({
  page,
  context,
}) => {
  await page.goto(lesson);
  await page.locator("#favorite").click();
  await page.locator("#next").click();
  await page.locator("#next").click();
  await page.locator("#mode").click();
  await page
    .locator('[data-step="5"]')
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(page.locator("#position")).toContainText("5 / 7");
  await page.locator("#mode").click();
  await expect(page.locator('[data-step="5"]')).toBeVisible();
  await page.locator("[data-download]").click();
  await expect(page.locator("[data-status]")).toContainText("Sẵn sàng");
  await context.setOffline(true);
  await page.goto("/da-luu/");
  await page.locator("#favorites a").click();
  await expect(page.locator('[data-step="5"]')).toBeVisible();
  await page.locator("[data-remove]").click();
  await expect(page.locator("[data-status]")).toContainText("Đã xóa");
  await page.goto("/da-luu/");
  await expect(page.locator("#favorites a")).toBeVisible();
  await expect(page.locator("[data-status=all]")).not.toContainText("Sẵn sàng");
  await page.locator("#favorites a").click();
  await expect(page.getByText("Chưa tải bài này")).toBeVisible();
});
test("wrong answers never complete, retries count once", async ({ page }) => {
  await page.goto(lesson + "#step-7");
  await page.locator("#next").click();
  await page.locator("[data-answer=b]").click();
  const completed = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("wildready-v1")!)["xep-cui"].completed,
    );
  expect(await completed()).toBe(false);
  await page.locator("[data-answer=a]").dblclick();
  await page.goto("/lo-trinh/");
  await expect(page.locator("#score")).toHaveText("1/206 bài đã hoàn thành");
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
  await context.route("**/lessons/chick/1.webp?*", (r) => r.abort());
  await context.unroute("**/lessons/xep-cui/3.webp?*");
  await button.click();
  await expect(status).toContainText("Sẵn sàng");
  await context.setOffline(true);
  await button.click();
  await expect(status).toContainText("vẫn được giữ");
  await page.goto(lesson);
  await expect(page.locator("#position")).toContainText("1 / 7");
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
  await expect(tab.locator("#position")).toContainText("1 / 7");
  await tab.locator("#mode").click();
  await tab.locator("#next").click();
  await tab.locator("[data-answer=a]").click();
  await expect(tab.locator("#feedback")).toContainText("Chính xác");
  await tab.goto("/da-luu/");
  await expect(tab.locator("[data-status=all]")).toContainText("Sẵn sàng");
});
