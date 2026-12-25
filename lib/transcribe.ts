"use client";

/* ============================================================================
   v6.21 — ترنسکریپت نظر صوتی (سمت کلاینت)
   چرا: تبدیل گفتار قبلی فقط به Web Speech API مرورگر تکیه داشت (کروم/ادج)؛
   فایرفاکس/سافاری و مرورگرهای موبایل متن نمی‌گرفتند و حتی در کروم، قطعیِ سرویس
   گوگل یا رد اجازه، تبدیل را می‌شکست. حالا «تبدیل به متن» یک عملِ صریحِ کاربر است
   که از Edge Function ساپابیس (transcribe-voice) رد می‌شود — کلید سرویس فقط سمت
   سرور است و به فرانت‌اند نمی‌آید.

   · ورودی: data URL ضبط (audio/webm|mp4|wav…) یا URL عمومی Storage
   · زبان: fa | en | ko | "" (تشخیص خودکار سرویس)
   · خطاها با پیام فارسیِ قابل فهم برمی‌گردند (قالب ناشناس، فایل خالی/بزرگ،
     عدم deploy تابع، timeout، محدودیت نرخ، کلید ناتنظیم)
   ============================================================================ */

import { supabase } from "./db";

export type TranscribeLang = "fa" | "en" | "ko" | "";

const MAX_BYTES = 15 * 1024 * 1024; // هماهنگ با سقف Edge Function
/* همان لیست مجاز سمت سرور — خطای قالب ناسازگار بدون رفت‌وبرگشت به سرور */
const ALLOWED_MIME = /^audio\/(webm|ogg|wav|x-wav|mp4|m4a|mpeg|mp3|aac|flac)$/;

/* data URL → (base64, mime)؛ اگر src یک URL http باشد، اول همان را می‌گیریم */
async function loadAudio(src: string): Promise<{ b64: string; mime: string }> {
  if (src.startsWith("data:")) {
    const m = /^data:([^;,]+)?;base64,(.*)$/.exec(src);
    if (!m || !m[2]) throw new Error("ضبط صوتی قابل خواندن نبود");
    return { mime: (m[1] ?? "audio/webm").toLowerCase(), b64: m[2] };
  }
  /* ویس‌های میزبانی‌شده روی Storage — همان فایل را می‌گیریم و base64 می‌کنیم */
  const res = await fetch(src);
  if (!res.ok) throw new Error("دانلود فایل صوتی ممکن نشد");
  const mime = (res.headers.get("content-type") ?? "audio/webm").split(";")[0].toLowerCase();
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error("فایل صوتی خیلی بزرگ است (سقف ۱۵ مگابایت)");
  let bin = "";
  const CH = 0x8000;
  for (let i = 0; i < buf.length; i += CH) {
    bin += String.fromCharCode(...buf.subarray(i, i + CH));
  }
  return { mime, b64: btoa(bin) };
}

/* خطای functions.invoke را به پیام فارسی تبدیل می‌کند */
async function describeInvokeError(e: unknown): Promise<string> {
  const anyE = e as { message?: string; context?: Response; name?: string };
  /* خطای HTTP تابع — پیام فارسیِ خود تابع داخل context است
     (قالب خود تابع: {error} — قالب edge runtime: {code, message|msg}) */
  if (anyE?.context instanceof Response || (anyE?.name === "FunctionsHttpError" && anyE?.context)) {
    try {
      const j = (await anyE.context!.json()) as { error?: string; message?: string; msg?: string; code?: string };
      const m = j?.error || j?.message || j?.msg || "";
      if (m) {
        if (/not found|not deployed/i.test(m) || j?.code === "NOT_FOUND")
          return "سرویس ترنسکریپت هنوز نصب نشده — در سرور: supabase functions deploy transcribe-voice و سپس دوباره امتحان کن";
        return m;
      }
    } catch {
      /* پایین‌تر پیام عمومی */
    }
    return "سرویس ترنسکریپت درخواست را نپذیرفت — کمی بعد دوباره امتحان کن";
  }
  const msg = anyE?.message ?? "";
  if (/functionsfetch|fetch failed|failed to fetch|network/i.test(msg))
    return "ارتباط با سرویس ترنسکریپت برقرار نشد — اینترنت را چک کن";
  if (/not deployed|404|not found/i.test(msg))
    return "سرویس ترنسکریپت هنوز نصب نشده — در سرور: supabase functions deploy transcribe-voice";
  if (/relay|error invoking/i.test(msg))
    return "سرویس ترنسکریپت درخواست را نپذیرفت — وارد حساب باش و دوباره امتحان کن";
  return "تبدیل به متن ممکن نشد — بعداً دوباره امتحان کن";
}

/* تبدیل یک ویس به متن — فقط با اقدام صریح کاربر فراخوانی می‌شود */
export async function transcribeVoice(src: string, lang: TranscribeLang): Promise<string> {
  const { b64, mime } = await loadAudio(src);
  if (!b64) throw new Error("فایل صوتی خالی است — دوباره ضبط کن");
  if (!ALLOWED_MIME.test(mime))
    throw new Error(`قالب صوتی «${mime}» پشتیبانی نمی‌شود — ضبط با کروم/فایرفاکس (webm یا mp4) یا فایل wav امتحان کن`);
  const { data, error } = await supabase.functions.invoke("transcribe-voice", {
    body: { audio: b64, mime, lang },
  });
  if (error) throw new Error(await describeInvokeError(error));
  const text = ((data as { text?: string } | null)?.text ?? "").trim();
  if (!text) throw new Error("متن قابل تشخیصی پیدا نشد — ضبط شاید خیلی کوتاه یا ناواضح بود");
  return text;
}
