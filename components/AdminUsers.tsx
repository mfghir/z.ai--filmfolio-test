"use client";

import { Eye } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useMemo, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import { faNum } from "@/lib/constants";
import { updateProfileRole } from "@/lib/db";
import { logAudit, updateProfileStatusRow } from "@/lib/admin";
import {
  activityFa,
  deleteUser,
  followersOf,
  loadActivity,
  loadUsers,
  logActivity,
  setUserRole,
  setUserStatus,
  userStats,
  type AppUser,
} from "@/lib/storage";

const ROLE_FA: Record<AppUser["role"], string> = {
  user: "کاربر عادی",
  moderator: "ناظر محتوا",
  admin: "ادمین",
};

const PER_PAGE = 15;

/* ============================================================================
   مدیریت کاربران (v6.19 — بازنویسی طبق §۴٫۲ spec پنل ادمین)
   جدول کامل + جست‌وجو (نام/ایمیل) + فیلتر نقش و وضعیت + صفحه‌بندی +
   تعلیق/بازفعال‌سازی اکانت (RLS + trigger سمت سرور) + حسابرسی همهٔ عمل‌های حساس.
   محافظ‌ها: ادمین خودش را از این‌جا تغییر نمی‌دهد؛ آخرین ادمین تنزل نمی‌کند
   (هم در UI و هم در trigger دیتابیس).
   ============================================================================ */
export default function AdminUsers({ me, onOpenProfile }: { me: AppUser; onOpenProfile: (uid: string) => void }) {
  const [users, setUsers] = useState<AppUser[]>(() => loadUsers());
  const [tick, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [roleF, setRoleF] = useState<"all" | AppUser["role"]>("all");
  const [statusF, setStatusF] = useState<"all" | AppUser["status"]>("all");
  const [page, setPage] = useState(1);
  /* مودال تأیید عمل حساس */
  const [confirm, setConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger: boolean;
    run: () => void;
  } | null>(null);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return loadUsers().filter((u) => {
      if (roleF !== "all" && u.role !== roleF) return false;
      if (statusF !== "all" && (u.status ?? "active") !== statusF) return false;
      if (!query) return true;
      return u.name.toLowerCase().includes(query) || (u.email ?? "").toLowerCase().includes(query);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, roleF, statusF, users, tick]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const rows = useMemo(() => {
    const activity = loadActivity();
    const lastSeen = new Map<string, { ts: number; a: string }>();
    for (const e of activity) {
      if (e.uid && !lastSeen.has(e.uid)) lastSeen.set(e.uid, { ts: e.ts, a: e.a });
    }
    return filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE).map((u) => ({
      u,
      st: userStats(u.id),
      ls: lastSeen.get(u.id),
      fol: followersOf(u.id).length,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, safePage]);

  const refresh = () => {
    setUsers(loadUsers());
    setTick((t) => t + 1);
  };

  const handleDelete = (u: AppUser) => {
    if (u.id === me.id) return;
    setConfirm({
      title: "حذف کاربر",
      message: `کاربر «${u.name}» و کل داده‌هایش برای همیشه حذف می‌شود. این کار برگشت‌پذیر نیست.`,
      confirmLabel: "بله، حذف کن",
      danger: true,
      run: () => {
        deleteUser(u.id);
        logActivity("user-deleted", null, me.name, u.name);
        void logAudit({ actor: me.id, actorName: me.name, action: "user-delete", target: u.name });
        refresh();
      },
    });
  };

  const handleRole = (u: AppUser, role: AppUser["role"]) => {
    if (u.id === me.id || u.role === role) return;
    if (u.role === "admin" && role !== "admin" && loadUsers().filter((x) => x.role === "admin").length <= 1) {
      setConfirm({
        title: "امکان‌پذیر نیست",
        message: "آخرین ادمین سایت نمی‌تواند تنزل کند — اول یک ادمین دیگر تعیین کن.",
        confirmLabel: "متوجه شدم",
        danger: false,
        run: () => setConfirm(null),
      });
      return;
    }
    setConfirm({
      title: "تغییر نقش",
      message: `نقش «${u.name}» از «${ROLE_FA[u.role]}» به «${ROLE_FA[role]}» تغییر کند؟`,
      confirmLabel: "تغییر نقش",
      danger: false,
      run: () => {
        void (async () => {
          if (!(await updateProfileRole(u.id, role))) {
            setConfirm({
              title: "خطا",
              message: "ثبت نقش در دیتابیس ناموفق بود — مهاجرت v6.19 (trigger نقش‌ها) اجرا شده است؟",
              confirmLabel: "متوجه شدم",
              danger: false,
              run: () => setConfirm(null),
            });
            return;
          }
          setUserRole(u.id, role);
          logActivity("role-change", me.id, me.name, `${u.name} → ${ROLE_FA[role]}`);
          void logAudit({
            actor: me.id,
            actorName: me.name,
            action: "role-change",
            target: `${u.name} (${u.id.slice(0, 8)}…)`,
            before: { role: u.role },
            after: { role },
          });
          refresh();
        })();
      },
    });
  };

  /* v6.19 — تعلیق/بازفعال‌سازی اکانت (spec §۴٫۲) — سرور هم با trigger محافظت می‌شود */
  const handleStatus = (u: AppUser) => {
    const next: AppUser["status"] = u.status === "suspended" ? "active" : "suspended";
    if (next === "suspended") {
      setConfirm({
        title: "تعلیق اکانت",
        message: `اکانت «${u.name}» تعلیق شود؟ در ورود بعدی، نشستش بسته می‌شود و تا بازفعال‌سازی نمی‌تواند استفاده کند.`,
        confirmLabel: "تعلیق اکانت",
        danger: true,
        run: () => void doStatus(u, next),
      });
    } else {
      void doStatus(u, next);
    }
  };

  const doStatus = async (u: AppUser, next: AppUser["status"]) => {
    if (!(await updateProfileStatusRow(u.id, next))) {
      setConfirm({
        title: "خطا",
        message: "ثبت وضعیت ناموفق بود — مهاجرت v6.19 اجرا نشده یا نقش تو ادمین نیست.",
        confirmLabel: "متوجه شدم",
        danger: false,
        run: () => setConfirm(null),
      });
      return;
    }
    setUserStatus(u.id, next);
    logActivity(next === "suspended" ? "user-suspend" : "user-reactivate", me.id, me.name, u.name);
    void logAudit({
      actor: me.id,
      actorName: me.name,
      action: next === "suspended" ? "user-suspend" : "user-reactivate",
      target: `${u.name} (${u.id.slice(0, 8)}…)`,
      before: { status: u.status },
      after: { status: next },
    });
    setConfirm(null);
    refresh();
  };

  const fmtTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString("fa-IR");
    } catch {
      return "—";
    }
  };

  const selCls = "cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute";

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">
        مدیریت کاربران ({faNum(loadUsers().length)} نفر)
      </h1>
      <p className="mt-1 text-[13px] text-mute">
        جست‌وجو، فیلتر، تغییر نقش، تعلیق و حذف — همهٔ عمل‌های حساس در لاگ حسابرسی ثبت می‌شوند.
      </p>

      {/* جست‌وجو + فیلترها */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="جست‌وجو بر اساس نام یا ایمیل…"
            aria-label="جست‌وجوی کاربر"
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            dir="auto"
          />
          {q && (
            <button onClick={() => setQ("")} className="text-[11.5px] text-faint hover:text-mute" aria-label="پاک‌کردن">
              ✕
            </button>
          )}
        </div>
        <select
          value={roleF}
          onChange={(e) => {
            setRoleF(e.target.value as typeof roleF);
            setPage(1);
          }}
          className={selCls}
          aria-label="فیلتر نقش"
        >
          <option value="all">همهٔ نقش‌ها</option>
          <option value="user">کاربر عادی</option>
          <option value="moderator">ناظر محتوا</option>
          <option value="admin">ادمین</option>
        </select>
        <select
          value={statusF}
          onChange={(e) => {
            setStatusF(e.target.value as typeof statusF);
            setPage(1);
          }}
          className={selCls}
          aria-label="فیلتر وضعیت"
        >
          <option value="all">همهٔ وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="suspended">معلق</option>
        </select>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line" style={{ WebkitOverflowScrolling: "touch" }}>
        <table className="w-full min-w-[880px] border-collapse text-[13px]">
          <thead>
            <tr className="bg-card text-mute">
              <th className="px-3.5 py-3 text-right font-bold">کاربر</th>
              <th className="px-3.5 py-3 text-right font-bold">نوع اکانت</th>
              <th className="px-3.5 py-3 text-center font-bold">نقش</th>
              <th className="px-3.5 py-3 text-center font-bold">عنوان‌ها</th>
              <th className="px-3.5 py-3 text-center font-bold">نظرها</th>
              <th className="px-3.5 py-3 text-center font-bold">فالوکننده</th>
              <th className="px-3.5 py-3 text-right font-bold">آخرین فعالیت</th>
              <th className="px-3.5 py-3 text-center font-bold">اقدام‌ها</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ u, st, ls, fol }) => {
              const suspended = u.status === "suspended";
              return (
                <tr key={u.id} className={`border-t border-line/70 ${suspended ? "opacity-60" : ""}`}>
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
                      {suspended && (
                        <span className="rounded-full bg-danger/12 px-2 py-0.5 text-[10px] font-bold text-danger-soft">معلق</span>
                      )}
                    </span>
                  </td>
                  <td className="px-3.5 py-3 text-mute">
                    {u.provider === "google" ? <span dir="ltr">{u.email ?? "google"}</span> : <span dir="ltr">{u.email ?? "ایمیل/رمز"}</span>}
                  </td>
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
                  <td className="px-3.5 py-3 text-center">{faNum(fol)}</td>
                  <td className="px-3.5 py-3 text-mute">
                    {ls ? `${activityFa[ls.a] ?? ls.a} · ${fmtTime(ls.ts)}` : "—"}
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        onClick={() => onOpenProfile(u.id)}
                        className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-mute transition hover:border-accent/60 hover:text-accent"
                      >
                        <Eye size={15} aria-hidden className="ph" /> پروفایل
                      </button>
                      {u.id !== me.id && u.role !== "admin" && (
                        <button
                          onClick={() => handleStatus(u)}
                          className={`rounded-lg border px-2.5 py-1.5 text-[12px] transition ${
                            suspended
                              ? "border-line text-mute hover:border-success hover:text-success"
                              : "border-line text-warn hover:border-warn"
                          }`}
                        >
                          {suspended ? "بازفعال‌سازی" : "تعلیق"}
                        </button>
                      )}
                      {u.id !== me.id && u.role !== "admin" && (
                        <button
                          onClick={() => handleDelete(u)}
                          className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-danger-soft transition hover:border-danger"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[13px] text-mute">
                  کاربری با این فیلترها پیدا نشد.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* صفحه‌بندی */}
      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2 text-[12.5px]">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="rounded-lg border border-line px-3 py-1.5 text-mute transition enabled:hover:border-accent/60 disabled:opacity-40"
          >
            قبلی
          </button>
          <span className="text-mute">
            صفحهٔ {faNum(safePage)} از {faNum(totalPages)} — {faNum(filtered.length)} نتیجه
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="rounded-lg border border-line px-3 py-1.5 text-mute transition enabled:hover:border-accent/60 disabled:opacity-40"
          >
            بعدی
          </button>
        </div>
      )}

      {/* مودال تأیید عمل‌های حساس */}
      <ConfirmModal
        open={!!confirm}
        title={confirm?.title ?? ""}
        message={confirm?.message ?? ""}
        confirmLabel={confirm?.confirmLabel ?? ""}
        danger={confirm?.danger ?? false}
        onConfirm={() => confirm?.run()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
