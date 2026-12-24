"use client";

import { createClient } from "@supabase/supabase-js";
import type { Store } from "./types";

/* ============================================================================
   لایهٔ دیتابیس FilmFolio — Supabase (Postgres + Auth)
   منبع حقیقت داده‌ها این‌جاست؛ lib/storage.ts یک کِش همگام روی این لایه است.
   کلیدهای محیطی هنگام build داخل خروجی استاتیک تزریق می‌شوند.
   ============================================================================ */

const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPA_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const envMissing = !SUPA_URL || !SUPA_KEY;

export const supabase = createClient(
  SUPA_URL || "https://placeholder.supabase.co",
  SUPA_KEY || "public-anon-key"
);

/* ---------- ردیف‌های دیتابیس ---------- */
export type ProfileRow = {
  id: string;
  username: string;
  email: string | null;
  role: "user" | "moderator" | "admin";
  provider: string;
  created_at: string;
  list_privacy?: string | null; // v6.16 — حالت قفل لیست شخصی: public | followers | link | private
  /* v6.19 — پروفایل کامل + وضعیت اکانت (تغییر role/status فقط از مسیر ادمین + trigger) */
  status?: string | null; // 'active' | 'suspended'
  bio?: string | null;
  location?: string | null;
  fav_genres?: unknown; // string[] به‌صورت jsonb
  fav_movies?: unknown; // string[] به‌صورت jsonb
  notif_prefs?: unknown; // Record<string, boolean> به‌صورت jsonb
};
type UserDataRow = { uid: string; store: Store };
type AvatarRow = { uid: string; image_url: string | null };
type FollowRow = { follower: string; followee: string };

/* v6.19 — overlay کاتالوگ ادمین + تنظیمات سایت */
export type CatalogEditRow = {
  id: string;
  data: Record<string, unknown> | null;
  deleted: boolean;
  updated_by: string | null;
  updated_at: string;
};
export type SettingRow = { key: string; value: unknown; updated_at: string };

type ActivityRow = {
  id: number;
  uid: string | null;
  actor_name: string | null;
  action: string;
  detail: string | null;
  created_at: string;
};
export type FeedbackRow = {
  movie_uid: string;
  movie_id: string;
  voter: string;
  voter_name: string | null;
  vote: number | null;
  comment: string | null;
  approved: boolean | null; // v4.7: کامنت تا تأیید صاحب لیست منتشر نمی‌شود
  created_at: string;
};

/* نتیجهٔ boot: جداول ساخته نشده‌اند یا اتصال برقرار نشد */
export type BootResult = { ok: boolean; setupMissing: boolean; offline: boolean };

export type FetchAllData = BootResult & {
  profiles: ProfileRow[];
  stores: UserDataRow[];
  avatars: AvatarRow[];
  follows: FollowRow[];
  activity: ActivityRow[];
  feedback: FeedbackRow[];
  catalogEdits: CatalogEditRow[]; // v6.19 — اگر مهاجرت اجرا نشده باشد خالی می‌ماند
  siteSettings: SettingRow[];
};

const emptyData = (): Omit<FetchAllData, keyof BootResult> => ({
  profiles: [],
  stores: [],
  avatars: [],
  follows: [],
  activity: [],
  feedback: [],
  catalogEdits: [],
  siteSettings: [],
});

const isMissingTable = (msg?: string) =>
  !!msg && (msg.includes("PGRST205") || msg.includes("Could not find the table"));

/* خواندن همهٔ داده‌های عمومی + پروفایل من — در شروع برنامه و بعد از هر ورود */
export async function fetchAll(): Promise<FetchAllData> {
  if (envMissing) return { ok: false, setupMissing: true, offline: false, ...emptyData() };
  try {
    const [profiles, stores, avatars, follows, activity] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: true }),
      supabase.from("user_data").select("uid,store"),
      supabase.from("avatars").select("uid,image_url"),
      supabase.from("follows").select("follower,followee"),
      supabase.from("activity").select("*").order("created_at", { ascending: false }).limit(300),
    ]);
    const firstErr = profiles.error ?? stores.error ?? avatars.error ?? follows.error ?? activity.error;
    if (isMissingTable(firstErr?.message))
      return { ok: false, setupMissing: true, offline: false, ...emptyData() };
    if (firstErr) return { ok: false, setupMissing: false, offline: true, ...emptyData() };
    // جدول feedback مخصوص v4.5 است — اگر هنوز ساخته نشده باشد، boot را نمی‌شکند؛ فقط خالی می‌ماند
    let feedback: FeedbackRow[] = [];
    try {
      const fb = await supabase
        .from("feedback")
        .select("movie_uid,movie_id,voter,voter_name,vote,comment,approved,created_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (!fb.error) feedback = (fb.data ?? []) as FeedbackRow[];
      else console.warn("feedback:", fb.error.message);
    } catch {
      /* جدول هنوز ساخته نشده — بی‌اهمیت */
    }
    // v6.19 — کاتالوگ overlay + تنظیمات سایت: اگر مهاجرت v6.19 اجرا نشده باشد boot
    // نمی‌شکند و فقط خالی می‌مانند (همهٔ قابلیت‌های وابسته خودشان degrade می‌کنند)
    let catalogEdits: CatalogEditRow[] = [];
    let siteSettings: SettingRow[] = [];
    try {
      const ce = await supabase.from("catalog_edits").select("*").limit(2000);
      if (!ce.error) catalogEdits = (ce.data ?? []) as CatalogEditRow[];
      else console.warn("catalog_edits:", ce.error.message);
    } catch {
      /* مهاجرت v6.19 هنوز اجرا نشده */
    }
    try {
      const ss = await supabase.from("site_settings").select("key,value,updated_at");
      if (!ss.error) siteSettings = (ss.data ?? []) as SettingRow[];
      else console.warn("site_settings:", ss.error.message);
    } catch {
      /* مهاجرت v6.19 هنوز اجرا نشده */
    }
    return {
      ok: true,
      setupMissing: false,
      offline: false,
      profiles: (profiles.data ?? []) as ProfileRow[],
      stores: (stores.data ?? []) as UserDataRow[],
      avatars: (avatars.data ?? []) as AvatarRow[],
      follows: (follows.data ?? []) as FollowRow[],
      activity: (activity.data ?? []) as ActivityRow[],
      feedback,
      catalogEdits,
      siteSettings,
    };
  } catch {
    return { ok: false, setupMissing: false, offline: true, ...emptyData() };
  }
}

/* ---------- پروفایل من (self-heal: اگر ردیف پروفایل نبود می‌سازد) ---------- */
export async function ensureProfile(): Promise<ProfileRow | null> {
  const { data: auth } = await supabase.auth.getUser();
  const u = auth?.user;
  if (!u) return null;
  const { data: existing } = await supabase.from("profiles").select("*").eq("id", u.id).maybeSingle();
  if (existing) return existing as ProfileRow;
  // ثبت‌نام‌های قبل از اجرای تریگر — پروفایل را همین‌جا می‌سازیم؛ اولین پروفایل کل سایت = ادمین
  const { count } = await supabase.from("profiles").select("*", { count: "exact", head: true });
  const base = (u.user_metadata?.username as string) || (u.email ?? "user").split("@")[0];
  let username = base.slice(0, 30) || "user";
  for (let i = 2; i < 50; i++) {
    const dup = await supabase.from("profiles").select("id").ilike("username", username).maybeSingle();
    if (!dup.data) break;
    username = `${base.slice(0, 26)}-${i}`;
  }
  const provider = (u.app_metadata?.provider as string) === "google" ? "google" : "email";
  const { data: created, error } = await supabase
    .from("profiles")
    .insert({
      id: u.id,
      username,
      email: u.email ?? null,
      role: (count ?? 0) === 0 ? "admin" : "user",
      provider,
    })
    .select("*")
    .single();
  if (error) {
    console.warn("ensureProfile:", error.message);
    return null;
  }
  return created as ProfileRow;
}

/* ---------- اعمال کوچک روی دیتابیس (کِش در storage.ts را به‌روز نگه می‌دارند) ---------- */

export async function saveStoreRow(uid: string, store: Store) {
  const { error } = await supabase
    .from("user_data")
    .upsert({ uid, store, updated_at: new Date().toISOString() }, { onConflict: "uid" });
  if (error) console.warn("saveStore:", error.message);
}

/* v6.14 — آپلود پوسترِ کاربر به Supabase Storage (باکت public «media»، مسیر user-posters/<uid>/).
   نشست لاگین لازم است — سیاست RLS اجازهٔ نوشتن فقط زیر پوشهٔ خودِ کاربر را می‌دهد.
   خروجی: نشانی عمومی فایل برای ذخیره در item.poster؛ اگر نشست نبود یا آپلود
   شکست → null (فراخوان همان data URL محلی قبلی را می‌گیرد تا سایت نشکند). */
export async function uploadPosterFile(blob: Blob, ext = "jpg"): Promise<string | null> {
  try {
    const { data: sess } = await supabase.auth.getSession();
    const uid = sess.session?.user.id;
    if (!uid) return null;
    const path = `user-posters/${uid}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}.${ext}`;
    const { error } = await supabase.storage.from("media").upload(path, blob, {
      contentType: blob.type || "image/jpeg",
      cacheControl: "31536000",
    });
    if (error) {
      console.warn("uploadPoster:", error.message);
      return null;
    }
    const { data } = supabase.storage.from("media").getPublicUrl(path);
    return data?.publicUrl ?? null;
  } catch (e) {
    console.warn("uploadPoster:", e);
    return null;
  }
}

export async function setAvatarRow(uid: string, dataUrl: string) {
  const { error } = await supabase.from("avatars").upsert({ uid, image_url: dataUrl }, { onConflict: "uid" });
  if (error) console.warn("setAvatar:", error.message);
}

export async function clearAvatarRow(uid: string) {
  const { error } = await supabase.from("avatars").delete().eq("uid", uid);
  if (error) console.warn("clearAvatar:", error.message);
}

export async function insertFollowRow(follower: string, followee: string) {
  const { error } = await supabase.from("follows").insert({ follower, followee });
  if (error && error.code !== "23505") console.warn("follow:", error.message); // تکراری = بی‌اهمیت
}

export async function deleteFollowRow(follower: string, followee: string) {
  const { error } = await supabase.from("follows").delete().eq("follower", follower).eq("followee", followee);
  if (error) console.warn("unfollow:", error.message);
}

export async function insertActivityRow(e: { uid: string | null; actor_name: string; action: string; detail?: string }) {
  const { error } = await supabase.from("activity").insert({
    uid: e.uid,
    actor_name: e.actor_name,
    action: e.action,
    detail: e.detail ?? null,
  });
  if (error) console.warn("activity:", error.message);
}

/* بازخورد بیننده روی یک عنوان — حداکثر یک ردیف به‌ازای هر (فیلم، بیننده)؛ upsert می‌کنیم */
export async function upsertFeedbackRow(e: {
  movie_uid: string;
  movie_id: string;
  voter: string;
  voter_name: string;
  vote: number | null;
  comment: string | null;
  approved: boolean;
}) {
  const { error } = await supabase.from("feedback").upsert(
    { ...e, updated_at: new Date().toISOString() },
    { onConflict: "movie_uid,movie_id,voter" }
  );
  if (error) console.warn("feedback:", error.message);
}

/* v4.7 — تأیید کامنت توسط صاحب لیست (سیاست feedback_owner_update) */
export async function approveFeedbackRow(movieUid: string, movieId: string, voter: string) {
  const { error } = await supabase
    .from("feedback")
    .update({ approved: true, updated_at: new Date().toISOString() })
    .eq("movie_uid", movieUid)
    .eq("movie_id", movieId)
    .eq("voter", voter);
  if (error) console.warn("feedback-approve:", error.message);
}

/* v4.7 — رد کامنت توسط صاحب لیست: متن حذف می‌شود؛ اگر رأیی نبود کل ردیف پاک می‌شود */
export async function rejectFeedbackRow(movieUid: string, movieId: string, voter: string, keepVote: boolean) {
  if (!keepVote) {
    await deleteFeedbackRow(movieUid, movieId, voter);
    return;
  }
  const { error } = await supabase
    .from("feedback")
    .update({ comment: null, approved: false, updated_at: new Date().toISOString() })
    .eq("movie_uid", movieUid)
    .eq("movie_id", movieId)
    .eq("voter", voter);
  if (error) console.warn("feedback-reject:", error.message);
}

export async function deleteFeedbackRow(movieUid: string, movieId: string, voter: string) {
  const { error } = await supabase
    .from("feedback")
    .delete()
    .eq("movie_uid", movieUid)
    .eq("movie_id", movieId)
    .eq("voter", voter);
  if (error) console.warn("feedback-delete:", error.message);
}

/* حذف پروفایل (خود کاربر یا ادمین) — cascade داده‌ها و فالوها را هم پاک می‌کند */
export async function deleteProfileRow(uid: string): Promise<boolean> {
  const { error } = await supabase.from("profiles").delete().eq("id", uid);
  if (error) {
    console.warn("deleteProfile:", error.message);
    return false;
  }
  return true;
}

export async function renameProfileRow(uid: string, username: string): Promise<boolean> {
  const { error } = await supabase.from("profiles").update({ username }).eq("id", uid);
  if (error) {
    console.warn("rename:", error.message);
    return false;
  }
  return true;
}

/* v6.2 — تغییر نقش کاربر (کاربر/ناظر محتوا/ادمین)؛ RLS فقط ادمین را اجازه می‌دهد */
export async function updateProfileRole(uid: string, role: ProfileRow["role"]): Promise<boolean> {
  const { error } = await supabase.from("profiles").update({ role }).eq("id", uid);
  if (error) {
    console.warn("updateRole:", error.message);
    return false;
  }
  return true;
}

/* v6.16 — ذخیرهٔ حالت قفل لیست شخصی (profiles.list_privacy)؛ RLS اجازهٔ ویرایش پروفایل خود را می‌دهد */
export async function updateListPrivacyRow(uid: string, privacy: string): Promise<boolean> {
  const { error } = await supabase.from("profiles").update({ list_privacy: privacy }).eq("id", uid);
  if (error) {
    console.warn("listPrivacy:", error.message);
    return false;
  }
  return true;
}

/* ایمیل از روی نام کاربری — برای ورود/بازیابی رمز فقط با نام کاربری */
export async function emailByUsername(username: string): Promise<string | null> {
  const { data } = await supabase
    .from("profiles")
    .select("email")
    .ilike("username", username)
    .limit(1)
    .maybeSingle();
  return (data as { email: string | null } | null)?.email ?? null;
}

/* ---------- احراز هویت ---------- */

export type AuthOutcome = { ok: boolean; err?: string; needConfirm?: boolean };

export async function authSignUp(username: string, email: string, password: string): Promise<AuthOutcome> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username } },
  });
  if (error) return { ok: false, err: faAuthError(error.message) };
  if (!data.session) return { ok: true, needConfirm: true }; // تأیید ایمیل روشن است
  return { ok: true };
}

export async function authSignIn(email: string, password: string): Promise<AuthOutcome> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, err: faAuthError(error.message) };
  return { ok: true };
}

export async function authGoogle(): Promise<AuthOutcome> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + window.location.pathname },
  });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("provider") || m.includes("not enabled") || m.includes("unsupported"))
      return { ok: false, err: "ورود با گوگل هنوز فعال نشده — در پنل Supabase: Authentication → Providers → Google را فعال کن" };
    return { ok: false, err: faAuthError(error.message) };
  }
  return { ok: true }; // مرورگر به صفحهٔ گوگل می‌رود
}

export async function authResetEmail(email: string): Promise<AuthOutcome> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname,
  });
  if (error) return { ok: false, err: faAuthError(error.message) };
  return { ok: true };
}

/* تغییر رمز: اول تأیید رمز فعلی (اگر اکانت رمز دارد)، بعد به‌روزرسانی */
export async function authChangePassword(
  email: string,
  current: string | null,
  next: string
): Promise<AuthOutcome> {
  if (current) {
    const { error } = await supabase.auth.signInWithPassword({ email, password: current });
    if (error) return { ok: false, err: "رمز فعلی درست نیست" };
  }
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { ok: false, err: faAuthError(error.message) };
  return { ok: true };
}

export async function authSignOut() {
  await supabase.auth.signOut();
}

/* پیام‌های خطای auth به فارسی */
function faAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "ایمیل یا رمز عبور درست نیست";
  if (m.includes("user already registered") || m.includes("already been registered"))
    return "این ایمیل قبلاً ثبت شده — وارد شو";
  if (m.includes("email address") && m.includes("invalid")) return "ایمیل معتبر نیست";
  if (m.includes("password") && (m.includes("short") || m.includes("at least") || m.includes("6 char")))
    return "رمز عبور حداقل ۶ کاراکتر باشد";
  if (m.includes("rate limit")) return "چند تلاش پشت‌سرهم — کمی صبر کن و دوباره امتحان کن";
  if (m.includes("signup requires") || m.includes("confirmation")) return "ثبت‌نام نیاز به تأیید ایمیل دارد";
  if (m.includes("failed to fetch") || m.includes("network")) return "اتصال به سرور برقرار نشد — اینترنت را چک کن";
  return "خطا در ارتباط با سرور: " + msg;
}
