"use client";

import { ChatCircleText, Flag, ThumbsDown, ThumbsUp } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import Avatar from "./Avatar";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { faNum } from "@/lib/constants";
import { findMentionFragment, renderWithMentions } from "@/lib/mentions";
import { insertNotificationRow } from "@/lib/notifications";
import {
  loadFeedback,
  loadUsers,
  logActivity,
  movieVotes,
  setFeedback,
  type AppUser,
} from "@/lib/storage";
import { insertReportRow } from "@/lib/reports";
import type { Item } from "@/lib/types";

/* مودال پرسش‌وپاسخ بازخورد (Dialog شادcn) — بیننده روی فیلمِ کاربر دیگر لایک/دیس‌لایک می‌زند
   و (اختیاری) نظرش را می‌نویسد؛ کامنت‌های قبلی بقیه هم همین‌جا دیده می‌شود.
   v6.0: دکمهٔ «گزارش» — ثبت تخلف در جدول reports برای صف رسیدگی ادمین */
export default function FeedbackModal({
  item,
  ownerUid,
  viewer,
  onClose,
}: {
  item: Item;
  ownerUid: string;
  viewer: AppUser;
  onClose: () => void;
}) {
  const [vote, setVote] = useState<1 | -1 | 0>(() => movieVotes(ownerUid, item.id, viewer.id).my);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const [tick, setTick] = useState(0);
  const [reportOpen, setReportOpen] = useState(false); // پیکر دلیل گزارش (v6.0)
  const [reported, setReported] = useState(false);
  /* v6.4 — نام اعضا برای منشن و هایلایت کامنت‌ها */
  const memberNames = useMemo(() => loadUsers().map((u) => u.name), []);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(onClose, 900);
    return () => clearTimeout(t);
  }, [saved, onClose]);

  const stats = movieVotes(ownerUid, item.id, viewer.id);
  /* فقط کامنت‌های منتشرشدهٔ بقیه نمایش داده می‌شود — کامنت‌های در انتظار تأیید هنوز زیر فیلم نمی‌آید */
  const others = loadFeedback().filter(
    (f) =>
      f.movieUid === ownerUid &&
      f.movieId === item.id &&
      f.voter !== viewer.id &&
      f.comment &&
      f.approved
  );

  const submit = () => {
    const finalText = text.trim() || null;
    setFeedback(ownerUid, item.id, viewer.id, viewer.name, vote === 0 ? null : vote, finalText);
    /* v6.4 — اعلان منشن برای اعضایی که با @نام خطاب شده‌اند (حتی پیش از تأیید کامنت) */
    if (finalText) {
      for (const u of loadUsers()) {
        if (u.id !== viewer.id && finalText.includes("@" + u.name)) {
          void insertNotificationRow({
            userId: u.id,
            type: "mention",
            payload: {
              movie_id: item.id,
              movie_uid: ownerUid,
              by_name: viewer.name,
              text: finalText.slice(0, 120),
            },
          });
        }
      }
    }
    setSaved(true);
    setTick((t) => t + 1);
  };

  /* v6.4 — منشن: اگر متن با @قطعه تمام شود، اعضای هم‌نام پیشنهاد می‌شوند */
  const mentionFrag = findMentionFragment(text);
  const mentionCandidates =
    mentionFrag === null
      ? []
      : loadUsers()
          .filter((u) => u.id !== viewer.id)
          .filter((u) => !mentionFrag || u.name.includes(mentionFrag))
          .slice(0, 6);
  const pickMention = (name: string) => {
    setText(
      mentionFrag !== null
        ? text.slice(0, text.length - mentionFrag.length - 1) + "@" + name + " "
        : text
    );
  };

  /* ثبت گزارش تخلف — فقط روی فیلم دیگران؛ در صف «گزارش‌ها»ی پنل ادمین می‌نشیند (v6.0) */
  const doReport = (reason: string) => {
    void insertReportRow({
      reporter: viewer.id,
      reporterName: viewer.name,
      targetType: "movie",
      targetUid: ownerUid,
      targetId: item.id,
      reason,
    });
    logActivity("report", viewer.id, viewer.name, `${reason} · ${item.t.slice(0, 60)}`);
    setReportOpen(false);
    setReported(true);
  };

  const REPORT_REASONS = ["محتوای نامناسب", "اسپم یا تبلیغ", "توهین یا آزار", "اطلاعات غلط فیلم"];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(94vw,520px)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="text-[16.5px]">نظرت دربارهٔ «{item.t}»؟</DialogTitle>
            <p className="mt-1 text-[12.5px] leading-6 text-mute">
              رأی بده و اگر دوست داشتی، پاسخت را بنویس — کامنتت بعد از تأیید صاحب لیست زیر فیلم منتشر می‌شود.
            </p>
          </div>
          <DialogCloseX onClose={onClose} />
        </div>

        {/* رأی */}
        <div className="mt-4 flex gap-2.5">
          <Button
            variant={vote === 1 ? "secondary" : "outline"}
            onClick={() => setVote(vote === 1 ? 0 : 1)}
            aria-pressed={vote === 1}
            className={`flex-1 py-3.5 ${vote === 1 ? "border-success bg-success/12 font-bold text-success" : ""}`}
          >
            <ThumbsUp size={15} aria-hidden className="ph" /> لایک <b className="text-[12px]">{faNum(stats.likes)}</b>
          </Button>
          <Button
            variant={vote === -1 ? "secondary" : "outline"}
            onClick={() => setVote(vote === -1 ? 0 : -1)}
            aria-pressed={vote === -1}
            className={`flex-1 py-3.5 ${vote === -1 ? "border-danger bg-danger/12 font-bold text-danger-soft" : ""}`}
          >
            <ThumbsDown size={15} aria-hidden className="ph" /> دیس‌لایک <b className="text-[12px]">{faNum(stats.dislikes)}</b>
          </Button>
        </div>

        {/* پرسش و پاسخ */}
        <label className="mt-4 block text-[12.5px] text-mute">
          چرا این رأی را دادی؟ <small>(پاسخ اختیاری است — با <b dir="ltr">@</b> می‌توانی عضوی را خطاب کنی)</small>
          <Textarea
            dir="auto"
            rows={3}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="مثلاً: پایان‌بندی‌شش عالی بود، ولی قسمت‌های وسط کش‌دار بود"
            className="mt-1.5"
          />
        </label>

        {/* v6.4 — پیشنهاد منشن @نام */}
        {mentionCandidates.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {mentionCandidates.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => pickMention(u.name)}
                className="flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-[11.5px] text-mute transition hover:border-accent hover:text-ink"
              >
                <Avatar uid={u.id} name={u.name} size={16} />
                {u.name}
              </button>
            ))}
            <span className="text-[10.5px] text-faint">نام را بزن تا به متن اضافه شود</span>
          </div>
        )}

        {saved ? (
          <div className="mt-4 rounded-xl border border-success/33 bg-success/8 px-4 py-3 text-center text-[13px] font-bold text-success">
            ثبت شد ✔ ممنون از بازخوردت
            {ownerUid !== viewer.id && text.trim() && (
              <p className="mt-1 text-[11.5px] font-medium text-mute">
                کامنتت بعد از تأیید صاحب لیست زیر فیلم نمایش داده می‌شود.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4 flex justify-end gap-2.5">
            <Button variant="outline" onClick={onClose}>
              انصراف
            </Button>
            <Button onClick={submit} disabled={vote === 0 && !text.trim()}>
              ثبت بازخورد
            </Button>
          </div>
        )}

        {/* گزارش تخلف — فقط روی فیلم کاربر دیگر (v6.0) */}
        {ownerUid !== viewer.id && !saved && (
          <div className="mt-3 border-t border-line pt-3">
            {reported ? (
              <p className="text-[12px] font-medium text-success">گزارش ثبت شد ✔ ادمین سایت بررسی می‌کند.</p>
            ) : reportOpen ? (
              <div className="rounded-xl border border-line bg-panel px-3.5 py-3">
                <div className="text-[12.5px] font-bold text-mute">دلیل گزارش این عنوان چیست؟</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {REPORT_REASONS.map((r) => (
                    <button
                      key={r}
                      onClick={() => doReport(r)}
                      className="rounded-xl border border-line bg-card px-3 py-1.5 text-[12px] transition hover:border-danger hover:text-danger"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button onClick={() => setReportOpen(true)} className="text-[11.5px] text-faint transition hover:text-danger">
                <Flag size={15} aria-hidden className="ph" /> گزارش این عنوان
              </button>
            )}
          </div>
        )}

        {/* کامنت‌های قبلی بینندگان دیگر */}
        {others.length > 0 && (
          <div className="mt-5 border-t border-line pt-4" key={tick}>
            <div className="mb-2.5 text-[12.5px] font-bold text-mute">بازخورد بقیه ({faNum(others.length)})</div>
            <div className="flex flex-col gap-2.5">
              {others.slice(0, 6).map((f) => (
                <div key={f.voter} className="flex items-start gap-2.5 rounded-xl border border-line bg-card px-3 py-2.5">
                  <Avatar uid={f.voter} name={f.voterName} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[12px]">
                      <b className="truncate text-ink" dir="auto">{f.voterName}</b>
                      <span className="text-[11px]">{f.vote === 1 ? <ThumbsUp size={11} aria-hidden className="ph" /> : f.vote === -1 ? <ThumbsDown size={11} aria-hidden className="ph" /> : <ChatCircleText size={11} aria-hidden className="ph" />}</span>
                    </div>
                    {f.comment && (
                      <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-6 text-mute" dir="auto">
                        {renderWithMentions(f.comment, memberNames)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
