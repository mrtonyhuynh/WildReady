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
