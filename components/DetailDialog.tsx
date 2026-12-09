"use client";

import { useEffect } from "react";
import Poster from "./Poster";
import VoicePlayer from "./VoicePlayer";
import Avatar from "./Avatar";
import type { Item, Label } from "@/lib/types";
import {
  faNum,
  originFa,
  ORIGIN_COLORS,
  stateColor,
  stateFa,
  typeColor,
  typeFa,
} from "@/lib/constants";
import { movieComments, movieVotes, type AppUser } from "@/lib/storage";

const CloseIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

/* مودال جزئیات عنوان.
   - لیست خودم: نمایش + ویرایش/حذف (بدون لایک/دیس‌لایک — رأی مال ویژگی بیننده‌هاست)
   - لیست دیگران: همان جزئیات + رأی بیننده با شمارنده + کامنت‌های ثبت‌شده */
export default function DetailDialog({
  item,
  customOrigins,
  customTypes,
  customStates,
  readOnly = false,
  ownerUid,
  viewer = null,
  onClose,
  onFeedback,
  onEdit,
  onDelete,
}: {
  item: Item | null;
  customOrigins: Label[];
  customTypes: Label[];
  customStates?: Label[];
  readOnly?: boolean;
  ownerUid?: string;
  viewer?: AppUser | null;
  onClose: () => void;
  onFeedback?: (it: Item) => void;
  onEdit: (it: Item) => void;
  onDelete: (it: Item) => void;
}) {
  /* با Escape هم بسته می‌شود */
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  if (!item) return null;

  const oc = ORIGIN_COLORS[item.origin] ?? "#8b93a7";
  const tc = typeColor(item.type);
  const sc = item.state ? stateColor(item.state, customStates) : null;
  const canVote = readOnly && !!viewer && !!ownerUid && ownerUid !== viewer.id;
  const stats = canVote ? movieVotes(ownerUid!, item.id, viewer!.id) : null;
  const comments = canVote ? movieComments(ownerUid!, item.id) : [];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(8,4,18,0.72)] p-3 backdrop-blur-sm"
      onClick={onClose}
      aria-hidden
    >
      <dialog
        open
        aria-label={`جزئیات ${item.t}`}
        onClick={(e) => e.stopPropagation()}
        className="m-auto flex max-h-[88dvh] w-[min(94vw,560px)] flex-col overflow-y-auto overscroll-contain rounded-2xl border border-line bg-panel p-5 text-ink min-[480px]:p-6"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold leading-relaxed" dir="auto">
            {item.t}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            title="بستن (Esc)"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-mute hover:border-[#453268] hover:text-ink"
          >
            {CloseIcon}
          </button>
        </div>

        <div className="flex flex-col gap-4 min-[430px]:flex-row">
          <div className="w-32 shrink-0 self-center min-[430px]:self-start min-[480px]:w-36">
            <Poster src={item.poster} title={item.t} origin={item.origin} />
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
              <span
                className="rounded-full border px-2.5 py-0.5 font-medium"
                style={{ color: oc, borderColor: oc + "66", background: oc + "26" }}
              >
                {originFa(item.origin, customOrigins)}
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 font-medium"
                style={{ color: tc, background: tc + "1f" }}
              >
                {typeFa(item.type, customTypes)}
              </span>
              <span className="rounded-full bg-card px-2.5 py-0.5 text-mute">
                {item.year ? faNum(item.year) : "سال نامشخص"}
              </span>
              {item.voice && (
                <span className="rounded-full border border-accent/60 px-2.5 py-0.5 text-accent">
                  🎙 نظر صوتی
                </span>
              )}
            </div>

            {item.state && sc && (
              <div
                className="inline-block rounded-full px-3 py-1 text-[13px] font-medium"
                style={{ color: sc, background: sc + "1c", border: `1px solid ${sc}55` }}
              >
                {stateFa(item.state, customStates)}
              </div>
            )}

            {/* رأی بیننده — فقط در لیست دیگران */}
            {stats && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onFeedback?.(item)}
                  className={`rounded-full border px-3 py-1.5 text-[12.5px] transition ${
                    stats.my === 1
                      ? "border-[#34d399] bg-[#34d3991f] font-bold text-[#34d399]"
                      : "border-line text-mute hover:border-[#34d399]"
                  }`}
                >
                  👍 {faNum(stats.likes)}
                </button>
                <button
                  type="button"
                  onClick={() => onFeedback?.(item)}
                  className={`rounded-full border px-3 py-1.5 text-[12.5px] transition ${
                    stats.my === -1
                      ? "border-[#f87171] bg-[#f871711f] font-bold text-[#f8a1a1]"
                      : "border-line text-mute hover:border-[#f87171]"
                  }`}
                >
                  👎 {faNum(stats.dislikes)}
                </button>
                <span className="text-[11.5px] text-faint">رأی و نظرت را با هم ثبت کن</span>
              </div>
            )}

            {item.note ? (
              <p
                className="whitespace-pre-wrap rounded-xl border border-line bg-card px-3.5 py-3 text-[13.5px] leading-7 text-ink/90"
                dir="auto"
              >
                {item.note}
              </p>
            ) : (
              !item.voice &&
              !item.state && (
                <p className="text-[13px] text-faint">
                  {readOnly ? "صاحب لیست هنوز نظری برایش ننوشته." : "هنوز نظری برایش ننوشتی — با «ویرایش» اضافه کن."}
                </p>
              )
            )}

            {item.voice && <VoicePlayer src={item.voice} voiceText={item.voiceText} />}

            {/* کامنت‌های بینندگان */}
            {comments.length > 0 && (
              <div className="border-t border-line pt-3">
                <div className="mb-2 text-[12px] font-bold text-mute">
                  بازخورد بینندگان ({faNum(comments.length)})
                </div>
                <div className="flex flex-col gap-2">
                  {comments.slice(-6).map((c) => (
                    <div key={`${c.voter}-${c.ts}`} className="flex items-start gap-2.5 rounded-xl border border-line bg-card px-3 py-2.5">
                      <Avatar uid={c.voter} name={c.voterName} size={26} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11.5px]">
                          <b className="truncate text-ink" dir="auto">{c.voterName}</b>
                          <span>{c.vote === 1 ? "👍" : c.vote === -1 ? "👎" : ""}</span>
                          <span className="text-faint">
                            {new Date(c.ts).toLocaleDateString("fa-IR", { day: "numeric", month: "short" })}
                          </span>
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-6 text-mute" dir="auto">
                          {c.comment}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {!readOnly && (
          <div className="mt-5 grid grid-cols-2 gap-2.5 min-[480px]:flex min-[480px]:justify-end">
            <button
              type="button"
              onClick={() => onDelete(item)}
              className="rounded-xl border border-line px-4 py-2.5 text-[14px] text-[#f8a1a1] hover:border-[#f87171]"
            >
              🗑 حذف
            </button>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="rounded-xl bg-accent px-5 py-2.5 text-[14px] font-bold text-accent-ink"
            >
              ✏️ ویرایش
            </button>
          </div>
        )}
        {canVote && (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => onFeedback?.(item)}
              className="rounded-xl bg-accent px-5 py-2.5 text-[13.5px] font-bold text-accent-ink transition hover:brightness-110"
            >
              💬 ثبت رأی و پرسش‌وپاسخ
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
