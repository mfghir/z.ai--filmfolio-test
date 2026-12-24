/* ============================================================================
   v6.16.5 — بازسازی پوسترهای کاتالوگ با تطبیق سخت‌گیرانه (نسخهٔ ۲)
   تغییرهای مهم نسبت به نسخهٔ اول:
   · اول مسیر «عنوان دقیق»: REST summary عنوانِ همان فیلم — اگر مقاله موجود بود
     همان است و سرچی لازم نیست (بیشتر عنوان‌ها همین‌جا سبز می‌شوند).
   · صف سریالی برای همهٔ درخواست‌های ویکی + تأخیر بین درخواست‌ها + backoff روی 429
     (اجمالی: ویکی‌پدیا IP اشتراکی را محدود می‌کند).
   · شباهت عنوان بهبودیافته: نقطه/خط‌تیره ادغام می‌شوند و اعدادِ تنها به‌عنوان
     توکن اختیاری حساب می‌شوند («Alienoid 1» با مقالهٔ «Alienoid» هم می‌خورد).
   · فایل خام در scripts/out/posters-raw/<id>.img — بعداً با PIL به jpg + thumb.
   اجرا: node scripts/rebuild-posters.mjs
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "..", "data", "movies.json"), "utf8")).items;
const RAW = path.join(ROOT, "out", "posters-raw");
fs.mkdirSync(RAW, { recursive: true });

const ORIGIN_WIKI = { ko: "ko", jp: "ja", cn: "zh", hw: "en" };
const POSTER_RE = /poster|포스터|ポスター|海报|theatrical|release poster|film.{0,12}(poster|cover)/i;
const UA = { "User-Agent": "FilmFolioPosterBot/1.0 (https://filmfolio.example; contact@example.com)" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* صف سریالی جهانی — همهٔ درخواست‌های wikimedia یکی‌یکی و با فاصله می‌روند */
let queue = Promise.resolve();
let last429 = 0;
function enqueue(fn) {
  const run = queue.then(async () => {
    /* بعد از یک 429 حداقل ۲۰ ثانیه فاصله بین همهٔ درخواست‌ها */
    const since = Date.now() - last429;
    if (last429 && since < 20000) await sleep(20000 - since);
    return fn();
  });
  queue = run.then(
    () => sleep(450),
    () => sleep(450)
  );
  return run;
}

let consec429 = 0, total429 = 0;
async function api(url, bin = false) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 15000);
    try {
      const res = await fetch(url, { signal: ac.signal, headers: UA });
      if (res.status === 429) {
        last429 = Date.now();
        consec429++;
        total429++;
        /* 429 پایدار یعنی بنِ ساعتی فعال است — تلاشِ بیشتر فقط بن را زنده نگه می‌دارد؛
           موج را قطع کن تا حلقهٔ بیرونی سکوتِ واقعی بدهد */
        if (total429 >= 12) {
          console.log("429 پایدار — قطع موج ویکی");
          process.exit(2);
        }
        if (consec429 >= 3) return null;
        console.log("429 — انتظار 30s");
        await sleep(30000);
        continue;
      }
      consec429 = 0;
      if (!res.ok) return null;
      return bin ? Buffer.from(await res.arrayBuffer()) : await res.json();
    } catch {
      await sleep(1500);
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}

/* شباهت بهبودیافته: «d.p.»→«dp»، اعداد تنها اختیاری */
const STOP = new Set(["the", "a", "an", "of", "and", "part", "film", "movie"]);
function toks(s, withNums = false) {
  const raw = s
    .toLowerCase()
    .replace(/[.\-–_:,''""]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const words = raw.filter((w) => /\p{L}/u.test(w) && w.length > 1 && !STOP.has(w));
  const nums = raw.filter((w) => /^\d+$/.test(w));
  return withNums ? [...words, ...nums] : words;
}
function sim(a, b) {
  const at = toks(a, true);
  const aw = toks(a);
  const bt = toks(b, true);
  if (!aw.length) return 0;
  const hitW = aw.filter((w) => bt.some((x) => x.startsWith(w) || w.startsWith(x))).length;
  const hitN = at.filter((w) => /^\d+$/.test(w) && bt.includes(w)).length;
  return (hitW + hitN) / (aw.length + (at.length - aw.length));
}

/* ۱) مقالهٔ دقیق هم‌عنوان با REST — بدون سرچ */
async function exactArticle(title) {
  const j = await api(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, "_"))}`
  );
  if (!j || j.type === "https://mediawiki.org/wiki/HyperSwitch/errors/not_found" || !j.title) return null;
  /* REST خودش ریدایرکت را دنبال می‌کند؛ j.title عنوانِ نهایی است */
  if (sim(title, j.title) < 0.7) return null;
  return j.title;
}

/* ۲) fallback — سرچ با شباهت سخت‌گیرانه */
async function searchArticle(title, year) {
  const tries = [`${title}${year ? ` ${year}` : ""} film`, `${title} film`];
  for (const q of tries) {
    const j = await api(
      `https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srsearch=${encodeURIComponent(q)}&srlimit=5`
    );
    const hits = (j?.query?.search ?? []).map((x) => x.title);
    let best = null, bs = 0;
    for (const h of hits) {
      const s = sim(title, h);
      if (s > bs) { bs = s; best = h; }
    }
    if (best && bs >= 0.75) return best;
    await sleep(200);
  }
  return null;
}

async function pagePoster(lang, title) {
  const j = await api(
    `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=original%7Cthumbnail&pithumbsize=600&redirects=1&titles=${encodeURIComponent(title)}`
  );
  const page = Object.values(j?.query?.pages ?? {})[0];
  const original = page?.original?.source;
  const thumb = page?.thumbnail?.source;
  const filename = page?.pageimage ?? "";
  if (!original && !thumb) return { url: null, filename, why: "تصویر شاخص ندارد" };
  if (!POSTER_RE.test(filename)) return { url: null, filename, why: "فایل تصویر پوستری نیست: " + filename };
  return { url: original ?? thumb, filename, why: null };
}

async function download(url, dest) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 25000);
    try {
      const res = await fetch(url, { signal: ac.signal, headers: UA });
      if (res.status === 429) {
        last429 = Date.now();
        await sleep(30000);
        continue;
      }
      if (!res.ok) return false;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 3000) return false;
      fs.writeFileSync(dest, buf);
      return true;
    } catch {
      await sleep(1000);
    } finally {
      clearTimeout(t);
    }
  }
  return false;
}

async function main() {
  const report = [];
  let ok = 0, noPoster = 0, noArticle = 0, dlFail = 0;
  let i = 0;
  for (const it of catalog) {
    i++;
    /* ازسرگیری — مورد دانلودشده را رد کن */
    if (fs.existsSync(path.join(RAW, `${it.id}.img`)) || fs.existsSync(path.join(ROOT, "..", "public", "posters", `${it.id}.jpg`))) continue;
    const row = { id: it.id, t: it.t, lang: null, article: null, file: null, note: null };
    const lang0 = ORIGIN_WIKI[it.origin] ?? "en";

    let article = await enqueue(() => exactArticle(it.t));
    if (!article) article = await enqueue(() => searchArticle(it.t, it.year));
    if (!article) {
      row.note = "مقالهٔ مطمئن پیدا نشد";
      noArticle++;
      report.push(row);
      if (i % 25 === 0) console.log(`${i}/${catalog.length} ok=${ok} noArticle=${noArticle} noPoster=${noPoster}`);
      continue;
    }
    row.article = article;

    let wikiLang = "en", articleTitle = article;
    if (lang0 !== "en") {
      const ll = await enqueue(() =>
        api(`https://en.wikipedia.org/w/api.php?action=query&format=json&prop=langlinks&lllang=${lang0}&redirects=1&titles=${encodeURIComponent(article)}`)
      );
      const page = Object.values(ll?.query?.pages ?? {})[0];
      const local = page?.langlinks?.[0]?.["*"];
      if (local) { wikiLang = lang0; articleTitle = local; }
    }
    row.lang = wikiLang;

    const poster = await enqueue(() => pagePoster(wikiLang, articleTitle));
    if (!poster || !poster.url) {
      row.note = poster?.why ?? "بدون تصویر";
      noPoster++;
    } else {
      const dest = path.join(RAW, `${it.id}.img`);
      if (await enqueue(() => download(poster.url, dest))) {
        row.file = poster.url;
        row.note = poster.filename;
        ok++;
      } else {
        row.note = "دانلود نشد: " + poster.url;
        dlFail++;
      }
    }
    report.push(row);
    if (i % 25 === 0) console.log(`${i}/${catalog.length} ok=${ok} noArticle=${noArticle} noPoster=${noPoster} dlFail=${dlFail}`);
  }

  fs.writeFileSync(path.join(ROOT, "out", "poster-report.json"), JSON.stringify(report, null, 1));
  console.log(`DONE ok=${ok} noPoster=${noPoster} noArticle=${noArticle} dlFail=${dlFail}`);
}
main();
