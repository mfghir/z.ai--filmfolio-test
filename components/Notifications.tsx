"use client";

import { useMemo } from "react";
import Avatar from "./Avatar";
import { faNum } from "@/lib/constants";
import { deriveItems, loadStore, markInboxSeen, ownerInbox, inboxSeenTs, type AppUser } from "@/lib/storage";
import type { Item } from "@/lib/types";

/* صندوق اعلان‌ها — هر لایک/دیس‌لایک/کامنتی که روی فیلم‌های تو ثبت شده.
   خوانده‌نشده‌ها با نقطهٔ صورتی مشخص‌اند؛ دکمهٔ پایین همه را خوانده می‌کند. */
export default function Notifications({ me }: { me: AppUser }) {
  const inbox = useMemo(() => ownerInbox(me.id), [me.id, ownerInbox]);
  const seen = inboxSeenTs(me.id);
  const items = useMemo(
    () => deriveItems(loadStore(me.id)) as Item[],
    [me.id]
  );
  const titleOf = (id: string) => items.find((it) => it.id === id)?.t ?? "عنوان حذف‌شده";
  const unread = inbox.filter((f) => f.ts > seen).length;

  return (
    <div className="mx-auto max-w-3xl">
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
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-[#453268] hover:text-ink"
          >
            ✓ همه خوانده شد
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
        هر بازخوردی که بقیه روی عنوان‌های لیستت ثبت می‌کنند — لایک، دیس‌لایک یا کامنت — همین‌جا می‌آید.
      </p>

      <div className="mt-6 flex flex-col gap-2.5">
        {inbox.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line px-5 py-14 text-center">
            <div className="text-4xl">🔔</div>
            <h3 className="mt-3 font-extrabold text-ink">هنوز اعلانی نداری</h3>
            <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
              وقتی کسی روی فیلم‌های لیستت لایک یا دیس‌لایک بزند یا برایت کامنت بنویسد، این‌جا خبرش را می‌بینی.
            </p>
          </div>
        )}
        {inbox.map((f) => {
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
                    {f.comment}
                  </p>
                )}
                <p className="mt-1.5 text-[11.5px] text-faint">
                  {new Date(f.ts).toLocaleDateString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
