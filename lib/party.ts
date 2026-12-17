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

/* ساخت اتاق جدید — تلاش تا ۳ بار برای تداخل کد یکتا */
export async function createPartyRoom(
  host: { uid: string; name: string },
  movie: PartyMovie
): Promise<PartyRoom | null> {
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
    if (!error && data) return toRoom(data as unknown as RoomRow);
    if (error && !/duplicate|unique/i.test(error.message)) {
      console.warn("party-create:", error.message);
      return null; // خطای غیر از تداخل کد — احتمالاً مهاجرت اجرا نشده
    }
  }
  console.warn("party-create: code collision ×3");
  return null;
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
