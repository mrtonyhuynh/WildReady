import { expect, test } from "@playwright/test";
test("topic pages keep filters and resume the last lesson", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('a.topic[href*="topic=8"]').click();
  await expect(page.locator("#topic")).toHaveValue("8");
  await expect(page.locator("[data-entry]:visible")).toHaveCount(27);
  await page.locator("#search").fill("cuc bon lo");
  await expect(page.locator("[data-entry]:visible")).toHaveCount(1);
  await page.locator('[data-entry="t9-2"] a').click();
  await expect(page.locator("h1")).toHaveText("Đính cúc bốn lỗ");
  await page.waitForLoadState("load");

  await page.goto("/");
  await page.locator("#resume").click();
  await expect(page).toHaveURL(/t9-2/);
  await expect(page.locator('[data-step="2"]')).toBeVisible();
  await page.goto("/lo-trinh/");
  await expect(page.locator(".stage")).toHaveCount(56);
  await page.locator("#chapter").selectOption("chang-56");
  await expect(page.locator("#chang-56")).toBeInViewport();
  await expect(page.locator("[data-entry]")).toHaveCount(216);
});
