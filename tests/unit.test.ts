import stages from "../src/data/stages.json";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import catalog from "../src/data/catalog.json";
import woodLesson from "../src/content/lessons/wood.json";

type CatalogEntry = (typeof catalog)[number];

describe("catalog data", () => {
  it("keeps unique IDs and the expected phase counts", () => {
    const ids = catalog.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(catalog).toHaveLength(240);
    expect(catalog.filter((entry) => entry.phase === 1)).toHaveLength(12);
    expect(catalog.filter((entry) => entry.phase === 2)).toHaveLength(48);
    expect(catalog.filter((entry) => entry.phase === 3)).toHaveLength(180);
  });

  it("provides concise needs and preconditions with valid context and risk values", () => {
    for (const entry of catalog as CatalogEntry[]) {
      expect(entry.requires.trim().length, entry.id).toBeGreaterThan(0);
      expect(entry.need.trim().length, entry.id).toBeGreaterThan(0);
      expect(["screen", "review"]).toContain(entry.risk);
      expect(entry.contexts.length, entry.id).toBeGreaterThan(0);
      expect(
        entry.contexts.every((context) => [0, 1, 2].includes(context)),
        entry.id,
      ).toBe(true);
    }
  });

  it("preserves the starter context coverage and links lessons to catalog entries", () => {
    expect(catalog.find((entry) => entry.id === "t2-1")?.contexts).toEqual([
      0, 1, 2,
    ]);
    expect(catalog.some((entry) => entry.id === woodLesson.key)).toBe(true);
  });
});

it("covers all catalog entries with distinct WebP steps and two different quiz images", () => {
  const dir = "src/content/lessons/";
  const starter = catalog.map((c) => c.id).sort();
  expect(stages.flatMap((s) => s.ids).sort()).toEqual(starter);
  const lessons = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(dir + f, "utf8")) as typeof woodLesson);
  expect(lessons.map((l) => l.key).sort()).toEqual(starter);
  const hashes = new Set<string>();
  for (const lesson of lessons) {
    const published = lesson.status === "published";
    expect(
      existsSync("public/covers/" + lesson.slug + ".webp"),
      lesson.slug,
    ).toBe(published);
    expect(existsSync("public/lessons/" + lesson.slug), lesson.slug).toBe(
      published,
    );
    expect(new Set(lesson.quiz.options.map((o) => o.alt)).size).toBe(2);
    const seen = new Set<string>();
    expect(new Set(lesson.quiz.options.map((o) => o.image)).size).toBe(2);
    expect(lesson.steps.length).toBe(
      new Set(lesson.steps.map((t) => t.image)).size,
    );
    expect(lesson.status).toBe(
      catalog.find((c) => c.id === lesson.key)?.risk === "review"
        ? "draft"
        : "published",
    );
    for (const card of [...lesson.steps, ...lesson.quiz.options]) {
      if (seen.has(card.image)) continue;
      seen.add(card.image);
      expect(card.image.startsWith("/lessons/" + lesson.slug + "/")).toBe(true);
      const bytes = readFileSync(
        (lesson.status === "published" ? "public" : "src/review") + card.image,
      );
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      const hash = createHash("sha256").update(bytes).digest("hex");
      expect(hashes.has(hash), card.image).toBe(false);
      hashes.add(hash);
    }
  }
});
