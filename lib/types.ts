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
  age?: string; // کلید ردهٔ سنی (a-all، a-12، …) (v5.0)
  imdb?: number; // امتیاز IMDb — از دیتاست رسمی IMDb یا ورود دستی (v5.0)
  imdbVotes?: number; // تعداد رأی‌های ثبت‌شدهٔ IMDb (v5.0)
  summary?: string | null; // خلاصهٔ داستان فارسی — ورود دستی (v5.0)
};

export type Label = { key: string; fa: string };

export type Store = {
  added: Item[]; // عنوان‌هایی که کاربر اضافه کرده
  edits: Record<string, Partial<Omit<Item, "id">>>; // ویرایش روی دادهٔ اولیه
  removed: string[]; // آی‌دی‌های حذف‌شده
  origins: Label[]; // دسته‌های سفارشی
  types: Label[]; // انواع سفارشی
  states?: Label[]; // گزینه‌های نظر شخصی سفارشی (v4.5)
  genres?: Label[]; // ژانرهای سفارشی + تغییر نام پیش‌فرض‌ها (v5.0)
  ages?: Label[]; // رده‌های سنی سفارشی + تغییر نام پیش‌فرض‌ها (v5.0)
  useCatalog?: boolean; // فقط ادمین: کاتالوگ ۵۷۳تایی سایت جزو لیستش است؛ کاربران عادی از صفر شروع می‌کنند
};

export type Filter = {
  origin: string; // "all" یا کلید دسته
  type: string; // "all" یا کلید نوع
  state: string; // "all" | StateKey | "none" (بدون نظر)
  genre: string; // "all" یا کلید ژانر (v5.0)
  age: string; // "all" یا کلید ردهٔ سنی (v5.0)
  q: string;
  sort: "alpha" | "year" | "added" | "imdb"; // imdb = امتیاز IMDb از بالا (v5.0)
};
