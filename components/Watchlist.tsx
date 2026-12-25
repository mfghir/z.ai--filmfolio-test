"use client";

import { BookOpen, ChatCircleText, DiceFive, FilmSlate, FilmStrip, LinkSimple, PlayCircle, Plus, Popcorn, User, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import AddDialog, { type FormResult } from "@/components/AddDialog";
import DetailDialog, { TrailerFacade } from "@/components/DetailDialog"; // v6.16.4 — فاساد تریلر در مودال شانسی
import FeedbackModal from "@/components/FeedbackModal";
import FilterOptionsDialog from "@/components/FilterOptionsDialog"; // v6.16 — مدیریت گزینه‌های فیلتر از داخل منو
import MovieCard, { type CardStats } from "@/components/MovieCard";
import Poster from "@/components/Poster";
import SiteHeader from "@/components/SiteHeader";
import { trailerVideo } from "@/lib/trailers"; // v6.16.4 — تریلر مودال شانسی
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import ClearableInput from "@/components/ui/ClearableInput"; // v6.16.3 — جست‌وجوی قابل پاک‌کردن
import { Select, SelectAdd, SelectContent, SelectItem, SelectManage, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { faBig, faNum, faRate, STATES, genreFa, originFa, ORIGIN_COLORS, ORIGIN_FLAGS, stateColor, stateFa, typeFa } from "@/lib/constants";
import Avatar from "@/components/Avatar";
import {
  allGenres,
  allOrigins,
  allStates,
  allTypes,
  catalogBase,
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
  type LabelGroup,
} from "@/lib/storage";
import type { Filter, Item, Store } from "@/lib/types";
import { changeDetail } from "@/lib/activityDiff"; // v6.21 — لاگ دقیق فیلد-به-فیلد
import { normText, trailerSearchUrl } from "@/lib/utils"; // v6.16 — جست‌وجوی مقاوم به ی/ک عربی و نیم‌فاصله

/* تعداد کارت در هر صفحه */
const PER_PAGE = 24;

/* ذرات کاغذرنگی مودال «شانسی» — با هر انتخاب، مجموعهٔ تازه‌ای ساخته می‌شود (v5.1) */
const CONFETTI_COLORS = ["#a855f7", "#ffc85c", "#34d399", "#38bdf8", "#a78bfa", "#f472b6", "#c084fc", "#4ade80", "#22d3ee", "#fb7185"];
const makeConfetti = (n: number) =>
  Array.from({ length: n }, () => {
    const circle = Math.random() < 0.3;
    return {
      left: `${(Math.random() * 104 - 2).toFixed(1)}%`,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      w: circle ? 5 + Math.random() * 6 : 4 + Math.random() * 5,
      h: 10 + Math.random() * 9,
      circle,
      dx: `${Math.round(Math.random() * 180 - 90)}px`,
      rot: `${Math.floor(360 + Math.random() * 720)}deg`,
      delay: `${(Math.random() * 0.9).toFixed(2)}s`,
      dur: `${(2.2 + Math.random() * 1.5).toFixed(2)}s`,
    };
  });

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
  hideHeader = false, // v6.2 — هدر اختصاصی پروفایل بالای تب‌ها رندر می‌شود → هدر داخلی خاموش
  viewer = null, // بینندهٔ فعلی (null = مهمان) — برای دکمهٔ فالو
  onNavHash, // ناوبری با هش — برای نوبار مشترک صفحات عمومی
}: {
  user: AppUser;
  isOwn: boolean; // پروفایل خود کاربر → ویرایش آزاد؛ دیگران و مهمان → فقط نمایش
  onHome: () => void;
  onLogout: () => void;
  onLogin: () => void;
  embedded?: boolean;
  hideHeader?: boolean; // v6.2 — هدر پروفایل بالای تب‌ها رندر می‌شود → هدر داخلی خاموش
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
    q: "",
    sort: "alpha",
  });
  const [dialogItem, setDialogItem] = useState<Item | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [pick, setPick] = useState<Item | null>(null);
  const [burst, setBurst] = useState(0); // شمارندهٔ اجرای کاغذرنگی — با هر انتخاب شانسی یک بار
  const [detailItem, setDetailItem] = useState<Item | null>(null);
  const [fbItem, setFbItem] = useState<Item | null>(null); // مودال پرسش‌وپاسخ بازخورد
  const [manageGroup, setManageGroup] = useState<LabelGroup | null>(null); // v6.16 — مودال مدیریت گزینه‌های فیلتر
  const gridTop = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* بارگذاری از localStorage فقط در سمت کلاینت */
  useEffect(() => {
    setStore(loadStore(uid));
  }, [uid]);

  /* v6.19 — پرچم‌های ناوبری از داشبورد و «نقد و نظرهای من»:
     افزودن سریع (ff-quick-add) و بازکردن مستقیم ویرایش یک عنوان (ff-open-item) */
  useEffect(() => {
    try {
      if (sessionStorage.getItem("ff-quick-add") === "1") {
        sessionStorage.removeItem("ff-quick-add");
        openNew();
      }
      const openId = sessionStorage.getItem("ff-open-item");
      if (openId) {
        sessionStorage.removeItem("ff-open-item");
        const target = deriveItems(loadStore(uid)).find((x) => x.id === openId);
        if (target) openEdit(target);
      }
    } catch {
      /* حافظهٔ خصوصی مرورگر — بی‌اهمیت */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  const confetti = useMemo(() => makeConfetti(90), [burst]); // هر انتخاب شانسی → بارش تازه
  const notedCount = items.filter((it) => it.state).length;

  /* v6.15 — اگر گزینهٔ انتخاب‌شدهٔ فیلتر (مثلاً بعد از حذف در تنظیمات) دیگر موجود نبود، فیلتر به «همه» برمی‌گردد */
  useEffect(() => {
    setFilter((f) => ({
      ...f,
      origin: f.origin !== "all" && !origins.some((o) => o.key === f.origin) ? "all" : f.origin,
      type: f.type !== "all" && !types.some((tp) => tp.key === f.type) ? "all" : f.type,
      state:
        f.state !== "all" && f.state !== "none" && !stateOptions.some((s) => s.key === f.state)
          ? "all"
          : f.state,
      genre:
        f.genre !== "all" && f.genre !== "none" && !genres.some((g) => g.key === f.genre)
          ? "all"
          : f.genre,
    }));
  }, [origins, types, stateOptions, genres]);

  const countBy = (fn: (it: Item) => boolean) =>
    faNum(items.filter(fn).length);

  const visible = useMemo(() => {
    let list = items.filter(
      (it) =>
        (filter.origin === "all" || it.origin === filter.origin) &&
        (filter.type === "all" || it.type === filter.type) &&
        (filter.genre === "all" ||
          (filter.genre === "none" ? !it.genre : it.genre === filter.genre)) &&
        (filter.state === "all" ||
          (filter.state === "none" ? it.state === "" : it.state === filter.state))
    );
    const q = normText(filter.q); // v6.16 — نرمال‌سازی فارسی/عربی
    /* v6.13 — جستجو فقط نام نبود: ژانر، سال، نظر و متن ویس را هم می‌گردد */
    if (q)
      list = list.filter(
        (it) =>
          normText(it.t).includes(q) ||
          normText(it.note ?? "").includes(q) ||
          normText(it.voiceText ?? "").includes(q) ||
          normText(it.genre ?? "").includes(q) ||
          String(it.year ?? "").includes(q)
      );
    /* v6.19 — فیلتر حداقل «امتیاز من» (spec §۳٫۲) */
    if (filter.rateMin && filter.rateMin !== "all")
      list = list.filter((it) => (it.myRating ?? -1) >= Number(filter.rateMin));
    if (filter.sort === "alpha")
      list = [...list].sort((a, b) => a.t.localeCompare(b.t, "en"));
    else if (filter.sort === "year")
      list = [...list].sort(
        (a, b) => (b.year ?? -1) - (a.year ?? -1) || a.t.localeCompare(b.t, "en")
      );
    else if (filter.sort === "yearOld")
      list = [...list].sort(
        (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.t.localeCompare(b.t, "en")
      );
    /* v6.19 — ترتیب «آخرین تماشا» بر اساس تاریخ تماشا (spec §۳٫۲) */
    else if (filter.sort === "watched")
      list = [...list].sort(
        (a, b) => (b.watchedDate ?? "").localeCompare(a.watchedDate ?? "") || a.t.localeCompare(b.t, "en")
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
    /* v6.21 — برچسب تغییرات بیرون از updater جمع می‌شود تا لاگ در StrictMode دوبار ثبت نشود */
    let editDetail: string | null = null;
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
        /* v6.21 — لاگ دقیق: مقایسهٔ مقدار قبلیِ ذخیره‌شده با مقدار تازهٔ فرم؛
           فقط فیلدهایی که واقعاً عوض شده‌اند لاگ می‌شوند — بدون تغییر واقعی، رویدادی ثبت نمی‌شود */
        const oldItem = targetId.startsWith("u-")
          ? s.added.find((x) => x.id === targetId) ?? null
          : (() => {
              const base = catalogBase().find((b) => b.id === targetId);
              return base ? { ...base, ...s.edits[targetId] } : null;
            })();
        editDetail = changeDetail(oldItem, data, data.t);
      }
      saveStore(ns, uid);
      return ns;
    });
    if (isNew) logActivity("add", uid, user.name, data.t);
    else if (editDetail) logActivity("edit", uid, user.name, editDetail);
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

  /* v6.16 — وصلهٔ کوچک روی یک عنوان از داخل مودال جزئیات (مثلاً ذخیرهٔ لینک تریلر) */
  const patchItem = (it: Item, patch: Partial<Item>) => {
    /* v6.21 — برچسب تغییرات بیرون از updater تا در StrictMode دوبار ثبت نشود */
    let editDetail: string | null = null;
    setStore((s) => {
      const ns: Store = {
        ...s,
        added: [...s.added],
        edits: { ...s.edits },
        removed: [...s.removed],
      };
      if (it.id.startsWith("u-")) {
        ns.added = ns.added.map((a) => (a.id === it.id ? { ...a, ...patch } : a));
      } else {
        ns.edits[it.id] = { ...ns.edits[it.id], ...patch };
      }
      saveStore(ns, uid);
      /* v6.21 — وصلهٔ جزئی هم فقط با فیلدهایی که واقعاً عوض شده‌اند لاگ می‌شود */
      editDetail = changeDetail(it, patch, it.t);
      return ns;
    });
    if (editDetail) logActivity("edit", uid, user.name, editDetail);
  };

  const handleSubmit = (data: FormResult, isNew: boolean) => {
    const targetId = dialogItem?.id;
    if (isNew) wantLastPage.current = true;
    upsert(data, isNew, targetId);
    say(isNew ? "اضافه شد ✔" : "ویرایش شد ✔");
    if (isNew) {
      setF({ origin: data.origin, type: "all", state: "all", genre: "all", q: "", sort: "added" });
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
    setBurst((b) => b + 1); // کاغذرنگی تازه با هر انتخاب
  };

  /* ---------- پشتیبان‌گیری و خروجی‌ها — از v5.1 به صفحهٔ تنظیمات منتقل شد ---------- */

  /* ---------- افزودن گزینهٔ تازه به فیلترها ---------- */
  const addLabelOpt = (
    group: "origins" | "types" | "states" | "genres",
    name: string
  ): string | null => {
    const fa = name.trim();
    if (!fa) return null;
    const existing =
      group === "origins" ? origins : group === "types" ? types : group === "states" ? stateOptions : genres;
    if (existing.some((l) => l.fa === fa)) return null;
    const rand = Math.random().toString(36).slice(2, 8);
    const key =
      group === "origins" ? "o-" + rand
        : group === "types" ? "t-" + rand
        : group === "states" ? "cs-" + rand
        : "g-" + rand;
    setStore((s) => {
      const ns: Store = { ...s };
      if (group === "origins") ns.origins = [...s.origins, { key, fa }];
      else if (group === "types") ns.types = [...s.types, { key, fa }];
      else if (group === "states") ns.states = [...(s.states ?? []), { key, fa }];
      else ns.genres = [...(s.genres ?? []), { key, fa }];
      saveStore(ns, uid);
      return ns;
    });
    logActivity(
      group === "origins" ? "add-origin" : group === "types" ? "add-type" : group === "states" ? "add-state" : "add-genre",
      uid,
      user.name,
      fa
    );
    return key;
  };

  /* ---------- UI ---------- */

  return (
    <div className={embedded ? "mx-auto max-w-6xl" : "mx-auto max-w-6xl px-4 min-[480px]:px-6"}>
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

      {!embedded && !hideHeader && (
        <>
          {/* کارت پروفایل کاربر — عکس و نام + آمار کلیدی */}
          <div className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-panel p-4 min-[480px]:p-4">
            <Avatar uid={user.id} name={user.name} size={72} />
            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center gap-2 text-[clamp(1.3rem,4.5vw,1.9rem)] font-extrabold leading-relaxed" dir="auto">
                {user.name}
                {isOwn && (
                  <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-bold text-accent">شما</span>
                )}
              </h1>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
                <span className="rounded-full bg-card px-3 py-1 text-mute"><Users size={15} aria-hidden className="ph" /> {faNum(followersOf(user.id).length)} فالوکننده</span>
                <span className="rounded-full bg-card px-3 py-1 text-mute"><User size={15} aria-hidden className="ph" /> {faNum(followingOf(user.id).length)} فالو‌شده</span>
                <span className="rounded-full bg-card px-3 py-1 text-mute"><FilmStrip size={15} aria-hidden className="ph" /> {faNum(items.length)} عنوان</span>
                <span className="rounded-full bg-card px-3 py-1 text-mute"><ChatCircleText size={15} aria-hidden className="ph" /> {faNum(notedCount)} نظر</span>
              </div>
            </div>
            {/* فالو/آنفالو برای بینندهٔ لاگین‌شده */}
            {!isOwn && viewer && (
              <button
                onClick={toggleFollow}
                className={`rounded-xl px-4 py-2.5 text-[13px] font-bold transition ${
                  isFollowing(viewer.id, user.id)
                    ? "border border-line bg-card text-mute hover:border-danger hover:text-danger"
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
              {isOwn && (
                <SelectManage onClick={() => setManageGroup("origins")} label="ویرایش و حذف گزینه‌های کشور…" />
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
              {isOwn && <SelectManage onClick={() => setManageGroup("types")} label="ویرایش و حذف گزینه‌های نوع…" />}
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
              {isOwn && <SelectManage onClick={() => setManageGroup("states")} label="ویرایش و حذف گزینه‌های نظر…" />}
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
              {isOwn && <SelectManage onClick={() => setManageGroup("genres")} label="ویرایش و حذف گزینه‌های ژانر…" />}
            </SelectContent>
          </Select>
        </FilterCell>
      </div>

      {/* v6.13 — چیپ فیلترهای فعال: هر فیلتر با × حذف می‌شود؛ «پاک‌کردن همه» یک‌جا تخلیه می‌کند */}
      {(() => {
        const chips: { label: string; clear: () => void }[] = [];
        if (filter.origin !== "all")
          chips.push({ label: origins.find((o) => o.key === filter.origin)?.fa ?? filter.origin, clear: () => setF({ origin: "all" }) });
        if (filter.type !== "all")
          chips.push({ label: types.find((tp) => tp.key === filter.type)?.fa ?? filter.type, clear: () => setF({ type: "all" }) });
        if (filter.state !== "all")
          chips.push({
            label: filter.state === "none" ? "بدون نظر" : stateOptions.find((s) => s.key === filter.state)?.fa ?? filter.state,
            clear: () => setF({ state: "all" }),
          });
        if (filter.genre !== "all")
          chips.push({
            label: filter.genre === "none" ? "بدون ژانر" : genres.find((g) => g.key === filter.genre)?.fa ?? filter.genre,
            clear: () => setF({ genre: "all" }),
          });
        if (filter.q.trim())
          chips.push({ label: `«${filter.q.trim()}»`, clear: () => setF({ q: "" }) });
        if (!chips.length) return null;
        return (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11.5px] text-faint">فیلتر فعال:</span>
            {chips.map((c, i) => (
              <span
                key={i}
                className="flex items-center gap-1.5 rounded-full bg-accent/12 py-1 pl-1.5 pr-3 text-[11.5px] font-bold text-accent"
              >
                {c.label}
                <button
                  onClick={c.clear}
                  className="grid size-[18px] cursor-pointer place-items-center rounded-full bg-accent/20 text-[10px] leading-none transition hover:bg-accent/40"
                  aria-label={`حذف فیلتر ${c.label}`}
                  title="حذف این فیلتر"
                >
                  <span aria-hidden>×</span>
                </button>
              </span>
            ))}
            {chips.length > 1 && (
              <button
                onClick={() => setF({ origin: "all", type: "all", state: "all", genre: "all", q: "" })}
                className="cursor-pointer rounded-full border border-line px-3 py-1 text-[11.5px] text-mute transition hover:border-danger hover:text-danger"
              >
                پاک‌کردن همه
              </button>
            )}
          </div>
        );
      })()}

      {/* تولبار */}
      <div className="mt-3 flex flex-wrap gap-2.5">
        {/* v6.16.3 — جست‌وجوی اصلی با ذره‌بین و ضربدرِ پاک‌کردن */}
        <ClearableInput
          value={filter.q}
          onChange={(e) => setF({ q: e.target.value })}
          onClear={() => setF({ q: "" })}
          placeholder="جستجوی عنوان، ژانر، سال یا نظر…"
          className="min-w-0 grow basis-[210px]"
          inputClassName="bg-panel"
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
          }
        />
        <div className="min-w-0 grow basis-[150px]">
          <Select value={filter.sort} onValueChange={(v) => setF({ sort: v as Filter["sort"] })}>
            <SelectTrigger aria-label="مرتب‌سازی">
              <span className="truncate">
                مرتب‌سازی: <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="alpha">الفبایی</SelectItem>
              <SelectItem value="year">سال (جدیدترین)</SelectItem>
              <SelectItem value="yearOld">سال (قدیمی‌ترین)</SelectItem>
              <SelectItem value="added">ترتیب افزودن</SelectItem>
              <SelectItem value="imdb">امتیاز IMDb</SelectItem>
              <SelectItem value="watched">تاریخ تماشا</SelectItem> {/* v6.19 */}
            </SelectContent>
          </Select>
        </div>
        {/* v6.19 — فیلتر حداقل «امتیاز من» (spec §۳٫۲) */}
        {isOwn && (
          <div className="min-w-0 grow basis-[140px]">
            <Select
              value={filter.rateMin ?? "all"}
              onValueChange={(v) => setF({ rateMin: v === "all" ? undefined : v })}
            >
              <SelectTrigger aria-label="حداقل امتیاز من">
                <span className="truncate">
                  امتیاز من:{" "}
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه</SelectItem>
                <SelectItem value="7">۷ و بالاتر</SelectItem>
                <SelectItem value="8">۸ و بالاتر</SelectItem>
                <SelectItem value="9">۹ و بالاتر</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <Button variant="outline" onClick={dice}><DiceFive size={15} aria-hidden className="ph" /> شانسی</Button>
        <Button variant="outline" onClick={share}><LinkSimple size={15} aria-hidden className="ph" /> اشتراک‌گذاری</Button>
        {isOwn && <Button onClick={openNew}><Plus size={15} aria-hidden className="ph" /> افزودن</Button>}
      </div>

      {/* تیتر بخش لیست — دستهٔ فعال را بزرگ نشان می‌دهد */}
      <div ref={gridTop} className="mt-6">
        <h2 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[clamp(1.25rem,4.5vw,1.65rem)] font-extrabold leading-relaxed">
          {filter.origin === "all" ? (
            <span className="text-[1.1em] leading-none"><FilmSlate size={17} aria-hidden className="ph" /></span>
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
            {filter.q.trim() && (
              <span className="rounded-full bg-panel px-2.5 py-0.5" dir="auto">
                «{filter.q.trim()}»
              </span>
            )}
          </div>
        )}
      </div>

      <main className="mt-3">
        <section className="anim-grid grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 min-[820px]:grid-cols-4 min-[1024px]:grid-cols-5">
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
          <div className="rounded-3xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
            <div className="text-5xl"><FilmSlate size={48} aria-hidden className="ph" /></div>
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
                  <Plus size={15} aria-hidden className="ph" /> افزودن اولین عنوان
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
          <div className="rounded-2xl border border-dashed border-line px-4 py-9 min-[900px]:py-11 text-center text-mute">
            <div className="mb-2 text-3xl"><Popcorn size={17} aria-hidden className="ph" /></div>
            چیزی پیدا نشد؛ فیلتر یا عبارت جستجو را عوض کن.
          </div>
        ) : null}

        {/* ---------- صفحه‌بندی (شادcn) ---------- */}
        {visible.length > 0 && totalPages > 1 && (
          <Pagination className="mt-6">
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

      <footer className="pb-10 pt-8 text-center text-[13px] text-faint">
        FilmFolio · لیستِ {user.name} · {faNum(items.length)} عنوان · پوسترها از Wikipedia/Wikidata
      </footer>

      {/* دیالوگ جزئیات عنوان */}
      <DetailDialog
        item={detailItem}
        customOrigins={store.origins}
        customTypes={store.types}
        customStates={store.states}
        customGenres={store.genres}
        readOnly={readOnly}
        ownerUid={uid}
        viewer={viewer}
        onPatch={isOwn ? patchItem : undefined}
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

      {/* v6.16 — مودال مدیریت گزینه‌های فیلتر (باز از داخل خود دراپ‌داون) */}
      {manageGroup && (
        <FilterOptionsDialog
          group={manageGroup}
          store={store}
          uid={uid}
          userName={user.name}
          onClose={() => setManageGroup(null)}
          onChange={(ns) => setStore(ns)}
        />
      )}

      {/* دیالوگ شانسی — با پوستر، امتیاز و بارش کاغذرنگی (v5.1) */}
      {pick && (
        <>
          <div className="fixed inset-0 z-40 bg-[rgba(8,4,18,0.7)] backdrop-blur-[2px]" onClick={() => setPick(null)} />
          <dialog open className="fixed inset-0 z-50 m-auto h-fit max-h-[88dvh] w-[min(94vw,540px)] overflow-y-auto rounded-2xl border border-line bg-panel p-4 text-center text-ink thin-scroll min-[480px]:p-6">
            {/* بارش کاغذرنگی — key={burst} باعث می‌شود با هر انتخاب شانسی انیمیشن از نو اجرا شود */}
            <div key={burst} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
              {confetti.map((p, i) => (
                <span
                  key={i}
                  className="confetti-piece"
                  style={
                    {
                      left: p.left,
                      background: p.color,
                      width: p.w,
                      height: p.circle ? p.w : p.h,
                      borderRadius: p.circle ? "50%" : 2,
                      "--dx": p.dx,
                      "--rot": p.rot,
                      "--delay": p.delay,
                      "--dur": p.dur,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
            <div className="relative">
              <div className="text-4xl"><DiceFive size={40} aria-hidden className="ph" /></div>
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
              {/* v6.16.4 — تریلر و خلاصهٔ داستان هم داخل مودال شانسی */}
              {(() => {
                const tv = trailerVideo(pick);
                return tv && "vid" in tv ? (
                  <div className="mt-4 overflow-hidden rounded-xl border border-line">
                    <TrailerFacade vid={tv.vid} />
                  </div>
                ) : tv && "external" in tv ? (
                  <a
                    href={tv.external}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="mt-4 block truncate rounded-xl border border-line bg-card px-3.5 py-2.5 text-center text-[12px] font-bold text-accent transition hover:border-accent"
                  >
                    تماشای تریلر ثبت‌شده ↗
                  </a>
                ) : (
                  <a
                    href={trailerSearchUrl(pick.t, pick.year)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2.5 text-center text-[12px] font-bold text-accent transition hover:border-accent"
                  >
                    <PlayCircle size={15} aria-hidden className="ph" /> تماشای تریلر در یوتیوب
                  </a>
                );
              })()}
              {pick.summary && (
                <div className="mt-3 text-right">
                  <div className="mb-0.5 flex items-center gap-1 text-[11px] font-bold text-faint">
                    <BookOpen size={13} aria-hidden className="ph" /> خلاصهٔ داستان
                  </div>
                  <p className="line-clamp-4 whitespace-pre-wrap text-[12px] leading-6 text-mute" dir="auto">
                    {pick.summary}
                  </p>
                </div>
              )}
              <div className="mt-5 flex justify-center gap-2.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPick(visible[Math.floor(Math.random() * visible.length)]);
                    setBurst((b) => b + 1); // بارش تازه
                  }}
                  className="rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-accent"
                >
                  <DiceFive size={15} aria-hidden className="ph" /> یکی دیگر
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
        className={`fixed bottom-5 left-1/2 z-50 max-w-[88vw] -translate-x-1/2 rounded-xl border border-accent bg-card px-5 py-2.5 text-center text-[13px] transition ${toast ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
        role="status"
      >
        {toast}
      </div>
    </div>
  );
}
