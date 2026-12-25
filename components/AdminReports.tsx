"use client";

import { CalendarBlank, CheckCircle, Flag, Target, Timer, TrendUp, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import { faNum } from "@/lib/constants";
import { logAudit } from "@/lib/admin";
import { fetchReports, resolveReportRow, type ReportRow, type ReportStatus } from "@/lib/reports";
import { loadUsers, type AppUser } from "@/lib/storage";

/* ============================================================================
   صف گزارش‌های ادمین/ناظر (v6.0 → v6.19 طبق §۴٫۶ spec پنل ادمین)
   رسیدگی: open → reviewing (در حال بررسی) → resolved / dismissed — با یادداشت
   اختیاری که در جدول append-only audit_log ثبت می‌شود. دسترسی با RLS تضمین شده.
   ============================================================================ */

const TYPE_FA: Record<string, string> = {
  movie: "فیلم",
  list: "لیست",
  member: "عضو",
  comment: "کامنت",
};

const STATUS_FA: Record<ReportStatus, { label: string; cls: string }> = {
  open: { label: "در انتظار رسیدگی", cls: "bg-warn/12 text-warn" },
  reviewing: { label: "در حال بررسی", cls: "bg-accent/12 text-accent" },
  resolved: { label: "رسیدگی شد", cls: "bg-success/12 text-success" },
  dismissed: { label: "بی‌اساس", cls: "bg-card text-faint" },
};

const faDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fa-IR", { hour: "2-digit", minute: "2-digit" });

export default function AdminReports({ me }: { me: AppUser }) {
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [filter, setFilter] = useState<"all" | ReportStatus>("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [err, setErr] = useState("");
  /* v6.19 — یادداشت رسیدگی برای هر گزارش (اختیاری) → audit_log */
  const [notes, setNotes] = useState<Record<number, string>>({});

  const reload = async () => {
    const r = await fetchReports();
    setRows(r);
  };

  useEffect(() => {
    void (async () => {
      const r = await fetchReports();
      setRows(r);
    })();
  }, []);

  const shown = useMemo(
    () => (rows ?? []).filter((r) => filter === "all" || r.status === filter),
    [rows, filter]
  );

  const resolve = async (id: number, status: "resolved" | "dismissed" | "reviewing", before: ReportRow) => {
    setBusyId(id);
    const ok = await resolveReportRow(id, status);
    setBusyId(null);
    if (!ok) {
      setErr("ثبت رسیدگی ممکن نشد");
      return;
    }
    /* v6.19 — حسابرسی: گزارش‌دهنده، وضعیت قبل/بعد و یادداشت رسیدگی */
    await logAudit({
      actor: me.id,
      actorName: me.name,
      action: "report-resolve",
      target: `${TYPE_FA[before.targetType] ?? before.targetType} — ${before.reason} (گزارش #${id})`,
      before: { status: before.status, reporter: before.reporterName },
      after: { status, note: notes[id] ?? null },
    });
    await reload();
  };

  const nameOf = (uid: string | null) =>
    uid ? loadUsers().find((u) => u.id === uid)?.name ?? "کاربر ناشناس" : "—";

  const counts = useMemo(() => {
    const c = { all: rows?.length ?? 0, open: 0, reviewing: 0, resolved: 0, dismissed: 0 };
    for (const r of rows ?? []) c[r.status] += 1;
    return c;
  }, [rows]);

  /* v6.3 — گزارش‌های ثبت‌شده در ۷ روز گذشته */
  const weekCount = useMemo(() => {
    const weekAgo = Date.now() - 7 * 864e5;
    return (rows ?? []).filter((r) => Date.parse(r.createdAt) >= weekAgo).length;
  }, [rows]);

  /* v6.4 — نرخ رسیدگی (رسیدگی‌شده از کلِ تعیین‌تکلیف‌شده‌ها) */
  const resolutionRate = useMemo(() => {
    const decided = counts.resolved + counts.dismissed;
    if (!decided) return "—";
    return `${faNum(Math.round((counts.resolved / decided) * 100))}٪`;
  }, [counts]);

  /* v6.4 — میانگین فاصلهٔ ثبت گزارش تا رسیدگی */
  const avgResolveTime = useMemo(() => {
    const times = (rows ?? [])
      .filter((r) => r.status === "resolved" && r.resolvedAt)
      .map((r) => Date.parse(r.resolvedAt as string) - Date.parse(r.createdAt));
    if (!times.length) return "—";
    const h = (times.reduce((a, b) => a + b, 0) / times.length) / 36e5;
    return h < 24 ? `${faNum(Math.round(h * 10) / 10)} ساعت` : `${faNum(Math.round(h / 24))} روز`;
  }, [rows]);

  /* v6.4 — پرتکرارترین نوع تخلف گزارش‌شده */
  const topViolation = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of rows ?? []) c[r.targetType] = (c[r.targetType] ?? 0) + 1;
    const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    return top ? `${TYPE_FA[top[0]] ?? top[0]} · ${faNum(top[1])}` : "—";
  }, [rows]);

  const tabCls = (on: boolean) =>
    `rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition ${
      on ? "bg-accent text-accent-ink" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[clamp(1.25rem,4.5vw,1.7rem)] font-extrabold leading-relaxed">گزارش‌ها</h1>
        <button
          onClick={() => void reload()}
          className="rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
        >
          ⟳ تازه‌سازی
        </button>
      </div>
      <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
        تخلف‌هایی که اعضا از پنجرهٔ بازخورد فیلم‌ها گزارش کرده‌اند. رسیدگی فقط همین‌جا ممکن است و
        ثبت آن در سمت سرور محدود به نقش ادمین یا ناظر محتوا است — حساب فعلی تو: {me.name}.
      </p>

      {/* v6.3 — نوار آمار رسیدگی (پنل آمار ناظر محتوا/ادمین) */}
      {rows !== null && rows.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 min-[560px]:grid-cols-4">
          <StatBox icon={<Flag size={15} aria-hidden className="ph" />} label="کل گزارش‌ها" value={faNum(counts.all)} />
          <StatBox
            icon="⏳"
            label="در انتظار رسیدگی"
            value={faNum(counts.open)}
            tone={counts.open > 0 ? "warn" : undefined}
          />
          <StatBox icon={<CheckCircle size={15} aria-hidden className="ph" />} label="رسیدگی‌شده" value={faNum(counts.resolved)} />
          <StatBox icon={<CalendarBlank size={15} aria-hidden className="ph" />} label="گزارش این هفته" value={faNum(weekCount)} />
        </div>
      )}

      {/* v6.4 — آمار پیشرفتهٔ رسیدگی */}
      {rows !== null && rows.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-2 min-[560px]:grid-cols-3">
          <StatBox icon={<TrendUp size={15} aria-hidden className="ph" />} label="نرخ رسیدگی" value={resolutionRate} />
          <StatBox icon={<Timer size={15} aria-hidden className="ph" />} label="میانگین زمان رسیدگی" value={avgResolveTime} />
          <StatBox icon={<Target size={15} aria-hidden className="ph" />} label="بیشترین نوع تخلف" value={topViolation} />
        </div>
      )}

      {/* تب‌های وضعیت */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setFilter("all")} className={tabCls(filter === "all")}>
          همه ({faNum(counts.all)})
        </button>
        <button onClick={() => setFilter("open")} className={tabCls(filter === "open")}>
          ⏳ باز ({faNum(counts.open)})
        </button>
        <button onClick={() => setFilter("reviewing")} className={tabCls(filter === "reviewing")}>
          🔍 در حال بررسی ({faNum(counts.reviewing)})
        </button>
        <button onClick={() => setFilter("resolved")} className={tabCls(filter === "resolved")}>
          ✓ رسیدگی‌شده ({faNum(counts.resolved)})
        </button>
        <button onClick={() => setFilter("dismissed")} className={tabCls(filter === "dismissed")}>
          <X size={15} aria-hidden className="ph" /> بی‌اساس ({faNum(counts.dismissed)})
        </button>
      </div>

      {rows === null ? (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-mute">
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
          در حال خواندن گزارش‌ها…
        </p>
      ) : shown.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><Flag size={17} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">گزارشی این‌جا نیست</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            وقتی عضوی از پنجرهٔ بازخورد یک فیلم را گزارش کند، همین‌جا برای رسیدگی می‌آید.
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-2.5">
          {shown.map((r) => (
            <div key={r.id} className="rounded-2xl border border-line bg-panel p-3.5">
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_FA[r.status].cls}`}>
                  {STATUS_FA[r.status].label}
                </span>
                <b dir="auto">{r.reason}</b>
                <span className="text-[11.5px] text-faint">
                  · {TYPE_FA[r.targetType] ?? r.targetType} از {nameOf(r.targetUid)}
                </span>
              </div>
              {r.details && (
                <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-card px-3 py-2 text-[12.5px] leading-6 text-mute" dir="auto">
                  {r.details}
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] text-faint">
                  گزارش‌دهنده: <b className="text-mute" dir="auto">{r.reporterName ?? nameOf(r.reporter)}</b>
                  {" · "}
                  {faDate(r.createdAt)}
                  {r.resolvedAt && ` · رسیدگی: ${faDate(r.resolvedAt)}`}
                </span>
                {r.status !== "resolved" && r.status !== "dismissed" && (
                  <div className="flex w-full flex-wrap items-center gap-2">
                    {/* v6.19 — یادداشت اختیاری رسیدگی → حسابرسی */}
                    <input
                      value={notes[r.id] ?? ""}
                      onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                      placeholder="یادداشت رسیدگی (اختیاری — در حسابرسی ثبت می‌شود)…"
                      aria-label="یادداشت رسیدگی"
                      className="min-w-[180px] flex-1 rounded-xl border border-line bg-card px-3 py-2 text-[12px] text-ink outline-none focus:border-accent"
                      dir="auto"
                    />
                    {r.status === "open" && (
                      <button
                        onClick={() => void resolve(r.id, "reviewing", r)}
                        disabled={busyId === r.id}
                        className="rounded-xl bg-accent px-3.5 py-2 text-[12.5px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
                      >
                        🔍 شروع بررسی
                      </button>
                    )}
                    <button
                      onClick={() => void resolve(r.id, "resolved", r)}
                      disabled={busyId === r.id}
                      className="rounded-xl bg-success px-3.5 py-2 text-[12.5px] font-bold text-success-ink transition hover:brightness-110 disabled:opacity-50"
                    >
                      ✓ رسیدگی شد
                    </button>
                    <button
                      onClick={() => void resolve(r.id, "dismissed", r)}
                      disabled={busyId === r.id}
                      className="rounded-xl border border-line bg-card px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent disabled:opacity-50"
                    >
                      بی‌اساس بود
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {err && <p className="mt-3 text-[13px] text-danger">{err}</p>}
    </div>
  );
}

/* v6.3 — جعبهٔ آمار کوچک برای نوار بالای صف گزارش */
function StatBox({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone?: "warn" }) {
  return (
    <div className="rounded-2xl border border-line bg-panel px-3.5 py-3">
      <div className="text-[11px] text-faint">
        <span aria-hidden>{icon}</span> {label}
      </div>
      <b className={`mt-1 block text-[17px] ${tone === "warn" ? "text-warn" : ""}`}>{value}</b>
    </div>
  );
}
