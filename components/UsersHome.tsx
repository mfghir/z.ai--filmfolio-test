"use client";

import { useMemo } from "react";
import { deriveItems, loadStore, loadUsers, type AppUser } from "@/lib/storage";
import { faNum } from "@/lib/constants";

/* رنگ آواتار — از نام کاربر به‌صورت پایدار */
const AVATAR_COLORS = ["#a78bfa", "#f6a12c", "#2dd4a8", "#f472b6", "#38bdf8", "#fb923c"];
const avatarColor = (name: string) => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

/* صفحهٔ خانه پس از ورود — لیست کاربران FilmFolio (بر اساس کیس‌استادی:
   صفحهٔ خانه → کارت کاربران → پروفایل کاربر) */
export default function UsersHome({
  me,
  onOpen,
  onLogout,
}: {
  me: AppUser;
  onOpen: (uid: string) => void;
  onLogout: () => void;
}) {
  /* آمار هر پروفایل از دادهٔ خودش محاسبه می‌شود */
  const cards = useMemo(() => {
    const users = loadUsers();
    const ordered = [me, ...users.filter((u) => u.id !== me.id)];
    return ordered.map((u) => {
      const items = deriveItems(loadStore(u.id));
      const noted = items.filter((it) => it.state).length;
      const liked = items.filter((it) => it.vote === 1).length;
      return { u, total: items.length, noted, liked };
    });
    // کامپوننت با هر ناوبری از نو ساخته می‌شود؛ آمار تازه است
  }, [me]);

  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-4 py-6 min-[480px]:px-6">
      {/* هدر */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl">🎬</span>
          <span className="text-[16px] font-extrabold tracking-wide text-ink" dir="ltr">
            FilmFolio
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="rounded-full border border-line bg-panel px-3.5 py-2 text-[13px] text-mute">
            سلام، <b className="text-ink">{me.name}</b> 👋
          </span>
          <button
            onClick={onLogout}
            className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[13px] text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
          >
            خروج
          </button>
        </div>
      </header>

      <div className="mt-8">
        <h1 className="text-[clamp(1.35rem,5vw,2rem)] font-extrabold leading-relaxed">
          کاربران FilmFolio
        </h1>
        <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
          روی کارت هر کاربر بزن تا لیست فیلم‌ها و سریال‌هایی که دیده را با نظراتش ببینی.
        </p>
      </div>

      {/* کارت کاربران */}
      <div className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[760px]:grid-cols-3">
        {cards.map(({ u, total, noted, liked }) => {
          const ac = avatarColor(u.name);
          const isMe = u.id === me.id;
          return (
            <button
              key={u.id}
              onClick={() => onOpen(u.id)}
              title={`پروفایل ${u.name}`}
              className={`flex items-center gap-3.5 rounded-2xl border p-4 text-right transition hover:-translate-y-0.5 ${
                isMe
                  ? "border-accent/70 bg-accent/5"
                  : "border-line bg-panel hover:border-[#39415a]"
              }`}
            >
              <span
                className="grid size-13 shrink-0 place-items-center rounded-2xl text-[20px] font-extrabold text-white"
                style={{ background: ac, width: 52, height: 52 }}
                aria-hidden
              >
                {u.name.trim().charAt(0) || "؟"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <b className="text-[15px]" dir="auto">
                    {u.name}
                  </b>
                  {isMe && (
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10.5px] font-bold text-accent">
                      شما
                    </span>
                  )}
                </span>
                <span className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-faint">
                  <span className="rounded-full bg-card px-2 py-0.5">{faNum(total)} عنوان</span>
                  <span className="rounded-full bg-card px-2 py-0.5">{faNum(noted)} نظر</span>
                  {liked > 0 && (
                    <span className="rounded-full bg-card px-2 py-0.5">👍 {faNum(liked)}</span>
                  )}
                </span>
              </span>
              <span className="shrink-0 text-[12px] text-faint">→</span>
            </button>
          );
        })}
      </div>

      <footer className="pb-8 pt-10 text-center text-[12.5px] text-faint">
        FilmFolio — ایده از کیس‌استادی تجربهٔ کاربر: ثبت لیست فیلم‌های دیده‌شده و اشتراک‌گذاری نظرات.
        نسخهٔ نمایشی بدون سرور؛ داده‌ها در همین مرورگر می‌مانند.
      </footer>
    </div>
  );
}
