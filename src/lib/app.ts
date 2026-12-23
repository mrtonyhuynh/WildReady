const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const all = (s: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(s));
const listen = (s: string, fn: () => void) =>
  $(s)?.addEventListener("click", fn);
const key = "wildready-v1";
type State = {
  step: number;
  seen: string[];
  completed: boolean;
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
  const featured = $("#learn").dataset.feature!;
  if (data[featured])
    $("#learn span").textContent = data[featured].completed
      ? "Ôn lại"
      : "Học tiếp";
  if (latest && latest[0] !== featured) {
    resume.hidden = false;
    resume.href = "/bai-hoc/" + latest[0] + "/";
    $("#resume span").textContent =
      (latest[1].completed ? "Ôn lại · " : "Học tiếp · ") + titles[latest[0]];
  }
}
for (const node of all("[data-progress]")) {
  const row = data[node.dataset.progress!];
  node.textContent = row?.completed
    ? "Đã hoàn thành"
    : row?.seen?.length ===
        Number(node.closest<HTMLElement>("[data-entry]")?.dataset.length)
      ? "Đã xem"
      : row
        ? "Đang học"
        : "";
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
    (el) => data[el.dataset.entry!]?.completed,
  ).length;
  $("#score").textContent =
    count + "/" + document.body.dataset.count + " bài đã hoàn thành";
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
  const cards = all("[data-step]"),
    n = cards.length;
  const row = (data[slug] ??= {
    step: 1,
    seen: [],
    completed: false,
    favorite: false,
    updated: 0,
  });
  let index = cards.findIndex((c) => "#" + c.id === location.hash);
  if (index < 0) index = Math.min(n - 1, Math.max(0, row.step - 1));
  let list = false;
  function record() {
    if (index >= n) return;
    row.step = index + 1;
    row.updated = Date.now();
    if (!row.seen.includes(cards[index].id)) row.seen.push(cards[index].id);
    save();
  }
  function label() {
    $("#position").textContent =
      index === n
        ? "Câu hỏi cuối bài"
        : "Bước " + (index + 1) + " / " + n + " · 1 phút";
    $<HTMLProgressElement>("#bar").value = index + 1;
  }
  function show(scroll = false) {
    const quiz = index === n;
    cards.forEach((c, i) => (c.hidden = quiz || (!list && i !== index)));
    $("#quiz").hidden = !quiz;
    $("#next").hidden = quiz;
    $("#mode").hidden = quiz;
    $("#mode span").textContent = list ? "Từng bước" : "Tất cả";
    $("#next span").textContent = list || index === n - 1 ? "Kiểm tra" : "Tiếp";
    $("#prev").hidden = list;
    $<HTMLButtonElement>("#prev").disabled = !index;
    $("#prev").lastChild!.textContent = quiz ? " Xem lại" : " Trước";
    $("#favorite").setAttribute("aria-pressed", String(row.favorite));
    label();
    record();
    if (scroll) $(".reader").scrollIntoView({ block: "start" });
  }
  function move(delta: number) {
    if (list && delta < 0) return;
    index = list ? n : Math.max(0, Math.min(index + delta, n));
    list = false;
    show(true);
  }
  listen("#next", () => move(1));
  listen("#prev", () => move(-1));
  listen("#favorite", () => {
    row.favorite = !row.favorite;
    save();
    $("#favorite").setAttribute("aria-pressed", String(row.favorite));
  });
  listen("#mode", () => {
    list = !list;
    show(!list);
    if (list) cards[index].scrollIntoView({ block: "center" });
  });
  window.addEventListener(
    "scroll",
    () => {
      if (!list) return;
      const distance = (c: HTMLElement) =>
        Math.abs(
          c.getBoundingClientRect().top + c.offsetHeight / 2 - innerHeight / 2,
        );
      const near = cards.reduce((a, b) => (distance(a) < distance(b) ? a : b));
      if (cards[index] !== near) {
        index = cards.indexOf(near);
        label();
        record();
      }
    },
    { passive: true },
  );
  document.addEventListener("keydown", (e) => {
    if (
      !list &&
      !e.altKey &&
      !e.metaKey &&
      ["ArrowRight", "ArrowLeft"].includes(e.key)
    )
      move(e.key === "ArrowRight" ? 1 : -1);
  });
  let start: Touch | undefined;
  $("#deck").addEventListener("touchstart", (e) => (start = e.touches[0]), {
    passive: true,
  });
  $("#deck").addEventListener("touchend", (e) => {
    if (!start || list) return;
    const end = e.changedTouches[0],
      dx = start.clientX - end.clientX;
    if (
      Math.abs(dx) > 55 &&
      Math.abs(dx) > Math.abs(end.clientY - start.clientY) * 1.6
    )
      move(dx > 0 ? 1 : -1);
    start = undefined;
  });
  for (const btn of all("[data-answer]"))
    btn.onclick = () => {
      const ok = btn.dataset.correct === "true";
      all("[data-answer]").forEach((b) => b.removeAttribute("aria-pressed"));
      btn.setAttribute("aria-pressed", "true");
      $("#feedback").textContent = ok
        ? "Chính xác! Bạn đã hoàn thành bài."
        : "Chưa đúng. Hãy thử lại.";
      $("#reason").hidden = false;
      if (ok) {
        row.completed = true;
        save();
      }
      if ($("#nextLesson")) $("#nextLesson").hidden = !row.completed;
      if (row.completed) $("#finish").textContent = "Xem lộ trình →";
    };
  show();
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
export {};
