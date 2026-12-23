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
window.addEventListener("hashchange", showLinkedStation);
filter();
showLinkedStation();

const navigation = document.querySelector(".atlas-nav");
const bar = navigation.querySelector(".atlas-nav-links");
const navigationLinks = [...bar.querySelectorAll("a")];
const sections = navigationLinks.map(({ hash }) => document.getElementById(hash.slice(1)));
// the sliding glass drop of Apple's tab bar: it follows the current section, and a finger can drag it
const lens = document.createElement("span");
lens.className = "atlas-lens";
lens.setAttribute("aria-hidden", "true");
bar.prepend(lens);
bar.classList.add("has-lens");
let navigationFrame = 0;
let current = 0;
let drag = null;
function placeLens() {
  const link = navigationLinks[current];
  lens.style.width = `${link.offsetWidth}px`;
  lens.style.translate = `${link.offsetLeft}px`;
}
function updateNavigation() {
  navigationFrame = 0;
  const edge = innerHeight * .4;
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  let index = 0;
  sections.forEach((section, position) => {
    if (atEnd || section.getBoundingClientRect().top <= edge) index = position;
  });
  navigationLinks.forEach((link, position) => {
    if (position === index) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  current = index;
  if (!drag?.moved) placeLens();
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
window.addEventListener("scroll", () => {
  if (!navigationFrame) navigationFrame = requestAnimationFrame(updateNavigation);
}, { passive: true });
updateNavigation();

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

// a short note on the first visit: the tab bar is the way around
const hint = document.querySelector(".atlas-hint");
if (hint) {
  let seen = false;
  try { seen = sessionStorage.getItem("atlas-hint") === "1"; } catch {}
  hint.hidden = seen;
  const close = () => {
    hint.hidden = true;
    try { sessionStorage.setItem("atlas-hint", "1"); } catch {}
  };
  hint.querySelector("button").addEventListener("click", close);
  document.querySelector(".atlas-nav-links").addEventListener("click", close);
}
