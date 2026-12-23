import { arabicNumber, normalizeArabic } from "./shared.mjs";

// en.html is the same page in English
const english = document.documentElement.lang === "en";
const form = document.querySelector("#search-controls");
const search = document.querySelector("#search");
const chapter = document.querySelector("#chapter-choice");
const count = document.querySelector("#match-count");
const empty = document.querySelector("#empty");
const groups = [...document.querySelectorAll("[data-chapter]")].map((section) => ({
  section,
  entries: [...section.querySelectorAll("[data-station]")],
}));

function filter() {
  const terms = normalizeArabic(search.value).split(/\s+/).filter(Boolean);
  let total = 0;
  for (const { section, entries } of groups) {
    const inChapter = !chapter.value || chapter.value === section.dataset.chapter;
    let visible = 0;
    for (const entry of entries) {
      const match = inChapter && terms.every((term) => entry.dataset.search.includes(term));
      entry.hidden = !match;
      if (match) visible++;
    }
    section.hidden = visible === 0;
    total += visible;
  }
  count.value = english ? `${total} milestones` : `عدد المحطات ${arabicNumber.format(total)}`;
  empty.hidden = total > 0;
}

function showLinkedStation() {
  const station = document.getElementById(location.hash.slice(1));
  if (!station?.matches("[data-station], [data-ruler]")) return;
  if (station.hidden || station.closest("[data-chapter]")?.hidden) {
    search.value = "";
    chapter.value = "";
    filter();
  }
  const transitions = station.closest(".ruler-transitions");
  if (transitions) transitions.open = true;
  station.querySelector("[data-detail]").open = true;
  requestAnimationFrame(() => station.scrollIntoView({ block: "start" }));
}

form.hidden = false;
form.addEventListener("submit", (event) => event.preventDefault());
search.addEventListener("input", filter);
chapter.addEventListener("change", filter);
filter();

const navigation = document.querySelector(".atlas-nav");
const bar = navigation.querySelector(".atlas-nav-links");
const navigationLinks = [...bar.querySelectorAll("a")];
// each tab is its own page, side by side: the bar, or a sideways swipe, moves between them
const main = document.querySelector("main");
const footer = document.querySelector("body > footer");
const tabs = navigationLinks.map(({ hash }) => hash.slice(1));
const pages = tabs.map(() => []);
let at = 0;
for (const node of [...main.children, footer]) {
  if (!node) continue;
  at = Math.max(at, node.id === "overlap" ? 1 : tabs.indexOf(node.id)); // the chart sits with the milestones
  pages[at].push(node);
}
const places = tabs.map(() => 0); // where each page was left
// the sliding glass drop of Apple's tab bar: it marks the open page, and a finger can drag it
const lens = document.createElement("span");
lens.className = "atlas-lens";
lens.setAttribute("aria-hidden", "true");
bar.prepend(lens);
bar.classList.add("has-lens");
let current = 0;
let drag = null;
function placeLens() {
  const link = navigationLinks[current];
  lens.style.width = `${link.offsetWidth}px`;
  lens.style.translate = `${link.offsetLeft}px`;
}
bar.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  drag = { start: event.clientX, moved: false };
  lens.classList.add("pressed");
});
bar.addEventListener("pointermove", (event) => {
  if (!drag) return;
  if (!drag.moved) {
    if (Math.abs(event.clientX - drag.start) < 8) return;
    drag.moved = true;
    bar.setPointerCapture(event.pointerId);
    lens.classList.add("dragging");
  }
  const box = bar.getBoundingClientRect();
  const x = Math.max(4, Math.min(box.width - lens.offsetWidth - 4, event.clientX - box.left - lens.offsetWidth / 2));
  lens.style.translate = `${x}px`;
});
function release(event) {
  if (!drag) return;
  const { moved } = drag;
  drag = null;
  lens.classList.remove("pressed", "dragging");
  if (!moved) return;
  if (event.type === "pointerup") {
    const distance = (link) => {
      const box = link.getBoundingClientRect();
      return Math.abs(box.left + box.width / 2 - event.clientX);
    };
    navigationLinks.reduce((best, link) => (distance(link) < distance(best) ? link : best)).click();
  }
  placeLens();
}
window.addEventListener("pointerup", release);
window.addEventListener("pointercancel", release);
bar.addEventListener("dragstart", (event) => event.preventDefault());
window.addEventListener("resize", placeLens);
document.fonts?.ready.then(placeLens);
function showPage(index, top, slide = true) {
  const before = current;
  const moved = index !== before;
  if (moved) places[before] = scrollY;
  current = index;
  document.body.classList.toggle("at-start", index === 0); // the first page is exactly one screen
  pages.forEach((nodes, page) => nodes.forEach((node) => {
    node.classList.toggle("off-page", page !== index);
    node.classList.remove("page-in");
  }));
  navigationLinks.forEach((link, page) => {
    if (page === index) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (!drag?.moved) placeLens();
  // scroll first: a page still off to the side counts for nothing, so the scroll would stop short
  if (top !== null) scrollTo({ top, behavior: "instant" });
  if (moved && slide) {
    // the new page comes in from the side its tab is on: the left in Arabic, the right in English
    const side = (index > before ? 1 : -1) * (document.documentElement.dir === "rtl" ? -1 : 1);
    for (const node of pages[index]) {
      node.style.setProperty("--from", `${side * 100}%`);
      void node.offsetWidth;
      node.classList.add("page-in");
    }
  }
  window.dispatchEvent(new Event("resize")); // the glass pieces moved
}

function openTab(index) {
  history.replaceState(null, "", `#${tabs[index]}`);
  if (index === current) scrollTo({ top: 0, behavior: "smooth" });
  else showPage(index, places[index]);
}

// a link into another page opens that page first
function follow() {
  const target = location.hash ? document.getElementById(location.hash.slice(1)) : null;
  const index = !target || target === document.body ? 0 : pages.findIndex((nodes) => nodes.some((node) => node.contains(target)));
  if (index < 0) return;
  const whole = !target || target === document.body || tabs.includes(target.id);
  showPage(index, whole ? 0 : null, whole);
  if (!whole) requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
}

navigationLinks.forEach((link, index) => link.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openTab(index);
}));

let swipe = null;
document.addEventListener("pointerdown", (event) => {
  swipe = event.pointerType !== "mouse" && event.isPrimary && !event.target.closest(".atlas-nav, input, select")
    ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
});
document.addEventListener("pointerup", (event) => {
  if (!swipe || event.pointerId !== swipe.id) return;
  const across = event.clientX - swipe.x, down = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(across) < 60 || Math.abs(across) < Math.abs(down) * 1.5) return;
  const index = current + (across < 0 ? 1 : -1) * (document.documentElement.dir === "rtl" ? -1 : 1);
  if (index >= 0 && index < pages.length) openTab(index);
});

function go() {
  follow();
  showLinkedStation();
}
window.addEventListener("hashchange", go);
go();

document.addEventListener("click", async (event) => {
  const link = event.target.closest("a[data-copy]");
  if (!link || !navigator.clipboard?.writeText || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  try {
    await navigator.clipboard.writeText(link.href);
    const label = link.textContent;
    link.textContent = english ? "Link copied" : "تم نسخ الرابط";
    setTimeout(() => { link.textContent = label; }, 2000);
  } catch {
    location.hash = link.hash;
  }
});
