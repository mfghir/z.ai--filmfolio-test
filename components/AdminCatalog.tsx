"use client";

import { ImageIcon, MagnifyingGlass, Plus, TrashSimple, WarningCircle } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo, useRef, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import Poster from "@/components/Poster";
import TmdbPicker, { type TmdbImport } from "@/components/TmdbPicker"; // v6.20 — جست‌وجوی دقیق متادیتا
import { faNum, DEFAULT_GENRES, DEFAULT_ORIGINS, DEFAULT_TYPES } from "@/lib/constants";
import { uploadPosterFile } from "@/lib/db";
import { deleteCatalogEditRow, logAudit, upsertCatalogEditRow } from "@/lib/admin";
import { applyCatalogEdit, catalogBase, catalogEditOf, removeCatalogEdit, type AppUser } from "@/lib/storage";
import { diffItemFields } from "@/lib/activityDiff"; // v6.21 — برچسب فارسی تغییرات واقعی در حسابرسی
import type { Item } from "@/lib/types";

/* ============================================================================
   کاتالوگ فیلم‌ها (v6.19 — صفحهٔ تازه؛ §۴٫۳ spec پنل ادمین)
   کاتالوگ پایه (دیتاست IMDb داخل build) دست‌نخورده می‌ماند؛ ویرایش/افزودن/آرشیو
   ادمین در جدول catalog_edits (overlay دیتابیسی) ذخیره می‌شود و در boot روی
   کاتالوگ اعمال می‌شود — discover، جست‌وجو و لیست ادمین همگی همان را می‌بینند.
   · افزودن عنوان جدید (id از نوع admin-xxxx)
   · ویرایش اطلاعات + پوستر (آپلود به Supabase Storage یا data URL)
   · آرشیو/بازگردانی + برگرداندن به دادهٔ اصلی
   · تشخیص تکرار (عنوان+سال یکسان)
   همهٔ عمل‌ها در حسابرسی ثبت می‌شوند؛ RLS اجازهٔ نوشتن فقط به ادمین می‌دهد.
   ============================================================================ */

type FormState = {
  id: string | null; // null = عنوان جدید
  baseTitle: string; // برای پیام «ویرایشِ»
  tmdbRef: { id: number; kind: "movie" | "tv" } | null; // v6.21 — شناسهٔ منبع TMDB برای تطبیق دائمی رکورد
  data: {
    t: string;
    year: string;
    origin: string;
    type: string;
    genre: string;
    imdb: string;
    summary: string;
    poster: string;
  };
};

const PER_PAGE = 15;
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

const emptyForm = (): FormState => ({
  id: null,
  baseTitle: "",
  tmdbRef: null,
  data: { t: "", year: "", origin: "ko", type: "Cinema", genre: "", imdb: "", summary: "", poster: "" },
});

export default function AdminCatalog({ me }: { me: AppUser }) {
  const [tick, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [originF, setOriginF] = useState("all");
  const [statusF, setStatusF] = useState<"all" | "edited" | "archived" | "added" | "dups">("all");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<FormState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState<{ title: string; message: string; run: () => void } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tmdbOpen, setTmdbOpen] = useState(false); // v6.20 — انتخابگر TMDB

  /* v6.20 — ورود متادیتای انتخاب‌شدهٔ TMDB به فرم کاتالوگ؛ فیلدِ نبود در TMDB دست‌نخورده می‌ماند.
     v6.21 — شناسهٔ TMDB هم ذخیره می‌شود تا این ردیف کاتالوگ برای همیشه به همان فیلم گره بخورد. */
  const applyTmdb = (imp: TmdbImport) => {
    setForm((s) =>
      s
        ? {
            ...s,
            tmdbRef: imp.tmdbId && imp.tmdbKind ? { id: imp.tmdbId, kind: imp.tmdbKind } : s.tmdbRef,
            data: {
              ...s.data,
              t: s.data.t.trim() || imp.label.replace(/\s\(\d{4}\)$/, ""),
              poster: imp.poster ?? s.data.poster,
              summary: imp.summary || s.data.summary,
              year: imp.year ? String(imp.year) : s.data.year,
              imdb: imp.rating ?? s.data.imdb,
              genre: imp.genre ?? s.data.genre,
              origin: imp.origin ?? s.data.origin,
              type: imp.kindLabel ?? s.data.type,
            },
          }
        : s
    );
    setMsg(`از TMDB وارد شد: ${imp.label} ✔ — پیش از ذخیره بازبینی کن`);
    setTmdbOpen(false);
  };

  const items = useMemo(() => catalogBase(), [tick]);

  /* تشخیص تکرار: عنوان+سال یکسان (spec §۴٫۳) */
  const dupKeys = useMemo(() => {
    const seen = new Map<string, number>();
    for (const it of items) seen.set(`${norm(it.t)}|${it.year ?? ""}`, (seen.get(`${norm(it.t)}|${it.year ?? ""}`) ?? 0) + 1);
    return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k));
  }, [items]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((it) => {
      const e = catalogEditOf(it.id);
      if (originF !== "all" && it.origin !== originF) return false;
      if (statusF === "edited" && !e?.data) return false;
      if (statusF === "archived" && !e?.deleted) return false;
      if (statusF === "added" && !it.id.startsWith("admin-")) return false;
      if (statusF === "dups" && !dupKeys.has(`${norm(it.t)}|${it.year ?? ""}`)) return false;
      if (!query) return true;
      return it.t.toLowerCase().includes(query) || it.id.toLowerCase().includes(query) || String(it.year ?? "").includes(query);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, q, originF, statusF, tick]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  /* فرم ویرایش/افزودن */
  const openEdit = (it: Item) => {
    setMsg("");
    setForm({
      id: it.id,
      baseTitle: it.t,
      tmdbRef:
        it.tmdbId != null && (it.tmdbKind === "movie" || it.tmdbKind === "tv")
          ? { id: it.tmdbId, kind: it.tmdbKind }
          : null,
      data: {
        t: it.t,
        year: it.year != null ? String(it.year) : "",
        origin: it.origin || "ko",
        type: it.type || "Cinema",
        genre: it.genre ?? "",
        imdb: it.imdb != null ? String(it.imdb) : "",
        summary: it.summary ?? "",
        poster: it.poster ?? "",
      },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openNew = () => {
    setMsg("");
    setForm(emptyForm());
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const pickPoster = (f?: File) => {
    if (!f || !form) return;
    if (!f.type.startsWith("image/")) {
      setMsg("فایل انتخاب‌شده عکس نیست");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setMsg("حجم عکس حداکثر ۸ مگابایت");
      return;
    }
    void (async () => {
      /* اول آپلود به Storage (پایدار) — نشست ادمین لازم است؛ نبودنش data URL محلی */
      const url = await uploadPosterFile(f, f.type.split("/")[1] === "png" ? "png" : "jpg");
      if (url) {
        setForm((s) => (s ? { ...s, data: { ...s.data, poster: url } } : s));
        setMsg("پوستر آپلود شد — برای ثبت، ذخیره را بزن.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setForm((s) => (s ? { ...s, data: { ...s.data, poster: String(reader.result) } } : s));
        setMsg("پوستر به‌صورت محلی آماده شد — ذخیره را بزن. (آپلود به Storage ناموفق بود)");
      };
      reader.readAsDataURL(f);
    })();
  };

  const saveItem = () => {
    if (!form) return;
    const t = form.data.t.trim();
    if (t.length < 2) {
      setMsg("عنوان حداقل ۲ کاراکتر باشد");
      return;
    }
    const year = form.data.year.trim() ? Number(form.data.year) : null;
    if (year != null && (Number.isNaN(year) || year < 1890 || year > 2100)) {
      setMsg("سال معتبر نیست");
      return;
    }
    const imdb = form.data.imdb.trim() ? Number(form.data.imdb) : undefined;
    if (imdb != null && (Number.isNaN(imdb) || imdb < 0 || imdb > 10)) {
      setMsg("امتیاز IMDb بین ۰ تا ۱۰ است");
      return;
    }
    const isNew = !form.id;
    const id = form.id ?? `admin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    /* وصلهٔ overlay = ویرایش‌های قبلی overlay + فیلدهای فرم (+ شناسهٔ TMDB اگر انتخاب شده باشد) */
    const prevData = catalogEditOf(id)?.data ?? {};
    const data: Partial<Item> = {
      ...prevData,
      t,
      year,
      origin: form.data.origin,
      type: form.data.type,
      ...(form.data.genre ? { genre: form.data.genre } : {}),
      ...(imdb != null ? { imdb } : {}),
      summary: form.data.summary.trim() || null,
      poster: form.data.poster.trim() || null,
      ...(form.tmdbRef ? { tmdbId: form.tmdbRef.id, tmdbKind: form.tmdbRef.kind } : {}),
    };
    setBusy(true);
    void (async () => {
      const ok = await upsertCatalogEditRow(id, data as Record<string, unknown>, false, me.id);
      setBusy(false);
      if (!ok) {
        setMsg("ثبت در دیتابیس ناموفق بود — مهاجرت v6.19 اجرا شده است؟");
        return;
      }
      applyCatalogEdit(id, data, false);
      /* v6.21 — حسابرسی با برچسب فیلدهایی که واقعاً عوض شده‌اند:
         مقدار قبلیِ مؤثر = ردیف پایهٔ کاتالوگ + overlay قبلی (نه فقط overlay) */
      const base = catalogBase().find((b) => b.id === id) ?? null;
      const effOld: Partial<Item> | null = base ? { ...base, ...prevData } : null;
      const changed = isNew ? [] : diffItemFields(effOld, data);
      await logAudit({
        actor: me.id,
        actorName: me.name,
        action: isNew ? "catalog-add" : "catalog-edit",
        target: `${t} (${id})${changed.length ? ` — ${changed.join("، ")}` : ""}`,
        before: isNew ? null : effOld,
        after: data,
      });
      setForm(null);
      setMsg(isNew ? `«${t}» به کاتالوگ اضافه شد ✔` : `«${t}» ویرایش شد ✔`);
      setTick((x) => x + 1);
    })();
  };

  /* آرشیو — از کاتالوگ نمایشی حذف، داده حفظ */
  const archiveItem = (it: Item) => {
    setConfirm({
      title: "آرشیو عنوان",
      message: `«${it.t}» از کاتالوگ نمایشی حذف شود؟ (discover، جست‌وجو و لیست‌ها دیگر نشانش نمی‌دهند؛ داده و ردیف کاربران حفظ می‌شود و قابل بازیابی است)`,
      run: () => {
        void (async () => {
          const e = catalogEditOf(it.id);
          const ok = await upsertCatalogEditRow(it.id, (e?.data ?? null) as Record<string, unknown> | null, true, me.id);
          if (!ok) {
            setMsg("ثبت آرشیو ناموفق بود — مهاجرت v6.19 اجرا شده است؟");
            setConfirm(null);
            return;
          }
          applyCatalogEdit(it.id, (e?.data ?? null) as Partial<Item> | null, true);
          await logAudit({
            actor: me.id,
            actorName: me.name,
            action: "catalog-archive",
            target: `${it.t} (${it.id})`,
            before: { deleted: false },
            after: { deleted: true },
          });
          setConfirm(null);
          setMsg(`«${it.t}» آرشیو شد ✔`);
          setTick((x) => x + 1);
        })();
      },
    });
  };

  /* بازیابی از آرشیو */
  const unarchiveItem = (it: Item) => {
    void (async () => {
      const e = catalogEditOf(it.id);
      const ok = await upsertCatalogEditRow(it.id, (e?.data ?? null) as Record<string, unknown> | null, false, me.id);
      if (!ok) {
        setMsg("بازیابی ناموفق بود");
        return;
      }
      applyCatalogEdit(it.id, (e?.data ?? null) as Partial<Item> | null, false);
      await logAudit({
        actor: me.id,
        actorName: me.name,
        action: "catalog-restore",
        target: `${it.t} (${it.id})`,
        before: { deleted: true },
        after: { deleted: false },
      });
      setMsg(`«${it.t}» از آرشیو برگشت ✔`);
      setTick((x) => x + 1);
    })();
  };

  /* برگرداندن به دادهٔ اصلی کاتالوگ — حذف overlay */
  const resetItem = (it: Item) => {
    setConfirm({
      title: "برگرداندن به دادهٔ اصلی",
      message: `ویرایش‌های ادمین روی «${it.t}» پاک شود و عنوان به دادهٔ اصلی کاتالوگ برگردد؟`,
      run: () => {
        void (async () => {
          const ok = await deleteCatalogEditRow(it.id);
          if (!ok) {
            setMsg("حذف overlay ناموفق بود");
            setConfirm(null);
            return;
          }
          removeCatalogEdit(it.id);
          await logAudit({
            actor: me.id,
            actorName: me.name,
            action: "catalog-restore",
            target: `${it.t} (${it.id})`,
            before: catalogEditOf(it.id)?.data ?? null,
            after: "base",
          });
          setConfirm(null);
          setMsg(`«${it.t}» به دادهٔ اصلی برگشت ✔`);
          setTick((x) => x + 1);
        })();
      },
    });
  };

  const editCls =
    "w-full rounded-xl border border-line bg-panel px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-faint focus:border-accent";

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">
            کاتالوگ فیلم‌ها ({faNum(items.length)} عنوان)
          </h1>
          <p className="mt-1 text-[13px] text-mute">
            کاتالوگ پایه دست‌نخورده است؛ ویرایش‌های تو در لایهٔ overlay دیتابیس ذخیره و در boot اعمال می‌شود.
          </p>
        </div>
        <button
          onClick={openNew}
          className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110"
        >
          <Plus size={15} aria-hidden className="ph" /> افزودن عنوان
        </button>
      </div>

      {/* فرم افزودن/ویرایش */}
      {form && (
        <section className="mt-4 rounded-2xl border border-accent/40 bg-panel p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14.5px] font-extrabold">
              {form.id ? `ویرایش «${form.baseTitle}»` : "افزودن عنوان جدید"}
            </h2>
            {/* v6.20 — جست‌وجوی دقیق TMDB: انتخاب از لیست نتایج، ورود همهٔ فیلدها از یک شناسه */}
            <button
              onClick={() => setTmdbOpen(true)}
              className="rounded-xl border border-line bg-card px-3.5 py-2 text-[12.5px] font-bold text-mute transition hover:border-accent/60 hover:text-accent"
            >
              <MagnifyingGlass size={14} aria-hidden className="ph" /> جست‌وجو در TMDB
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 min-[620px]:grid-cols-2">
            <label className="text-[12.5px] text-mute">
              عنوان *
              <input dir="auto" value={form.data.t} onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, t: e.target.value } })} className={editCls} />
            </label>
            <label className="text-[12.5px] text-mute">
              سال (میلادی)
              <input dir="ltr" inputMode="numeric" value={form.data.year} onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, year: e.target.value } })} className={editCls} placeholder="مثلاً 2019" />
            </label>
            <label className="text-[12.5px] text-mute">
              دسته
              <select value={form.data.origin} onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, origin: e.target.value } })} className={editCls}>
                {DEFAULT_ORIGINS.map((o) => (
                  <option key={o.key} value={o.key}>{o.fa}</option>
                ))}
              </select>
            </label>
            <label className="text-[12.5px] text-mute">
              نوع
              <select value={form.data.type} onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, type: e.target.value } })} className={editCls}>
                {DEFAULT_TYPES.map((o) => (
                  <option key={o.key} value={o.key}>{o.fa}</option>
                ))}
              </select>
            </label>
            <label className="text-[12.5px] text-mute">
              ژانر
              <select value={form.data.genre} onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, genre: e.target.value } })} className={editCls}>
                <option value="">— بدون ژانر —</option>
                {DEFAULT_GENRES.map((o) => (
                  <option key={o.key} value={o.key}>{o.fa}</option>
                ))}
              </select>
            </label>
            <label className="text-[12.5px] text-mute">
              امتیاز IMDb (۰ تا ۱۰)
              <input dir="ltr" inputMode="decimal" value={form.data.imdb} onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, imdb: e.target.value } })} className={editCls} placeholder="مثلاً 8.5" />
            </label>
            <label className="text-[12.5px] text-mute min-[620px]:col-span-2">
              خلاصهٔ داستان
              <textarea dir="auto" rows={3} value={form.data.summary} onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, summary: e.target.value } })} className={`${editCls} resize-y`} />
            </label>
            <div className="text-[12.5px] text-mute">
              پوستر
              <div className="mt-1 flex items-center gap-3">
                <div className="w-[46px] shrink-0 overflow-hidden rounded-lg border border-line">
                  <Poster src={form.data.poster || null} title={form.data.t || "?"} origin={form.data.origin} />
                </div>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="rounded-lg border border-line bg-card px-3 py-2 text-[12px] text-mute transition hover:border-accent/60 hover:text-accent"
                >
                  <ImageIcon size={14} aria-hidden className="ph" /> آپلود پوستر
                </button>
                <input
                  dir="ltr"
                  value={form.data.poster}
                  onChange={(e) => setForm((s) => s && { ...s, data: { ...s.data, poster: e.target.value } })}
                  placeholder="یا URL پوستر…"
                  className={`${editCls} min-w-0 flex-1`}
                />
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickPoster(e.target.files?.[0]); e.target.value = ""; }} />
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              onClick={saveItem}
              disabled={busy}
              className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? "در حال ثبت…" : "ذخیره در دیتابیس"}
            </button>
            <button onClick={() => setForm(null)} className="rounded-xl border border-line bg-card px-4 py-2.5 text-[13px] text-mute transition hover:border-accent">
              انصراف
            </button>
            {msg && <p className="text-[12px] text-success">{msg}</p>}
          </div>
        </section>
      )}

      {/* ابزار فیلتر */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
          <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="جست‌وجو در عنوان یا آی‌دی…"
            aria-label="جست‌وجوی کاتالوگ"
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            dir="auto"
          />
        </div>
        <select value={originF} onChange={(e) => { setOriginF(e.target.value); setPage(1); }} className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute" aria-label="فیلتر دسته">
          <option value="all">همهٔ دسته‌ها</option>
          {DEFAULT_ORIGINS.map((o) => (
            <option key={o.key} value={o.key}>{o.fa}</option>
          ))}
        </select>
        <select value={statusF} onChange={(e) => { setStatusF(e.target.value as typeof statusF); setPage(1); }} className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute" aria-label="فیلتر وضعیت">
          <option value="all">همه</option>
          <option value="edited">ویرایش‌شده</option>
          <option value="added">افزودهٔ ادمین</option>
          <option value="archived">آرشیوشده</option>
          <option value="dups">احتمال تکرار</option>
        </select>
      </div>
      {msg && !form && <p className="mt-2 text-[12px] text-success">{msg}</p>}

      {/* جدول کاتالوگ */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line" style={{ WebkitOverflowScrolling: "touch" }}>
        <table className="w-full min-w-[760px] border-collapse text-[13px]">
          <thead>
            <tr className="bg-card text-mute">
              <th className="px-3 py-3 text-right font-bold">عنوان</th>
              <th className="px-3 py-3 text-center font-bold">سال</th>
              <th className="px-3 py-3 text-right font-bold">دسته / نوع</th>
              <th className="px-3 py-3 text-center font-bold">IMDb</th>
              <th className="px-3 py-3 text-right font-bold">وضعیت</th>
              <th className="px-3 py-3 text-center font-bold">اقدام‌ها</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((it) => {
              const e = catalogEditOf(it.id);
              const isDup = dupKeys.has(`${norm(it.t)}|${it.year ?? ""}`);
              return (
                <tr key={it.id} className={`border-t border-line/70 ${e?.deleted ? "opacity-50" : ""}`}>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-2.5">
                      <div className="w-[30px] shrink-0 overflow-hidden rounded-md">
                        <Poster src={it.poster} title={it.t} origin={it.origin} />
                      </div>
                      <span className="min-w-0">
                        <b className="block truncate" dir="auto">{it.t}</b>
                        <span className="text-[10.5px] text-faint" dir="ltr">{it.id}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center text-mute">{it.year ? faNum(it.year) : "—"}</td>
                  <td className="px-3 py-2.5 text-mute">
                    {it.origin ? it.origin : "—"} / {it.type ? it.type : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-center">{it.imdb != null ? faNum(String(it.imdb)) : "—"}</td>
                  <td className="px-3 py-2.5">
                    <span className="flex flex-wrap gap-1">
                      {e?.deleted && <span className="rounded-full bg-danger/12 px-2 py-0.5 text-[10px] font-bold text-danger-soft">آرشیو</span>}
                      {!e?.deleted && e?.data && <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-accent">ویرایش‌شده</span>}
                      {it.id.startsWith("admin-") && <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">افزودهٔ ادمین</span>}
                      {isDup && !e?.deleted && (
                        <span className="rounded-full bg-warn/12 px-2 py-0.5 text-[10px] font-bold text-warn" title="عنوان+سال مشترک با ردیف دیگر">
                          <WarningCircle size={11} aria-hidden className="ph" /> تکرار؟
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {!e?.deleted && (
                        <button onClick={() => openEdit(it)} className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-mute transition hover:border-accent/60 hover:text-accent">
                          ویرایش
                        </button>
                      )}
                      {!e?.deleted && (
                        <button onClick={() => archiveItem(it)} className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-warn transition hover:border-warn">
                          آرشیو
                        </button>
                      )}
                      {e?.deleted && (
                        <button onClick={() => unarchiveItem(it)} className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-success transition hover:border-success">
                          بازیابی
                        </button>
                      )}
                      {e?.data && !e.deleted && (
                        <button
                          onClick={() => resetItem(it)}
                          className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-danger-soft transition hover:border-danger"
                          title="حذف ویرایش‌های ادمین و برگشت به دادهٔ اصلی"
                        >
                          <TrashSimple size={13} aria-hidden className="ph" /> اصل
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[13px] text-mute">عنوانی با این فیلترها پیدا نشد.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* صفحه‌بندی */}
      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2 text-[12.5px]">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="rounded-lg border border-line px-3 py-1.5 text-mute transition enabled:hover:border-accent/60 disabled:opacity-40">
            قبلی
          </button>
          <span className="text-mute">صفحهٔ {faNum(safePage)} از {faNum(totalPages)} — {faNum(filtered.length)} نتیجه</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="rounded-lg border border-line px-3 py-1.5 text-mute transition enabled:hover:border-accent/60 disabled:opacity-40">
            بعدی
          </button>
        </div>
      )}

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title ?? ""}
        message={confirm?.message ?? ""}
        confirmLabel="بله، انجام شود"
        danger
        onConfirm={() => confirm?.run()}
        onCancel={() => setConfirm(null)}
      />
      {tmdbOpen && (
        <TmdbPicker
          current={{
            t: form?.data.t ?? "",
            year: form?.data.year ?? "",
            origin: form?.data.origin ?? "",
            genre: form?.data.genre ?? "",
            summary: form?.data.summary ?? "",
            poster: form?.data.poster ?? null,
            trailer: "",
            rating: form?.data.imdb ?? "",
            type: form?.data.type ?? "",
          }}
          onClose={() => setTmdbOpen(false)}
          onPick={applyTmdb}
        />
      )}
    </div>
  );
}
