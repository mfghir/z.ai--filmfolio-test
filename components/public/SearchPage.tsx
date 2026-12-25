"use client";

import { Cards, FilmSlate, MagnifyingGlass, User, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useCallback, useEffect, useMemo, useState } from "react";
import Avatar from "@/components/Avatar";
import Poster from "@/components/Poster";
import ClearableInput from "@/components/ui/ClearableInput"; // v6.16.4 — ضربدرِ پاک‌کردن سرچ
import { Button } from "@/components/ui/button";
import { faNum, originFa, DEFAULT_ORIGINS } from "@/lib/constants";
import { catalog, ensureBooted, ownerCounts } from "@/lib/publicData";
import { fetchPublicLists } from "@/lib/lists";
import { isListedIn, loadUsers } from "@/lib/storage";
import type { AppUser } from "@/lib/storage";
import type { MovieList } from "@/lib/types";
import { normText } from "@/lib/utils"; // v6.16 — جست‌وجوی مقاوم به ی/ک عربی و نیم‌فاصله

/* ============================================================================
   جست‌وجوی سراسری با URL مستقل (v6.2 — فاز ۳ بازسازی)
   /search?q=… — یک جعبه، سه نتیجه: عنوان‌های کاتالوگ، اعضا، لیست‌های عمومی.
   تاریخ‌چه با pushState؛ بدون اکانت هم کار می‌کند.
   ============================================================================ */

const SUGGESTS = ["اکشن", "انیمه", "کمدی", "هالیوود", "درام"];

const readQ = () => new URLSearchParams(window.location.search).get("q") ?? "";

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [booted, setBooted] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [lists, setLists] = useState<MovieList[] | null>(null);
  const [me, setMe] = useState<AppUser | null>(null);

  const run = useCallback((query: string) => {
    history.pushState(null, "", query ? `/search?q=${encodeURIComponent(query)}` : "/search");
    setSubmitted(query);
    setQ(query);
  }, []);

  useEffect(() => {
    void (async () => {
      const r = await ensureBooted();
      setMe(r.me);
      setBooted(true);
      setCounts(ownerCounts());
      setLists(await fetchPublicLists());
    })();
    setQ(readQ());
    setSubmitted(readQ());
    const onPop = () => {
      setQ(readQ());
      setSubmitted(readQ());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /* v6.3 — جست‌وجوی زنده: ۲۶۰ms پس از آخرین حرف، نتیجه و URL به‌روز می‌شود
     (replaceState تا تاریخ‌چه با هر حرف پر نشود؛ دکمهٔ «جست‌وجو» هم فوری اجرا می‌کند) */
  useEffect(() => {
    const t = setTimeout(() => {
      const live = q.trim();
      if (live !== submitted) {
        history.replaceState(null, "", live ? `/search?q=${encodeURIComponent(live)}` : "/search");
        setSubmitted(live);
      }
    }, 260);
    return () => clearTimeout(t);
  }, [q, submitted]);

  const query = submitted.trim().toLowerCase();
  const nq = normText(submitted); // v6.16 — عبارت نرمال‌شده برای مقایسهٔ فارسی/عربی

  /* نتیجه‌ها — محاسبهٔ سبک سمت کلاینت روی کِش */
  const movies = useMemo(() => {
    if (!nq) return [];
    return catalog()
      .filter(
        (it) =>
          normText(it.t).includes(nq) ||
          String(it.year ?? "") === query ||
          normText(it.genre ?? "").includes(nq)
      )
      .slice(0, 24);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nq, query]);

  const members = useMemo(() => {
    if (!nq || !booted) return [] as AppUser[];
    /* v6.16 — جستجوی عضو با نام/کد، نرمال‌سازی فارسی (ی/ک عربی، نیم‌فاصله، اعراب) و
       فقط اعضایی که لیست‌شان از فهرست‌های عمومی حذف نشده (حالت link/private) */
    return loadUsers()
      .filter(
        (u) =>
          isListedIn(u, me) &&
          (normText(u.name).includes(nq) || u.id.toLowerCase().includes(query))
      )
      .slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nq, query, booted, me]);

  const foundLists = useMemo(() => {
    if (!nq) return [] as MovieList[];
    return (lists ?? [])
      .filter(
        (l) =>
          normText(l.title).includes(nq) || normText(l.description ?? "").includes(nq) || normText(l.ownerName ?? "").includes(nq)
      )
      .slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nq, lists]);

  const empty = query && movies.length === 0 && members.length === 0 && foundLists.length === 0;

  return (
    <div>
      <h1 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">جست‌وجوی سراسری</h1>
      <p className="mt-1.5 max-w-[70ch] text-[13.5px] leading-7 text-mute">
        یک‌جا در کاتالوگ {faNum(catalog().length)} عنوانی، نام اعضا و لیست‌های عمومی بگرد —
        نتیجه‌ها لحظه‌ای با تایپ به‌روز می‌شوند و URL هر جست‌وجو مستقل و قابل اشتراک‌گذاری است.
      </p>

      {/* جعبهٔ جست‌وجو */}
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(q);
        }}
      >
        <ClearableInput
          dir="auto"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ("")}
          placeholder="نام فیلم، سریال، عضو یا لیست…"
          className="max-w-md flex-1"
          aria-label="جست‌وجوی سراسری"
        />
        <Button type="submit"><MagnifyingGlass size={15} aria-hidden className="ph" /> جست‌وجو</Button>
      </form>

      {/* پیشنهادها */}
      {!query && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-faint">پیشنهاد:</span>
          {SUGGESTS.map((s) => (
            <button
              key={s}
              onClick={() => run(s)}
              className="rounded-full border border-line bg-panel px-3 py-1.5 text-[12px] text-mute transition hover:border-accent hover:text-ink"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {query && (
        <p className="mt-3 text-[12px] text-faint">
          نتایج برای «{submitted}» — {faNum(movies.length)} عنوان · {faNum(members.length)} عضو · {faNum(foundLists.length)} لیست
        </p>
      )}

      {/* عنوان‌های کاتالوگ */}
      {movies.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[15px] font-extrabold"><FilmSlate size={15} aria-hidden className="ph" /> عنوان‌ها</h2>
          <div className="anim-grid mt-3 grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 min-[860px]:grid-cols-4 min-[1080px]:grid-cols-6">
            {movies.map((it) => (
              <a
                key={it.id}
                href={`/movie/${it.id}`}
                className="group overflow-hidden rounded-2xl border border-line bg-panel transition hover:border-accent"
              >
                <div className="relative">
                  <Poster src={it.poster} title={it.t} origin={it.origin} />
                  {(counts[it.id] ?? 0) > 0 && (
                    <span className="absolute bottom-2 left-2 rounded-full bg-[#080b18d9] px-2 py-0.5 text-[10.5px] font-bold text-warn backdrop-blur-sm">
                      <Users size={15} aria-hidden className="ph" /> {faNum(counts[it.id])}
                    </span>
                  )}
                </div>
                <div className="p-2.5">
                  <b className="block truncate text-[12.5px]" dir="auto" title={it.t}>{it.t}</b>
                  <span className="text-[11px] text-faint">
                    {originFa(it.origin, DEFAULT_ORIGINS)}{it.year ? ` · ${faNum(it.year)}` : ""}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* اعضا */}
      {members.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[15px] font-extrabold"><User size={15} aria-hidden className="ph" /> اعضا</h2>
          <div className="anim-grid mt-3 grid grid-cols-1 gap-2 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3">
            {members.map((u) => (
              <a
                key={u.id}
                href={`/#/u/${encodeURIComponent(u.id)}`}
                className="flex items-center gap-2.5 rounded-2xl border border-line bg-panel p-3 transition hover:border-accent"
              >
                <Avatar uid={u.id} name={u.name} size={38} />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[13.5px]" dir="auto">{u.name}</b>
                  <span className="block text-[10.5px] text-faint" dir="ltr">کد: {u.id}</span>
                </div>
                <span className="shrink-0 text-[11.5px] text-faint">دیدن پروفایل ←</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* لیست‌های عمومی */}
      {foundLists.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[15px] font-extrabold"><Cards size={15} aria-hidden className="ph" /> لیست‌های عمومی</h2>
          <div className="anim-grid mt-3 grid grid-cols-1 gap-2 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3">
            {foundLists.map((l) => (
              <a
                key={l.id}
                href={`/lists?l=${encodeURIComponent(l.id)}`}
                className="flex items-center gap-2.5 rounded-2xl border border-line bg-panel p-3 transition hover:border-accent"
              >
                <Avatar uid={l.owner} name={l.ownerName ?? "عضو"} size={34} />
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[13.5px]" dir="auto">{l.title}</b>
                  <span className="text-[11px] text-faint">{faNum(l.items.length)} عنوان · از {l.ownerName ?? "عضو"}</span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* حالت خالی */}
      {empty && booted && (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><MagnifyingGlass size={17} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">چیزی پیدا نشد</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            املای دیگری را امتحان کن یا فقط بخشی از نام را بنویس — مثلاً «alien» به‌جای نام کامل.
          </p>
        </div>
      )}
    </div>
  );
}
