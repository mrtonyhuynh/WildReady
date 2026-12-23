import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { existsSync } from "node:fs";
const str = z.string().trim().min(1);
const image = str.regex(/^\/lessons\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/);
const unique = (rows: { id: string }[]) =>
  new Set(rows.map((x) => x.id)).size === rows.length;
export const collections = {
  lessons: defineCollection({
    loader: glob({ pattern: "*.json", base: "./src/content/lessons" }),
    schema: z
      .object({
        slug: str.regex(/^[a-z0-9-]+$/),
        key: str,
        status: z.enum(["draft", "published"]),
        keywords: z.array(str),
        needs: z.array(str),
        without: z.array(str),
        alternative: str,
        limit: str,
        why: str,
        source: z.url(),
        publisher: str,
        reviewed: str,
        expertReview: str.optional(),
        steps: z
          .array(
            z.object({
              id: str,
              title: str,
              body: str,
              alt: str,
              image,
              warning: str.optional(),
            }),
          )
          .min(5)
          .max(15)
          .refine(unique),
        title: str.optional(),
        use: str.optional(),
        benefit: str.optional(),
        quiz: z
          .object({
            question: str,
            options: z
              .array(z.object({ id: str, alt: str, image }))
              .min(2)
              .refine(unique),
            answer: str,
            reason: str,
          })
          .refine((q) => q.options.some((x) => x.id === q.answer))
          .optional(),
      })
      .refine(
        (l) =>
          [...l.steps, ...(l.quiz?.options ?? [])].every(
            (t) =>
              existsSync("public" + t.image) ||
              (l.status === "draft" && existsSync("src/review" + t.image)),
          ),
        "Missing lesson image",
      ),
  }),
};
