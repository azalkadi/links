// Alignment guides over the whole screen, as the Hub's ?lines (components/globalized/glass/lines.ts).
// ?lines: the tiles' sides (green), the tops and bottoms of tiles and controls (pink), the middle of the page (dashed).
// ?lines=all: a line through every edge of every tile, control, picture and line of text.
const TILES = ".hero, .pick-grid a, .atlas-map, .station summary, .archive";
const CONTROLS = ".hero-actions a, .filters input, .filters select, .ruler-nav a, .explorer-heading a, .archive-links a, .ruler-archive-link a, footer a, .atlas-nav-links";
const BASIC = [
  { select: CONTROLS, down: "rgba(255, 55, 190, .8)" },
  { select: TILES, across: "rgba(48, 255, 140, .9)", down: "rgba(255, 55, 190, .8)" },
];
const ALL = [
  { select: "header *, main *, footer *", across: "rgba(255, 214, 10, .45)", down: "rgba(255, 214, 10, .45)", text: true },
  { select: CONTROLS + ", main img", across: "rgba(100, 210, 255, .75)", down: "rgba(100, 210, 255, .75)" },
  { select: TILES, across: "rgba(48, 255, 140, .95)", down: "rgba(48, 255, 140, .95)" },
];

export function drawLines(everything = false) {
  const layer = document.createElement("canvas");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;inline-size:100vw;block-size:100vh;pointer-events:none;z-index:9999";
  document.body.append(layer);
  const range = document.createRange();

  const draw = () => {
    const scale = window.devicePixelRatio || 1, width = document.documentElement.clientWidth, height = window.innerHeight;
    layer.width = innerWidth * scale;
    layer.height = height * scale;
    const pen = layer.getContext("2d");
    pen.scale(scale, scale);
    for (const { select, across, down, text } of everything ? ALL : BASIC) {
      const xs = new Set(), ys = new Set();
      for (const el of document.querySelectorAll(select)) {
        if (text) {
          if (![...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim())) continue;
          range.selectNodeContents(el);
        }
        const box = text ? range.getBoundingClientRect() : el.getBoundingClientRect();
        if (box.width < 2 || box.height < 2 || box.bottom < 0 || box.top > height) continue;
        xs.add(Math.round(box.left)).add(Math.round(box.right));
        ys.add(Math.round(box.top)).add(Math.round(box.bottom));
      }
      if (across) { pen.fillStyle = across; for (const x of xs) pen.fillRect(x, 0, 1, height); }
      if (down) { pen.fillStyle = down; for (const y of ys) pen.fillRect(0, y, width, 1); }
    }
    if (!everything) {
      pen.fillStyle = "rgba(255, 255, 255, .55)";
      for (let y = 0; y < height; y += 8) pen.fillRect(Math.round(width / 2), y, 1, 4);
    }
  };

  draw();
  setInterval(draw, 400);
}
