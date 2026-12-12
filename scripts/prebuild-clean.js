/* پاک‌سازی فایل‌های قدیمی که در ریپوی گیت‌هاب جا مانده‌اند (قبل از هر build اجرا می‌شود).
   آپلود با «Upload files» گیت‌هاب فایل‌های حذف‌شده از نسخهٔ جدید را پاک نمی‌کند؛
   مثلاً components/LabelsManager.tsx در v5.1 حذف شد ولی در ریپو مانده بود و
   TypeScript به‌خاطر ارجاعش به ردهٔ سنی (که حذف شده) خطا می‌داد.
   این اسکریپت همان فایل‌های stale را قبل از تایپ‌چک حذف می‌کند تا دیپلوی همیشه سبز باشد. */
const { rmSync } = require("fs");

const STALE_FILES = [
  "components/LabelsManager.tsx", // صفحهٔ «دسته‌بندی‌های من» — از v5.1 حذف شد
];

let removed = 0;
for (const f of STALE_FILES) {
  try {
    rmSync(f, { force: true });
    removed++;
  } catch {
    /* حذف نشد — ادامه بده؛ اگر واقعاً لازم بود build خودش خطا می‌دهد */
  }
}
console.log(`prebuild-clean: ${removed} stale file(s) handled`);
