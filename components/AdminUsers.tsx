"use client";

import { Eye } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo, useState } from "react";
import { faNum } from "@/lib/constants";
import { updateProfileRole } from "@/lib/db";
import {
  activityFa,
  deleteUser,
  followersOf,
  loadActivity,
  loadUsers,
  logActivity,
  setUserRole,
  userStats,
  type AppUser,
} from "@/lib/storage";

const ROLE_FA: Record<AppUser["role"], string> = {
  user: "کاربر عادی",
  moderator: "ناظر محتوا",
  admin: "ادمین",
};

/* مدیریت کاربران — جدول کامل با آمار و حذف کاربر */
export default function AdminUsers({ me, onOpenProfile }: { me: AppUser; onOpenProfile: (uid: string) => void }) {
  const [users, setUsers] = useState<AppUser[]>(() => loadUsers());
  const [tick, setTick] = useState(0);

  const rows = useMemo(() => {
    const activity = loadActivity();
    const lastSeen = new Map<string, { ts: number; a: string }>();
    for (const e of activity) {
      if (e.uid && !lastSeen.has(e.uid)) lastSeen.set(e.uid, { ts: e.ts, a: e.a });
    }
    return users.map((u) => ({ u, st: userStats(u.id), ls: lastSeen.get(u.id), fol: followersOf(u.id).length }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, tick]);

  const handleDelete = (u: AppUser) => {
    if (u.id === me.id) return; // ادمین خودش را از این‌جا حذف نمی‌کند (از تنظیمات، حذف اکانت)
    if (!confirm(`کاربر «${u.name}» و کل لیستش حذف شود؟ این کار برگشت‌پذیر نیست.`)) return;
    deleteUser(u.id);
    logActivity("user-deleted", null, me.name, u.name);
    setUsers(loadUsers());
    setTick((t) => t + 1);
  };

  /* v6.2 — تغییر نقش کاربر (کاربر/ناظر محتوا/ادمین) با محافظ‌های ایمنی */
  const handleRole = (u: AppUser, role: AppUser["role"]) => {
    if (u.id === me.id || u.role === role) return;
    if (u.role === "admin" && role !== "admin" && loadUsers().filter((x) => x.role === "admin").length <= 1) {
      alert("آخرین ادمین سایت نمی‌تواند تنزل کند — اول یک ادمین دیگر تعیین کن.");
      return;
    }
    if (!confirm(`نقش «${u.name}» به «${ROLE_FA[role]}» تغییر کند؟`)) return;
    void (async () => {
      if (!(await updateProfileRole(u.id, role))) {
        alert("ثبت نقش در دیتابیس ناموفق بود — مهاجرت v6.1 (پارتی نقش‌ها) اجرا شده است؟");
        return;
      }
      setUserRole(u.id, role);
      logActivity("role-change", me.id, me.name, `${u.name} → ${ROLE_FA[role]}`);
      setUsers(loadUsers());
      setTick((t) => t + 1);
    })();
  };

  const fmtTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString("fa-IR");
    } catch {
      return "—";
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">
        مدیریت کاربران ({faNum(users.length)} نفر)
      </h1>
      <p className="mt-1 text-[13px] text-mute">
        آمار هر کاربر از دادهٔ خودش محاسبه می‌شود؛ حذف کاربر برگشت‌پذیر نیست.
      </p>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line" style={{ WebkitOverflowScrolling: "touch" }}>
        <table className="w-full min-w-[860px] border-collapse text-[13px]">
          <thead>
            <tr className="bg-card text-mute">
              <th className="px-3.5 py-3 text-right font-bold">کاربر</th>
              <th className="px-3.5 py-3 text-right font-bold">نوع اکانت</th>
              <th className="px-3.5 py-3 text-center font-bold">نقش</th>
              <th className="px-3.5 py-3 text-center font-bold">عنوان‌ها</th>
              <th className="px-3.5 py-3 text-center font-bold">نظرها</th>
              <th className="px-3.5 py-3 text-center font-bold">لایک</th>
              <th className="px-3.5 py-3 text-center font-bold">فالوکننده</th>
              <th className="px-3.5 py-3 text-right font-bold">آخرین فعالیت</th>
              <th className="px-3.5 py-3 text-center font-bold">پروفایل</th>
              <th className="px-3.5 py-3 text-center font-bold">مدیریت</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ u, st, ls, fol }) => (
              <tr key={u.id} className="border-t border-line/70">
                <td className="px-3.5 py-3">
                  <span className="flex items-center gap-2">
                    <b dir="auto">{u.name}</b>
                    {u.id === me.id && (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">شما</span>
                    )}
                    {u.role === "admin" && (
                      <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[10px] font-bold text-admin">مدیر</span>
                    )}
                    {u.role === "moderator" && (
                      <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">ناظر</span>
                    )}
                  </span>
                </td>
                <td className="px-3.5 py-3 text-mute">
                  {u.provider === "google" ? <span dir="ltr">{u.email ?? "google"}</span> : "ایمیل/رمز"}
                </td>
                {/* نقش — خودِ ادمین تغییرپذیر نیست؛ آخرین ادمین هم در handleRole محافظت می‌شود */}
                <td className="px-3.5 py-3 text-center">
                  {u.id === me.id ? (
                    <span className="text-faint">—</span>
                  ) : (
                    <select
                      value={u.role}
                      onChange={(e) => handleRole(u, e.target.value as AppUser["role"])}
                      className="cursor-pointer rounded-lg border border-line bg-card ps-2 pe-8 py-1.5 text-[16px] text-mute"
                      aria-label={`نقش ${u.name}`}
                    >
                      <option value="user">کاربر</option>
                      <option value="moderator">ناظر محتوا</option>
                      <option value="admin">ادمین</option>
                    </select>
                  )}
                </td>
                <td className="px-3.5 py-3 text-center">{faNum(st.total)}</td>
                <td className="px-3.5 py-3 text-center">{faNum(st.noted)}</td>
                <td className="px-3.5 py-3 text-center">{faNum(st.liked)}</td>
                <td className="px-3.5 py-3 text-center">{faNum(fol)}</td>
                <td className="px-3.5 py-3 text-mute">
                  {ls ? `${activityFa[ls.a] ?? ls.a} · ${fmtTime(ls.ts)}` : "—"}
                </td>
                <td className="px-3.5 py-3 text-center">
                  <button onClick={() => onOpenProfile(u.id)} className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-mute transition hover:border-accent/60 hover:text-accent">
                    <Eye size={15} aria-hidden className="ph" /> دیدن
                  </button>
                </td>
                <td className="px-3.5 py-3 text-center">
                  {u.role === "admin" ? (
                    <span className="text-faint">—</span>
                  ) : (
                    <button
                      onClick={() => handleDelete(u)}
                      className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-danger-soft transition hover:border-danger"
                    >
                      حذف کاربر
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
