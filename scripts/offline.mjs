import { createHash } from "node:crypto";
import { readdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const basePages = ["/", "/cam-nang/", "/lo-trinh/", "/da-luu/", "/offline/"];

async function filesUnder(dir, relative = "") {
  const entries = await readdir(dir, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const rel = path.posix.join(relative, entry.name);
    if (entry.isDirectory())
      result.push(...(await filesUnder(path.join(dir, entry.name), rel)));
    else result.push("/" + rel.replaceAll("\\", "/"));
  }
  return result;
}

// Only ship images that appear in the current guide, including its covers.
const keep = new Set();
const pages = await filesUnder(dist);
for (const page of pages.filter((p) => p.endsWith(".html"))) {
  const html = await readFile(path.join(dist, page.slice(1)), "utf8");
  for (const [, url] of html.matchAll(/src="(\/(?:lessons|covers)\/[^"]+)"/g))
    keep.add(url);
}
for (const url of pages)
  if (/^\/(lessons|covers)\//.test(url) && !keep.has(url))
    await unlink(path.join(dist, url.slice(1)));
const files = await filesUnder(dist);
const available = new Set(files);
const pagePath = (route) =>
  route === "/"
    ? "/index.html"
    : route.endsWith("/")
      ? `${route}index.html`
      : route;
const canonicalPath = (route) =>
  route.endsWith("index.html")
    ? route === "/index.html"
      ? "/"
      : route.slice(0, -"index.html".length)
    : route;
const resolveLocal = (value) => {
  try {
    const url = new URL(value, "https://wildready.invalid");
    return url.origin === "https://wildready.invalid"
      ? decodeURIComponent(url.pathname)
      : null;
  } catch {
    return null;
  }
};

const core = new Set([
  "/offline-assets.json",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
]);
for (const route of basePages) {
  const file = pagePath(route);
  if (available.has(file)) core.add(route);
}
for (const file of files) {
  if (
    /\.(?:css|js|woff2?|ttf|otf|png|jpe?g|webp|avif|svg|ico)$/i.test(file) &&
    !file.startsWith("/wood/") &&
    !file.startsWith("/lessons/")
  )
    core.add(file);
}

const lessonDir = path.join(root, "src", "content", "lessons");
const lessons = {};
try {
  for (const name of await readdir(lessonDir)) {
    if (!name.endsWith(".json")) continue;
    const lesson = JSON.parse(
      await readFile(path.join(lessonDir, name), "utf8"),
    );
    if (!lesson.slug || lesson.status !== "published") continue;
    const route = `/bai-hoc/${lesson.slug}/`;
    const builtPage = pagePath(route);
    if (!available.has(builtPage)) continue;
    const assets = new Set([route]);

    const markup = await readFile(path.join(dist, builtPage.slice(1)), "utf8");
    for (const match of markup.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
      const local = resolveLocal(match[1]);
      if (local && available.has(local) && !core.has(local))
        assets.add(canonicalPath(local));
    }
    lessons[lesson.slug] = [...assets].sort();
  }
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

for (const route of [...core]) {
  const local = pagePath(route);
  if (route !== "/offline-assets.json" && !available.has(local))
    core.delete(route);
}
const shared = (
  await readFile(path.join(root, "src/lib/bundles.js"), "utf8")
).replaceAll("export ", "");
const worker =
  shared +
  "\n" +
  (await readFile(path.join(root, "scripts/worker.js"), "utf8"));
const hash = createHash("sha256");
hash.update(worker);
for (const file of [...files].sort()) {
  hash.update(file);
  hash.update(await readFile(path.join(dist, file.slice(1))));
}
for (const name of (await readdir(lessonDir))
  .filter((entry) => entry.endsWith(".json"))
  .sort()) {
  hash.update(name);
  hash.update(await readFile(path.join(lessonDir, name)));
}
const version = hash.digest("hex").slice(0, 16);
const owners = {};
const sizes = {};
for (const [slug, urls] of Object.entries(lessons)) {
  for (const url of urls) (owners[url] ??= []).push(slug);
  sizes[slug] = (
    await Promise.all(
      urls.map(
        async (url) =>
          (await readFile(path.join(dist, pagePath(url).slice(1)))).length,
      ),
    )
  ).reduce((a, b) => a + b, 0);
}
const payload = { version, sizes, core: [...core].sort(), lessons };
await writeFile(
  path.join(dist, "offline-assets.json"),
  JSON.stringify(payload, null, 2) + "\n",
);
await writeFile(
  path.join(dist, "sw.js"),
  "const VERSION=" +
    JSON.stringify(version) +
    ", CORE=" +
    JSON.stringify(payload.core) +
    ", OWNERS=" +
    JSON.stringify(owners) +
    ";\n" +
    worker,
);
