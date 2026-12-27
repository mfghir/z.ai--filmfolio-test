/* ============================================================================
   تست منطق خالص lib/posterAdmin.ts — بدون مرورگر و بدون دیتابیس
   اجرا: node scripts/test-poster-admin.mjs  (بعد از tsc شبیه‌سازی‌شده در همین اسکریپت)
   پوشش: ساخت پرس‌وجوی Google Images برای عنوان‌های کره‌ای/ژاپنی/چینی/تایوانی/اسپانیایی،
   تشخیص وضعیت پوستر، و اعتبارسنجی نسبت/ابعاد.
   ============================================================================ */
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const tmp = mkdtempSync(join(tmpdir(), "pa-test-"));
execSync(
  `npx tsc lib/posterAdmin.ts --outDir ${tmp} --module esnext --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: new URL("..", import.meta.url).pathname, stdio: "pipe" }
);
const pa = await import(pathToFileURL(join(tmp, "posterAdmin.js")).href);

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`}`);
  ok ? pass++ : fail++;
};
const truthy = (name, got) => {
  console.log(`${got ? "PASS" : "FAIL"} ${name}`);
  got ? pass++ : fail++;
};

/* ---------- ۱) پرس‌وجوی Google Images — زبان‌ها و کشورهای درخواستی ---------- */
eq("Korean movie", pa.googleImagesQuery({ t: "Emergency Declaration", year: 2022, origin: "ko", type: "Cinema" }),
  "Emergency Declaration 2022 Korean movie poster");
eq("Korean series", pa.googleImagesQuery({ t: "Lovely Runner", year: 2024, origin: "ko", type: "Series" }),
  "Lovely Runner 2024 Korean TV series poster");
eq("Japanese anime", pa.googleImagesQuery({ t: "Attack on Titan", year: 2013, origin: "jp", type: "Anime" }),
  "Attack on Titan 2013 Japanese anime poster");
eq("Chinese series", pa.googleImagesQuery({ t: "Go Ahead", year: 2020, origin: "cn", type: "Series" }),
  "Go Ahead 2020 Chinese TV series poster");
eq("Taiwanese origin (custom) — gracefully without country word",
  pa.googleImagesQuery({ t: "Someday or One Day", year: 2019, origin: "tw", type: "Series" }),
  "Someday or One Day 2019 TV series poster");
eq("Spanish origin (custom) — gracefully without country word",
  pa.googleImagesQuery({ t: "La Casa de Papel", year: 2017, origin: "es", type: "Series" }),
  "La Casa de Papel 2017 TV series poster");
eq("Hollywood mini series, no year", pa.googleImagesQuery({ t: "Chernobyl", year: null, origin: "hw", type: "Mini series" }),
  "Chernobyl Hollywood mini series poster");
eq("native title variant", pa.googleImagesQuery({ t: "Lovely Runner", year: 2024, origin: "ko", type: "Series" }, "선재 업고 튀어"),
  "선재 업고 튀어 2024 Korean TV series poster");

/* ساخت URL — انکود فاصله و حروف غیرلاتین */
const u = pa.googleImagesUrl("Attack on Titan 2013 Japanese anime poster");
truthy("google url encodes query", u.startsWith("https://www.google.com/search?tbm=isch&q=") && u.includes("Attack%20on%20Titan"));
const u2 = pa.googleImagesUrl("선재 업고 튀어 2024 poster");
truthy("non-latin query encoded", decodeURIComponent(u2.split("q=")[1]) === "선재 업고 튀어 2024 poster");

/* نسخه‌های پیشنهادی — عنوان بومی جدا از عنوان انگلیسی اضافه می‌شود */
const vs = pa.googleImagesVariants({ t: "Squid Game", year: 2021, origin: "ko", type: "Series" }, "오징어 게임");
eq("variants count (full + simple + native)", vs.length, 3);
eq("variant native q", vs[2].q, "오징어 게임 2021 poster");
eq("no native → 2 variants", pa.googleImagesVariants({ t: "Squid Game", year: 2021, origin: "ko", type: "Series" }).length, 2);

/* ---------- ۲) تشخیص وضعیت پوستر ---------- */
const storage = new Set(["ko-000", "cn-552"]);
const st = (it) => pa.withStorageSet(pa.posterRowOf(it), storage);
eq("missing poster", st({ id: "x", t: "A", poster: null }).health, "missing");
eq("local file present → ok", st({ id: "ko-000", t: "A", poster: "/posters/ko-000.jpg" }).health, "ok");
eq("local file absent → broken", st({ id: "ko-999", t: "A", poster: "/posters/ko-999.jpg" }).health, "broken");
eq("http url → ok", st({ id: "admin-x", t: "A", poster: "https://supabase.co/storage/v1/object/public/media/user-posters/u/1.jpg" }).health, "ok");
eq("garbage value → broken", st({ id: "y", t: "A", poster: "not-a-url" }).health, "broken");
eq("set null → local not judged", pa.withStorageSet(pa.posterRowOf({ id: "ko-999", poster: "/posters/ko-999.jpg" }), null).health, "ok");

/* وضعیت بازبینی از overlay */
eq("review pending", st({ id: "a", poster: "https://x/1.jpg", posterStatus: "pending" }).review, "pending");
eq("review approved + source", (() => { const r = st({ id: "b", poster: "https://x/2.jpg", posterStatus: "approved", posterSource: "google-search" }); return [r.review, r.source]; })(), ["approved", "google-search"]);

/* فیلترها */
const fk = (it) => pa.posterFilterOf(st(it));
eq("filter missing", fk({ id: "m", poster: null }), "missing");
eq("filter broken", fk({ id: "ko-999", poster: "/posters/ko-999.jpg" }), "broken");
eq("filter pending (even with ok poster)", fk({ id: "p", poster: "https://x/3.jpg", posterStatus: "pending" }), "pending");
eq("filter approved (legacy catalog poster)", fk({ id: "ko-000", poster: "/posters/ko-000.jpg" }), "approved");
eq("filter approved (overlay approved)", fk({ id: "ao", poster: "https://x/4.jpg", posterStatus: "approved" }), "approved");

/* ---------- ۳) نسبت پوستر و متن نسبت ---------- */
truthy("2:3 is posterish", pa.isPosterishRatio(800, 1200));
truthy("landscape 16:9 is NOT posterish", !pa.isPosterishRatio(1920, 1080));
eq("ratio text for 2:3", pa.ratioText(800, 1200), "۲:۳ ≈ 0.67");
eq("ratio text for odd size has no pair label", pa.ratioText(500, 700), "0.71");

/* ---------- ۴) inspectImageFile — فایل غلط فرمت (همگام‌شده از طریق Promise) ---------- */
const bad = await pa.inspectImageFile({ type: "image/gif", size: 100 });
eq("gif rejected with clear message", bad.ok === false && /JPG|PNG|WebP/.test(bad.error), true);
const big = await pa.inspectImageFile({ type: "image/jpeg", size: 9 * 1024 * 1024 });
truthy("oversize rejected", big.ok === false && /۸ مگابایت/.test(big.error));
const empty = await pa.inspectImageFile({ type: "image/png", size: 0 });
truthy("empty rejected", empty.ok === false);

console.log(`\n${pass} passed, ${fail} failed`);
rmSync(tmp, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
