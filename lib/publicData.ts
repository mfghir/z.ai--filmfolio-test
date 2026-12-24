"use client";

import { bootApp, catalogBase, dbState, deriveItems, loadFeedback, loadStore, loadUsers, presenceVisible } from "./storage";
import { supabase } from "./db";
import type { AppUser } from "./storage";
import type { Item } from "./types";

/* ============================================================================
   لایهٔ دادهٔ صفحات عمومی (v6.1 — فاز ۲ بازسازی؛ §۴٫۴ تا §۴٫۶ سند design.me)
   تجمیع عمومی روی کاتالوگ + استورهای اعضا، از کِش bootApp. برای مهمان هم امن است
   (bootApp بدون نشست کامل می‌شود و Mem.me = null می‌ماند).
   حریم خصوصی: فقط وضعیت/امتیاز تجمیعی و کامنت‌های تأییدشده — متنِ شخصی noteها
   و نظرهای صوتی هرگز در صفحات عمومی نشان داده نمی‌شود (§۵٫۱۰ سند).
   ============================================================================ */

export type BootInfo = { ok: boolean; setupMissing: boolean; offline: boolean; me: AppUser | null };

/* boot یک‌باره — صفحات عمومی هم بعد از هر ورود کامل به صفحه، داده را می‌خوانند
   v6.16.4 — فیکس «بعد از ناوبری، دکمهٔ ورود به‌جای عکس پروفایل»: روی بارگیری کامل
   صفحه، بازیابی نشست ساپابیس (رفرش توکن / خواندن localStorage) گاهی دیرتر از
   bootApp تمام می‌شود و Mem.me تهی می‌ماند. اگر بعد از boot پروفایلی نبود ولی
   نشست واقعاً موجود است، یک بار دیگر boot را اجرا می‌کنیم تا هدر صفحات عمومی
   عکس پروفایل را نشان دهد؛ برای مهمانِ واقعی هیچ بوت اضافه‌ای نمی‌زنیم. */
export async function ensureBooted(): Promise<BootInfo> {
  if (!dbState().booted) await bootApp();
  if (!dbState().me) {
    try {
      const { data: sess } = await supabase.auth.getSession();
      if (sess?.session?.user) await bootApp();
    } catch {
      /* نشست در دسترس نیست — مهمان */
    }
  }
  const s = dbState();
  return { ok: !s.setupMissing && !s.offline, setupMissing: s.setupMissing, offline: s.offline, me: s.me };
}

export type MoviePresence = { user: AppUser; item: Item };

/* کدام اعضا این عنوان را در لیستشان دارند (کاتالوگِ ادمین هم حساب می‌شود)
   v6.16 — اعضایی که لیستشان قفل/لینکی است از این فهرست حذف می‌شوند (مگر خودشان یا ادمین) */
export function whoHasMovie(movieId: string, viewer?: AppUser | null): MoviePresence[] {
  const out: MoviePresence[] = [];
  for (const u of loadUsers()) {
    const it = (deriveItems(loadStore(u.id)) as Item[]).find((x) => x.id === movieId);
    if (it && presenceVisible(u, viewer ?? null)) out.push({ user: u, item: it });
  }
  return out;
}

export type MovieAggregate = {
  presences: MoviePresence[];
  likes: number;
  dislikes: number;
  comments: { ownerUid: string; voter: string; voterName: string; text: string; ts: number }[];
  avgMyRating: number | null; // میانگین «امتیاز من»ی اعضا (v6.0)
  stateCounts: Record<string, number>; // شمار وضعیت‌ها بین اعضا
};

/* تجمیع کامل یک عنوان: چه کسانی دارند، رأی‌ها، کامنت‌های منتشرشده، میانگین امتیاز اعضا */
export function aggregateMovie(movieId: string, viewer?: AppUser | null): MovieAggregate {
  const presences = whoHasMovie(movieId, viewer);
  let likes = 0;
  let dislikes = 0;
  for (const f of loadFeedback()) {
    if (f.movieId !== movieId) continue;
    if (f.vote === 1) likes += 1;
    else if (f.vote === -1) dislikes += 1;
  }
  const comments = loadFeedback()
    .filter((f) => f.movieId === movieId && f.comment && f.approved)
    .map((f) => ({ ownerUid: f.movieUid, voter: f.voter, voterName: f.voterName, text: f.comment as string, ts: f.ts }));
  const rates = presences
    .map((p) => p.item.myRating)
    .filter((r): r is number => r != null);
  const avgMyRating = rates.length
    ? Math.round((rates.reduce((a, b) => a + b, 0) / rates.length) * 10) / 10
    : null;
  const stateCounts: Record<string, number> = {};
  for (const p of presences) {
    if (p.item.state) stateCounts[p.item.state] = (stateCounts[p.item.state] ?? 0) + 1;
  }
  return { presences, likes, dislikes, comments, avgMyRating, stateCounts };
}

/* شمار بینندگان هر عنوان کاتالوگ — یک پاس روی همهٔ استورها؛ برای گرید کشف */
export function ownerCounts(): Record<string, number> {
  const c: Record<string, number> = {};
  for (const u of loadUsers()) {
    for (const it of deriveItems(loadStore(u.id)) as Item[]) {
      c[it.id] = (c[it.id] ?? 0) + 1;
    }
  }
  return c;
}

/* کاتالوگ رسمی سایت — دیتاست IMDb پایه + overlay ویرایش‌های ادمین (v6.19) */
export const catalog = (): Item[] => catalogBase();
