"use client";

import { Bell, Cards, ChatCircleText, ClipboardText, MegaphoneSimple, ThumbsDown, ThumbsUp, Ticket, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import Avatar from "./Avatar";
import { faNum } from "@/lib/constants";
import { fetchMyNotifications, markAllNotificationsRead, markNotificationRead, type NotificationRow } from "@/lib/notifications";
import { renderWithMentions } from "@/lib/mentions";
import { deriveItems, loadStore, loadUsers, markInboxSeen, ownerInbox, inboxSeenTs, type AppUser } from "@/lib/storage";
import type { Item } from "@/lib/types";

/* دسته‌های اعلان — فیلتر بر اساس نوع رخداد */
type Cat = "all" | "like" | "dislike" | "comment";

const CATS: { key: Cat; label: string; icon: React.ReactNode }[] = [
  { key: "all", label: "همه", icon: <ClipboardText size={14} aria-hidden className="ph" /> },
  { key: "like", label: "لایک", icon: <ThumbsUp size={14} aria-hidden className="ph" /> },
  { key: "dislike", label: "دیس‌لایک", icon: <ThumbsDown size={14} aria-hidden className="ph" /> },
  { key: "comment", label: "کامنت", icon: <ChatCircleText size={14} aria-hidden className="ph" /> },
];

/* صندوق اعلان‌ها — فقط اعلام رخدادها: هر لایک/دیس‌لایک/کامنتی که روی فیلم‌های تو ثبت شده.
   رخدادها با چیپ‌های دسته‌بندی فیلتر می‌شوند (v4.8)؛ خوانده‌نشده‌ها با نقطهٔ نارنجی مشخص‌اند.
   (مدیریت کامنت‌ها — تأیید/رد — در صفحهٔ «کامنت‌ها» است) */
export default function Notifications({ me }: { me: AppUser }) {
  const inbox = useMemo(() => ownerInbox(me.id), [me.id]);
  const seen = inboxSeenTs(me.id);
  const [cat, setCat] = useState<Cat>("all");
  const [onlyNew, setOnlyNew] = useState(false);
  const items = useMemo(
    () => deriveItems(loadStore(me.id)) as Item[],
    [me.id]
  );
  const titleOf = (id: string) => items.find((it) => it.id === id)?.t ?? "عنوان حذف‌شده";
  const unread = inbox.filter((f) => f.ts > seen).length;
  /* v6.4 — نام اعضا برای هایلایت منشن‌ها */
  const memberNames = useMemo(() => loadUsers().map((u) => u.name), []);

  /* اعلان‌های جدول notifications (v6.1) — کامنت‌های ثبت‌شده از v6.0 به بعد؛
     صندوق پایین همان تاریخچهٔ کامل با دکمه‌های مدیریت است */
  const [dbRows, setDbRows] = useState<NotificationRow[] | null>(null);
  useEffect(() => {
    void (async () => setDbRows(await fetchMyNotifications(me.id)))();
  }, [me.id]);
  const unreadDb = dbRows?.filter((r) => !r.read).length ?? 0;
  const markDb = async (id: number) => {
    if (await markNotificationRead(id)) {
      setDbRows((rows) => rows?.map((r) => (r.id === id ? { ...r, read: true } : r)) ?? null);
    }
  };
  const markAllDb = async () => {
    /* v6.19 — یک کوئری واحد «همه خوانده شد» به‌جای حلقهٔ تکی */
    if (await markAllNotificationsRead(me.id)) {
      setDbRows((rows) => rows?.map((r) => ({ ...r, read: true })) ?? null);
    }
  };

  /* شمار هر دسته — یک ردیف با رأی و کامنت در هر دو دستهٔ خودش می‌آید */
  const countOf = (c: Cat) =>
    c === "all"
      ? inbox.length
      : inbox.filter((f) =>
          c === "like" ? f.vote === 1
          : c === "dislike" ? f.vote === -1
          : !f.vote
        ).length;

  const shown = inbox.filter((f) => {
    const catOk =
      cat === "all" ||
      (cat === "like" ? f.vote === 1 : cat === "dislike" ? f.vote === -1 : !f.vote);
    return catOk && (!onlyNew || f.ts > seen);
  });

  /* نشان وضعیت کامنت — اعلان فقط خبر می‌دهد؛ دکمه‌ها در صفحهٔ کامنت‌هاست */
  const commentChip = (f: (typeof inbox)[number]) =>
    f.approved ? (
      <span className="rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-bold text-success">منتشر شد ✓</span>
    ) : (
      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent">در انتظار تأیید ⏳</span>
    );

  const chipCls = (on: boolean) =>
    `rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition ${
      on ? "bg-accent text-accent-ink" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[clamp(1.25rem,4.5vw,1.7rem)] font-extrabold leading-relaxed">
          اعلان‌ها
          {unread > 0 && (
            <span className="ms-2.5 rounded-full bg-accent px-2.5 py-1 align-middle text-[12px] font-bold text-accent-ink">
              {faNum(unread)} خوانده‌نشده
            </span>
          )}
        </h1>
        {unread > 0 && (
          <button
            onClick={() => markInboxSeen(me.id)}
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
          >
            ✓ همه خوانده شد
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
        این‌جا فقط خبرهاست: هر لایک، دیس‌لایک یا کامنتی که بقیه روی عنوان‌های لیستت ثبت می‌کنند اعلام می‌شود.
        کامنت‌ها تا وقتی در صفحهٔ «کامنت‌ها» تأییدشان کنی زیر فیلم منتشر نمی‌شوند.
      </p>

      {/* اعلان‌های سامانه — از جدول notifications (v6.1) */}
      {dbRows && dbRows.length > 0 && (
        <div className="mt-4 rounded-2xl border border-line bg-panel p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-[13px]">
              <Bell size={15} aria-hidden className="ph" /> اعلان‌های سامانه
              {unreadDb > 0 && (
                <span className="ms-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-ink">
                  {faNum(unreadDb)} جدید
                </span>
              )}
            </b>
            {unreadDb > 0 && (
              <button onClick={() => void markAllDb()} className="text-[12px] text-mute transition hover:text-ink">
                ✓ همه خوانده شد
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-col gap-1.5">
            {dbRows.slice(0, 12).map((r) => {
              const p = (r.payload ?? {}) as {
                voter_name?: string;
                by_name?: string;
                by?: string;
                movie_id?: string;
                text?: string;
                room_code?: string;
                movie_title?: string;
              };
              /* v6.4/6.5/6.19 — انواع اعلان: منشن، دعوت به اتاق تماشا، کامنت جدید و فالو */
              const body =
                r.type === "follow" ? (
                  <>
                    <b dir="auto">{p.by_name ?? "یک عضو"}</b> تو را فالو کرد <Users size={15} aria-hidden className="ph" />
                    {p.by && (
                      <button
                        onClick={() => {
                          window.location.hash = `#/u/${encodeURIComponent(p.by as string)}`;
                        }}
                        className="ms-2 rounded-lg border border-line px-2.5 py-1 text-[11.5px] text-mute transition hover:border-accent/60 hover:text-accent"
                      >
                        دیدن پروفایل
                      </button>
                    )}
                  </>
                ) : r.type === "mention" ? (
                  <>
                    <b dir="auto">{p.by_name ?? "یک عضو"}</b> در کامنتش تو را منشن کرد <MegaphoneSimple size={15} aria-hidden className="ph" />
                    {p.text && (
                      <span className="block text-faint" dir="auto">
                        «{renderWithMentions(p.text, memberNames)}»
                      </span>
                    )}
                  </>
                ) : r.type === "party-invite" ? (
                  <>
                    <b dir="auto">{p.by_name ?? "یک عضو"}</b> تو را به تماشای «<b>{p.movie_title ?? "یک فیلم"}</b>» دعوت کرد <Ticket size={15} aria-hidden className="ph" />
                    {p.room_code && (
                      <>
                        <span className="ms-1 text-faint" dir="ltr">({p.room_code})</span>
                        <button
                          onClick={() => {
                            window.location.hash = `#/party?c=${encodeURIComponent(p.room_code as string)}`;
                          }}
                          className="ms-2 rounded-lg bg-accent px-2.5 py-1 text-[11.5px] font-bold text-accent-ink transition hover:brightness-110"
                        >
                          پیوستن به اتاق
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <b dir="auto">{p.voter_name ?? "یک عضو"}</b> روی «<b>{titleOf(p.movie_id ?? "")}</b>» کامنت گذاشت <ChatCircleText size={15} aria-hidden className="ph" />
                    {p.text && <span className="text-faint" dir="auto"> — «{p.text}»</span>}
                  </>
                );
              return (
                <div
                  key={r.id}
                  className={`rounded-xl border px-3 py-2 text-[12.5px] leading-6 ${
                    r.read ? "border-line bg-card text-mute" : "border-accent/50 bg-accent/5 text-ink"
                  }`}
                >
                  {body}
                  {!r.read && (
                    <button
                      onClick={() => void markDb(r.id)}
                      className="ms-2 text-[11.5px] text-faint transition hover:text-ink"
                      title="علامت‌گذاری خوانده‌شده"
                    >
                      ✓ خواندم
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* دسته‌بندی و فیلتر */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {CATS.map((c) => (
          <button key={c.key} onClick={() => setCat(c.key)} className={chipCls(cat === c.key)}>
            <span aria-hidden className="me-1">{c.icon}</span>
            {c.label}
            <b className="ms-1.5 text-[11px] opacity-80">{faNum(countOf(c.key))}</b>
          </button>
        ))}
        <button
          onClick={() => setOnlyNew((v) => !v)}
          className={chipCls(onlyNew)}
          aria-pressed={onlyNew}
        >
          🔴 فقط جدید
        </button>
      </div>

      <div className="mt-5 flex flex-col gap-2.5">
        {shown.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
            <div className="text-4xl">{cat === "all" && !onlyNew ? <Bell size={40} aria-hidden className="ph" /> : <Cards size={40} aria-hidden className="ph" />}</div>
            <h3 className="mt-3 font-extrabold text-ink">
              {cat === "all" && !onlyNew ? "هنوز اعلانی نداری" : "در این دسته اعلانی نیست"}
            </h3>
            <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
              {cat === "all" && !onlyNew
                ? "وقتی کسی روی فیلم‌های لیستت لایک یا دیس‌لایک بزند یا برایت کامنت بنویسد، این‌جا خبرش را می‌بینی."
                : "فیلتر را عوض کن یا «فقط جدید» را خاموش کن تا بقیهٔ اعلان‌ها را ببینی."}
            </p>
          </div>
        )}
        {shown.map((f) => {
          const isNew = f.ts > seen;
          return (
            <div
              key={`${f.movieId}-${f.voter}-${f.ts}`}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 ${
                isNew ? "border-accent/50 bg-accent/5" : "border-line bg-panel"
              }`}
            >
              <Avatar uid={f.voter} name={f.voterName} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] leading-7" dir="auto">
                  <b>{f.voterName}</b>{" "}
                  {f.vote === 1 ? "به «" : f.vote === -1 ? "به «" : "روی «"}
                  <b className="text-ink">{titleOf(f.movieId)}</b>
                  {"» "}
                  {f.vote === 1 ? "لایک زد 👍" : f.vote === -1 ? "دیس‌لایک زد 👎" : "کامنت گذاشت 💬"}
                  {isNew && <span className="ms-1.5 inline-block size-2 rounded-full bg-accent align-middle" aria-label="خوانده‌نشده" />}
                </p>
                {f.comment && (
                  <p className="mt-1 whitespace-pre-wrap rounded-xl border border-line bg-card px-3 py-2 text-[13px] leading-6 text-mute" dir="auto">
                    {renderWithMentions(f.comment, memberNames)}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="text-[11.5px] text-faint">
                    {new Date(f.ts).toLocaleDateString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  {f.comment && commentChip(f)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
