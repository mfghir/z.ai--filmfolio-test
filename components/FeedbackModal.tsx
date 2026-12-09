"use client";

import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import { faNum } from "@/lib/constants";
import {
  loadFeedback,
  movieComments,
  movieVotes,
  setFeedback,
  type AppUser,
} from "@/lib/storage";
import type { Item } from "@/lib/types";

/* مودال پرسش‌وپاسخ بازخورد — بیننده روی فیلمِ کاربر دیگر لایک/دیس‌لایک می‌زند
   و (اختیاری) می‌تواند نظرش را هم بنویسد؛ کامنت‌های قبلی هم همین‌جا دیده می‌شود */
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const stats = movieVotes(ownerUid, item.id, viewer.id);
  const comments = movieComments(ownerUid, item.id);
  const others = loadFeedback().filter(
    (f) => f.movieUid === ownerUid && f.movieId === item.id && f.voter !== viewer.id
  );

  const submit = () => {
    setFeedback(ownerUid, item.id, viewer.id, viewer.name, vote === 0 ? null : vote, text.trim() || null);
    setSaved(true);
    setTick((t) => t + 1);
    setTimeout(onClose, 900);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[rgba(8,4,18,0.72)] p-3 backdrop-blur-[2px]"
      onClick={onClose}
      aria-hidden
    >
      <dialog
        open
        aria-label={`بازخورد ${item.t}`}
        onClick={(e) => e.stopPropagation()}
        className="m-auto flex max-h-[88dvh] w-[min(94vw,520px)] flex-col overflow-y-auto overscroll-contain rounded-2xl border border-line bg-panel p-5 text-ink min-[480px]:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[16.5px] font-bold leading-relaxed" dir="auto">
              نظرت دربارهٔ «{item.t}»؟
            </h2>
            <p className="mt-1 text-[12.5px] leading-6 text-mute">
              رأی بده و اگر دوست داشتی، پاسخت را بنویس — نظرت برای صاحب لیست به‌عنوان اعلان می‌رود.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-mute hover:text-ink"
          >
            ✕
          </button>
        </div>

        {/* رأی */}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setVote(vote === 1 ? 0 : 1)}
            aria-pressed={vote === 1}
            className={`flex-1 rounded-2xl border px-4 py-3.5 text-[13.5px] transition ${
              vote === 1
                ? "border-[#34d399] bg-[#34d3991f] font-bold text-[#34d399]"
                : "border-line bg-card text-mute hover:border-[#34d399]"
            }`}
          >
            👍 لایک
            <b className="ms-1.5 text-[12px]">{faNum(stats.likes)}</b>
          </button>
          <button
            type="button"
            onClick={() => setVote(vote === -1 ? 0 : -1)}
            aria-pressed={vote === -1}
            className={`flex-1 rounded-2xl border px-4 py-3.5 text-[13.5px] transition ${
              vote === -1
                ? "border-[#f87171] bg-[#f871711f] font-bold text-[#f8a1a1]"
                : "border-line bg-card text-mute hover:border-[#f87171]"
            }`}
          >
            👎 دیس‌لایک
            <b className="ms-1.5 text-[12px]">{faNum(stats.dislikes)}</b>
          </button>
        </div>

        {/* پرسش و پاسخ */}
        <label className="mt-4 block text-[12.5px] text-mute">
          چرا این رأی را دادی؟ <small>(پرسش ما از تو — پاسخ اختیاری است)</small>
          <textarea
            dir="auto"
            rows={3}
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="مثلاً: پایان‌بندی‌شش عالی بود، ولی قسمت‌های وسط کش‌دار بود"
            className="mt-1.5 block w-full resize-y rounded-xl border border-line bg-card px-3.5 py-2.5 text-[14px] leading-7 text-ink outline-none focus:border-accent"
          />
        </label>

        {saved ? (
          <p className="mt-4 rounded-xl border border-[#34d39955] bg-[#34d39914] px-4 py-3 text-center text-[13px] font-bold text-[#34d399]">
            ثبت شد ✔ ممنون از بازخوردت
          </p>
        ) : (
          <div className="mt-4 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-line px-4 py-2.5 text-[13.5px] text-mute hover:border-[#453268]"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={vote === 0 && !text.trim()}
              className="rounded-xl bg-accent px-5 py-2.5 text-[13.5px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
            >
              ثبت بازخورد
            </button>
          </div>
        )}

        {/* کامنت‌های قبلی بینندگان دیگر */}
        {others.length > 0 && (
          <div className="mt-5 border-t border-line pt-4" key={tick}>
            <div className="mb-2.5 text-[12.5px] font-bold text-mute">
              بازخورد بقیه ({faNum(others.length)})
            </div>
            <div className="flex flex-col gap-2.5">
              {others.slice(0, 6).map((f) => (
                <div key={f.voter} className="flex items-start gap-2.5 rounded-xl border border-line bg-card px-3 py-2.5">
                  <Avatar uid={f.voter} name={f.voterName} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[12px]">
                      <b className="truncate text-ink" dir="auto">{f.voterName}</b>
                      <span className="text-[11px]">{f.vote === 1 ? "👍" : f.vote === -1 ? "👎" : "💬"}</span>
                    </div>
                    {f.comment && (
                      <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-6 text-mute" dir="auto">
                        {f.comment}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
