"use client";

import { Bell, Check, Database, Eye, EyeSlash, Funnel, Globe, ImageSquare, LinkSimple, LockSimple, Moon, Palette, Printer, Sun, Trash, User, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import ConfirmModal from "@/components/ConfirmModal";
import LabelManager from "@/components/LabelManager"; // v6.15 — مدیر گزینه‌های فیلترها
import { getTheme, setTheme, type Theme } from "@/lib/theme";
import { exportJsonData, exportPdfData, importJsonFile } from "@/lib/exporters";
import { updateProfileMetaRow } from "@/lib/admin";
import { DEFAULT_GENRES } from "@/lib/constants";
import {
  catalogStore,
  clearAvatar,
  deleteUser,
  deriveItems,
  emptyStore,
  getAvatar,
  loadStore,
  logActivity,
  renameUser,
  saveStore,
  setAvatar,
  setListPrivacy,
  setUserMeta,
  type AppUser,
} from "@/lib/storage";
import type { ListPrivacy } from "@/lib/types";

/* v6.16.1 — تب‌های صفحهٔ تنظیمات: باکس‌ها به‌جای یک صفحهٔ بلند، در پنج تب بالای صفحه */
const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: "account", label: "حساب", icon: <User size={15} aria-hidden className="ph" /> },
  { key: "privacy", label: "قفل لیست", icon: <LockSimple size={15} aria-hidden className="ph" /> },
  { key: "filters", label: "گزینه‌های فیلتر", icon: <Funnel size={15} aria-hidden className="ph" /> },
  { key: "display", label: "نمایش و اعلان", icon: <Palette size={15} aria-hidden className="ph" /> },
  { key: "data", label: "داده‌های لیست", icon: <Database size={15} aria-hidden className="ph" /> },
];

type TabKey = "account" | "privacy" | "filters" | "display" | "data";

/* صفحهٔ تنظیمات — تصویر پروفایل، تغییر نام، پشتیبان، بازیابی لیست و حذف اکانت */
export default function Settings({
  me,
  onDeleted,
}: {
  me: AppUser;
  onDeleted: () => void; // پس از حذف اکانت → خروج به صفحهٔ اصلی
}) {
  const [tab, setTab] = useState<TabKey>("account");
  const [name, setName] = useState(me.name);
  const [nameMsg, setNameMsg] = useState("");
  const [delText, setDelText] = useState("");
  const [delErr, setDelErr] = useState("");
  const [avatar, setAvatarState] = useState<string | null>(() => getAvatar(me.id));
  const [avMsg, setAvMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [theme, setThemeState] = useState<Theme>("dark");
  const [resetConfirm, setResetConfirm] = useState(false);
  const [delConfirm, setDelConfirm] = useState(false);
  /* v6.4 — مجوز اعلان سیستمی مرورگر (فقط در همین مرورگر معنا دارد) */
  const [pushPerm, setPushPerm] = useState<NotificationPermission | null>(null);
  /* v6.16 — حالت قفل لیست شخصی */
  const [privacy, setPrivacyState] = useState<ListPrivacy>(me.listPrivacy ?? "public");
  const [privacyMsg, setPrivacyMsg] = useState("");
  /* v6.19 — پروفایل عمومی کامل (bio/location/محبوب‌ها) */
  const [bio, setBio] = useState(me.bio ?? "");
  const [loc, setLoc] = useState(me.location ?? "");
  const [favGenres, setFavGenres] = useState<string[]>(me.favGenres ?? []);
  const [favMovies, setFavMovies] = useState<string[]>(me.favMovies ?? []);
  const [metaMsg, setMetaMsg] = useState("");
  /* v6.19 — ترجیحات اعلان (profiles.notif_prefs) — نبود کلید = روشن */
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    comments: true,
    likes: true,
    follows: true,
    party: true,
    ...(me.notifPrefs ?? {}),
  });
  const [prefsMsg, setPrefsMsg] = useState("");

  /* عنوان‌های دیاری من — برای انتخاب «فیلم‌های محبوب» */
  const myItems = deriveItems(loadStore(me.id));

  const saveMeta = async () => {
    setMetaMsg("");
    const ok = await updateProfileMetaRow(me.id, {
      bio,
      location: loc,
      fav_genres: favGenres,
      fav_movies: favMovies,
    });
    if (!ok) {
      setMetaMsg("ذخیره در دیتابیس ناموفق بود — مهاجرت v6.19 را در Supabase اجرا کرده‌ای؟");
      return;
    }
    setUserMeta(me.id, { bio, location: loc, favGenres, favMovies });
    logActivity("profile-meta", me.id, me.name);
    setMetaMsg("پروفایل عمومی به‌روز شد ✔");
  };

  const savePrefs = async (next: Record<string, boolean>) => {
    setPrefs(next);
    const ok = await updateProfileMetaRow(me.id, { notif_prefs: next });
    if (!ok) {
      setPrefsMsg("ذخیره در دیتابیس ناموفق بود — مهاجرت v6.19 را اجرا کرده‌ای؟");
      return;
    }
    setUserMeta(me.id, { notifPrefs: next });
    setPrefsMsg("ترجیحات اعلان ذخیره شد ✔");
  };

  /* v6.16 — چهار حالت حریم خصوصی لیست شخصی */
  const PRIVACY_OPTS: { key: ListPrivacy; icon: React.ReactNode; title: string; desc: string }[] = [
    {
      key: "public",
      icon: <Globe size={17} aria-hidden className="ph" />,
      title: "عمومی",
      desc: "همه می‌بینند — در لیست کاربران، جست‌وجو و پروفایلت.",
    },
    {
      key: "followers",
      icon: <Users size={17} aria-hidden className="ph" />,
      title: "فقط فالوها",
      desc: "فقط کسانی که تو را فالو کرده‌اند یا تو فالو داری، لیستت را می‌بینند؛ بقیه پیام قفل می‌بینند.",
    },
    {
      key: "link",
      icon: <LinkSimple size={17} aria-hidden className="ph" />,
      title: "فقط با لینک",
      desc: "در هیچ صفحهٔ عمومی سایت (کاربران، سرچ، کشف) نشان داده نمی‌شوی؛ ولی هر کسی — حتی کسی که عضو سایت نیست — با لینک لیستت می‌تواند ببیند.",
    },
    {
      key: "private",
      icon: <LockSimple size={17} aria-hidden className="ph" />,
      title: "کاملاً خصوصی",
      desc: "فقط خودت لیستت را می‌بینی؛ نه در فهرست‌ها هستی و نه با لینک باز می‌شود.",
    },
  ];

  const applyPrivacy = (v: ListPrivacy) => {
    setPrivacyState(v);
    setListPrivacy(me.id, v);
    logActivity("privacy-change", me.id, me.name, v);
    setPrivacyMsg(
      v === "public"
        ? "لیستت عمومی شد ✔ همه می‌توانند ببینند."
        : v === "followers"
          ? "لیستت قفل شد — فقط فالوهایت می‌بینند ✔"
          : v === "link"
            ? "لیستت از صفحات عمومی حذف شد — فقط با لینک باز می‌شود ✔"
            : "لیستت کاملاً خصوصی شد ✔"
    );
  };

  const copyListLink = async () => {
    const url = `${location.origin}/#/u/${encodeURIComponent(me.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setPrivacyMsg("لینک لیستت کپی شد ✔ همین را برای هر کسی بفرست.");
    } catch {
      prompt("لینک لیست:", url);
    }
  };

  /* تم واقعی بعد از mount خوانده شود — با prerender تداخل نداشته باشد */
  useEffect(() => setThemeState(getTheme()), []);

  /* v6.4 — وضعیت فعلی مجوز اعلان مرورگر، بعد از mount */
  useEffect(() => {
    setPushPerm("Notification" in window ? Notification.permission : null);
  }, []);
  const askPush = async () => {
    if (!("Notification" in window)) return;
    const p = await Notification.requestPermission();
    setPushPerm(p);
    if (p === "granted") logActivity("push-enable", me.id, me.name);
  };

  /* آپلود تصویر پروفایل: خواندن فایل، برش مربع مرکزی و کوچک‌سازی به ۲۵۶px، ذخیرهٔ data URL در مرورگر */
  const handleFile = (f?: File) => {
    setAvMsg("");
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setAvMsg("فایل انتخاب‌شده عکس نیست");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setAvMsg("حجم عکس حداکثر ۵ مگابایت");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const S = 256; // خروجی مربع ۲۵۶×۲۵۶ — حجم کم برای localStorage
        const canvas = document.createElement("canvas");
        canvas.width = S;
        canvas.height = S;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setAvMsg("پردازش عکس ممکن نشد");
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, S, S);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        setAvatar(me.id, dataUrl);
        setAvatarState(dataUrl);
        logActivity("avatar", me.id, me.name);
      };
      img.onerror = () => setAvMsg("این فایل به‌عنوان عکس باز نشد");
      img.src = reader.result as string;
    };
    reader.onerror = () => setAvMsg("خواندن فایل ممکن نشد");
    reader.readAsDataURL(f);
  };

  const removeAvatar = () => {
    clearAvatar(me.id);
    setAvatarState(null);
    logActivity("avatar", me.id, me.name, "حذف تصویر");
  };

  /* تغییر نام نمایشی — داده‌ها با آیدی کاربر حفظ می‌شوند */
  const submitName = (e: React.FormEvent) => {
    e.preventDefault();
    setNameMsg("");
    if (!renameUser(me.id, name)) {
      setNameMsg("این نام قبلاً گرفته شده یا کوتاه است");
      return;
    }
    logActivity("name-change", me.id, me.name, name.trim());
    location.reload(); // نام در نشست و ساید‌بار هم به‌روز شود
  };

  const [dataMsg, setDataMsg] = useState("");
  const jsonRef = useRef<HTMLInputElement>(null);

  /* پشتیبان‌گیری و خروجی‌ها — از v5.1 این‌جاست (قبلاً بالای لیست بود) */
  const runExportJson = () => setDataMsg(exportJsonData(me.id, me.name));
  const runExportPdf = () => exportPdfData(me.id, me.name, setDataMsg);

  /* بازیابی لیست — ادمین به کاتالوگ کامل برمی‌گردد، کاربر عادی به لیست خالی (با مودال تأیید) */
  const resetList = () => {
    setResetConfirm(true);
  };
  const doReset = () => {
    setResetConfirm(false);
    saveStore(me.role === "admin" ? catalogStore() : emptyStore(), me.id);
    logActivity("reset-data", me.id, me.name);
    location.reload();
  };

  /* حذف کامل اکانت — باید نام کاربری را تایپ کند، سپس مودال تأیید نهایی */
  const deleteAccount = () => {
    setDelErr("");
    if (delText.trim() !== me.name) {
      setDelErr("برای تأیید، نام کاربری‌ات را دقیقاً بنویس");
      return;
    }
    setDelConfirm(true);
  };
  const doDeleteAccount = () => {
    setDelConfirm(false);
    deleteUser(me.id);
    logActivity("account-deleted", null, me.name);
    onDeleted();
  };

  const inputCls =
    "mt-1 w-full rounded-xl border border-line bg-panel px-4 py-3 text-[14px] outline-none placeholder:text-faint focus:border-accent";

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">تنظیمات</h1>
      <p className="mt-1 text-[13px] text-mute">نام نمایشی، قفل لیست، گزینه‌های فیلتر، ظاهر و پشتیبان‌گیری — در تب‌های زیر.</p>

      {/* v6.16.1 — تب‌ها: بالای صفحه؛ فقط بخش‌های تب فعال رندر می‌شوند */}
      <div
        role="tablist"
        aria-label="بخش‌های تنظیمات"
        className="mt-4 flex gap-1.5 overflow-x-auto rounded-xl border border-line bg-panel p-1.5 thin-scroll"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-[12.5px] transition ${
              tab === t.key ? "bg-accent font-bold text-accent-ink" : "text-mute hover:bg-card hover:text-ink"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* تصویر پروفایل + نام نمایشی (تب حساب) */}
      {tab === "account" && (
      <>
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold">تصویر پروفایل</h2>
        <p className="mt-1 text-[12px] text-faint">
          در کارت کاربران صفحهٔ اصلی، ساید‌بار، فالوها و پروفایل عمومی نشان داده می‌شود؛ به مربع برش
          می‌خورد و کوچک ذخیره می‌شود.
        </p>
        <div className="mt-3.5 flex flex-wrap items-center gap-4">
          {avatar ? (
            <img
              src={avatar}
              alt={me.name}
              className="h-16 w-16 shrink-0 rounded-2xl object-cover"
            />
          ) : (
            <Avatar uid={me.id} name={me.name} size={64} />
          )}
          <div className="flex flex-wrap gap-2.5 text-[13px]">
            <button
              onClick={() => fileRef.current?.click()}
              className="rounded-xl bg-accent px-4 py-2.5 font-bold text-accent-ink transition hover:brightness-110"
            >
              <ImageSquare size={15} aria-hidden className="ph" /> {avatar ? "تغییر تصویر" : "آپلود تصویر"}
            </button>
            {avatar && (
              <button
                onClick={removeAvatar}
                className="rounded-xl border border-line bg-card px-4 py-2.5 text-mute transition hover:border-danger hover:text-danger"
              >
                <Trash size={15} aria-hidden className="ph" /> حذف تصویر
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = ""; // انتخاب دوبارهٔ همان فایل هم کار کند
            }}
          />
        </div>
        {avMsg && <p className="mt-2.5 text-[12px] text-danger-soft">{avMsg}</p>}
      </section>

      {/* نام نمایشی */}
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold">نام نمایشی</h2>
        <p className="mt-1 text-[12px] text-faint">این نام در لیست کاربران، پروفایل عمومی و فالوها دیده می‌شود.</p>
        <form onSubmit={submitName} className="mt-3 flex flex-col gap-3 min-[480px]:flex-row min-[480px]:items-end">
          <label className="flex-1 text-[12.5px] text-mute">
            نام کاربری
            <input dir="auto" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className={inputCls} />
          </label>
          <button type="submit" className="h-fit rounded-xl bg-accent px-4 py-3 text-[13px] font-bold text-accent-ink">
            ذخیره
          </button>
        </form>
        {nameMsg && <p className="mt-2 text-[12px] text-danger-soft">{nameMsg}</p>}
      </section>

      {/* v6.19 — پروفایل عمومی کامل: بایو، موقعیت، ژانرها و فیلم‌های محبوب (spec §۳٫۷) */}
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold">پروفایل عمومی</h2>
        <p className="mt-1 text-[12px] text-faint">
          این اطلاعات در پروفایل عمومی‌ات، داشبورد و کارت کاربران دیده می‌شود — همه اختیاری است.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 min-[620px]:grid-cols-2">
          <label className="text-[12.5px] text-mute">
            بایو (معرفی کوتاه خودت)
            <textarea
              dir="auto"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={280}
              rows={3}
              placeholder="مثلاً: عاشق سینمای کره و نوآر…"
              className={`${inputCls} resize-y`}
            />
          </label>
          <label className="text-[12.5px] text-mute">
            موقعیت (شهر/کشور)
            <input
              dir="auto"
              value={loc}
              onChange={(e) => setLoc(e.target.value)}
              maxLength={60}
              placeholder="مثلاً: تهران، ایران"
              className={inputCls}
            />
          </label>
        </div>

        {/* ژانرهای محبوب */}
        <div className="mt-3.5">
          <b className="text-[12.5px] text-mute">ژانرهای محبوب</b>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DEFAULT_GENRES.map((g) => {
              const on = favGenres.includes(g.key);
              return (
                <button
                  key={g.key}
                  onClick={() => setFavGenres((s) => (on ? s.filter((x) => x !== g.key) : [...s, g.key]))}
                  aria-pressed={on}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] transition ${
                    on ? "bg-accent font-bold text-accent-ink" : "bg-card text-mute hover:text-ink"
                  }`}
                >
                  {on ? "✓ " : "+ "}
                  {g.fa}
                </button>
              );
            })}
          </div>
        </div>

        {/* فیلم‌های محبوب — از دیاری خودم */}
        {myItems.length > 0 && (
          <div className="mt-3.5">
            <b className="text-[12.5px] text-mute">فیلم‌ها و سریال‌های محبوب من</b>
            <p className="mt-0.5 text-[11px] text-faint">از عنوان‌های دیاری‌ات انتخاب کن (حداکثر ۶ تا).</p>
            <div className="mt-2 flex max-h-[150px] flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-line bg-card p-2.5 thin-scroll">
              {myItems.map((it) => {
                const on = favMovies.includes(it.id);
                return (
                  <button
                    key={it.id}
                    onClick={() =>
                      setFavMovies((s) =>
                        on ? s.filter((x) => x !== it.id) : s.length >= 6 ? s : [...s, it.id]
                      )
                    }
                    aria-pressed={on}
                    className={`max-w-[220px] truncate rounded-full px-3 py-1.5 text-[11.5px] transition ${
                      on ? "bg-accent font-bold text-accent-ink" : "bg-panel text-mute hover:text-ink"
                    }`}
                    dir="auto"
                  >
                    {on ? "✓ " : "+ "}
                    {it.t}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-3.5 flex items-center gap-2.5">
          <button
            onClick={() => void saveMeta()}
            className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110"
          >
            <Check size={15} aria-hidden className="ph" /> ذخیرهٔ پروفایل
          </button>
          {metaMsg && <p className="text-[12px] text-success">{metaMsg}</p>}
        </div>
      </section>
      </>
      )}

      {/* ظاهر سایت — تم دارک/لایت (تب نمایش) */}
      {tab === "display" && (
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold">ظاهر سایت</h2>
        <p className="mt-1 text-[12px] text-faint">تم انتخابی در همین مرورگر ذخیره می‌شود.</p>
        <div className="mt-3 flex gap-2.5">
          {(["dark", "light"] as Theme[]).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTheme(t);
                setThemeState(t);
              }}
              className={`flex-1 rounded-xl border px-4 py-3 text-[13px] transition ${
                theme === t
                  ? "border-accent bg-accent/15 font-bold text-accent"
                  : "border-line bg-card text-mute hover:text-ink"
              }`}
            >
              {t === "dark" ? <><Moon size={14} aria-hidden className="ph" /> تم دارک</> : <><Sun size={14} aria-hidden className="ph" /> تم لایت</>}
            </button>
          ))}
        </div>
      </section>
      )}

      {/* v6.16 — قفل لیست و حریم خصوصی (تب قفل لیست) */}
      {tab === "privacy" && (
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold"><LockSimple size={15} aria-hidden className="ph" /> قفل لیست و حریم خصوصی</h2>
        <p className="mt-1 text-[12px] leading-6 text-faint">
          تعیین کن لیست فیلم‌هایت چه کسانی ببینند. این حالت روی پروفایل عمومی‌ات، لیست کاربران و جست‌وجو اعمال می‌شود.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 min-[620px]:grid-cols-2">
          {PRIVACY_OPTS.map((o) => (
            <button
              key={o.key}
              onClick={() => applyPrivacy(o.key)}
              aria-pressed={privacy === o.key}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-right transition ${
                privacy === o.key
                  ? "border-accent bg-accent/8"
                  : "border-line bg-card hover:border-faint"
              }`}
            >
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                  privacy === o.key ? "bg-accent/15 text-accent" : "bg-panel text-mute"
                }`}
                aria-hidden
              >
                {o.icon}
              </span>
              <span className="min-w-0 flex-1">
                <b className="flex items-center gap-1.5 text-[13px]" dir="auto">
                  {o.title}
                  {privacy === o.key && <Check size={13} aria-hidden className="ph text-accent" />}
                </b>
                <span className="mt-0.5 block text-[11.5px] leading-6 text-faint">{o.desc}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            onClick={copyListLink}
            className="rounded-xl border border-line bg-card px-4 py-2.5 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
          >
            <LinkSimple size={15} aria-hidden className="ph" /> کپی لینک لیست من
          </button>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-faint">
            <Eye size={13} aria-hidden className="ph" />
            حالت فعلی: <b className="text-ink">{PRIVACY_OPTS.find((o) => o.key === privacy)?.title}</b>
            <EyeSlash size={13} aria-hidden className="ph" />
          </span>
        </div>
        {privacyMsg && <p className="mt-2 text-[12px] text-success">{privacyMsg}</p>}
      </section>
      )}

      {/* v6.15 — مدیریت گزینه‌های فیلترها (تب گزینه‌های فیلتر) */}
      {tab === "filters" && (
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold">گزینه‌های فیلترها</h2>
        <p className="mt-1 text-[12px] leading-6 text-faint">
          چهار فیلتر لیست (کشور، نوع، نظر من، ژانر) را مدیریت کن: نام هر گزینه — حتی گزینه‌های از پیش
          موجود — را عوض کن، از فهرست حذفش کن یا برگردان. از v6.16 همین مدیریت با ردیف «ویرایش و حذف
          گزینه‌ها…» داخل خود هر دراپ‌داون فیلتر هم باز می‌شود.
        </p>
        <div className="mt-3">
          <LabelManager uid={me.id} userName={me.name} />
        </div>
      </section>
      )}

      {/* v6.4 — اعلان‌های مرورگر (تب نمایش و اعلان) */}
      {tab === "display" && (
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold"><Bell size={15} aria-hidden className="ph" /> اعلان‌های مرورگر</h2>
        <p className="mt-1 text-[12px] leading-6 text-faint">
          با فعال‌کردن، وقتی کسی روی فیلم‌هایت کامنت می‌گذارد یا تو را منشن می‌کند و تب سایت در پس‌زمینه است،
          اعلان سیستمی مرورگر می‌بینی. تصمیم را مرورگر می‌گیرد و در همین مرورگر ذخیره می‌شود.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {pushPerm === null ? (
            <span className="text-[12px] text-faint">مرورگر تو اعلان سیستمی را پشتیبانی نمی‌کند.</span>
          ) : (
            <>
              <span
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold ${
                  pushPerm === "granted"
                    ? "bg-success/12 text-success"
                    : pushPerm === "denied"
                      ? "bg-danger/12 text-danger-soft"
                      : "bg-card text-mute"
                }`}
              >
                {pushPerm === "granted" ? "فعال ✔" : pushPerm === "denied" ? "مسدود ✕" : "فعال نشده"}
              </span>
              {pushPerm === "default" && (
                <button
                  onClick={() => void askPush()}
                  className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110"
                >
                  فعال‌کردن اعلان‌ها
                </button>
              )}
              {pushPerm === "denied" && (
                <span className="text-[11.5px] text-faint">
                  در تنظیمات مرورگر، مجوز اعلان این سایت را بازگردان و صفحه را تازه کن.
                </span>
              )}
            </>
          )}
        </div>
      </section>
      )}

      {/* v6.19 — ترجیحات اعلان‌های درون‌برنامه‌ای (spec §۳٫۶) — ذخیره در profiles.notif_prefs */}
      {tab === "display" && (
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold"><Bell size={15} aria-hidden className="ph" /> ترجیحات اعلان‌ها</h2>
        <p className="mt-1 text-[12px] leading-6 text-faint">
          تعیین کن کدام رخدادها برایت اعلان بسازند. اعلان‌های خاموش‌شده به‌کل ساخته نمی‌شوند — نه توست زنده، نه صندوق اعلان‌ها.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 min-[620px]:grid-cols-2">
          {(
            [
              { key: "comments", label: "کامنت روی فیلم‌های من", desc: "کسی روی عنوان‌های لیستت کامنت بنویسد" },
              { key: "likes", label: "لایک و دیس‌لایک", desc: "کسی به عنوان‌هایت رأی بدهد" },
              { key: "follows", label: "فالو شدن", desc: "کسی تو را فالو کند" },
              { key: "party", label: "دعوت به تماشای گروهی", desc: "کسی تو را به اتاق تماشا دعوت کند" },
            ] as const
          ).map((o) => (
            <button
              key={o.key}
              onClick={() => void savePrefs({ ...prefs, [o.key]: !prefs[o.key] })}
              aria-pressed={prefs[o.key] !== false}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-right transition ${
                prefs[o.key] !== false ? "border-accent bg-accent/8" : "border-line bg-card"
              }`}
            >
              <span
                className={`relative h-5 w-9 shrink-0 rounded-full transition ${prefs[o.key] !== false ? "bg-accent" : "bg-line"}`}
                aria-hidden
              >
                <span
                  className={`absolute top-0.5 size-4 rounded-full bg-panel transition-all ${
                    prefs[o.key] !== false ? "right-0.5" : "right-[18px]"
                  }`}
                />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[13px] text-ink">{o.label}</b>
                <span className="mt-0.5 block text-[11px] text-faint">{o.desc}</span>
              </span>
            </button>
          ))}
        </div>
        {prefsMsg && <p className="mt-2 text-[12px] text-success">{prefsMsg}</p>}
      </section>
      )}

      {/* پشتیبان‌گیری، خروجی‌ها و بازیابی (تب داده‌های لیست) */}
      {tab === "data" && (
      <section className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[14.5px] font-extrabold">داده‌های لیست</h2>
        <p className="mt-1 text-[12px] leading-6 text-faint">
          تغییرات اول در مرورگر همین دستگاه ذخیره می‌شوند؛ برای اینکه بقیه هم نظرات و عنوان‌های جدیدت را ببینند،
          «خروجی JSON» بگیر، محتوای آن را در فایل <code dir="ltr">data/movies.json</code> پروژه جایگزین کن و دوباره
          دیپلوی کن (راهنما در README پروژه هست). «ورودی JSON» لیست را از فایل خروجی بازمی‌گرداند.
        </p>
        <div className="mt-3 flex flex-wrap gap-2.5 text-[13px]">
          <button onClick={runExportJson} className="rounded-xl border border-line bg-card px-4 py-2.5 text-mute hover:border-accent/60 hover:text-ink">
            ⬇ خروجی JSON
          </button>
          <button
            onClick={() => jsonRef.current?.click()}
            className="rounded-xl border border-line bg-card px-4 py-2.5 text-mute hover:border-accent/60 hover:text-ink"
          >
            ⬆ ورودی JSON
          </button>
          <button onClick={runExportPdf} className="rounded-xl border border-line bg-card px-4 py-2.5 text-mute hover:border-accent/60 hover:text-ink">
            <Printer size={15} aria-hidden className="ph" /> خروجی PDF
          </button>
          <button onClick={resetList} className="rounded-xl border border-line bg-card px-4 py-2.5 text-mute hover:border-accent hover:text-admin">
            ♻ بازیابی لیست به حالت اولیه
          </button>
          <input
            ref={jsonRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              importJsonFile(me.id, me.name, e.target.files?.[0] as File, setDataMsg);
              e.target.value = ""; // انتخاب دوبارهٔ همان فایل هم کار کند
            }}
          />
        </div>
        {dataMsg && <p className="mt-2.5 text-[12px] text-success">{dataMsg}</p>}
      </section>
      )}

      {/* ناحیهٔ خطر (تب حساب) */}
      {tab === "account" && (
      <section className="mt-4 rounded-2xl border border-danger/25 bg-danger/3 p-4">
        <h2 className="text-[14.5px] font-extrabold text-danger-soft">منطقهٔ خطر</h2>
        <p className="mt-1 text-[12px] leading-6 text-faint">
          حذف اکانت یعنی پروفایل، لیست و نظراتت برای همیشه از این مرورگر پاک می‌شود. برای تأیید، نام کاربری‌ات
          (<b className="text-ink" dir="auto">{me.name}</b>) را در کادر زیر بنویس.
        </p>
        <div className="mt-3 flex flex-col gap-2.5 min-[480px]:flex-row min-[480px]:items-end">
          <label className="flex-1 text-[12.5px] text-mute">
            نام کاربری
            <input dir="auto" value={delText} onChange={(e) => setDelText(e.target.value)} placeholder={me.name} className={inputCls} />
          </label>
          <button
            onClick={deleteAccount}
            className="h-fit rounded-xl border border-danger/33 px-4 py-3 text-[13px] font-bold text-danger-soft transition hover:bg-danger/8"
          >
            حذف اکانت من
          </button>
        </div>
        {delErr && <p className="mt-2 text-[12px] text-danger-soft">{delErr}</p>}
      </section>
      )}

      {/* مودال تأیید بازیابی لیست */}
      <ConfirmModal
        open={resetConfirm}
        title="بازیابی لیست"
        message={
          me.role === "admin"
            ? "لیست ادمین به کاتالوگ کامل سایت (۵۷۳ عنوان) برگردد؟ ویرایش‌ها و عنوان‌های اضافه‌شده پاک می‌شوند."
            : "همهٔ عنوان‌ها و نظرات لیستت پاک شود؟ این کار برگشت‌پذیر نیست."
        }
        confirmLabel="بله، بازیابی کن"
        danger
        onConfirm={doReset}
        onCancel={() => setResetConfirm(false)}
      />

      {/* مودال تأیید حذف اکانت */}
      <ConfirmModal
        open={delConfirm}
        title="حذف کامل اکانت"
        message={`اکانت «${me.name}» و کل لیستش برای همیشه حذف شود؟ این کار برگشت‌پذیر نیست.`}
        confirmLabel="بله، حذف کن"
        danger
        onConfirm={doDeleteAccount}
        onCancel={() => setDelConfirm(false)}
      />
    </div>
  );
}
