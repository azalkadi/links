import { pearlPicture, paintPearls, softenPearls } from "../gulf-pearls.js?v=5";
softenPearls(); // out of focus, as on the link page
import { createBar } from "./bar.mjs?v=2";

const surface = document.querySelector("#atlas-glass");
const root = document.documentElement;
const transparency = matchMedia("(prefers-reduced-transparency: reduce)");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const contrast = matchMedia("(prefers-contrast: more)");
// Phones and tablets scroll the page ahead of its scripts, so a glass canvas that follows the screen flickers there.
// Their cards carry their own glass (atlas.css, the same look) and only the tab bar runs the live engine.
const touch = matchMedia("(hover: none) and (pointer: coarse)").matches;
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

// An iPhone scrolls the page without waiting for scripts, so glass held still on the screen and redrawn
// trails behind the words. The glass canvas therefore sits in the page, two screens tall, and scrolls with
// it; it only moves (and repaints) as the screen nears one of its edges. What it bends is painted here,
// and the cover photo gets a copy in the page, under the glass.
const scene = document.createElement("canvas");
const sceneContext = scene.getContext("2d");
const cover = document.createElement("div");
cover.className = "atlas-cover";
cover.setAttribute("aria-hidden", "true");
cover.append(photo.cloneNode());
surface.before(cover);
let anchor = 0; // where the glass canvas starts, down the page
let tall = 0;

// Which piece of the UI kit each part of the page is. The tab bar has its own glass (bar.mjs).
const KINDS = [
  ["tile", ".pick-grid a, .atlas-map, .station summary, .archive, .station-content, .ruler-transitions > summary, #empty"],
  ["field", ".filters input, .filters select"],
  ["primary", ".hero-actions .primary"],
  ["sand", ".hero-credit"],
  ["tool", ".hero-actions a:not(.primary), .ruler-nav a, .explorer-heading a, .station-actions a, .ruler-archive-link a, footer a"],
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

/** The cover photo and its shade, painted where the glass canvas has them, so the buttons on it can bend it. */
function paintHero(shift) {
  const box = hero.getBoundingClientRect();
  if (!box.width) return; // on another tab's page
  const top = box.top + shift, bottom = box.bottom + shift;
  if (!photo.complete || !photo.naturalWidth || bottom < 0 || top > tall) return;
  const [px, py] = getComputedStyle(photo).objectPosition.split(" ").map((value) => parseFloat(value) / 100);
  const fit = Math.max(box.width / photo.naturalWidth, box.height / photo.naturalHeight);
  const w = box.width / fit, h = box.height / fit;
  sceneContext.save();
  sceneContext.beginPath();
  sceneContext.roundRect(box.left, top, box.width, box.height, parseFloat(getComputedStyle(hero).borderTopLeftRadius) || 0);
  sceneContext.clip();
  sceneContext.drawImage(photo, (photo.naturalWidth - w) * px, (photo.naturalHeight - h) * py, w, h, box.left, top, box.width, box.height);
  const shade = sceneContext.createLinearGradient(0, bottom, 0, top);
  for (const [at, color] of [[.06, "#111215fa"], [.46, "#111215d4"], [1, "#1112151c"]]) shade.addColorStop(at, color);
  sceneContext.fillStyle = shade;
  sceneContext.fillRect(box.left, top, box.width, box.height);
  sceneContext.restore();
}

/** Keeps the glass canvas around the screen, and puts the photo's copy under the real one's words. */
function placeSurface() {
  const view = innerHeight;
  const flow = Math.max(view, Math.ceil(document.body.getBoundingClientRect().height));
  if (!tall || tall > flow || tall < Math.min(flow, view * 1.6) || tall > view * 2.6) tall = Math.round(Math.min(flow, view * 2));
  const near = view * .25;
  if (anchor + tall > flow || (anchor > 0 && scrollY - anchor < near) || (anchor + tall < flow && anchor + tall - scrollY - view < near))
    anchor = Math.round(Math.max(0, Math.min(flow - tall, scrollY - (tall - view) / 2)));
  surface.style.top = `${anchor}px`;
  surface.style.height = `${tall}px`;
  const box = hero.getBoundingClientRect();
  Object.assign(cover.style, { top: `${box.top + scrollY}px`, left: `${box.left + scrollX}px`, width: `${box.width}px`, height: `${box.height}px` });
}

/** What the glass bends: the page's background as the screen has it now, and the cover photo. */
function drawScene(width, scale) {
  const pixelWidth = Math.max(1, Math.round(width * scale));
  const pixelHeight = Math.max(1, Math.round(tall * scale));
  if (scene.width !== pixelWidth || scene.height !== pixelHeight) {
    scene.width = pixelWidth;
    scene.height = pixelHeight;
  }
  const shift = scrollY - anchor;
  sceneContext.setTransform(scale, 0, 0, scale, 0, 0);
  sceneContext.fillStyle = BAR;
  sceneContext.fillRect(0, 0, width, tall);
  sceneContext.drawImage(backdrop, 0, shift, width, backdrop.getBoundingClientRect().height);
  paintHero(shift);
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
  context.globalAlpha = .12; // out of focus and barely there, as on the link page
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

function syncPanes(width) {
  const top = surface.getBoundingClientRect().top; // pieces are placed on the canvas, so scrolling leaves them alone
  for (const pane of panes) {
    const box = pane.getBoundingClientRect();
    const { x, width: w, height: h } = box;
    const y = box.y - top;
    const disclosureParent = pane.matches("summary") ? pane.parentElement.parentElement : pane;
    const hiddenByDisclosure = disclosureParent?.closest("details:not([open])");
    const visible = !hiddenByDisclosure && w > 1 && h > 1 && x < width && x + w > 0 && y < tall && y + h > 0;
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
    } else if (held?.item !== item && !([x - item.x, y - item.y, w - item.w, h - item.h].every((off) => Math.abs(off) < .5))) {
      glass.place(item.id, x, y, w, h); // at once: a moved piece must not lag behind its words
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

async function drawGlass(width, scale, dt) {
  if (transparency.matches || contrast.matches) {
    root.removeAttribute("data-atlas-liquid");
    surface.hidden = true;
    return false;
  }
  surface.hidden = false;
  placeSurface();
  drawScene(width, scale);
  const { width: pixelWidth, height: pixelHeight } = scene;
  const size = [pixelWidth, pixelHeight, scale].join();
  if (size !== inputSize) {
    surface.width = pixelWidth;
    surface.height = pixelHeight;
    const image = await createImageBitmap(scene);
    try { glass.setContent(image, pixelWidth, pixelHeight, scale); } finally { image.close(); }
    inputSize = size;
  } else {
    glass.setBackdrop(scene);
  }
  if (appearance !== String(motion.matches)) {
    glass.setAppearance(T, true, false, false, motion.matches);
    glass.setPhysics(!motion.matches);
    appearance = String(motion.matches);
  }
  syncPanes(width);
  const moving = glass.frame(dt);
  if (!root.hasAttribute("data-atlas-liquid")) {
    root.setAttribute("data-atlas-liquid", "");
    dirty = true; // one more pass, now that the photo's copy is showing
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
    if (glass && await drawGlass(width, scale, dt)) dirty = true;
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
    if (touch) surface.hidden = true;
    else {
      const image = await createImageBitmap(backdrop);
      try { glass = await LiquidGlass.create(surface, image, 1); } finally { image.close(); }
      glass.seeThrough();
      requestFrame();
    }
    bar = await createBar({ LiquidGlass, backdrop, surface, requestFrame });
    requestFrame();
  } catch {
    stopGlass();
  }
}

void start();
