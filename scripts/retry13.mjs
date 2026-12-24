/* ============================================================================
   v6.18.1 — تلاش هدفمند برای ۱۳ عنوانِ باقی‌ماندهٔ پوستر
   علت شکست موج اصلی: نوع Anime در KIND نبود («movie» فرض می‌شد) و برای
   سریال‌ها نتایج لنداسکیپ اول فیلتر نسبت (h/w≥۱٫۲۵) را رد می‌کردند.
   این اسکریپت: کانت ۸ · نسبت ۱٫۰–۲٫۲ · عرض ≥۲۰۰ · واریانت‌های بیشتر کوئری.
   خام‌ها همان scripts/out/posters-raw/<id>.img — بعد finalize-posters.py.
   اجرا: node scripts/retry13.mjs
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "..", "data", "movies.json"), "utf8")).items;
const RAW = path.join(ROOT, "out", "posters-raw");
const PUB = path.join(ROOT, "..", "public", "posters");

const GL = { ko: "kr", jp: "jp", cn: "cn", hw: "us" };
/* KIND با پوشش Anime — کلیدهای مفقود به «movie/series» بر اساس origin می‌رسند */
const KIND = {
  ko: { Cinema: "Korean movie", Series: "Korean drama", Anime: "anime" },
  jp: { Cinema: "Japanese movie", Series: "Japanese drama", Anime: "anime" },
  cn: { Cinema: "Chinese movie", Series: "Chinese drama", Anime: "anime" },
  hw: { Cinema: "movie", Series: "TV series", Anime: "anime" },
};

function searchOnce(query, gl) {
  return new Promise((resolve) => {
    execFile(
      "z-ai",
      ["image-search", "-q", query, "--count", "8", "--gl", gl, "--no-rank"],
      { timeout: 90000, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout) => {
        if (err && !stdout) return resolve(null);
        try {
          const j = JSON.parse(stdout.slice(stdout.indexOf("{")));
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
  return W >= 200 && H / W >= 1.0 && H / W <= 2.2;
};

/* «My Amazing Boyfriend 1» → توکن عدد انتهایی کوئری را خراب می‌کند */
const cleanTitle = (t) => t.replace(/\s+\d+$/, "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const targets = catalog.filter(
    (it) => !fs.existsSync(path.join(RAW, `${it.id}.img`)) && !fs.existsSync(path.join(PUB, `${it.id}.jpg`))
  );
  console.log(`هدف: ${targets.length} عنوان`);
  let ok = 0;
  const report = [];
  for (const it of targets) {
    const gl = GL[it.origin] ?? "us";
    const kind = (KIND[it.origin] ?? KIND.hw)[it.type] ?? "movie";
    const t = cleanTitle(it.t);
    const queries = [
      `${t} ${it.year ?? ""} ${kind} poster`,
      `${t} ${kind} poster`,
      `${t} poster`,
    ].map((q) => q.replace(/\s+/g, " ").trim());
    let hit = null;
    for (const q of queries) {
      const results = (await searchOnce(q, gl)) ?? [];
      for (const r of results) {
        if (okRatio(r.original_width, r.original_height) && r.original_url) {
          hit = { url: r.original_url, q, dims: `${r.original_width}x${r.original_height}` };
          break;
        }
      }
      if (hit) break;
      await sleep(1200);
    }
    const row = { id: it.id, t: it.t, ok: false };
    if (hit && (await download(hit.url, path.join(RAW, `${it.id}.img`)))) {
      ok++;
      row.ok = true;
      row.note = `${hit.dims} ← ${hit.q}`;
    } else {
      row.note = "پیدا نشد";
      await sleep(2000);
    }
    report.push(row);
    console.log(`${it.id}: ${row.ok ? "✓ " + row.note : "✗"}`);
  }
  fs.writeFileSync(path.join(ROOT, "out", "retry13-report.json"), JSON.stringify(report, null, 1));
  console.log(`DONE ok=${ok}/${targets.length}`);
}
main();
