/* ============================================================================
   v6.20 — جست‌وجوی متادیتای فیلم با TMDB (پروایدر اصلی جدید)
   چرا: جست‌وجوی قبلی (ویکی‌پدیا + جست‌وجوی متنی یوتیوب) فقط با «تقریب عنوان» کار
   می‌کرد و پوستر/خلاصه/تریلر فیلمِ دیگری برمی‌گرداند. اینجا همهٔ اطلاعات با
   شناسهٔ یکتای TMDB (movie/tv id) واکشی می‌شود: اول انتخابِ ادمین از لیست نتایج،
   بعد جزئیات — پس پوستر، خلاصه، ژانر و تریلر همیشه به همان فیلمِ انتخابی تعلق دارند.

   کلید API — طبق معماری فعلی اپ (خروجی استاتیک بدون سرور، مثل کلید anon
   Supabase) از NEXT_PUBLIC_* خوانده می‌شود؛ فقط توکنِ فقط-خواندنی TMDB است.
   در .env.example دو متغیر NEXT_PUBLIC_TMDB_ACCESS_TOKEN (v4 Bearer، توصیه‌شده)
   و NEXT_PUBLIC_TMDB_API_KEY (v3) ثبت شده‌اند.

   آماده‌سازی درخواست: نرمال‌سازی عنوان (normText مشترک اپ)، دیبانس در UI
   (TmdbPicker)، کش TTL در حافظه + sessionStorage، جلوگیری از درخواست تکراری
   (single-flight)، timeout و پیام فارسی برای خطا/محدودیت.
   ============================================================================ */

import { normText } from "./utils";

const TMDB_BASE = process.env.NEXT_PUBLIC_TMDB_BASE ?? "https://api.themoviedb.org/3";
const TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 30 * 60 * 1000; // کش نتایج/جزئیات — نیم‌ساعت

const ACCESS_TOKEN = process.env.NEXT_PUBLIC_TMDB_ACCESS_TOKEN ?? "";
const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY ?? "";

export const tmdbConfigured = (): boolean => !!(ACCESS_TOKEN || API_KEY);

/* ---------- کش + single-flight ---------- */
type CacheEntry = { at: number; data: unknown };
const mem = new Map<string, CacheEntry>();
const pending = new Map<string, Promise<unknown>>();

const cacheKey = (path: string, params: Record<string, string>) =>
  `${path}?${new URLSearchParams(params).toString()}`;

const readCache = (k: string): unknown | null => {
  const m = mem.get(k);
  if (m && Date.now() - m.at < CACHE_TTL_MS) return m.data;
  try {
    const s = sessionStorage.getItem("ff.tmdb." + k);
    if (s) {
      const e = JSON.parse(s) as CacheEntry;
      if (Date.now() - e.at < CACHE_TTL_MS) {
        mem.set(k, e);
        return e.data;
      }
      sessionStorage.removeItem("ff.tmdb." + k);
    }
  } catch {
    /* بدون sessionStorage ادامه می‌دهیم */
  }
  return null;
};

const writeCache = (k: string, data: unknown) => {
  const e = { at: Date.now(), data };
  mem.set(k, e);
  try {
    sessionStorage.setItem("ff.tmdb." + k, JSON.stringify(e));
  } catch {
    /* سهمیه پر — بی‌اهمیت */
  }
};

export type TmdbError = { kind: "rate" | "network" | "auth" | "http"; message: string };

const describeTmdbError = (e: unknown): TmdbError => {
  const m = e instanceof Error ? e.message : String(e);
  if (m === "tmdb-rate") return { kind: "rate", message: "محدودیت موقت TMDB — چند لحظه بعد دوباره امتحان کن" };
  if (m === "tmdb-auth") return { kind: "auth", message: "کلید TMDB نامعتبر است — NEXT_PUBLIC_TMDB_* را در env چک کن" };
  if (/abort|timeout/i.test(m)) return { kind: "network", message: "پاسخ TMDB دیر آمد — دوباره تلاش کن" };
  return { kind: "network", message: "ارتباط با TMDB برقرار نشد" };
};

/* GET پایه با timeout، کش و single-flight — همهٔ فراخوانی‌ها از همین می‌روند */
async function tmdbGet<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const p = new URLSearchParams(params);
  if (API_KEY && !ACCESS_TOKEN) p.set("api_key", API_KEY);
  const k = cacheKey(path, Object.fromEntries(p));
  const hit = readCache(k);
  if (hit !== null) return hit as T;
  if (pending.has(k)) return pending.get(k) as Promise<T>;

  const run = (async () => {
    const AC = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };
    let res: Response;
    try {
      res = await fetch(`${TMDB_BASE}${path}${p.toString() ? `?${p}` : ""}`, {
        ...(ACCESS_TOKEN ? { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } } : {}),
        signal: AC.timeout ? AC.timeout(TIMEOUT_MS) : undefined,
      });
    } catch {
      throw new Error("tmdb-network");
    }
    if (res.status === 429) throw new Error("tmdb-rate");
    if (res.status === 401) throw new Error("tmdb-auth");
    if (!res.ok) throw new Error("tmdb-http " + res.status);
    return (await res.json()) as T;
  })();

  pending.set(k, run);
  try {
    const data = await run;
    writeCache(k, data);
    return data;
  } finally {
    pending.delete(k);
  }
}

export const tmdbErrorText = (e: unknown): string => describeTmdbError(e).message;

/* ---------- نرمال‌سازی عنوان جست‌وجو ---------- */
/* حرف‌های اضافه و شلوغی را می‌ریزد تا «فیلم انگلیسی: The …» هم درست جست‌وجو شود */
const QUERY_NOISE = /^(?:فیلم|سریال|فيلم|سريال|movie|film|watch)\b[\s:—-]*/i;
export const normalizeQuery = (raw: string): string => {
  let q = normText(raw);
  for (let i = 0; i < 2; i++) q = q.replace(QUERY_NOISE, "").trim();
  return q.replace(/\((?:\d{4}|فیلم|movie|film)[^)]*\)/g, "").replace(/\s+/g, " ").trim();
};

/* شباهت دو عنوان نرمال‌شده — ۱ = یکسان */
export const titleSim = (a: string, b: string): number => {
  const A = normText(a), B = normText(b);
  if (!A || !B) return 0;
  if (A === B) return 1;
  if (A.startsWith(B) || B.startsWith(A)) return 0.85;
  const wa = new Set(A.split(" ").filter((w) => w.length > 1));
  const wb = new Set(B.split(" ").filter((w) => w.length > 1));
  if (!wa.size || !wb.size) return 0;
  let inter = 0;
  for (const w of wa) if (wb.has(w)) inter++;
  return inter / Math.max(wa.size, wb.size); // نسبت هم‌پوشانی توکن‌ها
};

/* ---------- نتایج جست‌وجو ---------- */
export type TmdbHit = {
  kind: "movie" | "tv";
  id: number;
  title: string; // عنوان بومی‌شده (fa) یا اصلی
  originalTitle: string;
  year: number | null;
  lang: string; // original_language
  overview: string;
  posterPath: string | null;
  popularity: number;
  score: number; // امتیاز تطبیق — فقط برای مرتب‌سازی داخلی
  exact: boolean; // تطبیق قطعی (عنوان + سال) — بی‌نیاز از تردید
};

type RawSearchItem = {
  id: number;
  title?: string; // movie
  name?: string; // tv
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  original_language?: string;
  overview?: string;
  poster_path?: string | null;
  popularity?: number;
};

const yearOf = (r: RawSearchItem) => {
  const d = r.release_date ?? r.first_air_date ?? "";
  const m = /^(\d{4})/.exec(d);
  return m ? Number(m[1]) : null;
};

const titleOf = (r: RawSearchItem) => r.title ?? r.name ?? "";
const origTitleOf = (r: RawSearchItem) => r.original_title ?? r.original_name ?? titleOf(r);

/* امتیاز تطبیق نتیجه با پرس‌وجو — ترکیب شباهت عنوان، سال، زبان و نوع
   v6.24 — تفکیک فیلم/سریال واقعی شد: پاداش نوع فقط به نتیجهٔ هم‌نوع، جریمه به
   نتیجهٔ ناهمنوع؛ «تطبیق قطعی» هم بدون خواندن نوع صادر نمی‌شود — فیلم و سریال
   هم‌نام هرگز نتیجهٔ قطعی یکدیگر تلقی نمی‌شوند (فقط پیشنهاد برای تأیید ادمین). */
function matchScore(r: RawSearchItem, q: string, year: number | null, lang: string | undefined, kindWanted?: "movie" | "tv") {
  const rKind: "movie" | "tv" = r.title != null ? "movie" : "tv";
  const t = Math.max(titleSim(titleOf(r), q), titleSim(origTitleOf(r), q));
  const ry = yearOf(r);
  const dy = year != null && ry != null ? Math.abs(ry - year) : null;
  const yearScore = year == null ? 0.2 : dy == null ? 0 : dy === 0 ? 1 : dy === 1 ? 0.7 : dy === 2 ? 0.4 : 0;
  const langScore = lang && r.original_language === lang ? 0.3 : 0;
  const kindScore = kindWanted ? (rKind === kindWanted ? 0.3 : -0.5) : 0;
  const exact = t >= 0.99 && (year == null || yearScore >= 0.7) && (!kindWanted || rKind === kindWanted);
  return { score: t * 2 + yearScore + langScore + kindScore, exact };
}

/* جست‌وجوی فیلم + سریال با هم؛ query باید نرمال‌شده باشد یا خودش نرمال می‌کند */
export async function searchTmdb(
  rawQuery: string,
  opts: { year?: number | null; lang?: string; want?: "movie" | "tv" } = {}
): Promise<TmdbHit[]> {
  const q = normalizeQuery(rawQuery);
  if (!q || !tmdbConfigured()) return [];
  const year = opts.year ?? null;
  const common = { language: "fa-IR", include_adult: "false" };
  const attempts: Record<string, string>[] = [{}];
  if (year) attempts.push({ year: String(year) }, { first_air_date_year: String(year) });

  const hits = new Map<string, TmdbHit>();
  // دو نوبت: با سال و بدون سال — سال گاهی نتیجهٔ درست را از فهرست خارج می‌کند
  for (const extra of attempts) {
    const tasks: Promise<RawSearchItem[]>[] = [];
    for (const kind of ["movie", "tv"] as const) {
      if (opts.want && opts.want !== kind && extra.year) continue; // نوبتِ سال فقط برای نوعِ خواسته‌شده
      tasks.push(
        (async () => {
          try {
            const j = await tmdbGet<{ results?: RawSearchItem[] }>(`/search/${kind}`, {
              ...common,
              ...extra,
              query: q,
            });
            return j.results ?? [];
          } catch (e) {
            if ((e as Error).message === "tmdb-rate") throw e;
            return []; // یک سرچ شکست، بقیه را نمی‌شکند
          }
        })()
      );
    }
    const all = await Promise.all(tasks);
    for (const list of all) {
      for (const r of list) {
        const key = `${r.title != null ? "movie" : "tv"}-${r.id}`;
        if (!hits.has(key)) {
          const { score, exact } = matchScore(r, q, year, opts.lang, opts.want);
          hits.set(key, {
            kind: r.title != null ? "movie" : "tv",
            id: r.id,
            title: titleOf(r) || origTitleOf(r),
            originalTitle: origTitleOf(r),
            year: yearOf(r),
            lang: r.original_language ?? "",
            overview: (r.overview ?? "").trim(),
            posterPath: r.poster_path ?? null,
            popularity: r.popularity ?? 0,
            score,
            exact,
          });
        }
      }
    }
    // اگر تطبیق قطعی پیدا شد، نوبت‌های بعدی لازم نیست
    if ([...hits.values()].some((h) => h.exact && h.score >= 3.4)) break;
  }

  const list = [...hits.values()].filter((h) => h.score >= 1.5 || h.exact);
  list.sort((a, b) => b.score - a.score || b.popularity - a.popularity);
  return list.slice(0, 12);
}

/* ---------- جزئیات با شناسهٔ یکتا — همهٔ فیلدها به همان فیلم تعلق دارند ---------- */
export type TmdbDetails = {
  kind: "movie" | "tv";
  id: number;
  title: string;
  originalTitle: string;
  year: number | null;
  lang: string;
  /* خلاصهٔ فارسی؛ نبود → متن زبان اصلی با isFa=false؛ هر دو نبود → متن خالی و نیاز به دست‌ورود */
  overview: string;
  isFa: boolean;
  posterPath: string | null; // مسیر خام — نمایش با tmdbPosterUrl
  posterLang: string; // زبان پوستر انتخابی (fa/en/null)
  /* v6.21 — گزینه‌های پوستر «همان رکورد» برای انتخاب ادمین؛ همه از images.posters خودِ همین
     movie/tv id می‌آیند — هیچ تصویری از منبع دیگر (سرچ عمومی، بازیگر و…) این‌جا نیست */
  posterOptions: { path: string; lang: string }[];
  genresFa: string[]; // نام ژانرها به فارسی (از TMDB)
  rating: number | null; // امتیاز ۰..۱۰
  trailerUrl: string | null; // یوتیوب رسمی «Trailer» — بهترین طبق قواعد سخت‌گیرانه
  trailerLabel: string;
  /* v6.24 — همهٔ Trailer/Teaserهای خودِ همین رکورد (مرتب‌شده) — ادمین می‌بیند و انتخاب می‌کند */
  trailerOptions: TmdbVideoOption[];
};

type RawDetails = RawSearchItem & {
  genres?: { id: number; name: string }[];
  vote_average?: number;
  images?: {
    posters?: { file_path: string; iso_639_1: string | null; vote_average?: number; vote_count?: number }[];
  };
  videos?: { results?: { key: string; name: string; site: string; type: string; official: boolean; iso_639_1: string | null; published_at?: string }[] };
  external_ids?: { imdb_id?: string | null };
};

export const tmdbPosterUrl = (path: string | null): string | null =>
  path ? `https://image.tmdb.org/t/p/original${path}` : null;

/* v6.24 — خلاصهٔ فقط از «همین رکورد»: فارسی همان شناسه > انگلیسی همان شناسه > خالی.
   هیچ جایگزینی از ویکی‌پدیا یا جست‌وجوی عمومی این‌جا نیست — خالی بهتر از خلاصهٔ فیلمِ دیگر است. */
export function pickSummary(
  faOverview?: string | null,
  enOverview?: string | null
): { text: string; isFa: boolean } {
  const fa = (faOverview ?? "").trim();
  const en = (enOverview ?? "").trim();
  if (fa) return { text: fa, isFa: true };
  if (en) return { text: en, isFa: false };
  return { text: "", isFa: false }; // فیلد خالی می‌ماند
}

/* انتخاب بهترین پوستر از لیست تصاویر: فارسی > انگلیسی > بدون متن، با وزن رأی‌ها */
function pickPoster(fa: RawDetails | null, en: RawDetails | null): { path: string | null; lang: string } {
  const seen = new Set<string>();
  const all: { path: string; lang: string; votes: number; score: number }[] = [];
  for (const [src, base] of [
    [fa, 1.2], // پوستر بومی‌شدهٔ فارسی کمی جلوتر
    [en, 1],
  ] as [RawDetails | null, number][]) {
    for (const p of src?.images?.posters ?? []) {
      if (!p.file_path || seen.has(p.file_path)) continue;
      seen.add(p.file_path);
      const langBonus = p.iso_639_1 === "fa" ? 3 : p.iso_639_1 === "en" ? 2 : p.iso_639_1 == null ? 1.5 : 0;
      all.push({ path: p.file_path, lang: p.iso_639_1 ?? "", votes: p.vote_count ?? 0, score: (p.vote_average ?? 0) * Math.sqrt(p.vote_count ?? 0) + langBonus * base });
    }
  }
  if (!all.length) {
    const fb = fa?.poster_path ?? en?.poster_path ?? null;
    return { path: fb, lang: "" };
  }
  all.sort((a, b) => b.score - a.score);
  return { path: all[0].path, lang: all[0].lang };
}

/* v6.21 — تا ۱۰ پوسترِ برتر از تصاویرِ خودِ همین رکورد (fa/en/بدون متن) برای انتخاب ادمین */
export function posterOptionsOf(fa: RawDetails | null, en: RawDetails | null, fallback: string | null): { path: string; lang: string }[] {
  const seen = new Set<string>();
  const all: { path: string; lang: string; score: number }[] = [];
  for (const src of [fa, en]) {
    for (const p of src?.images?.posters ?? []) {
      if (!p.file_path || seen.has(p.file_path)) continue;
      seen.add(p.file_path);
      const langBonus = p.iso_639_1 === "fa" ? 3 : p.iso_639_1 === "en" ? 2 : p.iso_639_1 == null ? 1.5 : 0;
      all.push({ path: p.file_path, lang: p.iso_639_1 ?? "", score: (p.vote_average ?? 0) * Math.sqrt(p.vote_count ?? 0) + langBonus });
    }
  }
  all.sort((a, b) => b.score - a.score);
  const out = all.slice(0, 10).map(({ path, lang }) => ({ path, lang }));
  if (fallback && !seen.has(fallback)) out.push({ path: fallback, lang: "" });
  return out;
}

/* ---------- v6.24 — ویدئوهای همان رکورد: فیلتر، ترتیب و گزینه‌ها ----------
   قواعد:
   · فقط ویدئوهای endpoint خودِ همین شناسه — هیچ جست‌وجوی عمومی/عنوانی این‌جا نیست.
   · فقط YouTube Trailer و Teaser؛ Clip / Featurette / Interview / Behind the
     Scenes / Review و ویدئوهای طرفداران از اساس بیرون‌اند.
   · Teaser فقط وقتی پذیرفته می‌شود که هیچ Trailer نباشد — اولویت نوع «سخت» است:
     حتی Teaserِ رسمی هم جلوتر از Trailer غیررسمی نمی‌آید (اشکال نسخهٔ قبلی همین بود).
   · بعدِ نوع: رسمی > زبان (fa > en > بقیه) > جدیدتر.
   · ویدئوها از دو واکشی fa/en می‌آیند — کلید تکراری دپلیکیت می‌شود. */
export type TmdbVideoOption = {
  key: string;
  name: string;
  type: "Trailer" | "Teaser";
  official: boolean;
  lang: string;
  publishedAt: string;
};

export function collectVideos(fa: RawDetails | null, en: RawDetails | null): TmdbVideoOption[] {
  const seen = new Set<string>();
  const out: TmdbVideoOption[] = [];
  for (const src of [fa, en]) {
    for (const v of src?.videos?.results ?? []) {
      if (v.site !== "YouTube" || !v.key) continue;
      if (v.type !== "Trailer" && v.type !== "Teaser") continue;
      if (seen.has(v.key)) continue; // همان ویدئو در هر دو واکشی زبانی — یک‌بار
      seen.add(v.key);
      out.push({
        key: v.key,
        name: v.name ?? "",
        type: v.type,
        official: !!v.official,
        lang: v.iso_639_1 ?? "",
        publishedAt: v.published_at ?? "",
      });
    }
  }
  return out;
}

const videoLangW = (l: string): number => (l === "fa" ? 3 : l === "en" ? 2 : 0);

export function rankVideos(vs: TmdbVideoOption[]): TmdbVideoOption[] {
  return [...vs].sort((a, b) => {
    const ta = a.type === "Trailer" ? 1 : 0;
    const tb = b.type === "Trailer" ? 1 : 0;
    if (ta !== tb) return tb - ta; // Trailer همیشه جلوتر از Teaser — بدون استثنا
    if (a.official !== b.official) return Number(b.official) - Number(a.official);
    if (videoLangW(a.lang) !== videoLangW(b.lang)) return videoLangW(b.lang) - videoLangW(a.lang);
    return b.publishedAt.localeCompare(a.publishedAt); // جدیدتر اول
  });
}

function pickTrailer(fa: RawDetails | null, en: RawDetails | null): { url: string | null; label: string } {
  const v = rankVideos(collectVideos(fa, en))[0];
  return v ? { url: `https://www.youtube.com/watch?v=${v.key}`, label: v.name } : { url: null, label: "" };
}

/* جزئیات کامل با یک ID — دو نوبت موازی fa/en برای خلاصهٔ بومی و پوسترهای زبانی.
   v6.24 — کش همین‌جا به‌صورت طبیعی بر اساس kind+id+language است (کلید = مسیر+پارامترها)،
   پس خلاصه/تریلر یک فیلم هرگز در واکشی فیلم دیگر دوباره استفاده نمی‌شود.
   include_video_language — ویدئوها به‌صورت پیش‌فرض فقط به زبان درخواست+انگلیسی می‌آیند؛
   برای تریلرهای رسمی کره‌ای/ژاپنی/چینیِ اپ صریحاً زبان‌های اصلی هم خواسته می‌شود
   (همان رکورد، همان شناسه — فقط پوشش زبانی کامل‌تر). */
export async function fetchTmdbDetails(kind: "movie" | "tv", id: number): Promise<TmdbDetails> {
  const q = (lang: string) => ({
    language: lang,
    append_to_response: "videos,images,external_ids",
    include_image_language: "fa,en,null",
    include_video_language: "fa,en,null,ko,ja,zh",
  });
  const [fa, en] = await Promise.all([
    tmdbGet<RawDetails>(`/${kind}/${id}`, q("fa-IR")).catch(() => null),
    tmdbGet<RawDetails>(`/${kind}/${id}`, q("en-US")),
  ]);
  const src = fa ?? en;
  const poster = pickPoster(fa, en);
  const trailer = pickTrailer(fa, en);
  const sum = pickSummary(fa?.overview, en?.overview); // فارسی همان رکورد > انگلیسی همان رکورد > خالی
  return {
    kind,
    id,
    title: titleOf(src ?? {}) || origTitleOf(src ?? {}),
    originalTitle: origTitleOf(src ?? {}),
    year: yearOf(src ?? {}),
    lang: src?.original_language ?? "",
    overview: sum.text,
    isFa: sum.isFa,
    posterPath: poster.path,
    posterLang: poster.lang,
    posterOptions: posterOptionsOf(fa, en, poster.path),
    genresFa: (src?.genres ?? []).map((g) => g.name).filter(Boolean),
    rating: src?.vote_average != null && src.vote_average > 0 ? Math.round(src.vote_average * 10) / 10 : null,
    trailerUrl: trailer.url,
    trailerLabel: trailer.label,
    trailerOptions: rankVideos(collectVideos(fa, en)),
  };
}

/* یافتن با شناسهٔ IMDb موجود (اگر رکورد قبلاً imdb_id دارد) — دقیق‌ترین مسیر */
export async function findTmdbByImdbId(imdbId: string): Promise<TmdbHit | null> {
  if (!tmdbConfigured() || !/^tt\d+$/.test(imdbId)) return null;
  const j = await tmdbGet<{ movie_results?: RawSearchItem[]; tv_results?: RawSearchItem[] }>(`/find/${imdbId}`, {
    external_source: "imdb_id",
  });
  const r = j.movie_results?.[0] ?? j.tv_results?.[0];
  if (!r) return null;
  const { score, exact } = matchScore(r, normalizeQuery(origTitleOf(r)), yearOf(r), r.original_language, undefined);
  return {
    kind: r.title != null ? "movie" : "tv",
    id: r.id,
    title: titleOf(r) || origTitleOf(r),
    originalTitle: origTitleOf(r),
    year: yearOf(r),
    lang: r.original_language ?? "",
    overview: (r.overview ?? "").trim(),
    posterPath: r.poster_path ?? null,
    popularity: r.popularity ?? 0,
    score,
    exact,
  };
}
