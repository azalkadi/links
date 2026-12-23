// The place name on the card's picture, in real liquid glass. The page's glass canvas lies under the picture,
// so this pill has a small canvas of its own that bends the photo behind it.
const picture = document.querySelector(".atlas-picture > img");
const label = document.querySelector(".atlas-place");
const ROOM = 8; // how much of the photo around the pill the glass may bend
const SAND = 0x9c6538; // the mud walls, as on the card's buttons

async function start() {
  if (!navigator.gpu || !picture || !label) return;
  if (matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)").matches) return;
  const { LiquidGlass, default: init } = await import("./liquid/liquid_rust_web.js");
  await init();
  await Promise.all([picture.decode(), document.fonts.ready]);

  const canvas = document.createElement("canvas");
  canvas.className = "atlas-place-glass";
  canvas.setAttribute("aria-hidden", "true");
  picture.after(canvas);
  const under = document.createElement("canvas"); // the piece of the photo behind the pill
  const scale = Math.min(2, devicePixelRatio || 1);
  let glass, id = -1, drawn = "", busy = false;

  /** A few frames, so the pill settles; the canvas then keeps the last one. */
  function settle(left = 60) {
    glass.frame(1 / 60);
    if (left) requestAnimationFrame(() => settle(left - 1));
  }

  async function draw() {
    const frame = picture.getBoundingClientRect(), box = label.getBoundingClientRect();
    if (busy || !box.width || !picture.naturalWidth) return;
    const left = box.left - frame.left - ROOM, top = box.top - frame.top - ROOM;
    const width = box.width + 2 * ROOM, height = box.height + 2 * ROOM;
    const key = [frame.width, frame.height, left, top, width, height].map(Math.round).join();
    if (key === drawn) return;
    busy = true;
    try {
      Object.assign(canvas.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
      const size = [Math.round(width * scale), Math.round(height * scale)];
      [under.width, under.height] = size;
      [canvas.width, canvas.height] = size;
      // the photo as object-fit: cover shows it
      const cover = Math.max(frame.width / picture.naturalWidth, frame.height / picture.naturalHeight);
      const wide = picture.naturalWidth * cover, tall = picture.naturalHeight * cover;
      const g = under.getContext("2d");
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.drawImage(picture, (frame.width - wide) / 2 - left, (frame.height - tall) / 2 - top, wide, tall);
      const image = await createImageBitmap(under);
      try {
        if (!glass) {
          glass = await LiquidGlass.create(canvas, image, scale);
          glass.seeThrough();
          glass.setAppearance(0, true, false, false, true);
          glass.setPhysics(false);
        }
        glass.setContent(image, ...size, scale);
      } finally { image.close(); }
      if (id >= 0) glass.remove(id);
      id = glass.add(ROOM, ROOM, box.width, box.height, -1, "clear", 0, false, false, -1, 0);
      glass.setKeepClear(id);
      glass.setFrost(id, .3);
      glass.setRefraction(id, 1.7);
      glass.setBevel(id, 9); // after refraction, which also sets the bevel
      glass.setToneAmount(id, 0);
      glass.setUntoned(id);
      glass.setStain(id, SAND, .72);
      glass.setEdge(id, .16, .55);
      settle();
      label.classList.add("engine");
      drawn = key;
    } finally { busy = false; }
  }

  const redraw = () => draw().catch(() => { canvas.remove(); label.classList.remove("engine"); });
  new ResizeObserver(redraw).observe(picture);
  new ResizeObserver(redraw).observe(label);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { drawn = ""; redraw(); } });
  redraw();
}

start().catch(() => label?.classList.remove("engine")); // without the engine the pill keeps its CSS colour
