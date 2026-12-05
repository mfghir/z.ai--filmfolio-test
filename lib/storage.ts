"use client";

import seedData from "@/data/movies.json";
import type { Item, Label, Store } from "./types";
import { DEFAULT_ORIGINS, DEFAULT_TYPES } from "./constants";

export const SEED: Item[] = (seedData as { items: Item[] }).items;

/* ---------- کاربران FilmFolio (نسخهٔ نمایشی — همه‌چیز فقط در همین مرورگر) ---------- */
export type AppUser = {
  id: string;
  name: string;
  pass: string; // اکانت گوگل رمز ندارد
  provider: "local" | "google";
  email?: string | null;
  role: "user" | "admin";
  createdAt: number;
};

/* حساب ادمین پیش‌فرض — در نسخهٔ واقعی باید رمز عوض شود (README) */
export const ADMIN_ID = "usr-admin";
export const ADMIN_NAME = "admin";
export const ADMIN_PASS = "admin1234";

const LS_USERS = "filmfolio-users";
const LS_SESSION = "filmfolio-session";
const LS_ACTIVITY = "filmfolio-activity";
const LS_LEGACY = "tamashakhaneh-v2"; // نسخهٔ قدیمی تک‌کاربره — یک‌بار منتقل می‌شود
const dataKey = (uid: string) => `filmfolio-data-${uid}`;

/* حداکثر رویداد ذخیره‌شده در لاگ فعالیت */
const ACTIVITY_LIMIT = 300;

export const emptyStore = (): Store => ({
  added: [],
  edits: {},
  removed: [],
  origins: [],
  types: [],
});

/* لیست ادمین = کل کاتالوگ سایت (۵۷۳ عنوان) + ویرایش‌های خودش؛ کاربران عادی از صفر شروع می‌کنند */
export const catalogStore = (): Store => ({ ...emptyStore(), useCatalog: true });

export function loadUsers(): AppUser[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_USERS);
    if (raw) {
      const u = JSON.parse(raw) as AppUser[];
      if (Array.isArray(u)) return u;
    }
  } catch {
    /* حافظه خراب بود → بدون کاربر */
  }
  return [];
}

export function saveUsers(users: AppUser[]): boolean {
  try {
    localStorage.setItem(LS_USERS, JSON.stringify(users));
    return true;
  } catch {
    return false;
  }
}

/* اطمینان از وجود حساب ادمین — در شروع برنامه یک‌بار صدا زده می‌شود */
export function ensureAdmin() {
  if (typeof window === "undefined") return;
  const users = loadUsers();
  if (!users.some((u) => u.id === ADMIN_ID)) {
    users.push({
      id: ADMIN_ID,
      name: ADMIN_NAME,
      pass: ADMIN_PASS,
      provider: "local",
      email: "admin@filmfolio.local",
      role: "admin",
      createdAt: Date.now(),
    });
    saveUsers(users);
  }
}

/* ---------- لاگ فعالیت سایت ---------- */
export type ActivityEntry = {
  ts: number;
  uid: string | null;
  un: string; // نام کاربر هنگام رویداد
  a: string; // کلید رویداد
  d?: string; // جزئیات
};

export function loadActivity(): ActivityEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_ACTIVITY);
    if (raw) {
      const arr = JSON.parse(raw) as ActivityEntry[];
      if (Array.isArray(arr)) return arr;
    }
  } catch {
    /* لاگ خراب → خالی */
  }
  return [];
}

export function logActivity(a: string, uid: string | null, un: string, d?: string) {
  try {
    const arr = loadActivity();
    arr.unshift({ ts: Date.now(), uid, un, a, d });
    localStorage.setItem(LS_ACTIVITY, JSON.stringify(arr.slice(0, ACTIVITY_LIMIT)));
  } catch {
    /* بی‌اهمیت */
  }
}

export const activityFa: Record<string, string> = {
  signup: "ثبت‌نام",
  login: "ورود",
  "google-login": "ورود با گوگل",
  logout: "خروج",
  "reset-password": "بازیابی رمز عبور",
  "password-change": "تغییر رمز عبور",
  "name-change": "تغییر نام",
  "account-deleted": "حذف اکانت توسط کاربر",
  avatar: "تغییر تصویر پروفایل",
  follow: "فالو کردن",
  unfollow: "آنفالو کردن",
  backup: "دانلود پشتیبان",
  add: "افزودن عنوان",
  edit: "ویرایش عنوان",
  delete: "حذف عنوان",
  like: "لایک",
  dislike: "دیس‌لایک",
  "vote-clear": "برداشتن لایک/دیس‌لایک",
  "add-origin": "افزودن دستهٔ جدید",
  "add-type": "افزودن نوع جدید",
  import: "ورودی JSON",
  "reset-data": "بازگشت به دادهٔ اولیه",
  "user-deleted": "حذف کاربر توسط ادمین",
  "admin-open": "بازدید پنل ادمین",
};

/* ---------- فالو / آنفالو ----------
   نقشهٔ «چه کسی چه کسانی را فالو کرده» — فالوکننده‌ها از روی آن محاسبه می‌شود */
const LS_FOLLOWS = "filmfolio-follows";

export function loadFollows(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(LS_FOLLOWS);
    if (raw) {
      const f = JSON.parse(raw) as Record<string, string[]>;
      if (f && typeof f === "object") return f;
    }
  } catch {
    /* خراب → خالی */
  }
  return {};
}

export function saveFollows(f: Record<string, string[]>) {
  try {
    localStorage.setItem(LS_FOLLOWS, JSON.stringify(f));
  } catch {
    /* بی‌اهمیت */
  }
}

export const isFollowing = (uid: string, target: string) =>
  (loadFollows()[uid] ?? []).includes(target);

export const followingOf = (uid: string) => loadFollows()[uid] ?? [];

export function followersOf(uid: string): string[] {
  const f = loadFollows();
  return Object.keys(f).filter((k) => k !== uid && f[k].includes(uid));
}

export function followUser(uid: string, target: string) {
  if (uid === target) return;
  const f = loadFollows();
  const list = f[uid] ?? [];
  if (!list.includes(target)) {
    f[uid] = [...list, target];
    saveFollows(f);
  }
}

export function unfollowUser(uid: string, target: string) {
  const f = loadFollows();
  if (f[uid]) {
    f[uid] = f[uid].filter((t) => t !== target);
    saveFollows(f);
  }
}

/* ---------- تغییرات اکانت (از تنظیمات و تغییر رمز) ---------- */

/* تغییر نام نمایشی — false یعنی نام تکراری است */
export function renameUser(uid: string, newName: string): boolean {
  const n = newName.trim();
  if (n.length < 2) return false;
  const users = loadUsers();
  if (users.some((u) => u.id !== uid && u.name.toLowerCase() === n.toLowerCase())) return false;
  saveUsers(users.map((u) => (u.id === uid ? { ...u, name: n } : u)));
  return true;
}

export function setPassword(uid: string, newPass: string) {
  saveUsers(loadUsers().map((u) => (u.id === uid ? { ...u, pass: newPass } : u)));
}

/* ---------- نشست ---------- */
export function loadSession(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(LS_SESSION);
  } catch {
    return null;
  }
}

export function saveSession(uid: string) {
  try {
    localStorage.setItem(LS_SESSION, uid);
  } catch {
    /* بی‌اهمیت */
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(LS_SESSION);
  } catch {
    /* بی‌اهمیت */
  }
}

/* ---------- دادهٔ هر پروفایل ---------- */
export function loadStore(uid: string): Store {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(dataKey(uid));
    if (raw) {
      const s = JSON.parse(raw) as Store;
      if (s && typeof s === "object") {
        const merged = { ...emptyStore(), ...s };
        // ادمین همیشه کاتالوگ را دارد (سازگاری با دادهٔ قدیمی که پرچم نداشت)
        if (uid === ADMIN_ID) merged.useCatalog = true;
        return merged;
      }
    }
    // مهاجرت از نسخهٔ قدیمی «تماشاخانهٔ من» — داده به اولین کاربری که وارد می‌شود می‌رسد
    const legacy = localStorage.getItem(LS_LEGACY);
    if (legacy) {
      const s = JSON.parse(legacy) as Store;
      if (s && typeof s === "object") {
        const merged: Store = { ...emptyStore(), ...s };
        if (uid === ADMIN_ID) merged.useCatalog = true;
        saveStore(merged, uid);
        localStorage.removeItem(LS_LEGACY);
        return merged;
      }
    }
  } catch {
    /* storage خراب بود → دادهٔ اولیه */
  }
  // بدون هیچ داده‌ای: ادمین ← کل کاتالوگ؛ کاربر عادی ← لیست خالی
  if (uid === ADMIN_ID) {
    const catalog = catalogStore();
    saveStore(catalog, uid);
    return catalog;
  }
  return emptyStore();
}

export function saveStore(s: Store, uid: string): boolean {
  try {
    localStorage.setItem(dataKey(uid), JSON.stringify(s));
    return true;
  } catch {
    /* سقف حافظهٔ مرورگر یا حالت خصوصی — ذخیره ممکن نشد */
    return false;
  }
}

/* حذف کامل کاربر توسط ادمین: اکانت + دادهٔ پروفایل + تصویر (لاگ جدا ثبت می‌شود) */
export function deleteUser(uid: string) {
  try {
    localStorage.removeItem(dataKey(uid));
  } catch {
    /* بی‌اهمیت */
  }
  clearAvatar(uid);
  saveUsers(loadUsers().filter((u) => u.id !== uid));
}

/* آمار خلاصهٔ یک پروفایل — برای کارت کاربران و پنل ادمین */
export function userStats(uid: string) {
  const items = deriveItems(loadStore(uid));
  return {
    total: items.length,
    noted: items.filter((it) => it.state).length,
    liked: items.filter((it) => it.vote === 1).length,
    disliked: items.filter((it) => it.vote === -1).length,
    voices: items.filter((it) => it.voice).length,
  };
}

/* ---------- دادهٔ اولیه و ترکیب نهایی ---------- */
export function allOrigins(store: Store): Label[] {
  return [...DEFAULT_ORIGINS, ...store.origins];
}

export function allTypes(store: Store): Label[] {
  return [...DEFAULT_TYPES, ...store.types];
}

/* دادهٔ نهایی = (کاتالوگ فقط برای ادمین) − حذف‌شده‌ها + ویرایش‌ها + افزوده‌های کاربر */
export function deriveItems(store: Store): Item[] {
  const added = [...store.added];
  if (!store.useCatalog) return added;
  const seed = SEED.filter((it) => !store.removed.includes(it.id)).map(
    (it) => {
      const e = store.edits[it.id];
      return e ? { ...it, ...e } : it;
    }
  );
  return [...seed, ...added];
}

/* ---------- تصویر پروفایل (data URL کوچک‌شده در همین مرورگر) ---------- */
const LS_AVATARS = "filmfolio-avatars";

export function getAvatar(uid: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const a = JSON.parse(localStorage.getItem(LS_AVATARS) ?? "{}") as Record<string, string>;
    return a[uid] ?? null;
  } catch {
    return null;
  }
}

export function setAvatar(uid: string, dataUrl: string) {
  try {
    const a = JSON.parse(localStorage.getItem(LS_AVATARS) ?? "{}") as Record<string, string>;
    a[uid] = dataUrl;
    localStorage.setItem(LS_AVATARS, JSON.stringify(a));
  } catch {
    /* سقف حافظه — تصویر خیلی بزرگ یا مرورگر خصوصی */
  }
}

export function clearAvatar(uid: string) {
  try {
    const a = JSON.parse(localStorage.getItem(LS_AVATARS) ?? "{}") as Record<string, string>;
    delete a[uid];
    localStorage.setItem(LS_AVATARS, JSON.stringify(a));
  } catch {
    /* بی‌اهمیت */
  }
}
