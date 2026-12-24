"use client";

import { MagnifyingGlass, MegaphoneSimple, Plus, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo, useState } from "react";
import Poster from "@/components/Poster";
import { faNum } from "@/lib/constants";
import { upsertSiteSettingRow, logAudit } from "@/lib/admin";
import { catalogBase, setSettingValue, siteSetting, type AppUser } from "@/lib/storage";
import type { Item } from "@/lib/types";

/* ============================================================================
   برگزیدهٔ صفحهٔ اصلی (v6.19 — صفحهٔ تازه؛ §۴٫۷ spec پنل ادمین)
   ادمین ترتیبِ «برگزیده‌ها» را می‌چیند؛ ذخیره در site_settings.key=featured_movies
   و ریل «انتخاب ادمین» در صفحهٔ اصلی سایت همان را (با همان ترتیب) نشان می‌دهد.
   هیچ محتوایی هاردکد نیست — همه‌چیز دیتابیسی و قابل تغییر است.
   ============================================================================ */

const MAX_FEATURED = 12;

export default function AdminFeatured({ me }: { me: AppUser }) {
  const [ids, setIds] = useState<string[]>(() => siteSetting<string[]>("featured_movies") ?? []);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const items = useMemo(() => catalogBase(), []);
  const byId = useMemo(() => new Map(items.map((it) => [it.id, it])), [items]);
  const chosen = ids.map((id) => byId.get(id)).filter((it): it is Item => !!it);

  /* نتایج جست‌وجو برای افزودن */
  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    return items
      .filter((it) => !ids.includes(it.id) && (it.t.toLowerCase().includes(query) || it.id.includes(query)))
      .slice(0, 8);
  }, [items, q, ids]);

  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[idx], next[j]] = [next[j], next[idx]];
    setIds(next);
  };

  const save = () => {
    setBusy(true);
    void (async () => {
      const ok = await upsertSiteSettingRow("featured_movies", ids, me.id);
      setBusy(false);
      if (!ok) {
        setMsg("ذخیره ناموفق بود — مهاجرت v6.19 (جدول site_settings) اجرا شده است؟");
        return;
      }
      setSettingValue("featured_movies", ids); // صفحهٔ اصلی بلافاصله همان را نشان می‌دهد
      await logAudit({
        actor: me.id,
        actorName: me.name,
        action: "featured-save",
        target: `برگزیدهٔ صفحهٔ اصلی (${ids.length} عنوان)`,
        after: ids.map((id) => byId.get(id)?.t ?? id),
      });
      setMsg("برگزیده‌ها ذخیره شد — صفحهٔ اصلی همین حالا نشانشان می‌دهد ✔");
    })();
  };

  const editCls =
    "w-full rounded-xl border border-line bg-panel px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-faint focus:border-accent";

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">برگزیدهٔ صفحهٔ اصلی</h1>
      <p className="mt-1 text-[13px] text-mute">
        تا {faNum(MAX_FEATURED)} عنوان انتخاب کن و ترتیبشان را مشخص کن — ریل «انتخاب ادمین» در صفحهٔ اصلی با همین ترتیب رندر می‌شود.
      </p>

      {/* انتخاب‌های فعلی */}
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <b className="text-[13.5px]">
          <MegaphoneSimple size={15} aria-hidden className="ph" /> ریل فعلی ({faNum(ids.length)} عنوان)
        </b>
        {ids.length === 0 ? (
          <p className="mt-2.5 text-[12.5px] text-faint">
            هنوز خالی است — تا وقتی چیزی ذخیره نکنی، ریل «انتخاب ادمین» در صفحهٔ اصلی رندر نمی‌شود.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-1.5">
            {chosen.map((it, idx) => (
              <div key={it.id} className="flex items-center gap-2.5 rounded-xl bg-card px-3 py-2">
                <span className="w-[26px] shrink-0 overflow-hidden rounded-md">
                  <Poster src={it.poster} title={it.t} origin={it.origin} />
                </span>
                <b className="min-w-0 flex-1 truncate text-[12.5px]" dir="auto">{it.t}</b>
                <span className="shrink-0 text-[11px] text-faint">{faNum(idx + 1)}</span>
                <button onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="بالا" className="rounded-md border border-line px-2 py-1 text-[12px] text-mute disabled:opacity-30">↑</button>
                <button onClick={() => move(idx, 1)} disabled={idx === ids.length - 1} aria-label="پایین" className="rounded-md border border-line px-2 py-1 text-[12px] text-mute disabled:opacity-30">↓</button>
                <button
                  onClick={() => setIds((s) => s.filter((x) => x !== it.id))}
                  aria-label={`حذف ${it.t}`}
                  className="rounded-md border border-line px-2 py-1 text-[12px] text-danger-soft transition hover:border-danger"
                >
                  <X size={13} aria-hidden className="ph" />
                </button>
              </div>
            ))}
          </div>
        )}
        {ids.length > 0 && (
          <button
            onClick={save}
            disabled={busy}
            className="mt-3.5 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? "در حال ذخیره…" : "ذخیرهٔ برگزیده‌ها"}
          </button>
        )}
        {msg && <p className="mt-2 text-[12px] text-success">{msg}</p>}
      </section>

      {/* افزودن از کاتالوگ */}
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <b className="text-[13.5px]">افزودن از کاتالوگ</b>
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
          <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجوی عنوان در کاتالوگ…"
            aria-label="جست‌وجو برای افزودن به برگزیده‌ها"
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            dir="auto"
          />
        </div>
        {results.length > 0 && (
          <div className="mt-2.5 flex flex-col gap-1.5">
            {results.map((it) => (
              <button
                key={it.id}
                onClick={() => {
                  if (ids.length >= MAX_FEATURED) {
                    setMsg(`حداکثر ${faNum(MAX_FEATURED)} عنوان — اول یکی را حذف کن.`);
                    return;
                  }
                  setIds((s) => [...s, it.id]);
                  setQ("");
                }}
                className="flex items-center gap-2.5 rounded-xl bg-card px-3 py-2 text-right transition hover:border hover:border-accent/50"
              >
                <span className="w-[26px] shrink-0 overflow-hidden rounded-md">
                  <Poster src={it.poster} title={it.t} origin={it.origin} />
                </span>
                <b className="min-w-0 flex-1 truncate text-[12.5px]" dir="auto">{it.t}</b>
                <span className="shrink-0 text-[11px] text-faint">{it.year ? faNum(it.year) : ""}</span>
                <span className="shrink-0 rounded-lg bg-accent/15 px-2.5 py-1 text-[11.5px] font-bold text-accent">
                  <Plus size={13} aria-hidden className="ph" /> افزودن
                </span>
              </button>
            ))}
          </div>
        )}
        {q.trim() && results.length === 0 && (
          <p className="mt-2.5 text-[12px] text-faint">عنوانی با این جست‌وجو پیدا نشد.</p>
        )}
      </section>
    </div>
  );
}
