"use client";

import { supabase } from "./db";
import type { ListVisibility, ListItemRow, MovieList } from "./types";

/* ============================================================================
   لایهٔ لیست‌های کاربری (v6.0 — جدول‌های lists و list_items در Supabase)
   الگوی خطا مثل db.ts: خطا فقط warn می‌شود و خروجی امن برمی‌گردد تا رابط نشکند.
   ============================================================================ */

type ListRow = {
  id: string;
  owner: string;
  owner_name: string | null;
  title: string;
  description: string | null;
  visibility: string;
  created_at: string;
  updated_at: string;
};

type ItemRow = {
  id: string;
  list_id: string;
  movie_id: string;
  title: string;
  year: number | null;
  poster: string | null;
  position: number;
  added_at: string;
};

/* v6.16 — چهار حالت visibility؛ مقادیر ناشناخته به «public» برمی‌گردند */
const VISIBILITIES = ["public", "followers", "link", "private"];

const toList = (r: ListRow, items: ListItemRow[]): MovieList => ({
  id: r.id,
  owner: r.owner,
  ownerName: r.owner_name,
  title: r.title,
  description: r.description,
  visibility: VISIBILITIES.includes(r.visibility) ? (r.visibility as MovieList["visibility"]) : "public",
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  items,
});

const toItem = (r: ItemRow): ListItemRow => ({
  id: r.id,
  listId: r.list_id,
  movieId: r.movie_id,
  title: r.title,
  year: r.year,
  poster: r.poster,
  position: r.position,
  addedAt: r.added_at,
});

/* عنوان‌های چند لیست را یک‌جا می‌خواند و به‌ترتیب position روی هر لیست می‌نشیند */
async function attachItems(lists: MovieList[]) {
  const ids = lists.map((l) => l.id);
  if (!ids.length) return;
  const { data, error } = await supabase
    .from("list_items")
    .select("*")
    .in("list_id", ids)
    .order("position", { ascending: true });
  if (error) {
    console.warn("list_items:", error.message);
    return;
  }
  for (const r of (data ?? []) as unknown as ItemRow[]) {
    const l = lists.find((x) => x.id === r.list_id);
    if (l) l.items.push(toItem(r));
  }
}

/* v6.3 — هم‌سفرهای چند لیست را یک‌جا می‌خواند (نام از profiles) */
type CollabRow = { list_id: string; uid: string };

async function attachCollaborators(lists: MovieList[]) {
  const ids = lists.map((l) => l.id);
  if (!ids.length) return;
  const { data, error } = await supabase
    .from("list_collaborators")
    .select("list_id, uid")
    .in("list_id", ids);
  if (error) {
    console.warn("list_collaborators:", error.message);
    return; // مهاجرت v6.2 اجرا نشده — بدون هم‌سفر ادامه می‌دهیم
  }
  const rows = (data ?? []) as unknown as CollabRow[];
  if (!rows.length) return;
  const uids = [...new Set(rows.map((r) => r.uid))];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, username")
    .in("id", uids);
  const names = new Map((profiles ?? []).map((p) => [p.id as string, p.username as string]));
  for (const r of rows) {
    const l = lists.find((x) => x.id === r.list_id);
    if (l) (l.collaborators ??= []).push({ uid: r.uid, name: names.get(r.uid) ?? "عضو" });
  }
}

/* لیست‌های من — تازه به قدیمی بر اساس آخرین ویرایش */
export async function fetchListsForOwner(owner: string): Promise<MovieList[]> {
  const { data, error } = await supabase
    .from("lists")
    .select("*")
    .eq("owner", owner)
    .order("updated_at", { ascending: false });
  if (error) {
    console.warn("lists:", error.message);
    return [];
  }
  const lists = ((data ?? []) as unknown as ListRow[]).map((r) => toList(r, []));
  await attachItems(lists);
  await attachCollaborators(lists);
  return lists;
}

/* دایرکتوری لیست‌های عمومی — برای صفحهٔ کشف و پروفایل‌ها (§۴٫۵ سند) */
export async function fetchPublicLists(limit = 200): Promise<MovieList[]> {
  const { data, error } = await supabase
    .from("lists")
    .select("*")
    .eq("visibility", "public")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.warn("lists-public:", error.message);
    return [];
  }
  const lists = ((data ?? []) as unknown as ListRow[]).map((r) => toList(r, []));
  await attachItems(lists);
  await attachCollaborators(lists);
  return lists;
}

/* یک لیست با آی‌دی — RLS اجازهٔ دیدن لیست خصوصی دیگران را نمی‌دهد */
export async function fetchListById(id: string): Promise<MovieList | null> {
  const { data, error } = await supabase.from("lists").select("*").eq("id", id).maybeSingle();
  if (error || !data) {
    if (error) console.warn("list-by-id:", error.message);
    return null;
  }
  const list = toList(data as unknown as ListRow, []);
  await attachItems([list]);
  await attachCollaborators([list]);
  return list;
}

/* v6.3 — لیست‌های مشترک با من (هم‌سفرم، صاحبش کسی دیگر است) */
export async function fetchCollaboratorLists(uid: string): Promise<MovieList[]> {
  const { data, error } = await supabase
    .from("list_collaborators")
    .select("list_id, lists(*)")
    .eq("uid", uid);
  if (error) {
    console.warn("collab-lists:", error.message);
    return [];
  }
  const rows = (data ?? []) as unknown as { list_id: string; lists: ListRow | ListRow[] | null }[];
  const lists = rows
    .map((r) => (Array.isArray(r.lists) ? r.lists[0] : r.lists))
    .filter((l): l is ListRow => !!l)
    .map((l) => toList(l, []));
  await attachItems(lists);
  return lists;
}

/* v6.3 — دعوت/حذف هم‌سفر (RLS فقط صاحب لیست را اجازه می‌دهد) */
export async function addCollaborator(listId: string, uid: string): Promise<boolean> {
  const { error } = await supabase.from("list_collaborators").insert({ list_id: listId, uid });
  if (error) console.warn("collab-add:", error.message);
  return !error;
}

export async function removeCollaborator(listId: string, uid: string): Promise<boolean> {
  const { error } = await supabase
    .from("list_collaborators")
    .delete()
    .eq("list_id", listId)
    .eq("uid", uid);
  if (error) console.warn("collab-remove:", error.message);
  return !error;
}

export async function createList(e: {
  owner: string;
  ownerName: string;
  title: string;
  description: string;
  visibility: ListVisibility;
}): Promise<MovieList | null> {
  const { data, error } = await supabase
    .from("lists")
    .insert({
      owner: e.owner,
      owner_name: e.ownerName,
      title: e.title.trim(),
      description: e.description.trim() || null,
      visibility: e.visibility,
    })
    .select("*")
    .single();
  if (error) {
    console.warn("list-create:", error.message);
    return null;
  }
  return toList(data as unknown as ListRow, []);
}

export async function updateList(
  id: string,
  patch: { title?: string; description?: string | null; visibility?: ListVisibility }
): Promise<boolean> {
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) body.title = patch.title.trim();
  if (patch.description !== undefined) body.description = patch.description?.trim() || null;
  if (patch.visibility !== undefined) body.visibility = patch.visibility;
  const { error } = await supabase.from("lists").update(body).eq("id", id);
  if (error) console.warn("list-update:", error.message);
  return !error;
}

export async function deleteList(id: string): Promise<boolean> {
  const { error } = await supabase.from("lists").delete().eq("id", id);
  if (error) console.warn("list-delete:", error.message);
  return !error;
}

/* افزودن عنوان به انتهای لیست — اطلاعات نمایشی کپی می‌شود */
export async function addListItem(
  listId: string,
  movie: { movieId: string; title: string; year: number | null; poster: string | null; position: number }
): Promise<boolean> {
  const { error } = await supabase.from("list_items").insert({
    list_id: listId,
    movie_id: movie.movieId,
    title: movie.title,
    year: movie.year,
    poster: movie.poster,
    position: movie.position,
  });
  if (error) console.warn("list-add:", error.message);
  return !error;
}

export async function removeListItem(listId: string, itemId: string): Promise<boolean> {
  const { error } = await supabase
    .from("list_items")
    .delete()
    .eq("id", itemId)
    .eq("list_id", listId);
  if (error) console.warn("list-remove:", error.message);
  return !error;
}

/* ذخیرهٔ ترتیب دستی — پس از جابه‌جایی در رابط، همهٔ positionهای لیست بازنویسی می‌شوند */
export async function saveItemPositions(
  listId: string,
  items: { id: string; position: number }[]
): Promise<boolean> {
  for (const it of items) {
    const { error } = await supabase
      .from("list_items")
      .update({ position: it.position })
      .eq("id", it.id)
      .eq("list_id", listId);
    if (error) {
      console.warn("list-order:", error.message);
      return false;
    }
  }
  const { error } = await supabase
    .from("lists")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", listId);
  if (error) console.warn("list-order-touch:", error.message);
  return true;
}
