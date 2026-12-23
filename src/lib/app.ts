const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const all = (s: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(s));
const listen = (s: string, fn: () => void) =>
  $(s)?.addEventListener("click", fn);
const key = "wildready-v1";
type State = {
  favorite: boolean;
  updated: number;
};
let data: Record<string, State> = {};
function unavailable() {
  const n = $("#notice");
  n.hidden = false;
  n.textContent = "Trình duyệt không lưu được tiến độ. Bạn vẫn có thể đọc bài.";
}
try {
  data = JSON.parse(localStorage.getItem(key) || "{}") || {};
} catch {
  unavailable();
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    unavailable();
  }
}
const slug = document.body.dataset.slug;
if ($("#learn")) {
  const resume = $<HTMLAnchorElement>("#resume");
  const titles: Record<string, string> = JSON.parse(resume.dataset.library!);
  const latest = Object.entries(data)
    .filter(([id]) => Object.hasOwn(titles, id))
    .sort((a, b) => b[1].updated - a[1].updated)[0];

  if (latest) {
    resume.hidden = false;
    resume.href = "/bai-hoc/" + latest[0] + "/";
    $("#resume span").textContent = "Xem lại · " + titles[latest[0]];
  }
}
for (const node of all("[data-progress]")) {
  const row = data[node.dataset.progress!];
  node.textContent = row?.updated ? "Đã xem" : "";
}
if ($("#score")) {
  const chapter = $<HTMLSelectElement>("#chapter");
  chapter.addEventListener("change", () => {
    if (!chapter.value) return;
    const target = document.getElementById(chapter.value)!;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
    chapter.value = "";
  });
  const count = all("[data-entry]").filter(
    (el) => data[el.dataset.entry!]?.updated,
  ).length;
  $("#score").textContent =
    count + "/" + document.body.dataset.count + " bài đã xem";
  $<HTMLProgressElement>("progress").value = count;
}
if ($("#favorites")) {
  for (const entry of all("[data-entry]"))
    if (data[entry.dataset.entry!]?.favorite) {
      const copy = entry.cloneNode(true) as HTMLElement;
      copy.querySelector(".actions")?.remove();
      $("#favorites").append(copy);
      $("#empty").hidden = true;
    }
}
if ($("#search")) {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("đ", "d")
      .trim();
  const topic = $<HTMLSelectElement>("#topic");
  topic.value = new URLSearchParams(location.search).get("topic") || "";
  function filter() {
    const val = (id: string) => $<HTMLInputElement>("#" + id).value;
    let hits = 0;
    for (const el of all("[data-entry]")) {
      const d = el.dataset;
      el.hidden = !!(
        (topic.value && topic.value !== d.topic) ||
        !norm(d.terms!).includes(norm(val("search"))) ||
        (val("context") && !d.contexts!.split(",").includes(val("context"))) ||
        (val("missing") && !d.without!.split("|").includes(val("missing"))) ||
        (val("material") && !d.needs!.split("|").includes(val("material")))
      );
      if (!el.hidden) hits++;
    }
    $("#none").hidden = hits > 0;
    $("#hits").textContent = hits + " bài học";
    $("#reset").hidden =
      !topic.value &&
      !["context", "search", "material", "missing"].some((id) => val(id));
  }
  $(".filters").addEventListener("input", () => {
    const url = new URL(location.href);
    if (topic.value) url.searchParams.set("topic", topic.value);
    else url.searchParams.delete("topic");
    history.replaceState(null, "", url);
    filter();
  });
  filter();
  if (location.hash === "#search") $("#search").focus();
}
if (slug) {
  const row = (data[slug] ??= { favorite: false, updated: 0 });
  row.updated = Date.now();
  save();
  const label = () =>
    $("#favorite").setAttribute("aria-pressed", String(row.favorite));
  label();
  listen("#favorite", () => {
    row.favorite = !row.favorite;
    save();
    label();
  });
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
export {};
