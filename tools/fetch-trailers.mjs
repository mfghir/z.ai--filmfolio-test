#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   fetch-trailers.mjs — ساخت data/trailers.json برای کاتالوگ FilmFolio
   برای هر عنوان: جست‌وجوی «<title> <year> trailer» در یوتیوب → برداشتن
   videoIdهای اولین نتایج → اعتبارسنجی با oEmbed → ذخیرهٔ اولین معتبر.
   - قابلیت ادامه: نتایج قبلی را می‌خواند و فقط موارد باقی‌مانده را می‌گیرد.
   - خروجی: { "<itemId>": "<videoId>", ... }
   اجرا: node fetch-trailers.mjs
--------------------------------------------------------------------------- */
import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";

const APP = "/home/z/my-project/download/my-movies-app";
const OUT = `${APP}/data/trailers.json`;
const LOG = "/home/z/my-project/scripts/trailers-progress.log";
const WORKERS = 1;      // ترتیبی — یوتیوب با همروندی 429 می‌دهد
const STAGGER = 1200;   // ms فاصلهٔ هر جست‌وجو
const TIMEOUT = 15000;

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const items = JSON.parse(readFileSync(`${APP}/data/movies.json`, "utf8")).items;
const done = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
let todo = items.filter((it) => !done[it.id]);

/* اجرای تکه‌تکه: node fetch-trailers.mjs --max 60 → حداکثر ۶۰ مورد در هر اجرا (رزومه با اجرای دوباره) */
const maxArg = process.argv.indexOf("--max");
const MAX = maxArg > -1 ? parseInt(process.argv[maxArg + 1], 10) || 0 : 0;
if (MAX > 0 && todo.length > MAX) todo = todo.slice(0, MAX);
const log = (m) => {
  const line = `[${new Date().toISOString().slice(11, 19)}] ${m}`;
  console.log(line);
  try { appendFileSync(LOG, line + "\n"); } catch {}
};

log(`catalog=${items.length} done=${Object.keys(done).length} todo=${todo.length}`);

const fetchWithTimeout = async (url, opts = {}) => {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    return await fetch(url, { ...opts, signal: ac.signal, redirect: "follow" });
  } finally {
    clearTimeout(t);
  }
};

/* videoIdهای اولین نتایج ویدیوی صفحهٔ جست‌وجو */
async function searchCandidates(q) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%253D%253D&hl=en`;
  const res = await fetchWithTimeout(url, { headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" } });
  if (!res.ok) throw new Error(`search HTTP ${res.status}`);
  const html = await res.text();
  const ids = [];
  const re = /"videoId":"([\w-]{11})"/g;
  let m;
  while ((m = re.exec(html)) && ids.length < 6) if (!ids.includes(m[1])) ids.push(m[1]);
  return ids;
}

/* oEmbed → ویدیو عمودی موجود و قابل اشتراک است؛ عنوانش را هم برمی‌گرداند */
async function oembedOk(id) {
  const res = await fetchWithTimeout(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`,
    { headers: { "user-agent": UA } }
  );
  if (!res.ok) return null;
  try {
    const j = await res.json();
    return j.title ?? "?";
  } catch {
    return null;
  }
}

async function solve(it) {
  const q = `${it.t} ${it.year ?? ""} trailer`.replace(/\s+/g, " ").trim();
  /* با 429/خطای شبکه صبور باش — تا ۴ بار با فاصلهٔ فزاینده تلاش کن */
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const cands = await searchCandidates(q);
      for (const id of cands) {
        const title = await oembedOk(id);
        if (title) return { id, title };
      }
      return null; // جست‌وجو جواب داد ولی نتیجهٔ معتبر نداشت
    } catch (e) {
      const msg = e.message ?? "";
      const wait = msg.includes("429") ? 9000 * (attempt + 1) : 4000 * (attempt + 1);
      log(`retry ${attempt + 1} for «${it.t}» after ${wait}ms (${msg})`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw new Error("gave up after retries");
}

let idx = 0;
let found = 0;
let miss = 0;

async function worker(n) {
  await new Promise((r) => setTimeout(r, STAGGER * n));
  while (true) {
    const i = idx++;
    if (i >= todo.length) break;
    const it = todo[i];
    try {
      const r = await solve(it);
      if (r) {
        done[it.id] = r.id;
        found++;
        if (i % 25 === 0) log(`[${i + 1}/${todo.length}] ✓ ${it.t} → ${r.id}`);
      } else {
        miss++;
        log(`MISS ${it.id} «${it.t}» (${it.year ?? "-"})`);
      }
    } catch (e) {
      miss++;
      log(`ERR  ${it.id} «${it.t}»: ${e.message}`);
    }
    if ((found + miss) % 10 === 0) writeFileSync(OUT, JSON.stringify(done, null, 0));
  }
}

await Promise.all(Array.from({ length: WORKERS }, (_, n) => worker(n)));

writeFileSync(OUT, JSON.stringify(done, null, 0));
log(`DONE found=${found} miss=${miss} total=${Object.keys(done).length}`);
