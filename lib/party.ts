"use client";

import { supabase } from "./db";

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

/* سابسکرایپشن زندهٔ اتاق: پیام جدید + تغییر اتاق + حضور اعضا (presence)
   نیازمند مهاجرت v6.3؛ اگر Realtime فعال نباشد فقط چیزی زنده نمی‌رسد. */
export function subscribeParty(
  roomId: string,
  identity: { uid: string; name: string },
  cb: {
    onMessage: (m: PartyMessage) => void;
    onRoom: (r: Partial<PartyRoom>) => void;
    onPresence: (members: PartyMember[]) => void;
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
        });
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
