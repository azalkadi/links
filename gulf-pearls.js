/** Three huge gulf pearls that ride the edges of the window, half out of it, so the glass has something big to bend
 * at its borders. They go round the frame, never across the middle where the page is. He can still pick one up;
 * let go and it floats back to its place on the frame. */
/**
 * The pearl is painted once at the size it is shown on this screen (in device pixels), never stretched up from a small picture:
 * every size below (blur, shadow, radius) is written for a 640px square and scaled by `size / 640`, so a 4K screen gets a 4K pearl.
 * A faint grain over the finished ball breaks up the 8-bit banding that smooth gradients show at that size.
 */
const BASE = 640;
const MAX_SIZE = 4096;
function grain() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const data = g.createImageData(256, 256);
    for (let i = 0; i < data.data.length; i += 4) {
        const v = Math.random() * 255;
        data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
        data.data[i + 3] = 255;
    }
    g.putImageData(data, 0, 0);
    return g.createPattern(c, "repeat");
}
function pearl(size) {
    const k = size / BASE, c = document.createElement("canvas"), mid = size / 2, r = 250 * k;
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.shadowColor = "rgba(0,0,0,0.28)";
    g.shadowBlur = 55 * k;
    g.shadowOffsetY = 25 * k;
    const body = g.createRadialGradient(mid - r * .36, mid - r * .44, 0, mid, mid, r);
    body.addColorStop(.1, "#ffffff");
    body.addColorStop(.36, "#fbf2e3");
    body.addColorStop(.66, "#f5d8d4");
    body.addColorStop(1, "#c9ac8b");
    g.fillStyle = body;
    g.beginPath();
    g.arc(mid, mid, r, 0, Math.PI * 2);
    g.fill();
    g.shadowColor = "transparent";
    // the sheen that makes a pearl: faint pinks, blues and greens turning round its edge
    const sheen = g.createConicGradient(0, mid, mid);
    ["#ffd6ec", "#cfe3ff", "#d8fff0", "#fff1c9", "#ffd6ec"].forEach((c_, i) => sheen.addColorStop(i / 4, c_));
    g.globalCompositeOperation = "source-atop";
    g.strokeStyle = sheen;
    g.lineWidth = r * .34;
    g.filter = `blur(${25 * k}px)`;
    g.globalAlpha = .75;
    g.beginPath();
    g.arc(mid, mid, r * .8, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#ffffff";
    g.globalAlpha = .95;
    g.filter = `blur(${12 * k}px)`;
    g.beginPath();
    g.ellipse(mid - r * .34, mid - r * .42, r * .22, r * .14, -.7, 0, Math.PI * 2);
    g.fill();
    // huge and white they glared over the page: a warm shade over the whole ball takes the brightness down, the sheen stays
    g.filter = "none";
    g.globalAlpha = .38;
    g.fillStyle = "#2a1d17";
    g.beginPath();
    g.arc(mid, mid, r, 0, Math.PI * 2);
    g.fill();
    const noise = grain();
    if (noise) {
        g.globalAlpha = .035;
        g.fillStyle = noise;
        g.fillRect(0, 0, size, size);
    }
    return c;
}
let made = null;
/** A pearl at least `need` device pixels wide; kept until the screen asks for a very different size, so resizing the window does not repaint it. */
function art(need) {
    const size = Math.min(MAX_SIZE, Math.max(BASE, Math.ceil(need / 256) * 256));
    if (!made || made.width < size || made.width > size * 1.6)
        made = pearl(size);
    return made;
}
const PEARLS = [
    { kind: "pearl", u: .02, size: .4, sink: .1 },
    { kind: "pearl", u: .36, size: .32, sink: .14 },
    { kind: "pearl", u: .7, size: .36, sink: .06 },
].map((p) => ({ ...p, x: 0, y: 0, r: 0, turn: 0, spin: .06 }));
let W = 0, H = 0, then = 0;
let held = null;
const LAP = 260; // seconds for one trip round the frame
/** Where the frame is for this pearl: a rectangle just inside the window's edges. */
function rail(p, u) {
    const inset = p.r * p.sink, w = W - inset * 2, h = H - inset * 2, around = 2 * (w + h);
    let d = ((u % 1) + 1) % 1 * around;
    if (d < w)
        return { x: inset + d, y: inset };
    d -= w;
    if (d < h)
        return { x: inset + w, y: inset + d };
    d -= h;
    if (d < w)
        return { x: inset + w - d, y: inset + h };
    d -= w;
    return { x: inset, y: inset + h - d };
}
function fit(width, height) {
    if (width === W && height === H)
        return;
    W = width;
    H = height;
    for (const p of PEARLS) {
        p.r = Math.min(W, H) * p.size;
        const at = rail(p, p.u);
        p.x = at.x;
        p.y = at.y;
    }
}
function step(dt, calm) {
    for (const p of PEARLS) {
        if (p === held?.pearl)
            continue;
        if (!calm)
            p.u += dt / LAP;
        // it comes back to the frame smoothly if it was let go somewhere else
        const at = rail(p, p.u), k = Math.min(1, dt * (calm ? 6 : 1.6));
        p.x += (at.x - p.x) * k;
        p.y += (at.y - p.y) * k;
        p.spin += (.06 - p.spin) * Math.min(1, dt * .8);
        if (!calm)
            p.turn += p.spin * dt;
    }
}
const under = (x, y) => [...PEARLS].reverse().find((p) => Math.hypot(p.x - x, p.y - y) <= p.r);
export const overPearl = (x, y) => Boolean(under(x, y));
export const holdingPearl = () => Boolean(held);
/** Still going somewhere (matters only when motion is reduced, since otherwise they always float). */
export const pearlsBusy = () => Boolean(held) || PEARLS.some((p) => { const at = rail(p, p.u); return Math.hypot(at.x - p.x, at.y - p.y) > 1; });
export function grabPearl(x, y, _at) {
    const hit = under(x, y);
    if (!hit)
        return false;
    held = { pearl: hit, dx: hit.x - x, dy: hit.y - y };
    return true;
}
export function dragPearl(x, y, _at) {
    if (!held)
        return;
    held.pearl.x = x + held.dx;
    held.pearl.y = y + held.dy;
}
export function dropPearl(_at) {
    if (!held)
        return;
    const p = held.pearl;
    // carry on from the nearest point of its frame, so it does not swim back across the page
    let best = p.u, away = Infinity;
    for (let i = 0; i < 200; i++) {
        const u = i / 200, at = rail(p, u), d = Math.hypot(at.x - p.x, at.y - p.y);
        if (d < away) {
            away = d;
            best = u;
        }
    }
    p.u = best;
    held = null;
}
/** `now` in milliseconds. */
export function paintPearls(g, width, height, now, calm) {
    fit(width, height);
    const dt = then ? Math.min(.05, (now - then) / 1000) : 0;
    then = now;
    if (dt > 0)
        step(dt, calm);
    // the biggest pearl, in device pixels: the canvas is scaled by the page's pixel ratio before it gets here
    const scale = g.getTransform().a || 1, widest = Math.max(...PEARLS.map((p) => p.r)) * 2.56 * scale;
    const picture = art(widest);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    for (const p of PEARLS) {
        const d = p.r * 2.56;
        g.save();
        g.translate(p.x, p.y);
        g.drawImage(picture, -d / 2, -d / 2, d, d);
        g.restore();
    }
}
export { pearl as makePearlArtwork };
