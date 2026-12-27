"use client";

import { supabase, type CatalogEditRow, type FeedbackRow, type SettingRow } from "./db";
import type { MovieList } from "./types";

/* ============================================================================
   لایهٔ مدیریتی FilmFolio (v6.19) — حسابرسی · کاتالوگ overlay · تنظیمات سایت ·
   مدیریت نقد و بازخوردها و لیست‌ها · وضعیت و پروفایل کاربران
   الگوی خطا مثل db.ts: خطا فقط warn می‌شود و خروجی امن برمی‌گردد.
   مجوزها با RLS تضمین می‌شوند (مهاجرت v6.19): نوشتنِ این‌ها فقط برای ادمین/ناظر.
   ============================================================================ */

/* ---------- ۱) حسابرسی ادمین — جدول append-only audit_log ---------- */

export type AuditEntry = {
  id: number;
  actor: string | null;
  actorName: string | null;
  action: string;
  target: string | null;
  beforeData: unknown;
  afterData: unknown;
  createdAt: string;
};

/* کلیدهای رویداد حسابرسی — برای نمایش فارسی در AdminAudit */
export const auditFa: Record<string, string> = {
  "role-change": "تغییر نقش کاربر",
  "user-suspend": "تعلیق اکانت کاربر",
  "user-reactivate": "بازفعال‌سازی اکانت",
  "user-delete": "حذف کاربر",
  "feedback-hide": "مخفی‌کردن نقد/کامنت",
  "feedback-restore": "بازگردانی نقد/کامنت",
  "list-hide": "مخفی‌کردن لیست",
  "list-restore": "بازگردانی لیست",
  "catalog-edit": "ویرایش کاتالوگ",
  "catalog-add": "افزودن عنوان به کاتالوگ",
  "catalog-archive": "آرشیو عنوان کاتالوگ",
  "catalog-restore": "بازگردانی عنوان کاتالوگ",
  "poster-upload": "به‌روزرسانی پوستر کاتالوگ", // v6.22 — مدیریت پوسترها
  "report-resolve": "رسیدگی به گزارش",
  "featured-save": "به‌روزرسانی برگزیدهٔ صفحهٔ اصلی",
};

export async function logAudit(e: {
  actor: string;
  actorName: string;
  action: string;
  target?: string;
  before?: unknown;
  after?: unknown;
}): Promise<boolean> {
  const { error } = await supabase.from("audit_log").insert({
    actor: e.actor,
    actor_name: e.actorName,
    action: e.action,
    target: e.target ?? null,
    before_data: e.before === undefined ? null : e.before,
    after_data: e.after === undefined ? null : e.after,
  });
  if (error) console.warn("audit-insert:", error.message);
  return !error;
}

export async function fetchAuditLog(limit = 300): Promise<AuditEntry[]> {
  const { data, error } = await supabase
    .from("audit_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.warn("audit-log:", error.message);
    return [];
  }
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: Number(r.id),
    actor: (r.actor as string | null) ?? null,
    actorName: (r.actor_name as string | null) ?? null,
    action: (r.action as string) ?? "",
    target: (r.target as string | null) ?? null,
    beforeData: r.before_data ?? null,
    afterData: r.after_data ?? null,
    createdAt: (r.created_at as string) ?? "",
  }));
}

/* ---------- ۲) کاتالوگ — overlay ویرایش‌های ادمین روی کاتالوگ استاتیک ---------- */

/* افزودن/ویرایش/آرشیو — جدول catalog_edits؛ اعمال روی کِش در storage.applyCatalogEdit */
export async function upsertCatalogEditRow(
  id: string,
  data: Record<string, unknown> | null,
  deleted: boolean,
  actorId: string
): Promise<boolean> {
  const { error } = await supabase
    .from("catalog_edits")
    .upsert({ id, data, deleted, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (error) console.warn("catalog-edit:", error.message);
  return !error;
}

/* حذف overlay — عنوان به دادهٔ اصلی کاتالوگ برمی‌گردد */
export async function deleteCatalogEditRow(id: string): Promise<boolean> {
  const { error } = await supabase.from("catalog_edits").delete().eq("id", id);
  if (error) console.warn("catalog-restore:", error.message);
  return !error;
}

/* ---------- ۳) تنظیمات سایت (site_settings — key/value) ---------- */

export async function fetchSiteSettings(): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.from("site_settings").select("key,value");
  if (error) {
    console.warn("site-settings:", error.message);
    return {};
  }
  const out: Record<string, unknown> = {};
  for (const r of (data ?? []) as SettingRow[]) out[r.key] = r.value;
  return out;
}

export async function upsertSiteSettingRow(key: string, value: unknown, actorId: string): Promise<boolean> {
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key, value, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) console.warn("site-setting:", error.message);
  return !error;
}

/* ---------- ۴) مدیریت نقد و بازخوردها (مخفی/بازگردانی — متن هرگز دست نمی‌خورد) ---------- */

export async function fetchAllFeedbackAdmin(): Promise<FeedbackRow[]> {
  const { data, error } = await supabase
    .from("feedback")
    .select("movie_uid,movie_id,voter,voter_name,vote,comment,approved,created_at")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    console.warn("feedback-admin:", error.message);
    return [];
  }
  return (data ?? []) as FeedbackRow[];
}

export async function setFeedbackModeration(
  movieUid: string,
  movieId: string,
  voter: string,
  approved: boolean
): Promise<boolean> {
  const { error } = await supabase
    .from("feedback")
    .update({ approved, updated_at: new Date().toISOString() })
    .eq("movie_uid", movieUid)
    .eq("movie_id", movieId)
    .eq("voter", voter);
  if (error) console.warn("feedback-moderate:", error.message);
  return !error;
}

/* ---------- ۵) مدیریت لیست‌ها — همهٔ لیست‌ها برای ادمین (RLS: lists_admin_read) ---------- */

type AdminListRow = {
  id: string;
  owner: string;
  owner_name: string | null;
  title: string;
  description: string | null;
  visibility: string;
  hidden: boolean | null;
  created_at: string;
  updated_at: string;
};

const toMovieList = (r: AdminListRow, items: MovieList["items"]): MovieList => ({
  id: r.id,
  owner: r.owner,
  ownerName: r.owner_name,
  title: r.title,
  description: r.description,
  visibility: (["public", "followers", "link", "private"].includes(r.visibility)
    ? r.visibility
    : "public") as MovieList["visibility"],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  items,
  /* v6.19 — وضعیت مخفی برای صفحهٔ مدیریت لیست‌ها */
  ...({ hidden: r.hidden === true } as object),
});

export type AdminList = MovieList & { hidden?: boolean; privateMasked?: boolean };

export async function fetchAllListsAdmin(): Promise<AdminList[]> {
  const { data, error } = await supabase
    .from("lists")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) {
    console.warn("lists-admin:", error.message);
    return [];
  }
  const rows = (data ?? []) as unknown as AdminListRow[];
  const ids = rows.map((r) => r.id);
  const itemsByList = new Map<string, MovieList["items"]>();
  if (ids.length) {
    const { data: items, error: itemsErr } = await supabase
      .from("list_items")
      .select("*")
      .in("list_id", ids)
      .order("position", { ascending: true });
    if (!itemsErr && items) {
      for (const r of (items ?? []) as Record<string, unknown>[]) {
        const lid = r.list_id as string;
        (itemsByList.get(lid) ?? itemsByList.set(lid, []).get(lid)!).push({
          id: String(r.id),
          listId: lid,
          movieId: String(r.movie_id),
          title: String(r.title ?? ""),
          year: (r.year as number | null) ?? null,
          poster: (r.poster as string | null) ?? null,
          position: Number(r.position ?? 0),
          addedAt: String(r.added_at ?? ""),
        });
      }
    }
  }
  return rows.map((r) => {
    const isPrivate = r.visibility === "private";
    /* لیست خصوصی از دید ادمین فقط متادیتا — محتوا ماسک می‌شود (§۴٫۵) */
    const l = toMovieList(r, isPrivate ? [] : (itemsByList.get(r.id) ?? []));
    return { ...l, hidden: r.hidden === true, privateMasked: isPrivate };
  });
}

export async function setListHiddenRow(id: string, hidden: boolean): Promise<boolean> {
  const { error } = await supabase
    .from("lists")
    .update({ hidden, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) console.warn("list-hide:", error.message);
  return !error;
}

/* ---------- ۶) وضعیت و پروفایل کاربر (فقط ادمین — trigger روی سرور) ---------- */

export async function updateProfileStatusRow(uid: string, status: "active" | "suspended"): Promise<boolean> {
  const { error } = await supabase.from("profiles").update({ status }).eq("id", uid);
  if (error) {
    console.warn("profile-status:", error.message);
    return false;
  }
  return true;
}

/* ویرایش پروفایل خودِ کاربر: bio/location/ژانرهای محبوب/فیلم‌های محبوب/ترجیحات اعلان
   (role و status توسط trigger محافظت می‌شوند و این‌جا هرگز فرستاده نمی‌شوند) */
export async function updateProfileMetaRow(
  uid: string,
  patch: {
    bio?: string | null;
    location?: string | null;
    fav_genres?: string[];
    fav_movies?: string[];
    notif_prefs?: Record<string, boolean>;
  }
): Promise<boolean> {
  const body: Record<string, unknown> = {};
  if (patch.bio !== undefined) body.bio = patch.bio?.trim() || null;
  if (patch.location !== undefined) body.location = patch.location?.trim() || null;
  if (patch.fav_genres !== undefined) body.fav_genres = patch.fav_genres;
  if (patch.fav_movies !== undefined) body.fav_movies = patch.fav_movies;
  if (patch.notif_prefs !== undefined) body.notif_prefs = patch.notif_prefs;
  if (!Object.keys(body).length) return true;
  const { error } = await supabase.from("profiles").update(body).eq("id", uid);
  if (error) {
    console.warn("profile-meta:", error.message);
    return false;
  }
  return true;
}

export type { CatalogEditRow };
