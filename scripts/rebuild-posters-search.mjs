/* ============================================================================
   v6.16.5 — بازسازی پوسترهای کاتالوگ با سرویس تصویر-جستجوی z-ai
   ویکی‌مدیا در سندباکس rate-limit سنگین دارد؛ این مسیر جایگزین است و برای
   «پوستر فیلم/سریال» حتی دقیق‌تر هم هست. برای هر عنوان:
   «<عنوان> <سال> <نوع-مبتنی-بر-دسته> poster» با gl زبانِ دسته؛ اولین نتیجه‌ای که
   نسبت ابعاد پوستری (h/w بین ۱٫۲۵ تا ۲٫۰) و عرض ≥۲۴۰ دارد پذیرفته می‌شود.
   خام‌ها در scripts/out/posters-raw/<id>.img — بعداً با PIL به jpg + thumb.
   اجرا: node scripts/rebuild-posters-search.mjs   (حدود ۱۲-۱۵ دقیقه)
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "..", "data", "movies.json"), "utf8")).items;
const RAW = path.join(ROOT, "out", "posters-raw");
fs.mkdirSync(RAW, { recursive: true });

const GL = { ko: "kr", jp: "jp", cn: "cn", hw: "us" };
const KIND = { ko: { Cinema: "Korean movie", Series: "Korean drama" }, jp: { Cinema: "Japanese movie", Series: "Japanese drama" }, cn: { Cinema: "Chinese movie", Series: "Chinese drama" }, hw: { Cinema: "movie", Series: "TV series" } };

function searchOnce(query, gl) {
  return new Promise((resolve) => {
    execFile(
      "z-ai",
      ["image-search", "-q", query, "--count", "3", "--gl", gl, "--no-rank"],
      { timeout: 70000, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout) => {
        if (err && !stdout) return resolve(null);
        try {
          const s = stdout.slice(stdout.indexOf("{"));
          const j = JSON.parse(s);
          resolve(j.success ? j.results ?? [] : null);
        } catch {
          resolve(null);
        }
      }
    );
  });
}

async function download(url, dest) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 4000) return false;
    fs.writeFileSync(dest, buf);
    return true;
  } catch {
    return false;
  }
}

const okRatio = (w, h) => {
  const W = parseInt(w) || 0, H = parseInt(h) || 0;
  return W >= 240 && H / W >= 1.25 && H / W <= 2.0;
};

async function grabOne(it) {
  const gl = GL[it.origin] ?? "us";
  const kind = (KIND[it.origin] ?? KIND.hw)[it.type] ?? "movie";
  const queries = [`${it.t}${it.year ? ` ${it.year}` : ""} ${kind} poster`, `${it.t} ${kind} poster`];
  for (const q of queries) {
    const results = await searchOnce(q, gl);
    for (const r of results ?? []) {
      if (okRatio(r.original_width, r.original_height) && r.original_url) {
        return { url: r.original_url, q, dims: `${r.original_width}x${r.original_height}` };
      }
    }
  }
  return null;
}

async function main() {
  const report = [];
  let ok = 0, fail = 0, failsSinceOk = 0;
  const CONC = 1; // v6.18.1 — سریالی: CLI جدید با نمونه‌های موازی تداخل دارد
  let idx = 0;

async function worker() {
  while (idx < catalog.length) {
    const it = catalog[idx++];
    /* ازسرگیری: موردی که خام‌اش هست رد می‌شود (اجراهای مکرر بعد از محدودیت سرویس) */
    if (fs.existsSync(path.join(RAW, `${it.id}.img`)) || fs.existsSync(path.join(ROOT, "..", "public", "posters", `${it.id}.jpg`))) continue;
    let hit = await grabOne(it);
    if (!hit) {
      await new Promise((r) => setTimeout(r, 1500));
      hit = await grabOne(it); // یک تلاش دوباره
    }
    if (!hit) {
      /* سرویس در حال محدودسازی؟ بین دو عنوان فاصله بگذار تا فشار کم شود */
      await new Promise((r) => setTimeout(r, 2500));
    }
    const row = { id: it.id, t: it.t, note: null };
    if (hit && (await download(hit.url, path.join(RAW, `${it.id}.img`)))) {
      ok++;
      failsSinceOk = 0;
      row.note = `${hit.dims} ← ${hit.q}`;
    } else {
      fail++;
      failsSinceOk++;
      row.note = "پوستر معتبر پیدا نشد";
    }
    report.push(row);
    /* محافظ سوخت‌سوز: شکستِ پیاپیِ زیاد یعنی سرویس محدود شده — قطع کن تا
       حلقهٔ بیرونی استراحت واقعی بدهد، نه اینکه صدها خطا یک‌جا بزند */
    if (failsSinceOk >= 30) {
      console.log("سرویس محدود است — قطع زودهنگام");
      process.exit(2);
    }
    const done = ok + fail;
    if (done % 40 === 0) console.log(`${done}/${catalog.length} ok=${ok} fail=${fail}`);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

  fs.writeFileSync(path.join(ROOT, "out", "poster-search-report.json"), JSON.stringify(report, null, 1));
  console.log(`DONE ok=${ok} fail=${fail}`);
}
main();
