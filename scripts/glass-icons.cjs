// The four app logos alone, with their shadow, in their own colours (no colours given) or in one; the page's live glass is the plate behind them.
// node glass-icons.cjs <folder of the four 512px pngs> <out> [<logo top> <logo bottom>]
const { chromium } = require("playwright-core"), fs = require("fs");
const [src, out, ...ink] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true }), p = await b.newPage();
  p.on("pageerror", e => console.log(e.message));
  for (const n of ["instagram", "tiktok", "youtube", "snapchat"]) {
    const url = "data:image/png;base64," + fs.readFileSync(`${src}/${n}.png`).toString("base64");
    const r = await p.evaluate(async ([n, url, ink]) => {
      const own = !ink.length, tone = ink.map(h => [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16) / 255)), N = 1024, T = N * N, F = () => new Float32Array(T), clip = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
      const image = new Image(); image.src = url; await image.decode();
      const cv = (w) => { const c = document.createElement("canvas"); c.width = c.height = w; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; return [c, g]; };
      const blur = (a, s) => { const r = Math.ceil(s * 3), k = []; let sum = 0; for (let i = -r; i <= r; i++) { k.push(Math.exp(-i * i / (2 * s * s))); sum += k.at(-1); }
        for (const [d, e] of [[1, N], [N, 1]]) { const o = F(); for (let l = 0; l < N; l++) for (let i = 0; i < N; i++) { let v = 0; for (let j = -r; j <= r; j++) { const q = i + j; if (q >= 0 && q < N) v += a[l * e + q * d] * k[j + r]; } o[l * e + i * d] = v / sum; } a = o; } return a; };
      const lit = (a, s) => { const h = blur(a, s), f = F(), e = F(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x, gx = h[i + 1] - h[i - 1], gy = h[i + N] - h[i - N]; f[i] = (gx * .5 + gy * .866) / (Math.hypot(gx, gy) + 1e-9); e[i] = clip(1 - (h[i] - .5) * 2) * a[i]; } return [f, e]; };
      // Apple's continuous corner
      const [pc, pg] = cv(N), q = .225 * N, c = [[1.52866,0],[1.08849,0],[.86841,0],[.66993,.0655],[.63149,.07491],[.37282,.16906],[.16906,.37282],[.07491,.63149],[0,.86841],[0,1.08849],[0,1.52866]];
      pg.beginPath();
      for (let t = 0; t < 4; t++) { pg.setTransform(...[[1,0,0,1,0,0],[0,1,-1,0,N,0],[-1,0,0,-1,N,N],[0,-1,1,0,0,N]][t]); const k = i => [N - c[i][0] * q, c[i][1] * q]; pg.lineTo(...k(0)); pg.bezierCurveTo(...k(1), ...k(2), ...k(3)); pg.lineTo(...k(4)); pg.bezierCurveTo(...k(5), ...k(6), ...k(7)); pg.bezierCurveTo(...k(8), ...k(9), ...k(10)); }
      pg.closePath(); pg.setTransform(1,0,0,1,0,0); pg.fill();
      const pd = pg.getImageData(0, 0, N, N).data, P = F(); for (let i = 0; i < T; i++) P[i] = pd[i * 4 + 3] / 255;
      // the logo alone, found by its colours
      const W = 512, [sc, sg] = cv(W); sg.drawImage(image, 0, 0); const d = sg.getImageData(0, 0, W, W), px = d.data, a = new Float32Array(W * W);
      const outside = wall => { const seen = new Uint8Array(W * W), st = []; const add = i => { if (!wall(i) && !seen[i]) { seen[i] = 1; st.push(i); } }; for (let i = 0; i < W; i++) { add(i); add((W - 1) * W + i); add(i * W); add(i * W + W - 1); } while (st.length) { const i = st.pop(), x = i % W; if (x) add(i - 1); if (x < W - 1) add(i + 1); if (i >= W) add(i - W); if (i < W * W - W) add(i + W); } return seen; };
      const lo = i => Math.min(px[i*4], px[i*4+1], px[i*4+2]) / 255, hi = i => Math.max(px[i*4], px[i*4+1], px[i*4+2]) / 255;
      const seen = n === "youtube" ? outside(i => px[i*4+1] < 140) : n === "snapchat" ? outside(i => hi(i) < .5) : 0;
      for (let i = 0; i < W * W; i++) { const x = i % W, y = i / W | 0; if (x < 40 || y < 40 || x >= W - 40 || y >= W - 40) continue; a[i] = own && n === "youtube" ? 1 - seen[i] : own && n === "tiktok" ? clip((hi(i) - .12) / .5) : n === "youtube" ? (!seen[i] && px[i*4+1] < 140 ? 1 : 0) : n === "snapchat" ? (!seen[i] && lo(i) > .5 ? 1 : 0) : n === "tiktok" ? clip((px[i*4] / 255 - .3) / .4) : n === "instagram" ? clip((lo(i) - .4) / .25) : 0; }
      for (let i = 0; i < W * W; i++) { px[i*4] = px[i*4+1] = px[i*4+2] = a[i] * 255; px[i*4+3] = 255; } sg.putImageData(d, 0, 0);
      const [oc, og] = cv(N); og.drawImage(sc, 0, 0, N, N); let G = F(); { const z = og.getImageData(0, 0, N, N).data; for (let i = 0; i < T; i++) G[i] = z[i*4] / 255; } G = blur(G, 1.4);
      og.drawImage(image, 0, 0, N, N); const im = og.getImageData(0, 0, N, N), z = im.data;
      const out3 = [0, 0, 0], deep = own && n === "youtube" ? blur(G, 5) : 0;
      const [gc, gg] = cv(N); { const q = gg.createRadialGradient(.3 * N, 1.02 * N, 0, .3 * N, 1.02 * N, 1.15 * N); for (const [o, c] of [[0, "#ffd84d"], [.12, "#ffc13b"], [.42, "#ff5a3c"], [.62, "#f0257e"], [.82, "#c22fd0"], [1, "#7a3cff"]]) q.addColorStop(o, c); gg.fillStyle = q; gg.fillRect(0, 0, N, N); }
      const grad = gg.getImageData(0, 0, N, N).data;
      const s1 = blur(G, 9), s2 = blur(G, 30), [gf, ge] = lit(G, 9), at = (m, i, o) => i >= o * N ? m[i - o * N] : 0;
      for (let i = 0; i < T; i++) {
        const y = (i / N | 0) / N, g = clip(G[i]);
        const sh = clip(.34 * at(s1, i, 12) + .34 * at(s2, i, 34)) * .8;
        const f = gf[i], e = ge[i];
        const ga = g * (1 - .1 * y) , sa = sh * .62 * (1 - ga), al = ga + sa; // a little see-through, more so lower down
        const top = Math.max(z[i*4], z[i*4+1], z[i*4+2], 1); // the art's soft edges sit on black: bring them back to full colour
        const paint = c => n === "instagram" ? grad[i*4+c] / 255 : n === "snapchat" ? [1, .97, .02][c] : n === "youtube" ? (deep[i] > .9 ? red[i*4+c] / 255 : [1, 0, .2][c]) : hue[c];
        const hue = [z[i*4] / top, z[i*4+1] / top, z[i*4+2] / top], red = z;
        for (let c = 0; c < 3; c++) {
          const up = (v, w) => v + (1 - v) * clip(w), down = (v, w) => v * (1 - clip(w));
          let lg = own ? paint(c) : tone[0][c] + (tone[1][c] - tone[0][c]) * y; lg = down(lg, .14 * e ** 1.6 * clip(-f)); lg = up(lg, .95 * e ** 1.5 * clip(f) + .6 * e ** 3.2 * clip(-f));
          out3[c] = al ? clip(lg * ga / al) * 255 : 0;
        }
        for (let c = 0; c < 3; c++) z[i * 4 + c] = out3[c];
        z[i * 4 + 3] = al * 255;
      }
      og.putImageData(im, 0, 0); og.globalCompositeOperation = "destination-in"; og.drawImage(pc, 0, 0);
      const [hc, hg] = cv(576), [fc, fg] = cv(288); hg.drawImage(oc, 0, 0, 576, 576); fg.drawImage(hc, 0, 0, 288, 288);
      return [fc.toDataURL("image/webp", .92), sc.toDataURL("image/png")];
    }, [n, url, ink]);
    fs.writeFileSync(`${out}/${n}.webp`, Buffer.from(r[0].split(",")[1], "base64")); fs.writeFileSync(`${out}/mask-${n}.png`, Buffer.from(r[1].split(",")[1], "base64"));
  }
  await b.close();
})();
