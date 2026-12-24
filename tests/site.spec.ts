import { expect, test } from "@playwright/test";

const routes = [
  "/",
  "/cam-nang/",
  "/da-luu/",
  "/lo-trinh/",
  "/bai-hoc/xep-cui/",
  "/bai-hoc/t9-16/",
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
  await page.locator('input[type="search"]').fill("noi go");
  await page.getByRole("link", { name: /Buộc chéo hai thanh/ }).click();
  await expect(page).toHaveURL(/\/bai-hoc\/t9-16\//);
});

test("one page includes every detail without interaction", async ({ page }) => {
  await page.goto("/bai-hoc/t9-16/");
  await expect(page.locator("[data-step]:visible")).toHaveCount(7);
  await expect(page.locator(".facts h2")).toHaveText([
    "Chuẩn bị",
    "Điểm hay",
    "Hạn chế và lưu ý",
  ]);
  await expect(page.locator(".notes a")).toBeVisible();
  await expect(
    page.locator("#mode,#next,#quiz,[data-answer],details"),
  ).toHaveCount(0);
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
  await images.evaluateAll((els) =>
    els.forEach((e) => ((e as HTMLImageElement).loading = "eager")),
  );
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

test("each full-width photo keeps its aspect ratio with instructions below", async ({
  page,
}) => {
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const slug of [
      "xep-cui",
      "t9-16",
      "mesh",
      "k1-8",
      "k2-3",
      "k3-6",
      "m1-1",
      "m2-7",
      "m3-1",
      "n1-4",
      "n2-8",
      "n3-4",
      "p1-1",
      "p2-4",
      "p3-4",
      "r1-4",
      "r2-1",
      "r3-5",
      "s1-6",
      "s2-4",
      "s3-3",
      "u1-5",
      "u2-6",
      "u3-7",
      "v1-4",
      "v2-1",
      "v3-4",
      "w1-4",
      "w2-3",
      "w3-8",
      "x1-4",
      "x2-6",
      "x3-4",
      "y1-3",
      "y2-4",
      "y3-1",
    ]) {
      await page.goto("/bai-hoc/" + slug + "/");
      const geometry = await page.locator("#deck li").evaluateAll((cards) =>
        Promise.all(
          cards.map(async (card) => {
            const photo = card.querySelector("img")!;
            photo.loading = "eager";
            await photo.decode();
            const image = photo.getBoundingClientRect(),
              text = card.querySelector("div")!.getBoundingClientRect();
            return (
              Math.abs(image.width - card.clientWidth) < 1 &&
              text.top >= image.bottom - 1 &&
              Math.abs(
                image.height -
                  (image.width * photo.naturalHeight) / photo.naturalWidth,
              ) < 1
            );
          }),
        ),
      );
      expect(geometry.length).toBeGreaterThanOrEqual(5);
      expect(geometry.every(Boolean)).toBe(true);
    }
  }
});
