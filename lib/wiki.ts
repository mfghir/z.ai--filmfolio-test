/* خلاصهٔ خودکار فیلم از ویکی‌پدیا (v5.1) — برای عنوان‌هایی که خلاصهٔ دستی ندارند.
   مسیر: جستجو در ویکی انگلیسی → پیوند بین‌زبانی فارسی → خلاصهٔ REST ویکی فارسی؛
   اگر مقالهٔ فارسی نداشت، خلاصهٔ انگلیسی با برچسب نشان داده می‌شود.
   نتیجه در localStorage کش می‌شود تا مودال‌های بعدی آنی باز شوند.
   v6.16.5 — فیکس «خلاصهٔ فیلمِ اشتباه»: قبلاً اولین نتیجهٔ جست‌وجو بدون هیچ
   تأییدی پذیرفته می‌شد و برای عنوان‌های مبهم خلاصهٔ فیلمِ دیگری می‌آمد. حالا
   عنوان مقاله باید با عنوان فیلم شباهت بالای داشته باشد؛ وگرنه هیچ خلاصه‌ای
   نشان داده نمی‌شود (خلاصهٔ غلط بهتر از بی‌خلاصه نیست، ولی اعتماد را می‌کُشد).
   کش هم به نسخهٔ ۲ رفت تا خلاصه‌های اشتباهِ کش‌شدهٔ قدیمی دور ریخته شوند. */

export type WikiSummary = { text: string; fa: boolean } | null;

const CACHE_KEY = "filmfolio-wiki-v2";
type Cache = Record<string, { text: string; fa: boolean }>;

const cacheRead = (key: string): { text: string; fa: boolean } | undefined => {
  try {
    return (JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Cache)[key];
  } catch {
    return undefined;
  }
};

const cacheWrite = (key: string, v: { text: string; fa: boolean } | null) => {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Cache;
    /* null = «گشتیم و جواب مطمئن نبود» — کشِ منفی تا هر بار درخواست نزنیم */
    if (v) c[key] = v;
    else c[key] = { text: "", fa: false };
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* پر شده باشد اهمیتی ندارد */
  }
};

const AC = AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal };

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AC.timeout ? AC.timeout(8000) : undefined });
  if (!res.ok) throw new Error("http " + res.status);
  return res.json();
}

type SearchResp = { query?: { search?: { title?: string }[] } };
type LangLinksResp = { query?: { pages?: Record<string, { langlinks?: { lang: string; "*": string }[] }> } };
type RestSummary = { extract?: string };

/* شباهت عنوان: سهم واژه‌های عنوانِ فیلم که در عنوانِ مقاله هم هست */
const STOP = new Set(["the", "a", "an", "of", "and", "part", "film", "movie"]);
const toks = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));

export function titleSim(a: string, b: string): number {
  const at = toks(a);
  const bt = toks(b);
  if (!at.length || !bt.length) return 0;
  const hit = at.filter((w) => bt.some((x) => x.startsWith(w) || w.startsWith(x))).length;
  return hit / at.length;
}

/* خلاصهٔ مقدمهٔ مقاله از REST API ویکی — کوتاه‌تر از حد بی‌مصداقیت دور ریخته می‌شود */
async function restSummary(lang: string, title: string): Promise<string | null> {
  try {
    const j = (await getJson(
      `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
    )) as RestSummary;
    const t = (j.extract ?? "").trim();
    return t.length > 60 ? t : null;
  } catch {
    return null;
  }
}

export async function wikiSummary(title: string, year: number | null): Promise<WikiSummary> {
  const key = title.trim().toLowerCase() + "|" + (year ?? "");
  const hit = cacheRead(key);
  if (hit) return hit.text ? { text: hit.text, fa: hit.fa } : null; // کش منفی → null
  try {
    const q = year ? `${title} ${year} film` : `${title} film`;
    const s = (await getJson(
      `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3`
    )) as SearchResp;
    const titles = (s.query?.search ?? []).map((x) => x.title ?? "").filter(Boolean);
    if (!titles.length) {
      cacheWrite(key, null);
      return null;
    }
    /* v6.16.5 — فقط مقاله‌ای که عنوانش واقعاً هم‌خوان است؛ وگرنه هیچ */
    let best = titles[0];
    let bestSim = titleSim(title, best);
    for (const t of titles.slice(1)) {
      const s2 = titleSim(title, t);
      if (s2 > bestSim) {
        bestSim = s2;
        best = t;
      }
    }
    if (bestSim < 0.6) {
      cacheWrite(key, null);
      return null;
    }
    /* ترتیب مقالهٔ فارسی همان مقالهٔ تأییدشده */
    const ll = (await getJson(
      `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=langlinks&titles=${encodeURIComponent(best)}&lllang=fa&redirects=1`
    )) as LangLinksResp;
    const page = Object.values(ll.query?.pages ?? {})[0];
    const faTitle = page?.langlinks?.[0]?.["*"];
    if (faTitle) {
      const text = await restSummary("fa", faTitle);
      if (text) {
        const v = { text, fa: true };
        cacheWrite(key, v);
        return v;
      }
    }
    /* مقالهٔ فارسی نداشت — خلاصهٔ انگلیسی همان مقالهٔ تأییدشده */
    const text = await restSummary("en", best);
    if (text) {
      const v = { text, fa: false };
      cacheWrite(key, v);
      return v;
    }
    cacheWrite(key, null);
    return null;
  } catch {
    return null; // خطای شبکه — کش نمی‌کنیم تا دفعهٔ بعد تلاش شود
  }
}
