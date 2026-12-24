import { pearlPicture, paintPearls, softenPearls } from "./gulf-pearls.js?v=5";

softenPearls();

const field = document.querySelector("#pearl-field");
const surface = document.querySelector("#glass-stage");
const background = field.getContext("2d");
// An iPhone scrolls the page without waiting for scripts, so the glass canvas is as tall as the page and
// scrolls with it. What it bends is painted here: the pearls where the screen has them right now.
const scene = document.createElement("canvas");
const sceneContext = scene.getContext("2d");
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

function paintBackground(width, height, scale, time) {
  background.setTransform(scale, 0, 0, scale, 0, 0);
  background.fillStyle = BAR;
  background.fillRect(0, 0, width, height);
  const glow = background.createRadialGradient(width * .12, height * 1.02, 0, width * .12, height * 1.02, Math.max(width, height) * .62);
  glow.addColorStop(0, "rgba(120,130,255,0.10)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  background.fillStyle = glow;
  background.fillRect(0, 0, width, height);
  // the evening light of the picture, on the page round it
  const dusk = background.createRadialGradient(width * .5, height * .46, 0, width * .5, height * .46, Math.max(width, height * .62));
  const near = location.hash === "#donate" ? .06 : .24; // no picture there to glow
  dusk.addColorStop(0, `rgba(206,140,84,${near})`);
  dusk.addColorStop(.55, `rgba(156,101,56,${near * .375})`);
  dusk.addColorStop(1, "rgba(156,101,56,0)");
  background.fillStyle = dusk;
  background.fillRect(0, 0, width, height);
  background.globalAlpha = .12; // out of focus and barely there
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

/** Sizes the glass canvas to the page and paints what is behind it. */
function paintScene(pixelWidth, height, scale) {
  const tall = Math.ceil(document.body.getBoundingClientRect().height);
  const pixelHeight = Math.max(1, Math.round(tall * scale));
  if (scene.width !== pixelWidth || scene.height !== pixelHeight) [scene.width, scene.height] = [pixelWidth, pixelHeight];
  surface.style.blockSize = `${tall}px`;
  sceneContext.fillStyle = BAR;
  sceneContext.fillRect(0, 0, pixelWidth, pixelHeight);
  sceneContext.drawImage(field, 0, scrollY * scale, pixelWidth, height * scale);
  return [pixelWidth, pixelHeight];
}

function syncGlass() {
  for (const node of nodes) {
    const box = node.getBoundingClientRect();
    const { width, height } = box;
    const x = box.x + scrollX, y = box.y + scrollY; // the place on the page, which scrolling leaves alone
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
    const inner = node.dataset.glass === "inner"; // a button sitting on another piece of glass
    // squares and the card take their corner from the page's CSS, so they always match
    const radius = tool ? -1 : parseFloat(getComputedStyle(node).borderTopLeftRadius);
    const button = tool || inner;
    const id = glass.add(x, y, width, height, radius, "clear", 0, button, false, -1, inner ? 1 : 0);
    glass.setFrost(id, frost);
    glass.setToneAmount(id, 0.4);
    glass.setTintStrength(id, 0.4);
    glass.setRefraction(id, button ? 1.7 : 1.1); // gentle, so what shows inside a square lines up with what is behind it
    glass.setBevel(id, button ? 11 : 9);
    if (node.dataset.tint) glass.setStain(id, parseInt(node.dataset.tint, 16), inner ? .34 : .62); // tinted glass, after the strength set above // tinted glass, after the strength set above
    if (button) {
      glass.setKeepClear(id);
      if (inner) glass.setEdge(id, 0.14, 0.5); // a lit rim, or it is lost on the card's glass
    } else {
      
      glass.setShadow(id, 0.12, 14, 5);
      if (node.classList.contains("app")) { // an iPhone icon in Clear: no fog, a deep bent edge, a bright rim
        glass.setFrost(id, 0);
        glass.setKeepClear(id);
        glass.setToneAmount(id, .25);
        glass.setRefraction(id, 2.4);
        glass.setBevel(id, 20);
        glass.setShadow(id, .3, 18, 8);
        glass.setEdge(id, .22, 1);
      } else glass.setEdge(id, 0.04, 0.2);
      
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
      const whole = paintScene(pixels[0], height, scale);
      const size = whole.join();
      if (size !== inputSize) {
        [surface.width, surface.height] = whole;
        const image = await createImageBitmap(scene);
        try { glass.setContent(image, ...whole, scale); } finally { image.close(); }
        inputSize = size;
      } else {
        glass.setBackdrop(scene);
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

pearlPicture.decode().then(wake, () => {}); // a still page (reduced motion) draws its pearls once the picture is here
surface.hidden = true;
wake();
void startGlass();
window.addEventListener("resize", wake);
window.addEventListener("hashchange", wake);
window.addEventListener("popstate", wake);
new ResizeObserver(wake).observe(document.body);
document.fonts?.ready.then(wake);
window.addEventListener("scroll", wake, { passive: true });
window.visualViewport?.addEventListener("resize", wake);
document.addEventListener("visibilitychange", wake);
for (const setting of [motion, transparency, contrast]) setting.addEventListener("change", wake);
window.addEventListener("pointermove", event => {
  light = (event.clientX / innerWidth - .5) * 36;
}, { passive: true });
