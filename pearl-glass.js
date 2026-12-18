import { pearlPicture, paintPearls } from "./gulf-pearls.js?v=3";

const field = document.querySelector("#pearl-field");
const surface = document.querySelector("#glass-stage");
const logo = document.querySelector("#logo-pearl");
const background = field.getContext("2d");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const transparency = matchMedia("(prefers-reduced-transparency: reduce)");
const contrast = matchMedia("(prefers-contrast: more)");
const pieces = new Map();
const nodes = [...document.querySelectorAll("[data-glass]")];
const BAR = "#111215"; // the page colour in style.css and theme-color
const frost = 0.4; // 60% clear
let glass;
let inputSize = "";
let scheduled = 0;
let drawing = false;
let lastFrame = 0;
let light = 0;
let appearance = "";
let appliedLight;

async function paintLogo() {
  await pearlPicture.decode();
  const context = logo.getContext("2d");
  // The picture includes shadow around the pearl: 70 of every 640 px on each side.
  const edge = pearlPicture.naturalWidth / 640;
  context?.drawImage(pearlPicture, 70 * edge, 70 * edge, 500 * edge, 500 * edge, 0, 0, logo.width, logo.height);
  wake(); // a still page (reduced motion) draws its pearls once the picture is here
}

function paintBackground(width, height, scale, time) {
  background.setTransform(scale, 0, 0, scale, 0, 0);
  background.fillStyle = BAR;
  background.fillRect(0, 0, width, height);
  const glow = background.createRadialGradient(width * .12, height * 1.02, 0, width * .12, height * 1.02, Math.max(width, height) * .62);
  glow.addColorStop(0, "rgba(120,130,255,0.10)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  background.fillStyle = glow;
  background.fillRect(0, 0, width, height);
  background.globalAlpha = .45;
  paintPearls(background, width, height, time, motion.matches);
  background.globalAlpha = 1;
  // iPhone's Safari paints its bars in one solid colour: fade the art into that colour so there is no edge
  const reach = Math.min(130, height * .17);
  for (const [edge, inner] of [[0, reach], [height, height - reach]]) {
    const fade = background.createLinearGradient(0, edge, 0, inner);
    fade.addColorStop(0, BAR);
    fade.addColorStop(.12, BAR);
    fade.addColorStop(1, BAR + "00");
    background.fillStyle = fade;
    background.fillRect(0, Math.min(edge, inner), width, reach);
  }
}

function syncGlass() {
  for (const node of nodes) {
    const { x, y, width, height } = node.getBoundingClientRect();
    let current = pieces.get(node);
    if (current && Math.abs(current.width - width) > .5) {
      glass.remove(current.id);
      pieces.delete(node);
      current = undefined;
    }
    if (!width || !height) {
      if (current) {
        glass.remove(current.id);
        pieces.delete(node);
      }
      continue;
    }
    const frame = [x, y, width, height].map(value => value.toFixed(2)).join();
    if (current) {
      if (current.frame !== frame) {
        (glass.setFrame ?? glass.place).call(glass, current.id, x, y, width, height);
        current.frame = frame;
      }
      continue;
    }
    const tool = node.dataset.glass === "tool";
    const radius = tool ? -1 : width * 0.3; // rounder than the hub tiles, as asked
    const id = glass.add(x, y, width, height, radius, "clear", 0, tool, false, -1, 0);
    glass.setFrost(id, frost);
    glass.setToneAmount(id, 0.4);
    glass.setTintStrength(id, 0.4);
    glass.setRefraction(id, tool ? 1.7 : 1.1); // gentle, so what shows inside a square lines up with what is behind it
    glass.setBevel(id, tool ? 11 : 9);
    if (node.dataset.tint) glass.setStain(id, parseInt(node.dataset.tint, 16), .38); // tinted glass, after the strength set above
    if (tool) {
      glass.setKeepClear(id);
    } else {
      
      glass.setShadow(id, 0.12, 14, 5);
      glass.setEdge(id, 0.04, 0.2);
      
    }
    pieces.set(node, { id, frame, width });
  }
}

function wake() {
  if (!scheduled && !drawing && !document.hidden) scheduled = requestAnimationFrame(render);
}

function useFallback() {
  document.documentElement.removeAttribute("data-glass-live");
  surface.hidden = true;
  glass?.free();
  glass = null;
  pieces.clear();
}

function applyPreferences() {
  const nextAppearance = [motion.matches, transparency.matches, contrast.matches].join();
  if (appearance !== nextAppearance) {
    appearance = nextAppearance;
    glass.setAppearance(frost, true, transparency.matches, contrast.matches, motion.matches);
    glass.setPhysics(!motion.matches);
  }
  const angle = motion.matches ? 0 : Math.round(light);
  if (appliedLight !== angle) {
    appliedLight = angle;
    glass.setLightAngle(angle);
  }
}

async function render(time) {
  scheduled = 0;
  if (!background) return;
  drawing = true;
  try {
    // the canvas's own size, not the window's: a scrollbar makes them differ and the glass slid off its squares
    const width = field.clientWidth;
    const height = field.clientHeight;
    const scale = Math.min(2, devicePixelRatio || 1);
    const pixels = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    const resized = field.width !== pixels[0] || field.height !== pixels[1];
    if (resized) [field.width, field.height] = pixels;
    paintBackground(width, height, scale, time);
    if (glass) {
      const size = pixels.join();
      if (size !== inputSize) {
        [surface.width, surface.height] = pixels;
        const image = await createImageBitmap(field);
        try { glass.setContent(image, ...pixels, scale); } finally { image.close(); }
        inputSize = size;
      } else {
        glass.setBackdrop(field);
      }
      applyPreferences();
      syncGlass();
      glass.frame(lastFrame ? Math.min(.05, (time - lastFrame) / 1000) : 0);
      document.documentElement.toggleAttribute("data-glass-live", !transparency.matches);
      surface.hidden = transparency.matches;
    }
  } catch {
    useFallback();
  } finally {
    drawing = false;
    lastFrame = time;
    if (!motion.matches) wake();
  }
}

async function startGlass() {
  if (!navigator.gpu || !background) return;
  try {
    const { LiquidGlass, default: init } = await import("./liquid/liquid_rust_web.js");
    await init();
    surface.width = field.width;
    surface.height = field.height;
    const image = await createImageBitmap(field);
    try { glass = await LiquidGlass.create(surface, image, Math.min(2, devicePixelRatio || 1)); } finally { image.close(); }
    glass.seeThrough();
    wake();
  } catch {
    useFallback();
  }
}

void paintLogo();
surface.hidden = true;
wake();
void startGlass();
window.addEventListener("resize", wake);
new ResizeObserver(wake).observe(document.body);
document.fonts?.ready.then(wake);
window.addEventListener("scroll", wake, { passive: true });
window.visualViewport?.addEventListener("resize", wake);
document.addEventListener("visibilitychange", wake);
for (const setting of [motion, transparency, contrast]) setting.addEventListener("change", wake);
window.addEventListener("pointermove", event => {
  light = (event.clientX / innerWidth - .5) * 36;
}, { passive: true });
