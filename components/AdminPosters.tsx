"use client";

/* ============================================================================
   v6.22 — مدیریت پوسترها (Poster Manager) — صفحهٔ ادمین #/site-posters
   جریان دستیِ یافتن و آپلود پوستر برای هر عنوان کاتالوگ، با همان معماری فعلی:
   · «جست‌وجو در Google Images»: پرس‌وجو از عنوان/سال/کشور/نوع (و عنوان اصلیِ TMDB
     اگر شناسهٔ TMDB داشته باشد) ساخته می‌شود، ادمین می‌تواند ویرایشش کند و با یک
     کلیک نتایج در تب جدید باز می‌شود — بدون هیچ API یا کلید اضافه.
   · آپلود دستی: انتخاب فایل → پیش‌نمایش + ابعاد و نسبت → تأیید ادمین → آپلود به
     همان باکت public «media» (uploadPosterFile فعلی) → ذخیرهٔ URL در overlay
     کاتالوگ (catalog_edits) → همهٔ صفحات عمومی همان را نشان می‌دهند.
   · هیچ برش خودکاری انجام نمی‌شود؛ فایل‌های JPG/JPEG/PNG/WebP با پیام‌های واضح.
   · وضعیت هر عنوان: بدون پوستر / خراب / در انتظار بررسی / تأییدشده — با فیلتر،
     جست‌وجوی عنوان و فیلتر دسته/نوع + نوار پیشرفت و گزارش همین نشست.
   · پوسترهای سالم قبلی دست‌نخورده می‌مانند؛ فقط ردیفِ هدف در overlay عوض می‌شود.
   ============================================================================ */

import {
  ArrowClockwise,
  ArrowSquareOut,
  CheckCircle,
  CircleNotch,
  ImageSquare,
  MagnifyingGlass,
  UploadSimple,
  WarningCircle,
  X,
} from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useRef, useState } from "react";
import Poster from "@/components/Poster";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { faNum, DEFAULT_ORIGINS, DEFAULT_TYPES } from "@/lib/constants";
import { supabase, uploadPosterFile } from "@/lib/db";
import { logAudit, upsertCatalogEditRow } from "@/lib/admin";
import { applyCatalogEdit, catalogBase, catalogEditOf, type AppUser } from "@/lib/storage";
import { LOCAL_POSTER_IDS } from "@/lib/posterManifest";
import { fetchTmdbDetails, tmdbConfigured } from "@/lib/tmdb";
import { normText } from "@/lib/utils";
import {
  googleImagesQuery,
  googleImagesVariants,
  inspectImageFile,
  isPosterishRatio,
  openGoogleImages,
  posterFilterOf,
  posterRowOf,
  ratioText,
  withStorageSet,
  type PosterFilterKey,
  type PosterRow,
} from "@/lib/posterAdmin";
import type { Item } from "@/lib/types";

const PER_PAGE = 15;

type FilterStatus = "all" | PosterFilterKey;

type PickedFile = { file: File; url: string; w: number; h: number; ext: string };

type ModalState = {
  item: Item;
  row: PosterRow;
  query: string;
  variants: { label: string; q: string }[];
  nativeTitle: string | null;
  nativeLoading: boolean;
  file: PickedFile | null;
  fileError: string;
  urlDraft: string;
  urlPreview: string | null;
  busy: boolean;
  msg: string;
};

type SessionLogEntry = { ts: number; title: string; kind: "upload" | "url" | "approve" };

const STATUS_FA: Record<PosterFilterKey, string> = {
  missing: "بدون پوستر",
  broken: "پوستر خراب",
  pending: "در انتظار بررسی",
  approved: "تأییدشده",
};

export default function AdminPosters({ me }: { me: AppUser }) {
  const [tick, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [originF, setOriginF] = useState("all");
  const [typeF, setTypeF] = useState("all");
  const [statusF, setStatusF] = useState<FilterStatus>("all");
  const [page, setPage] = useState(1);

  /* فهرست واقعی فایل‌های پوستر در باکت «media» — تشخیص دقیقِ «خراب»؛
     در نبود env (توسعهٔ محلی) مانیفست محلی جایگزین می‌شود */
  const [storageSet, setStorageSet] = useState<ReadonlySet<string> | null>(null);
  const [setSource, setSetSource] = useState<"storage" | "manifest" | null>(null);
  const [setLoading, setSetLoading] = useState(true);

  /* گزارش همین نشست — «پیشرفت به‌روزرسانی‌های انجام‌شده» */
  const [sessionLog, setSessionLog] = useState<SessionLogEntry[]>([]);

  const [modal, setModal] = useState<ModalState | null>(null);
  const objectUrls = useRef<string[]>([]);

  /* ---------- خواندن فهرست پوسترهای موجود در Storage (یا مانیفست محلی) ---------- */
  const loadSet = async () => {
    setSetLoading(true);
    try {
      const ids = new Set<string>();
      let offset = 0;
      for (;;) {
        const { data, error } = await supabase.storage.from("media").list("posters", { limit: 1000, offset });
        if (error) throw new Error(error.message);
        for (const f of data ?? []) if (/\.(jpe?g|png|webp)$/i.test(f.name)) ids.add(f.name.replace(/\.[^.]+$/, ""));
        if ((data?.length ?? 0) < 1000 || offset >= 5000) break;
        offset += 1000;
      }
      setStorageSet(ids);
      setSetSource("storage");
    } catch {
      /* env تنظیم نیست یا باکت در دسترس نیست — مانیفست محلی حقیقتِ محلی را می‌گوید */
      setStorageSet(new Set(LOCAL_POSTER_IDS));
      setSetSource("manifest");
    } finally {
      setSetLoading(false);
    }
  };

  useEffect(() => {
    void loadSet();
    return () => {
      for (const u of objectUrls.current) URL.revokeObjectURL(u);
      objectUrls.current = [];
    };
  }, []);

  const items = useMemo(() => catalogBase().filter((it) => !catalogEditOf(it.id)?.deleted), [tick]);

  /* وضعیت هر عنوان — با فهرست زندهٔ Storage */
  const rows = useMemo(
    () => new Map(items.map((it) => [it.id, withStorageSet(posterRowOf(it), storageSet)])),
    [items, storageSet]
  );

  /* آمار کل برای نوار پیشرفت */
  const stats = useMemo(() => {
    const c: Record<PosterFilterKey, number> = { missing: 0, broken: 0, pending: 0, approved: 0 };
    for (const it of items) c[posterFilterOf(rows.get(it.id) as PosterRow)]++;
    return c;
  }, [items, rows]);

  /* فیلتر + جست‌وجو */
  const filtered = useMemo(() => {
    const query = normText(q);
    return items.filter((it) => {
      const row = rows.get(it.id) as PosterRow;
      if (statusF !== "all" && posterFilterOf(row) !== statusF) return false;
      if (originF !== "all" && it.origin !== originF) return false;
      if (typeF !== "all" && it.type !== typeF) return false;
      if (!query) return true;
      return (
        normText(it.t).includes(query) ||
        it.id.toLowerCase().includes(query) ||
        String(it.year ?? "").includes(query)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, rows, q, originF, typeF, statusF, tick]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const total = items.length;
  const pct = total ? Math.round(((total - stats.missing - stats.broken - stats.pending) / total) * 100) : 0;

  /* ---------- ثبت overlay پوستر در catalog_edits (+ حسابرسی) ---------- */
  const savePosterOverlay = async (
    it: Item,
    patch: { poster: string; posterSource: string; posterStatus: "pending" | "approved" }
  ): Promise<boolean> => {
    const prev = (catalogEditOf(it.id)?.data ?? {}) as Partial<Item>;
    const data = {
      ...prev,
      poster: patch.poster,
      posterSource: patch.posterSource,
      posterStatus: patch.posterStatus,
      posterUpdatedAt: new Date().toISOString(),
    };
    const ok = await upsertCatalogEditRow(it.id, data as Record<string, unknown>, false, me.id);
    if (!ok) return false;
    applyCatalogEdit(it.id, data as Partial<Item>, false);
    await logAudit({
      actor: me.id,
      actorName: me.name,
      action: "poster-upload",
      target: `${it.t} (${it.id})`,
      before: { poster: it.poster ?? null },
      after: { poster: patch.poster, source: patch.posterSource, status: patch.posterStatus },
    });
    return true;
  };

  const pushLog = (title: string, kind: SessionLogEntry["kind"]) =>
    setSessionLog((l) => [{ ts: Date.now(), title, kind }, ...l].slice(0, 40));

  /* ---------- تأیید سریع «در انتظار بررسی» از خود جدول ---------- */
  const approveRow = (it: Item, row: PosterRow) => {
    void (async () => {
      const ok = await savePosterOverlay(it, {
        poster: it.poster ?? "",
        posterSource: row.source ?? "url",
        posterStatus: "approved",
      });
      if (!ok) return;
      pushLog(it.t, "approve");
      setTick((x) => x + 1);
    })();
  };

  /* ---------- باز کردن مودال جریان پوستر برای یک عنوان ---------- */
  const trackUrl = (u: string) => {
    objectUrls.current.push(u);
    return u;
  };

  const openModal = (it: Item) => {
    const row = rows.get(it.id) as PosterRow;
    setModal({
      item: it,
      row,
      query: googleImagesQuery(it),
      variants: googleImagesVariants(it),
      nativeTitle: null,
      nativeLoading: it.tmdbId != null && (it.tmdbKind === "movie" || it.tmdbKind === "tv") && tmdbConfigured(),
      file: null,
      fileError: "",
      urlDraft: "",
      urlPreview: null,
      busy: false,
      msg: "",
    });
    /* عنوان اصلی/بومی از TMDB — فقط وقتی این رکورد شناسهٔ TMDB دارد؛ نبود کلید یا خطا → بی‌صدا رد می‌شود */
    if (it.tmdbId != null && (it.tmdbKind === "movie" || it.tmdbKind === "tv") && tmdbConfigured()) {
      void fetchTmdbDetails(it.tmdbKind, it.tmdbId)
        .then((d) => {
          setModal((s) =>
            s && s.item.id === it.id
              ? {
                  ...s,
                  nativeTitle: d.originalTitle || null,
                  nativeLoading: false,
                  variants: googleImagesVariants(s.item, d.originalTitle || null),
                }
              : s
          );
        })
        .catch(() => setModal((s) => (s && s.item.id === it.id ? { ...s, nativeLoading: false } : s)));
    }
  };

  const closeModal = () => {
    if (modal?.file) URL.revokeObjectURL(modal.file.url);
    setModal(null);
  };

  /* ---------- انتخاب و اعتبارسنجی فایل ---------- */
  const pickFile = (f?: File) => {
    if (!f || !modal) return;
    void (async () => {
      const r = await inspectImageFile(f);
      if (!r.ok) {
        setModal((s) => (s ? { ...s, file: null, fileError: r.error } : s));
        return;
      }
      setModal((s) => {
        if (!s) return s;
        if (s.file) URL.revokeObjectURL(s.file.url);
        return { ...s, file: { file: f, url: trackUrl(URL.createObjectURL(f)), w: r.w, h: r.h, ext: r.ext }, fileError: "", msg: "" };
      });
    })();
  };

  /* ---------- ذخیره: فایل آپلودی → Storage → overlay (تأییدشده) ---------- */
  const saveUpload = () => {
    if (!modal?.file || modal.busy) return;
    const picked = modal.file; // پیش از await جدا می‌شود تا TypeScript و مرورگر هر دو مطمئن بمانند
    const target = modal.item;
    setModal((s) => (s ? { ...s, busy: true, msg: "" } : s));
    void (async () => {
      const url = await uploadPosterFile(picked.file, picked.ext);
      if (!url) {
        setModal((s) => (s ? { ...s, busy: false, msg: "آپلود به Supabase Storage ناموفق بود — نشست ادمین قطع نشده؟ دوباره تلاش کن." } : s));
        return;
      }
      const ok = await savePosterOverlay(target, { poster: url, posterSource: "google-search", posterStatus: "approved" });
      if (!ok) {
        setModal((s) => (s ? { ...s, busy: false, msg: "ثبت در دیتابیس ناموفق بود — مهاجرت v6.19 (catalog_edits) اجرا شده است؟" } : s));
        return;
      }
      pushLog(target.t, "upload");
      closeModal();
      setTick((x) => x + 1);
    })();
  };

  /* ---------- ذخیره: URL دستی → overlay (در انتظار بررسی) ---------- */
  const saveUrlDraft = () => {
    if (!modal || modal.busy) return;
    const u = modal.urlDraft.trim();
    if (!/^https?:\/\/\S+$/i.test(u)) {
      setModal((s) => (s ? { ...s, msg: "نشانی معتبر نیست — باید با http:// یا https:// شروع شود." } : s));
      return;
    }
    setModal((s) => (s ? { ...s, busy: true, msg: "" } : s));
    void (async () => {
      const ok = await savePosterOverlay(modal.item, { poster: u, posterSource: "url", posterStatus: "pending" });
      if (!ok) {
        setModal((s) => (s ? { ...s, busy: false, msg: "ثبت در دیتابیس ناموفق بود." } : s));
        return;
      }
      pushLog(modal.item.t, "url");
      closeModal();
      setTick((x) => x + 1);
    })();
  };

  const inpCls =
    "w-full rounded-xl border border-line bg-panel px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-faint focus:border-accent";
  const btnGhost =
    "rounded-xl border border-line bg-card px-3.5 py-2 text-[12.5px] font-bold text-mute transition hover:border-accent/60 hover:text-accent disabled:opacity-50";

  const filterChip = (key: FilterStatus, label: string, count: number, tone: string) => (
    <button
      key={key}
      onClick={() => {
        setStatusF(statusF === key ? "all" : key);
        setPage(1);
      }}
      className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition ${
        statusF === key ? tone : "border-line bg-card text-mute hover:border-accent/60"
      }`}
    >
      {label} <span className="text-faint">({faNum(count)})</span>
    </button>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">
            مدیریت پوسترها
          </h1>
          <p className="mt-1 text-[13px] text-mute">
            یافتن دستی پوستر در گوگل → دانلود → آپلود و تأیید. ذخیره در همان باکت «media» و overlay کاتالوگ؛ پوسترهای سالم قبلی دست‌نخورده می‌مانند.
          </p>
        </div>
        <button onClick={() => void loadSet()} className={btnGhost} title="خواندن دوبارهٔ فهرست پوسترهای Storage">
          <ArrowClockwise size={14} aria-hidden className="ph" /> بازبینی وضعیت فایل‌ها
        </button>
      </div>

      {/* نوار پیشرفت + شمار وضعیت‌ها */}
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <b className="text-[13.5px]">
            پیشرفت پوسترها: {faNum(total - stats.missing - stats.broken - stats.pending)} از {faNum(total)} عنوان سالم
          </b>
          <span className="text-[12px] text-mute">{faNum(pct)}٪</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-card">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {filterChip("missing", "بدون پوستر", stats.missing, "border-warn/60 bg-warn/12 text-warn")}
          {filterChip("broken", "پوستر خراب", stats.broken, "border-danger/60 bg-danger/12 text-danger-soft")}
          {filterChip("pending", "در انتظار بررسی", stats.pending, "border-accent/60 bg-accent/12 text-accent")}
          {filterChip("approved", "تأییدشده", stats.approved, "border-success/60 bg-success/12 text-success")}
          {setLoading && (
            <span className="flex items-center gap-1.5 text-[11.5px] text-faint">
              <CircleNotch size={13} aria-hidden className="ph animate-spin" /> در حال خواندن فهرست پوسترهای Storage…
            </span>
          )}
          {!setLoading && setSource && (
            <span className="text-[11.5px] text-faint">
              سلامت فایل‌ها بر اساس {setSource === "storage" ? "فهرست زندهٔ Supabase Storage" : "مانیفست محلی (public/posters)"} — {faNum(storageSet?.size ?? 0)} فایل
            </span>
          )}
        </div>
      </section>

      {/* ابزار جست‌وجو و فیلتر */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
          <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="جست‌وجو در عنوان، آی‌دی یا سال…"
            aria-label="جست‌وجوی پوسترها"
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            dir="auto"
          />
        </div>
        <select value={originF} onChange={(e) => { setOriginF(e.target.value); setPage(1); }} className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute" aria-label="فیلتر دسته (کشور)">
          <option value="all">همهٔ دسته‌ها</option>
          {DEFAULT_ORIGINS.map((o) => (
            <option key={o.key} value={o.key}>{o.fa}</option>
          ))}
        </select>
        <select value={typeF} onChange={(e) => { setTypeF(e.target.value); setPage(1); }} className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute" aria-label="فیلتر نوع">
          <option value="all">همهٔ نوع‌ها</option>
          {DEFAULT_TYPES.map((o) => (
            <option key={o.key} value={o.key}>{o.fa}</option>
          ))}
        </select>
        <select value={statusF} onChange={(e) => { setStatusF(e.target.value as FilterStatus); setPage(1); }} className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute" aria-label="فیلتر وضعیت پوستر">
          <option value="all">همهٔ وضعیت‌ها</option>
          <option value="missing">بدون پوستر</option>
          <option value="broken">پوستر خراب</option>
          <option value="pending">در انتظار بررسی</option>
          <option value="approved">تأییدشده</option>
        </select>
      </div>
      <p className="mt-2 text-[12px] text-mute">{faNum(filtered.length)} عنوان با این فیلترها — {faNum(filtered.filter((it) => posterFilterOf(rows.get(it.id) as PosterRow) !== "approved").length)} عنوان هنوز پوستر آماده ندارد.</p>

      {/* جدول */}
      <div className="mt-3 overflow-x-auto rounded-2xl border border-line" style={{ WebkitOverflowScrolling: "touch" }}>
        <table className="w-full min-w-[820px] border-collapse text-[13px]">
          <thead>
            <tr className="bg-card text-mute">
              <th className="px-3 py-3 text-right font-bold">عنوان</th>
              <th className="px-3 py-3 text-center font-bold">سال</th>
              <th className="px-3 py-3 text-right font-bold">دسته / نوع</th>
              <th className="px-3 py-3 text-right font-bold">وضعیت پوستر</th>
              <th className="px-3 py-3 text-center font-bold">اقدام‌ها</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((it) => {
              const row = rows.get(it.id) as PosterRow;
              const fKey = posterFilterOf(row);
              return (
                <tr key={it.id} className="border-t border-line/70">
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-2.5">
                      <div className="w-[34px] shrink-0 overflow-hidden rounded-md">
                        <Poster src={it.poster} title={it.t} origin={it.origin} />
                      </div>
                      <span className="min-w-0">
                        <b className="block truncate" dir="auto">{it.t}</b>
                        <span className="text-[10.5px] text-faint" dir="ltr">{it.id}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center text-mute">{it.year ? faNum(it.year) : "—"}</td>
                  <td className="px-3 py-2.5 text-mute">{it.origin || "—"} / {it.type || "—"}</td>
                  <td className="px-3 py-2.5">
                    <span className="flex flex-wrap gap-1">
                      <StatusBadges row={row} fKey={fKey} />
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        onClick={() => openModal(it)}
                        className="rounded-lg border border-accent/50 bg-accent/10 px-2.5 py-1.5 text-[12px] font-bold text-accent transition hover:bg-accent/20"
                      >
                        <ImageSquare size={13} aria-hidden className="ph" /> جست‌وجو و آپلود پوستر
                      </button>
                      <button
                        onClick={() => openGoogleImages(googleImagesQuery(it))}
                        className="rounded-lg border border-line px-2 py-1.5 text-[12px] text-mute transition hover:border-accent/60 hover:text-accent"
                        title="بازکردن مستقیم نتایج Google Images در تب جدید"
                        aria-label="جست‌وجوی Google Images در تب جدید"
                      >
                        <ArrowSquareOut size={13} aria-hidden className="ph" />
                      </button>
                      {row.review === "pending" && (
                        <button
                          onClick={() => approveRow(it, row)}
                          className="rounded-lg border border-success/50 px-2.5 py-1.5 text-[12px] font-bold text-success transition hover:bg-success/10"
                          title="تأیید پوسترِ در انتظار بررسی"
                        >
                          <CheckCircle size={13} aria-hidden className="ph" /> تأیید
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[13px] text-mute">عنوانی با این فیلترها پیدا نشد — عالی! همهٔ ردیف‌های این فیلتر کامل‌اند.</td>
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
          <span className="text-mute">صفحهٔ {faNum(safePage)} از {faNum(totalPages)}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="rounded-lg border border-line px-3 py-1.5 text-mute transition enabled:hover:border-accent/60 disabled:opacity-40">
            بعدی
          </button>
        </div>
      )}

      {/* گزارش همین نشست — پیشرفتِ به‌روزرسانی‌های انجام‌شده */}
      {sessionLog.length > 0 && (
        <section className="mt-4 rounded-2xl border border-success/30 bg-success/5 p-4">
          <b className="text-[13px] text-success">
            <CheckCircle size={14} aria-hidden className="ph" /> این نشست: {faNum(sessionLog.length)} به‌روزرسانی پوستر ثبت شد
          </b>
          <ul className="mt-2 space-y-1 text-[12px] text-mute">
            {sessionLog.slice(0, 8).map((l) => (
              <li key={l.ts} className="flex items-center justify-between gap-2">
                <span dir="auto">✔ {l.title}</span>
                <span className="text-faint">
                  {l.kind === "upload" ? "آپلود فایل" : l.kind === "url" ? "نشانی دستی" : "تأیید"} ·{" "}
                  {new Date(l.ts).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---------- مودال جریان پوستر یک عنوان ---------- */}
      {modal && (
        <Dialog open onOpenChange={(o) => { if (!o) closeModal(); }}>
          <DialogContent className="w-[min(96vw,720px)]">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle className="flex items-center gap-2">
                <ImageSquare size={16} aria-hidden className="ph text-accent" /> پوستر «{modal.item.t}»
              </DialogTitle>
              <DialogCloseX onClose={closeModal} />
            </div>

            {/* وضعیت فعلی + پیش‌نمایش کنار عنوان */}
            <div className="mt-2 flex items-start gap-3 rounded-2xl border border-line bg-card p-3">
              <div className="w-[70px] shrink-0 overflow-hidden rounded-xl">
                {modal.file ? (
                  <img src={modal.file.url} alt="پیش‌نمایش فایل انتخابی" className="aspect-2/3 w-full object-cover" />
                ) : modal.urlPreview ? (
                  <img src={normImgUrl(modal.urlPreview)} alt="پیش‌نمایش نشانی" className="aspect-2/3 w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <Poster src={modal.item.poster} title={modal.item.t} origin={modal.item.origin} />
                )}
              </div>
              <div className="min-w-0 flex-1 text-[12px] leading-6 text-mute">
                <b className="text-[13px] text-ink" dir="auto">{modal.item.t}</b>
                <span className="block">
                  {modal.item.year ? faNum(modal.item.year) : "—"} · {modal.item.origin || "—"} / {modal.item.type || "—"} ·{" "}
                  <span dir="ltr" className="text-faint">{modal.item.id}</span>
                </span>
                <span className="mt-1 block">
                  وضعیت فعلی: <StatusBadges row={modal.row} fKey={posterFilterOf(modal.row)} />
                </span>
                {modal.row.updatedAt && (
                  <span className="block text-faint">
                    آخرین به‌روزرسانی پوستر: {new Date(modal.row.updatedAt).toLocaleDateString("fa-IR")}
                    {modal.row.source ? ` — منبع: ${modal.row.source}` : ""}
                  </span>
                )}
              </div>
            </div>

            {/* ۱) جست‌وجوی Google Images — پرس‌وجوی قابل ویرایش */}
            <section className="mt-3 rounded-2xl border border-line bg-card p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-[13px]">۱) یافتن پوستر در Google Images</b>
                {modal.nativeLoading && (
                  <span className="flex items-center gap-1.5 text-[11.5px] text-faint">
                    <CircleNotch size={12} aria-hidden className="ph animate-spin" /> گرفتن عنوان اصلی از TMDB…
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11.5px] leading-6 text-faint">
                پرس‌وجو از عنوان و سال و کشور و نوع ساخته می‌شود{modal.nativeTitle ? " (با عنوان اصلی TMDB)" : ""} — می‌توانی متنش را ویرایش کنی، بعد تبِ نتایج باز می‌شود. پوستر دلخواه را از همان‌جا دانلود کن.
              </p>
              {modal.variants.length > 1 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {modal.variants.map((v) => (
                    <button
                      key={v.label}
                      onClick={() => setModal((s) => (s ? { ...s, query: v.q } : s))}
                      className="rounded-full border border-line bg-panel px-2.5 py-1 text-[11px] text-mute transition hover:border-accent/60 hover:text-accent"
                      title={v.q}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  dir="ltr"
                  value={modal.query}
                  onChange={(e) => setModal((s) => (s ? { ...s, query: e.target.value } : s))}
                  className={`${inpCls} min-w-[220px] flex-1`}
                  aria-label="پرس‌وجوی جست‌وجوی تصاویر گوگل (قابل ویرایش)"
                />
                <button
                  onClick={() => openGoogleImages(modal.query)}
                  className="rounded-xl bg-accent px-4 py-2.5 text-[12.5px] font-bold text-accent-ink transition hover:brightness-110"
                  title="بازکردن نتایج در تب جدید مرورگر"
                >
                  <MagnifyingGlass size={14} aria-hidden className="ph" /> جست‌وجو در Google Images ↗
                </button>
              </div>
            </section>

            {/* ۲) آپلود فایل دانلودشده — پیش‌نمایش، ابعاد، نسبت؛ بدون برش */}
            <section className="mt-3 rounded-2xl border border-line bg-card p-3.5">
              <b className="text-[13px]">۲) آپلود پوستر دانلودشده (JPG، JPEG، PNG یا WebP — حداکثر ۸ مگابایت)</b>
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  pickFile(e.dataTransfer.files?.[0]);
                }}
                className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line px-4 py-5 text-center transition hover:border-accent/60"
              >
                <UploadSimple size={20} aria-hidden className="ph text-faint" />
                <span className="text-[12.5px] text-mute">فایل را این‌جا بکش و رها کن، یا کلیک کن و از رایانه انتخاب کن</span>
                <span className="text-[11px] text-faint">پیش‌نمایش و ابعاد پیش از ذخیره نشان داده می‌شود — هیچ برش خودکاری انجام نمی‌شود</span>
                <input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" hidden onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>

              {modal.fileError && (
                <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-danger/40 bg-danger/8 px-3 py-2 text-[12px] leading-6 text-danger-soft">
                  <WarningCircle size={14} aria-hidden className="ph shrink-0" /> {modal.fileError}
                </p>
              )}

              {modal.file && (
                <div className="mt-3 flex items-start gap-3 rounded-xl border border-accent/40 bg-panel p-3">
                  <img src={modal.file.url} alt="پیش‌نمایش پوستر انتخابی" className="h-[120px] w-[80px] shrink-0 rounded-lg border border-line object-contain" />
                  <div className="min-w-0 flex-1 text-[12px] leading-6 text-mute">
                    <b className="block text-ink" dir="ltr">{modal.file.file.name}</b>
                    <span className="block">
                      ابعاد: <b dir="ltr">{faNum(modal.file.w)}×{faNum(modal.file.h)}</b> پیکسل · نسبت:{" "}
                      <b dir="ltr">{ratioText(modal.file.w, modal.file.h)}</b>
                    </span>
                    <span className="block">حجم: {(modal.file.file.size / 1024).toFixed(0)} کیلوبایت</span>
                    {!isPosterishRatio(modal.file.w, modal.file.h) && (
                      <span className="mt-1 block text-warn">
                        <WarningCircle size={12} aria-hidden className="ph" /> نسبت این تصویر شبیه پوستر (نزدیک ۲:۳) نیست — اگر مطمئنی، ذخیره کن؛ برش نمی‌شود.
                      </span>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button onClick={saveUpload} disabled={modal.busy} className="rounded-xl bg-accent px-4 py-2 text-[12.5px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50">
                        {modal.busy ? "در حال آپلود…" : "تأیید و ذخیرهٔ پوستر"}
                      </button>
                      <label className={`${btnGhost} cursor-pointer`}>
                        تعویض فایل
                        <input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" hidden onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                      <button
                        onClick={() => setModal((s) => { if (s?.file) URL.revokeObjectURL(s.file.url); return s ? { ...s, file: null, fileError: "" } : s; })}
                        className={`${btnGhost} text-danger-soft hover:border-danger hover:text-danger`}
                      >
                        <X size={13} aria-hidden className="ph" /> انصراف از این فایل
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* جایگزین: نشانی مستقیم تصویر — به‌عنوان «در انتظار بررسی» ذخیره می‌شود */}
              <div className="mt-3 border-t border-line pt-3">
                <b className="text-[12.5px]">جایگزین — ذخیره با نشانی (URL):</b>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <input
                    dir="ltr"
                    value={modal.urlDraft}
                    onChange={(e) => setModal((s) => (s ? { ...s, urlDraft: e.target.value, urlPreview: null } : s))}
                    placeholder="https://…"
                    className={`${inpCls} min-w-[220px] flex-1`}
                    aria-label="نشانی تصویر پوستر"
                  />
                  <button
                    onClick={() => setModal((s) => (s && /^https?:\/\/\S+$/i.test(s.urlDraft.trim()) ? { ...s, urlPreview: s.urlDraft.trim() } : s))}
                    className={btnGhost}
                  >
                    پیش‌نمایش
                  </button>
                  <button onClick={saveUrlDraft} disabled={modal.busy || !modal.urlPreview} className={btnGhost} title="ذخیره با وضعیت «در انتظار بررسی»">
                    ذخیرهٔ نشانی (در انتظار بررسی)
                  </button>
                </div>
                {modal.urlDraft && !modal.urlPreview && (
                  <p className="mt-1.5 text-[11.5px] text-faint">اول «پیش‌نمایش» را بزن تا تصویر را ببینی؛ ذخیره با وضعیت «در انتظار بررسی» ثبت می‌شود تا بعد از بازبینی تأییدش کنی.</p>
                )}
              </div>
            </section>

            {modal.msg && <p className="mt-2.5 text-[12px] leading-6 text-danger-soft">{modal.msg}</p>}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/* نشان‌های وضعیت ردیف — خرابی/بودن پوستر + وضعیت بازبینی */
function StatusBadges({ row, fKey }: { row: PosterRow; fKey: PosterFilterKey }) {
  const health = row.health === "missing"
    ? { label: "بدون پوستر", cls: "bg-warn/12 text-warn" }
    : row.health === "broken"
      ? { label: "پوستر خراب", cls: "bg-danger/12 text-danger-soft" }
      : row.source
        ? { label: "پوستر آپلودی", cls: "bg-accent/12 text-accent" }
        : { label: "پوستر سالم", cls: "bg-success/12 text-success" };
  return (
    <>
      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${health.cls}`}>{health.label}</span>
      {row.review === "pending" && <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-accent">در انتظار بررسی</span>}
      {row.review === "approved" && <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">تأییدشده ✔</span>}
    </>
  );
}

/* نشانی پیش‌نمایش URL — مثل خود اپ، میزبان‌های شناخته‌شده از پروکسی تصویر می‌روند */
function normImgUrl(u: string): string {
  // همان قاعدهٔ posterUrl در lib/utils — این‌جا فقط برای پیش‌نمایش داخل مودال
  if (/^https?:\/\/(upload\.wikimedia\.org|image\.tmdb\.org)\//.test(u)) {
    return `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=640&output=jpg&q=82`;
  }
  return u;
}
