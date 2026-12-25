"use client";

import { ChatCircleText, FilmSlate, FilmStrip } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo, useState } from "react";
import Avatar from "@/components/Avatar";
import SiteHeader from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { loadUsers, userStats, isListedIn, type AppUser } from "@/lib/storage";
import { faNum } from "@/lib/constants";

const USERS_PER_PAGE = 6;

/* صفحهٔ جداگانهٔ «لیست کاربران» — کارت عمودی + صفحه‌بندی (مهمان هم می‌بیند)
   v6.16 — اعضایی که لیستشان «فقط با لینک» یا «خصوصی» است از این فهرست حذف می‌شوند */
export default function UsersPage({
  me,
  onOpen,
  onLogin,
  onDash,
  onLogout,
  onSite,
}: {
  me: AppUser | null;
  onOpen: (uid: string) => void;
  onLogin: () => void;
  onDash: () => void;
  onLogout: () => void;
  onSite: (hash: string) => void;
}) {
  const cards = useMemo(() => {
    const users = loadUsers().filter((u) => isListedIn(u, me));
    const ordered = me ? [me, ...users.filter((u) => u.id !== me.id)] : users;
    return ordered.map((u) => ({ u, st: userStats(u.id) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(cards.length / USERS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paged = cards.slice((safePage - 1) * USERS_PER_PAGE, safePage * USERS_PER_PAGE);

  const pagesToShow = () => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1) as (number | "…")[];
    const out: (number | "…")[] = [1];
    if (safePage > 3) out.push("…");
    for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i++) out.push(i);
    if (safePage < totalPages - 2) out.push("…");
    out.push(totalPages);
    return out;
  };

  const goPage = (p: number) => {
    setPage(p);
    document.getElementById("کاربران")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader me={me} page="users" onLogin={onLogin} onDash={onDash} onLogout={onLogout} onSite={onSite} />

      <main id="کاربران" className="mx-auto max-w-5xl px-4 pb-11 pt-10 min-[480px]:px-6">
        <h1 className="text-[clamp(1.4rem,5vw,2rem)] font-extrabold leading-relaxed">لیست کاربران FilmFolio</h1>
        <p className="mt-2 max-w-[64ch] text-[13.5px] leading-7 text-mute">
          {faNum(cards.length)} عضو در سایت — روی کارت هر کاربر بزن تا لیست فیلم‌ها، نظرهایش و بازخورد
          بینندگانش را ببینی و به لیستش فالو بدهی.
        </p>

        {cards.length === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
            <div className="text-4xl"><FilmSlate size={40} aria-hidden className="ph" /></div>
            <h3 className="mt-3 font-extrabold text-ink">هنوز کاربری عضو نشده</h3>
            <p className="mx-auto mt-2 max-w-[44ch] text-[13px] leading-7 text-mute">
              اولین نفری باش که لیست فیلم‌هایش را می‌سازد!
            </p>
            {!me && (
              <Button className="mt-5" onClick={onLogin}>
                ساخت اکانت
              </Button>
            )}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[760px]:grid-cols-3">
          {paged.map(({ u, st }) => {
            const isMe = me?.id === u.id;
            return (
              <button
                key={u.id}
                onClick={() => onOpen(u.id)}
                title={`پروفایل ${u.name}`}
                className={`flex cursor-pointer flex-col items-center rounded-3xl border p-4 text-center transition hover:-translate-y-0.5 ${
                  isMe ? "border-accent/70 bg-accent/5" : "border-line bg-panel hover:border-accent"
                }`}
              >
                <Avatar uid={u.id} name={u.name} size={64} />
                <span className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                  <b className="text-[15px]" dir="auto">{u.name}</b>
                  {isMe && (
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-bold text-accent">شما</span>
                  )}
                </span>
                <span className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                  <span className="rounded-full bg-card px-3 py-1 text-[11.5px] text-mute"><FilmStrip size={15} aria-hidden className="ph" /> {faNum(st.total)} عنوان</span>
                  <span className="rounded-full bg-card px-3 py-1 text-[11.5px] text-mute"><ChatCircleText size={15} aria-hidden className="ph" /> {faNum(st.noted)} نظر</span>
                </span>
                <span className="mt-3 text-[12px] text-accent">دیدن لیست ←</span>
              </button>
            );
          })}
        </div>

        {totalPages > 1 && (
          <Pagination className="mt-6">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious disabled={safePage === 1} onClick={() => goPage(Math.max(1, safePage - 1))}>
                  ‹ قبلی
                </PaginationPrevious>
              </PaginationItem>
              {pagesToShow().map((p, i) =>
                p === "…" ? (
                  <PaginationItem key={`e${i}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={p}>
                    <PaginationLink isActive={p === safePage} onClick={() => goPage(p)}>
                      {faNum(p)}
                    </PaginationLink>
                  </PaginationItem>
                )
              )}
              <PaginationItem>
                <PaginationNext disabled={safePage === totalPages} onClick={() => goPage(Math.min(totalPages, safePage + 1))}>
                  بعدی ›
                </PaginationNext>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        )}
      </main>
    </div>
  );
}
