"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import AddDialog, { type FormResult } from "@/components/AddDialog";
import DetailDialog from "@/components/DetailDialog";
import FeedbackModal from "@/components/FeedbackModal";
import MovieCard, { type CardStats } from "@/components/MovieCard";
import Poster from "@/components/Poster";
import SiteHeader from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Select, SelectAdd, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { faBig, faNum, faRate, STATES, ageFa, genreFa, originFa, ORIGIN_COLORS, ORIGIN_FLAGS, stateColor, stateFa, typeFa } from "@/lib/constants";
import Avatar from "@/components/Avatar";
import {
  allAges,
  allGenres,
  allOrigins,
  allStates,
  allTypes,
  deriveItems,
  emptyStore,
  followUser,
  followersOf,
  followingOf,
  isFollowing,
  loadStore,
  movieComments,
  movieVotes,
  saveStore,
  logActivity,
  unfollowUser,
  type AppUser,
} from "@/lib/storage";
import type { Filter, Item, Store } from "@/lib/types";

/* تعداد کارت در هر صفحه */
const PER_PAGE = 24;

/* ذرات کاغذرنگی مودال «شانسی» — مقادیر قطعی (نه تصادفی) تا هیدرِیشن دوگانه نشود */
const CONFETTI_COLORS = ["#ff653f", "#ffc85c", "#34d399", "#38bdf8", "#a78bfa", "#f472b6"];
const CONFETTI = Array.from({ length: 44 }, (_, i) => ({
  left: `${((i * 137.5) % 100).toFixed(1)}%`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  w: 6 + (i % 4) * 2,
  h: 10 + (i % 3) * 3,
  delay: `${((i % 11) * 0.14).toFixed(2)}s`,
  dur: `${(2.1 + (i % 5) * 0.25).toFixed(2)}s`,
}));

/* سلکت فیلتر با برچسب کوچک بالای آن */
function FilterCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 ps-1 text-[11px] text-faint">{label}</div>
      {children}
    </div>
  );
}

/* صفحهٔ پروفایل — لیست فیلم‌ها و سریال‌هایی که این کاربر دیده
   هم به‌صورت صفحهٔ عمومی (#/u/<id>) و هم داخل حساب با ساید‌بار (embedded) استفاده می‌شود */
export default function Watchlist({
  user,
  isOwn,
  onHome,
  onLogout,
  onLogin,
  embedded = false, // داخل چیدمان ساید‌بار → هدر برند/دکمه‌ها مخفی می‌شود
  viewer = null, // بینندهٔ فعلی (null = مهمان) — برای دکمهٔ فالو
  onNavHash, // ناوبری با هش — برای نوبار مشترک صفحات عمومی
}: {
  user: AppUser;
  isOwn: boolean; // پروفایل خود کاربر → ویرایش آزاد؛ دیگران و مهمان → فقط نمایش
  onHome: () => void;
  onLogout: () => void;
  onLogin: () => void;
  embedded?: boolean;
  viewer?: AppUser | null;
  onNavHash?: (hash: string) => void;
}) {
  const readOnly = !isOwn;
  const [fTick, setFTick] = useState(0); // بعد از فالو/آنفالو دوباره رندر شود

  /* فالو/آنفالو این کاربر توسط بینندهٔ لاگین‌شده */
  const toggleFollow = () => {
    if (!viewer) return;
    if (isFollowing(viewer.id, user.id)) {
      unfollowUser(viewer.id, user.id);
      logActivity("unfollow", viewer.id, viewer.name, user.name);
    } else {
      followUser(viewer.id, user.id);
      logActivity("follow", viewer.id, viewer.name, user.name);
    }
    setFTick((t) => t + 1);
  };
  const uid = user.id;
  const [store, setStore] = useState<Store>(emptyStore);
  const [filter, setFilter] = useState<Filter>({
    origin: "all",
    type: "all",
    state: "all",
    genre: "all",
    age: "all",
    q: "",
    sort: "alpha",
  });
  const [dialogItem, setDialogItem] = useState<Item | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [pick, setPick] = useState<Item | null>(null);
  const [detailItem, setDetailItem] = useState<Item | null>(null);
  const [fbItem, setFbItem] = useState<Item | null>(null); // مودال پرسش‌وپاسخ بازخورد
  const gridTop = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* بارگذاری از localStorage فقط در سمت کلاینت */
  useEffect(() => {
    setStore(loadStore(uid));
  }, [uid]);

  const say = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };

  const items = useMemo(() => deriveItems(store), [store]);
  const origins = useMemo(() => allOrigins(store), [store]);
  const types = useMemo(() => allTypes(store), [store]);
  const stateOptions = useMemo(() => allStates(store), [store]);
  const genres = useMemo(() => allGenres(store), [store]);
  const ages = useMemo(() => allAges(store), [store]);
  const notedCount = items.filter((it) => it.state).length;

  const countBy = (fn: (it: Item) => boolean) =>
    faNum(items.filter(fn).length);

  const visible = useMemo(() => {
    let list = items.filter(
      (it) =>
        (filter.origin === "all" || it.origin === filter.origin) &&
        (filter.type === "all" || it.type === filter.type) &&
        (filter.genre === "all" ||
          (filter.genre === "none" ? !it.genre : it.genre === filter.genre)) &&
        (filter.age === "all" ||
          (filter.age === "none" ? !it.age : it.age === filter.age)) &&
        (filter.state === "all" ||
          (filter.state === "none" ? it.state === "" : it.state === filter.state))
    );
    const q = filter.q.trim().toLowerCase();
    if (q) list = list.filter((it) => it.t.toLowerCase().includes(q));
    if (filter.sort === "alpha")
      list = [...list].sort((a, b) => a.t.localeCompare(b.t, "en"));
    else if (filter.sort === "year")
      list = [...list].sort(
        (a, b) => (b.year ?? -1) - (a.year ?? -1) || a.t.localeCompare(b.t, "en")
      );
    else if (filter.sort === "imdb")
      // امتیاز IMDb از بالا — عنوان‌های بی‌امتیاز ته لیست
      list = [...list].sort(
        (a, b) => (b.imdb ?? -1) - (a.imdb ?? -1) || a.t.localeCompare(b.t, "en")
      );
    return list; // "added": ترتیب افزودن (جدیدها آخر)
  }, [items, filter]);

  /* ---------- صفحه‌بندی لیست ---------- */
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(visible.length / PER_PAGE));
  const paged = useMemo(
    () => visible.slice((page - 1) * PER_PAGE, page * PER_PAGE),
    [visible, page]
  );
  // تغییر فیلتر یا جستجو → برگرد به صفحهٔ ۱
  useEffect(() => {
    setPage(1);
  }, [filter]);
  // اگر داده کم شد و از تعداد صفحه‌ها بیرون افتاد، به آخرین صفحه برگرد
  useEffect(() => {
    setPage((p) => Math.min(p, totalPages));
  }, [totalPages]);
  // پس از افزودن عنوان جدید، لیست را در صفحهٔ آخر نشان بده (کارت آنجاست)
  const wantLastPage = useRef(false);
  useEffect(() => {
    if (wantLastPage.current) {
      wantLastPage.current = false;
      setPage(totalPages);
    }
  }, [totalPages, items]);
  const gotoPage = (p: number) => {
    setPage(p);
    gridTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // شمارهٔ صفحه‌ها با سه‌نقطه: ۱ … ۴ ۵ ۶ … ۲۴
  const pagesToShow = () => {
    const t = totalPages;
    const c = page;
    if (t <= 7) return Array.from({ length: t }, (_, i) => i + 1);
    const out: (number | "…")[] = [1];
    if (c > 3) out.push("…");
    for (let i = Math.max(2, c - 1); i <= Math.min(t - 1, c + 1); i++) out.push(i);
    if (c < t - 2) out.push("…");
    out.push(t);
    return out;
  };

  const setF = (patch: Partial<Filter>) => setFilter((f) => ({ ...f, ...patch }));

  /* ---------- CRUD ---------- */
  const upsert = (data: FormResult, isNew: boolean, targetId?: string) => {
    setStore((s) => {
      const ns: Store = {
        ...s,
        added: [...s.added],
        edits: { ...s.edits },
        removed: [...s.removed],
      };
      if (isNew) {
        ns.added.push({
          ...data,
          id: "u-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        });
      } else if (targetId) {
        if (targetId.startsWith("u-")) {
          ns.added = ns.added.map((it) =>
            it.id === targetId ? { ...it, ...data } : it
          );
        } else {
          ns.edits[targetId] = { ...ns.edits[targetId], ...data };
        }
      }
      saveStore(ns, uid);
      logActivity(isNew ? "add" : "edit", uid, user.name, data.t);
      return ns;
    });
    setTimeout(() => {
      setStore((s) => {
        const ok = saveStore(s, uid);
        if (!ok)
          say("حجم داده از حافظهٔ مرورگر گذشت — با «خروجی JSON» بکاپ بگیر");
        return s;
      });
    }, 0);
  };

  const openNew = () => {
    setDialogItem(null);
    setDialogOpen(true);
  };

  const openEdit = (it: Item) => {
    setDialogItem(it);
    setDialogOpen(true);
  };

  const handleSubmit = (data: FormResult, isNew: boolean) => {
    const targetId = dialogItem?.id;
    if (isNew) wantLastPage.current = true;
    upsert(data, isNew, targetId);
    say(isNew ? "اضافه شد ✔" : "ویرایش شد ✔");
    if (isNew) {
      setF({ origin: data.origin, type: "all", state: "all", genre: "all", age: "all", q: "", sort: "added" });
      // کارت جدید در انتهای لیست → اسکرول + هایلایت
      setTimeout(() => {
        const cards = document.querySelectorAll("[data-card]");
        const last = cards[cards.length - 1];
        if (last) {
          (last as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
          setFlashId(last.getAttribute("data-card"));
          setTimeout(() => setFlashId(null), 2400);
        }
      }, 80);
    } else {
      setFlashId(targetId ?? null);
      setTimeout(() => setFlashId(null), 2400);
    }
  };

  const handleDelete = (it: Item) => {
    if (!confirm(`«${it.t}» از فهرست حذف شود؟`)) return;
    setStore((s) => {
      const ns: Store = {
        ...s,
        removed: s.removed.includes(it.id)
          ? s.removed
          : [...s.removed, it.id],
        added: s.added.filter((a) => a.id !== it.id),
      };
      saveStore(ns, uid);
      return ns;
    });
    logActivity("delete", uid, user.name, it.t);
    say("حذف شد");
  };

  /* آمار بازخورد بینندگان برای کارت‌ها — فقط وقتی بینندهٔ لیست دیگران هستیم.
     هر رندر از نو محاسبه می‌شود تا بعد از ثبت بازخورد، عددها همان لحظه تازه شوند */
  const cardStats = (() => {
    if (!readOnly) return null;
    const map: Record<string, CardStats> = {};
    for (const it of items) {
      const v = movieVotes(uid, it.id, viewer?.id ?? null);
      /* فقط کامنت‌های منتشرشده (تأییدشدهٔ صاحب لیست) روی کارت شمرده می‌شود — کامنت خود بیننده جز شمار عمومی نیست */
      map[it.id] = { ...v, comments: movieComments(uid, it.id).filter((c) => c.approved).length };
    }
    return map;
  })();

  /* ---------- اشتراک‌گذاری ---------- */
  const share = async () => {
    const data = {
      title: `FilmFolio — لیستِ ${user.name}`,
      text: `لیست فیلم‌ها و سریال‌هایی که ${user.name} دیده — با نظراتش`,
      url: location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(location.href);
      say("لینک صفحه کپی شد ✔");
    } catch {
      prompt("لینک صفحه:", location.href);
    }
  };

  const dice = () => {
    if (!visible.length) {
      say("چیزی برای انتخاب نیست");
      return;
    }
    setPick(visible[Math.floor(Math.random() * visible.length)]);
  };

  /* ---------- پشتیبان (فقط پروفایل خودت) ---------- */
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ items }, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    dl("filmfolio-data.json", blob);
    say("خروجی JSON دانلود شد ✔");
  };

  const importJson = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        const arr = Array.isArray(parsed) ? parsed : parsed.items;
        if (!Array.isArray(arr) || !arr.length) throw new Error("bad");
        const validKeys = [...origins.map((o) => o.key), ...types.map((t) => t.key)];
        const clean = arr
          .filter((it) => it && it.t && validKeys.includes(it.origin))
          .map((it) => ({
            id: String(it.id ?? "u-" + Math.random().toString(36).slice(2, 10)),
            t: String(it.t),
            origin: String(it.origin),
            type: String(it.type),
            state: (STATES.find((s) => s.key === it.state)?.key ?? "") as Item["state"],
            year: Number.isInteger(it.year) ? it.year : null,
            poster: it.poster ?? null,
            note: it.note ?? null,
            voice: it.voice ?? null,
            voiceText: it.voiceText ?? null,
            vote: it.vote === 1 || it.vote === -1 ? it.vote : 0,
            genre: typeof it.genre === "string" ? it.genre : "",
            age: typeof it.age === "string" ? it.age : "",
            imdb: typeof it.imdb === "number" ? it.imdb : undefined,
            imdbVotes: typeof it.imdbVotes === "number" ? it.imdbVotes : undefined,
            summary: typeof it.summary === "string" ? it.summary : null,
          }));
        // همه به‌عنوان افزوده‌شدهٔ کاربر؛ دادهٔ اولیه حذف می‌شود تا دوباره‌کاری نشود
        const ids = new Set(clean.map((c) => c.id));
        setStore((s) => {
          const ns: Store = {
            ...s,
            added: clean,
            removed: [...new Set([...s.removed, ...ids])].filter(
              (id) => !id.startsWith("u-")
            ),
            edits: {},
          };
          saveStore(ns, uid);
          return ns;
        });
        say(`${faNum(clean.length)} عنوان وارد شد ✔`);
        logActivity("import", uid, user.name, `${faNum(clean.length)} عنوان`);
      } catch {
        say("فایل JSON معتبر نیست");
      }
    };
    reader.readAsText(f);
  };

  /* خروجی PDF — نمای چاپی لیست (با همان فیلتر و مرتب‌سازی فعلی)؛
     در دیالوگ چاپ مرورگر گزینهٔ «ذخیره به‌صورت PDF» را انتخاب می‌کنی */
  const exportPdf = () => {
    if (!visible.length) {
      say("چیزی برای خروجی نیست");
      return;
    }
    const esc = (s: string) =>
      s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
    const rows = visible
      .map((it) => {
        const meta = [
          originFa(it.origin, store.origins),
          typeFa(it.type, store.types),
          it.genre ? genreFa(it.genre, store.genres) : "",
          it.age ? ageFa(it.age, store.ages) : "",
          it.year ? `سال ${faNum(it.year)}` : "",
          it.state ? stateFa(it.state, store.states) : "",
          it.imdb != null ? `IMDb ${faRate(it.imdb)}` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        const note = it.note ?? it.voiceText ?? "";
        return `<tr>
          <td class="poster">${it.poster ? `<img src="${it.poster}" referrerpolicy="no-referrer">` : ""}</td>
          <td class="info">
            <div class="t">${esc(it.t)}${it.year ? ` <span class="y">(${faNum(it.year)})</span>` : ""}</div>
            <div class="m">${esc(meta)}</div>
            ${note ? `<div class="n">${esc(note)}</div>` : ""}
          </td>
        </tr>`;
      })
      .join("");
    const w = window.open("", "_blank");
    if (!w) {
      say("پنجرهٔ چاپ باز نشد — بلاک‌کنندهٔ پاپ‌آپ را برای این سایت خاموش کن و دوباره بزن");
      return;
    }
    w.document.write(`<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8">
<title>لیستِ ${esc(user.name)} — FilmFolio</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Vazirmatn, Tahoma, "Segoe UI", sans-serif; color: #16115e; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .sub { color: #6f6aa0; font-size: 12px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; }
  tr { page-break-inside: avoid; }
  td { border-bottom: 1px solid #d8d4f5; padding: 10px 4px; vertical-align: top; }
  td.poster { width: 58px; }
  td.poster img { width: 54px; height: 80px; object-fit: cover; border-radius: 6px; border: 1px solid #d8d4f5; }
  .t { font-weight: 800; font-size: 14px; }
  .y { color: #6f6aa0; font-weight: 400; font-size: 12px; }
  .m { color: #56518f; font-size: 11.5px; margin-top: 2px; }
  .n { color: #16115e; font-size: 12px; margin-top: 4px; white-space: pre-wrap; }
</style></head><body>
<h1>لیستِ ${esc(user.name)}</h1>
<div class="sub">FilmFolio · ${faNum(visible.length)} عنوان از ${faNum(items.length)} · ${new Date().toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" })}</div>
<table>${rows}</table>
</body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };

  const reset = () => {
    if (!confirm("همهٔ تغییرات این پروفایل پاک شود و فهرست به حالت اولیهٔ شیت برگردد؟")) return;
    saveStore(emptyStore(), uid);
    logActivity("reset-data", uid, user.name);
    location.reload();
  };

  /* افزودن گزینهٔ تازه به یکی از پنج مجموعهٔ فیلتر — از داخل خود دراپ‌داون (SelectAdd) یا صفحهٔ دسته‌بندی‌ها.
     برمی‌گرداند کلید ساخته‌شده؛ null یعنی نام تکراری بود */
  const addLabelOpt = (
    group: "origins" | "types" | "states" | "genres" | "ages",
    name: string
  ): string | null => {
    const fa = name.trim();
    if (!fa) return null;
    const existing =
      group === "origins" ? origins : group === "types" ? types : group === "states" ? stateOptions : group === "genres" ? genres : ages;
    if (existing.some((l) => l.fa === fa)) return null;
    const rand = Math.random().toString(36).slice(2, 8);
    const key =
      group === "origins" ? "o-" + rand
        : group === "types" ? "t-" + rand
        : group === "states" ? "cs-" + rand
        : group === "genres" ? "g-" + rand
        : "a-" + rand;
    setStore((s) => {
      const ns: Store = { ...s };
      if (group === "origins") ns.origins = [...s.origins, { key, fa }];
      else if (group === "types") ns.types = [...s.types, { key, fa }];
      else if (group === "states") ns.states = [...(s.states ?? []), { key, fa }];
      else if (group === "genres") ns.genres = [...(s.genres ?? []), { key, fa }];
      else ns.ages = [...(s.ages ?? []), { key, fa }];
      saveStore(ns, uid);
      return ns;
    });
    logActivity(
      group === "origins" ? "add-origin" : group === "types" ? "add-type" : group === "states" ? "add-state" : group === "genres" ? "add-genre" : "add-age",
      uid,
      user.name,
      fa
    );
    return key;
  };

  function dl(name: string, blob: Blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---------- UI ---------- */

  return (
    <div className={embedded ? "" : "mx-auto max-w-6xl px-4 min-[480px]:px-6"}>
      <div className="h-2.5 w-full opacity-55 [background:repeating-linear-gradient(90deg,var(--color-line)_0_14px,transparent_14px_28px)]" />

      {/* نوبار مشترک سایت — همان هدر ثابت همهٔ صفحات عمومی: لوگو + لینک‌ها + تُگل تم + حساب */}
      {!embedded && (
        <SiteHeader
          me={viewer}
          page="users"
          onLogin={onLogin}
          onDash={() => (onNavHash ? onNavHash("#/dash") : onLogin())}
          onLogout={onLogout}
          onSite={(h) => (onNavHash ? onNavHash(h) : onHome())}
        />
      )}

      {!embedded && (
        <>
          {/* کارت پروفایل کاربر — عکس و نام + آمار کلیدی */}
          <div className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-panel p-4 min-[480px]:p-5">
            <Avatar uid={user.id} name={user.name} size={72} />
            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center gap-2 text-[clamp(1.3rem,4.5vw,1.9rem)] font-extrabold leading-relaxed" dir="auto">
                {user.name}
                {isOwn && (
                  <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-bold text-accent">شما</span>
                )}
              </h1>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
                <span className="rounded-full bg-card px-3 py-1 text-mute">👥 {faNum(followersOf(user.id).length)} فالوکننده</span>
                <span className="rounded-full bg-card px-3 py-1 text-mute">👤 {faNum(followingOf(user.id).length)} فالو‌شده</span>
                <span className="rounded-full bg-card px-3 py-1 text-mute">🎞 {faNum(items.length)} عنوان</span>
                <span className="rounded-full bg-card px-3 py-1 text-mute">💬 {faNum(notedCount)} نظر</span>
              </div>
            </div>
            {/* فالو/آنفالو برای بینندهٔ لاگین‌شده */}
            {!isOwn && viewer && (
              <button
                onClick={toggleFollow}
                className={`rounded-xl px-4 py-2.5 text-[13px] font-bold transition ${
                  isFollowing(viewer.id, user.id)
                    ? "border border-line bg-card text-mute hover:border-[#f87171] hover:text-danger"
                    : "bg-accent text-accent-ink hover:brightness-110"
                }`}
              >
                {isFollowing(viewer.id, user.id) ? "✓ فالو‌شده — لغو" : "+ فالو"}
              </button>
            )}
            {!isOwn && !viewer && (
              <button
                onClick={onLogin}
                className="rounded-xl border border-line bg-card px-4 py-2.5 text-[13px] text-mute transition hover:border-accent hover:text-ink"
              >
                ورود برای فالو و رأی
              </button>
            )}
          </div>
          <p className="mt-3 max-w-[62ch] text-[13.5px] leading-7 text-mute">
            {isOwn
              ? "این نسخهٔ عمومی لیستت است — همان چیزی که بقیه می‌بینند؛ رأی و کامنت فقط برای بیننده‌ها فعال است."
              : `لیست فیلم‌ها و سریال‌هایی که ${user.name} دیده، با نظرها و بازخورد بینندگان. روی هر کارت بزن تا جزئیات و پرسش‌وپاسخ‌هایش را ببینی.`}
          </p>
        </>
      )}

      {/* فیلترها — پنج سلکت سفارشی؛ افزودن گزینهٔ تازه از داخل خود منو (v5.0) */}
      <div className="mt-6 grid grid-cols-2 gap-2 min-[900px]:grid-cols-3">
        <FilterCell label="کشور (دستهٔ اصلی)">
          <Select value={filter.origin} onValueChange={(v) => setF({ origin: v })}>
            <SelectTrigger aria-label="فیلتر کشور">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه ({faNum(items.length)} عنوان)</SelectItem>
              {origins.map((o) => (
                <SelectItem key={o.key} value={o.key}>
                  {o.fa} ({countBy((it) => it.origin === o.key)})
                </SelectItem>
              ))}
              {isOwn && (
                <SelectAdd onAdd={(n) => addLabelOpt("origins", n)} placeholder="کشور یا دستهٔ جدید…" />
              )}
            </SelectContent>
          </Select>
        </FilterCell>
        <FilterCell label="نوع">
          <Select value={filter.type} onValueChange={(v) => setF({ type: v })}>
            <SelectTrigger aria-label="فیلتر نوع">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه</SelectItem>
              {types.map((tp) => (
                <SelectItem key={tp.key} value={tp.key}>
                  {tp.fa} ({countBy((it) => it.type === tp.key)})
                </SelectItem>
              ))}
              {isOwn && <SelectAdd onAdd={(n) => addLabelOpt("types", n)} placeholder="نوع جدید…" />}
            </SelectContent>
          </Select>
        </FilterCell>
        <FilterCell label="نظر من">
          <Select value={filter.state} onValueChange={(v) => setF({ state: v })}>
            <SelectTrigger aria-label="فیلتر نظر شخصی">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه</SelectItem>
              {stateOptions.map((s) => (
                <SelectItem key={s.key} value={s.key}>
                  {s.fa} ({countBy((it) => it.state === s.key)})
                </SelectItem>
              ))}
              <SelectItem value="none">بدون نظر ({countBy((it) => it.state === "")})</SelectItem>
              {isOwn && <SelectAdd onAdd={(n) => addLabelOpt("states", n)} placeholder="نظر جدید…" />}
            </SelectContent>
          </Select>
        </FilterCell>
        <FilterCell label="ژانر">
          <Select value={filter.genre} onValueChange={(v) => setF({ genre: v })}>
            <SelectTrigger aria-label="فیلتر ژانر">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه</SelectItem>
              {genres.map((g) => (
                <SelectItem key={g.key} value={g.key}>
                  {g.fa} ({countBy((it) => it.genre === g.key)})
                </SelectItem>
              ))}
              <SelectItem value="none">بدون ژانر ({countBy((it) => !it.genre)})</SelectItem>
              {isOwn && <SelectAdd onAdd={(n) => addLabelOpt("genres", n)} placeholder="ژانر جدید…" />}
            </SelectContent>
          </Select>
        </FilterCell>
        <FilterCell label="ردهٔ سنی">
          <Select value={filter.age} onValueChange={(v) => setF({ age: v })}>
            <SelectTrigger aria-label="فیلتر ردهٔ سنی">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه</SelectItem>
              {ages.map((a) => (
                <SelectItem key={a.key} value={a.key}>
                  {a.fa} ({countBy((it) => it.age === a.key)})
                </SelectItem>
              ))}
              <SelectItem value="none">بدون رده ({countBy((it) => !it.age)})</SelectItem>
              {isOwn && <SelectAdd onAdd={(n) => addLabelOpt("ages", n)} placeholder="ردهٔ سنی جدید…" />}
            </SelectContent>
          </Select>
        </FilterCell>
        <FilterCell label="مدیریت گزینه‌ها">
          <button
            onClick={() => { window.location.hash = "#/labels"; }}
            title="تغییر نام، حذف و مدیریت کامل گزینه‌ها در صفحهٔ «دسته‌بندی‌های من»"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-panel px-3 py-2.5 text-[13px] font-bold text-mute transition hover:border-accent hover:text-accent"
          >
            🏷️ دسته‌بندی‌های من
          </button>
        </FilterCell>
      </div>

      {/* تولبار */}
      <div className="mt-3 flex flex-wrap gap-2.5">
        <div className="relative min-w-0 grow basis-[210px]">
          <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-45" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <Input
            value={filter.q}
            onChange={(e) => setF({ q: e.target.value })}
            placeholder="جستجوی نام…"
            className="bg-panel pr-10"
          />
        </div>
        <div className="min-w-0 grow basis-[150px]">
          <Select value={filter.sort} onValueChange={(v) => setF({ sort: v as Filter["sort"] })}>
            <SelectTrigger aria-label="مرتب‌سازی">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="alpha">الفبایی</SelectItem>
              <SelectItem value="year">سال (جدیدترین)</SelectItem>
              <SelectItem value="added">ترتیب افزودن</SelectItem>
              <SelectItem value="imdb">امتیاز IMDb</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" onClick={dice}>🎲 شانسی</Button>
        <Button variant="outline" onClick={share}>🔗 اشتراک‌گذاری</Button>
        {isOwn && <Button onClick={openNew}>＋ افزودن</Button>}
        {isOwn && (
          <>
            <Button variant="outline" onClick={exportJson} title="دانلود پشتیبان JSON لیست">
              ⬇️ JSON
            </Button>
            <label
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-line bg-card px-4 py-2.5 text-[13px] font-bold text-ink transition hover:border-[#5248d6]"
              title="بازیابی لیست از فایل JSON"
            >
              ⬆️ JSON
              <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} />
            </label>
            <Button variant="outline" onClick={exportPdf} title="نمای چاپی/PDF لیست — با فیلتر و مرتب‌سازی فعلی">
              📄 PDF
            </Button>
          </>
        )}
      </div>

      {/* تیتر بخش لیست — دستهٔ فعال را بزرگ نشان می‌دهد */}
      <div ref={gridTop} className="mt-6">
        <h2 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[clamp(1.25rem,4.5vw,1.65rem)] font-extrabold leading-relaxed">
          {filter.origin === "all" ? (
            <span className="text-[1.1em] leading-none">🎬</span>
          ) : ORIGIN_FLAGS[filter.origin] ? (
            <img
              src={`https://flagcdn.com/w40/${ORIGIN_FLAGS[filter.origin]}.png`}
              alt=""
              width={30}
              height={21}
              className="rounded-[4px] border border-line/60 object-cover"
            />
          ) : (
            <span
              className="inline-block size-3.5 rounded-full"
              style={{ background: ORIGIN_COLORS[filter.origin] ?? "#8f8bc0" }}
            />
          )}
          <span>
            {filter.origin === "all"
              ? "همهٔ عنوان‌ها"
              : originFa(filter.origin, store.origins)}
          </span>
          <span className="rounded-full bg-panel px-3 py-1 text-[0.6em] font-bold text-accent">
            {faNum(visible.length)} عنوان
          </span>
        </h2>
        {(filter.type !== "all" ||
          filter.state !== "all" ||
          filter.genre !== "all" ||
          filter.age !== "all" ||
          filter.q.trim()) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-mute">
            <span className="text-faint">فیلترشده روی این دسته:</span>
            {filter.type !== "all" && (
              <span className="rounded-full bg-panel px-2.5 py-0.5">
                {typeFa(filter.type, store.types)}
              </span>
            )}
            {filter.state !== "all" && (
              <span className="rounded-full bg-panel px-2.5 py-0.5">
                {filter.state === "none" ? "بدون نظر" : stateFa(filter.state, store.states)}
              </span>
            )}
            {filter.genre !== "all" && (
              <span className="rounded-full bg-panel px-2.5 py-0.5">
                {filter.genre === "none" ? "بدون ژانر" : genreFa(filter.genre, store.genres)}
              </span>
            )}
            {filter.age !== "all" && (
              <span className="rounded-full bg-panel px-2.5 py-0.5">
                {filter.age === "none" ? "بدون ردهٔ سنی" : ageFa(filter.age, store.ages)}
              </span>
            )}
            {filter.q.trim() && (
              <span className="rounded-full bg-panel px-2.5 py-0.5" dir="auto">
                «{filter.q.trim()}»
              </span>
            )}
          </div>
        )}
      </div>

      <main className="mt-3">
        <section className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 min-[820px]:grid-cols-4 min-[1024px]:grid-cols-5">
          {paged.map((it) => (
            <div key={it.id} data-card={it.id} className={flashId === it.id ? "card-flash rounded-2xl" : undefined}>
              <MovieCard
                item={it}
                customOrigins={store.origins}
                customTypes={store.types}
                customStates={store.states}
                readOnly={readOnly}
                stats={cardStats?.[it.id]}
                onFeedback={setFbItem}
                onEdit={openEdit}
                onDelete={handleDelete}
                onOpen={setDetailItem}
              />
            </div>
          ))}
        </section>
        {!items.length ? (
          /* لیست خالی است (نه نتیجهٔ فیلتر) — حالت ویژهٔ کاربر تازه‌وارد یا پروفایل خالی */
          <div className="rounded-3xl border border-dashed border-line px-5 py-14 text-center">
            <div className="text-5xl">🎬</div>
            {isOwn ? (
              <>
                <h3 className="mt-3 text-[clamp(1.15rem,4vw,1.5rem)] font-extrabold text-ink">
                  لیستت هنوز خالی است
                </h3>
                <p className="mx-auto mt-2.5 max-w-[52ch] text-[13.5px] leading-7 text-mute">
                  اولین فیلم یا سریالی که دیدی را اضافه کن — نظر تک‌کلمه‌ای بنویس، لایک بزن و حتی
                  نظر صوتی ضبط کن. با جستجوی هوشمند، پوستر خودش را هم پیدا می‌کنیم.
                </p>
                <button
                  onClick={openNew}
                  className="mt-5 rounded-xl bg-accent px-5 py-3 text-[13.5px] font-bold text-accent-ink transition hover:brightness-110"
                >
                  ＋ افزودن اولین عنوان
                </button>
              </>
            ) : (
              <>
                <h3 className="mt-3 text-[clamp(1.15rem,4vw,1.5rem)] font-extrabold text-ink">
                  {user.name} هنوز عنوانی اضافه نکرده
                </h3>
                <p className="mx-auto mt-2.5 max-w-[52ch] text-[13.5px] leading-7 text-mute">
                  به‌محض اینکه لیستش را پر کند، فیلم‌ها و نظراتش همین‌جا دیده می‌شود — می‌توانی از
                  دکمهٔ فالو بالای صفحه دنبالش کنی تا از به‌روزرسانی‌هایش جا نمانی.
                </p>
              </>
            )}
          </div>
        ) : !visible.length ? (
          <div className="rounded-2xl border border-dashed border-line px-4 py-14 text-center text-mute">
            <div className="mb-2 text-3xl">🍿</div>
            چیزی پیدا نشد؛ فیلتر یا عبارت جستجو را عوض کن.
          </div>
        ) : null}

        {/* ---------- صفحه‌بندی (شادcn) ---------- */}
        {visible.length > 0 && totalPages > 1 && (
          <Pagination className="mt-7">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious disabled={page === 1} onClick={() => gotoPage(page - 1)}>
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
                    <PaginationLink isActive={p === page} onClick={() => gotoPage(p)}>
                      {faNum(p)}
                    </PaginationLink>
                  </PaginationItem>
                )
              )}
              <PaginationItem>
                <PaginationNext disabled={page === totalPages} onClick={() => gotoPage(page + 1)}>
                  بعدی ›
                </PaginationNext>
              </PaginationItem>
              <PaginationItem>
                <span className="ms-2 text-[12px] text-faint">
                  صفحهٔ {faNum(page)} از {faNum(totalPages)}
                </span>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        )}
      </main>

      {isOwn && (
        <details className="mt-11 rounded-2xl border border-line bg-panel px-5 py-2">
          <summary className="cursor-pointer py-3 font-bold">بازنشانی و راهنمای انتشار نظرات برای همه</summary>
          <div className="flex flex-wrap gap-2.5 pb-3 pt-1">
            <button onClick={reset} className="rounded-xl border border-line px-4 py-2.5 text-[13px] text-danger hover:border-[#f87171]">
              بازگشت به دادهٔ اولیه
            </button>
          </div>
          <p className="pb-4 text-[13px] leading-7 text-faint">
            دکمه‌های «خروجی JSON»، «ورودی JSON» و «خروجی PDF» بالای لیست‌اند. تغییرات اول در مرورگر همین دستگاه
            ذخیره می‌شوند؛ برای اینکه بقیه هم نظرات و عنوان‌های جدیدت را ببینند، «خروجی JSON» بگیر، محتوای آن را در
            فایل <code dir="ltr">data/movies.json</code> پروژه جایگزین کن و دوباره دیپلوی کن (راهنما در README پروژه هست).
            لینک لیستت را می‌توانی با دکمهٔ «اشتراک‌گذاری» بفرستی.
          </p>
        </details>
      )}

      <footer className="pb-10 pt-8 text-center text-[13px] text-faint">
        FilmFolio · لیستِ {user.name} · {faNum(items.length)} عنوان · سال‌ها و پوسترها از Wikipedia/Wikidata
      </footer>

      {/* دیالوگ جزئیات عنوان */}
      <DetailDialog
        item={detailItem}
        customOrigins={store.origins}
        customTypes={store.types}
        customStates={store.states}
        customGenres={store.genres}
        customAges={store.ages}
        readOnly={readOnly}
        ownerUid={uid}
        viewer={viewer}
        onClose={() => setDetailItem(null)}
        onFeedback={setFbItem}
        onEdit={(it) => {
          setDetailItem(null);
          openEdit(it);
        }}
        onDelete={(it) => {
          setDetailItem(null);
          handleDelete(it);
        }}
      />

      {/* مودال پرسش‌وپاسخ بازخورد — بیننده روی فیلم کاربر دیگر */}
      {fbItem && viewer && !isOwn && (
        <FeedbackModal
          item={fbItem}
          ownerUid={uid}
          viewer={viewer}
          onClose={() => setFbItem(null)}
        />
      )}

      {/* دیالوگ افزودن/ویرایش */}
      {dialogOpen && (
        <AddDialog
          openItem={dialogItem}
          store={store}
          onAddLabel={addLabelOpt}
          onClose={() => setDialogOpen(false)}
          onSubmit={handleSubmit}
        />
      )}

      {/* دیالوگ شانسی — با پوستر، امتیاز و بارش کاغذرنگی (v5.0) */}
      {pick && (
        <>
          <div className="fixed inset-0 z-40 bg-[rgba(8,4,18,0.7)] backdrop-blur-[2px]" onClick={() => setPick(null)} />
          <dialog open className="fixed inset-0 z-50 m-auto h-fit max-h-[88dvh] w-[min(92vw,430px)] overflow-hidden rounded-2xl border border-line bg-panel p-5 text-center text-ink min-[480px]:p-6">
            {/* بارش کاغذرنگی — جشن انتخاب شانسی */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
              {CONFETTI.map((p, i) => (
                <span
                  key={i}
                  className="confetti-piece"
                  style={{ left: p.left, background: p.color, width: p.w, height: p.h, animationDelay: p.delay, animationDuration: p.dur }}
                />
              ))}
            </div>
            <div className="relative">
              <div className="text-4xl">🎲</div>
              <div className="mt-1 text-[13px] text-mute">از فهرست فعلی، این یکی را ببین:</div>
              <div className="mx-auto mt-3.5 w-32 min-[480px]:w-36">
                <Poster src={pick.poster} title={pick.t} origin={pick.origin} />
              </div>
              <h2 className="mt-3 text-xl font-bold leading-relaxed" dir="auto">
                {pick.t}
              </h2>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[12.5px] text-faint">
                <span>{originFa(pick.origin, store.origins)}</span>
                {pick.year ? <span>· {faNum(pick.year)}</span> : null}
                <span>· {typeFa(pick.type, store.types)}</span>
                {pick.imdb != null && (
                  <span
                    className="chip-tint rounded-full px-2.5 py-0.5 font-bold"
                    style={{ "--c": "#facc15", background: "#facc151f" } as CSSProperties}
                    title={pick.imdbVotes ? `با ${faBig(pick.imdbVotes)} رأی در IMDb` : "امتیاز IMDb"}
                  >
                    ★ {faRate(pick.imdb)} IMDb
                  </span>
                )}
                {pick.state ? (
                  <span
                    className="chip-tint rounded-full px-2.5 py-0.5 font-medium"
                    style={
                      {
                        "--c": stateColor(pick.state, store.states),
                        background: stateColor(pick.state, store.states) + "1c",
                        border: `1px solid ${stateColor(pick.state, store.states)}55`,
                      } as CSSProperties
                    }
                  >
                    {stateFa(pick.state, store.states)}
                  </span>
                ) : null}
              </div>
              <div className="mt-5 flex justify-center gap-2.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPick(visible[Math.floor(Math.random() * visible.length)]);
                  }}
                  className="rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-[#5248d6]"
                >
                  🎲 یکی دیگر
                </button>
                <button onClick={() => setPick(null)} className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-bold text-accent-ink">
                  باشه
                </button>
              </div>
            </div>
          </dialog>
        </>
      )}

      <div
        className={`fixed bottom-5 left-1/2 z-50 max-w-[88vw] -translate-x-1/2 rounded-xl border border-[#5248d6] bg-[#1d2432] px-5 py-2.5 text-center text-[13px] transition ${toast ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
        role="status"
      >
        {toast}
      </div>
    </div>
  );
}
