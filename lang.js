// The page is written in Arabic. «English» swaps every word for what its data-en* attributes hold, and back.
const root = document.documentElement;
const button = document.querySelector(".lang");
const title = document.title;

// each kind of thing that changes: the attribute holding the English, and how to read and write the thing
const swaps = [
  ["data-en", (el) => el.textContent, (el, value) => { el.textContent = value; }],
  ...[["data-en-src", "src"], ["data-en-alt", "alt"], ["data-en-width", "width"], ["data-en-height", "height"],
    ["data-en-label", "aria-label"], ["data-en-href", "href"]]
    .map(([from, name]) => [from, (el) => el.getAttribute(name), (el, value) => el.setAttribute(name, value)]),
];
const arabic = swaps.map(() => new WeakMap());

function show(language) {
  const english = language === "en";
  swaps.forEach(([from, read, write], index) => {
    for (const el of document.querySelectorAll(`[${from}]`)) {
      if (!arabic[index].has(el)) arabic[index].set(el, read(el));
      write(el, english ? el.getAttribute(from) : arabic[index].get(el));
    }
  });
  root.lang = english ? "en" : "ar";
  root.dir = english ? "ltr" : "rtl";
  document.title = english ? "Aziz Space" : title;
  button.textContent = english ? "ع" : "EN";
  button.setAttribute("aria-label", english ? "العربية" : "English");
  button.lang = english ? "ar" : "en";
  window.dispatchEvent(new Event("resize")); // the glass redraws where things moved
}

const asked = new URLSearchParams(location.search).get("lang");
let language = asked ?? localStorage.getItem("lang") ?? "ar";
if (asked) localStorage.setItem("lang", asked);
if (language === "en") show("en");
button.hidden = false;
button.addEventListener("click", () => {
  language = root.lang === "en" ? "ar" : "en";
  localStorage.setItem("lang", language);
  show(language);
});
