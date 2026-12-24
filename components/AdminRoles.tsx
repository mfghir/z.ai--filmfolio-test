"use client";

import { ShieldCheck, UserCircle, Users } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo } from "react";
import { faNum } from "@/lib/constants";
import { loadUsers, type AppUser } from "@/lib/storage";

/* ============================================================================
   نقش‌ها و دسترسی (v6.19 — صفحهٔ تازه؛ §۴٫۸ spec پنل ادمین)
   ماتریس دسترسی «واقعی» — همان چیزی که در کد و RLS اعمال می‌شود، نه توصیف آرزویی:
   · کاربر عادی: پنل شخصی؛ هیچ دسترسی مدیریتی
   · ناظر محتوا: فقط صف گزارش‌ها (کلاینت: MOD_KINDS · سرور: RLS reports_update)
   · ادمین: همهٔ بخش‌ها (کلاینت: ADMIN_KINDS · سرور: fn_is_admin روی جدول‌ها)
   محافظ‌های سروری (مهاجرت v6.19): trigger guard_profile_role — تغییر نقش/وضعیت
   فقط از ادمین؛ ادمین خودش را نمی‌تواند عوض کند؛ آخرین ادمین تنزل نمی‌کند.
   ============================================================================ */

const CAPS: { group: string; rows: { cap: string; user: boolean; mod: boolean; admin: boolean; where: string }[] }[] = [
  {
    group: "محتوا و دادهٔ شخصی",
    rows: [
      { cap: "دیاری، لیست‌ها، نقد و پروفایل خود", user: true, mod: true, admin: true, where: "RLS: user_data/lists = مالک" },
      { cap: "دیدن محتوای عمومی دیگران", user: true, mod: true, admin: true, where: "RLS: read policies" },
      { cap: "دیدن لیست خصوصی دیگران", user: false, mod: false, admin: false, where: "ماسک در UI — فقط گردش‌کار گزارش مستند" },
    ],
  },
  {
    group: "رسیدگی محتوا",
    rows: [
      { cap: "دیدن و رسیدگی گزارش‌های تخلف", user: false, mod: true, admin: true, where: "RLS: reports_update (fn_is_moderator)" },
      { cap: "مخفی/بازگردانی نقد و کامنت", user: false, mod: true, admin: true, where: "RLS: feedback_admin_update" },
      { cap: "مخفی/بازگردانی لیست اعضا", user: false, mod: false, admin: true, where: "RLS: lists_admin_update (fn_is_admin)" },
    ],
  },
  {
    group: "مدیریت پلتفرم",
    rows: [
      { cap: "مدیریت کاربران (نقش/تعلیق/حذف)", user: false, mod: false, admin: true, where: "trigger guard_profile_role + RLS" },
      { cap: "مدیریت کاتالوگ (overlay)", user: false, mod: false, admin: true, where: "RLS: catalog_edits_write" },
      { cap: "برگزیدهٔ صفحهٔ اصلی و تنظیمات سایت", user: false, mod: false, admin: true, where: "RLS: site_settings_write" },
      { cap: "لاگ حسابرسی مدیریتی", user: false, mod: false, admin: true, where: "RLS: audit_log_read (append-only)" },
    ],
  },
];

export default function AdminRoles({ me }: { me: AppUser }) {
  const counts = useMemo(() => {
    const users = loadUsers();
    return {
      all: users.length,
      admin: users.filter((u) => u.role === "admin").length,
      mod: users.filter((u) => u.role === "moderator").length,
      user: users.filter((u) => u.role === "user").length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cell = (on: boolean, where?: string) =>
    on ? (
      <span className="rounded-full bg-success/12 px-2.5 py-1 text-[11px] font-bold text-success" title={where}>
        ✓ دارد
      </span>
    ) : (
      <span className="rounded-full bg-card px-2.5 py-1 text-[11px] text-faint" title={where}>
        —
      </span>
    );

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">نقش‌ها و دسترسی</h1>
      <p className="mt-1 text-[13px] text-mute">
        ماتریس زیر همان چیزی است که واقعاً در کد و سیاست‌های RLS دیتابیس اعمال می‌شود — پنهان‌کردن منو هرگز امنیت نیست؛ محافظ اصلی روی سرور است.
      </p>

      {/* شمار نقش‌ها */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 min-[560px]:grid-cols-4">
        <div className="rounded-2xl border border-line bg-panel px-4 py-3.5 text-center">
          <div className="text-[1.4rem] font-extrabold text-ink">{faNum(counts.all)}</div>
          <div className="mt-0.5 text-[11.5px] text-mute">کل اعضا</div>
        </div>
        <div className="rounded-2xl border border-accent/50 bg-accent/5 px-4 py-3.5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-[1.4rem] font-extrabold text-admin">
            <ShieldCheck size={18} aria-hidden className="ph" /> {faNum(counts.admin)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-mute">ادمین</div>
        </div>
        <div className="rounded-2xl border border-line bg-panel px-4 py-3.5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-[1.4rem] font-extrabold text-success">
            <UserCircle size={18} aria-hidden className="ph" /> {faNum(counts.mod)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-mute">ناظر محتوا</div>
        </div>
        <div className="rounded-2xl border border-line bg-panel px-4 py-3.5 text-center">
          <div className="flex items-center justify-center gap-1.5 text-[1.4rem] font-extrabold text-ink">
            <Users size={18} aria-hidden className="ph" /> {faNum(counts.user)}
          </div>
          <div className="mt-0.5 text-[11.5px] text-mute">کاربر عادی</div>
        </div>
      </div>

      {/* ماتریس دسترسی */}
      {CAPS.map((g) => (
        <section key={g.group} className="mt-4 rounded-2xl border border-line bg-panel p-4">
          <h2 className="text-[14.5px] font-extrabold">{g.group}</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-[12.5px]">
              <thead>
                <tr className="text-faint">
                  <th className="px-2 py-2 text-right font-bold">قابلیت</th>
                  <th className="px-2 py-2 text-center font-bold">کاربر</th>
                  <th className="px-2 py-2 text-center font-bold">ناظر</th>
                  <th className="px-2 py-2 text-center font-bold">ادمین</th>
                  <th className="px-2 py-2 text-right font-bold">جای اعمال‌شدن</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.cap} className="border-t border-line/70">
                    <td className="px-2 py-2.5 text-ink">{r.cap}</td>
                    <td className="px-2 py-2.5 text-center">{cell(r.user, r.where)}</td>
                    <td className="px-2 py-2.5 text-center">{cell(r.mod, r.where)}</td>
                    <td className="px-2 py-2.5 text-center">{cell(r.admin, r.where)}</td>
                    <td className="px-2 py-2.5 text-[11px] text-faint" dir="auto">{r.where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {/* محافظ‌های ایمنی + تغییر نقش */}
      <section className="mt-4 rounded-2xl border border-accent/40 bg-accent/5 p-4 text-[12.5px] leading-7 text-mute">
        <b className="text-ink">محافظ‌های ایمنی نقش‌ها (سروری — مهاجرت v6.19):</b>
        <ul className="mt-2 list-disc space-y-1.5 ps-5">
          <li>تغییر نقش/وضعیت فقط توسط ادمین ممکن است — حتی خودِ کاربر از API نمی‌تواند نقشش را بالا ببرد.</li>
          <li>ادمین نمی‌تواند نقش/وضعیت خودش را از این مسیرها عوض کند و آخرین ادمین فعال تنزل نمی‌کند.</li>
          <li>عمل‌های حساس در جدول append-only <code dir="ltr" className="rounded bg-[#080b18] px-1.5 py-0.5 text-[11px] text-[#93c5fd]">audit_log</code> ثبت می‌شوند.</li>
        </ul>
        <p className="mt-2.5">
          برای ادمین‌کردن دستی یک کاربر (جایگزین امن‌تر از SQL خام): از «مدیریت کاربران» گزینهٔ نقش را عوض کن — هم در UI هم در RLS محافظت می‌شود.
        </p>
      </section>
    </div>
  );
}
