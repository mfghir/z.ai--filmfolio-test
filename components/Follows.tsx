"use client";

import { MagnifyingGlass } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useState } from "react";
import Avatar from "@/components/Avatar";
import { faNum } from "@/lib/constants";
import {
  followUser,
  followersOf,
  followingOf,
  isFollowing,
  loadUsers,
  logActivity,
  unfollowUser,
  type AppUser,
} from "@/lib/storage";

type Tab = "following" | "followers" | "all";

/* صفحهٔ فالوها — دنبال‌شده‌ها، فالوکننده‌ها و همهٔ کاربران با دکمهٔ فالو
   v6.19 — جست‌وجوی کاربر (نام) طبق §۳٫۵ spec */
export default function Follows({
  me,
  onOpenProfile,
}: {
  me: AppUser;
  onOpenProfile: (uid: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("following");
  const [tick, setTick] = useState(0); // بعد از فالو/آنفالو دوباره محاسبه شود
  const [q, setQ] = useState("");

  const users = loadUsers().filter((u) => u.id !== me.id); // خودم در لیست‌ها نیست
  const following = followingOf(me.id);
  const followers = followersOf(me.id);

  /* فیلتر تب + جست‌وجو */
  const shown = users.filter((u) => {
    if (tab === "following" ? !following.includes(u.id) : tab === "followers" ? !followers.includes(u.id) : false)
      return false;
    const query = q.trim().toLowerCase();
    if (query) {
      return (
        u.name.toLowerCase().includes(query) ||
        (u.email ?? "").toLowerCase().includes(query)
      );
    }
    return true;
  });

  const toggle = (u: AppUser) => {
    if (isFollowing(me.id, u.id)) {
      unfollowUser(me.id, u.id);
      logActivity("unfollow", me.id, me.name, u.name);
    } else {
      followUser(me.id, u.id);
      logActivity("follow", me.id, me.name, u.name);
    }
    setTick((t) => t + 1);
  };

  const tabBtn = (key: Tab, label: string, count: number) => (
    <button
      key={key}
      onClick={() => setTab(key)}
      className={`rounded-lg px-3 py-2 text-[12.5px] transition sm:px-4 ${
        tab === key ? "bg-accent font-bold text-accent-ink" : "text-mute hover:text-ink"
      }`}
    >
      {label} ({faNum(count)})
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">فالوها</h1>
      <p className="mt-1 text-[13px] text-mute">
        آدم‌های FilmFolio را فالو کن تا لیست‌شان را دنبال کنی؛ فالوکننده‌هایت را هم همین‌جا می‌بینی.
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl border border-line bg-card p-1.5">
        {tabBtn("following", "دنبال‌شده‌ها", following.length)}
        {tabBtn("followers", "فالوکننده‌ها", followers.length)}
        {tabBtn("all", "همهٔ کاربران", users.length)}
      </div>

      {/* v6.19 — جست‌وجو */}
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
        <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="جست‌وجوی کاربر بر اساس نام…"
          aria-label="جست‌وجوی کاربر"
          className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
          dir="auto"
        />
        {q && (
          <button onClick={() => setQ("")} className="text-[11.5px] text-faint hover:text-mute" aria-label="پاک‌کردن جست‌وجو">
            ✕
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 min-[860px]:grid-cols-3">
        {shown.length ? (
          shown.map((u) => {
            const followed = isFollowing(me.id, u.id);
            return (
              <div
                key={u.id + "-" + tick}
                className="flex items-center gap-3 rounded-2xl border border-line bg-panel p-3.5"
              >
                <button
                  onClick={() => onOpenProfile(u.id)}
                  title={`پروفایل ${u.name}`}
                  className="flex min-w-0 flex-1 items-center gap-3 text-right"
                >
                  <Avatar uid={u.id} name={u.name} size={44} />
                  <span className="min-w-0">
                    <b className="block truncate text-[13.5px]" dir="auto">
                      {u.name}
                    </b>
                    <span className="text-[11px] text-faint">
                      {faNum(followersOf(u.id).length)} فالوکننده
                      {u.provider === "google" ? " · Google" : ""}
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => toggle(u)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-[12px] font-bold transition ${
                    followed
                      ? "border border-line bg-card text-mute hover:border-danger hover:text-danger"
                      : "bg-accent text-accent-ink hover:brightness-110"
                  }`}
                >
                  {followed ? "✓ فالو‌شده" : "+ فالو"}
                </button>
              </div>
            );
          })
        ) : (
          <p className="col-span-full rounded-2xl border border-line bg-panel px-4 py-8 text-center text-[13px] text-mute">
            {q
              ? "کاربری با این نام پیدا نشد."
              : tab === "following"
                ? "هنوز کسی را فالو نکردی — از تب «همهٔ کاربران» شروع کن."
                : tab === "followers"
                  ? "هنوز کسی تو را فالو نکرده."
                  : "کاربر دیگری ثبت‌نام نکرده."}
          </p>
        )}
      </div>
    </div>
  );
}
