import { access, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { arabicNumber as number, normalizeArabic } from "../history/shared.mjs";
import { extra } from "./history-extra.mjs";

if (!process.argv[2]) throw new Error("Pass the path to aziz-hub/lib/history-timeline.ts.");
const { historyChapters, historyStations, historyTracks, overlapStart, overlapEnd, overlapTicks } =
  await import(pathToFileURL(resolve(process.argv[2])).href);
const title = "محطات تعاقب الحكم";
const description = "خريطة زمنية عربية تربط تاريخ الجزيرة العربية والإسلام بتاريخ المملكة، مع محطات مختصرة ومصادر سعودية مباشرة.";
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const href = (id) => `#history-${id}`;
const find = (id) => {
  const station = historyStations.find((station) => station.id === id);
  if (!station) throw new Error(`Unknown station: ${id}`);
  return station;
};
const { historyMediaSources: links, historyMedia: hubMedia, historyStationMedia: hubStationMedia, historyShortcuts: picks } =
  await import(new URL("./history-presentation.ts", pathToFileURL(resolve(process.argv[2]))).href);
// the pictures added for this page sit on top of the Hub's
const media = { ...hubMedia, ...extra.media };
const stationMedia = new Map([...hubStationMedia, ...Object.entries(extra.stationMedia)]);
const { saudiRulerGroups } = await import(new URL("./history-rulers.ts", pathToFileURL(resolve(process.argv[2]))).href);
const archiveLink = (url, label) => `<a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(label)}</a>`;
const slots = new Set();
for (const station of historyStations) {
  if (!/^[a-z0-9-]+$/.test(station.id) || slots.has(station.id) || !station.sources.length) throw new Error(`Invalid station: ${station.id}`);
  slots.add(station.id);
  for (const { url } of station.sources) if (new URL(url).protocol !== "https:") throw new Error(`Invalid source: ${url}`);
}
for (const item of Object.values(media)) await access(new URL(`../history/media/${item.image}`, import.meta.url));

const relation = { "تعاقب سياسي": "sequence", "نفوذ متزامن": "influence", "صلة نسب ورواية": "lineage" };
const trackStation = ["abbasids", "fatimids", "sharifs", "mamluk-hijaz", "ottoman-hijaz", "bani-khalid", "first-state"];
const axisPosition = (value) => (value - overlapStart) / (overlapEnd - overlapStart) * 100;

function figure(key) {
  const { image, caption, credit, source, sourceLabel, license, licenseLabel = "CC BY-SA 4.0" } = media[key];
  return `<figure class="artifact" data-media="${key}">
    <a class="artifact-image" href="./media/${image}"><img src="./media/${image}" alt="${escape(caption)}" loading="lazy" decoding="async"></a>
    <figcaption><strong>${escape(caption)}</strong>${credit ? `<span>${escape(credit)}${source ? ` · ${archiveLink(source, sourceLabel ?? "الأصل")}` : ""}${license ? ` · ${archiveLink(license, licenseLabel)}` : ""}</span>` : ""}</figcaption>
  </figure>`;
}

function stationHtml(s, all) {
  const index = all.indexOf(s);
  const nodePos = 4 + (index / Math.max(all.length - 1, 1)) * 92;
  const thumb = stationMedia.get(s.id)?.[0];
  const search = normalizeArabic([s.title, s.date, s.year, s.place, s.event, s.connection, s.note, s.kind].join(" "));
  return `<article id="history-${s.id}" class="station" data-station data-search="${escape(search)}">
    <details data-detail>
      <summary data-atlas-pane>
        <div class="station-visual" data-type="${relation[s.kind]}" aria-hidden="true">
          ${thumb ? `<img src="./media/${media[thumb].image}" alt="" loading="lazy" decoding="async">` : `<span class="visual-year">${number.format(s.year)}</span><i class="micro-timeline" style="--position:${nodePos}%"></i>`}
        </div>
        <div class="station-label"><span class="station-place">${escape(s.place)}</span><strong>${escape(s.title)}</strong><time datetime="${s.year}">${escape(s.date ?? `${number.format(s.year)}م`)}</time></div>
        <span class="station-kind" data-type="${relation[s.kind]}">${escape(s.kind)}</span><i class="chevron" aria-hidden="true"></i>
      </summary>
      <div class="station-content">
        <p>${escape(s.event)}</p>
        <dl><div><dt>الترابط التاريخي</dt><dd>${escape(s.connection)}</dd></div>
        ${s.note ? `<div class="evidence-note"><dt>ملاحظة توثيقية</dt><dd>${escape(s.note)}</dd></div>` : ""}</dl>
        ${thumb ? `<div class="station-artifacts">${stationMedia.get(s.id).map(figure).join("")}</div>` : ""}
        <div class="source-list"><h3>المصادر</h3><ul>${s.sources.map(({ label, url }) => `<li>${archiveLink(url, label)}</li>`).join("")}</ul></div>
        <div class="station-actions"><a data-copy href="${href(s.id)}">رابط المحطة <span aria-hidden="true">↗</span></a></div>
      </div>
    </details>
  </article>`;
}

const chapters = historyChapters.map(({ id, label, range }) => {
  const entries = historyStations.filter((s) => s.chapter === id);
  return `<section class="chapter" data-chapter="${id}" id="chapter-${id}">
    <header class="chapter-heading"><h2>${escape(label)}</h2><span>${escape(range)}</span></header>
    <div class="chapter-list">${entries.map((entry) => stationHtml(entry, entries)).join("")}</div>
  </section>`;
}).join("");

// not a king, so not in the rulers data: the Prime Minister stands in the same list, after the King
const primeMinister = {
  "id": "crown-prince",
  "name": "صاحب السمو الملكي الأمير محمد بن سلمان آل سعود",
  "headline": "ولي العهد رئيس مجلس الوزراء",
  "dates": "ولي العهد منذ ٢١ يونيو ٢٠١٧م",
  "highlights": [
    "بويع وليًا للعهد في قصر الصفا بمكة المكرمة في ٢١ يونيو ٢٠١٧م.",
    "عُيّن رئيسًا لمجلس الوزراء بأمر ملكي في ٢٧ سبتمبر ٢٠٢٢م.",
    "يقود برامج رؤية السعودية ٢٠٣٠ لتنويع الاقتصاد وتحسين الخدمات."
  ],
  "portrait": "crown",
  "sources": [
    {
      "label": "واس · الدعوة إلى البيعة في قصر الصفا",
      "url": "https://www.spa.gov.sa/w432217"
    },
    {
      "label": "سعوديبيديا · محمد بن سلمان بن عبدالعزيز",
      "url": "https://saudipedia.com/محمد-بن-سلمان-بن-عبدالعزيز"
    },
    {
      "label": "رؤية السعودية ٢٠٣٠ · نبذة تعريفية",
      "url": "https://www.vision2030.gov.sa/ar/overview"
    }
  ]
};

function rulerHtml(ruler, flag, alternate = false) {
  const link = `#ruler-${ruler.id}`;
  const key = extra.portraits[ruler.id] ?? ruler.portrait;
  const portrait = key ? media[key] : null;
  const poem = extra.poems[ruler.id];
  const openingYear = ruler.dates.match(/[٠-٩]{4}/)?.[0] ?? "";
  return `<article class="station ruler-card" id="ruler-${ruler.id}" data-ruler>
    <details data-detail>
      <summary data-atlas-pane>
        <span class="ruler-portrait" aria-hidden="true">${portrait ? `<img src="./media/${portrait.image}" alt="" width="72" height="72" loading="lazy">` : `<span>${openingYear}</span>`}</span>
        <span class="station-label">${ruler.id === "king-salman" ? `<span class="now-badge">الملك الحالي</span>` : ""}<strong>${escape(ruler.name)}</strong><span class="station-place">${escape(ruler.headline)}</span><span class="ruler-dates">${escape(ruler.dates)}</span></span>
        <i class="chevron" aria-hidden="true"></i>
        <img class="card-flag" src="./media/${flag}" alt="" width="24" height="16" loading="lazy">
      </summary>
      <div class="station-content">
        <h3>${alternate ? "أبرز ما جرى" : "أبرز محطات الحكم والإنجازات"}</h3>
        <ul class="ruler-highlights">${ruler.highlights.map((highlight) => `<li>${escape(highlight)}</li>`).join("")}</ul>
        ${ruler.note ? `<p class="evidence-note">${escape(ruler.note)}</p>` : ""}
        ${poem ? `<section class="poem"><h3>${escape(poem.title)}</h3><p>${escape(poem.intro)}</p><div class="verses">${poem.verses.map((halves) => `<p>${halves.map((half) => `<span>${escape(half)}</span>`).join("")}</p>`).join("")}</div><small>${escape(poem.note)}</small></section>` : ""}
        ${key ? `<div class="station-artifacts">${figure(key)}</div>` : ""}
        ${ruler.portraitArchive ? `<p class="ruler-archive-link">${archiveLink(ruler.portraitArchive.url, ruler.portraitArchive.label)}</p>` : ""}
        <div class="source-list"><h3>المصادر</h3><ul>${[...ruler.sources, ...(poem?.sources ?? [])].map(({ label, url }) => `<li>${archiveLink(url, label)}</li>`).join("")}</ul></div>
        <div class="station-actions"><a data-copy href="${link}">رابط البطاقة <span aria-hidden="true">↗</span></a></div>
      </div>
    </details>
  </article>`;
}

const rulers = `<section class="explorer ruler-guide" id="rulers" aria-labelledby="rulers-title">
  <header class="explorer-heading"><h2 id="rulers-title">الأئمة والملوك</h2><a href="#chapters">إلى الخط الزمني</a></header>
  <nav class="ruler-nav" aria-label="الدول السعودية">${saudiRulerGroups.map(({ id, title }) => `<a href="#rulers-${id}">${escape(title)}</a>`).join("")}</nav>
  ${saudiRulerGroups.map(({ id, title, range, introduction, rulers, transitions }) => `<section class="chapter" id="rulers-${id}">
    <header class="chapter-heading"><h3>${escape(title)}</h3><span>${escape(range)}</span></header>
    ${introduction ? `<p class="ruler-intro">${escape(introduction)}</p>` : ""}
    <div class="chapter-list">${(rulers.some((ruler) => ruler.id === "king-salman") ? [...rulers, primeMinister] : rulers).map((ruler) => rulerHtml(ruler, extra.flags[id])).join("")}</div>
    ${transitions ? `<details class="ruler-transitions"><summary>فترات انتقالية ومتنازع عليها</summary><div class="chapter-list">${transitions.map((ruler) => rulerHtml(ruler, extra.flags[id], true)).join("")}</div></details>` : ""}
  </section>`).join("")}
</section>`;

const chart = `<figure class="atlas-map" id="overlap" data-atlas-pane>
  <figcaption><div><h2>تداخل الحكم والنفوذ</h2><p>من ٧٥٠ إلى ١٩٣٢م. اختر مسارًا لفتح محطته وعلاقة الحكم المحلي بالقوى الخارجية.</p></div><div class="legend"><span>مدة حكم</span><span data-external>نفوذ خارجي</span></div></figcaption>
  <div class="axis" aria-hidden="true"><div>${overlapTicks.map((tick, index) => `<span data-edge="${index === 0 ? "start" : index === overlapTicks.length - 1 ? "end" : ""}" style="inset-inline-start:${axisPosition(tick)}%">${number.format(tick)}</span>`).join("")}</div></div>
  <ul class="track-list">
  ${historyTracks.map(({ label, periods }, index) => `<li><a href="${href(find(trackStation[index]).id)}">
    <span>${escape(label)}</span><div class="track-plot">${overlapTicks.map((tick) => `<i aria-hidden="true" class="tick" style="inset-inline-start:${axisPosition(tick)}%"></i>`).join("")}
    ${periods.map(({ start, end, type }) => `<i class="period" data-type="${type}" style="inset-inline-start:${axisPosition(start)}%;inline-size:${axisPosition(end) - axisPosition(start)}%"><span class="sr-only">من ${number.format(start)} إلى ${number.format(end)}م. </span></i>`).join("")}</div>
  </a></li>`).join("")}
  </ul>
</figure>`;

await writeFile(new URL("../history/index.html", import.meta.url), `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  <title>${title} | مساحة عزيز</title>
  <meta name="description" content="${description}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_SA">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <link rel="icon" href="../icon.png" type="image/png">
  <link rel="stylesheet" href="./atlas.css?v=3">
  <script type="module" src="./atlas.mjs?v=2"></script>
  <script type="module" src="./glass.mjs?v=2"></script>
  <script data-goatcounter="https://azalkadi.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</head>
<body id="top">
  <canvas id="atlas-glass" class="atlas-liquid-scene" aria-hidden="true" hidden></canvas>
  <a class="skip" href="#chapters">انتقل إلى المحطات</a>
  <header class="site-head"><div class="wrap"><a class="brand" href="../"><img src="../icon.png" alt="" width="32" height="32"><img class="mark" src="../words/logo.png?v=3" width="132" height="30" alt="مساحة عزيز"></a><a class="lang-link" href="./en.html" lang="en" aria-label="English">EN</a></div></header>
  <nav class="atlas-nav wrap" aria-label="أقسام محطات تعاقب الحكم">
    <div class="atlas-nav-links">
      <a href="#top" aria-current="location">البداية</a>
      <a href="#chapters">المحطات</a>
      <a href="#rulers">الأئمة والملوك</a>
      <a href="#sources">المصادر</a>
    </div>
  </nav>
  <main class="wrap">
    <header class="hero">
      <div class="hero-copy"><img class="hero-flag" src="./media/saudi-flag.webp" alt="علم المملكة العربية السعودية" width="48" height="32"><p class="hero-series">سلسلة «اجتثاث المنجز السعودي»</p><h1>${title}</h1>
      <p class="hero-desc">من ظهور الإسلام إلى عهد محمد بن سلمان، في ${number.format(historyStations.length)} محطة من مكة والمدينة إلى الدرعية والرياض.</p>
      <div class="hero-actions"><a class="primary" href="#chapters">استكشف المحطات <span aria-hidden="true">↓</span></a><a href="#overlap">شاهد تداخل الدول</a><a href="#rulers">الأئمة والملوك</a></div></div>
      <img src="./media/diriyah.webp" alt="" width="1536" height="1024" fetchpriority="high"><span class="hero-credit">طريف الدرعية</span>
    </header>
    <section class="picks" aria-labelledby="picks-title"><h2 id="picks-title">ابدأ بسؤال</h2>
      <div class="pick-grid">${picks.map(({ id, question }) => `<a href="${href(id)}" data-atlas-pane><span>${escape(find(id).place)}</span><strong>${escape(question)}</strong><i aria-hidden="true">↖</i></a>`).join("")}</div>
    </section>
    <p class="use-bar">تنقّل من الشريط تحت، أو اسحب يمين ويسار <span aria-hidden="true">↓</span></p>
    ${chart}
    <section class="explorer" id="chapters">
      <header class="explorer-heading"><h2>كل المحطات</h2><a href="#overlap">↥ إلى الخريطة</a></header>
      <form class="filters" id="search-controls" role="search" hidden>
        <label>ابحث في المحطات<input id="search" type="search" placeholder="مثلاً الدرعية أو ١٩٣٢" autocomplete="off"></label>
        <label>اختر فصلًا<select id="chapter-choice"><option value="">كل الفصول</option>${historyChapters.map(({ id, label }) => `<option value="${id}">${escape(label)}</option>`).join("")}</select></label>
        <output id="match-count" aria-live="polite"></output>
      </form>
      <p id="empty" hidden>ما لقينا محطة تطابق البحث. جرّب اسم مكان أو سنة.</p>
      ${chapters}
    </section>
    ${rulers}
    <section class="archive" id="sources"><h2>عن المصادر والصور</h2>
      <p>تضم كل محطة روابط سعودية مباشرة. التواريخ تقريبية حيث يختلف تحويل السنة الهجرية، وتظهر الخلافات المؤثرة في ملاحظة المحطة. تواريخ الأعلام والصور والخرائط تخصّ القطعة نفسها وقد تكون لاحقة للحدث.</p>
      <div class="archive-links">${archiveLink("https://darah.gov.sa/assets/pdf/foundation_day.pdf#page=35", "دارة الملك عبدالعزيز")}${archiveLink(links.maps, "الخرائط النادرة بمكتبة الملك عبدالعزيز")}${archiveLink(links.photos, "حقوق الصور · وكالة الأنباء السعودية")}${archiveLink(extra.flagCredit.source, `رسم راية الدولة الأولى والثانية · ${extra.flagCredit.artist} · ${extra.flagCredit.licenseLabel}`)}</div>
    </section>
  </main>
  <footer class="wrap"><a href="../">روابط عزيز</a><a href="#chapters">العودة إلى المحطات ↑</a></footer>
</body>
</html>
`, "utf8");
console.log(`Built ${historyStations.length} public history stations.`);
