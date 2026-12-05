"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AddDialog, { type FormResult } from "@/components/AddDialog";
import DetailDialog from "@/components/DetailDialog";
import MovieCard from "@/components/MovieCard";
import { faNum, STATES, originFa, ORIGIN_COLORS, ORIGIN_FLAGS, typeFa } from "@/lib/constants";
import Avatar from "@/components/Avatar";
import {
  allOrigins,
  allTypes,
  deriveItems,
  emptyStore,
  followUser,
  followersOf,
  isFollowing,
  loadStore,
  saveStore,
  logActivity,
  unfollowUser,
  type AppUser,
} from "@/lib/storage";
import type { Filter, Item, Store } from "@/lib/types";

/* تعداد کارت در هر صفحه */
const PER_PAGE = 24;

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
}: {
  user: AppUser;
  isOwn: boolean; // پروفایل خود کاربر → ویرایش آزاد؛ دیگران و مهمان → فقط نمایش
  onHome: () => void;
  onLogout: () => void;
  onLogin: () => void;
  embedded?: boolean;
  viewer?: AppUser | null;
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
    q: "",
    sort: "alpha",
  });
  const [dialogItem, setDialogItem] = useState<Item | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [pick, setPick] = useState<Item | null>(null);
  const [detailItem, setDetailItem] = useState<Item | null>(null);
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

  const countBy = (fn: (it: Item) => boolean) =>
    faNum(items.filter(fn).length);

  const visible = useMemo(() => {
    let list = items.filter(
      (it) =>
        (filter.origin === "all" || it.origin === filter.origin) &&
        (filter.type === "all" || it.type === filter.type) &&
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
      setF({ origin: data.origin, type: "all", state: "all", q: "", sort: "added" });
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

  /* لایک/دیس‌لایک — مستقیم روی داده ذخیره می‌شود */
  const setItemVote = (it: Item, v: 1 | -1 | 0) => {
    setStore((s) => {
      const ns: Store = { ...s, added: [...s.added], edits: { ...s.edits } };
      if (it.id.startsWith("u-")) {
        ns.added = ns.added.map((x) => (x.id === it.id ? { ...x, vote: v } : x));
      } else {
        ns.edits[it.id] = { ...ns.edits[it.id], vote: v };
      }
      saveStore(ns, uid);
      return ns;
    });
    logActivity(v === 1 ? "like" : v === -1 ? "dislike" : "vote-clear", uid, user.name, it.t);
    // مودال جزئیات هم لحظه‌ای به‌روز شود
    setDetailItem((d) => (d && d.id === it.id ? { ...d, vote: v } : d));
  };

  const addOriginKey = (fa: string) => {
    const key = "o-" + fa.trim().slice(0, 12) + "-" + Math.random().toString(36).slice(2, 5);
    setStore((s) => {
      const ns = { ...s, origins: [...s.origins, { key, fa: fa.trim() }] };
      saveStore(ns, uid);
      return ns;
    });
    logActivity("add-origin", uid, user.name, fa.trim());
    return key;
  };

  const addTypeKey = (fa: string) => {
    const key = "t-" + fa.trim().slice(0, 12) + "-" + Math.random().toString(36).slice(2, 5);
    setStore((s) => {
      const ns = { ...s, types: [...s.types, { key, fa: fa.trim() }] };
      saveStore(ns, uid);
      return ns;
    });
    logActivity("add-type", uid, user.name, fa.trim());
    return key;
  };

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

  const reset = () => {
    if (!confirm("همهٔ تغییرات این پروفایل پاک شود و فهرست به حالت اولیهٔ شیت برگردد؟")) return;
    saveStore(emptyStore(), uid);
    logActivity("reset-data", uid, user.name);
    location.reload();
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
  const pill = (small = false) =>
    `inline-flex shrink-0 items-center gap-2 rounded-full border transition cursor-pointer ${
      small ? "px-3.5 py-2 text-[12.5px]" : "px-[18px] py-[10px] text-[13.5px]"
    }`;
  const pillOn = "border-accent bg-accent/10 text-ink";
  const pillOff = "border-line bg-panel text-mute hover:border-[#39415a]";

  return (
    <div className={embedded ? "" : "mx-auto max-w-6xl px-4 min-[480px]:px-6"}>
      <div className="h-2.5 w-full opacity-55 [background:repeating-linear-gradient(90deg,var(--color-line)_0_14px,transparent_14px_28px)]" />

      {/* هدر FilmFolio — برند + بازگشت به کاربران + کاربر جاری (در حالت embedded، چیدمان ساید‌بار جایگزین است) */}
      {!embedded && (
      <header className="pt-6 min-[480px]:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🎬</span>
            <span className="text-[16px] font-extrabold tracking-wide text-ink" dir="ltr">
              FilmFolio
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onHome}
              className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-[#39415a] hover:text-ink"
            >
              → خانه
            </button>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute">
              <Avatar uid={user.id} name={user.name} size={26} />
              لیستِ: <b className="text-ink" dir="auto">{user.name}</b>
            </span>
            {/* خروج برای هر بینندهٔ لاگین‌شده؛ «ورود» فقط برای مهمان */}
            {viewer || isOwn ? (
              <button
                onClick={onLogout}
                className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
              >
                خروج
              </button>
            ) : (
              <button
                onClick={onLogin}
                className="rounded-xl bg-accent px-3.5 py-2 text-[13px] font-bold text-accent-ink"
              >
                ورود
              </button>
            )}
          </div>
        </div>

        <h1 className="mt-4 bg-gradient-to-l from-accent via-[#f6d98a] to-accent bg-clip-text text-[clamp(1.5rem,5.5vw,2.6rem)] font-extrabold leading-[1.45] text-transparent">
          {isOwn ? (
            <>
              هر چیزی که دیدم،
              <br />
              با یک کلمه نظر
            </>
          ) : (
            <>پروندهٔ فیلم‌های {user.name}</>
          )}
        </h1>
        <p className="mt-2.5 max-w-[60ch] text-[14px] min-[480px]:text-[15px] text-mute">
          {isOwn ? (
            <>
              لیست شخصی فیلم‌ها، سریال‌ها و انیمه‌هایی که تماشا کردی — کره‌ای، هالیوودی، چینی و ژاپنی.
              می‌شود نظر داد، عنوان و دستهٔ جدید اضافه کرد و لینکش را با بقیه به اشتراک گذاشت.
            </>
          ) : (
            <>
              لیست فیلم‌ها و سریال‌هایی که {user.name} دیده — با نظراتش. این لیست فقط برای دیدن است؛
              برای تغییر آن باید با حساب خودت وارد شوی.
            </>
          )}
        </p>
        {readOnly && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-1.5 text-[12px] text-faint">
              👁 حالت نمایش — لیستِ {user.name}
            </span>
            <span key={`fol-${fTick}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-1.5 text-[12px] text-faint">
              👥 {faNum(followersOf(user.id).length)} فالوکننده
            </span>
            {viewer ? (
              <button
                onClick={toggleFollow}
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold transition ${
                  isFollowing(viewer.id, user.id)
                    ? "border border-line bg-card text-mute hover:border-[#f87171] hover:text-[#f87171]"
                    : "bg-accent text-accent-ink hover:brightness-110"
                }`}
              >
                {isFollowing(viewer.id, user.id) ? "✓ فالو‌شده — لغو" : `+ فالو ${user.name}`}
              </button>
            ) : (
              <button
                onClick={onLogin}
                className="rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-bold text-accent-ink"
              >
                ورود برای فالو و ویرایش لیست خودت
              </button>
            )}
          </div>
        )}
      </header>
      )}

      {/* فیلتر دستهٔ اصلی */}
      <div className="thin-scroll mt-6 flex gap-2.5 overflow-x-auto pb-2">
        <button className={`${pill()} ${filter.origin === "all" ? pillOn : pillOff}`} onClick={() => setF({ origin: "all" })}>
          <span className="text-[15px] leading-none">🎬</span>
          همه <b className="text-[15px]">{faNum(items.length)}</b>
        </button>
        {origins.map((o) => (
          <button
            key={o.key}
            className={`${pill()} ${filter.origin === o.key ? pillOn : pillOff}`}
            onClick={() => setF({ origin: o.key })}
          >
            {/* پرچم کشور برای دسته‌های اصلی؛ دسته‌های سفارشی نقطهٔ رنگی */}
            {ORIGIN_FLAGS[o.key] ? (
              <img
                src={`https://flagcdn.com/w40/${ORIGIN_FLAGS[o.key]}.png`}
                alt=""
                width={22}
                height={15}
                loading="lazy"
                className="rounded-[3px] border border-line/60 object-cover"
              />
            ) : (
              <span className="size-2 rounded-full" style={{ background: ORIGIN_COLORS[o.key] ?? "#8b93a7" }} />
            )}
            {o.fa} <b className="text-[15px]">{countBy((it) => it.origin === o.key)}</b>
          </button>
        ))}
      </div>

      {/* فیلتر نوع */}
      <div className="thin-scroll mt-2 flex gap-2 overflow-x-auto pb-2">
        <button className={`${pill(true)} ${filter.type === "all" ? pillOn : pillOff}`} onClick={() => setF({ type: "all" })}>
          همهٔ انواع
        </button>
        {types.map((tp) => (
          <button key={tp.key} className={`${pill(true)} ${filter.type === tp.key ? pillOn : pillOff}`} onClick={() => setF({ type: tp.key })}>
            {tp.fa} <b>{countBy((it) => it.type === tp.key)}</b>
          </button>
        ))}
      </div>

      {/* فیلتر نظر */}
      <div className="thin-scroll mt-2 flex gap-2 overflow-x-auto pb-2">
        <button className={`${pill(true)} ${filter.state === "all" ? pillOn : pillOff}`} onClick={() => setF({ state: "all" })}>
          همهٔ نظرات
        </button>
        {STATES.map((s) => (
          <button
            key={s.key}
            className={`${pill(true)} ${filter.state === s.key ? pillOn : pillOff}`}
            style={filter.state === s.key ? { borderColor: s.color, background: s.color + "22" } : undefined}
            onClick={() => setF({ state: s.key })}
          >
            {s.key} <b>{countBy((it) => it.state === s.key)}</b>
          </button>
        ))}
        <button className={`${pill(true)} ${filter.state === "none" ? pillOn : pillOff}`} onClick={() => setF({ state: "none" })}>
          بدون نظر <b>{countBy((it) => it.state === "")}</b>
        </button>
      </div>

      {/* تولبار */}
      <div className="mt-3 flex flex-wrap gap-2.5">
        <div className="relative min-w-0 grow basis-[210px]">
          <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-45" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            value={filter.q}
            onChange={(e) => setF({ q: e.target.value })}
            placeholder="جستجوی نام…"
            className="w-full rounded-xl border border-line bg-panel px-3.5 py-2.5 pr-10 text-[14px] outline-none placeholder:text-faint focus:border-accent"
          />
        </div>
        <select
          value={filter.sort}
          onChange={(e) => setF({ sort: e.target.value as Filter["sort"] })}
          className="min-w-0 grow basis-[150px] rounded-xl border border-line bg-panel px-3.5 py-2.5 text-[13px] outline-none focus:border-accent"
        >
          <option value="alpha">مرتب‌سازی: الفبایی</option>
          <option value="year">مرتب‌سازی: سال (جدیدترین)</option>
          <option value="added">مرتب‌سازی: ترتیب افزودن</option>
        </select>
        <button onClick={dice} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-[13px] hover:border-[#39415a]">
          🎲 شانسی
        </button>
        <button onClick={share} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-[13px] hover:border-[#39415a]">
          🔗 اشتراک‌گذاری
        </button>
        {isOwn && (
          <button onClick={openNew} className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink">
            ＋ افزودن
          </button>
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
              style={{ background: ORIGIN_COLORS[filter.origin] ?? "#8b93a7" }}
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
        {(filter.type !== "all" || filter.state !== "all" || filter.q.trim()) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-mute">
            <span className="text-faint">فیلترشده روی این دسته:</span>
            {filter.type !== "all" && (
              <span className="rounded-full bg-panel px-2.5 py-0.5">
                {typeFa(filter.type, store.types)}
              </span>
            )}
            {filter.state !== "all" && (
              <span className="rounded-full bg-panel px-2.5 py-0.5">
                {filter.state === "none" ? "بدون نظر" : filter.state}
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
                readOnly={readOnly}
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

        {/* ---------- صفحه‌بندی ---------- */}
        {visible.length > 0 && totalPages > 1 && (
          <nav className="mt-7 flex flex-wrap items-center justify-center gap-1.5" aria-label="صفحه‌بندی">
            <button
              onClick={() => gotoPage(page - 1)}
              disabled={page === 1}
              className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[12.5px] text-mute transition hover:border-[#39415a] disabled:opacity-40"
            >
              ‹ قبلی
            </button>
            {pagesToShow().map((p, i) =>
              p === "…" ? (
                <span key={`e${i}`} className="px-1.5 text-[12px] text-faint">…</span>
              ) : (
                <button
                  key={p}
                  onClick={() => gotoPage(p)}
                  aria-current={p === page ? "page" : undefined}
                  className={
                    p === page
                      ? "min-w-8 rounded-lg bg-accent px-2.5 py-1.5 text-[12.5px] font-bold text-accent-ink"
                      : "min-w-8 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-mute transition hover:border-[#39415a]"
                  }
                >
                  {faNum(p)}
                </button>
              )
            )}
            <button
              onClick={() => gotoPage(page + 1)}
              disabled={page === totalPages}
              className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[12.5px] text-mute transition hover:border-[#39415a] disabled:opacity-40"
            >
              بعدی ›
            </button>
            <span className="ms-2 text-[12px] text-faint">
              صفحهٔ {faNum(page)} از {faNum(totalPages)}
            </span>
          </nav>
        )}
      </main>

      {isOwn && (
        <details className="mt-11 rounded-2xl border border-line bg-panel px-5 py-2">
          <summary className="cursor-pointer py-3 font-bold">پشتیبان‌گیری و انتشار نظرات برای همه</summary>
          <div className="flex flex-wrap gap-2.5 pb-3 pt-1">
            <button onClick={exportJson} className="rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-[#39415a]">
              ⬇️ خروجی JSON
            </button>
            <label className="cursor-pointer rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-[#39415a]">
              ⬆️ ورودی JSON
              <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} />
            </label>
            <button onClick={reset} className="rounded-xl border border-line px-4 py-2.5 text-[13px] text-[#f87171] hover:border-[#f87171]">
              بازگشت به دادهٔ اولیه
            </button>
          </div>
          <p className="pb-4 text-[13px] leading-7 text-faint">
            تغییرات اول در مرورگر همین دستگاه ذخیره می‌شوند. برای اینکه بقیه هم نظرات و عنوان‌های جدیدت را ببینند،
            «خروجی JSON» بگیر، محتوای آن را در فایل <code dir="ltr">data/movies.json</code> پروژه جایگزین کن و دوباره دیپلوی کن
            (راهنما در README پروژه هست). لینک لیستت را می‌توانی با دکمهٔ «اشتراک‌گذاری» بفرستی.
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
        readOnly={readOnly}
        onClose={() => setDetailItem(null)}
        onVote={setItemVote}
        onEdit={(it) => {
          setDetailItem(null);
          openEdit(it);
        }}
        onDelete={(it) => {
          setDetailItem(null);
          handleDelete(it);
        }}
      />

      {/* دیالوگ افزودن/ویرایش */}
      {dialogOpen && (
        <AddDialog
          openItem={dialogItem}
          store={store}
          onAddOrigin={addOriginKey}
          onAddType={addTypeKey}
          onClose={() => setDialogOpen(false)}
          onSubmit={handleSubmit}
        />
      )}

      {/* دیالوگ شانسی */}
      {pick && (
        <>
          <div className="fixed inset-0 z-40 bg-[rgba(5,7,12,0.65)] backdrop-blur-[2px]" onClick={() => setPick(null)} />
          <dialog open className="fixed inset-0 z-50 m-auto h-fit max-h-[88dvh] w-[min(92vw,420px)] overflow-y-auto rounded-2xl border border-line bg-panel p-5 text-center text-ink min-[480px]:p-6">
            <div className="text-4xl">🎲</div>
            <div className="mt-1 text-[13px] text-mute">از فهرست فعلی، این یکی را ببین:</div>
            <h2 className="my-3 text-xl font-bold" dir="auto">{pick.t}</h2>
            <div className="mb-4 text-[13px] text-faint">
              {originFa(pick.origin, store.origins)}
              {pick.year ? ` · ${faNum(pick.year)}` : ""}
              {pick.state ? ` · ${pick.state}` : ""}
            </div>
            <div className="flex justify-center gap-2.5">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setPick(visible[Math.floor(Math.random() * visible.length)]);
                }}
                className="rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-[#39415a]"
              >
                یکی دیگه 🎲
              </button>
              <button onClick={() => setPick(null)} className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-bold text-accent-ink">
                باشه
              </button>
            </div>
          </dialog>
        </>
      )}

      <div
        className={`fixed bottom-5 left-1/2 z-50 max-w-[88vw] -translate-x-1/2 rounded-xl border border-[#39415a] bg-[#1d2432] px-5 py-2.5 text-center text-[13px] transition ${toast ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
        role="status"
      >
        {toast}
      </div>
    </div>
  );
}
