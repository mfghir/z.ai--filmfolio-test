"use client";

import Poster from "./Poster";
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

export default function MovieCard({
  item,
  customOrigins,
  customTypes,
  readOnly = false, // لیست کاربر دیگر → بدون ویرایش/حذف
  onEdit,
  onDelete,
  onOpen, // کلیک روی کارت → مودال جزئیات
}: {
  item: Item;
  customOrigins: Label[];
  customTypes: Label[];
  readOnly?: boolean;
  onEdit: (it: Item) => void;
  onDelete: (it: Item) => void;
  onOpen: (it: Item) => void;
}) {
  const oc = ORIGIN_COLORS[item.origin] ?? "#8b93a7";
  return (
    <article
      onClick={() => onOpen(item)}
      className="group flex cursor-pointer flex-col gap-2 rounded-2xl border border-line bg-card p-3 transition hover:-translate-y-0.5 hover:border-[#453268]"
      title="دیدن جزئیات"
    >
      <div className="relative">
        <Poster src={item.poster} title={item.t} origin={item.origin} />
        <span
          className="absolute top-2 right-2 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm"
          style={{ color: oc, borderColor: oc + "66", background: oc + "26" }}
        >
          {originFa(item.origin, customOrigins)}
        </span>
        {(item.voice || item.note) && (
          <span
            className="absolute top-2 left-2 rounded-full border border-accent/60 bg-panel/80 px-2 py-0.5 text-[11px] font-medium text-accent backdrop-blur-sm"
            title={item.voice ? "نظر صوتی" : "متن نظر"}
          >
            {item.voice ? "🎙" : "💬"}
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
        {item.vote === 1 && (
          <span className="rounded-full border border-[#34d39955] px-2 py-0.5 text-[#34d399]" title="لایک">
            👍
          </span>
        )}
        {item.vote === -1 && (
          <span className="rounded-full border border-[#f8717155] px-2 py-0.5 text-[#f8a1a1]" title="دیس‌لایک">
            👎
          </span>
        )}
      </div>

      {item.state ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (!readOnly) onEdit(item);
          }}
          title={readOnly ? undefined : "ویرایش نظر"}
          className="self-start rounded-full px-3 py-1 text-[12px] font-medium transition hover:brightness-125 disabled:cursor-default"
          style={{
            color: stateColor(item.state),
            background: stateColor(item.state) + "1c",
            border: `1px solid ${stateColor(item.state)}55`,
          }}
        >
          {item.state} · {stateFa(item.state)}
        </button>
      ) : (
        readOnly ? null : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            className="self-start rounded-full border border-dashed border-[#3a4257] px-3 py-1 text-[12px] text-faint transition hover:border-[#4a5470] hover:text-mute"
          >
            نظرت چیه؟
          </button>
        )
      )}

      {!readOnly && (
        <div className="mt-auto flex gap-2 pt-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            className="grid size-8 place-items-center rounded-lg border border-line text-mute transition hover:border-[#3a4257] hover:text-ink"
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
            className="grid size-8 place-items-center rounded-lg border border-line text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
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
