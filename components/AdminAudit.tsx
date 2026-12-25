"use client";

import { ClipboardText, MagnifyingGlass } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import { faNum } from "@/lib/constants";
import { auditFa, fetchAuditLog, type AuditEntry } from "@/lib/admin";
import type { AppUser } from "@/lib/storage";

/* ============================================================================
   حسابرسی مدیریتی (v6.19 — صفحهٔ تازه؛ §۴٫۹ spec پنل ادمین)
   مرورگرِ جدول append-only audit_log: هر عمل حساس ادمین (نقش، تعلیق، حذف،
   کاتالوگ، مخفی‌سازی نقد/لیست، رسیدگی گزارش، برگزیده‌ها) با «کاربر · عمل · هدف ·
   پیش/پس · زمان» ثبت می‌شود. جدول هیچ سیاست update/delete ندارد — دست‌برد‌ناپذیر.
   خواندن با RLS فقط برای ادمین باز است.
   ============================================================================ */

export default function AdminAudit({ me }: { me: AppUser }) {
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [q, setQ] = useState("");
  const [actionF, setActionF] = useState("all");
  const [detail, setDetail] = useState<AuditEntry | null>(null);

  const reload = () => {
    void (async () => setRows(await fetchAuditLog(400)))();
  };
  useEffect(reload, []);

  const actions = useMemo(() => {
    const s = new Set((rows ?? []).map((r) => r.action));
    return [...s];
  }, [rows]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (actionF !== "all" && r.action !== actionF) return false;
      if (!query) return true;
      return (
        r.action.toLowerCase().includes(query) ||
        (r.actorName ?? "").toLowerCase().includes(query) ||
        (r.target ?? "").toLowerCase().includes(query)
      );
    });
  }, [rows, q, actionF]);

  const compact = (v: unknown) => {
    if (v == null) return "—";
    try {
      const s = JSON.stringify(v);
      return s.length > 90 ? s.slice(0, 88) + "…" : s;
    } catch {
      return String(v);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">حسابرسی مدیریتی</h1>
          <p className="mt-1 text-[13px] text-mute">
            لاگ دست‌برد‌ناپذیر عمل‌های حساس ادمین — {rows ? `${faNum(rows.length)} رکورد اخیر` : "در حال خواندن…"} · حساب فعلی: {me.name}
          </p>
        </div>
        <button
          onClick={reload}
          className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
        >
          ⟳ تازه‌سازی
        </button>
      </div>

      {/* سرچ + فیلتر عمل */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
          <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجو در عمل، ادمین یا هدف…"
            aria-label="جست‌وجو در حسابرسی"
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            dir="auto"
          />
        </div>
        <select
          value={actionF}
          onChange={(e) => setActionF(e.target.value)}
          className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute"
          aria-label="فیلتر نوع عمل"
        >
          <option value="all">همهٔ عمل‌ها</option>
          {actions.map((a) => (
            <option key={a} value={a}>
              {auditFa[a] ?? a}
            </option>
          ))}
        </select>
      </div>

      {rows === null ? (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-mute">
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
          در حال خواندن لاگ…
        </p>
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><ClipboardText size={34} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">رکوردی این‌جا نیست</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            {q || actionF !== "all"
              ? "با این فیلترها رکوردی پیدا نشد."
              : "هنوز هیچ عمل حساسی ثبت نشده — با اولین تغییر نقش/کاتالوگ/رسیدگی، همین‌جا می‌آید."}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line" style={{ WebkitOverflowScrolling: "touch" }}>
          <table className="w-full min-w-[780px] border-collapse text-[13px]">
            <thead>
              <tr className="bg-card text-mute">
                <th className="px-3.5 py-3 text-right font-bold">زمان</th>
                <th className="px-3.5 py-3 text-right font-bold">ادمین</th>
                <th className="px-3.5 py-3 text-right font-bold">عمل</th>
                <th className="px-3.5 py-3 text-right font-bold">هدف</th>
                <th className="px-3.5 py-3 text-right font-bold">پیش ← پس</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => setDetail(r)}
                  className="cursor-pointer border-t border-line/70 transition hover:bg-card"
                >
                  <td className="px-3.5 py-3 text-mute">{new Date(r.createdAt).toLocaleString("fa-IR")}</td>
                  <td className="px-3.5 py-3" dir="auto">{r.actorName ?? "—"}</td>
                  <td className="px-3.5 py-3">
                    <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[10.5px] font-bold text-accent">
                      {auditFa[r.action] ?? r.action}
                    </span>
                  </td>
                  <td className="max-w-[260px] truncate px-3.5 py-3 text-mute" dir="auto" title={r.target ?? ""}>
                    {r.target ?? "—"}
                  </td>
                  <td className="max-w-[240px] truncate px-3.5 py-3 text-faint">
                    <span dir="ltr">{compact(r.beforeData)} ← {compact(r.afterData)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* جزئیات رکورد */}
      {detail && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-[rgba(8,4,18,0.72)] px-4" onClick={() => setDetail(null)}>
          <div
            className="max-h-[80dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-panel p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <b className="text-[15px]">{auditFa[detail.action] ?? detail.action}</b>
              <button onClick={() => setDetail(null)} className="rounded-lg border border-line px-2.5 py-1 text-[12px] text-mute">بستن</button>
            </div>
            <dl className="mt-3 flex flex-col gap-2 text-[12.5px]">
              <div>
                <dt className="text-faint">ادمین</dt>
                <dd className="text-ink" dir="auto">{detail.actorName ?? "—"} {detail.actor && <span dir="ltr" className="text-[10.5px] text-faint">({detail.actor.slice(0, 8)}…)</span>}</dd>
              </div>
              <div>
                <dt className="text-faint">هدف</dt>
                <dd className="text-ink" dir="auto">{detail.target ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-faint">زمان</dt>
                <dd className="text-ink">{new Date(detail.createdAt).toLocaleString("fa-IR")}</dd>
              </div>
              <div>
                <dt className="text-faint">دادهٔ قبل</dt>
                <dd className="break-all rounded-xl border border-line bg-card px-3 py-2 text-mute" dir="ltr">
                  {detail.beforeData == null ? "—" : JSON.stringify(detail.beforeData, null, 1)}
                </dd>
              </div>
              <div>
                <dt className="text-faint">دادهٔ بعد</dt>
                <dd className="break-all rounded-xl border border-line bg-card px-3 py-2 text-mute" dir="ltr">
                  {detail.afterData == null ? "—" : JSON.stringify(detail.afterData, null, 1)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
