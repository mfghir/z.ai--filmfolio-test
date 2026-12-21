/* ============================================================================
   v6.16.5 — اعتبارسنجی و بازسازی نقشهٔ تریلرهای کاتالوگ
   هر ویدیو با YouTube oEmbed (بدون کلید) عنوان واقعی‌اش گرفته می‌شود و با
   عنوان فیلم مقایسه می‌شود. ویدیوهای بی‌ربط حذف و با جست‌وجوی Invidious/Piped
   جایگزین می‌شوند — و جایگزین هم قبل از پذیرش با oEmbed تأیید می‌شود.
   خروجی: data/trailers.json (بازنویسی) + scripts/out/trailer-report.json
   اجرا: node scripts/rebuild-trailers.mjs
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "..", "data", "movies.json"), "utf8")).items;
const map = JSON.parse(fs.readFileSync(path.join(ROOT, "..", "data", "trailers.json"), "utf8"));

const SEARCH_ENDPOINTS = [
  { base: "https://invidious.f5.si", path: (q) => `/api/v1/search?q=${encodeURIComponent(q)}&type=video`, shape: "inv" },
  { base: "https://yewtu.be", path: (q) => `/api/v1/search?q=${encodeURIComponent(q)}&type=video`, shape: "inv" },
  { base: "https://api.piped.private.coffee", path: (q) => `/search?q=${encodeURIComponent(q)}&filter=videos`, shape: "piped" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function jget(url, timeoutMs = 9000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "FilmFolio-build/1.0" } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/* عنوان واقعی ویدیو با oEmbed — null یعنی ویدیو در دسترس/embed نیست */
const oembedCache = new Map();
async function oembedTitle(vid) {
  if (oembedCache.has(vid)) return oembedCache.get(vid);
  const j = await jget(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}&format=json`);
  const title = j?.title ?? null;
  oembedCache.set(vid, title);
  await sleep(120);
  return title;
}

const STOP = new Set(["the", "a", "an", "of", "and", "part", "movie", "film", "official"]);
const toks = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));

function sim(itemTitle, videoTitle) {
  if (!videoTitle) return 0;
  const it = toks(itemTitle);
  if (!it.length) return 0;
  const vt = new Set(toks(videoTitle));
  const hit = it.filter((w) => [...vt].some((x) => x.startsWith(w) || w.startsWith(x))).length;
  return hit / it.length;
}

const trailerWord = (s) => /trailer|teaser|예고|predvíd|premièr|clip|spot|preview/i.test(s ?? "");

/* ویدیو با این عنوانِ واقعی به این فیلم می‌خورد؟ */
function verdict(itemTitle, year, videoTitle) {
  const s = sim(itemTitle, videoTitle);
  if (s >= 0.65) return { ok: true, s };
  if (s >= 0.45 && trailerWord(videoTitle)) return { ok: true, s };
  if (s >= 0.45 && !trailerWord(videoTitle)) return { ok: false, s, why: "بدون واژهٔ تریلر" };
  return { ok: false, s, why: "عنوان ویدیو بی‌ربط" };
}

async function searchTrailer(itemTitle, year) {
  const q = `${itemTitle}${year ? ` ${year}` : ""} official trailer`;
  for (const ep of SEARCH_ENDPOINTS) {
    const j = await jget(ep.base + ep.path(q));
    if (!j) continue;
    const raw = ep.shape === "piped" ? (j.items ?? []) : j;
    if (!Array.isArray(raw)) continue;
    const cands = raw
      .slice(0, 6)
      .map((v) => ({
        vid: ep.shape === "piped" ? (v.url ?? "").match(/v=([\w-]{11})/)?.[1] : v.videoId,
        title: v.title ?? "",
      }))
      .filter((c) => c.vid);
    for (const c of cands) {
      const real = await oembedTitle(c.vid);
      if (!real) continue;
      const v = verdict(itemTitle, year, real);
      if (v.ok) return { vid: c.vid, title: real, s: v.s };
      await sleep(80);
    }
  }
  return null;
}

async function pool(items, n, fn) {
  const ret = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const idx = i++;
        ret[idx] = await fn(items[idx]);
      }
    })
  );
  return ret;
}

(async () => {
  const report = { checked: 0, ok: 0, replaced: 0, removed: 0, missing: 0, rows: [] };
  const out = {};
  const jobs = catalog.map((it) => ({ it, vid: map[it.id] }));

  await pool(jobs, 6, async ({ it, vid }) => {
    const row = { id: it.id, t: it.t, year: it.year ?? null };
    if (!vid) {
      row.status = "missing";
      report.missing++;
    } else {
      report.checked++;
      const real = await oembedTitle(vid);
      if (!real) {
        row.status = "dead-or-private";
        row.vid = vid;
        report.removed++;
      } else {
        row.videoTitle = real;
        const v = verdict(it.t, it.year, real);
        row.sim = Number(v.s.toFixed(2));
        if (v.ok) {
          row.status = "ok";
          report.ok++;
          out[it.id] = vid;
        } else {
          row.status = "mismatch";
          row.why = v.why;
          report.removed++;
        }
      }
    }

    /* جایگزینی/پرکردن نقص با جست‌وجوی معتبر */
    if (row.status !== "ok") {
      const rep = await searchTrailer(it.t, it.year);
      if (rep) {
        out[it.id] = rep.vid;
        row.newVid = rep.vid;
        row.newTitle = rep.title;
        if (row.status === "mismatch" || row.status === "dead-or-private") report.replaced++;
        else report.ok++;
        row.status = row.status === "missing" ? "added" : "replaced";
      } else if (row.status === "missing") {
        row.status = "still-missing";
      }
    }
    if (row.status === "ok" || row.status === "replaced" || row.status === "added") out[it.id] = row.status === "ok" ? row.vid ?? out[it.id] : out[it.id];
    report.rows.push(row);
    return row;
  });

  fs.writeFileSync(path.join(ROOT, "..", "data", "trailers.json"), JSON.stringify(out, null, 1));
  fs.mkdirSync(path.join(ROOT, "out"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "out", "trailer-report.json"), JSON.stringify(report, null, 1));
  console.log(`checked=${report.checked} ok=${report.ok} replaced=${report.replaced} removed=${report.removed} missing=${report.missing} stillMissing=${report.rows.filter((r) => r.status === "still-missing").length} final=${Object.keys(out).length}`);
})();
