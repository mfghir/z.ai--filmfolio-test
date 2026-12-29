export type StateKey =
  | "Definitely Watch"
  | "Good to see"
  | "I like it"
  | "Normal"
  | "Bad"
  | "Aweful";

export type Item = {
  id: string;
  t: string;
  origin: string; // کلید دستهٔ اصلی (کو، هالیوود، چین، ژاپن، …)
  type: string; // کلید نوع: Series، Mini series، Cinema، Anime، …
  state: StateKey | "";
  year: number | null;
  poster: string | null;
  note?: string | null; // متن نظر آزاد (مثلاً حاصل تبدیل ویس)
  voice?: string | null; // نظر صوتی به‌صورت data URL
  voiceText?: string | null; // متن تشخیص‌داده‌شدهٔ همان ویس (برای «نمایش متن»)
  vote?: 1 | -1 | 0; // لایک/دیس‌لایک نظر: ۱=لایک، −۱=دیس‌لایک، ۰=بدون رأی
  genre?: string; // کلید ژانر (g-*) — از دیتاست رسمی IMDb یا انتخاب کاربر (v5.0)
  imdb?: number; // امتیاز IMDb — از دیتاست رسمی IMDb یا ورود دستی (v5.0)
  imdbVotes?: number; // تعداد رأی‌های ثبت‌شدهٔ IMDb (v5.0)
  summary?: string | null; // خلاصهٔ داستان — ورود دستی یا از رکورد TMDB ذخیره‌شده؛ بدون شناسه، هیچ خلاصهٔ عنوانیِ خودکار نمی‌آید (v6.24)
  myRating?: number | null; // امتیاز شخصی ۰ تا ۱۰ — اختیاری، جدا از IMDb (v6.0)
  watchedDate?: string | null; // تاریخ تماشا به‌صورت ISO (yyyy-mm-dd) — اختیاری (v6.0)
  trailer?: string | null; // لینک تریلر (یوتیوب یا هر سایت) — اختیاری؛ خالی = دکمهٔ جست‌وجوی خودکار (v6.15)
  /* v6.21 — شناسهٔ منبع متادیتا (TMDB): با ورود از انتخابگر TMDB ذخیره می‌شود تا
     خلاصه/تریلر بعدی همیشه با «همان رکورد» واکشی شود، نه با جست‌وجوی دوبارهٔ عنوان.
     ویرایش دستیِ پوستر/خلاصه این شناسه را پاک نمی‌کند — تطبیق با منبع حفظ می‌ماند. */
  tmdbId?: number | null;
  tmdbKind?: "movie" | "tv" | null;
  /* v6.25 — منبع ثبت هر بخش رسانه‌ای؛ برای نمایش «وضعیت + منبع» در فرم و مودال جزئیات.
     tmdb = از رکورد TMDB ذخیره‌شده | manual = ورود/آپلود/لینک دستی | wiki = انتخاب از نتایج ویکی‌پدیا
     | legacy = مقدار قدیمی‌تر از ورود این فیلدها — منبعش قابل اثبات نیست («نیازمند بررسی»).
     اختیاری و بدون Migration: رکوردهای قدیمی بدون این فیلدها فقط برچسب «نیازمند بررسی» می‌گیرند؛
     هیچ دیتای موجودی حذف یا بازنویسی نمی‌شود. */
  posterSrc?: MediaSrc | null;
  summarySrc?: MediaSrc | null;
  summaryLang?: "fa" | "en" | null; // زبان خلاصهٔ ثبت‌شده از TMDB (فارسی/اصلی)
  trailerSrc?: MediaSrc | null;
};

/* منبع ثبت یک بخش رسانه‌ای — v6.25 (بالا را ببین) */
export type MediaSrc = "tmdb" | "manual" | "wiki" | "legacy";

export type Label = { key: string; fa: string };

export type Store = {
  added: Item[]; // عنوان‌هایی که کاربر اضافه کرده
  edits: Record<string, Partial<Omit<Item, "id">>>; // ویرایش روی دادهٔ اولیه
  removed: string[]; // آی‌دی‌های حذف‌شده
  origins: Label[]; // دسته‌های سفارشی
  types: Label[]; // انواع سفارشی
  states?: Label[]; // گزینه‌های نظر شخصی سفارشی (v4.5)
  genres?: Label[]; // ژانرهای سفارشی (v5.0)
  hiddenLabels?: string[]; // گزینه‌های فیلتر که کاربر حذف کرده — با پیشوند گروه: origin:ko، genre:g-drama و… (v6.15)
  useCatalog?: boolean; // فقط ادمین: کاتالوگ ۵۷۳تایی سایت جزو لیستش است؛ کاربران عادی از صفر شروع می‌کنند
};

export type Filter = {
  origin: string; // "all" یا کلید دسته
  type: string; // "all" یا کلید نوع
  state: string; // "all" | StateKey | "none" (بدون نظر)
  genre: string; // "all" یا کلید ژانر (v5.0)
  q: string;
  sort: "alpha" | "year" | "yearOld" | "added" | "imdb" | "watched"; // v6.19 + watched = آخرین تماشا
  rateMin?: string; // v6.19 — حداقل «امتیاز من": "all" | "7" | "8" | "9"
};

/* ---------- لیست‌های کاربری (v6.0 — §۵٫۴ سند design.me) ---------- */

/* v6.16 — چهار حالت حریم خصوصی:
   · public    — عمومی؛ در پروفایل و دایرکتوری‌ها دیده می‌شود
   · followers — فقط افرادی که صاحب لیست فالو دارد یا او را فالو کرده‌اند
   · link      — از همهٔ صفحات عمومی سایت حذف؛ فقط با لینک مستقیم باز می‌شود (حتی برای مهمان)
   · private   — کامل قفل؛ فقط صاحب لیست */
export type ListVisibility = "public" | "followers" | "link" | "private";

/* v6.16 — همان حالت‌ها برای «لیست شخصی» هر کاربر — در profiles.list_privacy ذخیره می‌شود */
export type ListPrivacy = ListVisibility;

export type ListItemRow = {
  id: string;
  listId: string;
  movieId: string; // آی‌دی عنوان در استور صاحب لیست
  title: string;
  year: number | null;
  poster: string | null;
  position: number; // ترتیب دستی داخل لیست
  addedAt: string;
};

export type MovieList = {
  id: string;
  owner: string;
  ownerName: string | null;
  title: string;
  description: string | null;
  visibility: ListVisibility;
  createdAt: string;
  updatedAt: string;
  items: ListItemRow[]; // هنگام خواندن از list_items پر می‌شود (به‌ترتیب position)
  /* v6.3 — هم‌سفرهای «سبد تماشای مشترک» (جدول list_collaborators)؛ اختیاری */
  collaborators?: { uid: string; name: string }[];
};
