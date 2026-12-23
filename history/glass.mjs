import { pearlPicture, paintPearls } from "../gulf-pearls.js?v=3";
import { createBar } from "./bar.mjs";

const surface = document.querySelector("#atlas-glass");
const root = document.documentElement;
const transparency = matchMedia("(prefers-reduced-transparency: reduce)");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const contrast = matchMedia("(prefers-contrast: more)");
const narrow = matchMedia("(max-width: 680px)");
const BAR = "#111215"; // the link page's colour
const T = .5; // the UI kit's transparency
const SAND = 0x9c6538; // the mud walls in the cover photo

// the picture the glass bends, shown under it: the page colour, the link page's pearls and the cover photo
const backdrop = document.createElement("canvas");
backdrop.className = "atlas-liquid-scene";
backdrop.setAttribute("aria-hidden", "true");
surface.before(backdrop);
const context = backdrop.getContext("2d");
const hero = document.querySelector(".hero");
const photo = hero.querySelector(":scope > img");

// Which piece of the UI kit each part of the page is. The tab bar has its own glass (bar.mjs).
const KINDS = [
  ["tile", ".pick-grid a, .atlas-map, .station summary, .archive, .station-content, .ruler-transitions > summary, #empty"],
  ["field", ".filters input, .filters select"],
  ["primary", ".hero-actions .primary"],
  ["sand", ".hero-credit"],
  ["tool", ".hero-actions a:not(.primary), .ruler-nav a, .explorer-heading a, .station-actions a, .archive-links a, .ruler-archive-link a, footer a"],
];
for (const [kind, selector] of KINDS) for (const node of document.querySelectorAll(selector)) node.dataset.atlasPane = kind;
const panes = [...document.querySelectorAll("[data-atlas-pane]")];
const active = new Map();
let glass;
let bar; // the tab bar's own glass, over the page
let held = null;
let frameId = 0;
let drawing = false;
let dirty = false;
let last = 0;
let inputSize = "";
let appearance = "";

/** The cover photo and its shade, painted where the page has them, so the buttons on it can bend it. */
function paintHero(width, height) {
  const box = hero.getBoundingClientRect();
  if (!photo.complete || !photo.naturalWidth || box.bottom < 0 || box.top > height || box.right < 0 || box.left > width) return;
  const [px, py] = getComputedStyle(photo).objectPosition.split(" ").map((value) => parseFloat(value) / 100);
  const cover = Math.max(box.width / photo.naturalWidth, box.height / photo.naturalHeight);
  const w = box.width / cover, h = box.height / cover;
  context.save();
  context.beginPath();
  context.roundRect(box.left, box.top, box.width, box.height, parseFloat(getComputedStyle(hero).borderTopLeftRadius) || 0);
  context.clip();
  context.drawImage(photo, (photo.naturalWidth - w) * px, (photo.naturalHeight - h) * py, w, h, box.left, box.top, box.width, box.height);
  const shade = narrow.matches
    ? context.createLinearGradient(0, box.bottom, 0, box.top)
    : context.createLinearGradient(box.right, 0, box.left, 0);
  for (const [at, color] of narrow.matches
    ? [[.06, "#111215fa"], [.46, "#111215d4"], [1, "#1112151c"]]
    : [[0, "#111215f7"], [.26, "#111215dc"], [.61, "#11121587"], [1, "#1112150e"]]) shade.addColorStop(at, color);
  context.fillStyle = shade;
  context.fillRect(box.left, box.top, box.width, box.height);
  context.restore();
}

function drawBackdrop(width, height, scale, time) {
  // the link page's background: its page colour, one soft glow, the pearls, faded into the phone's bar colour
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.fillStyle = BAR;
  context.fillRect(0, 0, width, height);
  const glow = context.createRadialGradient(width * .12, height * 1.02, 0, width * .12, height * 1.02, Math.max(width, height) * .62);
  glow.addColorStop(0, "rgba(120,130,255,0.10)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = .22; // softer than the link page: here there is a lot of text to read over them
  paintPearls(context, width, height, time, motion.matches);
  context.globalAlpha = 1;
  const reach = Math.min(130, height * .17);
  for (const [edge, inner] of [[0, reach], [height, height - reach]]) {
    const fade = context.createLinearGradient(0, edge, 0, inner);
    fade.addColorStop(0, BAR);
    fade.addColorStop(.12, BAR);
    fade.addColorStop(1, BAR + "00");
    context.fillStyle = fade;
    context.fillRect(0, Math.min(edge, inner), width, reach);
  }
  if (root.hasAttribute("data-atlas-liquid")) paintHero(width, height);
}

/** The UI kit's settings for each piece (components/globalized/glass/glass.ts in the Hub). */
function dress(id, kind) {
  if (kind === "sand") glass.setStain(id, SAND, .8);
  else if (kind === "primary") {
    glass.setStain(id, SAND, .95);
    glass.setToneAmount(id, 0);
  }
  else if (kind === "tile") {
    const lift = Math.min(1, T * 2);
    glass.setFrost(id, T);
    glass.setToneAmount(id, lift);
    glass.setShadow(id, .14 * lift, 28, 10);
    glass.setRefraction(id, 2.2);
    glass.setBevel(id, 34); // refraction first: it also sets the bevel
    glass.setEdge(id, .04, .2);
    glass.setStain(id, 0x222224, 0);
  } else {
    glass.setKeepClear(id);
    glass.setFrost(id, T);
    glass.setRefraction(id, 1.7);
    glass.setBevel(id, 11);
    glass.setEdge(id, .14, .5); // a lit rim: a button must read as one on a dark page
  }
}

function syncPanes(width, height) {
  for (const pane of panes) {
    const { x, y, width: w, height: h } = pane.getBoundingClientRect();
    const disclosureParent = pane.matches("summary") ? pane.parentElement.parentElement : pane;
    const hiddenByDisclosure = disclosureParent?.closest("details:not([open])");
    const visible = !hiddenByDisclosure && w > 1 && h > 1 && x < width && x + w > 0 && y < height && y + h > 0;
    let item = active.get(pane);
    if (!visible) {
      if (item) glass.remove(item.id);
      active.delete(pane);
      continue;
    }
    if (!item) {
      const kind = pane.dataset.atlasPane;
      const round = kind === "tool" || kind === "primary" || kind === "sand";
      const radius = round ? -1 : Math.min(parseFloat(getComputedStyle(pane).borderTopLeftRadius) || 12, w / 2, h / 2);
      const material = kind === "primary" ? "tinted" : kind === "tile" ? "clear" : "regular";
      const id = glass.add(x, y, w, h, radius, material, kind === "primary" ? SAND : 0, round, false, -1, kind === "tile" ? 0 : 1);
      dress(id, kind);
      item = { id, x, y, w, h };
      active.set(pane, item);
    } else if (held?.item !== item && (item.x !== x || item.y !== y || item.w !== w || item.h !== h)) {
      glass.place(item.id, x, y, w, h); // at once: a scrolled piece must not lag behind its words
      Object.assign(item, { x, y, w, h });
    }
  }
}

function stopGlass() {
  root.removeAttribute("data-atlas-liquid");
  surface.hidden = true;
  active.clear();
  held = null;
  glass?.free();
  glass = null;
}

function requestFrame() {
  dirty = true;
  if (!drawing && !frameId && !document.hidden) frameId = requestAnimationFrame(render);
}

async function drawGlass(width, height, scale, pixelWidth, pixelHeight, dt) {
  if (transparency.matches || contrast.matches) {
    root.removeAttribute("data-atlas-liquid");
    surface.hidden = true;
    return false;
  }
  surface.hidden = false;
  const size = [pixelWidth, pixelHeight, scale].join();
  if (size !== inputSize) {
    surface.width = pixelWidth;
    surface.height = pixelHeight;
    const image = await createImageBitmap(backdrop);
    try { glass.setContent(image, pixelWidth, pixelHeight, scale); } finally { image.close(); }
    inputSize = size;
  } else {
    glass.setBackdrop(backdrop);
  }
  if (appearance !== String(motion.matches)) {
    glass.setAppearance(T, true, false, false, motion.matches);
    glass.setPhysics(!motion.matches);
    appearance = String(motion.matches);
  }
  syncPanes(width, height);
  const moving = glass.frame(dt);
  if (!root.hasAttribute("data-atlas-liquid")) {
    root.setAttribute("data-atlas-liquid", "");
    dirty = true; // one more pass, now with the photo on the backdrop
  }
  return moving;
}

async function render(time) {
  frameId = 0;
  drawing = true;
  dirty = false;
  const dt = last ? Math.min(.05, (time - last) / 1000) : 1 / 60;
  last = time;
  try {
    const { width, height } = backdrop.getBoundingClientRect();
    const scale = Math.min(2, devicePixelRatio || 1);
    const pixelWidth = Math.max(1, Math.round(width * scale));
    const pixelHeight = Math.max(1, Math.round(height * scale));
    if (backdrop.width !== pixelWidth || backdrop.height !== pixelHeight) {
      backdrop.width = pixelWidth;
      backdrop.height = pixelHeight;
    }
    drawBackdrop(width, height, scale, time);
    if (glass && await drawGlass(width, height, scale, pixelWidth, pixelHeight, dt)) dirty = true;
    if (bar && await bar.frame(dt)) dirty = true;
  } catch {
    bar?.stop();
    bar = null;
    stopGlass();
  } finally {
    drawing = false;
    if (dirty || !motion.matches) requestFrame(); // the pearls drift unless motion is reduced
  }
}

// a button swells under the finger, as in the kit
document.addEventListener("pointerdown", (event) => {
  const node = event.target.closest?.('[data-atlas-pane="tool"], [data-atlas-pane="primary"]');
  const item = node && active.get(node);
  if (!glass || !item || held || event.button || !event.isPrimary) return;
  const at = glass.frameOf(item.id);
  if (!at.length) return;
  glass.pointerDown(at[0] + at[2] / 2, at[1] + at[3] / 2);
  held = { item, pointer: event.pointerId };
  requestFrame();
});
function release(event) {
  if (!held || held.pointer !== event.pointerId) return;
  glass?.pointerUp();
  held.item.x = NaN; // back to its own place
  held = null;
  requestFrame();
}

async function start() {
  if (!context) return;
  // This PC only: the Hub's Arabic font, so the preview reads like the iPhone does. Apple's file is never published.
  // (The preview server only hands out the types it knows, hence the name.)
  if (location.hostname === "127.0.0.1") {
    fetch("./local/sf-arabic.wasm").then((file) => file.ok ? file.arrayBuffer() : Promise.reject()).then((bytes) =>
      new FontFace("Hub Arabic", bytes, { weight: "100 900", unicodeRange: "U+0600-06FF, U+0750-077F, U+0870-08FF, U+200C-200F, U+FB50-FDFF, U+FE70-FEFF" }).load()
    ).then((face) => { document.fonts.add(face); requestFrame(); }, () => {});
  }
  // alignment guides, as in the Hub: ?lines, or ?lines=all
  const lines = new URLSearchParams(location.search).get("lines");
  if (lines !== null) void import("./lines.mjs").then(({ drawLines }) => drawLines(lines === "all"));
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", requestFrame);
  window.visualViewport?.addEventListener("resize", requestFrame);
  document.addEventListener("toggle", requestFrame, true);
  document.addEventListener("visibilitychange", requestFrame);
  for (const setting of [transparency, motion, contrast]) setting.addEventListener("change", requestFrame);
  new ResizeObserver(requestFrame).observe(document.body);
  pearlPicture.decode().then(requestFrame, () => {});
  photo.decode().then(requestFrame, () => {});
  requestFrame();
  if (!navigator.gpu) return;
  try {
    const { LiquidGlass, default: init } = await import("../liquid/liquid_rust_web.js");
    await init();
    const image = await createImageBitmap(backdrop);
    try { glass = await LiquidGlass.create(surface, image, 1); } finally { image.close(); }
    glass.seeThrough();
    requestFrame();
    bar = await createBar({ LiquidGlass, backdrop, surface, requestFrame });
    requestFrame();
  } catch {
    stopGlass();
  }
}

void start();
