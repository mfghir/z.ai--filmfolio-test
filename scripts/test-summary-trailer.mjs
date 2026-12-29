/* ============================================================================
   تست‌های الزامی v6.24 — صحت خلاصه و تریلر (بدون شبکه، با fetch شبیه‌سازی‌شده)
   اجرا:  node scripts/test-summary-trailer.mjs
   lib/tmdb.ts با tsc به پوشهٔ موقتِ داخل پروژه کامپایل و از همان‌جا ایمپورت می‌شود.
   سناریوهای پوشش‌داده‌شده:
     ۱) خلاصه: فارسی همان رکورد > انگلیسی همان رکورد > خالی (هرگز منبع دیگر)
     ۲) تریلر: Trailer همیشه جلوتر از Teaser (حتی Teaser رسمی)؛ رسمی > غیررسمی؛
        fa > en > سایر؛ جدیدتر؛ حذف Clip/Featurette/Interview/BTS/Review؛ دپلیکیت
     ۳) شناسهٔ دقیق: فقط endpoint همان kind+id؛ هیچ /search/ وقتی شناسه هست؛
        شناسهٔ نامعتبر → هیچ جایگزینی (خطا → خالی)
     ۴) کش: کلید = مسیر + language (kind+id+language)؛ تکرار → بدون درخواست جدید
     ۵) پیشنهاد برای رکورد بی‌شناسه: سال/زبان/نوع در رتبه‌بندی؛ تطبیق ناقص exact=false
     ۶) حذف ویکی‌پدیا: lib/wiki.ts حذف و هیچ ارجاعی به wikiSummary باقی نیست
   ============================================================================ */
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = mkdtempSync(join(root, ".ff-test-tmp-")); // داخل پروژه تا require("clsx") حل شود
execSync(
  `npx tsc lib/tmdb.ts --lib es2022,dom --module commonjs --target es2022 ` +
    `--moduleResolution node --skipLibCheck --esModuleInterop --outDir "${tmp}"`,
  { cwd: root, stdio: "pipe" }
);
process.env.NEXT_PUBLIC_TMDB_ACCESS_TOKEN = "test-token"; // قبل از ایمپورت — tmdbConfigured فعال شود
const tmdb = await import(pathToFileURL(join(tmp, "tmdb.js")).href);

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

/* ---------- شبیه‌ساز TMDB ---------- */
/* مسیر پایه TMDB شامل /3 است — نرمال می‌کنیم تا ماتچرها تمیز باشند */
const P = (u) => u.pathname.replace(/^\/3(?=\/)/, "");
function tmdbMock(routes) {
  const calls = [];
  const fn = async (url) => {
    const u = new URL(url);
    calls.push(u);
    for (const r of routes) {
      if (r.match(u)) return { ok: true, status: 200, json: async () => r.body };
    }
    return { ok: false, status: 404, json: async () => ({}) }; // شناسهٔ نامعتبر
  };
  fn.calls = calls;
  return fn;
}
const realFetch = globalThis.fetch;

const video = (key, name, type, official, lang, publishedAt) => ({ key, name, site: "YouTube", type, official, iso_639_1: lang, published_at: publishedAt });
const opt = (key, name, type, official, lang, publishedAt) => ({ key, name, type, official, lang, publishedAt }); // شکل TmdbVideoOption
const details = (over) => ({
  overview: over ?? "",
  release_date: "2002-09-01",
  original_title: "Solaris",
  original_language: "en",
  genres: [],
  vote_average: 7,
  videos: { results: [] },
  images: { posters: [] },
});

/* ---------- [۱] قوانین خلاصه ---------- */
console.log("\n[۱] pickSummary — فارسی > انگلیسی > خالی");
const s1 = tmdb.pickSummary("خلاصهٔ فارسی", "English summary");
ok(s1.text === "خلاصهٔ فارسی" && s1.isFa, "خلاصهٔ فارسی همان رکورد اولویت دارد");
const s2 = tmdb.pickSummary(null, "English summary");
ok(s2.text === "English summary" && !s2.isFa, "نبود فارسی → انگلیسی همان رکورد");
const s3 = tmdb.pickSummary(null, null);
ok(s3.text === "" && !s3.isFa, "هیچ‌کدام نبود → خالی (فیلد خالی می‌ماند، جایگزین نمی‌آید)");
const s4 = tmdb.pickSummary("   ", "  ");
ok(s4.text === "", "فقط فضای خالی → خالی");
ok(tmdb.pickSummary("  فارسی ", null).text === "فارسی", "فاصلهٔ اضافی حذف می‌شود");

/* ---------- [۲] قوانین تریلر ---------- */
console.log("\n[۲] ترتیب تریلر — Trailer > Teaser، رسمی، زبان، تاریخ");
{
  const vids = tmdb.rankVideos([
    opt("teaserOff", "Teaser رسمی", "Teaser", true, "en", "2020-01-01"),
    opt("trailerFan", "Trailer غیررسمی", "Trailer", false, "en", "2019-01-01"),
  ]);
  ok(vids[0].key === "trailerFan", `Trailer غیررسمی هم جلوتر از Teaser رسمی است (${vids[0].key}) — اشکال نسخهٔ قبلی`);
  ok(vids[1].key === "teaserOff", "Teaser فقط بعد از همهٔ Trailerها");
}
{
  const vids = tmdb.rankVideos([
    opt("t1", "Teaser", "Teaser", true, "en", "2020-01-01"),
    opt("t2", "Trailer", "Trailer", false, "en", "2019-01-01"),
    opt("t3", "Trailer رسمی", "Trailer", true, "en", "2018-01-01"),
  ]);
  ok(vids.map((v) => v.key).join(",") === "t3,t2,t1", "رسمی داخل هر نوع جلوتر");
}
{
  const vids = tmdb.rankVideos([
    opt("en", "Trailer EN", "Trailer", true, "en", "2020-01-01"),
    opt("fa", "Trailer FA", "Trailer", true, "fa", "2020-01-01"),
    opt("ko", "Trailer KO", "Trailer", true, "ko", "2020-01-01"),
  ]);
  ok(vids.map((v) => v.key).join(",") === "fa,en,ko", "زبان fa > en > سایر");
}
{
  const vids = tmdb.rankVideos([
    opt("old", "Trailer قدیمی", "Trailer", true, "en", "2019-01-01"),
    opt("new", "Trailer جدید", "Trailer", true, "en", "2021-05-05"),
  ]);
  ok(vids[0].key === "new", "هم‌ترازها → جدیدتر اول");
}
{
  const vids = tmdb.collectVideos(
    { videos: { results: [video("dup", "Trailer", "Trailer", true, "en", "2020-01-01")] } },
    { videos: { results: [video("dup", "Trailer", "Trailer", true, "en", "2020-01-01"), video("other", "Teaser", "Teaser", true, "en", "2020-02-02")] } }
  );
  ok(vids.length === 2, `دپلیکیت fa/en حذف شد (${vids.length})`);
  ok(vids.every((v) => v.type === "Trailer" || v.type === "Teaser"), "فقط Trailer/Teaser در گزینه‌ها");
}
{
  /* سناریوی الزامی: اثری که خلاصه دارد ولی تریلر ندارد — و انواع آلوده حذف می‌شوند */
  const mock = tmdbMock([
    { match: (u) => P(u) === "/movie/701" && u.searchParams.get("language") === "fa-IR", body: { ...details("خلاصهٔ فارسی ثبت‌شده"), videos: { results: [video("clip1", "Clip", "Clip", true, "en", "2020-01-01"), video("bts1", "Behind the Scenes", "Behind the Scenes", true, "en", "2020-01-01"), video("int1", "Interview", "Interview", true, "en", "2020-01-01"), video("rev1", "Review", "Review", false, "en", "2020-01-01"), video("fea1", "Featurette", "Featurette", true, "en", "2020-01-01")] } } },
    { match: (u) => P(u) === "/movie/701" && u.searchParams.get("language") === "en-US", body: details("") },
  ]);
  globalThis.fetch = mock;
  const d = await tmdb.fetchTmdbDetails("movie", 701);
  ok(d.overview === "خلاصهٔ فارسی ثبت‌شده" && d.isFa, "خلاصه از همین رکورد وارد شد");
  ok(d.trailerUrl === null, "هیچ Trailer/Teaser نبود → تریلر null (فیلد خالی — بدون جست‌وجوی عمومی)");
  ok(d.trailerOptions.length === 0, `گزینه‌های تریلر خالی (${d.trailerOptions.length})`);
}

/* ---------- [۳] شناسهٔ دقیق — بدون هیچ جست‌وجوی عنوانی ---------- */
console.log("\n[۳] fetchTmdbDetails فقط با شناسه");
{
  const mock = tmdbMock([
    { match: (u) => P(u) === "/movie/603" && u.searchParams.get("language") === "fa-IR", body: { ...details("ماتریکس — خلاصهٔ فارسی"), videos: { results: [video("tr1", "Official Trailer", "Trailer", true, "en", "1999-03-31")] } } },
    { match: (u) => P(u) === "/movie/603" && u.searchParams.get("language") === "en-US", body: details("The Matrix en") },
  ]);
  globalThis.fetch = mock;
  const d = await tmdb.fetchTmdbDetails("movie", 603);
  const paths = mock.calls.map((u) => P(u));
  ok(paths.length === 2 && paths.every((p) => p === "/movie/603"), "دو درخواست، هر دو دقیقاً /movie/603");
  ok(!mock.calls.some((u) => P(u).startsWith("/search/")), "هیچ /search/ اجرا نشد — جست‌وجوی عنوانی ممنوع");
  ok(d.trailerUrl === "https://www.youtube.com/watch?v=tr1", "تریلر از videos همان شناسه");
  ok(d.overview === "ماتریکس — خلاصهٔ فارسی", "خلاصهٔ فارسی همان شناسه");
  const langs = mock.calls.map((u) => u.searchParams.get("language"));
  ok(langs.includes("fa-IR") && langs.includes("en-US"), `کش بر اساس language است (${langs.join(" + ")})`);
  ok(mock.calls.every((u) => u.searchParams.get("include_video_language")?.includes("ko")), "پوشش زبانی تریلرهای کره‌ای/ژاپنی/چینی صریح خواسته شده");

  /* کش: درخواست دوم بدون هیچ fetch جدید */
  const before = mock.calls.length;
  await tmdb.fetchTmdbDetails("movie", 603);
  ok(mock.calls.length === before, "دریافت تکراری → از کش (kind+id+language) — بدون درخواست");
}
{
  /* kind متفاوت با همان id → کش مشترک نیست */
  const mock = tmdbMock([
    { match: (u) => P(u) === "/tv/603", body: details("سریالی با id مشابه") },
  ]);
  globalThis.fetch = mock;
  const d = await tmdb.fetchTmdbDetails("tv", 603);
  ok(d.overview === "سریالی با id مشابه" && d.kind === "tv", "movie/603 و tv/603 دو کلید کش جدا دارند");
  ok(mock.calls.length === 2, `دو درخواست تازه برای tv/603 (${mock.calls.length})`);
}
{
  /* شناسهٔ نامعتبر → هیچ جایگزینی؛ خطا به بالا می‌رود تا UI خالی نشان دهد */
  const mock = tmdbMock([]); // همه ۴۰۴
  globalThis.fetch = mock;
  let rejected = false;
  await tmdb.fetchTmdbDetails("movie", 999999).catch(() => { rejected = true; });
  ok(rejected, "شناسهٔ نامعتبر → خطا (نتیجهٔ فیلمِ دیگر جایگزین نمی‌شود)");
  ok(!mock.calls.some((u) => P(u).startsWith("/search/")), "حتی بعد از خطا هیچ جست‌وجوی عنوانی اجرا نشد");
}

/* ---------- [۴] پیشنهادها برای رکورد بی‌شناسه ---------- */
console.log("\n[۴] searchTmdb — تفکیک سال/نوع/زبان؛ تطبیق ناقص = exact:false");
{
  /* دو نسخه از یک فیلم در سال‌های متفاوت — بازسازی ۲۰۰۲ در برابر اصلی ۱۹۷۲.
     جست‌وجوی بدون سال فقط اصلیِ پرطرفدارتر را می‌دهد؛ نوبتِ سال بازسازی را می‌آورد */
  const hit1972 = { id: 111, title: "Solaris", original_title: "Солярис", release_date: "1972-05-06", original_language: "ru", overview: "اصلی ۱۹۷۲", poster_path: null, popularity: 20 };
  const hit2002 = { id: 112, title: "Solaris", original_title: "Solaris", release_date: "2002-11-27", original_language: "en", overview: "بازسازی ۲۰۰۲", poster_path: null, popularity: 10 };
  const mock = tmdbMock([
    { match: (u) => P(u) === "/search/movie" && !u.searchParams.get("year") && !u.searchParams.get("first_air_date_year"), body: { results: [hit1972] } },
    { match: (u) => P(u) === "/search/movie" && u.searchParams.get("year") === "2002", body: { results: [hit2002] } },
  ]);
  globalThis.fetch = mock;
  const hits = await tmdb.searchTmdb("Solaris", { year: 2002, lang: "en", want: "movie" });
  const withYear = mock.calls.filter((u) => P(u) === "/search/movie" && (u.searchParams.get("year") === "2002" || u.searchParams.get("first_air_date_year") === "2002"));
  ok(withYear.length > 0, "سال فرم در پرس‌وجو اعمال شد (بازسازی/اصلی تفکیک می‌شوند)");
  ok(hits[0]?.id === 112 && hits[0]?.exact, `نتیجهٔ هم‌سال اول است (${hits[0]?.id}) و exact=true`);
  const old = hits.find((h) => h.id === 111);
  ok(!!old && !old.exact, "بازسازیِ دیگر فقط «پیشنهاد» است — exact=false و نیازمند تأیید ادمین");
}
{
  /* فیلم و سریال با عنوان یکسان — نوع فرم رتبه را جدا می‌کند */
  const mv = { id: 201, title: "کاسه", original_title: "Kase", release_date: "2020-01-01", original_language: "en", overview: "فیلم", poster_path: null, popularity: 30 };
  const tvv = { id: 202, name: "کاسه", original_name: "Kase", first_air_date: "2020-03-01", original_language: "en", overview: "سریال", poster_path: null, popularity: 30 };
  const mock = tmdbMock([
    { match: (u) => P(u) === "/search/movie" && !u.searchParams.get("year") && !u.searchParams.get("first_air_date_year"), body: { results: [mv] } },
    { match: (u) => P(u) === "/search/tv" && !u.searchParams.get("year") && !u.searchParams.get("first_air_date_year"), body: { results: [tvv] } },
    { match: (u) => P(u) === "/search/movie" || P(u) === "/search/tv", body: { results: [] } },
  ]);
  globalThis.fetch = mock;
  const tvFirst = await tmdb.searchTmdb("کاسه", { year: 2020, want: "tv" });
  ok(tvFirst[0]?.id === 202 && tvFirst[0]?.kind === "tv" && tvFirst[0]?.exact, `با want=tv، سریال اول می‌آید و exact است (${tvFirst[0]?.id})`);
  const movieAlso = tvFirst.find((h) => h.kind === "movie");
  ok(!!movieAlso && !movieAlso.exact, "فیلم هم‌نام هنوز در لیست پیشنهاد است اما exact ندارد (تفکیک واقعی — نه حذف)");
  const kinds = mock.calls.filter((u) => P(u).startsWith("/search/")).map((u) => P(u));
  ok(kinds.some((p) => p === "/search/movie") && kinds.some((p) => p === "/search/tv"), "هر دو نوع جداگانه جست‌وجو می‌شوند");
}
{
  /* سریال کره‌ای با عنوان انگلیسی + عنوان اصلی کره‌ای —
     ترجمهٔ فارسی ندارد پس عنوان بومی‌شده همان انگلیسی است (رفتار واقعی TMDB) */
  const kr = { id: 301, name: "Lovely Runner", original_name: "선재 업고 튀어", release_date: null, first_air_date: "2024-04-08", original_language: "ko", overview: "کره‌ای", poster_path: null, popularity: 50 };
  const mock = tmdbMock([{ match: (u) => P(u).startsWith("/search/"), body: { results: [kr] } }]);
  globalThis.fetch = mock;
  const hits = await tmdb.searchTmdb("Lovely Runner", { year: 2024, lang: "ko", want: "tv" });
  ok(hits[0]?.id === 301, `عنوان بومی‌شدهٔ TMDB تطبیق را نگه می‌دارد (${hits[0]?.id})`);
  ok(hits[0]?.exact, "عنوان + سال هم‌خوان → تطبیق قطعی (هنوز هم انتخابِ ادمین لازم است)");
}
{
  /* عنوان مشابه اما سال متفاوت → exact=false — شباهت عنوان به‌تنهایی مجوز انتخاب خودکار نیست */
  const m = { id: 401, title: "Mock City", original_title: "Mock City", release_date: "1990-01-01", original_language: "en", overview: "", poster_path: null, popularity: 5 };
  const mock = tmdbMock([{ match: (u) => P(u).startsWith("/search/"), body: { results: [m] } }]);
  globalThis.fetch = mock;
  const hits = await tmdb.searchTmdb("Mock City", { year: 2020 });
  ok(hits.length > 0 && !hits[0].exact, `عنوان یکسان با سال متفاوت → exact=false (${hits[0]?.exact})`);
}

/* ---------- [۵] حذف ویکی‌پدیا — هیچ مسیر عنوانی برای خلاصه باقی نیست ---------- */
console.log("\n[۵] حذف ویکی‌پدیا/جست‌وجوی عمومی خلاصه");
ok(!existsSync(join(root, "lib/wiki.ts")), "lib/wiki.ts حذف شده است");
{
  const offenders = [];
  const scan = (dir) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, f.name);
      if (f.isDirectory()) { scan(p); continue; }
      if (!/\.(ts|tsx|mjs)$/.test(f.name) || p.includes(".ff-test-tmp")) continue;
      const txt = readFileSync(p, "utf8");
      if (/wikiSummary|filmfolio-wiki|from ["'].*\/wiki["']/.test(txt)) offenders.push(p);
    }
  };
  scan(join(root, "lib"));
  scan(join(root, "components"));
  ok(offenders.length === 0, `هیچ ارجاعی به wikiSummary/کش ویکی باقی نیست (${offenders.join(", ")})`);
}

/* ---------- [۶] رکورد با اطلاعات اشتباه قبلی — بازنویسی فقط با تأیید ---------- */
console.log("\n[۶] عدم بازنویسی خودکار + امکان پاک‌کردن");
{
  const txt = readFileSync(join(root, "components/AddDialog.tsx"), "utf8");
  ok(txt.includes("setRefetchConfirm(willReplace"), "دریافت مجدد: بازنویسی فیلد پرشده فقط بعد از تأیید صریح (refetchConfirm)");
  ok(txt.includes('setSummary("")') && txt.includes('setTrailer("")'), "دکمهٔ پاک‌کردن خلاصه/تریلر در فرم موجود است");
  ok(txt.includes("doRefetchFromTmdb(false)") && txt.includes("doRefetchFromTmdb(true)"), "مسیر بدون/با تأیید جدا شده است");
  const dd = readFileSync(join(root, "components/DetailDialog.tsx"), "utf8");
  ok(!dd.includes("wikiSummary"), "مودال جزئیات دیگر خلاصهٔ ویکی نمی‌گیرد");
  ok(dd.includes("hasManualSummary"), "خلاصهٔ ثبت‌شدهٔ ادمین همیشه بر خودکار مقدم است (بدون بازنویسی)");
  ok(dd.includes("trailerSearchUrl"), "لینک جست‌وجوی دستی تریلر (کلیک کاربر) حفظ شده");
}

rmSync(tmp, { recursive: true, force: true });
console.log(`\nنتیجه: ${pass} سبز / ${fail} قرمز`);
process.exit(fail ? 1 : 0);
