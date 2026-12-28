/* ============================================================================
   v6.23 — جست‌وجوی پوستر داخل مودال افزودن/ویرایش (بازگشت تجربهٔ v6.13 با الگوریتم بهتر)
   منبع اصلی: API ویکی‌پدیا/ویکی‌مدیا (رایگان، بدون کلید) به زبانِ خودِ اثر:
     ko → ویکی کره‌ای، hw → انگلیسی، cn/tw/hk → چینی، jp → ژاپنی، fa → فارسی، …
   + پل langlinks میان ویکی انگلیسی/فارسی و ویکیِ دسته (عنوان بومی همان مقاله).
   Google Images فقط fallback است: دکمه‌ای که نتایج را در تب جدید باز می‌کند؛
   هیچ اسکرپی یا درخواستی به گوگل زده نمی‌شود.

   چه چیزی نسبت به نسخهٔ قدیمی بهتر شد؟
   · پرس‌وجو از «همهٔ» فیلدهای فرم ساخته می‌شود: عنوان + عنوان بومیِ TMDB + سال +
     کشور (دسته) + نوع — نه فقط عنوان انگلیسی.
   · pageimages با pilicense=any — پوسترهای fair-use (اکثر پوسترهای فیلم/سریال)
     دیگر از نتایج حذف نمی‌شوند؛ نسخهٔ قدیمی این پوسترها را از دست می‌داد.
   · رتبه‌بندی چندسیگنالی: تطبیق عنوان/عنوان بومی، نام فایلِ پوسترگونه، سال،
     جهت و نسبت تصویر (portrait)؛ جریمهٔ سنگین عکس بازیگر/اسکرین‌شات/لوگو/بنر.
   · سقف درخواست (۱۸) و ضرب‌الاجل کلی (۲۲ ثانیه) — شکستِ یک زبان، بقیه را نمی‌شکند
     و هیچ‌وقت درخواستِ بی‌پایان نمی‌ماند.
   · خروجی ماژول خالص است (فقط fetch/URL) — خارج از کامپوننت هم تست‌پذیر.

   هیچ کلید API جدیدی لازم نیست؛ TMDB فقط برای یافتن «عنوان بومی» استفاده می‌شود
   (همان کلید NEXT_PUBLIC_TMDB_* فعلی، همان توابع فعلی lib/tmdb.ts).
   ============================================================================ */

/* ---------- انواع عمومی ---------- */

export type PosterCand = {
  url: string; // نشانی مستقیم تصویر (بندانگشتی upload.wikimedia.org)
  label: string; // نام فایل یا عنوان مقاله — برای رتبه‌بندی و tooltip
  lang: string; // ویکیِ مبدأ (ko/ja/zh/fa/en/…)
  from: "article" | "file" | "search"; // منبع یافتن — برای امتیاز اعتماد
  width?: number;
  height?: number;
  exact?: boolean; // از مقالهٔ دقیق هم‌عنوان آمده → قابل اعتمادتر
  score?: number; // امتیاز رتبه‌بندی پس از searchPosterCandidates
};

export type PosterSearchInput = {
  title: string;
  nativeTitle?: string | null; // عنوان اصلی/بومی از TMDB (اختیاری ولی مؤثر)
  year?: number | null;
  origin?: string | null; // کلید دستهٔ اپ: ko | hw | cn | jp | tw | …
  type?: string | null; // Cinema | Series | Mini series | Anime | …
  extraLang?: string | null; // زبان اصلی TMDB (ko/ja/zh/…) — ویکیِ اضافهٔ پیشنهادی
  limit?: number; // سقف کاندیداهای خروجی (پیش‌فرض ۱۲)
  deadlineMs?: number; // بودجهٔ زمانی کل جست‌وجو (پیش‌فرض ۲۲ ثانیه)
};

export type PosterSearchResult = {
  candidates: PosterCand[];
  status: "ok" | "notfound" | "error"; // error = همهٔ درخواست‌ها شکست خوردند
  langsTried: string[];
};

/* ---------- نگاشت دسته → زبان ویکی ---------- */

/* کلید دستهٔ اپ → زبان ویکی‌پدیا؛ بقیهٔ دسته‌ها → انگلیسی */
export const ORIGIN_WIKI: Record<string, string> = {
  ko: "ko",
  hw: "en",
  cn: "zh",
  tw: "zh",
  hk: "zh",
  jp: "ja",
  fa: "fa",
  es: "es",
  tr: "tr",
  th: "th",
  hi: "hi",
  ar: "ar",
  fr: "fr",
  de: "de",
  it: "it",
};

/* ---------- واژه‌های جست‌وجوی Google Images (fallback) ---------- */

export const ORIGIN_SEARCH_TERM: Record<string, string> = {
  ko: "Korean",
  hw: "Hollywood",
  cn: "Chinese",
  jp: "Japanese",
};

export const TYPE_SEARCH_TERM: Record<string, string> = {
  Cinema: "movie",
  Series: "TV series",
  "Mini series": "mini series",
  Anime: "anime",
  Teenage: "teen series",
};

/* واژهٔ نوع برای پرس‌وجوی خود ویکی (ابعاد انگلیسیِ نام مقاله‌ها) */
const WIKI_TYPE_TERM: Record<string, string> = {
  Cinema: "film",
  Series: "TV series",
  "Mini series": "miniseries",
  Anime: "anime",
};

export type GoogleQueryInput = {
  t: string;
  year?: number | null;
  origin?: string | null;
  type?: string | null;
};

/* پرس‌وجوی Google Images از فیلدهای فرم: عنوان بومی (اگر باشد) + عنوان + سال + کشور + نوع + poster
   مثال: «Lovely Runner 2024 Korean TV series poster» یا با عنوان بومی:
   «선재 업고 튀어 Lovely Runner 2024 Korean TV series poster» */
export function googleImagesQuery(input: GoogleQueryInput, nativeTitle?: string | null): string {
  const title = (input.t ?? "").trim();
  const nat = (nativeTitle ?? "").trim();
  const same = nat && normKey(nat) === normKey(title);
  return [
    nat && !same ? nat : "",
    title,
    input.year != null ? String(input.year) : "",
    ORIGIN_SEARCH_TERM[input.origin ?? ""] ?? "",
    TYPE_SEARCH_TERM[input.type ?? ""] ?? "",
    "poster",
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/* نشانی نتایج تصاویر گوگل — بدون API؛ فقط باز شدن تب جدید */
export const googleImagesUrl = (q: string): string =>
  `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q.replace(/\s+/g, " ").trim())}`;

/* باز کردن امن در تب جدید (noopener تا تبِ جدید به این صفحه دسترسی نداشته باشد) */
export const openGoogleImages = (q: string): boolean =>
  typeof window !== "undefined" && !!(window as unknown as { open?: unknown }).open
    ? !!window.open(googleImagesUrl(q), "_blank", "noopener,noreferrer")
    : false;

/* ---------- نرمال‌سازی و تطبیق عنوان ---------- */

export const hasFaScript = (s: string): boolean => /[\u0600-\u06FF]/.test(s);

/* نرمال‌سازی برای تطبیق: حروف اضافه/علائم دور ریخته می‌شوند؛ کره‌ای/ژاپنی/چینی
   دست‌نخورده می‌مانند (تطبیق زیررشته همان زبان) */
export const normKey = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const STOP = new Set(["the", "a", "an", "of", "and", "part", "film", "movie"]);

/* 1 = تطبیق کامل زیررشته، 0.5 = همهٔ واژه‌های معنادار حاضر، 0 = بی‌ارتباط */
export function titleMatchScore(label: string, query: string): number {
  const L = normKey(label);
  const Q = normKey(query);
  if (!L || !Q) return 0;
  if (L.includes(Q)) return 1;
  const words = Q.split(" ").filter((w) => w.length > 2 && !STOP.has(w));
  if (words.length && words.every((w) => L.includes(w))) return 0.5;
  return 0;
}

/* ---------- الگوهای رتبه‌بندی ---------- */

/* نام فایل می‌گوید «پوستر» است — چند زبان: انگلیسی/کره‌ای/ژاپنی/چینی/فارسی */
const POSTER_RE =
  /poster|포스터|ポスター|海报|پوستر|theatrical release|release poster|teaser poster|drama poster/i;

/* سیگنال منفیِ قوی — عکس آدم‌ها، مصاحبه، مراسم، اسکرین‌شات، عکس کاراکتر */
const PEOPLE_RE =
  /cast|배우|인물|출연진|조연|주연|actor|actress|portrait|headshot|profile ?photo|프로필|화보|스틸|still[ _-]?cut|스크린샷|스크린 ?샷|screenshot|screencap|scene|장면|press ?conference|photocall|press ?photo|red carpet|premiere|개봉식|시사회|behind.?the.?scenes|making.?of|인터뷰|interview|photo ?shoot|character|캐릭터|人物|\bshot\b|years? old|سالن|متینگ|مصاحبه|تصویر شخصی/i;

/* سیگنال منفیِ متوسط — لوگو/بنر/وال‌پیپر/فن‌آرت/نقشه/رسانهٔ هم‌نام (آلبوم/رمان/انیمهٔ مرتبط) */
const GRAPHIC_RE =
  /logo|ロゴ|로고|icon|wordmark|symbol|emblem|banner|wallpaper|fan ?art|fanart|fan ?made|textless|title ?card|opening|ending|credits|scan|naver|blog|site ?shot|gif\b|key ?art|folder|infobox|soundtrack|\bOST\b|album|novel|book cover|manga|webtoon|score cover|map\b|chart|diagram|infographic|\bflag\b/i;

/* آشغال‌های همیشگی قالب ویکی — از فایل‌های مقاله دور ریخته می‌شوند */
const WIKI_JUNK_RE =
  /wiki(pedia|media|source|quote|data|mania)|commons-|padlock|question book|edit-|stub|disambig|ambox|oojs|nuvola|crystal|folder|arrow|symbol (question|star)|star( |-|full|_)|increase|decrease|edit ?icon|locked/i;

/* نام فایل واقعی از URL بندانگشتی — برای سیگنال‌های نام فایل روی همهٔ منابع
   …/thumb/x/xy/Foo_poster.jpg/480px-Foo_poster.jpg → Foo_poster */
export const fileLabel = (url: string): string => {
  try {
    const seg = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    return seg.replace(/^\d+px-/, "").replace(/\.[a-z0-9]{2,5}$/i, "");
  } catch {
    return "";
  }
};

/* نسبت تصویر posterگونه؟ (ارتفاع ÷ عرض — پوستر معمولاً ۱٫۱۵ تا ۲٫۳) */
export const posterishAspect = (w?: number, h?: number): boolean =>
  !!(w && h) && h / w >= 1.15 && h / w <= 2.3;

/* ---------- امتیازدهی کاندیدا ---------- */

export function scoreCand(
  c: Pick<PosterCand, "label" | "from" | "width" | "height" | "exact"> & { url?: string },
  ctx: { title: string; nativeTitle?: string | null; year?: number | null }
): number {
  /* عنوان مقاله + نام واقعی فایل تصویر — سیگنال‌های نام فایل برای همهٔ منابع کار کند
     (نتایج search فقط عنوان مقاله دارند؛ نام فایلِ پوستر/عکس بازیگر در URL است) */
  const labels = [c.label, c.url ? fileLabel(c.url) : ""].filter(Boolean).join(" ");
  let s = 0;
  const t = Math.max(titleMatchScore(labels, ctx.title), titleMatchScore(c.label, ctx.title));
  if (t === 1) s += 14;
  else if (t === 0.5) s += 7;

  const nat = (ctx.nativeTitle ?? "").trim();
  if (nat && normKey(nat) !== normKey(ctx.title)) {
    const n = Math.max(titleMatchScore(labels, nat), titleMatchScore(c.label, nat));
    if (n === 1) s += 10;
    else if (n === 0.5) s += 5;
  }

  if (POSTER_RE.test(c.label) || (c.url ? POSTER_RE.test(fileLabel(c.url)) : false)) s += 6;
  if (ctx.year && new RegExp(`\\b${ctx.year}\\b`).test(normKey(labels))) s += 3;

  if (c.exact) s += 5; // از مقالهٔ دقیق
  if (c.from === "file") s += 1; // فایل خود مقالهٔ دقیق — پوستر fair-use معمولاً همین‌جاست

  if (c.width && c.height) {
    const ar = c.height / c.width;
    if (ar >= 1.15 && ar <= 2.3) s += 4; // عمودیِ پوسترگونه
    else if (ar < 1) s -= POSTER_RE.test(c.label) ? 1 : 4; // افقی — معمولاً بنر/اسکرین‌شات
    else if (ar > 2.6) s -= 2; // نوار/ستون
  }

  if (PEOPLE_RE.test(labels)) s -= 12;
  if (GRAPHIC_RE.test(labels)) s -= 6;
  if (WIKI_JUNK_RE.test(labels)) s -= 8;
  return s;
}

/* آیا بین کاندیدها تطبیقِ قوی هست؟ (برای تصمیم «نتیجه مطمئن است یا باید Google پیشنهاد شود») */
export const hasStrongMatch = (cands: PosterCand[]): boolean =>
  cands.some((c) => (c.score ?? 0) >= 14);

/* ---------- کلید یکتای فایل برای حذف تکراری‌ها ----------
   همان فایل با اندازه‌های مختلف بندانگشتی URLهای متفاوت دارد؛
   نام فایل واقعی را درمی‌آوریم: …/thumb/x/xy/Foo.jpg/480px-Foo.jpg → foo.jpg */
export const fileKeyOf = (url: string): string => {
  try {
    const p = decodeURIComponent(new URL(url).pathname);
    const seg = p.split("/").pop() ?? p;
    return seg.replace(/^\d+px-/, "").toLowerCase();
  } catch {
    return url;
  }
};

/* ---------- فراخوانی API ویکی‌پدیا (CORS با origin=*) ---------- */

const AC = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };
const REQ_TIMEOUT = 9000;
const MAX_REQUESTS = 18;

/* سیاست ویکی‌مدیا: هر اپ باید خودش را با Api-User-Agent معرفی کند.
   User-Agent در مرورگرها هدر ممنوع است و بی‌صدا نادیده گرفته می‌شود؛
   در Node (تست‌ها) اعمال می‌شود. Api-User-Agent در همه‌جا معتبر است. */
const AGENT = "FilmFolio/6.23 (in-modal poster search; https://my-filmfolio.vercel.app)";

async function wikiGet<T>(lang: string, params: Record<string, string>): Promise<T> {
  const u = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    origin: "*",
    ...params,
  }).toString();
  const res = await fetch(u.toString(), {
    signal: AC.timeout ? AC.timeout(REQ_TIMEOUT) : undefined,
    headers: { "Api-User-Agent": AGENT, "User-Agent": AGENT },
  });
  if (!res.ok) throw new Error("http " + res.status);
  return (await res.json()) as T;
}

/* formatversion=2 → pages آرایه است */
type WikiPage = {
  title?: string;
  missing?: boolean;
  pageimage?: string;
  thumbnail?: { source?: string; width?: number; height?: number };
  original?: { source?: string; width?: number; height?: number };
  imageinfo?: { mime?: string; url?: string; thumburl?: string; width?: number; height?: number }[];
};
type WikiResp = { query?: { pages?: WikiPage[] } };

/* تصویر شاخص مقاله‌های دقیق (پوستر داخل جعبهٔ اطلاعات) — pilicense=any تا
   پوسترهای fair-use هم بیایند؛ original فقط برای ابعاد واقعی تصویر.
   فقط صفحاتی که عنوانشان با پرس‌وجو می‌خواند برمی‌گردند — ریدایرکت به مقالهٔ
   موضوعِ هم‌نام (مثلاً «Emergency Declaration» → «State of emergency»)
   نباید فایل/تصویرِ موضوعِ دیگر بیاورد.
   خروجی: کاندیداها + عنوان مقاله‌های تاییدشده (برای واکشی فایل‌های همان مقاله‌ها،
   حتی وقتی pageimage ندارند — در ویکی‌های کره‌ای/ژاپنی رایج است) */
async function articleImages(
  lang: string,
  titles: string[]
): Promise<{ cands: PosterCand[]; matched: string[] }> {
  const j = await wikiGet<WikiResp>(lang, {
    titles: titles.join("|"),
    redirects: "1",
    prop: "pageimages",
    piprop: "thumbnail|original",
    pithumbsize: "480",
    pilicense: "any",
  });
  const pages = (j.query?.pages ?? []).filter(
    (p) =>
      !p.missing &&
      p.title &&
      titles.some((tt) => titleMatchScore(p.title as string, tt) > 0)
  );
  const cands = pages
    .filter((p) => p.thumbnail?.source)
    .map((p) => ({
      url: (p.thumbnail!.source as string).split("?")[0],
      label: p.title ?? "",
      lang,
      from: "article" as const,
      width: p.original?.width ?? p.thumbnail?.width,
      height: p.original?.height ?? p.thumbnail?.height,
    }));
  return { cands, matched: pages.map((p) => p.title as string) };
}

/* فایل‌های استفاده‌شده در خود مقاله — پوسترهای fair-use معمولاً فقط این‌جا هستند
   (در pageimages نمی‌آیند). mime سفید‌لیست می‌شود تا SVG لوگوها نروند. */
async function articleFiles(lang: string, titles: string[]): Promise<PosterCand[]> {
  const j = await wikiGet<WikiResp>(lang, {
    titles: titles.join("|"),
    redirects: "1",
    generator: "images",
    prop: "imageinfo",
    iiprop: "url|mime|size",
    iiurlwidth: "480",
  });
  return (j.query?.pages ?? [])
    .map((p) => {
      const ii = p.imageinfo?.[0];
      return {
        url: (ii?.thumburl || ii?.url || "").split("?")[0],
        label: (p.title ?? "").replace(/^File:/, ""),
        lang,
        from: "file" as const,
        width: ii?.width,
        height: ii?.height,
        mime: ii?.mime ?? "",
      };
    })
    .filter(
      (f) =>
        f.url &&
        /^image\/(jpeg|png|gif|webp|tiff)$/i.test(f.mime) &&
        !WIKI_JUNK_RE.test(f.label)
    )
    .map(({ mime: _mime, ...f }) => f);
}

/* مقاله‌های حاصل از جست‌وجو با تصویر شاخص‌شان (بدون فایل‌ها — حجم درخواست کم بماند) */
async function searchPages(lang: string, q: string): Promise<PosterCand[]> {
  const j = await wikiGet<WikiResp>(lang, {
    generator: "search",
    gsrsearch: q,
    gsrlimit: "6",
    gsrnamespace: "0",
    prop: "pageimages",
    piprop: "thumbnail|original",
    pithumbsize: "480",
    pilicense: "any",
  });
  return (j.query?.pages ?? [])
    .filter((p) => p.thumbnail?.source)
    .map((p) => ({
      url: p.thumbnail!.source as string,
      label: p.title ?? "",
      lang,
      from: "search" as const,
      width: p.original?.width ?? p.thumbnail?.width,
      height: p.original?.height ?? p.thumbnail?.height,
    }));
}

type SearchResp = { query?: { search?: { title?: string }[] } };

/* فقط عنوان مقاله‌های حاصل از جست‌وجو — برای پل بین‌زبانی */
async function searchTitles(lang: string, q: string): Promise<string[]> {
  const j = await wikiGet<SearchResp>(lang, {
    list: "search",
    srsearch: q,
    srlimit: "5",
    srnamespace: "0",
  });
  return (j.query?.search ?? [])
    .map((s) => s.title ?? "")
    .filter(Boolean);
}

/* عنوان همان مقاله در ویکیِ زبان دیگر — پل میان ویکی مرجع و ویکیِ دسته؛
   مثلاً Lovely Runner → 선재 업고 튀어 در ویکی کره‌ای (که پوسترش آنجاست) */
async function langTitle(lang: string, title: string, target: string): Promise<string | null> {
  const j = await wikiGet<{ query?: { pages?: { langlinks?: { lang?: string; title?: string }[] }[] } }>(lang, {
    titles: title,
    redirects: "1",
    prop: "langlinks",
    lllang: target,
    lllimit: "1",
  });
  const page = (j.query?.pages ?? [])[0];
  return page?.langlinks?.[0]?.title ?? null;
}

/* ---------- جست‌وجوی کامل ---------- */

export async function searchPosterCandidates(input: PosterSearchInput): Promise<PosterSearchResult> {
  const title = input.title.trim();
  if (!title) return { candidates: [], status: "notfound", langsTried: [] };
  const native = (input.nativeTitle ?? "").trim() || null;
  const year = input.year ?? null;
  const originLang = ORIGIN_WIKI[input.origin ?? ""] ?? "en";
  const extra = (input.extraLang ?? "").trim();
  const faTitle = hasFaScript(title) || (native ? hasFaScript(native) : false);

  const langs = [...new Set([
    originLang,
    ...(faTitle && originLang !== "fa" ? ["fa"] : []),
    ...(extra && extra.length <= 3 && /^[a-z]{2,3}$/i.test(extra) && extra !== originLang ? [extra] : []),
    "en",
  ])].slice(0, 4);

  const deadline = Date.now() + (input.deadlineMs ?? 22_000);
  let reqCount = 0;
  let okCount = 0;
  const canCall = () => Date.now() < deadline && reqCount < MAX_REQUESTS;
  const safe = async <T,>(p: Promise<T>): Promise<T | null> => {
    if (!canCall()) return null;
    reqCount++;
    try {
      const v = await p;
      okCount++;
      return v;
    } catch {
      return null; // شکستِ یک درخواست، بقیهٔ زنجیره را نمی‌شکند
    }
  };

  const seen = new Set<string>();
  const out: PosterCand[] = [];
  const push = (list: PosterCand[] | null, exact: boolean) => {
    if (!list) return;
    for (const c of list) {
      /* utm و پاراموترهای ردیابی ویکی‌پدیا دور ریخته می‌شوند؛ SVG و بندانگشتی‌های SVG
         (لوگو/نقشه — الگوی …/Map.svg/500px-Map.svg.png) کلاً رد */
      const url = c.url.split("?")[0];
      if (!url || /\.svg(?:z)?(\/|$)/i.test(url)) continue;
      const k = fileKeyOf(url);
      if (seen.has(k)) continue;
      seen.add(k);
      c.url = url;
      if (exact) c.exact = true;
      out.push(c);
    }
  };

  const qWithYear = `${title}${year ? ` ${year}` : ""}`;
  const natWithYear = native ? `${native}${year ? ` ${year}` : ""}` : "";
  const typeWord = WIKI_TYPE_TERM[input.type ?? ""] ?? "";

  /* کار ۱ و ۲ به‌ازای هر زبان (موازی): مقالهٔ دقیق + فایل‌هایش + جست‌وجوی مقاله‌ها */
  await Promise.all(
    langs.map(async (lang) => {
      if (!canCall()) return;
      /* در ویکیِ خودِ دسته، عنوان بومی اولویت دارد (پوستر بومی همان‌جاست) */
      const titles = lang === originLang && native && normKey(native) !== normKey(title)
        ? [native, title]
        : [title];
      const imgs = await safe(articleImages(lang, titles));
      push(imgs?.cands ?? null, true);
      /* فایل‌های مقاله فقط برای مقاله‌هایی که واقعاً هم‌عنوان بودند —
         نه مقالهٔ ریدایرکت‌شده به موضوعی دیگر (رفع باگ «عکس سقراط» برای فیلم کره‌ای)؛
         مقالهٔ بدون pageimage هم فایل‌هایش بررسی می‌شود */
      const matched = imgs?.matched ?? [];
      if (matched.length) {
        const files = await safe(articleFiles(lang, matched));
        push(files, true);
      }

      const q = lang === originLang && natWithYear ? natWithYear : qWithYear;
      const sr = await safe(searchPages(lang, q));
      push(sr, false);

      /* جست‌وجوی خالی + نوع معلوم → یک نوبت دیگر با واژهٔ نوع (تفکیک از موضوعات هم‌نام) */
      if (!sr?.length && typeWord && canCall()) {
        push(await safe(searchPages(lang, `${q} ${typeWord}`)), false);
      }
    })
  );

  /* کار ۳ — پل بین‌زبانی: مقالهٔ مرجع (فارسی/انگلیسی) → عنوان همان مقاله در ویکیِ دسته.
     فقط وقتی ویکیِ خودِ دسته هنوز چیزی نداده (پوستر بومی معمولاً همان‌جاست) */
  const refLang = faTitle && !hasFaScript(title) ? "en" : faTitle ? "fa" : "en";
  const originCount = out.filter((c) => c.lang === originLang).length;
  if (originCount < 2 && originLang !== refLang && canCall()) {
    const hits = await safe(searchTitles(refLang, qWithYear));
    const words = normKey(title).split(" ").filter((w) => w.length > 2 && !STOP.has(w));
    for (const h of (hits ?? []).slice(0, 2)) {
      if (!canCall()) break;
      const H = normKey(h);
      if (!words.length || !words.some((w) => H.includes(w))) continue; // hitِ بی‌ارتباط → پل نزن
      const ll = await safe(langTitle(refLang, h, originLang));
      if (!ll) continue;
      const imgs = await safe(articleImages(originLang, [ll]));
      push(imgs?.cands ?? null, true);
      if ((imgs?.matched ?? []).length) push(await safe(articleFiles(originLang, [ll])), true);
    }
  }

  /* رتبه‌بندی چندسیگنالی + پالایش طبقه‌ای */
  const ctx = { title, nativeTitle: native, year };
  for (const c of out) c.score = scoreCand(c, ctx);
  let ranked = out.filter((c) => (c.score ?? 0) > -2);
  if (ranked.some((c) => (c.score ?? 0) >= 14)) {
    // تطبیق قوی هست → نامرتبط‌ها (امتیاز < ۶) کلاً پنهان شوند
    ranked = ranked.filter((c) => (c.score ?? 0) >= 6);
  }
  ranked.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  const candidates = ranked.slice(0, input.limit ?? 12);
  const status: PosterSearchResult["status"] =
    okCount === 0 ? "error" : candidates.length ? "ok" : "notfound";
  return { candidates, status, langsTried: langs };
}
