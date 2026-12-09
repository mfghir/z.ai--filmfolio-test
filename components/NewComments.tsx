"use client";

import { useMemo } from "react";
import Avatar from "./Avatar";
import { faNum } from "@/lib/constants";
import { deriveItems, inboxSeenTs, loadStore, markInboxSeen, ownerInbox, type AppUser } from "@/lib/storage";
import type { Item } from "@/lib/types";

/* کامنت‌های جدید — فقط کامنت‌های خوانده‌نشدهٔ بینندگان روی فیلم‌های تو.
   بعد از «خوانده شد» صندوق اعلان‌ها هم سبز می‌شود. */
export default function NewComments({ me }: { me: AppUser }) {
  const seen = inboxSeenTs(me.id);
  const items = useMemo(() => deriveItems(loadStore(me.id)) as Item[], [me.id]);
  const fresh = useMemo(
    () => ownerInbox(me.id).filter((f) => f.comment && f.ts > seen),
    [me.id, seen]
  );
  const titleOf = (id: string) => items.find((it) => it.id === id)?.t ?? "عنوان حذف‌شده";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[clamp(1.25rem,4.5vw,1.7rem)] font-extrabold leading-relaxed">
          کامنت‌های جدید
          {fresh.length > 0 && (
            <span className="ms-2.5 rounded-full bg-accent px-2.5 py-1 align-middle text-[12px] font-bold text-accent-ink">
              {faNum(fresh.length)} جدید
            </span>
          )}
        </h1>
        {fresh.length > 0 && (
          <button
            onClick={() => markInboxSeen(me.id)}
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-[#453268] hover:text-ink"
          >
            ✓ خواندم
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
        پرسش‌وپاسخ‌های تازهٔ بینندگان دربارهٔ فیلم‌های لیستت — جوابشان را می‌توانی در مودال همان فیلم ببینی و
        با ویرایش نظرت پاسخ بدهی.
      </p>

      <div className="mt-6 flex flex-col gap-2.5">
        {fresh.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line px-5 py-14 text-center">
            <div className="text-4xl">💬</div>
            <h3 className="mt-3 font-extrabold text-ink">کامنت جدیدی نیست</h3>
            <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
              هر وقت کسی روی عنوان‌هایت پرسش یا نظری بنویسد، اولین‌جا همین‌جا می‌بینی‌اش.
            </p>
          </div>
        )}
        {fresh.map((f) => (
          <div key={`${f.movieId}-${f.voter}-${f.ts}`} className="rounded-2xl border border-accent/50 bg-accent/5 p-3.5">
            <div className="flex items-center gap-2.5">
              <Avatar uid={f.voter} name={f.voterName} size={34} />
              <div className="min-w-0 flex-1 text-[13px]">
                <b dir="auto">{f.voterName}</b>
                <span className="text-mute"> روی </span>
                <b className="text-ink" dir="auto">«{titleOf(f.movieId)}»</b>
                <span className="text-mute"> کامنت گذاشت:</span>
              </div>
            </div>
            <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-card px-3.5 py-2.5 text-[13.5px] leading-7 text-ink/90" dir="auto">
              {f.comment}
            </p>
            <p className="mt-1.5 text-[11.5px] text-faint">
              {new Date(f.ts).toLocaleDateString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
