"use client";

import { Cards, MagnifyingGlass, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import Poster from "@/components/Poster";
import ClearableInput from "@/components/ui/ClearableInput"; // v6.16.4 — ضربدرِ پاک‌کردن سرچ
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_GENRES, DEFAULT_ORIGINS, DEFAULT_TYPES, faBig, faNum, genreFa, originFa, typeFa } from "@/lib/constants";
import { catalog, ensureBooted, ownerCounts } from "@/lib/publicData";
import type { Item } from "@/lib/types";

/* ============================================================================
   صفحهٔ عمومی «کشف عنوان‌ها» (v6.1 — §۴٫۴ سند design.me)
   کاتالوگ کامل سایت با URL مستقل /discover — بدون نیاز به اکانت:
   جست‌وجو، فیلتر دسته/نوع/ژانر، مرتب‌سازی، و شمار اعضایی که هر عنوان را دارند.
   ============================================================================ */

type SortKey = "owners" | "imdb" | "year" | "alpha";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "owners", label: "محبوبِ اعضا" },
  { key: "imdb", label: "امتیاز IMDb" },
  { key: "year", label: "جدیدترین" },
  { key: "alpha", label: "الفبایی" },
];

export default function DiscoverPage() {
  const [boot, setBoot] = useState<{ ok: boolean; setupMissing: boolean; offline: boolean } | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");
  const [origin, setOrigin] = useState("all");
  const [type, setType] = useState("all");
  const [genre, setGenre] = useState("all");
  const [sort, setSort] = useState<SortKey>("owners");

  useEffect(() => {
    void (async () => {
      const r = await ensureBooted();
      setBoot({ ok: r.ok, setupMissing: r.setupMissing, offline: r.offline });
      setCounts(ownerCounts());
    })();
  }, []);

  const items = useMemo(() => {
    let arr = catalog();
    const query = q.trim().toLowerCase();
    if (query) arr = arr.filter((it) => it.t.toLowerCase().includes(query));
    if (origin !== "all") arr = arr.filter((it) => it.origin === origin);
    if (type !== "all") arr = arr.filter((it) => it.type === type);
    if (genre !== "all") arr = arr.filter((it) => it.genre === genre);
    const by: Record<SortKey, (a: Item, b: Item) => number> = {
      owners: (a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || (b.imdb ?? 0) - (a.imdb ?? 0),
      imdb: (a, b) => (b.imdb ?? 0) - (a.imdb ?? 0),
      year: (a, b) => (b.year ?? 0) - (a.year ?? 0),
      alpha: (a, b) => a.t.localeCompare(b.t),
    };
    return [...arr].sort(by[sort]);
  }, [q, origin, type, genre, sort, counts]);

  const selCls = "w-full min-w-[130px]";

  return (
    <div>
      <h1 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">کشف عنوان‌ها</h1>
      <p className="mt-1.5 max-w-[70ch] text-[13.5px] leading-7 text-mute">
        کاتالوگ کامل FilmFolio — {faNum(catalog().length)} فیلم و سریال با امتیاز رسمی IMDb. بدون ثبت‌نام
        بگرد، عنوان را باز کن و ببین کدام اعضا آن را دیده‌اند و چه گفته‌اند.
      </p>

      {boot && !boot.ok && (
        <div className="mt-5 rounded-2xl border border-line bg-panel px-4 py-3.5 text-[13px] leading-7 text-mute">
          {boot.setupMissing
            ? "⚠️ دیتابیس سایت هنوز راه‌اندازی نشده است — شمار بینندگان هر عنوان فعلاً خالی است؛ خود کاتالوگ کار می‌کند."
            : "⚠️ اتصال به دیتابیس برقرار نشد — شمار بینندگان ممکن است کامل نباشد."}
        </div>
      )}

      {/* فیلترها */}
      <div className="thin-scroll mt-5 flex flex-wrap items-center gap-2.5">
        <ClearableInput
          dir="auto"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ("")}
          placeholder="جست‌وجوی عنوان…"
          className="w-full min-[480px]:w-56"
          aria-label="جست‌وجوی عنوان"
        />
        <Select value={origin} onValueChange={setOrigin}>
          <SelectTrigger aria-label="دسته" className={selCls}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همهٔ دسته‌ها</SelectItem>
            {DEFAULT_ORIGINS.map((o) => (
              <SelectItem key={o.key} value={o.key}>{o.fa}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger aria-label="نوع" className={selCls}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همهٔ انواع</SelectItem>
            {DEFAULT_TYPES.map((t) => (
              <SelectItem key={t.key} value={t.key}>{t.fa}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={genre} onValueChange={setGenre}>
          <SelectTrigger aria-label="ژانر" className={selCls}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همهٔ ژانرها</SelectItem>
            {DEFAULT_GENRES.map((g) => (
              <SelectItem key={g.key} value={g.key}>{g.fa}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger aria-label="ترتیب" className={selCls}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORTS.map((s) => (
              <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="mt-2 text-[12px] text-faint">{faBig(items.length)} عنوان یافت شد</p>

      {/* گرید عنوان‌ها */}
      {items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><MagnifyingGlass size={40} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">چیزی با این فیلترها پیدا نشد</h3>
          <p className="mt-2 text-[13px] text-mute">جست‌وجو را کوتاه‌تر کن یا فیلترها را «همه» بگذار.</p>
        </div>
      ) : (
        <div className="anim-grid mt-4 grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 min-[860px]:grid-cols-4 min-[1080px]:grid-cols-5">
          {items.map((it) => (
            <a
              key={it.id}
              href={`/movie/${it.id}`}
              className="group overflow-hidden rounded-2xl border border-line bg-panel transition hover:border-accent"
            >
              <div className="relative">
                <Poster src={it.poster} title={it.t} origin={it.origin} />
                {(counts[it.id] ?? 0) > 0 && (
                  <span className="absolute bottom-2 left-2 rounded-full bg-[#080b18d9] px-2 py-0.5 text-[10.5px] font-bold text-warn backdrop-blur-sm">
                    <Users size={15} aria-hidden className="ph" /> {faNum(counts[it.id])} عضو
                  </span>
                )}
              </div>
              <div className="p-2.5">
                <b className="block truncate text-[12.5px]" dir="auto" title={it.t}>{it.t}</b>
                <div className="mt-1 flex items-center justify-between text-[11px] text-faint">
                  <span>
                    {originFa(it.origin, DEFAULT_ORIGINS)} · {typeFa(it.type, DEFAULT_TYPES)}
                  </span>
                  {it.year && <span>{faNum(it.year)}</span>}
                </div>
                {it.imdb != null && (
                  <div className="mt-1.5 text-[11px] font-bold text-[#facc15]">★ {faNum(it.imdb)} IMDb</div>
                )}
              </div>
            </a>
          ))}
        </div>
      )}

      <div className="mt-6 text-center">
        <Button variant="outline" asChild>
          <a href="/lists"><Cards size={15} aria-hidden className="ph" /> دیدن لیست‌های عمومی اعضا</a>
        </Button>
      </div>
    </div>
  );
}
