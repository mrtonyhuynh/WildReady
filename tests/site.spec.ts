import { expect, test } from "@playwright/test";

const routes = [
  "/",
  "/cam-nang/",
  "/da-luu/",
  "/lo-trinh/",
  "/bai-hoc/xep-cui/",
  "/bai-hoc/t8-15/",
];
const widths = [360, 390, 768, 1440];

test("key pages have no horizontal overflow at supported widths", async ({
  page,
}) => {
  for (const route of routes) {
    await page.goto(route);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= window.innerWidth,
            ),
          {
            message: `${route} overflows horizontally at ${width}px`,
          },
        )
        .toBe(true);
    }
  }
});

test("guide search opens the matching lesson", async ({ page }) => {
  await page.goto("/cam-nang/");
  await page.locator('input[type="search"]').fill("xep cui");
  await page.getByRole("link", { name: /xếp củi|xep cui/i }).click();
  await expect(page).toHaveURL(/\/bai-hoc\/xep-cui\//);
});

test("reader navigation, modes, quiz and progress work", async ({ page }) => {
  await page.goto("/bai-hoc/xep-cui/");
  await expect(page.locator('[data-step="1"]')).toBeVisible();
  await expect(page.locator('[data-step="2"]')).toBeHidden();

  await page.locator("#next").click();
  await expect(page.locator('[data-step="2"]')).toBeVisible();
  await page.locator("#prev").click();
  await expect(page.locator('[data-step="1"]')).toBeVisible();

  await page.locator("#mode").click();
  for (let step = 1; step <= 7; step++)
    await expect(page.locator(`[data-step="${step}"]`)).toBeVisible();
  await page.locator("#mode").click();
  await expect(page.locator('[data-step="2"]')).toBeHidden();

  for (let step = 1; step < 7; step++) await page.locator("#next").click();
  await page.locator("#next").click();
  await expect(page.locator('[data-answer="a"]')).toBeVisible();
  await page.locator('[data-answer="a"]').click();
  await page.locator('[data-answer="b"]').click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("wildready-v1")))
    .toContain("xep-cui");
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("wildready-v1") || "{}"),
  );
  expect(saved["xep-cui"].completed).toBe(true);
});

test("download all is ready and lesson images remain available offline", async ({
  page,
  context,
}) => {
  await page.goto("/da-luu/");
  await page.locator('[data-download="all"]').click();
  await expect(page.locator('[data-status="all"]')).toContainText("Sẵn sàng");

  await page.goto("/bai-hoc/xep-cui/");
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.ready.then(() => true)),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("body")).toBeVisible();
  const images = page.locator("img");
  await expect(images.first()).toBeVisible();
  await expect
    .poll(() =>
      images.evaluateAll(
        (items) =>
          items.length > 0 &&
          items.every((image) => image.complete && image.naturalWidth > 0),
      ),
    )
    .toBe(true);
});
