// The tab bar in real liquid glass, built as the Aziz Hub switcher and the liquid-rust demo build theirs:
// a clear capsule, the words painted on it (setLabels), and a clear lens above them that bends them.
// It has its own canvas over the page, so what scrolls under the bar is painted for the glass to bend.
const OVER = 4; // the Hub's reach: how far the lens stands out of the bar

export async function createBar({ LiquidGlass, backdrop, surface, requestFrame }) {
  const navigation = document.querySelector(".atlas-nav");
  const bar = navigation.querySelector(".atlas-nav-links");
  const links = [...bar.querySelectorAll("a")];
  const hint = navigation.querySelector(".atlas-hint"); // the first-visit note, on the same glass canvas
  let note = -1;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (matchMedia("(prefers-reduced-transparency: reduce), (prefers-contrast: more)").matches) return null;

  const front = document.createElement("canvas");
  front.className = "atlas-bar-glass";
  front.setAttribute("aria-hidden", "true");
  navigation.before(front);
  const content = document.createElement("canvas"); // what the bar's glass bends
  const labels = document.createElement("canvas"); // the words, above the capsule and under the lens
  const page = document.createElement("canvas"); // the page's own words and pictures under the bar
  const scale = Math.min(2, devicePixelRatio || 1);
  const fit = () => {
    const { width, height } = front.getBoundingClientRect();
    return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  };

  let gl;
  try {
    [front.width, front.height] = fit();
    const seed = await createImageBitmap(front);
    try { gl = await LiquidGlass.create(front, seed, scale); } finally { seed.close(); }
  } catch {
    front.remove();
    return null;
  }
  gl.seeThrough();
  gl.setAppearance(0, true, false, false, motion.matches);
  gl.setPhysics(!motion.matches);

  let capsule = -1;
  let lens = -1;
  let size = "";
  let capsuleFrame = "";
  let lensFrame = "";
  let pageKey = "";
  let version = 0;
  let held = null;

  /** The words and pictures that are under the bar right now, painted as the page shows them. */
  function paintPage(area, width, height) {
    page.width = width;
    page.height = height;
    const g = page.getContext("2d");
    g.setTransform(scale, 0, 0, scale, -area.left * scale, -area.top * scale);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.direction = document.documentElement.dir || "rtl";
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        if (node.matches(".atlas-nav, canvas, script, style, .sr-only, [hidden]")) return NodeFilter.FILTER_REJECT;
        const box = node.getBoundingClientRect();
        if (!box.width && !box.height) return NodeFilter.FILTER_SKIP;
        return box.bottom < area.top || box.top > area.bottom ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType === Node.TEXT_NODE) {
        const style = getComputedStyle(node.parentElement);
        g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        g.fillStyle = style.color;
        for (const word of node.textContent.matchAll(/\S+/g)) {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const box = range.getBoundingClientRect();
          if (box.height && box.bottom > area.top && box.top < area.bottom) g.fillText(word[0], box.left + box.width / 2, box.top + box.height / 2);
        }
        continue;
      }
      const box = node.getBoundingClientRect();
      if (node.matches(".station-visual, .ruler-portrait, .period")) {
        g.fillStyle = getComputedStyle(node).backgroundColor;
        g.beginPath();
        g.roundRect(box.left, box.top, box.width, box.height, parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0);
        g.fill();
      }
      if (node.tagName === "IMG" && !node.closest(".hero") && node.complete && node.naturalWidth && box.width) {
        const cover = Math.max(box.width / node.naturalWidth, box.height / node.naturalHeight);
        const w = box.width / cover, h = box.height / cover;
        g.drawImage(node, (node.naturalWidth - w) / 2, (node.naturalHeight - h) / 2, w, h, box.left, box.top, box.width, box.height);
      }
    }
  }

  function paint(area, width, height) {
    if (content.width !== width || content.height !== height) {
      content.width = labels.width = width;
      content.height = labels.height = height;
    }
    const g = content.getContext("2d");
    const ratio = backdrop.width / backdrop.getBoundingClientRect().width;
    for (const layer of [backdrop, surface]) {
      if (!layer.hidden) g.drawImage(layer, 0, (area.top - layer.getBoundingClientRect().top) * ratio, area.width * ratio, area.height * ratio, 0, 0, width, height);
    }
    const key = [scrollY, width, height, version].join();
    if (key !== pageKey) {
      paintPage(area, width, height);
      pageKey = key;
    }
    // what is under shows through, dim enough that the tab names stay readable; the glass itself softens it
    g.globalAlpha = .32;
    g.drawImage(page, 0, 0);
    g.globalAlpha = 1;

    const words = labels.getContext("2d");
    words.setTransform(1, 0, 0, 1, 0, 0);
    words.clearRect(0, 0, width, height);
    words.setTransform(scale, 0, 0, scale, -area.left * scale, -area.top * scale);
    words.textAlign = "center";
    words.textBaseline = "middle";
    words.direction = document.documentElement.dir || "rtl";
    words.shadowColor = "#000000d9";
    words.shadowBlur = 8 * scale;
    for (const link of links) {
      const box = link.getBoundingClientRect(), style = getComputedStyle(link);
      words.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      words.fillStyle = link.hasAttribute("aria-current") ? "#ffffff" : "#c4c5d0";
      words.fillText(link.textContent.trim(), box.left + box.width / 2, box.top + box.height / 2, box.width - 4);
    }
    if (hint && !hint.hidden) {
      for (const node of hint.querySelectorAll("p, button")) {
        const box = node.getBoundingClientRect(), style = getComputedStyle(node);
        words.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        words.fillStyle = "#ffffff";
        if (node.tagName === "BUTTON") {
          words.shadowBlur = 0;
          words.fillStyle = "#9c6538"; // --sand
          words.beginPath();
          words.roundRect(box.left, box.top, box.width, box.height, box.height / 2);
          words.fill();
          words.fillStyle = "#ffffff";
        }
        words.fillText(node.textContent.trim(), box.left + box.width / 2, box.top + box.height / 2, box.width);
      }
    }
  }

  function shapes(area) {
    if (hint && !hint.hidden) {
      const box = hint.getBoundingClientRect();
      const at = [box.left - area.left, box.top - area.top, box.width, box.height];
      if (note < 0) {
        note = gl.add(...at, 28, "regular", 0, false, false, -1, 0);
        gl.setKeepClear(note);
        gl.setFrost(note, .7);
        gl.setRefraction(note, 1.7);
        gl.setBevel(note, 11);
        gl.setToneAmount(note, 0);
        gl.setUntoned(note);
        gl.setEdge(note, .14, .5);
      } else gl.place(note, ...at);
    } else if (note >= 0) {
      gl.remove(note);
      note = -1;
    }
    const outer = bar.getBoundingClientRect();
    const current = (links.find((link) => link.hasAttribute("aria-current")) ?? links[0]).getBoundingClientRect();
    const whole = [outer.left - area.left, outer.top - area.top, outer.width, outer.height];
    // the Hub's lens: wider than its word and taller than the bar, so it stands out of it
    const inset = Math.max(0, Math.min(current.left - outer.left, outer.right - current.right));
    const reach = inset <= 2 * OVER ? inset + OVER : OVER;
    const word = [current.left - area.left - reach, outer.top - area.top - OVER, current.width + 2 * reach, outer.height + 2 * OVER];
    if (capsule < 0) {
      capsule = gl.add(...whole, -1, "clear", 0, false, false, -1, 0);
      gl.setKeepClear(capsule);
      gl.setFrost(capsule, .3); // see-through: what is under it shows, softened, and bent at the rim
      gl.setRefraction(capsule, 1.7); // the Hub switcher's measurements
      gl.setBevel(capsule, 11); // refraction first: it also sets the bevel
      gl.setToneAmount(capsule, 0);
      gl.setUntoned(capsule); // no grey or white lift when words pass under it
      gl.setEdge(capsule, .12, .45);
      lens = gl.add(...word, -1, "clear", 0, true, true, -1, 1);
      gl.setKeepClear(lens);
      gl.setFrost(lens, 0);
      gl.setRefraction(lens, 1);
      gl.setBevel(lens, 7);
      gl.setToneAmount(lens, 0);
      gl.setUntoned(lens);
    } else {
      if (capsuleFrame !== whole.join()) gl.place(capsule, ...whole);
      if (!held && lensFrame !== word.join()) gl.setFrame(lens, ...word); // the lens springs to the new tab
    }
    capsuleFrame = whole.join();
    if (!held) lensFrame = word.join();
  }

  const changed = () => { version++; requestFrame(); };
  for (const event of ["toggle", "input", "change", "load"]) document.addEventListener(event, changed, true);
  window.addEventListener("resize", changed);
  document.fonts.addEventListener("loadingdone", changed);
  document.addEventListener("click", changed);

  // press and drag, as the Hub's switcher does: the lens follows the finger along the bar
  function move(event) {
    if (!held || held !== event.pointerId) return;
    const area = front.getBoundingClientRect(), outer = bar.getBoundingClientRect(), [, y, w, h] = gl.frameOf(lens);
    const x = Math.min(outer.right - w / 2 + OVER, Math.max(outer.left + w / 2 - OVER, event.clientX));
    gl.pointerMove(x - area.left, y + h / 2);
    requestFrame();
  }
  function release(event) {
    if (!held || held !== event.pointerId) return;
    gl.pointerUp();
    held = null;
    lensFrame = ""; // wherever the finger left it, it goes back to the current tab
    requestFrame();
  }
  bar.addEventListener("pointerdown", (event) => {
    if (held || event.button !== 0) return;
    const at = gl.frameOf(lens);
    if (!at.length) return;
    gl.pointerDown(at[0] + at[2] / 2, at[1] + at[3] / 2);
    held = event.pointerId;
    move(event);
  });
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);

  navigation.classList.add("engine");

  return {
    /** Draws one frame. Call it right after the page's own glass, while its canvas can still be copied. */
    async frame(dt) {
      front.classList.toggle("tall", Boolean(hint && !hint.hidden));
      const area = front.getBoundingClientRect();
      const [width, height] = fit();
      paint(area, width, height);
      const next = [width, height].join();
      if (next !== size) {
        front.width = width;
        front.height = height;
        const image = await createImageBitmap(content);
        try { gl.setContent(image, width, height, scale); } finally { image.close(); }
        size = next;
      } else gl.setBackdrop(content);
      gl.setLabels(labels, 1);
      shapes(area);
      return gl.frame(dt);
    },
    stop() {
      gl.free();
      front.remove();
      navigation.classList.remove("engine");
    },
  };
}
