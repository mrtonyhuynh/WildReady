import stages from "../src/data/guide.json";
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
    expect(catalog).toHaveLength(288);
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

it("builds a curated guide with complete illustrated instructions and no quiz", () => {
  const ids = stages.flatMap((s) => s.ids);
  expect(ids).toHaveLength(72);
  const additions = catalog.filter(
    (entry) => entry.phase === 4 || entry.phase === 5,
  );
  expect(additions).toHaveLength(48);
  expect(catalog.filter((entry) => entry.phase === 5)).toHaveLength(24);
  for (const entry of additions) expect(ids).toContain(entry.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).not.toContain("t1-4");
  expect(ids).not.toContain("t1-15");
  const dir = "src/content/lessons/";
  const source = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(dir + f, "utf8")) as typeof woodLesson);
  expect(source.map((d) => d.key).sort()).toEqual(
    catalog.map((c) => c.id).sort(),
  );
  const hashes = new Set<string>();
  for (const id of ids) {
    const d = source.find((d) => d.key === id)!;
    expect(d.status).toBe("published");
    expect(d).not.toHaveProperty("quiz");
    expect(
      [d.title, d.use, d.benefit, d.limit, d.why, d.source].every(Boolean),
    ).toBe(true);
    expect(existsSync("public/covers/" + d.slug + ".webp")).toBe(true);
    expect(d.steps.length).toBeGreaterThanOrEqual(5);
    for (const step of d.steps) {
      expect(step.image.startsWith("/lessons/" + d.slug + "/")).toBe(true);
      const bytes = readFileSync("public" + step.image);
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      const hash = createHash("sha256").update(bytes).digest("hex");
      expect(hashes.has(hash)).toBe(false);
      hashes.add(hash);
    }
  }
});
