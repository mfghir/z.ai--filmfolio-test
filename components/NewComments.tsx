"use client";

import { ChatCircleText, Export, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo, useState } from "react";
import Avatar from "./Avatar";
import ConfirmModal from "./ConfirmModal";
import { faNum } from "@/lib/constants";
import { renderWithMentions } from "@/lib/mentions";
import {
  approveComment,
  commentsReceived,
  commentsSent,
  deriveItems,
  inboxSeenTs,
  loadStore,
  loadUsers,
  logActivity,
  markInboxSeen,
  rejectComment,
  type AppUser,
  type FeedbackEntry,
} from "@/lib/storage";
import type { Item } from "@/lib/types";

/* صفحهٔ کامنت‌ها (v4.7) — دو تب:
   · دریافتی: همهٔ کامنت‌هایی که بینندگان روی فیلم‌های من گذاشته‌اند
     — کامنتِ در انتظار، دکمهٔ «تأیید و انتشار» و «رد» دارد؛ بعد از تأیید زیر فیلم می‌آید
   · ارسالی: همهٔ کامنت‌هایی که خودم روی فیلم‌های بقیه گذاشته‌ام + وضعیت انتشارشان */
export default function NewComments({ me }: { me: AppUser }) {
  const [tab, setTab] = useState<"in" | "out">("in");
  const seen = inboxSeenTs(me.id);
  const [rejecting, setRejecting] = useState<FeedbackEntry | null>(null);
  /* v6.7 — بعد از تأیید/رد، لیست‌ها بی‌درنگ به‌روز شوند (قبلاً تا رفرش صفحه چیپ کهنه می‌ماند) */
  const [vtick, setVTick] = useState(0);

  /* عنوان‌های لیست خودم — برای تب دریافتی */
  const myTitles = useMemo(() => {
    const m = new Map<string, string>();
    for (const it of deriveItems(loadStore(me.id)) as Item[]) m.set(it.id, it.t);
    return m;
  }, [me.id]);

  const received = useMemo(() => commentsReceived(me.id), [me.id, vtick]);
  const sent = useMemo(() => commentsSent(me.id), [me.id, vtick]);
  const fresh = received.filter((f) => f.ts > seen).length;

  const titleOf = (movieUid: string, movieId: string) => {
    if (movieUid === me.id) return myTitles.get(movieId) ?? "عنوان حذف‌شده";
    // عنوان در لیست صاحب لیست — از کِش می‌خوانیم
    const it = (deriveItems(loadStore(movieUid)) as Item[]).find((x) => x.id === movieId);
    return it?.t ?? "عنوان حذف‌شده";
  };
  const ownerNameOf = (uid: string) => loadUsers().find((u) => u.id === uid)?.name ?? "کاربر";
  /* v6.4 — نام اعضا برای هایلایت منشن‌ها */
  const memberNames = useMemo(() => loadUsers().map((u) => u.name), []);

  const doApprove = (f: FeedbackEntry) => {
    approveComment(f.movieUid, f.movieId, f.voter);
    logActivity("comment-approve", me.id, me.name, `${f.voterName} · ${titleOf(f.movieUid, f.movieId)}`);
    setVTick((t) => t + 1);
  };
  const doReject = () => {
    if (!rejecting) return;
    rejectComment(rejecting.movieUid, rejecting.movieId, rejecting.voter);
    logActivity("comment-reject", me.id, me.name, `${rejecting.voterName} · ${titleOf(rejecting.movieUid, rejecting.movieId)}`);
    setRejecting(null);
    setVTick((t) => t + 1);
  };

  const tabCls = (on: boolean) =>
    `rounded-xl px-4 py-2 text-[13px] font-bold transition ${
      on ? "bg-accent text-accent-ink" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  const statusChip = (f: FeedbackEntry) =>
    f.approved ? (
      <span className="rounded-full bg-success/12 px-2.5 py-1 text-[11px] font-bold text-success">منتشر شده ✓</span>
    ) : (
      <span className="rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-bold text-accent">در انتظار تأیید ⏳</span>
    );

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[clamp(1.25rem,4.5vw,1.7rem)] font-extrabold leading-relaxed">
          کامنت‌ها
          {tab === "in" && fresh > 0 && (
            <span className="ms-2.5 rounded-full bg-accent px-2.5 py-1 align-middle text-[12px] font-bold text-accent-ink">
              {faNum(fresh)} جدید
            </span>
          )}
        </h1>
        {tab === "in" && fresh > 0 && (
          <button
            onClick={() => markInboxSeen(me.id)}
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
          >
            ✓ خواندم
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
        کامنت‌هایی که دیگران برای تو گذاشته‌اند و کامنت‌هایی که تو برای دیگران گذاشته‌ای.
        کامنتِ بیننده فقط بعد از تأییدِ تو زیر فیلمِ مربوطه منتشر می‌شود.
      </p>

      {/* تب‌ها */}
      <div className="mt-4 flex gap-2">
        <button onClick={() => setTab("in")} className={tabCls(tab === "in")}>
          📥 دریافتی ({faNum(received.length)})
        </button>
        <button onClick={() => setTab("out")} className={tabCls(tab === "out")}>
          <Export size={15} aria-hidden className="ph" /> ارسالی ({faNum(sent.length)})
        </button>
      </div>

      {/* ---------- تب دریافتی ---------- */}
      {tab === "in" && (
        <div className="mt-5 flex flex-col gap-2.5">
          {received.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
              <div className="text-4xl"><ChatCircleText size={40} aria-hidden className="ph" /></div>
              <h3 className="mt-3 font-extrabold text-ink">هنوز کامنتی دریافت نکردی</h3>
              <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
                هر وقت بازدیدکننده‌ای روی عنوان‌های لیستت نظری بنویسد، همین‌جا می‌آید تا تأییدش کنی.
              </p>
            </div>
          )}
          {received.map((f) => {
            const isNew = f.ts > seen;
            return (
              <div
                key={`${f.movieId}-${f.voter}-${f.ts}`}
                className={`rounded-2xl border p-3.5 ${isNew ? "border-accent/50 bg-accent/5" : "border-line bg-panel"}`}
              >
                <div className="flex items-center gap-2.5">
                  <Avatar uid={f.voter} name={f.voterName} size={34} />
                  <div className="min-w-0 flex-1 text-[13px]">
                    <b dir="auto">{f.voterName}</b>
                    <span className="text-mute"> روی </span>
                    <b className="text-ink" dir="auto">«{titleOf(f.movieUid, f.movieId)}»</b>
                    <span className="text-mute"> کامنت گذاشت:</span>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-card px-3.5 py-2.5 text-[13.5px] leading-7 text-ink/90" dir="auto">
                  {renderWithMentions(f.comment ?? "", memberNames)}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] text-faint">
                      {new Date(f.ts).toLocaleDateString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {statusChip(f)}
                  </div>
                  {!f.approved && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => doApprove(f)}
                        className="rounded-xl bg-success px-3.5 py-2 text-[12.5px] font-bold text-success-ink transition hover:brightness-110"
                      >
                        ✓ تأیید و انتشار
                      </button>
                      <button
                        onClick={() => setRejecting(f)}
                        className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-danger hover:text-danger"
                      >
                        <X size={15} aria-hidden className="ph" /> رد
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ---------- تب ارسالی ---------- */}
      {tab === "out" && (
        <div className="mt-5 flex flex-col gap-2.5">
          {sent.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
              <div className="text-4xl"><Export size={40} aria-hidden className="ph" /></div>
              <h3 className="mt-3 font-extrabold text-ink">هنوز کامنتی برای کسی ننوشته‌ای</h3>
              <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
                از پروفایل بقیه یک عنوان را باز کن، رأی بده و نظرت را بنویس — این‌جا وضعیت انتشارش را می‌بینی.
              </p>
            </div>
          )}
          {sent.map((f) => (
            <div key={`${f.movieUid}-${f.movieId}-${f.ts}`} className="rounded-2xl border border-line bg-panel p-3.5">
              <div className="flex items-center gap-2.5 text-[13px]">
                <Avatar uid={f.movieUid} name={ownerNameOf(f.movieUid)} size={34} />
                <div className="min-w-0 flex-1">
                  <b dir="auto">تو</b>
                  <span className="text-mute"> برای </span>
                  <b className="text-ink" dir="auto">{ownerNameOf(f.movieUid)}</b>
                  <span className="text-mute"> روی </span>
                  <b className="text-ink" dir="auto">«{titleOf(f.movieUid, f.movieId)}»</b>
                  <span className="text-mute"> نوشتی:</span>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-card px-3.5 py-2.5 text-[13.5px] leading-7 text-ink/90" dir="auto">
                {renderWithMentions(f.comment ?? "", memberNames)}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <span className="text-[11.5px] text-faint">
                  {new Date(f.ts).toLocaleDateString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
                </span>
                {statusChip(f)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* مودال تأیید رد کامنت */}
      <ConfirmModal
        open={!!rejecting}
        title="رد کامنت"
        message={`کامنت ${rejecting?.voterName ?? ""} حذف می‌شود و زیر فیلم منتشر نخواهد شد. رأی (لایک/دیس‌لایک) او باقی می‌ماند.`}
        confirmLabel="حذف کامنت"
        danger
        onConfirm={doReject}
        onCancel={() => setRejecting(null)}
      />
    </div>
  );
}
