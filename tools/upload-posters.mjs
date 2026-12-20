#!/usr/bin/env node
/* v6.12 — آپلود پوسترها به Supabase Storage (باکت public با نام «media»)
   اجرا از ریشهٔ مخزن در ترمینال خودت:
     SUPABASE_URL=https://YOUR-PROJECT.supabase.co \
     SUPABASE_SERVICE_KEY=کلید-service-role-خودت \
     node tools/upload-posters.mjs [مسیرپوشهٔپوسترها]
   مسیر پیش‌فرض: ./posters — یعنی پوشهٔ posters را «داخل پوشهٔ پروژه» بگذار، کنار package.json.
   ساختار آپلود:  media/posters/<file>  و  media/posters/thumbs/<file>
   نشانی نهایی:  <SUPABASE_URL>/storage/v1/object/public/media/posters/<file>
   ⚠ کلید service را در هیچ فایلی ذخیره یا کامیت نکن — فقط متغیر محیطی همین دستور. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const URL0 = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = process.env.SUPABASE_SERVICE_KEY || "";
const SRC = process.argv[2] || "./posters";
const BUCKET = "media";
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml" };

if (!URL0 || !KEY) {
  console.error("SUPABASE_URL و SUPABASE_SERVICE_KEY را در متغیر محیطی بده (نمونه در بالای فایل).");
  process.exit(1);
}
if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in|net)$/.test(URL0)) {
  console.error(`هشدار: «${URL0}» شبیه نشانی پروژهٔ Supabase نیست — ادامه می‌دهم…`);
}

/* فهرست فایل‌ها: سطح اول + thumbs */
const list = [];
for (const f of readdirSync(SRC)) {
  const p = join(SRC, f);
  if (statSync(p).isDirectory()) {
    if (f === "thumbs") for (const t of readdirSync(p)) list.push({ file: p + "/" + t, key: `posters/thumbs/${t}` });
  } else {
    list.push({ file: p, key: `posters/${f}` });
  }
}
console.log(`فایل برای آپلود: ${list.length} (از ${SRC})`);

/* باکت را تضمین کن (public) */
const rB = await fetch(`${URL0}/storage/v1/bucket`, {
  method: "POST",
  headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ name: BUCKET, public: true }),
});
console.log(rB.ok ? `✓ باکت ${BUCKET} ساخته شد` : rB.status === 409 || rB.status === 400 ? `✓ باکت ${BUCKET} از قبل هست` : `⚠ ساخت باکت: ${rB.status} ${await rB.text()}`);

let ok = 0, fail = 0, i = 0;
const failed = [];
for (const { file, key } of list) {
  i++;
  let done = false, lastErr = "";
  for (let a = 0; a < 3 && !done; a++) {
    try {
      const r = await fetch(`${URL0}/storage/v1/object/${BUCKET}/${key}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${KEY}`,
          "Content-Type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
          "x-upsert": "true",
        },
        body: readFileSync(file),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      done = true;
    } catch (e) {
      lastErr = String(e.message || e);
      await new Promise((res) => setTimeout(res, 600 * (a + 1)));
    }
  }
  if (done) ok++; else { fail++; failed.push(`${key}: ${lastErr}`); }
  if (i % 50 === 0) console.log(`… ${i}/${list.length}`);
}
console.log(`✓ آپلود موفق: ${ok} · خطا: ${fail}`);
if (fail) console.log(failed.slice(0, 8).join("\n"));
console.log(`\nقدم بعدی — روی Vercel این را در Environment Variables بگذار:\nNEXT_PUBLIC_POSTERS_BASE=${URL0}/storage/v1/object/public/${BUCKET}`);
