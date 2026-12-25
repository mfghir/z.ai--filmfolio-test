"use client";

import { Cards, ChatCircleText, ClipboardText, Couch, FilmSlate, Gear, HandWaving, LockSimple, Play, Plus, Popcorn, Trash, UsersThree, Ticket, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Avatar from "./Avatar";
import ConfirmModal from "./ConfirmModal";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import ClearableInput from "@/components/ui/ClearableInput"; // v6.16.2 — جست‌وجوی قابل پاک‌کردن
import { faNum } from "@/lib/constants";
import { renderWithMentions } from "@/lib/mentions";
import {
  closePartyRoom,
  createPartyRoom,
  countRoomMembers,
  deletePartyRoom,
  describePartyError,
  fetchMemberCounts,
  fetchMyRooms,
  fetchRoomByCode,
  fetchRoomMembers,
  fetchRoomMessages,
  fetchRoomReactions,
  inviteToRoom,
  joinRoomMembership,
  leaveRoomMembership,
  PARTY_CAP,
  partyHealthCheck,
  reopenRoom,
  ROOM_STATUS_FA,
  roomStatus,
  sendPartyMessage,
  subscribeMyRooms,
  subscribeParty,
  toggleReaction,
  updateRoomMovie,
  updateWatchState,
  type PartyMember,
  type PartyMessage,
  type PartyRoom,
  type RoomStatus,
} from "@/lib/party";
import { catalog } from "@/lib/publicData";
import { followingOf, loadUsers, logActivity, type AppUser } from "@/lib/storage";
import type { Item } from "@/lib/types";

/* ============================================================================
   تماشای گروهی (v6.4 — §فاز ۵)
   اتاق با کد ۶ حرفی: صاحب اتاق فیلم جاری را تعیین/تعویض می‌کند، بقیه با کد
   می‌پیوندند؛ حضور اعضا و چت اتاق با Supabase Realtime زنده است.
   مسیر: #/party — با کد: #/party?c=ABC123
   ============================================================================ */

const readCode = (): string => {
  const h = window.location.hash;
  const i = h.indexOf("c=");
  return i >= 0 ? decodeURIComponent(h.slice(i + 2)).trim().toUpperCase() : "";
};

const goCode = (code: string) => {
  window.location.hash = `#/party?c=${encodeURIComponent(code)}`;
};

const faTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
const faDay = (iso: string) =>
  new Date(iso).toLocaleDateString("fa-IR", { month: "short", day: "numeric" });

/* v6.5 — ایموجی‌های ری‌اکشن چت */
const EMOJIS = ["👍", "😂", "❤️", "😮"] as const;
const two = (n: number) => faNum(Math.floor(n / 10)) + faNum(n % 10);
const mmss = (s: number) => `${faNum(Math.floor(s / 60))}:${two(s % 60)}`;
const reactionsToMap = (list: { messageId: number; emoji: string; uid: string }[]) => {
  const map: Record<number, Record<string, string[]>> = {};
  for (const r of list) {
    const msgR = (map[r.messageId] ??= {});
    msgR[r.emoji] = [...(msgR[r.emoji] ?? []), r.uid];
  }
  return map;
};

export default function PartyPage({ me }: { me: AppUser }) {
  const [room, setRoom] = useState<PartyRoom | null | "notfound">(null); // null = لندینگ
  const [msgs, setMsgs] = useState<PartyMessage[]>([]);
  const [members, setMembers] = useState<PartyMember[]>([]);
  const [chatText, setChatText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  /* لندینگ: ساخت اتاق — پیکر فیلم */
  const [pickOpen, setPickOpen] = useState(false);
  const [pickQ, setPickQ] = useState("");
  /* لندینگ: پیوستن با کد */
  const [joinCode, setJoinCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  /* v6.5 — تایمر همگام (تیک نیم‌ثانیه‌ای)، ری‌اکشن‌ها و دعوت فالوها */
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [reacts, setReacts] = useState<Record<number, Record<string, string[]>>>({});
  const [invOpen, setInvOpen] = useState(false);
  const [invited, setInvited] = useState<Set<string>>(new Set());
  /* v6.6 — زمان‌بندی شروع و آرشیو اتاق‌ها */
  const [schedOpen, setSchedOpen] = useState(false);
  const [schedTime, setSchedTime] = useState("");
  const [myRooms, setMyRooms] = useState<PartyRoom[]>([]);
  /* v6.20 — مدیریت اتاق‌ها: تعداد اعضای هر اتاق + تأیید حذف + نمایش اعضا */
  const [roomCounts, setRoomCounts] = useState<Record<string, number>>({});
  const [confirmDelete, setConfirmDelete] = useState<PartyRoom | null>(null);
  const [participantsFor, setParticipantsFor] = useState<{ room: PartyRoom; list: PartyMember[] } | null>(null);
  /* v6.8 — چک سلامت جدول‌ها: اگر مهاجرت اجرا نشده باشد، راهنما روی لندینگ می‌آید */
  const [setupHint, setSetupHint] = useState("");
  const chatRef = useRef<HTMLDivElement | null>(null);

  const memberNames = useMemo(() => [me.name, ...members.map((m) => m.name)], [me.name, members]);
  /* v6.5 — فالوهای من برای دعوت به اتاق */
  const myFollows = useMemo(
    () =>
      followingOf(me.id)
        .map((id) => loadUsers().find((u) => u.id === id))
        .filter((u): u is NonNullable<typeof u> => !!u),
    [me.id]
  );

  /* ورود مستقیم با کد در URL — #/party?c=… — v6.20: با اعتبارسنجی وضعیت و ثبت عضویت */
  useEffect(() => {
    const code = readCode();
    if (!code) return;
    void (async () => {
      setBusy(true);
      const r = await fetchRoomByCode(code);
      if (!r) {
        setBusy(false);
        setRoom("notfound");
        return;
      }
      if (!r.open) {
        setBusy(false);
        setRoom("notfound");
        setErr("این اتاق بسته شده — میزبان می‌تواند از لیست «اتاق‌های قبلی من» بازش کند یا اتاق جدید بسازد.");
        return;
      }
      void joinRoomMembership(r.id, { uid: me.id, name: me.name }, { skipOpenCheck: true });
      setBusy(false);
      setRoom(r);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* v6.5 — تیک نیم‌ثانیه‌ای برای تایمر همگام */
  useEffect(() => {
    const t = window.setInterval(() => setNowTs(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);

  /* v6.6 — اتاق‌های میزبانی‌شدهٔ من برای لندینگ
     v6.20 — دو ریشهٔ «اتاق جدید در لیست نمی‌آید»: (۱) لیست فقط یک‌بار در mount
     خوانده می‌شد، (۲) هیچ Realtime‌ای روی لیست نبود. حالا بعد از هر کنش هم
     refetch می‌شود و هم سابسکرایپشن postgres_changes روی host=me زنده به‌روز می‌کند. */
  const loadMyRooms = useCallback(async () => {
    const list = await fetchMyRooms(me.id);
    setMyRooms(list);
    setRoomCounts(await fetchMemberCounts(list.map((r) => r.id)));
  }, [me.id]);
  useEffect(() => {
    if (!me.id) return;
    void loadMyRooms();
    const unsub = subscribeMyRooms(me.id, () => void loadMyRooms());
    return unsub;
  }, [me.id, loadMyRooms]);

  /* v6.8 — چک سلامت جدول‌های اتاق (یک‌بار در ورود به لندینگ) */
  useEffect(() => {
    void (async () => setSetupHint(await partyHealthCheck()))();
  }, []);

  /* سابسکرایپشن زندهٔ اتاق جاری */
  useEffect(() => {
    if (!room || room === "notfound") return;
    setMembers([{ uid: me.id, name: me.name }]);
    void (async () => {
      setMsgs(await fetchRoomMessages(room.id));
      setReacts(reactionsToMap(await fetchRoomReactions(room.id)));
    })();
    const unsub = subscribeParty(room.id, { uid: me.id, name: me.name }, {
      onMessage: (m) =>
        setMsgs((prev) => {
          /* پیام محلی موقت (id منفی) را با نسخهٔ واقعی جایگزین کن */
          const ti = prev.findIndex((x) => x.id < 0 && x.uid === m.uid && x.text === m.text);
          if (ti >= 0) {
            const copy = [...prev];
            copy[ti] = m;
            return copy;
          }
          if (prev.some((x) => x.id === m.id)) return prev;
          return [...prev, m];
        }),
      onRoom: (patch) => setRoom((r) => (r && r !== "notfound" ? { ...r, ...patch } : r)),
      onPresence: (list) => {
        const all = [{ uid: me.id, name: me.name }, ...list.filter((m) => m.uid !== me.id)];
        setMembers(all);
      },
      /* v6.5 — ری‌اکشن‌های زنده روی پیام‌ها */
      onReaction: ({ messageId, emoji, uid, kind }) =>
        setReacts((prev) => {
          const msgR = { ...(prev[messageId] ?? {}) };
          const list = new Set(msgR[emoji] ?? []);
          if (kind === "add") list.add(uid);
          else list.delete(uid);
          if (list.size) msgR[emoji] = [...list];
          else delete msgR[emoji];
          return { ...prev, [messageId]: msgR };
        }),
    });
    return unsub;
  }, [room === "notfound" ? "x" : room?.id, me.id, me.name]);

  /* اسکرول خودکار چت */
  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs.length]);

  const pickResults = useMemo(() => {
    const q = pickQ.trim().toLowerCase();
    return catalog()
      .filter((it) => !q || it.t.toLowerCase().includes(q))
      .slice(0, 18);
  }, [pickQ]);

  const createWith = async (it: Item) => {
    setBusy(true);
    const res = await createPartyRoom({ uid: me.id, name: me.name }, {
      id: it.id,
      title: it.t,
      poster: it.poster ?? null,
      year: it.year ?? null,
    });
    setBusy(false);
    if (!res.room) {
      setErr(`ساخت اتاق ممکن نشد — ${res.hint}`);
      return;
    }
    logActivity("party-create", me.id, me.name, `${it.t} · ${res.room.code}`);
    /* v6.20 — اتاق تازه بدون رفرش فوراً در لیست می‌نشیند */
    const nr = res.room;
    setPickOpen(false); // دیالوگ انتخاب فیلم نباید به نمای اتاق سرریز شود
    void joinRoomMembership(nr.id, { uid: me.id, name: me.name }, { skipOpenCheck: true }); // میزبان = اولین عضو ماندگار
    setMyRooms((list) => [nr, ...list.filter((x) => x.id !== nr.id)].slice(0, 20));
    setRoomCounts((c) => ({ ...c, [nr.id]: 1 }));
    setRoom(nr);
    goCode(nr.code);
  };

  /* v6.20 — پیوستن با اعتبارسنجی کامل: اتاق هست؟ باز است؟ جا دارد؟ + ثبت عضویت ماندگار */
  const join = async () => {
    if (joinCode.trim().length < 4) {
      setErr("کد دعوت ۶ حرفی است");
      return;
    }
    setBusy(true);
    const r = await fetchRoomByCode(joinCode);
    if (!r) {
      setBusy(false);
      setErr("اتاقی با این کد پیدا نشد — کد را چک کن یا دوباره از میزبان بگیر.");
      return;
    }
    if (!r.open) {
      setBusy(false);
      setErr("این اتاق بسته شده و امکان پیوستن نیست — میزبان می‌تواند بازش کند یا اتاق جدید بسازد.");
      return;
    }
    const joined = await joinRoomMembership(r.id, { uid: me.id, name: me.name });
    setBusy(false);
    if (!joined.ok) {
      if (joined.reason === "closed") setErr("این اتاق همین الان بسته شد — پیوستن ممکن نیست.");
      else if (joined.reason === "full")
        setErr(`اتاق پُر است — سقف هر اتاق ${faNum(PARTY_CAP)} عضو است.`);
      else setErr("پیوستن ثبت نشد — اگر جدول‌های اتاق را نساخته‌ای، راهنمای «راه‌اندازی» همین صفحه را اجرا کن؛ وگرنه چند لحظه بعد امتحان کن.");
      return;
    }
    setErr("");
    setRoom(r);
    goCode(r.code);
  };

  const send = async () => {
    if (!room || room === "notfound" || !room.open) return;
    const text = chatText.trim();
    if (!text) return;
    setChatText("");
    const ok = await sendPartyMessage(room.id, { uid: me.id, name: me.name }, text);
    if (ok) {
      /* نسخهٔ محلی تا Realtime برگردد (اگر Realtime فعال باشد جایگزین می‌شود) */
      setMsgs((prev) => [...prev, { id: -Date.now(), uid: me.id, name: me.name, text, createdAt: new Date().toISOString() }]);
    } else setErr("پیام ثبت نشد");
  };

  const switchMovie = async (it: Item) => {
    if (!room || room === "notfound") return;
    setBusy(true);
    const ok = await updateRoomMovie(room.id, {
      id: it.id,
      title: it.t,
      poster: it.poster ?? null,
      year: it.year ?? null,
    });
    setBusy(false);
    if (ok) {
      logActivity("party-movie", me.id, me.name, `${it.t} · ${room.code}`);
      setPickOpen(false);
      setRoom({ ...room, movieId: it.id, movieTitle: it.t, moviePoster: it.poster ?? null, movieYear: it.year ?? null });
    } else setErr("تعویض فیلم ممکن نشد — فقط صاحب اتاق اجازه دارد");
  };

  const doClose = async () => {
    if (!room || room === "notfound") return;
    setBusy(true);
    const ok = await closePartyRoom(room.id);
    setBusy(false);
    setConfirmClose(false);
    if (ok) {
      logActivity("party-close", me.id, me.name, room.code);
      setRoom({ ...room, open: false });
      void loadMyRooms(); // v6.20 — لیست اتاق‌ها بدون رفرش به‌روز شود
    } else setErr("بستن اتاق ممکن نشد");
  };

  const copyInvite = async () => {
    if (!room || room === "notfound") return;
    const link = `${window.location.origin}${window.location.pathname}#/party?c=${room.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  /* ---------- v6.5/6.6 — تایمر همگام: idle / scheduled / running / paused ---------- */
  const startMs = room && room !== "notfound" && room.watchStartedAt ? Date.parse(room.watchStartedAt) : 0;
  const untilStart =
    room && room !== "notfound" && room.watchState === "scheduled" && startMs
      ? Math.max(0, Math.ceil((startMs - nowTs) / 1000))
      : 0;
  const watchElapsed = (() => {
    if (!room || room === "notfound") return 0;
    const t = startMs ? Math.floor((nowTs - startMs) / 1000) : 0;
    if (room.watchState === "running") return room.watchElapsedSec + Math.max(0, t);
    /* زمان‌بندی‌شده: تا رسیدن ساعت شمارش معکوس، بعد از آن همان ۳-۲-۱ و شمارش */
    if (room.watchState === "scheduled") return Math.max(0, t);
    if (room.watchState === "paused") return room.watchElapsedSec;
    return 0;
  })();
  const countdown =
    room && room !== "notfound" && (room.watchState === "running" || (room.watchState === "scheduled" && !untilStart))
      ? watchElapsed < 3
        ? faNum(Math.ceil(3 - watchElapsed))
        : watchElapsed < 4
          ? "ببین! 🎬"
          : null
      : null;

  const watchCtrl = async (action: "start" | "pause" | "resume" | "stop") => {
    if (!room || room === "notfound") return;
    setBusy(true);
    const nowIso = new Date().toISOString();
    let ok = false;
    let nextState: "idle" | "running" | "paused" = "idle";
    let nextStarted: string | null = null;
    let nextElapsed = room.watchElapsedSec;
    if (action === "start") {
      ok = await updateWatchState(room.id, "running", { startedAt: nowIso, elapsedSec: 0 });
      nextState = "running";
      nextStarted = nowIso;
      nextElapsed = 0;
    } else if (action === "resume") {
      ok = await updateWatchState(room.id, "running", { startedAt: nowIso, elapsedSec: room.watchElapsedSec });
      nextState = "running";
      nextStarted = nowIso;
    } else if (action === "pause") {
      ok = await updateWatchState(room.id, "paused", { startedAt: null, elapsedSec: watchElapsed });
      nextState = "paused";
      nextStarted = null;
      nextElapsed = watchElapsed;
    } else {
      ok = await updateWatchState(room.id, "idle", { startedAt: null, elapsedSec: 0 });
      nextStarted = null;
      nextElapsed = 0;
    }
    setBusy(false);
    if (ok) {
      setRoom({ ...room, watchState: nextState, watchStartedAt: nextStarted, watchElapsedSec: nextElapsed });
      logActivity(action === "start" || action === "resume" ? "party-watch-start" : "party-watch-stop", me.id, me.name, room.code);
    } else setErr("تغییر تایمر ممکن نشد — فقط میزبان اجازه دارد");
  };

  /* ---------- v6.6 — زمان‌بندی شروع: رأس ساعت مشخص ---------- */
  const scheduleStart = async (target: Date) => {
    if (!room || room === "notfound") return;
    setBusy(true);
    const iso = target.toISOString();
    const ok = await updateWatchState(room.id, "scheduled", { startedAt: iso, elapsedSec: 0 });
    setBusy(false);
    if (ok) {
      setRoom({ ...room, watchState: "scheduled", watchStartedAt: iso, watchElapsedSec: 0 });
      logActivity("party-watch-schedule", me.id, me.name, room.code);
    } else setErr("زمان‌بندی ممکن نشد — فقط میزبان اجازه دارد");
  };

  const applySchedTime = () => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(schedTime.trim());
    if (!m) {
      setErr("ساعت را به شکل HH:MM بنویس");
      return;
    }
    const d = new Date();
    d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); // ساعت گذشته → فردا
    setErr("");
    setSchedOpen(false);
    void scheduleStart(d);
  };

  /* ---------- v6.6 — آرشیو: بازکردن دوبارهٔ اتاق قبلی ---------- */
  const reopen = async (r: PartyRoom) => {
    setBusy(true);
    const ok = await reopenRoom(r.id);
    setBusy(false);
    if (ok) {
      logActivity("party-reopen", me.id, me.name, r.code);
      setMyRooms((list) => list.map((x) => (x.id === r.id ? { ...x, open: true } : x)));
      goCode(r.code);
    } else setErr("بازکردن اتاق ممکن نشد");
  };

  /* ---------- v6.20 — مدیریت اتاق‌ها از لیست و نمای اتاق ---------- */

  /* بستن اتاق از لیست — قابل بازگشت (برخلاف حذف) */
  const closeFromList = async (r: PartyRoom) => {
    const ok = await closePartyRoom(r.id);
    if (ok) {
      setMyRooms((list) => list.map((x) => (x.id === r.id ? { ...x, open: false } : x)));
      logActivity("party-close", me.id, me.name, r.code);
    } else setErr("بستن اتاق ممکن نشد — فقط میزبان اجازه دارد");
  };

  /* حذف قطعی — فقط با تأیید؛ پیام‌ها و اعضا هم پاک می‌شوند و بازگشتی نیست */
  const doDelete = async (r: PartyRoom) => {
    setBusy(true);
    const ok = await deletePartyRoom(r.id);
    setBusy(false);
    setConfirmDelete(null);
    if (ok) {
      logActivity("party-delete", me.id, me.name, r.code);
      setMyRooms((list) => list.filter((x) => x.id !== r.id));
      if (room && room !== "notfound" && room.id === r.id) {
        setRoom(null);
        window.location.hash = "#/party";
      }
    } else setErr("حذف اتاق ممکن نشد — فقط میزبان اتاق اجازهٔ حذف دارد.");
  };

  /* نمایش اعضای ثبت‌شدهٔ اتاق (جدول watch_members) */
  const showParticipants = async (r: PartyRoom) => {
    setParticipantsFor({ room: r, list: [] });
    const list = await fetchRoomMembers(r.id);
    setParticipantsFor((p) => (p && p.room.id === r.id ? { room: r, list } : p));
  };

  /* نشان وضعیت یکنواخت اتاق — باز / پُر / بسته / پایان‌یافته */
  const statusBadge = (r: PartyRoom, count: number | null) => {
    const st: RoomStatus = roomStatus(r, count);
    const cls =
      st === "open"
        ? "bg-success/12 text-success"
        : st === "full"
          ? "bg-warn/12 text-warn"
          : st === "done"
            ? "bg-accent/12 text-accent"
            : "bg-card text-faint";
    return (
      <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${cls}`} title={st === "full" ? `سقف اتاق: ${faNum(PARTY_CAP)} عضو` : undefined}>
        {ROOM_STATUS_FA[st]}
      </span>
    );
  };

  /* v6.20 — مودال‌های مدیریت (حذف با تأیید + اعضا) — در لندینگ و نمای اتاق هر دو رندر می‌شوند */
  const managementModals = (
    <>
      {confirmDelete && (
        <ConfirmModal
          open
          title="حذف قطعی اتاق"
          message={`اتاق «${confirmDelete.movieTitle || confirmDelete.code}» و همهٔ چت و اعضایش برای همیشه پاک می‌شود و بازنمی‌گردد. اگر فقط می‌خواهی ورود جدید بسته شود، «بستن» را انتخاب کن. حذف شود؟`}
          confirmLabel="بله، حذف قطعی"
          danger
          onConfirm={() => void doDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
      {participantsFor && (
        <Dialog open onOpenChange={(o) => { if (!o) setParticipantsFor(null); }}>
          <DialogContent className="w-[min(92vw,420px)]">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>اعضای اتاق {participantsFor.room.code}</DialogTitle>
              <DialogCloseX onClose={() => setParticipantsFor(null)} />
            </div>
            <p className="mt-1 text-[11.5px] text-faint">
              اتاق «{participantsFor.room.movieTitle || "بدون فیلم"}» · سقف {faNum(PARTY_CAP)} عضو
            </p>
            {participantsFor.list.length ? (
              <div className="mt-3 flex flex-col gap-1.5">
                {participantsFor.list.map((m) => (
                  <div key={m.uid} className="flex items-center gap-2.5 rounded-xl border border-line bg-card px-3 py-2">
                    <Avatar uid={m.uid} name={m.name} size={26} />
                    <b className="min-w-0 flex-1 truncate text-[12.5px]" dir="auto">{m.name}</b>
                    {m.uid === participantsFor.room.host && <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-accent">میزبان</span>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[12px] leading-6 text-mute">
                هنوز عضوی به‌صورت ماندگار ثبت نشده — اعضایی که همین الان داخل اتاق‌اند (حضور لحظه‌ای) در خود اتاق دیده می‌شوند.
              </p>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );

  /* ---------- v6.5 — دعوت فالوها و ری‌اکشن پیام‌ها ---------- */
  const invite = (u: { id: string; name: string }) => {
    if (!room || room === "notfound") return;
    void inviteToRoom({ id: u.id }, room, { name: me.name });
    setInvited((s) => new Set(s).add(u.id));
    logActivity("party-invite", me.id, me.name, `${u.name} · ${room.code}`);
  };

  const react = async (m: PartyMessage, emoji: string) => {
    if (!room || room === "notfound") return;
    const has = (reacts[m.id]?.[emoji] ?? []).includes(me.id);
    /* خوش‌بینانه — تایید سرور بعداً با رویداد Realtime همگام می‌شود */
    setReacts((prev) => {
      const msgR = { ...(prev[m.id] ?? {}) };
      const list = new Set(msgR[emoji] ?? []);
      if (has) list.delete(me.id);
      else list.add(me.id);
      if (list.size) msgR[emoji] = [...list];
      else delete msgR[emoji];
      return { ...prev, [m.id]: msgR };
    });
    const ok = await toggleReaction(room.id, m.id, emoji, me.id);
    if (!ok) setErr("ثبت ری‌اکشن ممکن نشد");
  };

  const isHost = !!room && room !== "notfound" && room.host === me.id;

  /* ---------- لندینگ: ساخت یا پیوستن ---------- */
  if (!room || room === "notfound") {
    return (
      <div className="mx-auto max-w-5xl">
        <h1 className="text-[clamp(1.25rem,4.5vw,1.7rem)] font-extrabold leading-relaxed"><UsersThree size={15} aria-hidden className="ph" /> تماشای گروهی</h1>
        <p className="mt-1.5 max-w-[64ch] text-[13.5px] leading-7 text-mute">
          اتاق بساز، کد ۶ حرفی‌اش را برای دوستانت بفرست، هم‌زمان یک فیلم انتخاب کن و با هم درباره‌اش حرف بزنید —
          چت اتاق و فیلم جاری برای همه لحظه‌ای همگام می‌شود.
        </p>

        {room === "notfound" && (
          <p className="mt-4 rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-[13px] text-danger">
            اتاقی با این کد پیدا نشد — کد را چک کن یا اتاق جدید بساز.
          </p>
        )}

        {/* v6.8 — پنل راه‌اندازی: جدول‌های اتاق در Supabase نیست */}
        {setupHint && (
          <div className="mt-4 rounded-2xl border border-warn/25 bg-warn/5 p-4">
            <b className="text-[13.5px]"><Gear size={15} aria-hidden className="ph" /> یک‌بار راه‌اندازی لازم است</b>
            <p className="mt-1.5 text-[12.5px] leading-6 text-mute">{setupHint}</p>
            <p className="mt-1.5 text-[11.5px] leading-6 text-faint">
              مسیر: پنل Supabase → SQL Editor → New query → محتوای فایل{" "}
              <b dir="ltr">supabase-migration-party.sql</b> و <b dir="ltr">supabase-migration-party-members.sql</b> را paste کن → Run. بعد همین صفحه را رفرش کن.
            </p>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 min-[620px]:grid-cols-2">
          {/* ساخت اتاق */}
          <div className="rounded-2xl border border-line bg-panel p-4">
            <h2 className="text-[14.5px] font-extrabold"><Couch size={15} aria-hidden className="ph" /> میزبان می‌شوم</h2>
            <p className="mt-1.5 text-[12.5px] leading-6 text-mute">
              یک عنوان از کاتالوگ انتخاب کن؛ اتاق ساخته می‌شود و کد دعوت می‌گیری.
              فقط تو می‌توانی فیلم جاری را عوض کنی و اتاق را ببندی.
            </p>
            <Button className="mt-3 w-full" onClick={() => { setPickQ(""); setPickOpen(true); }} disabled={busy}>
              <Plus size={15} aria-hidden className="ph" /> ساخت اتاق با یک فیلم
            </Button>
          </div>

          {/* پیوستن */}
          <div className="rounded-2xl border border-line bg-panel p-4">
            <h2 className="text-[14.5px] font-extrabold"><Ticket size={15} aria-hidden className="ph" /> با کد می‌پیوندم</h2>
            <p className="mt-1.5 text-[12.5px] leading-6 text-mute">
              کد ۶ حرفی که میزبان فرستاده را بنویس — مثلاً <b dir="ltr">K7M2XP</b>.
            </p>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => { e.preventDefault(); void join(); }}
            >
              <Input
                dir="ltr"
                maxLength={8}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                aria-label="کد دعوت اتاق"
                className="text-center tracking-[0.3em] font-bold"
              />
              <Button type="submit" disabled={busy}>پیوستن</Button>
            </form>
          </div>
        </div>

        {err && <p className="mt-3 text-[13px] text-danger">{err}</p>}

        {/* v6.6 — اتاق‌های قبلی من · v6.20 — با وضعیت، تعداد اعضا و مدیریت کامل */}
        {myRooms.length > 0 && (
          <div className="mt-4 rounded-2xl border border-line bg-panel p-4">
            <div className="flex items-center justify-between gap-2">
              <b className="text-[13px]"><Cards size={15} aria-hidden className="ph" /> اتاق‌های قبلی من</b>
              <span className="text-[11px] text-faint">{faNum(myRooms.length)} اتاق اخیر</span>
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              {myRooms.map((r) => {
                const count = roomCounts[r.id] ?? null;
                const st = roomStatus(r, count);
                return (
                  <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
                    <b className="min-w-0 flex-1 truncate text-[12.5px]" dir="auto">{r.movieTitle || "بدون فیلم"}</b>
                    <span className="text-[11px] text-faint" dir="ltr">{r.code}</span>
                    <span className="text-[11px] text-faint">{faDay(r.createdAt)}</span>
                    {statusBadge(r, count)}
                    {st !== "closed" && count != null && (
                      <span className="text-[10.5px] text-faint" title="اعضای ثبت‌شده">{faNum(count)}/{faNum(PARTY_CAP)}</span>
                    )}
                    {st !== "closed" && (
                      <Button variant="secondary" onClick={() => goCode(r.code)}>ورود</Button>
                    )}
                    <Button variant="outline" onClick={() => void showParticipants(r)} title="نمایش اعضا">اعضا</Button>
                    {st === "closed" ? (
                      <Button variant="secondary" onClick={() => void reopen(r)}>بازکردن دوباره</Button>
                    ) : (
                      <Button variant="outline" onClick={() => void closeFromList(r)} title="بستن اتاق — قابل بازگشت"><LockSimple size={14} aria-hidden className="ph" /> بستن</Button>
                    )}
                    <Button variant="outline" onClick={() => setConfirmDelete(r)} title="حذف قطعی — با تأیید"><Trash size={14} aria-hidden className="ph" /> حذف</Button>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[10.5px] leading-5 text-faint">
              «بستن» فقط ورودِ جدید را می‌بندد و قابل بازگشایی است؛ «حذف» اتاق و چتش را برای همیشه پاک می‌کند و قبلش تأیید می‌گیرد.
            </p>
          </div>
        )}

        {/* پیکر فیلم برای ساخت اتاق */}
        {pickOpen && (
          <Dialog open onOpenChange={(o) => { if (!o) setPickOpen(false); }}>
            <DialogContent className="w-[min(94vw,560px)]">
              <div className="flex items-center justify-between gap-3">
                <DialogTitle>فیلم جاری اتاق را انتخاب کن</DialogTitle>
                <DialogCloseX onClose={() => setPickOpen(false)} />
              </div>
              <ClearableInput
                dir="auto"
                value={pickQ}
                onChange={(e) => setPickQ(e.target.value)}
                onClear={() => setPickQ("")}
                placeholder="جست‌وجو در کاتالوگ…"
                className="mt-3"
                autoFocus
              />
              <div className="thin-scroll mt-3 grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto min-[430px]:grid-cols-3">
                {pickResults.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => void createWith(it)}
                    disabled={busy}
                    className="flex items-center gap-2 rounded-xl border border-line bg-card p-2 text-right transition hover:border-accent disabled:opacity-50"
                  >
                    {it.poster ? (
                      <img src={it.poster} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-[52px] w-[35px] shrink-0 rounded-md object-cover" />
                    ) : (
                      <div className="grid h-[52px] w-[35px] shrink-0 place-items-center rounded-md border border-line bg-panel"><FilmSlate size={17} aria-hidden className="ph" /></div>
                    )}
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[12px]" dir="auto">{it.t}</b>
                      <span className="text-[10.5px] text-faint">{it.year ? faNum(it.year) : "—"}</span>
                    </span>
                  </button>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        )}
        {managementModals}
      </div>
    );
  }

  /* ---------- نمای اتاق ---------- */
  return (
    <div className="mx-auto max-w-5xl">
      {/* v6.20 — خروج از اتاق = خروج از عضویت (تاریخچه می‌ماند) + به‌روزرسانی لیست */}
      <button
        onClick={() => {
          void leaveRoomMembership(room.id, me.id).then(() => void loadMyRooms());
          if (!isHost) logActivity("party-leave", me.id, me.name, room.code);
          setRoom(null);
          setErr("");
          window.location.hash = "#/party";
        }}
        className="mb-3 rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
      >
        → خروج از اتاق
      </button>

      {/* سربرگ اتاق */}
      <div className="rounded-2xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[clamp(1.15rem,4vw,1.5rem)] font-extrabold leading-relaxed">
            <UsersThree size={15} aria-hidden className="ph" /> اتاق تماشا
            {!room.open && (
              <span className="ms-2.5 rounded-full bg-warn/12 px-2.5 py-1 align-middle text-[11.5px] font-bold text-warn">
                بسته شده
              </span>
            )}
          </h1>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setInvOpen(true)}
              className="rounded-xl border border-line bg-card px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
              title="دعوت فالوها با اعلان"
            >
              <Ticket size={15} aria-hidden className="ph" /> دعوت فالوها
            </button>
            <button
              onClick={() => void copyInvite()}
              className="rounded-xl border border-line bg-card px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
              title="کپی لینک دعوت"
            >
              <b dir="ltr">{room.code}</b> · <ClipboardText size={15} aria-hidden className="ph" /> {copied ? "کپی شد ✔" : "کپی لینک دعوت"}
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-[12.5px] leading-6 text-mute">
          میزبان: <b className="text-ink" dir="auto">{room.hostName || "عضو"}</b>
          {isHost && " (خودت)"} — لینک را برای دوستانت بفرست تا با همین کد بیایند.
        </p>

        {/* فیلم جاری */}
        <div className="mt-4 flex items-start gap-3.5 rounded-2xl border border-line bg-card p-3.5">
          {room.moviePoster ? (
            <img
              src={room.moviePoster}
              alt={room.movieTitle}
              referrerPolicy="no-referrer"
              className="aspect-2/3 h-[110px] w-[74px] shrink-0 rounded-xl border border-line object-cover"
            />
          ) : (
            <div className="grid aspect-2/3 h-[110px] w-[74px] shrink-0 place-items-center rounded-xl border border-line bg-panel text-2xl"><FilmSlate size={17} aria-hidden className="ph" /></div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-faint">در حال تماشای</div>
            <b className="mt-1 block text-[15px] leading-7" dir="auto">{room.movieTitle || "—"}</b>
            <span className="text-[11.5px] text-faint">{room.movieYear ? faNum(room.movieYear) : ""}</span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {isHost && room.open && (
                <Button variant="secondary" onClick={() => { setPickQ(""); setPickOpen(true); }} disabled={busy}>
                  🔄 تعویض فیلم
                </Button>
              )}
              {isHost && room.open && (
                <Button variant="outline" onClick={() => setConfirmClose(true)} disabled={busy}>
                  <LockSimple size={15} aria-hidden className="ph" /> بستن اتاق
                </Button>
              )}
              {isHost && (
                <Button variant="outline" onClick={() => setConfirmDelete(room)} disabled={busy} title="حذف قطعی — با تأیید">
                  <Trash size={15} aria-hidden className="ph" /> حذف اتاق
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* v6.5/6.6 — تایمر همگام تماشا */}
        <div className={`mt-3 rounded-2xl border px-4 py-3.5 ${
          room.watchState === "running" || (room.watchState === "scheduled" && !untilStart)
            ? "border-accent/50 bg-accent/5"
            : room.watchState === "scheduled"
              ? "border-warn/25 bg-warn/5"
              : "border-line bg-card"
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-faint">تایمر همگام تماشا</div>
              {room.watchState === "scheduled" && untilStart > 0 ? (
                <>
                  <b className="text-[22px] leading-8" dir="ltr">{mmss(untilStart)}</b>
                  <span className="ms-2 text-[11.5px] font-bold text-warn">
                    ⏰ تا شروعِ رأس {faTime(room.watchStartedAt ?? "")}
                  </span>
                </>
              ) : (
                <>
                  <b className="text-[22px] leading-8" dir="ltr">
                    {room.watchState === "idle" && watchElapsed === 0 ? "--:--" : mmss(watchElapsed)}
                  </b>
                  {room.watchState === "paused" && <span className="ms-2 text-[11.5px] font-bold text-warn">⏸ مکث</span>}
                  {room.watchState === "scheduled" && (
                    <span className="ms-2 text-[11.5px] font-bold text-warn">⏰ زمان‌بندی‌شده</span>
                  )}
                </>
              )}
            </div>
            {isHost && room.open && (
              <div className="flex flex-wrap gap-2">
                {room.watchState === "running" || (room.watchState === "scheduled" && !untilStart) ? (
                  <>
                    <Button variant="secondary" onClick={() => void watchCtrl("pause")} disabled={busy}>
                      ⏸ مکث
                    </Button>
                    <Button variant="outline" onClick={() => void watchCtrl("stop")} disabled={busy}>
                      ⏹ پایان
                    </Button>
                  </>
                ) : room.watchState === "scheduled" ? (
                  <>
                    <Button onClick={() => void watchCtrl("start")} disabled={busy}>⚡ شروع فوری</Button>
                    <Button variant="outline" onClick={() => void watchCtrl("stop")} disabled={busy}><X size={15} aria-hidden className="ph" /> لغو زمان‌بندی</Button>
                  </>
                ) : (
                  <>
                    <Button onClick={() => void watchCtrl(room.watchState === "paused" ? "resume" : "start")} disabled={busy}>
                      {room.watchState === "paused" ? <><Play size={14} aria-hidden className="ph" /> ادامه</> : <><Play size={14} aria-hidden className="ph" /> شروع (۳-۲-۱)</>}
                    </Button>
                    {room.watchState !== "paused" && (
                      <Button variant="secondary" onClick={() => { setSchedTime(""); setSchedOpen(true); }} disabled={busy}>
                        ⏰ زمان‌بندی
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          {countdown && (
            <div className="mt-2 rounded-xl bg-accent/10 py-3 text-center text-[clamp(1.6rem,6vw,2.4rem)] font-extrabold text-accent">
              {countdown}
            </div>
          )}
          {!isHost && room.watchState === "scheduled" && untilStart > 0 && (
            <p className="mt-1.5 text-[11.5px] text-faint">
              شروع رأس ساعت {faTime(room.watchStartedAt ?? "")} — سرِ ساعت برگرد <Popcorn size={15} aria-hidden className="ph" />
            </p>
          )}
          {!isHost && room.watchState === "running" && !countdown && (
            <p className="mt-1.5 text-[11.5px] text-faint">همه با هم می‌بینند — پخش را با میزبان هماهنگ کن <Popcorn size={15} aria-hidden className="ph" /></p>
          )}
        </div>

        {/* حضور اعضا */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] text-faint">
            آن‌لاین‌ها ({faNum(members.length)}):
          </span>
          {members.map((m) => (
            <span key={m.uid} className="flex items-center gap-1.5 rounded-full bg-card px-2 py-1 text-[11.5px] text-mute">
              <Avatar uid={m.uid} name={m.name} size={16} />
              {m.name}
              {m.uid === room.host && <span className="text-[10px] text-accent">· میزبان</span>}
            </span>
          ))}
        </div>
      </div>

      {/* چت اتاق */}
      <div className="mt-4 rounded-2xl border border-line bg-panel">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <b className="text-[13.5px]"><ChatCircleText size={15} aria-hidden className="ph" /> چت اتاق</b>
          <span className="text-[11px] text-faint">{room.open ? "پیام‌ها زنده ارسال می‌شوند" : "اتاق بسته است — فقط تاریخچه"}</span>
        </div>
        <div ref={chatRef} className="thin-scroll flex max-h-[46vh] min-h-[180px] flex-col gap-2 overflow-y-auto px-4 py-3">
          {msgs.length === 0 ? (
            <p className="my-auto text-center text-[12.5px] leading-6 text-mute">
              هنوز پیامی نیست — سلام کن! <HandWaving size={15} aria-hidden className="ph" />
            </p>
          ) : (
            msgs.map((m) => (
              <div key={m.id} className={`flex items-start gap-2 ${m.uid === me.id ? "flex-row-reverse" : ""}`}>
                <Avatar uid={m.uid} name={m.name} size={26} />
                <div className={`max-w-[80%] rounded-2xl border px-3 py-2 ${m.uid === me.id ? "border-accent/40 bg-accent/10" : "border-line bg-card"}`}>
                  <div className="flex items-center gap-2 text-[10.5px] text-faint">
                    <b className="text-mute" dir="auto">{m.name || "عضو"}</b>
                    {faTime(m.createdAt)}
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-6 text-ink" dir="auto">
                    {renderWithMentions(m.text, memberNames)}
                  </p>
                  {/* v6.5 — ری‌اکشن سریع */}
                  {m.id > 0 && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {EMOJIS.map((e) => {
                        const list = reacts[m.id]?.[e] ?? [];
                        const mine = list.includes(me.id);
                        return (
                          <button
                            key={e}
                            onClick={() => void react(m, e)}
                            title={mine ? "برداشتن ری‌اکشن" : "ری‌اکشن"}
                            className={`rounded-full px-1.5 py-0.5 text-[11px] transition ${
                              mine
                                ? "bg-accent/20 font-bold text-ink"
                                : list.length
                                  ? "text-mute hover:bg-card"
                                  : "text-faint opacity-70 hover:opacity-100"
                            }`}
                          >
                            {e}
                            {list.length > 0 && <b className="ms-0.5">{faNum(list.length)}</b>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        {room.open ? (
          <form
            className="flex gap-2 border-t border-line px-3.5 py-3"
            onSubmit={(e) => { e.preventDefault(); void send(); }}
          >
            <Input
              dir="auto"
              maxLength={300}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="پیامت را بنویس…"
              aria-label="پیام چت اتاق"
            />
            <Button type="submit" disabled={busy || !chatText.trim()}>ارسال</Button>
          </form>
        ) : (
          <p className="border-t border-line px-4 py-3 text-center text-[12px] text-faint">
            این اتاق بسته شده — میزبان می‌تواند اتاق جدید بسازد.
          </p>
        )}
      </div>

      {err && <p className="mt-3 text-[13px] text-danger">{err}</p>}

      {/* پیکر تعویض فیلم (میزبان) */}
      {pickOpen && (
        <Dialog open onOpenChange={(o) => { if (!o) setPickOpen(false); }}>
          <DialogContent className="w-[min(94vw,560px)]">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>فیلم جاری را عوض کن</DialogTitle>
              <DialogCloseX onClose={() => setPickOpen(false)} />
            </div>
            <ClearableInput
              dir="auto"
              value={pickQ}
              onChange={(e) => setPickQ(e.target.value)}
              onClear={() => setPickQ("")}
              placeholder="جست‌وجو در کاتالوگ…"
              className="mt-3"
              autoFocus
            />
            <div className="thin-scroll mt-3 grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto min-[430px]:grid-cols-3">
              {pickResults.map((it) => (
                <button
                  key={it.id}
                  onClick={() => void switchMovie(it)}
                  disabled={busy || it.id === room.movieId}
                  className="flex items-center gap-2 rounded-xl border border-line bg-card p-2 text-right transition hover:border-accent disabled:opacity-50"
                >
                  {it.poster ? (
                    <img src={it.poster} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-[52px] w-[35px] shrink-0 rounded-md object-cover" />
                  ) : (
                    <div className="grid h-[52px] w-[35px] shrink-0 place-items-center rounded-md border border-line bg-panel"><FilmSlate size={17} aria-hidden className="ph" /></div>
                  )}
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[12px]" dir="auto">{it.t}</b>
                    <span className="text-[10.5px] text-faint">{it.year ? faNum(it.year) : "—"}</span>
                  </span>
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* v6.5 — دعوت فالوها به اتاق */}
      {invOpen && (
        <Dialog open onOpenChange={(o) => { if (!o) setInvOpen(false); }}>
          <DialogContent className="w-[min(94vw,440px)]">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>دعوت فالوها به اتاق</DialogTitle>
              <DialogCloseX onClose={() => setInvOpen(false)} />
            </div>
            {myFollows.length === 0 ? (
              <p className="py-6 text-center text-[13px] leading-7 text-mute">
                هنوز کسی را فالو نکردی — از پروفایل اعضا فالو کن تا بتوانی دعوت‌شان کنی.
              </p>
            ) : (
              <div className="thin-scroll mt-3 flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto">
                {myFollows.map((u) => (
                  <div key={u.id} className="flex items-center gap-2.5 rounded-xl border border-line bg-card px-3 py-2">
                    <Avatar uid={u.id} name={u.name} size={30} />
                    <b className="min-w-0 flex-1 truncate text-[13px]" dir="auto">{u.name}</b>
                    {invited.has(u.id) ? (
                      <span className="text-[11.5px] font-bold text-success">دعوت شد ✔</span>
                    ) : (
                      <Button variant="secondary" onClick={() => invite(u)}>دعوت</Button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-[11.5px] leading-6 text-faint">
              دعوت‌ها به‌صورت اعلان می‌روند؛ پیوستن با کد <b dir="ltr">{room.code}</b> است.
            </p>
          </DialogContent>
        </Dialog>
      )}

      {/* v6.6 — دیالوگ زمان‌بندی شروع */}
      {schedOpen && (
        <Dialog open onOpenChange={(o) => { if (!o) setSchedOpen(false); }}>
          <DialogContent className="w-[min(94vw,420px)]">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>شروع رأس ساعت مشخص</DialogTitle>
              <DialogCloseX onClose={() => setSchedOpen(false)} />
            </div>
            <p className="mt-2 text-[12.5px] leading-6 text-mute">
              چند دقیقه دیگر شروع شود؟ همهٔ اعضا شمارش معکوس را می‌بینند و سرِ ساعت «۳-۲-۱» می‌آید.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[5, 15, 30, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => { setSchedOpen(false); void scheduleStart(new Date(Date.now() + m * 60000)); }}
                  className="rounded-xl border border-line bg-card px-3.5 py-2 text-[12.5px] font-bold text-mute transition hover:border-accent hover:text-ink"
                >
                  <Plus size={15} aria-hidden className="ph" />{faNum(m)} دقیقه
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Input
                dir="ltr"
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
                placeholder="ساعت دلخواه — مثلاً 21:30"
                aria-label="ساعت دلخواه شروع"
                className="text-center"
              />
              <Button onClick={applySchedTime} disabled={busy}>زمان‌بندی</Button>
            </div>
            <p className="mt-2.5 text-[11.5px] leading-6 text-faint">
              اگر ساعت گذشته باشد، شروع به فردا موکول می‌شود.
            </p>
          </DialogContent>
        </Dialog>
      )}

      {/* تأیید بستن اتاق */}
      <ConfirmModal
        open={confirmClose}
        title="بستن اتاق"
        message={`اتاق ${room.code} بسته می‌شود؛ کسی نمی‌تواند پیام بفرستد و کد دیگر کار نمی‌کند. بعداً می‌توانی از لیست «اتاق‌های قبلی من» دوباره بازش کنی. مطمئنی؟`}
        confirmLabel="بله، ببند"
        danger
        onConfirm={() => void doClose()}
        onCancel={() => setConfirmClose(false)}
      />
      {/* v6.20 — حذف با تأیید و اعضا — همان fragment مشترک لندینگ */}
      {managementModals}
    </div>
  );
}
