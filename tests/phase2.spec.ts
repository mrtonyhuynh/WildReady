import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

type Lesson = {
  slug: string;
  status: "published" | "draft";
  steps: { image: string }[];
  quiz: { answer: string; options: { id: string; image: string }[] };
};

const contentDir = path.resolve(process.cwd(), "src/content/lessons");
const lessons = readdirSync(contentDir)
  .filter((name) => name.endsWith(".json"))
  .map((name) =>
    JSON.parse(readFileSync(path.join(contentDir, name), "utf8")),
  ) as Lesson[];
const published = lessons.filter((lesson) => lesson.status === "published");

test("all published lessons and quizzes work after downloading the library offline", async ({
  page,
  context,
}) => {
  test.setTimeout(420000);
  expect(published).toHaveLength(206);
  expect(lessons.find((lesson) => lesson.slug === "lamp")?.status).toBe(
    "draft",
  );

  await page.goto("/da-luu/");
  await page.locator('[data-download="all"]').click();
  await expect(page.locator('[data-status="all"]')).toContainText("Sẵn sàng");
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.ready.then(() => true)),
    )
    .toBe(true);

  await context.setOffline(true);
  for (const lesson of published) {
    await page.goto(`/bai-hoc/${lesson.slug}/`);
    await expect(page.locator("body")).toHaveAttribute(
      "data-slug",
      lesson.slug,
    );
    await expect(page.locator(`[data-step="1"]`)).toBeVisible();

    await page.locator("#mode").click();
    await expect(page.locator("[data-step]:visible")).toHaveCount(
      lesson.steps.length,
    );
    await page.locator("#next").click();
    await expect(page.locator("#quiz")).toBeVisible();

    const expectedImages = [
      ...lesson.steps.map((step) => step.image),
      ...lesson.quiz.options.map((option) => option.image),
    ];
    const decodedImages = await page.evaluate(async (sources) => {
      const images = Array.from(
        document.querySelectorAll<HTMLImageElement>(
          "[data-step] img, #quiz img",
        ),
      );
      const decoded: string[] = [];
      for (const source of sources) {
        const image = images[decoded.length];
        if (!image || new URL(image.src).pathname !== source)
          throw Error(source);
        if (!image) continue;
        try {
          await image.decode();
        } catch {
          // A failed offline image remains absent from the decoded list.
        }
        if (image.complete && image.naturalWidth > 0) decoded.push(source);
      }
      return decoded;
    }, expectedImages);
    expect(
      decodedImages,
      `${lesson.slug} images should decode offline`,
    ).toEqual(expectedImages);

    await page.locator(`[data-answer="${lesson.quiz.answer}"]`).click();
    await expect(page.locator("#feedback")).toHaveText(
      "Chính xác! Bạn đã hoàn thành bài.",
    );
  }

  await page.goto("/cam-nang/");
  for (const draft of lessons.filter((l) => l.status === "draft"))
    await expect(page.locator("[data-entry=" + draft.slug + "]")).toHaveCount(
      0,
    );
  await page.goto("/lo-trinh/");
  await expect(page.locator("#score")).toHaveText("206/206 bài đã hoàn thành");
});
