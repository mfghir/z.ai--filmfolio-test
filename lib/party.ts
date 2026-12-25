"use client";

import { supabase } from "./db";
import { insertNotificationRow } from "./notifications";

/* ============================================================================
   اتاق تماشای گروهی (v6.4 — جدول‌های watch_rooms و watch_messages؛ §فاز ۵)
   یک نفر «اتاق» می‌سازد، کد ۶ حرفی می‌گیرد؛ بقیه با کد می‌پیوندند، فیلم جاری
   روی همه همگام است و چت اتاق با Supabase Realtime زنده می‌آید.
   الگوی خطا مثل lists.ts: خطا warn می‌شود و خروجی امن برمی‌گردد.
   ============================================================================ */

export type PartyRoom = {
  id: string;
  code: string;
  host: string;
  hostName: string;
  movieId: string;
  movieTitle: string;
  moviePoster: string | null;
  movieYear: number | null;
  open: boolean;
  createdAt: string;
  /* v6.5 — تایمر همگام تماشا (v6.6: + scheduled) */
  watchState: WatchState;
  watchStartedAt: string | null;
  watchElapsedSec: number;
};

export type PartyMessage = {
  id: number;
  uid: string;
  name: string;
  text: string;
  createdAt: string;
};

export type PartyMember = { uid: string; name: string };

type RoomRow = {
  id: string;
  code: string;
  host: string;
  host_name: string | null;
  movie_id: string | null;
  movie_title: string | null;
  movie_poster: string | null;
  movie_year: number | null;
  open: boolean;
  created_at: string;
  /* v6.5 — اختیاری: بدون مهاجرت v6.4 هم ردیف امن نگاشت می‌شود */
  watch_state?: string | null;
  watch_started_at?: string | null;
  watch_elapsed_sec?: number | null;
};

type MessageRow = {
  id: number;
  room_id: string;
  uid: string;
  name: string | null;
  text: string;
  created_at: string;
};

const toRoom = (r: RoomRow): PartyRoom => ({
  id: r.id,
  code: r.code,
  host: r.host,
  hostName: r.host_name ?? "",
  movieId: r.movie_id ?? "",
  movieTitle: r.movie_title ?? "",
  moviePoster: r.movie_poster,
  movieYear: r.movie_year,
  open: r.open,
  createdAt: r.created_at,
  watchState:
    r.watch_state === "running" || r.watch_state === "paused" || r.watch_state === "scheduled"
      ? r.watch_state
      : "idle",
  watchStartedAt: r.watch_started_at ?? null,
  watchElapsedSec: r.watch_elapsed_sec ?? 0,
});

const toMessage = (r: MessageRow): PartyMessage => ({
  id: Number(r.id),
  uid: r.uid,
  name: r.name ?? "",
  text: r.text,
  createdAt: r.created_at,
});

/* کد دعوت — بدون حروف شبیه هم (I, O, 0, 1) تا اشتباه نشود */
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () =>
  Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

export type PartyMovie = {
  id: string;
  title: string;
  poster: string | null;
  year: number | null;
};

/* v6.8 — ترجمهٔ خطای Supabase به راهنمای فارسیِ دقیق و قابل‌اجرا */
export function describePartyError(code: string, msg: string): string {
  const m = msg || "";
  if (code === "42P01" || code === "PGRST205" || /does not exist/i.test(m))
    return "جدول‌های «تماشای گروهی» هنوز در Supabase ساخته نشده‌اند — دو فایل supabase-migration-party.sql و supabase-migration-party-members.sql را در SQL Editor اجرا کن (هر دو idempotent‌اند؛ اجرای دوباره بی‌خطر است).";
  if (code === "42501" || /row-level security/i.test(m))
    return "سیاست‌های RLS اجازهٔ این کار را نمی‌دهند — مهاجرت ناقص اجرا شده؛ هر دو فایل supabase-migration-party.sql و supabase-migration-party-members.sql را دوباره اجرا کن.";
  if (/failed to fetch|fetch failed|network/i.test(m))
    return "ارتباط با Supabase برقرار نشد — اینترنت را چک کن؛ اگر مدتی وارد نشده بودی، پروژهٔ Supabase ممکن است pause شده باشد (از پنل، Resume کن).";
  if (/JWT|expired|invalid claim/i.test(m))
    return "نشست ورود منقضی شده — خارج شو و دوباره وارد شو.";
  return `خطای Supabase: ${code ? code + " · " : ""}${m || "نامشخص"}`;
}

/* v6.8 — چک سلامت جدول‌های اتاق؛ رشتهٔ خالی یعنی همه‌چیز آماده است */
export async function partyHealthCheck(): Promise<string> {
  const { error } = await supabase.from("watch_rooms").select("id").limit(1);
  return error ? describePartyError(error.code ?? "", error.message) : "";
}

export type CreateRoomResult = { room: PartyRoom | null; hint: string };

/* ساخت اتاق جدید — تلاش تا ۳ بار برای تداخل کد یکتا */
export async function createPartyRoom(
  host: { uid: string; name: string },
  movie: PartyMovie
): Promise<CreateRoomResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newCode();
    const { data, error } = await supabase
      .from("watch_rooms")
      .insert({
        code,
        host: host.uid,
        host_name: host.name,
        movie_id: movie.id,
        movie_title: movie.title,
        movie_poster: movie.poster,
        movie_year: movie.year,
      })
      .select("*")
      .single();
    if (!error && data) return { room: toRoom(data as unknown as RoomRow), hint: "" };
    if (error && !/duplicate|unique/i.test(error.message)) {
      console.warn("party-create:", error.message);
      return { room: null, hint: describePartyError(error.code ?? "", error.message) };
    }
  }
  console.warn("party-create: code collision ×3");
  return { room: null, hint: "ساختن کد یکتا بعد از ۳ تلاش ممکن نشد — یک‌بار دیگر امتحان کن." };
}

export async function fetchRoomByCode(code: string): Promise<PartyRoom | null> {
  const { data, error } = await supabase
    .from("watch_rooms")
    .select("*")
    .eq("code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) {
    console.warn("party-code:", error.message);
    return null;
  }
  return data ? toRoom(data as unknown as RoomRow) : null;
}

export async function fetchRoomMessages(roomId: string): Promise<PartyMessage[]> {
  const { data, error } = await supabase
    .from("watch_messages")
    .select("*")
    .eq("room_id", roomId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    console.warn("party-messages:", error.message);
    return [];
  }
  return ((data ?? []) as unknown as MessageRow[]).map(toMessage).reverse(); // قدیمی → جدید
}

export async function sendPartyMessage(
  roomId: string,
  from: { uid: string; name: string },
  text: string
): Promise<boolean> {
  const { error } = await supabase.from("watch_messages").insert({
    room_id: roomId,
    uid: from.uid,
    name: from.name,
    text: text.slice(0, 300),
  });
  if (error) console.warn("party-send:", error.message);
  return !error;
}

/* تعویض فیلم جاری اتاق — فقط صاحب اتاق (RLS هم اجازه می‌دهد) */
export async function updateRoomMovie(roomId: string, movie: PartyMovie): Promise<boolean> {
  const { error } = await supabase
    .from("watch_rooms")
    .update({
      movie_id: movie.id,
      movie_title: movie.title,
      movie_poster: movie.poster,
      movie_year: movie.year,
    })
    .eq("id", roomId);
  if (error) console.warn("party-movie:", error.message);
  return !error;
}

/* بستن اتاق — بعد از آن چت بسته می‌شود ولی تاریخچه می‌ماند */
export async function closePartyRoom(roomId: string): Promise<boolean> {
  const { error } = await supabase.from("watch_rooms").update({ open: false }).eq("id", roomId);
  if (error) console.warn("party-close:", error.message);
  return !error;
}

/* ============================================================================
   v6.5 — تایمر همگام تماشا، ری‌اکشن پیام‌ها و دعوت فالوها (§فاز ۶)
   ============================================================================ */

export type WatchState = "idle" | "running" | "paused" | "scheduled";
export type ReactionTuple = { messageId: number; emoji: string; uid: string };

/* تغییر وضعیت تایمر — فقط میزبان (RLS)؛ UPDATE اتاق زنده به همهٔ اعضا می‌رسد */
export async function updateWatchState(
  roomId: string,
  state: WatchState,
  opts: { startedAt?: string | null; elapsedSec?: number } = {}
): Promise<boolean> {
  const patch: Record<string, unknown> = { watch_state: state };
  if (opts.startedAt !== undefined) patch.watch_started_at = opts.startedAt;
  if (opts.elapsedSec !== undefined) patch.watch_elapsed_sec = Math.max(0, Math.round(opts.elapsedSec));
  const { error } = await supabase.from("watch_rooms").update(patch).eq("id", roomId);
  if (error) console.warn("party-watch:", error.message);
  return !error;
}

/* ری‌اکشن‌های موجود اتاق — یک‌بار هنگام ورود خوانده می‌شود */
export async function fetchRoomReactions(roomId: string): Promise<ReactionTuple[]> {
  const { data, error } = await supabase
    .from("watch_reactions")
    .select("message_id, uid, emoji")
    .eq("room_id", roomId)
    .limit(500);
  if (error) {
    console.warn("party-reactions:", error.message);
    return [];
  }
  return (data ?? []).map((r) => {
    const row = r as Record<string, unknown>;
    return { messageId: Number(row.message_id), emoji: row.emoji as string, uid: row.uid as string };
  });
}

/* زدن/برداشتن ری‌اکشن — روی unique(message_id, uid, emoji) */
export async function toggleReaction(
  roomId: string,
  messageId: number,
  emoji: string,
  uid: string
): Promise<boolean> {
  const { data } = await supabase
    .from("watch_reactions")
    .select("id")
    .eq("message_id", messageId)
    .eq("uid", uid)
    .eq("emoji", emoji)
    .maybeSingle();
  if (data) {
    const { error } = await supabase
      .from("watch_reactions")
      .delete()
      .eq("id", (data as Record<string, unknown>).id as number);
    if (error) console.warn("party-react-del:", error.message);
    return !error;
  }
  const { error } = await supabase.from("watch_reactions").insert({
    message_id: messageId,
    room_id: roomId,
    uid,
    emoji,
  });
  if (error) console.warn("party-react-add:", error.message);
  return !error;
}

/* دعوت یک فالو به اتاق — برای او اعلان party-invite می‌رود (توست + نوتیف + صفحهٔ اعلان‌ها) */
export async function inviteToRoom(
  follow: { id: string },
  room: PartyRoom,
  by: { name: string }
): Promise<boolean> {
  return insertNotificationRow({
    userId: follow.id,
    type: "party-invite",
    payload: { room_code: room.code, movie_title: room.movieTitle, by_name: by.name },
  });
}

/* ============================================================================
   v6.6 — زمان‌بندی شروع، بنر «هم‌تماشایی در جریان» و آرشیو اتاق‌ها (§فاز ۷)
   هیچ مهاجرت جدیدی لازم نیست — همه‌چیز روی جدول‌های v6.3/v6.4 کار می‌کند.
   ============================================================================ */

/* اتاق بازِ این کاربر (به‌عنوان میزبان) — برای بنر روی پروفایل عمومی؛ RLS خواندن باز است */
export async function fetchUserOpenRoom(uid: string): Promise<PartyRoom | null> {
  const { data, error } = await supabase
    .from("watch_rooms")
    .select("*")
    .eq("host", uid)
    .eq("open", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn("party-open-room:", error.message);
    return null;
  }
  return data ? toRoom(data as unknown as RoomRow) : null;
}

/* آرشیو اتاق‌های میزبانی‌شدهٔ من — ۲۰ تای آخر */
export async function fetchMyRooms(uid: string): Promise<PartyRoom[]> {
  const { data, error } = await supabase
    .from("watch_rooms")
    .select("*")
    .eq("host", uid)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.warn("party-myrooms:", error.message);
    return [];
  }
  return (data ?? []).map((r) => toRoom(r as unknown as RoomRow));
}

/* بازکردن دوبارهٔ اتاق بسته‌شده — با همان کد قبلی */
export async function reopenRoom(roomId: string): Promise<boolean> {
  const { error } = await supabase.from("watch_rooms").update({ open: true }).eq("id", roomId);
  if (error) console.warn("party-reopen:", error.message);
  return !error;
}

/* ============================================================================
   v6.20 — مدیریت اتاق‌ها و عضویت ماندگار
   تا حالا «عضو» فقط presence بود (با بستن تب می‌پرید) و حذف اتاق وجود نداشت.
   جدول watch_members (مهاجرت supabase-migration-party-members.sql) عضویت را
   ماندگار می‌کند: پیوستن/خروج/تعداد اعضا + وضعیت «پُر» بر اساس سقف عضو.
   ============================================================================ */

/* سقف عضو اتاق — وضعیت «پُر» از همین جا حساب می‌شود (بدون مهاجرتِ ستون جدید) */
export const PARTY_CAP = 12;

export type RoomStatus = "open" | "full" | "closed" | "done";

export const ROOM_STATUS_FA: Record<RoomStatus, string> = {
  open: "باز",
  full: "پُر",
  closed: "بسته",
  done: "پایان‌یافته",
};

/* وضعیت یکنواخت اتاق برای لیست و نمای اتاق:
   بسته = open=false · پُر = به سقف عضو رسیده · پایان‌یافته = تایمر تمام شده و اتاق هنوز باز */
export function roomStatus(room: Pick<PartyRoom, "open" | "watchState" | "watchElapsedSec">, memberCount: number | null): RoomStatus {
  if (!room.open) return "closed";
  if (memberCount != null && memberCount >= PARTY_CAP) return "full";
  if (room.watchState === "idle" && room.watchElapsedSec > 0) return "done";
  return "open";
}

/* حذف قطعی اتاق — فقط میزبان (RLS)؛ پیام/ری‌اکشن/اعضا با cascade پاک می‌شوند.
   «بستن» با closePartyRoom برعکسِ این قابل بازگشت است؛ این یکی تاریخچه را می‌ریزد
   و در UI فقط با ConfirmModal می‌آید. */
export async function deletePartyRoom(roomId: string): Promise<boolean> {
  const { error } = await supabase.from("watch_rooms").delete().eq("id", roomId);
  if (error) {
    console.warn("party-delete:", error.message);
    return false;
  }
  return true;
}

/* پیوستن ماندگار به اتاق — فقط در اتاقِ باز (چک سمت اپ؛ سقف هم همین‌جا) */
export async function joinRoomMembership(
  roomId: string,
  member: { uid: string; name: string },
  opts: { skipOpenCheck?: boolean } = {}
): Promise<{ ok: boolean; reason?: "closed" | "full" | "error"; count: number | null }> {
  if (!opts.skipOpenCheck) {
    const { data: room } = await supabase.from("watch_rooms").select("open").eq("id", roomId).maybeSingle();
    if (room && (room as { open: boolean }).open === false)
      return { ok: false, reason: "closed", count: null };
  }
  const count = await countRoomMembers(roomId);
  if (count != null && count >= PARTY_CAP) return { ok: false, reason: "full", count };
  const { error } = await supabase.from("watch_members").upsert(
    { room_id: roomId, uid: member.uid, name: member.name },
    { onConflict: "room_id,uid" }
  );
  if (error) {
    console.warn("party-join:", error.message);
    return { ok: false, reason: "error", count };
  }
  const next = await countRoomMembers(roomId);
  return { ok: true, count: next };
}

/* خروج از اتاق (ت history چت می‌ماند) — عضو خودش یا میزبان اجازه دارد (RLS) */
export async function leaveRoomMembership(roomId: string, uid: string): Promise<boolean> {
  const { error } = await supabase.from("watch_members").delete().eq("room_id", roomId).eq("uid", uid);
  if (error) {
    console.warn("party-leave:", error.message);
    return false;
  }
  return true;
}

export async function fetchRoomMembers(roomId: string): Promise<PartyMember[]> {
  const { data, error } = await supabase
    .from("watch_members")
    .select("uid,name,joined_at")
    .eq("room_id", roomId)
    .order("joined_at", { ascending: true })
    .limit(PARTY_CAP * 2);
  if (error) {
    console.warn("party-members:", error.message);
    return [];
  }
  return (data ?? []).map((r) => {
    const row = r as { uid: string; name: string | null };
    return { uid: row.uid, name: row.name ?? "عضو" };
  });
}

export async function countRoomMembers(roomId: string): Promise<number | null> {
  const { count, error } = await supabase
    .from("watch_members")
    .select("uid", { count: "exact", head: true })
    .eq("room_id", roomId);
  if (error) {
    console.warn("party-count:", error.message);
    return null; // جدول اعضا نبود → بدون «پُر» ادامه بده (graceful)
  }
  return count ?? 0;
}

/* تعداد اعضای چند اتاق با یک درخواست — برای نشانِ وضعیت در لیست */
export async function fetchMemberCounts(roomIds: string[]): Promise<Record<string, number>> {
  if (!roomIds.length) return {};
  const { data, error } = await supabase
    .from("watch_members")
    .select("room_id,uid")
    .in("room_id", roomIds)
    .limit(1000);
  if (error) {
    console.warn("party-counts:", error.message);
    return {};
  }
  const out: Record<string, number> = {};
  for (const r of data ?? []) {
    const row = r as { room_id: string };
    out[row.room_id] = (out[row.room_id] ?? 0) + 1;
  }
  return out;
}

/* Realtime لیست اتاق‌های من: ساخت/بستن/حذف اتاق بدون رفرش به لیست می‌رسد.
   کلید کانال یکتا است تا با سابسکرایپشن اتاق تداخل نکند؛ پاک‌سازی در unmount. */
export function subscribeMyRooms(uid: string, onAny: () => void): () => void {
  const channel = supabase
    .channel("my-rooms-" + uid)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "watch_rooms", filter: `host=eq.${uid}` },
      () => onAny()
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/* سابسکرایپشن زندهٔ اتاق: پیام جدید + تغییر اتاق + حضور اعضا (presence)
   نیازمند مهاجرت v6.3؛ اگر Realtime فعال نباشد فقط چیزی زنده نمی‌رسد. */
export function subscribeParty(
  roomId: string,
  identity: { uid: string; name: string },
  cb: {
    onMessage: (m: PartyMessage) => void;
    onRoom: (r: Partial<PartyRoom>) => void;
    onPresence: (members: PartyMember[]) => void;
    onReaction: (r: ReactionTuple & { kind: "add" | "remove" }) => void;
  }
): () => void {
  const channel = supabase
    .channel("party-" + roomId, { config: { presence: { key: identity.uid } } })
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "watch_messages", filter: `room_id=eq.${roomId}` },
      (payload) => {
        const r = payload.new as Record<string, unknown>;
        cb.onMessage(
          toMessage(r as unknown as MessageRow)
        );
      }
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "watch_rooms", filter: `id=eq.${roomId}` },
      (payload) => {
        const r = payload.new as Record<string, unknown>;
        cb.onRoom({
          movieId: r.movie_id as string,
          movieTitle: r.movie_title as string,
          moviePoster: r.movie_poster as string | null,
          movieYear: r.movie_year as number | null,
          open: r.open as boolean,
          watchState:
            r.watch_state === "running" || r.watch_state === "paused" || r.watch_state === "scheduled"
              ? (r.watch_state as WatchState)
              : "idle",
          watchStartedAt: (r.watch_started_at as string | null) ?? null,
          watchElapsedSec: Number(r.watch_elapsed_sec ?? 0),
        });
      }
    )
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "watch_reactions", filter: `room_id=eq.${roomId}` },
      (payload) => {
        const r = payload.new as Record<string, unknown>;
        cb.onReaction({ messageId: Number(r.message_id), emoji: r.emoji as string, uid: r.uid as string, kind: "add" });
      }
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "watch_reactions", filter: `room_id=eq.${roomId}` },
      (payload) => {
        /* با replica identity full ستون‌ها در old می‌آیند */
        const r = payload.old as Record<string, unknown>;
        cb.onReaction({ messageId: Number(r.message_id), emoji: r.emoji as string, uid: r.uid as string, kind: "remove" });
      }
    )
    .on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<PartyMember>();
      const raw = Object.values(state).map((arr) => arr[0]) as (PartyMember | undefined)[];
      const members = raw.filter((m): m is PartyMember => !!m && !!m.uid);
      /* اگر یک عضو در چند تب باز کرده، فقط یک بار نشان بده */
      const seen = new Set<string>();
      cb.onPresence(members.filter((m) => !seen.has(m.uid) && seen.add(m.uid)));
    })
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ uid: identity.uid, name: identity.name });
      }
    });
  return () => {
    void supabase.removeChannel(channel);
  };
}
