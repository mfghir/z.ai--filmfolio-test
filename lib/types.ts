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
};

export type Label = { key: string; fa: string };

export type Store = {
  added: Item[]; // عنوان‌هایی که کاربر اضافه کرده
  edits: Record<string, Partial<Omit<Item, "id">>>; // ویرایش روی دادهٔ اولیه
  removed: string[]; // آی‌دی‌های حذف‌شده
  origins: Label[]; // دسته‌های سفارشی
  types: Label[]; // انواع سفارشی
  states?: Label[]; // گزینه‌های نظر شخصی سفارشی (v4.5)
  useCatalog?: boolean; // فقط ادمین: کاتالوگ ۵۷۳تایی سایت جزو لیستش است؛ کاربران عادی از صفر شروع می‌کنند
};

export type Filter = {
  origin: string; // "all" یا کلید دسته
  type: string; // "all" یا کلید نوع
  state: string; // "all" | StateKey | "none" (بدون نظر)
  q: string;
  sort: "alpha" | "year" | "added";
};
