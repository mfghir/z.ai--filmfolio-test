"use client";

import seedData from "@/data/movies.json";
import type { Item, Label, ListPrivacy, Store } from "./types";
import { DEFAULT_GENRES, DEFAULT_ORIGINS, DEFAULT_TYPES, STATES, mergeLabels } from "./constants";
import {
  fetchAll,
  saveStoreRow,
  insertFollowRow,
  deleteFollowRow,
  insertActivityRow,
  upsertFeedbackRow,
  approveFeedbackRow,
  rejectFeedbackRow,
  deleteFeedbackRow,
  deleteProfileRow,
  renameProfileRow,
  setAvatarRow,
  clearAvatarRow,
  ensureProfile,
  updateListPrivacyRow,
  authSignOut,
  type CatalogEditRow,
  type ProfileRow,
  type FeedbackRow,
  type FetchAllData,
} from "./db";
import { insertNotificationRow } from "./notifications";

export const SEED: Item[] = (seedData as { items: Item[] }).items;

/* ============================================================================
   لایهٔ دادهٔ FilmFolio — منبع حقیقت: Supabase؛ این فایل یک «کِش همگام» است.
   همهٔ توابع مثل قبل همگام (sync) هستند تا کامپوننت‌ها دست‌نخورده بمانند؛
   در شروع برنامه bootApp() داده‌ها را از دیتابیس می‌خواند و کِش را پر می‌کند،
   و هر نوشتن بلافاصله در کِش اعمال و به‌صورت async در دیتابیس ذخیره می‌شود.
   ============================================================================ */

/* v6.19 — ترجیحات اعلان هر کاربر — در profiles.notif_prefs (jsonb)؛ نبود کلید = روشن */
export type NotifPrefs = { comments?: boolean; likes?: boolean; follows?: boolean; party?: boolean };

export type AppUser = {
  id: string;
  name: string;
  provider: "local" | "google";
  email?: string | null;
  role: "user" | "moderator" | "admin";
  createdAt: number;
  listPrivacy: ListPrivacy; // v6.16 — حالت قفل لیست شخصی
  /* v6.19 — وضعیت اکانت (تعلیق فقط توسط ادمین — trigger روی سرور هم محافظت می‌کند) */
  status: "active" | "suspended";
  /* v6.19 — پروفایل عمومی کامل */
  bio: string | null;
  location: string | null;
  favGenres: string[];
  favMovies: string[];
  notifPrefs: NotifPrefs;
};

/* آیا اعلانِ این نوع برای این گیرنده باز است؟ نبود ترجیح = روشن */
export const notifAllowed = (uid: string, kind: keyof NotifPrefs): boolean => {
  const u = Mem.users.find((x) => x.id === uid);
  const v = u?.notifPrefs[kind];
  return v === undefined ? true : !!v;
};

/* قدیمی: ادمین با آی‌دی ثابت بود؛ الان با role در پروفایل مشخص می‌شود */
export const ADMIN_ID = "";

export const emptyStore = (): Store => ({
  added: [],
  edits: {},
  removed: [],
  origins: [],
  types: [],
  genres: [],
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
  feedback: FeedbackEntry[];
  me: AppUser | null;
  booted: boolean;
  setupMissing: boolean; // جداول Supabase هنوز ساخته نشده‌اند
  offline: boolean; // اتصال به دیتابیس برقرار نشد
  /* v6.19 — حساب من توسط ادمین تعلیق شده؛ نشست بسته شده و پیام تعلیق نمایش داده می‌شود */
  suspendedMe: boolean;
  /* v6.19 — overlay کاتالوگ ادمین + تنظیمات سایت (از catalog_edits و site_settings) */
  catalogEdits: Record<string, { data: Partial<Item> | null; deleted: boolean }>;
  siteSettings: Record<string, unknown>;
};

const Mem: Mem = {
  users: [],
  stores: {},
  avatars: {},
  follows: {},
  activity: [],
  feedback: [],
  me: null,
  booted: false,
  setupMissing: false,
  offline: false,
  suspendedMe: false,
  catalogEdits: {},
  siteSettings: {},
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
  suspendedMe: Mem.suspendedMe, // v6.19 — اکانت تعلیق‌شده توسط ادمین
});

/* ---------- تبدیل ردیف دیتابیس ← اپ ---------- */
const PRIVACIES: ListPrivacy[] = ["public", "followers", "link", "private"];

const toAppUser = (p: ProfileRow): AppUser => ({
  id: p.id,
  name: p.username,
  provider: p.provider === "google" ? "google" : "local",
  email: p.email,
  role: p.role === "admin" ? "admin" : p.role === "moderator" ? "moderator" : "user",
  createdAt: Date.parse(p.created_at),
  listPrivacy: PRIVACIES.includes(p.list_privacy as ListPrivacy)
    ? (p.list_privacy as ListPrivacy)
    : "public",
  status: p.status === "suspended" ? "suspended" : "active",
  bio: p.bio ?? null,
  location: p.location ?? null,
  favGenres: Array.isArray(p.fav_genres) ? (p.fav_genres as string[]) : [],
  favMovies: Array.isArray(p.fav_movies) ? (p.fav_movies as string[]) : [],
  notifPrefs: (p.notif_prefs as NotifPrefs) ?? {},
});

/* ---------- لاگ فعالیت سایت ---------- */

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
    Mem.feedback = (res.feedback ?? []).map(toFeedback);
    /* v6.19 — overlay کاتالوگ ادمین + تنظیمات سایت از دیتابیس */
    Mem.catalogEdits = {};
    for (const r of res.catalogEdits as CatalogEditRow[]) {
      Mem.catalogEdits[r.id] = { data: (r.data as Partial<Item> | null) ?? null, deleted: r.deleted };
    }
    Mem.siteSettings = {};
    for (const r of res.siteSettings) Mem.siteSettings[r.key] = r.value;

    // پروفایل من — اگر بعد از ثبت‌نام ساخته نشده بود، همین‌جا ساخته می‌شود (self-heal)
    const prof = await ensureProfile();
    if (prof) {
      /* v6.19 — اکانت تعلیق‌شده: نشست بسته می‌شود و صفحهٔ تعلیق نشان داده می‌شود */
      if (prof.status === "suspended") {
        Mem.suspendedMe = true;
        Mem.me = null;
        void authSignOut();
      } else {
        Mem.suspendedMe = false;
        Mem.me = toAppUser(prof);
        if (!Mem.users.some((u) => u.id === prof.id)) {
          Mem.users.push(Mem.me);
          Mem.users.sort((a, b) => a.createdAt - b.createdAt);
        }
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

/* ---------- کاتالوگ پایه + overlay ویرایش‌های ادمین (v6.19) ----------

   کاتالوگ پایه (۵۷۳ عنوان) در build اپ است؛ ویرایش/افزودن/آرشیو ادمین در جدول
   catalog_edits ذخیره می‌شود و همین‌جا روی کاتالوگ اعمال می‌شود — بدون تغییر
   دادهٔ اصلی. صفحات عمومی (discover/جست‌وجو) و لیست ادمین همگی از این خوانده می‌شوند. */
export function catalogBase(): Item[] {
  const out: Item[] = [];
  for (const it of SEED) {
    const e = Mem.catalogEdits[it.id];
    if (e?.deleted) continue;
    out.push(e?.data ? { ...it, ...e.data } : it);
  }
  /* عنوان‌های اضافه‌شدهٔ ادمین — در کاتالوگ پایه نیستند */
  for (const [id, e] of Object.entries(Mem.catalogEdits)) {
    if (SEED.some((s) => s.id === id) || e?.deleted || !e?.data) continue;
    out.push({ id, origin: "", type: "", state: "", year: null, poster: null, ...e.data, t: e.data.t ?? id });
  }
  return out;
}

/* دسترسی کِش برای پنل‌ها */
export const catalogEditOf = (id: string) => Mem.catalogEdits[id] ?? null;

export function siteSetting<T>(key: string): T | null {
  return (Mem.siteSettings[key] as T | undefined) ?? null;
}

/* به‌روزرسانی کِش بعد از نوشتن موفق در دیتابیس (فراخوان: AdminCatalog) */
export function applyCatalogEdit(id: string, data: Partial<Item> | null, deleted: boolean) {
  Mem.catalogEdits[id] = { data, deleted };
  notify();
}

export function removeCatalogEdit(id: string) {
  delete Mem.catalogEdits[id];
  notify();
}

export function setSettingValue(key: string, value: unknown) {
  Mem.siteSettings[key] = value;
  notify();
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

/* v6.2 — تغییر نقش در کِش محلی، بعد از موفقیت updateProfileRole در db.ts */
export function setUserRole(uid: string, role: AppUser["role"]): void {
  Mem.users = Mem.users.map((u) => (u.id === uid ? { ...u, role } : u));
  notify();
}

/* v6.19 — تعلیق/بازفعال‌سازی در کِش، بعد از موفقیت updateProfileStatusRow در lib/admin.ts */
export function setUserStatus(uid: string, status: AppUser["status"]): void {
  Mem.users = Mem.users.map((u) => (u.id === uid ? { ...u, status } : u));
  notify();
}

/* v6.19 — ویرایش پروفایل (bio/location/محبوب‌ها/ترجیحات اعلان) در کِش،
   بعد از موفقیت updateProfileMetaRow — فقط فیلدهای ارسالی عوض می‌شوند */
export function setUserMeta(
  uid: string,
  patch: Partial<Pick<AppUser, "bio" | "location" | "favGenres" | "favMovies" | "notifPrefs">>
): void {
  Mem.users = Mem.users.map((u) => (u.id === uid ? { ...u, ...patch } : u));
  if (Mem.me?.id === uid) Mem.me = { ...Mem.me, ...patch };
  notify();
}

/* ---------- بازخورد بینندگان (لایک/دیس‌لایک/کامنت روی فیلم‌های دیگران) ---------- */

export type FeedbackEntry = {
  movieUid: string; // صاحب لیست
  movieId: string; // آی‌دی عنوان در استور صاحب
  voter: string;
  voterName: string;
  vote: 1 | -1 | null;
  comment: string | null;
  approved: boolean; // v4.7: کامنتِ بیننده بعد از تأیید صاحب لیست منتشر می‌شود
  ts: number;
};

const toFeedback = (r: FeedbackRow): FeedbackEntry => ({
  movieUid: r.movie_uid,
  movieId: r.movie_id,
  voter: r.voter,
  voterName: r.voter_name ?? "کاربر",
  vote: r.vote === 1 ? 1 : r.vote === -1 ? -1 : null,
  comment: r.comment,
  approved: r.approved === true,
  ts: Date.parse(r.created_at),
});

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
  "profile-meta": "به‌روزرسانی پروفایل عمومی",
  "role-change": "تغییر نقش",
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
  "add-state": "افزودن نظر شخصی جدید",
  "add-genre": "افزودن ژانر جدید",
  "label-rename": "تغییر نام گزینهٔ فیلترها",
  "label-delete": "حذف گزینهٔ فیلترها",
  comment: "کامنت روی عنوان",
  "comment-approve": "تأیید کامنت روی فیلمش",
  "comment-reject": "رد کامنت روی فیلمش",
  report: "گزارش محتوا",
  "list-create": "ساخت لیست جدید",
  "list-edit": "ویرایش لیست",
  "list-delete": "حذف لیست",
  "list-add": "افزودن فیلم به لیست",
  "list-share": "اشتراک‌گذاری لیست با هم‌سفر",
  "privacy-change": "تغییر حالت قفل لیست",
  "party-create": "ساخت اتاق تماشای گروهی",
  "party-movie": "تعویض فیلم اتاق تماشا",
  "party-close": "بستن اتاق تماشا",
  "party-invite": "دعوت فالو به اتاق تماشا",
  "party-watch-start": "شروع تایمر تماشا",
  "party-watch-stop": "پایان/مکث تایمر تماشا",
  "party-watch-schedule": "زمان‌بندی شروع تایمر تماشا",
  "party-reopen": "بازکردن دوبارهٔ اتاق تماشا",
  "push-enable": "فعال‌کردن اعلان مرورگر",
  import: "ورودی JSON",
  "reset-data": "بازگشت به دادهٔ اولیه",
  "user-deleted": "حذف کاربر توسط ادمین",
  "user-suspend": "تعلیق اکانت توسط ادمین",
  "user-reactivate": "بازفعال‌سازی اکانت",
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
    /* v6.19 — اعلان «فالو شدن» — اگر ترجیح گیرنده باز باشد (spec §۳٫۶) */
    if (notifAllowed(target, "follows")) {
      const byName = Mem.users.find((u) => u.id === uid)?.name ?? "یک عضو";
      void insertNotificationRow({
        userId: target,
        type: "follow",
        payload: { by: uid, by_name: byName },
      });
    }
  }
}

export function unfollowUser(uid: string, target: string) {
  if (Mem.follows[uid]) {
    Mem.follows[uid] = Mem.follows[uid].filter((t) => t !== target);
    notify();
    void deleteFollowRow(uid, target);
  }
}

/* ---------- v6.16 — قفل لیست شخصی (public | followers | link | private) ---------- */

/* رابطهٔ فالو دوطرفه: یکی دیگری را فالو کرده باشد — مبنای حالت «فقط فالوها» */
export const relatedByFollow = (a: string, b: string) =>
  a === b || isFollowing(a, b) || isFollowing(b, a);

/* آیا بیننده اجازه دارد محتوای لیست شخصی این کاربر را باز کند؟
   · private    — فقط خودش (و ادمین)
   · followers  — فقط فالوِ دوطرفه
   · link       — لینک مستقیم برای همه باز است؛ اما از فهرست‌های عمومی حذف شده (isListedIn)
   · public     — برای همه */
export function canViewList(target: AppUser, viewer: AppUser | null): boolean {
  if (viewer && (viewer.id === target.id || viewer.role === "admin")) return true;
  if (target.listPrivacy === "private") return false;
  if (target.listPrivacy === "followers") return !!viewer && relatedByFollow(viewer.id, target.id);
  return true; // public و link
}

/* آیا کارت این کاربر در فهرست‌های عمومی سایت (لیست کاربران، سرچ، لندینگ) نشان داده شود؟
   حالت link و private از همهٔ دایرکتوری‌ها حذف می‌شوند؛ followers می‌ماند (کارت پیدا است، محتوا قفل) */
export function isListedIn(target: AppUser, viewer: AppUser | null): boolean {
  if (viewer && (viewer.id === target.id || viewer.role === "admin")) return true;
  return target.listPrivacy === "public" || target.listPrivacy === "followers";
}

/* نمایش «کدام اعضا این عنوان را دارند» روی صفحهٔ عنوان — اعضای link/private/فالوییِ‌غیرمرتبط حذف می‌شوند */
export function presenceVisible(target: AppUser, viewer: AppUser | null): boolean {
  if (viewer && (viewer.id === target.id || viewer.role === "admin")) return true;
  if (target.listPrivacy === "public") return true;
  if (target.listPrivacy === "followers") return !!viewer && relatedByFollow(viewer.id, target.id);
  return false;
}

/* ذخیرهٔ حالت قفل لیست در کِش + دیتابیس */
export function setListPrivacy(uid: string, privacy: ListPrivacy): boolean {
  Mem.users = Mem.users.map((u) => (u.id === uid ? { ...u, listPrivacy: privacy } : u));
  if (Mem.me?.id === uid) Mem.me = { ...Mem.me, listPrivacy: privacy };
  notify();
  void updateListPrivacyRow(uid, privacy);
  return true;
}

/* ---------- لایک/دیس‌لایک و کامنت بینندگان ---------- */

export function loadFeedback(): FeedbackEntry[] {
  return Mem.feedback;
}

/* آمار رأی یک عنوان: تعداد لایک، دیس‌لایک و رأی خودِ بیننده */
export function movieVotes(
  movieUid: string,
  movieId: string,
  viewerId?: string | null
): { likes: number; dislikes: number; my: 1 | -1 | 0 } {
  const rows = Mem.feedback.filter((f) => f.movieUid === movieUid && f.movieId === movieId);
  const mine = viewerId ? (rows.find((f) => f.voter === viewerId)?.vote ?? null) : null;
  return {
    likes: rows.filter((f) => f.vote === 1).length,
    dislikes: rows.filter((f) => f.vote === -1).length,
    my: mine === 1 || mine === -1 ? mine : 0,
  };
}

/* کامنت‌های منتشرشدهٔ یک عنوان — قدیمی به جدید.
   v4.7: فقط کامنت‌های تأییدشده؛ کامنتِ خودِ بیننده (در انتظار تأیید) هم برای خودش دیده می‌شود */
export function movieComments(movieUid: string, movieId: string, viewerId?: string | null): FeedbackEntry[] {
  return Mem.feedback
    .filter(
      (f) =>
        f.movieUid === movieUid &&
        f.movieId === movieId &&
        f.comment &&
        (f.approved || (viewerId != null && f.voter === viewerId))
    )
    .sort((a, b) => a.ts - b.ts);
}

/* ثبت/به‌روزرسانی رأی و کامنت بیننده — اگر هیچ‌کدام نبود، ردیف حذف می‌شود */
export function setFeedback(
  movieUid: string,
  movieId: string,
  voter: string,
  voterName: string,
  vote: 1 | -1 | null,
  comment: string | null
) {
  const i = Mem.feedback.findIndex(
    (f) => f.movieUid === movieUid && f.movieId === movieId && f.voter === voter
  );
  if (!vote && !(comment && comment.trim())) {
    if (i >= 0) Mem.feedback.splice(i, 1);
    notify();
    void deleteFeedbackRow(movieUid, movieId, voter);
    return;
  }
  const cleanComment = comment && comment.trim() ? comment.trim() : null;
  const existing = i >= 0 ? Mem.feedback[i] : null;
  /* v4.7 — وضعیت انتشار:
     · کامنت روی لیست خودت → فوری منتشر می‌شود
     · کامنت روی لیست دیگران → منتظر تأیید صاحب لیست می‌ماند
     · اگر کامنتِ قبلاً‌تأییدشده ویرایش شود → دوباره منتظر تأیید می‌شود (متن عوض شده است) */
  const approved =
    voter === movieUid
      ? true
      : existing
        ? existing.approved && (existing.comment ?? "") === (cleanComment ?? "")
        : false;
  const row: FeedbackEntry = {
    movieUid,
    movieId,
    voter,
    voterName,
    vote,
    comment: cleanComment,
    approved,
    ts: Date.now(),
  };
  if (i >= 0) {
    // رأی قبلی حفظ می‌شود اگر فقط کامنت عوض شد و برعکس — ولی timestamp تازه می‌ماند تا اعلان دیده شود
    Mem.feedback[i] = { ...Mem.feedback[i], ...row, ts: Date.now() };
  } else {
    Mem.feedback.unshift(row);
  }
  notify();
  void upsertFeedbackRow({
    movie_uid: movieUid,
    movie_id: movieId,
    voter,
    voter_name: voterName,
    vote,
    comment: row.comment,
    approved,
  });
  /* v6.0 — اعلان «کامنت جدید روی فیلم من» در جدول notifications (§۵٫۱۱ سند)؛
     v6.19 — اعلان لایک/دیس‌لایک هم اضافه شد؛ هر دو فقط با ترجیحات گیرنده (spec §۳٫۶) */
  if (voter !== movieUid) {
    if (row.comment && notifAllowed(movieUid, "comments")) {
      void insertNotificationRow({
        userId: movieUid,
        type: "comment",
        payload: {
          movie_uid: movieUid,
          movie_id: movieId,
          voter,
          voter_name: voterName,
          text: (row.comment ?? "").slice(0, 120),
        },
      });
    }
    if (vote && notifAllowed(movieUid, "likes")) {
      void insertNotificationRow({
        userId: movieUid,
        type: vote === 1 ? "like" : "dislike",
        payload: {
          movie_uid: movieUid,
          movie_id: movieId,
          voter,
          voter_name: voterName,
          vote,
        },
      });
    }
  }
  logActivity(
    vote === 1 ? "like" : vote === -1 ? "dislike" : "comment",
    voter,
    voterName,
    cleanComment ? cleanComment.slice(0, 80) : undefined
  );
}

/* v4.7 — تأیید کامنت توسط صاحب لیست → زیر فیلم منتشر می‌شود */
export function approveComment(movieUid: string, movieId: string, voter: string) {
  const row = Mem.feedback.find(
    (f) => f.movieUid === movieUid && f.movieId === movieId && f.voter === voter
  );
  if (!row) return;
  row.approved = true;
  notify();
  void approveFeedbackRow(movieUid, movieId, voter);
}

/* v4.7 — رد کامنت توسط صاحب لیست: متن حذف می‌شود؛ اگر رأی (لایک/دیس‌لایک) داشته باشد باقی می‌ماند */
export function rejectComment(movieUid: string, movieId: string, voter: string) {
  const i = Mem.feedback.findIndex(
    (f) => f.movieUid === movieUid && f.movieId === movieId && f.voter === voter
  );
  if (i < 0) return;
  const keepVote = !!Mem.feedback[i].vote;
  if (keepVote) Mem.feedback[i] = { ...Mem.feedback[i], comment: null, approved: false, ts: Date.now() };
  else Mem.feedback.splice(i, 1);
  notify();
  void rejectFeedbackRow(movieUid, movieId, voter, keepVote);
}

/* همهٔ کامنت‌های دریافتی روی فیلم‌های من — تازه به قدیمی (صفحهٔ کامنت‌ها) */
export function commentsReceived(ownerUid: string): FeedbackEntry[] {
  return Mem.feedback
    .filter((f) => f.movieUid === ownerUid && f.comment)
    .sort((a, b) => b.ts - a.ts);
}

/* همهٔ کامنت‌هایی که من روی فیلم‌های دیگران گذاشته‌ام — تازه به قدیمی */
export function commentsSent(voterUid: string): FeedbackEntry[] {
  return Mem.feedback
    .filter((f) => f.voter === voterUid && f.movieUid !== voterUid && f.comment)
    .sort((a, b) => b.ts - a.ts);
}

/* همهٔ بازخوردهای روی فیلم‌های یک کاربر (صندوق اعلان‌ها) — تازه به قدیمی */
export function ownerInbox(ownerUid: string): FeedbackEntry[] {
  return Mem.feedback
    .filter((f) => f.movieUid === ownerUid)
    .sort((a, b) => b.ts - a.ts);
}

/* نشان خوانده‌شدن اعلان‌ها — در مرورگرِ همان دستگاه (آخرین بار صفحهٔ اعلان باز شده) */
const seenKey = (uid: string) => `ff-seen-${uid}`;

export function inboxSeenTs(uid: string): number {
  try {
    return Number(localStorage.getItem(seenKey(uid)) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function markInboxSeen(uid: string) {
  try {
    localStorage.setItem(seenKey(uid), String(Date.now()));
  } catch {
    /* حافظهٔ خصوصی مرورگر — بی‌اهمیت */
  }
  notify();
}

/* تعداد اعلان‌های خوانده‌نشده (برای نشان کنار منوها) */
export function unreadInboxCount(uid: string): number {
  const seen = inboxSeenTs(uid);
  return ownerInbox(uid).filter((f) => f.ts > seen).length;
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

/* ---------- دادهٔ اولیه و ترکیب نهایی ----------
   همهٔ مجموعه‌ها با mergeLabels ترکیب می‌شوند: گزینه‌های سفارشی اضافه می‌شوند و
   تغییر نامِ گزینه‌های پیش‌فرض (همان کلید با نام تازه) جایگزین می‌شود (v5.0) */

/* v6.15 — چهار گروه برچسب فیلترها با امکان ویرایش نام، پنهان‌سازی و بازگردانی.
   حذفِ گزینه‌های «از پیش موجود» با hiddenLabels (کلید با پیشوند گروه) انجام می‌شود
   تا دادهٔ اصلی دست‌نخورده بماند؛ ویرایش نام با همان سازوکار mergeLabels (v5.0). */
export type LabelGroup = "origins" | "types" | "states" | "genres";

const GROUP_PREFIX: Record<LabelGroup, string> = {
  origins: "origin",
  types: "type",
  states: "state",
  genres: "genre",
};

export const labelHideId = (g: LabelGroup, key: string) => `${GROUP_PREFIX[g]}:${key}`;

/* ترکیب پیش‌فرض + سفارشی، بدون توجه به پنهان‌شده‌ها — برای مدیر گزینه‌ها در تنظیمات */
export function mergedGroup(store: Store, g: LabelGroup): Label[] {
  if (g === "origins") return mergeLabels(DEFAULT_ORIGINS, store.origins);
  if (g === "types") return mergeLabels(DEFAULT_TYPES, store.types);
  if (g === "states")
    return mergeLabels(STATES.map((s) => ({ key: s.key, fa: s.fa })), store.states ?? []);
  return mergeLabels(DEFAULT_GENRES, store.genres ?? []);
}

const isHiddenLabel = (store: Store, g: LabelGroup, key: string) =>
  (store.hiddenLabels ?? []).includes(labelHideId(g, key));

function visibleGroup(store: Store, g: LabelGroup): Label[] {
  return mergedGroup(store, g).filter((l) => !isHiddenLabel(store, g, l.key));
}

export function allOrigins(store: Store): Label[] {
  return visibleGroup(store, "origins");
}

export function allTypes(store: Store): Label[] {
  return visibleGroup(store, "types");
}

/* گزینه‌های نظر شخصی: شش سطح پیش‌فرض + نظرهای سفارشی کاربر */
export function allStates(store: Store): Label[] {
  return visibleGroup(store, "states");
}

/* ژانرها — پیش‌فرض‌ها از دیتاست IMDb؛ سفارشی‌ها از دست کاربر (v5.0) */
export function allGenres(store: Store): Label[] {
  return visibleGroup(store, "genres");
}

/* ویرایش نام گزینه: سفارشی → همان ردیف؛ پیش‌فرض → ردیف سفارشی با همان کلید (نام تازه برنده) */
export function withRenamedLabel(store: Store, g: LabelGroup, key: string, fa: string): Store {
  const custom =
    g === "origins" ? [...store.origins]
      : g === "types" ? [...store.types]
        : g === "states" ? [...(store.states ?? [])]
          : [...(store.genres ?? [])];
  const i = custom.findIndex((l) => l.key === key);
  if (i >= 0) custom[i] = { ...custom[i], fa };
  else custom.push({ key, fa });
  const ns: Store = { ...store };
  if (g === "origins") ns.origins = custom;
  else if (g === "types") ns.types = custom;
  else if (g === "states") ns.states = custom;
  else ns.genres = custom;
  return ns;
}

/* پنهان‌کردن/بازگرداندن گزینهٔ فیلتر */
export function withHiddenLabel(store: Store, g: LabelGroup, key: string, hidden: boolean): Store {
  const set = new Set(store.hiddenLabels ?? []);
  if (hidden) set.add(labelHideId(g, key));
  else set.delete(labelHideId(g, key));
  return { ...store, hiddenLabels: [...set] };
}

/* افزودن گزینهٔ تازه — همان سازوکار «افزودن از داخل منو»؛ null = نام تکراری/خالی */
export function withAddedLabel(
  store: Store,
  g: LabelGroup,
  fa: string
): { store: Store; key: string } | null {
  const name = fa.trim();
  if (!name || mergedGroup(store, g).some((l) => l.fa === name)) return null;
  const rand = Math.random().toString(36).slice(2, 8);
  const key =
    g === "origins" ? "o-" + rand
      : g === "types" ? "t-" + rand
        : g === "states" ? "cs-" + rand
          : "g-" + rand;
  const ns: Store = { ...store };
  if (g === "origins") ns.origins = [...store.origins, { key, fa: name }];
  else if (g === "types") ns.types = [...store.types, { key, fa: name }];
  else if (g === "states") ns.states = [...(store.states ?? []), { key, fa: name }];
  else ns.genres = [...(store.genres ?? []), { key, fa: name }];
  return { store: ns, key };
}

/* دادهٔ نهایی = (کاتالوگ پایه با overlay ادمین — فقط برای ادمین) − حذف‌شده‌ها + ویرایش‌ها + افزوده‌های کاربر */
export function deriveItems(store: Store): Item[] {
  const added = [...store.added];
  if (!store.useCatalog) return added;
  const seed = catalogBase().filter((it) => !store.removed.includes(it.id)).map(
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


