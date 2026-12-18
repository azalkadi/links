/** Three huge gulf pearls that ride the edges of the window, half out of it, so the glass has something big to bend
 * at its borders. They go round the frame, never across the middle where the page is. He can still pick one up;
 * let go and it floats back to its place on the frame. */
/**
 * The pearl is one picture (pearl.webp, painted once in Chrome on the PC), so every phone shows the same pearl.
 * Painting it in the visitor's browser broke on iPhone: Safari ignores the canvas blur and drew hard rings.
 */
export const pearlPicture = new Image();
pearlPicture.src = new URL("./pearl.webp", import.meta.url).href;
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
    if (!pearlPicture.complete || !pearlPicture.naturalWidth)
        return;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    for (const p of PEARLS) {
        const d = p.r * 2.56;
        g.save();
        g.translate(p.x, p.y);
        g.drawImage(pearlPicture, -d / 2, -d / 2, d, d);
        g.restore();
    }
}
