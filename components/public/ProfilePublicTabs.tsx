"use client";

import { useEffect, useState, type ReactNode } from "react";
import Avatar from "@/components/Avatar";
import { faNum } from "@/lib/constants";
import { fetchListsForOwner } from "@/lib/lists";
import type { AppUser } from "@/lib/storage";
import type { MovieList } from "@/lib/types";

/* ============================================================================
   تب‌های پروفایل عمومی (v6.1 — §۴٫۳ سند design.me)
   پروفایل هر عضو حالا دو تب دارد: «دیاری» (همان لیست فیلم/سریال که از قبل بود)
   و «لیست‌های عمومی» (داده از جدول lists — لیست خصوصی برای دیگران نمی‌آید).
   ============================================================================ */

export default function ProfilePublicTabs({
  target,
  watchlist, // همان Watchlist کامل که از قبل برای پروفایل رندر می‌شد — دست‌نخورده
}: {
  target: AppUser;
  watchlist: ReactNode;
}) {
  const [tab, setTab] = useState<"diary" | "lists">("diary");
  const [lists, setLists] = useState<MovieList[] | null>(null);

  /* لیست‌ها با اولین باز شدن تب خوانده می‌شوند (lazy) — RLS عمومی‌ها را برمی‌گرداند */
  useEffect(() => {
    if (tab !== "lists" || lists) return;
    void (async () => setLists(await fetchListsForOwner(target.id)))();
  }, [tab, lists, target.id]);

  const tabCls = (on: boolean) =>
    `rounded-xl px-4 py-2 text-[13px] font-bold transition ${
      on ? "bg-accent text-accent-ink" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  return (
    <div>
      <div className="mx-auto mb-4 flex max-w-3xl flex-wrap gap-2">
        <button onClick={() => setTab("diary")} className={tabCls(tab === "diary")} aria-pressed={tab === "diary"}>
          🎞 دیاری {target.name}
        </button>
        <button onClick={() => setTab("lists")} className={tabCls(tab === "lists")} aria-pressed={tab === "lists"}>
          🗂 لیست‌های عمومی
          {lists && lists.length > 0 && <b className="ms-1.5 text-[11px] opacity-80">({faNum(lists.length)})</b>}
        </button>
      </div>

      {tab === "diary" ? (
        watchlist
      ) : lists === null ? (
        <p className="mx-auto max-w-3xl">
          <span className="flex items-center gap-2 text-[13px] text-mute">
            <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
            در حال خواندن لیست‌ها…
          </span>
        </p>
      ) : lists.length === 0 ? (
        <div className="mx-auto max-w-3xl rounded-2xl border border-dashed border-line px-5 py-12 text-center">
          <div className="text-4xl">🗂</div>
          <h3 className="mt-3 font-extrabold">هنوز لیست عمومی‌ای ندارد</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            لیست‌های عمومی مجموعه‌های موضوعی اعضاست؛ اگر بسازد این‌جا می‌آید.
          </p>
        </div>
      ) : (
        <div className="mx-auto grid max-w-3xl grid-cols-1 gap-3 min-[560px]:grid-cols-2">
          {lists.map((l) => (
            <a
              key={l.id}
              href={`/lists?l=${encodeURIComponent(l.id)}`}
              className="rounded-2xl border border-line bg-panel p-4 transition hover:border-accent"
            >
              <div className="flex items-center gap-2">
                <Avatar uid={l.owner} name={l.ownerName ?? target.name} size={26} />
                <b className="min-w-0 flex-1 truncate text-[14px]" dir="auto">{l.title}</b>
              </div>
              {l.description && (
                <p className="mt-1.5 line-clamp-2 text-[12px] leading-6 text-mute" dir="auto">{l.description}</p>
              )}
              <div className="mt-3 flex gap-1.5">
                {l.items.slice(0, 6).map((row) =>
                  row.poster ? (
                    <img key={row.id} src={row.poster} alt="" referrerPolicy="no-referrer" loading="lazy" className="aspect-2/3 h-[52px] w-[35px] rounded-md border border-line object-cover" />
                  ) : (
                    <div key={row.id} className="grid aspect-2/3 h-[52px] w-[35px] place-items-center rounded-md border border-line bg-card text-sm">🎬</div>
                  )
                )}
                {l.items.length === 0 && <span className="text-[11.5px] text-faint">خالی</span>}
              </div>
              <div className="mt-2.5 text-[11.5px] text-faint">{faNum(l.items.length)} عنوان · باز کردن در صفحهٔ لیست‌ها ←</div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
