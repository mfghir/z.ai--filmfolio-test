"use client";

import { supabase } from "./db";

/* ============================================================================
   گزارش تخلف (v6.0 — جدول reports؛ §۶٫۹ سند design.me)
   عضو گزارش ثبت می‌کند؛ خواندن و رسیدگی فقط از پنل ادمین (RLS تضمین می‌کند).
   ============================================================================ */

export type ReportTargetType = "movie" | "list" | "member" | "comment";
/* v6.19 — وضعیت «reviewing» اضافه شد: ادمین/ناظر بررسی را شروع کرده و هنوز به نتیجه نرسیده */
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

export type ReportRow = {
  id: number;
  reporter: string | null;
  reporterName: string | null;
  targetType: ReportTargetType;
  targetUid: string | null; // صاحب محتوای گزارش‌شده
  targetId: string | null; // آی‌دی محتوا در استور صاحب
  reason: string;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
  resolvedAt: string | null;
};

const toReport = (r: Record<string, unknown>): ReportRow => ({
  id: Number(r.id),
  reporter: (r.reporter as string | null) ?? null,
  reporterName: (r.reporter_name as string | null) ?? null,
  targetType: ((r.target_type as string) ?? "movie") as ReportTargetType,
  targetUid: (r.target_uid as string | null) ?? null,
  targetId: (r.target_id as string | null) ?? null,
  reason: (r.reason as string) ?? "",
  details: (r.details as string | null) ?? null,
  status: ((r.status as string) ?? "open") as ReportStatus,
  createdAt: (r.created_at as string) ?? "",
  resolvedAt: (r.resolved_at as string | null) ?? null,
});

export async function insertReportRow(e: {
  reporter: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetUid: string | null;
  targetId: string | null;
  reason: string;
  details?: string | null;
}): Promise<boolean> {
  const { error } = await supabase.from("reports").insert({
    reporter: e.reporter,
    reporter_name: e.reporterName,
    target_type: e.targetType,
    target_uid: e.targetUid,
    target_id: e.targetId,
    reason: e.reason,
    details: e.details?.trim() || null,
  });
  if (error) console.warn("report-insert:", error.message);
  return !error;
}

export async function fetchReports(): Promise<ReportRow[]> {
  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) {
    console.warn("reports:", error.message);
    return [];
  }
  return (data ?? []).map((r) => toReport(r as Record<string, unknown>));
}

/* v6.19 — رسیدگی: resolved = تخلف تأیید شد و اقدام شد؛ dismissed = بی‌اساس؛
   reviewing = بررسی شروع شد (resolved_at خالی می‌ماند).
   یادداشت رسیدگی در جدول append-only audit_log ثبت می‌شود (توسط فراخوان). */
export async function resolveReportRow(
  id: number,
  status: "resolved" | "dismissed" | "reviewing"
): Promise<boolean> {
  const body: Record<string, unknown> = { status };
  body.resolved_at = status === "reviewing" ? null : new Date().toISOString();
  const { error } = await supabase
    .from("reports")
    .update(body)
    .eq("id", id);
  if (error) console.warn("report-resolve:", error.message);
  return !error;
}
