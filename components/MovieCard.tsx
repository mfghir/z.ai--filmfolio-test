"use client";

import { ChatCircleText, Microphone, ThumbsDown, ThumbsUp } from "@phosphor-icons/react"; // v6.14 — فسفر

import type { CSSProperties } from "react";
import Poster from "./Poster";
import type { Item, Label } from "@/lib/types";
import {
  faNum,
  faRate,
  originFa,
  ORIGIN_COLORS,
  stateColor,
  stateFa,
  typeColor,
  typeFa,
} from "@/lib/constants";

const ICONS = {
  edit: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    </svg>
  ),
  del: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
    </svg>
  ),
};

/* آمار بازخورد بینندگان روی این عنوان (فقط در حالت نمایش لیست دیگران) */
export type CardStats = { likes: number; dislikes: number; comments: number; my: 1 | -1 | 0 };

export default function MovieCard({
  item,
  customOrigins,
  customTypes,
  customStates,
  readOnly = false, // لیست کاربر دیگر → بدون ویرایش/حذف + با لایک/دیس‌لایک بیننده
  stats,
  onFeedback,
  onEdit,
  onDelete,
  onOpen, // کلیک روی کارت → مودال جزئیات
}: {
  item: Item;
  customOrigins: Label[];
  customTypes: Label[];
  customStates?: Label[];
  readOnly?: boolean;
  stats?: CardStats;
  onFeedback?: (it: Item) => void;
  onEdit: (it: Item) => void;
  onDelete: (it: Item) => void;
  onOpen: (it: Item) => void;
}) {
  const oc = ORIGIN_COLORS[item.origin] ?? "#8f8bc0";
  const st = item.state;
  return (
    <article
      onClick={() => onOpen(item)}
      className="group flex cursor-pointer flex-col gap-2 rounded-2xl border border-line bg-card p-3 transition hover:-translate-y-0.5 hover:border-accent"
      title="دیدن جزئیات"
    >
      <div className="card-poster relative overflow-hidden rounded-xl">
        <Poster src={item.poster} title={item.t} origin={item.origin} />
        <span
          className="chip-tint absolute top-2 right-2 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm"
          style={{ "--c": oc, borderColor: oc + "66", background: oc + "26" } as CSSProperties}
        >
          {originFa(item.origin, customOrigins)}
        </span>
        {(item.voice || item.note) && (
          <span
            className="absolute top-2 left-2 rounded-full border border-accent/60 bg-panel/80 px-2 py-0.5 text-[11px] font-medium text-accent backdrop-blur-sm"
            title={item.voice ? "نظر صوتی" : "متن نظر"}
          >
            {item.voice ? <Microphone size={13} aria-hidden className="ph" /> : <ChatCircleText size={13} aria-hidden className="ph" />}
          </span>
        )}
        {item.imdb != null && (
          <span
            className="absolute bottom-2 left-2 rounded-full bg-[#080b18d9] px-2 py-0.5 text-[10.5px] font-bold text-[#facc15] backdrop-blur-sm"
            title="امتیاز IMDb"
          >
            ★ {faRate(item.imdb)}
          </span>
        )}
      </div>

      <h3 className="text-[15px] font-bold leading-relaxed" dir="auto">
        {item.t}
      </h3>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {item.year ? (
          <span className="rounded-full bg-panel px-2 py-0.5 text-mute">
            {faNum(item.year)}
          </span>
        ) : (
          <span className="rounded-full border border-dashed border-line px-2 py-0.5 text-faint">
            سال نامشخص
          </span>
        )}
        <span
          className="rounded-full px-2 py-0.5"
          style={{
            color: typeColor(item.type),
            background: typeColor(item.type) + "1f",
          }}
        >
          {typeFa(item.type, customTypes)}
        </span>
      </div>

      {/* v6.19 — امتیاز شخصی و تاریخ تماشا روی کارت (spec §۳٫۲) */}
      {(item.myRating != null || item.watchedDate) && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {item.myRating != null && (
            <span className="rounded-full bg-warn/12 px-2 py-0.5 font-bold text-warn" title="امتیاز شخصی من">
              ★ من {faRate(item.myRating)}
            </span>
          )}
          {item.watchedDate && (
            <span className="rounded-full bg-panel px-2 py-0.5 text-faint" title="تاریخ تماشا">
              📅 {faNum(item.watchedDate)}
            </span>
          )}
        </div>
      )}

      {st ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (!readOnly) onEdit(item);
          }}
          title={readOnly ? undefined : "ویرایش نظر"}
          className="self-start rounded-full px-3 py-1 text-[12px] font-medium transition hover:brightness-125 disabled:cursor-default"
          style={{
            color: stateColor(st, customStates),
            background: stateColor(st, customStates) + "1c",
            border: `1px solid ${stateColor(st, customStates)}55`,
          }}
        >
          {stateFa(st, customStates)}
        </button>
      ) : (
        readOnly ? null : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            className="self-start rounded-full border border-dashed border-line px-3 py-1 text-[12px] text-faint transition hover:border-faint hover:text-mute"
          >
            نظرت چیه؟
          </button>
        )
      )}

      {/* لایک/دیس‌لایک فقط برای بینندهٔ لیست دیگران — کلیک → مودال پرسش‌وپاسخ */}
      {readOnly && stats && (
        <div className="flex items-center gap-1.5 text-[11.5px]">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onFeedback?.(item);
            }}
            title="لایک + نظرت را بنویس"
            className={`rounded-full border px-2.5 py-1 transition ${
              stats.my === 1
                ? "border-success bg-success/12 font-bold text-success"
                : "border-line text-mute hover:border-success"
            }`}
          >
            <ThumbsUp size={15} aria-hidden className="ph" /> {faNum(stats.likes)}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onFeedback?.(item);
            }}
            title="دیس‌لایک + نظرت را بنویس"
            className={`rounded-full border px-2.5 py-1 transition ${
              stats.my === -1
                ? "border-danger bg-danger/12 font-bold text-danger-soft"
                : "border-line text-mute hover:border-danger"
            }`}
          >
            <ThumbsDown size={15} aria-hidden className="ph" /> {faNum(stats.dislikes)}
          </button>
          {stats.comments > 0 && (
            <span className="rounded-full bg-panel px-2 py-1 text-faint" title="تعداد کامنت‌ها">
              <ChatCircleText size={15} aria-hidden className="ph" /> {faNum(stats.comments)}
            </span>
          )}
        </div>
      )}

      {!readOnly && (
        <div className="mt-auto flex gap-2 pt-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            className="grid size-8 place-items-center rounded-lg border border-line text-mute transition hover:border-faint hover:text-ink"
            aria-label={`ویرایش ${item.t}`}
            title="ویرایش"
          >
            {ICONS.edit}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item);
            }}
            className="grid size-8 place-items-center rounded-lg border border-line text-mute transition hover:border-danger hover:text-danger"
            aria-label={`حذف ${item.t}`}
            title="حذف"
          >
            {ICONS.del}
          </button>
        </div>
      )}
    </article>
  );
}
