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

/* v6.19 — «همه خوانده شد» — فقط اعلان‌های خودِ کاربر (RLS محافظت می‌کند) */
export async function markAllNotificationsRead(uid: string): Promise<boolean> {
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("user_id", uid)
    .eq("read", false);
  if (error) console.warn("notification-read-all:", error.message);
  return !error;
}

/* v6.3 — اعلان زنده: INSERTهای جدول notifications برای همین کاربر لحظه‌ای می‌رسند.
   نیازمند مهاجرت v6.2 (افزودن جدول به پابلیکیشن supabase_realtime)؛
   اگر فعال نشده باشد فقط هیچ رویدادی نمی‌رسد — چیزی نمی‌شکند. */
export function subscribeMyNotifications(
  uid: string,
  onInsert: (n: NotificationRow) => void
): () => void {
  const channel = supabase
    .channel("notif-" + uid)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
      (payload) => {
        const r = payload.new as Record<string, unknown>;
        onInsert({
          id: Number(r.id),
          userId: r.user_id as string,
          type: r.type as string,
          payload: (r.payload as Record<string, unknown> | null) ?? null,
          read: (r.read as boolean) ?? false,
          createdAt: r.created_at as string,
        });
      }
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
