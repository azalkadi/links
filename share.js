// words this file writes come in the language the page is showing
const say = (ar, en) => document.documentElement.lang === "en" ? en : ar;
const copy = document.querySelector(".copy");
const status = document.getElementById("copy-status");

if (copy && navigator.clipboard?.writeText) {
  copy.hidden = false;
  const label = copy.querySelector("span");
  let reset;
  copy.addEventListener("click", async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(new URL(location.pathname, location.origin).href);
      label.textContent = say("تم النسخ", "Copied");
      status.textContent = say("تم نسخ رابط الصفحة", "Page link copied");
    } catch {
      label.textContent = say("تعذّر النسخ", "Couldn’t copy");
      status.textContent = say("تعذّر نسخ رابط الصفحة", "Couldn’t copy the page link");
    }
    reset = setTimeout(() => {
      label.textContent = say("نسخ الرابط", "Copy link");
      status.textContent = "";
    }, 2400);
  });
}

if (matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) {
  for (const surface of document.querySelectorAll(".link")) {
    surface.addEventListener("pointermove", event => {
      const bounds = surface.getBoundingClientRect();
      surface.style.setProperty("--light-x", `${event.clientX - bounds.left}px`);
      surface.style.setProperty("--light-y", `${event.clientY - bounds.top}px`);
    });
  }
}

// the page keeps one size: no pinch, Ctrl+scroll or Ctrl +/- zoom (Ctrl+0 stays, so a browser that is already zoomed can reset)
for (const type of ["gesturestart", "gesturechange"]) document.addEventListener(type, event => event.preventDefault(), { passive: false });
window.addEventListener("wheel", event => {
  if (event.ctrlKey || event.metaKey) event.preventDefault();
}, { passive: false });
window.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && ["Equal", "Minus", "NumpadAdd", "NumpadSubtract"].includes(event.code)) event.preventDefault();
});

// «تبرّع» opens the choices in place of the front page; the phone's back gesture closes them
const home = document.getElementById("home");
const donate = document.getElementById("donate");
if (home && donate) {
  let openedHere = false;
  const show = () => {
    const giving = location.hash === "#donate";
    home.hidden = giving;
    donate.hidden = !giving;
    window.scrollTo(0, 0);
  };
  document.querySelector(".give").addEventListener("click", () => { openedHere = true; });
  donate.querySelector(".back").addEventListener("click", (event) => {
    event.preventDefault();
    if (openedHere) history.back();
    else {
      history.replaceState(null, "", location.pathname + location.search);
      show();
    }
  });
  window.addEventListener("hashchange", show);
  window.addEventListener("popstate", show);
  show();
}

// a tap on the username copies it
const handle = document.querySelector(".handle-copy");
if (handle && navigator.clipboard?.writeText) {
  const shown = handle.querySelector("b") ?? handle; // the name itself changes to «تم النسخ»
  const name = shown.textContent.trim();
  let back;
  handle.addEventListener("click", async () => {
    clearTimeout(back);
    try {
      await navigator.clipboard.writeText(name);
      shown.textContent = say("تم النسخ", "Copied");
      status.textContent = say("تم نسخ اسم المستخدم", "Username copied");
    } catch {
      shown.textContent = say("تعذّر النسخ", "Couldn’t copy");
      status.textContent = say("تعذّر نسخ اسم المستخدم", "Couldn’t copy the username");
    }
    back = setTimeout(() => {
      shown.textContent = name;
      status.textContent = "";
    }, 2000);
  });
}

// This PC only: the Hub's Arabic font, so the preview reads like the iPhone does. Apple's file is never published.
if (location.hostname === "127.0.0.1") {
  fetch("./history/local/sf-arabic.wasm").then((file) => file.ok ? file.arrayBuffer() : Promise.reject()).then((bytes) =>
    new FontFace("Hub Arabic", bytes, { weight: "100 900", unicodeRange: "U+0600-06FF, U+0750-077F, U+0870-08FF, U+200C-200F, U+FB50-FDFF, U+FE70-FEFF" }).load()
  ).then((face) => document.fonts.add(face), () => {});
}
