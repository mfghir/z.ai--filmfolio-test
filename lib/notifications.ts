"use client";

import { supabase } from "./db";

/* ============================================================================
   اعلان‌های درون‌برنامه‌ای (v6.0 — جدول notifications؛ §۵٫۱۱ سند design.me)
   فقط کانال‌های پیاده‌شده: «کامنت جدید روی فیلم من». لایک/منشن/پیام خصوصی نداریم —
   خود سند صریحاً هشدار می‌دهد که شبکهٔ اعلان شلوغ نشود.
   صفحهٔ اختصاصی اعلان‌ها در فاز بعد از همین جدول می‌خواند؛ فعلاً صندوق بازخورد
   (ownerInbox) همان نقش را دارد.
   ============================================================================ */

export type NotificationRow = {
  id: number;
  userId: string;
  type: string;
  payload: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
};

export async function insertNotificationRow(e: {
  userId: string;
  type: string;
  payload?: Record<string, unknown>;
}): Promise<boolean> {
  const { error } = await supabase.from("notifications").insert({
    user_id: e.userId,
    type: e.type,
    payload: e.payload ?? null,
  });
  if (error) console.warn("notification-insert:", error.message);
  return !error;
}

export async function fetchMyNotifications(uid: string): Promise<NotificationRow[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", uid)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    console.warn("notifications:", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    id: Number((r as Record<string, unknown>).id),
    userId: (r as Record<string, unknown>).user_id as string,
    type: (r as Record<string, unknown>).type as string,
    payload: ((r as Record<string, unknown>).payload as Record<string, unknown> | null) ?? null,
    read: ((r as Record<string, unknown>).read as boolean) ?? false,
    createdAt: (r as Record<string, unknown>).created_at as string,
  }));
}

export async function markNotificationRead(id: number): Promise<boolean> {
  const { error } = await supabase.from("notifications").update({ read: true }).eq("id", id);
  if (error) console.warn("notification-read:", error.message);
  return !error;
}
