"use client";

import seedData from "@/data/movies.json";
import type { Item, Label, Store } from "./types";
import { DEFAULT_ORIGINS, DEFAULT_TYPES } from "./constants";
import {
  fetchAll,
  saveStoreRow,
  insertFollowRow,
  deleteFollowRow,
  insertActivityRow,
  deleteProfileRow,
  renameProfileRow,
  setAvatarRow,
  clearAvatarRow,
  ensureProfile,
  type ProfileRow,
  type FetchAllData,
} from "./db";

export const SEED: Item[] = (seedData as { items: Item[] }).items;

/* ============================================================================
   لایهٔ دادهٔ FilmFolio — منبع حقیقت: Supabase؛ این فایل یک «کِش همگام» است.
   همهٔ توابع مثل قبل همگام (sync) هستند تا کامپوننت‌ها دست‌نخورده بمانند؛
   در شروع برنامه bootApp() داده‌ها را از دیتابیس می‌خواند و کِش را پر می‌کند،
   و هر نوشتن بلافاصله در کِش اعمال و به‌صورت async در دیتابیس ذخیره می‌شود.
   ============================================================================ */

export type AppUser = {
  id: string;
  name: string;
  provider: "local" | "google";
  email?: string | null;
  role: "user" | "admin";
  createdAt: number;
};

/* قدیمی: ادمین با آی‌دی ثابت بود؛ الان با role در پروفایل مشخص می‌شود */
export const ADMIN_ID = "";

export const emptyStore = (): Store => ({
  added: [],
  edits: {},
  removed: [],
  origins: [],
  types: [],
});

/* لیست ادمین = کل کاتالوگ سایت (۵۷۳ عنوان) + ویرایش‌های خودش؛ کاربران عادی از صفر شروع می‌کنند */
export const catalogStore = (): Store => ({ ...emptyStore(), useCatalog: true });

/* ---------- کِش درون-حافظه‌ای + اشتراک تغییرات ---------- */
type Mem = {
  users: AppUser[];
  stores: Record<string, Store>;
  avatars: Record<string, string>;
  follows: Record<string, string[]>;
  activity: ActivityEntry[];
  me: AppUser | null;
  booted: boolean;
  setupMissing: boolean; // جداول Supabase هنوز ساخته نشده‌اند
  offline: boolean; // اتصال به دیتابیس برقرار نشد
};

const Mem: Mem = {
  users: [],
  stores: {},
  avatars: {},
  follows: {},
  activity: [],
  me: null,
  booted: false,
  setupMissing: false,
  offline: false,
};

let listeners: (() => void)[] = [];

/* صفحهٔ اصلی مشترک می‌شود تا بعد از هر همگام‌سازی/نوشتن دوباره رندر کند */
export function onData(cb: () => void): () => void {
  listeners.push(cb);
  return () => {
    listeners = listeners.filter((x) => x !== cb);
  };
}

function notify() {
  for (const l of listeners) l();
}

export const dbState = () => ({
  me: Mem.me,
  booted: Mem.booted,
  setupMissing: Mem.setupMissing,
  offline: Mem.offline,
});

/* ---------- تبدیل ردیف دیتابیس ← اپ ---------- */
const toAppUser = (p: ProfileRow): AppUser => ({
  id: p.id,
  name: p.username,
  provider: p.provider === "google" ? "google" : "local",
  email: p.email,
  role: p.role === "admin" ? "admin" : "user",
  createdAt: Date.parse(p.created_at),
});

export type ActivityEntry = {
  ts: number;
  uid: string | null;
  un: string; // نام کاربر هنگام رویداد
  a: string; // کلید رویداد
  d?: string; // جزئیات
};

const toActivity = (r: FetchAllData["activity"][number]): ActivityEntry => ({
  ts: Date.parse(r.created_at),
  uid: r.uid,
  un: r.actor_name ?? "",
  a: r.action,
  d: r.detail ?? undefined,
});

/* ---------- boot: خواندن همه‌چیز از دیتابیس + پروفایل من ---------- */
export async function bootApp(): Promise<{ ok: boolean; setupMissing: boolean; offline: boolean }> {
  const res = await fetchAll();
  Mem.setupMissing = res.setupMissing;
  Mem.offline = res.offline;
  if (res.ok) {
    Mem.users = res.profiles.map(toAppUser);
    Mem.stores = {};
    for (const r of res.stores) Mem.stores[r.uid] = { ...emptyStore(), ...r.store };
    Mem.avatars = {};
    for (const r of res.avatars) if (r.image_url) Mem.avatars[r.uid] = r.image_url;
    Mem.follows = {};
    for (const r of res.follows) (Mem.follows[r.follower] ??= []).push(r.followee);
    Mem.activity = res.activity.map(toActivity);

    // پروفایل من — اگر بعد از ثبت‌نام ساخته نشده بود، همین‌جا ساخته می‌شود (self-heal)
    const prof = await ensureProfile();
    if (prof) {
      Mem.me = toAppUser(prof);
      if (!Mem.users.some((u) => u.id === prof.id)) {
        Mem.users.push(Mem.me);
        Mem.users.sort((a, b) => a.createdAt - b.createdAt);
      }
    } else {
      Mem.me = null;
    }

    // ادمین بدون دادهٔ ذخیره‌شده ← کاتالوگ کامل سایت
    if (Mem.me?.role === "admin" && !Mem.stores[Mem.me.id]) {
      const catalog = catalogStore();
      Mem.stores[Mem.me.id] = catalog;
      void saveStoreRow(Mem.me.id, catalog);
    }
  } else {
    Mem.me = null;
  }
  Mem.booted = true;
  notify();
  return { ok: res.ok, setupMissing: res.setupMissing, offline: res.offline };
}

/* ---------- کاربران ---------- */

export function loadUsers(): AppUser[] {
  return Mem.users;
}

/* سازگاری با کد قدیمی — نوشتن مستقیم لیست کاربران دیگر لازم نیست */
export function saveUsers(users: AppUser[]): boolean {
  Mem.users = users;
  notify();
  return true;
}

/* ---------- لاگ فعالیت سایت ---------- */

export function loadActivity(): ActivityEntry[] {
  return Mem.activity;
}

export function logActivity(a: string, uid: string | null, un: string, d?: string) {
  Mem.activity.unshift({ ts: Date.now(), uid, un, a, d });
  Mem.activity = Mem.activity.slice(0, 300);
  notify();
  void insertActivityRow({ uid, actor_name: un, action: a, detail: d });
}

export const activityFa: Record<string, string> = {
  signup: "ثبت‌نام",
  login: "ورود",
  "google-login": "ورود با گوگل",
  logout: "خروج",
  "reset-password": "درخواست بازیابی رمز عبور",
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

/* ---------- فالو / آنفالو ---------- */

export function loadFollows(): Record<string, string[]> {
  return Mem.follows;
}

/* سازگاری با کد قدیمی */
export function saveFollows(f: Record<string, string[]>) {
  Mem.follows = f;
  notify();
}

export const isFollowing = (uid: string, target: string) =>
  (Mem.follows[uid] ?? []).includes(target);

export const followingOf = (uid: string) => Mem.follows[uid] ?? [];

export function followersOf(uid: string): string[] {
  return Object.keys(Mem.follows).filter((k) => k !== uid && Mem.follows[k].includes(uid));
}

export function followUser(uid: string, target: string) {
  if (uid === target) return;
  const list = Mem.follows[uid] ?? [];
  if (!list.includes(target)) {
    Mem.follows[uid] = [...list, target];
    notify();
    void insertFollowRow(uid, target);
  }
}

export function unfollowUser(uid: string, target: string) {
  if (Mem.follows[uid]) {
    Mem.follows[uid] = Mem.follows[uid].filter((t) => t !== target);
    notify();
    void deleteFollowRow(uid, target);
  }
}

/* ---------- تغییرات اکانت ---------- */

/* تغییر نام نمایشی — false یعنی نام تکراری یا کوتاه است */
export function renameUser(uid: string, newName: string): boolean {
  const n = newName.trim();
  if (n.length < 2) return false;
  if (Mem.users.some((u) => u.id !== uid && u.name.toLowerCase() === n.toLowerCase())) return false;
  Mem.users = Mem.users.map((u) => (u.id === uid ? { ...u, name: n } : u));
  if (Mem.me?.id === uid) Mem.me = { ...Mem.me, name: n };
  notify();
  void renameProfileRow(uid, n);
  return true;
}

/* قدیمی — تغییر رمز حالا از Supabase Auth انجام می‌شود (components/ChangePass.tsx) */
export function setPassword(_uid: string, _newPass: string) {
  void _uid;
  void _newPass;
}

/* ---------- نشست — از Supabase Auth می‌آید ---------- */

export function loadSession(): string | null {
  return Mem.me?.id ?? null;
}

export function saveSession(_uid: string) {
  /* نشست را Supabase مدیریت می‌کند */
}

export function clearSession() {
  /* نشست را Supabase مدیریت می‌کند */
}

/* ---------- دادهٔ هر پروفایل ---------- */

export function loadStore(uid: string): Store {
  const s = Mem.stores[uid];
  if (s) return s;
  // ادمین بدون دادهٔ ذخیره‌شده ← کاتالوگ کامل (بعد از boot امن است)
  if (Mem.me?.id === uid && Mem.me.role === "admin") {
    const catalog = catalogStore();
    Mem.stores[uid] = catalog;
    void saveStoreRow(uid, catalog);
    return catalog;
  }
  return emptyStore();
}

export function saveStore(s: Store, uid: string): boolean {
  Mem.stores[uid] = { ...s };
  notify();
  void saveStoreRow(uid, s);
  return true;
}

/* حذف کامل کاربر (خود کاربر یا ادمین): پروفایل + داده‌ها + آواتار + فالوها (cascade) */
export function deleteUser(uid: string) {
  Mem.users = Mem.users.filter((u) => u.id !== uid);
  delete Mem.stores[uid];
  delete Mem.avatars[uid];
  delete Mem.follows[uid];
  for (const k of Object.keys(Mem.follows)) {
    Mem.follows[k] = Mem.follows[k].filter((t) => t !== uid);
  }
  if (Mem.me?.id === uid) Mem.me = null;
  notify();
  void deleteProfileRow(uid);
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

/* ---------- تصویر پروفایل (data URL کوچک ۲۵۶px در دیتابیس) ---------- */

export function getAvatar(uid: string): string | null {
  return Mem.avatars[uid] ?? null;
}

export function setAvatar(uid: string, dataUrl: string) {
  Mem.avatars[uid] = dataUrl;
  notify();
  void setAvatarRow(uid, dataUrl);
}

export function clearAvatar(uid: string) {
  delete Mem.avatars[uid];
  notify();
  void clearAvatarRow(uid);
}
