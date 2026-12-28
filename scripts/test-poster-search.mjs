/* ============================================================================
   تست‌های واحد منطق جست‌وجوی پوستر (v6.23) — بدون شبکه، با fetch شبیه‌سازی‌شده.
   اجرا:  node scripts/test-poster-search.mjs
   lib/posterSearch.ts با tsc به پوشهٔ موقت کامپایل و از همان‌جا ایمپورت می‌شود.
   ============================================================================ */
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = mkdtempSync(join(tmpdir(), "ff-poster-search-"));
execSync(
  `npx tsc lib/posterSearch.ts --lib es2022,dom --module esnext --target es2022 ` +
    `--moduleResolution bundler --skipLibCheck --outDir "${tmp}"`,
  { cwd: root, stdio: "pipe" }
);
const search = await import(pathToFileURL(join(tmp, "posterSearch.js")).href);

let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  if (cond) {
    pass++;
    console.log(`  ✔ ${name}`);
  } else {
    fail++;
    console.error(`  ✘ ${name}`);
  }
};

/* ---------- ۱) نگاشت دسته → زبان ویکی ---------- */
console.log("\n[1] ORIGIN_WIKI");
ok(search.ORIGIN_WIKI.ko === "ko", "ko → ویکی کره‌ای");
ok(search.ORIGIN_WIKI.hw === "en", "hw → ویکی انگلیسی");
ok(search.ORIGIN_WIKI.cn === "zh" && search.ORIGIN_WIKI.tw === "zh", "cn/tw → ویکی چینی");
ok(search.ORIGIN_WIKI.jp === "ja", "jp → ویکی ژاپنی");
ok(search.ORIGIN_WIKI.fa === "fa", "fa → ویکی فارسی");
ok((search.ORIGIN_WIKI["custom-origin"] ?? "en") === "en", "دستهٔ ناشناخته → انگلیسی");

/* ---------- ۲) پرس‌وجوی Google Images از فیلدهای فرم ---------- */
console.log("\n[2] googleImagesQuery");
const q1 = search.googleImagesQuery({ t: "Emergency Declaration", year: 2022, origin: "ko", type: "Cinema" });
ok(q1 === "Emergency Declaration 2022 Korean movie poster", `سریال‌سان کامل → «${q1}»`);
const q2 = search.googleImagesQuery({ t: "Lovely Runner", year: 2024, origin: "ko", type: "Series" }, "선재 업고 튀어");
ok(q2 === "선재 업고 튀어 Lovely Runner 2024 Korean TV series poster", `عنوان بومی اول می‌آید → «${q2}»`);
const q3 = search.googleImagesQuery({ t: "Squid Game", origin: "unknown", type: "Something" }, "오징어 게임");
ok(q3 === "오징어 게임 Squid Game poster", `دستهٔ سفارشی → بدون واژهٔ کشور → «${q3}»`);
const q4 = search.googleImagesQuery({ t: "Frieren", year: null, origin: "jp", type: "Anime" });
ok(q4 === "Frieren Japanese anime poster", `بدون سال → «${q4}»`);
const u1 = search.googleImagesUrl("선재 업고 튀어 poster");
ok(u1.startsWith("https://www.google.com/search?tbm=isch&q=") && decodeURIComponent(u1.split("q=")[1]).includes("선재"), "URL گوگل انکود درست");

/* ---------- ۳) تشخیص اسکریپت فارسی + تطبیق عنوان ---------- */
console.log("\n[3] تطبیق متن");
ok(search.hasFaScript("مجدی") && !search.hasFaScript("Lovely Runner"), "hasFaScript");
ok(search.titleMatchScore("Inception (2010) theatrical poster", "Inception") === 1, "تطبیق کامل زیررشته");
ok(search.titleMatchScore("Emergency Declaration (film)", "Emergency Declaration") === 1, "عنوان فیلم با پسوند (film)");
ok(search.titleMatchScore("State of emergency", "Emergency Declaration") === 0, "موضوعِ هم‌نام اما متفاوت → صفر");
ok(search.titleMatchScore("Lovely Runner OST Part 1", "Lovely Runner") === 1, "آلبوم هم‌نام → تطبیق کامل (جریمه در امتیاز جدا اعمال می‌شود)");

/* ---------- ۴) کلید یکتای فایل و نام فایل ---------- */
console.log("\n[4] fileKeyOf / fileLabel");
ok(search.fileKeyOf("https://upload.wikimedia.org/wikipedia/ko/thumb/8/89/Foo.jpg/480px-Foo.jpg") === search.fileKeyOf("https://upload.wikimedia.org/wikipedia/en/thumb/a/ab/Foo.jpg/320px-Foo.jpg"), "همان فایل با اندازهٔ متفاوت → یک کلید (حذف تکراری)");
ok(search.fileKeyOf("https://x/y/Bar.png") === "bar.png", "کلید ساده");
ok(search.fileLabel("https://upload.wikimedia.org/wikipedia/en/2/2e/Inception_%282010%29_theatrical_poster.jpg") === "Inception_(2010)_theatrical_poster", "fileLabel نام واقعی فایل را می‌دهد");

/* ---------- ۵) امتیازدهی چندسیگنالی ---------- */
console.log("\n[5] scoreCand");
const ctx = { title: "Mock City", nativeTitle: "모의 도시", year: 2024 };
const sPoster = search.scoreCand(
  { label: "Mock City", url: "https://upload.wikimedia.org/wikipedia/ko/8/89/Mock_City_poster.jpg", from: "article", width: 600, height: 900, exact: true },
  ctx
);
ok(sPoster >= 25, `پوستر مقالهٔ دقیق + نام پوسترگونه + portrait → ${sPoster} (بالا)`);

const sCast = search.scoreCand(
  { label: "Mock City cast", url: "https://upload.wikimedia.org/wikipedia/commons/x/xx/Mock_City_cast_photo.jpg", from: "search", width: 1200, height: 800 },
  ctx
);
ok(sCast <= 0, `عکس بازیگر (نام فایل cast + افقی) → ${sCast} (منفی)`);

const sStill = search.scoreCand(
  { label: "Mock City (film)", url: "https://upload.wikimedia.org/wikipedia/en/a/ab/Mock_City_still_cut.png", from: "search", width: 1920, height: 1080 },
  ctx
);
ok(sStill <= 0, `اسکرین‌شات/استیل‌کات → ${sStill} (منفی)`);

const sLogo = search.scoreCand(
  { label: "Mock logo.svg", url: "https://upload.wikimedia.org/wikipedia/commons/l/lo/Mock_logo.svg", from: "file" },
  ctx
);
ok(sLogo < 0, `لوگو → ${sLogo} (منفی)`);

const sNative = search.scoreCand(
  { label: "모의 도시", url: "https://upload.wikimedia.org/wikipedia/ko/8/89/모의_도시_포스터.jpg", from: "article", width: 600, height: 900, exact: true },
  ctx
);
ok(sNative >= sPoster - 5, `عنوان بومی + نام پوستر کره‌ای → ${sNative} (نزدیک پوستر انگلیسی)`);

const sAlbum = search.scoreCand(
  { label: "Mock City OST", url: "https://upload.wikimedia.org/wikipedia/en/1/18/Mock_City_OST.jpg", from: "search", width: 600, height: 600 },
  ctx
);
ok(sAlbum < 12, `آلبوم/OST هم‌نام → ${sAlbum} (جریمهٔ رسانهٔ هم‌نام)`);

const sMap = search.scoreCand(
  { label: "Mock City map", url: "https://upload.wikimedia.org/wikipedia/commons/e/e6/Mock_City_map.png", from: "search", width: 500, height: 260 },
  ctx
);
ok(sMap < 6, `نقشهٔ افقی → ${sMap} (زیر آستانهٔ ۶ — وقتی تطبیق قوی هست پنهان می‌شود)`);

ok(search.hasStrongMatch([{ score: 23 }]) && !search.hasStrongMatch([{ score: 12 }]), "hasStrongMatch آستانهٔ ۱۴");

/* ---------- ۶) جست‌وجوی کامل با fetch شبیه‌سازی‌شده ---------- */
console.log("\n[6] searchPosterCandidates (mock)");

/* پاسخ‌های کن‌نی MediaWiki بر اساس پارامترهای URL */
function wikiMockFor(scenario) {
  return async (url) => {
    const u = new URL(url);
    const params = Object.fromEntries(u.searchParams);
    const lang = u.hostname.split(".")[0];
    const titles = (params.titles ?? params.gsrsearch ?? params.srsearch ?? "").split("|");
    const key = `${lang}:${titles[0]}`;
    const data = scenario.responses[key];
    if (!data) {
      // درخواستِ پیش‌بینی‌نشده → خطای HTTP (شبیه ۴۲۹) تا زنجیره با safe مدیریت شود
      const err = new Error("http 429");
      throw err;
    }
    return {
      ok: true,
      status: 200,
      json: async () => data(params),
    };
  };
}

const posterThumb = (name, w, h) => ({
  thumbnail: { source: `https://upload.wikimedia.org/wikipedia/${name}?utm_source=test`, width: Math.round(w / 2), height: Math.round(h / 2) },
  original: { source: `https://upload.wikimedia.org/wikipedia/${name}`, width: w, height: h },
});

/* پاسخ بر اساس نوع پرس‌وجو: generator=search / generator=images / list=search / pageimages */
function makeMock(handlers) {
  return async (url) => {
    const u = new URL(url);
    const p = Object.fromEntries(u.searchParams);
    const lang = u.hostname.split(".")[0];
    const h = handlers.find((x) => x.match(lang, p));
    if (!h) throw new Error("http 429 (درخواستِ خارج از سناریو)");
    return { ok: true, status: 200, json: async () => h.body(lang, p) };
  };
}

const happyMock = makeMock([
  {
    match: (lang, p) => lang === "ko" && p.prop === "pageimages" && !p.generator,
    body: () => ({
      query: {
        pages: [
          { title: "모의 도시", ...posterThumb("ko/8/89/%EB%AA%A8%EC%9D%98_%EB%8F%84%EC%8B%9C_%ED%8F%AC%EC%8A%A4%ED%84%B0.jpg", 600, 900) },
          { title: "missing page", missing: true },
        ],
      },
    }),
  },
  {
    match: (lang, p) => lang === "ko" && p.generator === "images",
    body: () => ({
      query: {
        pages: [
          { title: "File:모의 도시 포스터.jpg", imageinfo: [{ mime: "image/jpeg", url: "https://upload.wikimedia.org/wikipedia/ko/8/89/%EB%AA%A8%EC%9D%98_%EB%8F%84%EC%8B%9C_%ED%8F%AC%EC%8A%A4%ED%84%B0.jpg", thumburl: "https://upload.wikimedia.org/wikipedia/ko/thumb/8/89/x.jpg/480px-x.jpg", width: 600, height: 900 }] },
          { title: "File:모의 도시 배우.jpg", imageinfo: [{ mime: "image/jpeg", url: "https://upload.wikimedia.org/wikipedia/ko/b/bb/%EB%AA%A8%EC%9D%98_%EB%8F%84%EC%8B%9C_%EB%B0%B0%EC%9A%B0.jpg", width: 1200, height: 800 }] },
          { title: "File:모의 로고.svg", imageinfo: [{ mime: "image/svg+xml", url: "https://upload.wikimedia.org/wikipedia/ko/l/lo/logo.svg" }] },
        ],
      },
    }),
  },
  {
    match: (lang, p) => lang === "ko" && p.generator === "search",
    body: () => ({
      query: {
        pages: [
          { title: "모의 도시", ...posterThumb("ko/8/89/same_file.jpg", 600, 900) }, // تکراری — باید دپلیکیت شود
          { title: "모의 도시 OST", ...posterThumb("en/1/18/Mock_OST.jpg", 600, 600) },
        ],
      },
    }),
  },
  {
    match: (lang, p) => lang === "en" && p.prop === "pageimages" && !p.generator,
    body: () => ({
      query: {
        pages: [
          { title: "Mock City (film)", ...posterThumb("en/2/2e/Mock_City_poster.jpg", 680, 1000) },
          { title: "State of Mock", ...posterThumb("en/e/e6/other.jpg", 800, 600) }, // موضوع دیگر — باید فیلتر شود
        ],
      },
    }),
  },
  {
    match: (lang, p) => lang === "en" && p.generator === "images",
    body: () => ({
      query: {
        pages: [
          { title: "File:Mock City theatrical poster.jpg", imageinfo: [{ mime: "image/jpeg", url: "https://upload.wikimedia.org/wikipedia/en/2/2e/dup_poster.jpg", width: 680, height: 1000 }] },
          { title: "File:Mock City still cut.png", imageinfo: [{ mime: "image/png", url: "https://upload.wikimedia.org/wikipedia/en/a/a9/still.png", width: 1920, height: 1080 }] },
        ],
      },
    }),
  },
  {
    match: (lang, p) => lang === "en" && p.generator === "search",
    body: () => ({
      query: {
        pages: [
          { title: "Mock City (film)", ...posterThumb("en/9/92/Mock_City.jpg", 680, 1000) },
          { title: "Mock City (soundtrack)", ...posterThumb("en/1/18/OST.jpg", 600, 600) },
          { title: "Mock City map", ...posterThumb("commons/e/e6/map.png", 500, 260) },
          // بندانگشتی SVG — الگوی واقعی ویکی‌مدیا (نقشهٔ svg با thumb.png) — باید کلاً رد شود
          { title: "Mock City", ...posterThumb("commons/thumb/x/xx/Mock_logo.svg/480px-Mock_logo.svg.png", 600, 900) },
        ],
      },
    }),
  },
]);

const realFetch = globalThis.fetch;
try {
  // سناریوی موفق
  globalThis.fetch = happyMock;
  const r1 = await search.searchPosterCandidates({
    title: "Mock City",
    nativeTitle: "모의 도시",
    year: 2024,
    origin: "ko",
    type: "Series",
    deadlineMs: 20000,
  });
  ok(r1.status === "ok", `وضعیت ok (${r1.candidates.length} کاندیدا)`);
  ok(r1.candidates.length > 0, "کاندیدا برگردانده شد");
  const urls = r1.candidates.map((c) => c.url);
  const dedupCount = urls.filter((u) => u.includes("%EB%AA%A8%EC%9D%98")).length;
  ok(dedupCount <= 2, `حذف تکراری (فایل پوستر کره‌ای با thumb متفاوت دوبار نیامده) — ${dedupCount}`);
  ok(urls.every((u) => !u.includes("utm_")), "پارامترهای utm دور ریخته شده");
  ok(urls.every((u) => !/\.svg/i.test(u)), "SVG و بندانگشتی SVG (لوگو/نقشه) در نتایج نیست");
  ok(!r1.candidates.some((c) => c.label === "State of Mock"), "مقالهٔ موضوع دیگر (ریدایرکت) فیلتر شده");
  ok(!r1.candidates.some((c) => /배우/.test(search.fileLabel(c.url))), "فایل «배우» (بازیگر) جریمه و حذف شده");
  const top = r1.candidates[0];
  ok((top.score ?? 0) >= 20, `بالاترین امتیاز پوستر است → ${top.score} (${top.label})`);
  ok(search.posterishAspect(600, 900), "posterishAspect برای 600×900 درست");

  // سناریوی خطا — همهٔ درخواست‌ها شکست می‌خورند
  globalThis.fetch = async () => {
    throw new Error("network down");
  };
  const r2 = await search.searchPosterCandidates({ title: "Anything", origin: "ko", deadlineMs: 8000 });
  ok(r2.status === "error" && r2.candidates.length === 0, "همهٔ درخواست‌ها شکست → status=error و پیام مناسب در UI");

  // سناریوی «پیدا نشد» — پاسخ موفق بدون هیچ تصویر
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ query: { pages: [], search: [] } }),
  });
  const r3 = await search.searchPosterCandidates({ title: "No Image Movie", origin: "ko", deadlineMs: 10000 });
  ok(r3.status === "notfound", "پاسخ موفق اما بدون نتیجه → status=notfound");

  // عنوان خالی
  const r4 = await search.searchPosterCandidates({ title: "   ", origin: "ko" });
  ok(r4.status === "notfound" && r4.candidates.length === 0, "عنوان خالی → بدون جست‌وجو");
} finally {
  globalThis.fetch = realFetch;
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`\nنتیجه: ${pass} سبز / ${fail} قرمز`);
process.exit(fail ? 1 : 0);
