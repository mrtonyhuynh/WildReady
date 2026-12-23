import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
const guide = JSON.parse(readFileSync("src/data/guide.json", "utf8")) as {
  ids: string[];
}[];
import type wood from "../src/content/lessons/wood.json";
test("offline guide contains exactly the selected skills and every step image", async ({
  page,
  context,
}) => {
  const dir = "src/content/lessons/";
  const ids = guide.flatMap((g) => g.ids);
  const selected = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(dir + f, "utf8")) as typeof wood)
    .filter((d) => ids.includes(d.key));
  const slugs = selected.map((d) => d.slug).sort();
  const manifest = JSON.parse(readFileSync("dist/offline-assets.json", "utf8"));
  expect(Object.keys(manifest.lessons).sort()).toEqual(slugs);
  expect(readdirSync("dist/bai-hoc").sort()).toEqual(slugs);
  expect(readdirSync("dist/covers").sort()).toEqual(
    slugs.map((s) => s + ".webp").sort(),
  );
  await page.goto("/da-luu/");
  await page.locator("[data-download=all]").click();
  await expect(page.locator("[data-status=all]")).toContainText("Sẵn sàng");
  await context.setOffline(true);
  for (const d of selected) {
    await page.goto("/bai-hoc/" + d.slug + "/");
    await expect(page.locator("h1")).toHaveText(d.title);
    await expect(page.locator("[data-step]:visible")).toHaveCount(
      d.steps.length,
    );
    await expect(
      page.locator("#quiz,#next,#mode,[data-answer],details"),
    ).toHaveCount(0);
    expect(
      await page.locator("#deck img").evaluateAll(async (els) =>
        Promise.all(
          els.map(async (el) => {
            const img = el as HTMLImageElement;
            img.loading = "eager";
            await img.decode();
            return new URL(img.src).pathname;
          }),
        ),
      ),
    ).toEqual(d.steps.map((s) => s.image));
  }
  await page.goto("/lo-trinh/");
  await expect(page.locator("#score")).toHaveText("168/168 bài đã xem");
});
