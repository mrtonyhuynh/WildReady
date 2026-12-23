import { libraryEntry } from "./bundles.js";
type Manifest = {
  version: string;
  core: string[];
  lessons: Record<string, string[]>;
  sizes: Record<string, number>;
};
const buttons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-download],[data-remove]"),
);
const statuses = Array.from(
  document.querySelectorAll<HTMLElement>("[data-status]"),
);
function say(slug: string, text: string) {
  for (const s of statuses) if (s.dataset.status === slug) s.textContent = text;
}
const size = (n: number) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB";
async function manifest(): Promise<Manifest> {
  const r = await fetch("/offline-assets.json");
  if (!r.ok) throw Error();
  return r.json();
}
async function store(
  id: string,
  urls: string[],
  version: string,
  target: string,
  label = id,
) {
  const files: Record<string, Blob> = {};
  let bytes = 0;
  for (let i = 0; i < urls.length; i += 6) {
    const batch = urls.slice(i, i + 6);
    say(
      target,
      "Đang tải " +
        (id === "@shell" ? "giao diện" : label) +
        " · " +
        (i + batch.length) +
        "/" +
        urls.length,
    );
    await Promise.all(
      batch.map(async (url) => {
        const r = await fetch(url + "?__wildready_download=1", {
          cache: "reload",
        });
        if (!r.ok) throw Error(url);
        const blob = await r.blob();
        if (
          !blob.size ||
          (!url.endsWith("/") && blob.type.includes("text/html"))
        )
          throw Error(url);
        files[url] = blob;
        bytes += blob.size;
      }),
    );
  }
  await libraryEntry(id, { version, files, bytes });
}
async function state(id: string, urls: string[], version: string) {
  const record = await libraryEntry(id);
  if (!record) return "missing";
  if (record.version !== version) return "old";
  return urls.every((url) => record.files[url]?.size > 0)
    ? "ready"
    : "incomplete";
}
async function refresh(m: Manifest) {
  const shell = await state("@shell", m.core, m.version);
  let total = 0,
    ready = 0;
  const entries = Object.entries(m.lessons).filter(([id]) =>
    statuses.some((s) => s.dataset.status === "all" || s.dataset.status === id),
  );
  for (const [slug, urls] of entries) {
    const status = await state(slug, urls, m.version);
    total += m.sizes[slug];
    const ok = shell === "ready" && status === "ready";
    if (ok) ready++;
    say(
      slug,
      ok
        ? "Sẵn sàng · " + size(m.sizes[slug])
        : status === "missing"
          ? "Bài học · " + size(m.sizes[slug])
          : "Cần tải lại để cập nhật",
    );
    for (const btn of buttons) {
      if (btn.dataset.remove === slug) btn.hidden = status === "missing";
      if (btn.dataset.download === slug)
        btn.textContent = status === "missing" ? "Tải bài" : "Cập nhật";
    }
  }
  const all = buttons.find((b) => b.dataset.download === "all");
  if (all) {
    all.dataset.complete = String(ready === entries.length);
    all.textContent =
      ready === entries.length
        ? "Cập nhật tất cả"
        : ready
          ? "Tải tiếp " + (entries.length - ready) + " bài"
          : "Tải tất cả";
  }
  say(
    "all",
    (ready === entries.length
      ? "Sẵn sàng"
      : ready + "/" + entries.length + " bài đã tải") +
      " · " +
      size(total) +
      " nội dung bài học",
  );
}
async function setup() {
  if (!("serviceWorker" in navigator) || !("indexedDB" in window))
    throw Error();
  if (!navigator.serviceWorker.controller)
    await navigator.serviceWorker.register("/sw.js");
  const m = await manifest();
  await refresh(m);
  for (const btn of buttons) {
    btn.disabled = false;
    btn.onclick = async () => {
      const slug = btn.dataset.download || btn.dataset.remove!;
      buttons.forEach((b) => (b.disabled = true));
      try {
        if (btn.dataset.remove) {
          await libraryEntry(slug, null);
          await refresh(m);
          say(slug, "Đã xóa bản tải. Tiến độ học vẫn được giữ.");
        } else {
          await navigator.serviceWorker.ready;
          if ((await state("@shell", m.core, m.version)) !== "ready")
            await store("@shell", m.core, m.version, slug);
          const entries = Object.entries(m.lessons);
          let current = 0;
          for (const [key, urls] of entries) {
            current++;
            if (slug !== "all" && slug !== key) continue;
            if (
              slug === "all" &&
              btn.dataset.complete !== "true" &&
              (await state(key, urls, m.version)) === "ready"
            )
              continue;
            await store(
              key,
              urls,
              m.version,
              slug,
              slug === "all"
                ? "bài " + current + "/" + entries.length
                : "bài học",
            );
          }
          await refresh(m);
        }
      } catch {
        await refresh(m).catch(() => {});
        say(
          slug,
          btn.dataset.remove
            ? "Chưa xóa được bản tải."
            : "Tải thất bại. Kiểm tra mạng và dung lượng. Bản tải cũ vẫn được giữ.",
        );
      } finally {
        buttons.forEach((b) => (b.disabled = false));
      }
    };
  }
}
buttons.forEach((b) => (b.disabled = true));
void setup().catch(() =>
  statuses.forEach(
    (s) =>
      (s.textContent =
        "Không thể dùng chế độ tải ngoại tuyến trong trình duyệt này."),
  ),
);
const install = document.querySelector<HTMLButtonElement>("[data-install]");
let promptEvent: (Event & { prompt: () => Promise<void> }) | undefined;
window.addEventListener("beforeinstallprompt", (event) => {
  if (install) {
    event.preventDefault();
    promptEvent = event as typeof promptEvent;
  }
});
install?.addEventListener("click", async () => {
  if (!promptEvent) {
    say(
      "install",
      "Mở menu trình duyệt và chọn Cài đặt ứng dụng. Trên iPhone, dùng Chia sẻ → Thêm vào MH chính.",
    );
    return;
  }
  await promptEvent.prompt();
  promptEvent = undefined;
});
