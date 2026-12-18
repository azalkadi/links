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
      label.textContent = "تم النسخ";
      status.textContent = "تم نسخ رابط الصفحة";
    } catch {
      label.textContent = "تعذّر النسخ";
      status.textContent = "تعذّر نسخ رابط الصفحة";
    }
    reset = setTimeout(() => {
      label.textContent = "نسخ الرابط";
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
