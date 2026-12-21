/* ============================================================================
   v6.16.5 — بازیابی تریلرهای مرزی
   ۱۸ موردِ حذف‌شده در rebuild-trailers با شباهتِ سخت‌گیرانه (و کمی خشک) کنار
   رفتند؛ چندتایی واقعاً درست بودند ولی توکنایزر آن‌ها را نگرفت («D.P. 2» با
   «dp 2»، «Start-Up» با «StarUp»، «Haechi» با «Heachi»). اینجا همان جفت‌ها با
   شباهت بهبودیافته + تطبیق تقریبی (فاصلهٔ ویرایش ≤۱) دوباره ارزیابی می‌شوند و
   فقط موارد درست به data/trailers.json برمی‌گردند.
   اجرا: node scripts/restore-trailers.mjs
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const rep = JSON.parse(fs.readFileSync(path.join(ROOT, "out", "trailer-report.json"), "utf8"));
/* vidهای mismatch در گزارش ذخیره نشده بودند — از نقشهٔ اصلی (نسخهٔ گیت) برمی‌داریم */
const orig = JSON.parse(fs.readFileSync(path.join(ROOT, "out", "trailers-orig.json"), "utf8"));
const mapPath = path.join(ROOT, "..", "data", "trailers.json");
const map = JSON.parse(fs.readFileSync(mapPath, "utf8"));

const STOP = new Set(["the", "a", "an", "of", "and", "part", "official", "movie", "film", "netflix", "tvn", "season"]);
function toks(s) {
  return s
    .toLowerCase()
    .replace(/[.\-–_:,'"!?]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}
const words = (s) => toks(s).filter((w) => /\p{L}/u.test(w) && w.length > 1 && !STOP.has(w));

function ed(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}

function restored(itTitle, videoTitle) {
  const iw = words(itTitle);
  const vw = words(videoTitle);
  if (!iw.length) return false;
  let hit = 0;
  for (const w of iw) {
    if (vw.some((x) => x.startsWith(w) || w.startsWith(x) || (w.length >= 4 && x.length >= 4 && ed(w, x) <= 1))) hit++;
  }
  const hasTrailerWord = /trailer|teaser|예고|spot|preview/i.test(videoTitle);
  /* اعداد با کل توکن‌های ویدیو چک می‌شوند نه فقط واژه‌ها (Voice 2 / DP 2) */
  const fullVt = toks(videoTitle);
  const nums = toks(itTitle).filter((w) => /^\d+$/.test(w));
  const numsOk = nums.every((n) => fullVt.some((x) => x === n || x.includes(n)));
  if (hit / iw.length >= 0.85 && numsOk) return true;
  /* عنوانِ اصلیِ کوتاه‌شده: نخستین واژهٔ معنادار (حتی کوتاه مثل DP) + واژهٔ تریلر */
  const first = iw.find((w) => w.length >= 2);
  if (first && fullVt.some((x) => x === first || (x.length >= 3 && x.startsWith(first)) || (first.length >= 4 && ed(x, first) <= 1)) && hasTrailerWord && numsOk) return true;
  return false;
}

let restoredCount = 0;
for (const row of rep.rows) {
  if (row.status !== "mismatch") continue;
  const vid = row.vid ?? orig[row.id];
  if (!vid || !row.videoTitle) continue;
  if (restored(row.t, row.videoTitle)) {
    map[row.id] = vid;
    restoredCount++;
    console.log(`بازگشت: ${row.id} «${row.t}» → ${row.videoTitle.slice(0, 70)}`);
  } else {
    console.log(`حذف می‌ماند: ${row.id} «${row.t}» → ${row.videoTitle.slice(0, 70)}`);
  }
}
fs.writeFileSync(mapPath, JSON.stringify(map, null, 1));
console.log(`restored=${restoredCount} final=${Object.keys(map).length}`);
