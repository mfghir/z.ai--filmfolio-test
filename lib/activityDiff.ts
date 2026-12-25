/* ============================================================================
   v6.21 — تشخیص تغییر فیلد-به-فیلد برای لاگ فعالیت
   چرا: تا حالا هر ذخیرهٔ فرم یک رویداد «edit» با detail = عنوان فیلم می‌ساخت؛
   نتیجه این بود که ویرایش پوستر/سال/خلاصه هم در لاگ «ویرایش عنوان» گزارش می‌شد.
   این ماژول مقدار قبلیِ ذخیره‌شدهٔ دیتابیس را با مقدار تازهٔ ارسالی فیلد-به-فیلد
   مقایسه می‌کند (نرمال‌سازی رشته‌ها، برابر دانستن null/""/undefined) و فقط
   فیلدهایی را که واقعاً عوض شده‌اند با برچسب فارسی برمی‌گرداند.
   تاریخچهٔ لاگ دست‌نخورده می‌ماند — فقط رویدادهای جدید دقیق می‌شوند.
   ============================================================================ */

import type { Item } from "./types";

/* ارقام فارسی/عربی → لاتین؛ ممیز فارسی → نقطه — برای مقایسهٔ عددیِ امن */
const normDigits = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace("٫", ".");

/* مقدار را برای مقایسه نرمال می‌کند؛ null/undefined/رشتهٔ خالی همگی null می‌شوند
   تا «پاک‌کردن فیلد» و «پرنکردن آن» یکی باشند (قاعدهٔ بخش ۳-سی درخواست) */
function normVal(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : null;
  if (typeof v === "string") {
    const s = normDigits(v).replace(/\s+/g, " ").trim();
    return s === "" ? null : s;
  }
  return JSON.stringify(v);
}

/* برچسب فارسی هر فیلد — دقیقاً مطابق جدول درخواست */
export const FIELD_FA: Record<string, string> = {
  t: "تغییر عنوان فیلم",
  poster: "تغییر پوستر فیلم",
  year: "تغییر سال انتشار",
  summary: "ویرایش خلاصهٔ فیلم",
  trailer: "تغییر تریلر",
  genre: "تغییر ژانر فیلم",
  origin: "تغییر کشور/دستهٔ فیلم",
  type: "تغییر نوع (فرمت)",
  state: "تغییر نظر شخصی",
  imdb: "تغییر امتیاز IMDb",
  myRating: "تغییر امتیاز من",
  watchedDate: "تغییر تاریخ تماشا",
  note: "ویرایش متن نظر",
  vote: "تغییر لایک/دیس‌لایک",
};

/* نظر صوتی بسته به جهتِ تغییر برچسب متفاوت دارد (ثبت/ویرایش/حذف) */
function voiceLabel(o: unknown, n: unknown): string {
  if (o == null && n != null) return "ثبت نظر صوتی";
  if (o != null && n == null) return "حذف نظر صوتی";
  return "ویرایش نظر صوتی";
}

/* مقایسهٔ فیلد-به-فیلد دو رکورد (قدیمی ذخیره‌شده در دیتابیس، تازهٔ فرم).
   فقط کلیدهای موجود در «newObj» بررسی می‌شوند — وصلهٔ جزئی (patchItem) کلیدهای
   دست‌نخورده را اصلاً نمی‌فرستد و نباید لاگ بسازد. خروجی: برچسب‌های فارسی
   فیلدهایی که واقعاً عوض شده‌اند، به ترتیب اهمیتِ جدول. */
export function diffItemFields(
  oldObj: Partial<Item> | null | undefined,
  newObj: Partial<Item> | null | undefined
): string[] {
  if (!newObj) return [];
  const o = oldObj ?? {};
  const out: string[] = [];

  /* کلیدهای متنی/عددی استاندارد به ترتیب جدول */
  for (const k of [
    "t", "poster", "year", "summary", "trailer", "genre", "origin", "type",
    "state", "imdb", "myRating", "watchedDate", "note", "vote",
  ] as const) {
    if (!(k in newObj)) continue;
    if (normVal(o[k]) === normVal(newObj[k])) continue;
    const label = FIELD_FA[k];
    if (label) out.push(label);
  }
  /* نظر صوتی: صدای جدید/حذف/عوض‌شدن — برچسب جهت‌دار */
  const voiceChanged =
    "voice" in newObj && normVal(o.voice) !== normVal(newObj.voice);
  if (voiceChanged) {
    out.push(voiceLabel(normVal(o.voice), normVal(newObj.voice)));
  }
  /* متن تشخیصی ویس — فقط وقتی خود ویس عوض نشده (در غیر این صورت برچسبِ نظر صوتی کافی است) */
  if (!voiceChanged && "voiceText" in newObj && normVal(o.voiceText) !== normVal(newObj.voiceText)) {
    out.push("ویرایش متن نظر صوتی");
  }
  return out;
}

/* جزئیات رویداد لاگ: «عنوان — تغییر پوستر فیلم، تغییر سال انتشار»
   هیچ تغییری → null (هیچ رویدادی ثبت نمی‌شود — نه «تغییر عنوان» بی‌مورد) */
export function changeDetail(
  oldObj: Partial<Item> | null | undefined,
  newObj: Partial<Item> | null | undefined,
  title: string
): string | null {
  const labels = diffItemFields(oldObj, newObj);
  return labels.length ? `${title} — ${labels.join("، ")}` : null;
}
