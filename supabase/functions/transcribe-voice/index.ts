/* ============================================================================
   Supabase Edge Function — transcribe-voice (v6.21)
   تبدیل نظر صوتی به متن، بدون وابستگی به Web Speech API مرورگر.

   چرا این‌جا؟ اپ FilmFolio خروجی استاتیک دارد (next.config.ts → output:"export")
   و هیچ سرور Next ندارد؛ تنها «سرور» معماری، خود Supabase است. کلید سرویس
   ترنسکریپت (OPENAI_API_KEY) فقط به‌عنوان Secret این تابع ست می‌شود و هرگز به
   فرانت‌اند نمی‌رسد:

       supabase secrets set OPENAI_API_KEY=sk-...
       supabase functions deploy transcribe-voice

   فراخوانی: supabase.functions.invoke("transcribe-voice", { body: {...} })
   ورودی JSON: { audio: <base64 بدون پیشوند data:> , mime: "audio/webm" | …,
                 lang?: "fa" | "en" | "ko" | "" (خالی = خودکار) }
   خروجی JSON: { text: "..." } یا { error: "پیام فارسی", code: "..." }

   حریم خصوصی:
   · احراز هویت الزامی است (توکن کاربر با auth.getUser بررسی می‌شود) — مهمان نمی‌تواند صدا بفرستد.
   · محتوای صوتی/متن در لاگ نوشته نمی‌شود؛ فقط وضعیت HTTP.
   · صدا فقط برای همین تبدیل به سرویس ترنسکریپت می‌رود و ذخیرهٔ سمت ما نیست.
   ============================================================================ */

const MAX_BYTES = 15 * 1024 * 1024; // سقف فایل صوتی (حدود ۱۸ دقیقه opus ۲۴kbps — عملاً محدودتر)
const ALLOWED = new RegExp("^audio/(webm|ogg|wav|x-wav|mp4|m4a|mpeg|mp3|aac|flac)$");

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const faError = (code: string, message: string, status: number) =>
  json({ error: message, code }, status);

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return faError("method", "فقط POST پذیرفته می‌شود", 405);

  /* ---------- احراز هویت کاربر (RLS معنایی: بدون نشست معتبر سرویس نمی‌شود) ---------- */
  const auth = req.headers.get("Authorization") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  let uid: string | null = null;
  try {
    const r = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
    });
    if (r.ok) {
      const u = (await r.json()) as { id?: string };
      uid = u.id ?? null;
    }
  } catch {
    /* خطای شبکهٔ auth → پایین‌تر ۴۰۱ می‌گیرد */
  }
  if (!uid) return faError("auth", "برای تبدیل ویس به متن باید وارد حساب باشی", 401);

  /* ---------- کلید سرویس — فقط سمت سرور ---------- */
  const apiKey = Deno.env.get("OPENAI_API_KEY") ?? "";
  if (!apiKey)
    return faError(
      "not-configured",
      "سرویس ترنسکریپت تنظیم نشده — در سرور: supabase secrets set OPENAI_API_KEY=… و دوباره deploy کن",
      503
    );

  /* ---------- اعتبارسنجی ورودی ---------- */
  let audio = "";
  let mime = "";
  let lang = "";
  try {
    const body = (await req.json()) as { audio?: string; mime?: string; lang?: string };
    audio = (body.audio ?? "").trim();
    mime = (body.mime ?? "").trim().toLowerCase();
    lang = (body.lang ?? "").trim().toLowerCase();
  } catch {
    return faError("bad-json", "قالب درخواست نامعتبر است", 400);
  }
  if (!audio) return faError("empty", "فایل صوتی خالی است — دوباره ضبط کن", 400);
  if (!ALLOWED.test(mime))
    return faError("format", `قالب صوتی «${mime || "نامعلوم"}» پشتیبانی نمی‌شود — با کروم/فایرفاکس ضبط کن (webm/mp4/wav)`, 415);

  let bytes: Uint8Array;
  try {
    const bin = atob(audio);
    if (bin.length > MAX_BYTES) return faError("too-large", "فایل صوتی خیلی بزرگ است (سقف ۱۵ مگابایت)", 413);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } catch {
    return faError("bad-audio", "محتوای صوتی قابل خواندن نبود", 400);
  }
  if (bytes.length < 800) return faError("too-short", "ضبط خیلی کوتاه است — صدای واضح‌تری ضبط کن", 400);

  /* ---------- فراخوانی سرویس ترنسکریپت (whisper-1) ---------- */
  const form = new FormData();
  form.append("file", new Blob([bytes as BlobPart], { type: mime || "audio/webm" }), "voice." + (mime.split("/")[1] || "webm"));
  form.append("model", "whisper-1");
  form.append("response_format", "json");
  if (lang === "fa" || lang === "en" || lang === "ko") form.append("language", lang); // خالی = تشخیص خودکار

  let res: Response;
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 120_000);
    res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: ac.signal,
    });
    clearTimeout(timer);
  } catch {
    return faError("timeout", "زمان تبدیل به متن طولانی شد — یک بار دیگر امتحان کن", 504);
  }

  if (res.status === 401 || res.status === 403)
    return faError("provider-auth", "کلید سرویس ترنسکریپت نامعتبر است — سرور را چک کن", 502);
  if (res.status === 429)
    return faError("rate", "محدودیت نرخ سرویس ترنسکریپت — کمی بعد دوباره امتحان کن", 429);
  if (res.status === 400) {
    /* صدای خیلی کوتاه/بی‌کلام — پیام قابل فهم */
    return faError("no-speech", "متن قابل تشخیصی در این ضبط پیدا نشد — واضح‌تر و نزدیک‌تر به میکروفون حرف بزن", 422);
  }
  if (!res.ok) return faError("provider", "سرویس ترنسکریپت خطا داد (" + res.status + ") — بعداً امتحان کن", 502);

  try {
    const j = (await res.json()) as { text?: string };
    const text = (j.text ?? "").trim();
    if (!text) return faError("no-speech", "متن قابل تشخیصی پیدا نشد — ضبط شاید خیلی کوتاه یا ناواضح بود", 422);
    return json({ text });
  } catch {
    return faError("provider", "پاسخ سرویس ترنسکریپت قابل خواندن نبود", 502);
  }
});
