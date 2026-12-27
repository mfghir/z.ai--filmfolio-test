/* ============================================================================
   v6.22 — مدریت پوسترها (Poster Manager) — توابع کمکی
   · ساخت پرس‌وجوی «جست‌وجو در Google Images» از فیلدهای خود عنوان
     (عنوان انگلیسی کاتالوگ + عنوان اصلی/بومیِ TMDB اگر موجود باشد + سال + کشور + نوع)
   · تشخیص وضعیت پوستر هر عنوان (missing / broken / ok) با فهرست زندهٔ Storage
     یا مانیفست محلی به‌عنوان جایگزین
   · اعتبارسنجی فایل آپلودی (فرمت/حجم/ابعاد/نسبت) — بدون هیچ برش خودکار
   هیچ کلید API جدیدی لازم نیست؛ فقط از زیرساخت فعلی (Supabase + TMDB اختیاری) استفاده می‌شود.
   ============================================================================ */

import type { Item } from "./types";

/* ---------- واژه‌های جست‌وجو بر اساس کشور/دسته و نوع (media type) ---------- */

/* کلید دسته → واژهٔ کشور در پرس‌وجوی گوگل (دسته‌های سفارشی ادمین → رشتهٔ خالی) */
export const ORIGIN_SEARCH_TERM: Record<string, string> = {
  ko: "Korean",
  hw: "Hollywood",
  cn: "Chinese",
  jp: "Japanese",
};

/* کلید نوع → واژهٔ نوع محتوا در پرس‌وجو */
export const TYPE_SEARCH_TERM: Record<string, string> = {
  Cinema: "movie",
  Series: "TV series",
  "Mini series": "mini series",
  Anime: "anime",
  Teenage: "teen series",
};

export type GoogleVariant = { label: string; q: string };

/* پرس‌وجوی پیش‌فرض: «عنوان + سال + کشور + نوع + poster»
   مثال: Emergency Declaration 2022 Korean movie poster */
export function googleImagesQuery(
  it: Pick<Item, "t" | "year" | "origin" | "type">,
  nativeTitle?: string | null
): string {
  const parts = [
    (nativeTitle || it.t || "").trim(),
    it.year != null ? String(it.year) : "",
    ORIGIN_SEARCH_TERM[it.origin ?? ""] ?? "",
    TYPE_SEARCH_TERM[it.type ?? ""] ?? "",
    "poster",
  ].filter(Boolean);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/* گزینه‌های پرس‌وجو — ادمین هرکدام را با یک کلیک در کادر ویرایش می‌گذارد:
   · کامل (عنوان + سال + کشور + نوع)
   · ساده (عنوان + سال)
   · عنوان اصلی/بومی (فقط وقتی از TMDB آمده باشد) */
export function googleImagesVariants(
  it: Pick<Item, "t" | "year" | "origin" | "type">,
  nativeTitle?: string | null
): GoogleVariant[] {
  const out: GoogleVariant[] = [];
  out.push({ label: "کامل (عنوان + سال + کشور + نوع)", q: googleImagesQuery(it, null) });
  out.push({
    label: "ساده (عنوان + سال)",
    q: [it.t?.trim(), it.year != null ? String(it.year) : "", "poster"].filter(Boolean).join(" "),
  });
  if (nativeTitle && nativeTitle.trim() && nativeTitle.trim() !== it.t?.trim()) {
    out.push({
      label: "عنوان اصلی/بومی",
      q: [nativeTitle.trim(), it.year != null ? String(it.year) : "", "poster"].filter(Boolean).join(" "),
    });
  }
  return out;
}

/* نشانی نتایج تصاویر گوگل — بدون هیچ API؛ فقط باز شدن تب جدید در مرورگر ادمین */
export const googleImagesUrl = (q: string): string =>
  `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q.replace(/\s+/g, " ").trim())}`;

/* باز کردن امن در تب جدید (noopener تا دسترسی تب جدید به این صفحه قطع باشد) */
export const openGoogleImages = (q: string): boolean =>
  typeof window !== "undefined" ? !!window.open(googleImagesUrl(q), "_blank", "noopener,noreferrer") : false;

/* ---------- وضعیت پوستر هر عنوان ---------- */

export type PosterHealth = "missing" | "broken" | "ok";
export type PosterRow = {
  health: PosterHealth;
  /* وضعیت تأیید ثبت‌شده در overlay (catalog_edits) — legacy یعنی پوستر پایهٔ کاتالوگ */
  review: "pending" | "approved" | null;
  source: string | null; // google-search | url | tmdb | file | …
  updatedAt: string | null;
  localId: string | null; // اگر مسیر /posters/<id>.jpg باشد
};

/* شناسهٔ فایل محلی از مسیر پوستر کاتالوگ: /posters/ko-000.jpg → ko-000 */
const LOCAL_POSTER_RE = /^\/posters\/([\w-]+)\.(?:jpg|jpeg|png|webp)$/i;

export function posterRowOf(it: Item): PosterRow {
  const p = it.poster ?? "";
  const review = it.posterStatus === "pending" || it.posterStatus === "approved" ? it.posterStatus : null;
  const meta = {
    review,
    source: it.posterSource ?? null,
    updatedAt: it.posterUpdatedAt ?? null,
    localId: null as string | null,
  };
  if (!p.trim()) return { health: "missing", ...meta };
  const m = LOCAL_POSTER_RE.exec(p.trim());
  if (m) return { health: "ok", ...meta, localId: m[1] }; // سلامت با فهرست Storage/مانیفست چک می‌شود
  if (/^https?:\/\//i.test(p) || /^data:image\//i.test(p)) return { health: "ok", ...meta };
  return { health: "broken", ...meta }; // فرمت ناشناخته — تصویر شکسته
}

/* اعمال فهرست فایل‌های موجود (Storage یا مانیفست محلی) روی سلامتِ مسیرهای محلی */
export function withStorageSet(row: PosterRow, set: ReadonlySet<string> | null): PosterRow {
  if (!set || !row.localId) return row;
  if (row.health !== "ok") return row;
  return { ...row, health: set.has(row.localId) ? "ok" : "broken" };
}

/* وضعیت نهایی برای فیلترها و نشان‌ها:
   · pending  → در انتظار بررسی ادمین
   · broken   → پوستر خراب/فایل نیست
   · missing  → بدون پوستر
   · approved → پوستر سالم و تأییدشده (overlay یا پوستر پایهٔ سالم کاتالوگ) */
export type PosterFilterKey = "missing" | "broken" | "pending" | "approved";
export const posterFilterOf = (row: PosterRow): PosterFilterKey => {
  if (row.review === "pending") return "pending";
  if (row.health === "missing") return "missing";
  if (row.health === "broken") return "broken";
  return "approved"; // سالم: چه تأیید صریح، چه پوستر پایهٔ کاتالوگ
};

/* ---------- اعتبارسنجی فایل آپلودی — بدون برش خودکار ---------- */

export const POSTER_MAX_BYTES = 8 * 1024 * 1024; // همان سقف ۸ مگابایت فرم فعلی کاتالوگ

/* فرمت‌های مجاز — دقیقاً JPG، JPEG، PNG و WebP (طبق درخواست) */
export const POSTER_EXT_OF_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type InspectResult =
  | { ok: true; w: number; h: number; ext: string }
  | { ok: false; error: string };

/* خواندن ابعاد واقعی تصویر — فقط برای «نمایش ابعاد و نسبت» و پیام‌های واضح؛
   هیچ تغییر شکلی روی فایل داده نمی‌شود (no auto-crop) */
export function inspectImageFile(file: File): Promise<InspectResult> {
  return new Promise((resolve) => {
    const ext = POSTER_EXT_OF_MIME[file.type];
    if (!ext) {
      resolve({ ok: false, error: "فرمت مجاز نیست — فقط JPG، JPEG، PNG یا WebP انتخاب کن." });
      return;
    }
    if (file.size > POSTER_MAX_BYTES) {
      resolve({ ok: false, error: `حجم فایل ${(file.size / 1024 / 1024).toFixed(1)} مگابایت است — حداکثر مجاز ۸ مگابایت.` });
      return;
    }
    if (file.size === 0) {
      resolve({ ok: false, error: "فایل خالی است." });
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    const done = (r: InspectResult) => {
      URL.revokeObjectURL(url);
      resolve(r);
    };
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        done({ ok: false, error: "ابعاد تصویر خوانده نشد — فایل خراب است." });
        return;
      }
      if (img.naturalWidth < 200 || img.naturalHeight < 300) {
        done({ ok: false, error: `تصویر خیلی کوچک است (${img.naturalWidth}×${img.naturalHeight}) — حداقل ۲۰۰×۳۰۰ پیکسل.` });
        return;
      }
      done({ ok: true, w: img.naturalWidth, h: img.naturalHeight, ext });
    };
    img.onerror = () => done({ ok: false, error: "این فایل به‌عنوان تصویر باز نشد — فایل خراب است." });
    img.src = url;
  });
}

/* نسبت تصویر به‌صورت متن: «۲:۳ ≈ 0.67» — برای پوستر نسبت نزدیک ۲:۳ (۰٫۶–۰٫۷۵) مطلوب است */
export const ratioText = (w: number, h: number): string => {
  const r = w / h;
  const near = (a: number, b: number) => Math.abs(a - b) < 0.02;
  const pair = near(r, 2 / 3) ? "۲:۳" : near(r, 1 / 2) ? "۱:۲" : near(r, 3 / 4) ? "۳:۴" : near(r, 1) ? "۱:۱" : null;
  const dec = r.toFixed(2).replace(/0$/, "").replace(/\.$/, "");
  return `${pair ? `${pair} ≈ ` : ""}${dec}`;
};

/* آیا نسبت شبیه پوستر است؟ — فقط هشدار، هرگز رد یا برش نمی‌کنیم */
export const isPosterishRatio = (w: number, h: number): boolean => {
  const r = w / h;
  return r >= 0.55 && r <= 0.85;
};
