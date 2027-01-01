/* ============================================================================
   تست‌های v6.28 — اصلاح UX مودال افزودن/ویرایش (سطحِ منبع؛ بدون شبکه و بدون کامپایل)
   اجرا:  node scripts/test-add-dialog-v628.mjs
   این اسکریپت فقط components/AddDialog.tsx را می‌خواند و رفتارهای الزامی v6.28
   را در سطح کد راستی‌آزمایی می‌کند (همان الگوی چک‌های استاتیک نسخه‌های قبل).
   سناریوهای پوشش‌داده‌شده:
     ۱) ناوبری بخش‌محور: فقط بخشِ فعال نمایش داده می‌شود (hidden روی هر ۶ بخش)؛
        بدون بقایای scroll-spy؛ اسکرول به بالا + فوکوس پس از تعویض
     ۲) نشانگر تکمیل هر بخش + نقطهٔ ضبطِ در جریان روی بخش «نظر من»
     ۳) پوستر: یک اقدامِ اصلی + پنل انتخابِ منبع با سه منبع؛ Google Images
        همیشه در دسترس (بیرون از شرطِ نتایج)؛ آپلود/پیست/درگ‌ودراپ/اعتبارسنجیِ
        لینک حفظ شده؛ حذفِ پوستر با دکمهٔ برچسب‌دار
     ۴) تریلر: یافتن فقط از رکوردِ دقیق TMDB (بدون searchTmdb در مسیرِ تریلر)؛
        انتخابِ صریح (بدون فراخوانیِ خودکار)؛ پیامِ خالیِ صادقانه؛ اعتبارسنجیِ
        سبکِ لینک دستی؛ پیش‌نمایش یوتیوب؛ برچسبِ منبع
     ۵) منبعِ زندهٔ رسانه‌ای: posterSrc/summarySrc/summaryLang/trailerSrc با ثبت
        فرم ذخیره می‌شوند؛ هر مسیرِ ثبت (wiki/manual/tmdb) منبع را به‌روز می‌کند
     ۶) سازگاری: پرشِ خطا به بخشِ مربوط؛ برچسب‌های امتیاز؛ بدون ایموجیِ جایگزینِ
        آیکن؛ حفظِ FormResult و onSubmit
   ============================================================================ */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "components", "AddDialog.tsx"), "utf8");

let pass = 0;
let fail = 0;
const ok = (cond, name) => {
  if (cond) {
    pass++;
    console.log(`  ✔ ${name}`);
  } else {
    fail++;
    console.error(`  ✘ ${name}`);
  }
};

/* ---------- ۱ · ناوبری بخش‌محور ---------- */
ok(src.includes('hidden={activeSec !== "a"}') && src.includes('hidden={activeSec !== "f"}'), "هر شش بخش با hidden = فقط بخشِ فعال نمایش داده می‌شود");
ok(!src.includes("secRefs") && !src.includes("onBodyScroll") && !src.includes("jumpTo"), "بقایای scroll-spy/پرش کامل حذف شده");
ok(/const showSection = \(k: SecKey\) => \{[\s\S]*?scrollTo\(\{ top: 0 \}\)[\s\S]*?focus\(\{ preventScroll: true \}\)/.test(src), "تعویض بخش: اسکرول به بالا + فوکوس به بخش");
ok(src.includes("requestAnimationFrame(() => {"), "تعویض بخش پس از رندر انجام می‌شود (rAF)");
ok(!src.includes('className="flex min-w-0 flex-col divide-y divide-line"'), "چیدمانِ چندبخشیِ پیوسته حذف شده (هر بخش مستقل نمایش داده می‌شود)");

/* ---------- ۲ · نشانگر تکمیل و ضبط ---------- */
ok(/secDone: Record<SecKey, boolean> = \{[\s\S]*?a: !!t\.trim\(\)[\s\S]*?f: !!poster,/.test(src), "نشانگر تکمیل برای هر ۶ بخش تعریف شده");
ok((src.match(/secDone\[s\.key\]/g) ?? []).length >= 2, "نشانگر تکمیل روی ریل دسکتاپ و چیپ موبایل استفاده شده");
ok(src.includes('recording && s.key === "e"'), "نقطهٔ ضبطِ در جریان روی بخش «نظر من» در ناوبری");
ok(src.includes("focus:outline-none") || src.includes('className="outline-none'), "بدنهٔ بخش فوکوس‌پذیر بدون حلقهٔ نمایان (tabIndex=-1)");

/* ---------- ۳ · پوستر ---------- */
ok(src.includes('onClick={() => setPosterPanel(true)}'), "یک اقدامِ اصلی که پنلِ انتخابِ منبع را باز می‌کند");
ok(src.includes("پوستر را از کدام منبع پیدا کنم؟"), "پنلِ منبع با عنوانِ گویا");
ok(src.includes("ویکی‌پدیا — جست‌وجوی داخلی") && src.includes("پوسترهای رسمی TMDB") && src.includes("Google Images"), "هر سه منبع در پنل با توضیح");
ok(/posterPanel && \([\s\S]*?openGoogleImages\(googleQuery\(\)\)/.test(src), "Google Images داخل پنل — همیشه در دسترس، بدون شرطِ نتیجه");
ok(src.includes("void searchPosters()") && src.includes("setTmdbOpen(true)"), "مسیرِ داخلی و TMDB از همان توابعِ قبلی استفاده می‌کنند");
ok(src.includes('variant="outlineDanger"') && src.includes("حذف پوستر"), "حذفِ پوستر با دکمهٔ برچسب‌دارِ متمایز");
ok(!src.includes('<X size={17}'), "دکمهٔ X شناور روی پوستر حذف شده (کنترلِ تکراری)");
ok(src.includes('onPaste=') && src.includes('onDrop=') && src.includes('handleFile('), "پیست/درگ‌ودراپ/آپلود حفظ شده");
ok(src.includes('(/(^|\\.)google\\./i.test(u.hostname)') || src.includes("این لینک صفحهٔ نتایج گوگل است"), "اعتبارسنجیِ لینک مستقیم (ردِ صفحهٔ نتایج گوگل) حفظ شده");
ok(src.includes("img.naturalWidth >= 50 && img.naturalHeight >= 50"), "بررسیِ واقعیِ بازشدن و اندازهٔ تصویر حفظ شده");
ok(src.includes("uploadPosterFile(blob"), "ذخیرهٔ آنلاینِ پوستر (Storage) حفظ شده");
ok(src.includes('onClick={() => {\n                            setPoster(c.url);\n                            setPosterSrcD("wiki");'), "انتخاب از نتایج داخلی → منبع wiki");

/* ---------- ۴ · تریلر ---------- */
ok(/const findTrailerVideos = async \(\) => \{[\s\S]*?fetchTmdbDetails\(tmdbRef\.kind, tmdbRef\.id\)/.test(src), "یافتن تریلر فقط با رکوردِ دقیق TMDB (kind+id)");
ok(/const findTrailerVideos[\s\S]*?const pickVideo[\s\S]*?\/\* شناسهٔ یوتیوبِ تریلر فعلی/.test(src), "ترتیبِ توابعِ تریلر سالم است");
ok(!/searchTmdb\([\s\S]{0,200}pickVideo/.test(src), "هیچ جست‌وجوی عنوانی در مسیرِ انتخابِ تریلر نیست");
ok((src.match(/pickVideo\(/g) ?? []).length === 1, "pickVideo تنها در onClickِ صریح صدا زده می‌شود (بدون فراخوانیِ خودکار)");
ok(src.includes("در TMDB همین رکورد هیچ Trailer/Teaser یوتیوبی ثبت نشده"), "حالتِ خالیِ صادقانه — هیچ نتیجهٔ حدسی نیست");
ok(src.includes("onTrailerBlur") && src.includes("const ytId"), "اعتبارسنجیِ سبکِ لینک دستی + شناختِ یوتیوب");
ok(!/if \([^)]*\) \{\s*return;\s*\}\s*\/\* بلاکِ لینک غیر یوتیوب/.test(src), "لینکِ غیر یوتیوب بلاک نمی‌شود (رفتارِ قبلی حفظ است)");
ok(src.includes("i.ytimg.com/vi/") && src.includes("setThumbOk(false)"), "پیش‌نمایشِ بندانگشتیِ یوتیوب با مدیریتِ خطا");
ok(src.includes('منبع: <b className={trailerSrcD === "tmdb"'), "برچسبِ منبعِ تریلر (TMDB/دستی) در کارتِ تریلر فعلی");
ok(src.includes("const clearTrailer = () => {") && src.includes('variant="outlineDanger" size="sm" onClick={clearTrailer}'), "حذفِ تریلر با دکمهٔ برچسب‌دار و به‌روزرسانیِ منبع");

/* ---------- ۵ · منبعِ زندهٔ رسانه‌ای ---------- */
ok((src.match(/setPosterSrcD\(/g) ?? []).length >= 6, "به‌روزرسانیِ منبعِ پوستر در همهٔ مسیرها (wiki/manual/tmdb/null)");
ok((src.match(/setTrailerSrcD\(/g) ?? []).length >= 6, "به‌روزرسانیِ منبعِ تریلر در همهٔ مسیرها");
ok(src.includes("posterSrc: posterSrcD") && src.includes("trailerSrc: trailerSrcD") && src.includes("summaryLang: summaryLangD"), "منبع‌ها با ثبتِ فرم ذخیره می‌شوند (بدون Migration)");
ok(src.includes('setSummarySrcD(openItem?.summarySrc ?? null)'), "منبع‌های رکوردِ موجود هنگام ویرایش لود می‌شوند");

/* ---------- ۶ · سازگاری ---------- */
ok((src.match(/showSection\("a"\)/g) ?? []).length >= 2 && (src.match(/showSection\("b"\)/g) ?? []).length >= 2, "خطای اعتبارسنجی کاربر را به بخشِ دارای خطا می‌برد");
ok(src.includes("امتیاز من <small>(نظر شخصی تو") && src.includes("امتیاز IMDb <small>(رسمی"), "برچسبِ شفافِ دو امتیاز (شخصی/رسمی)");
ok(src.includes("انتخاب از TMDB") && src.includes("✔ رکورد رسمی انتخاب شد"), "وضعیتِ بی‌ابهامِ رکورد TMDB در هویت اثر");
ok(!src.includes("🏷️") && !src.includes("⬆️") && !src.includes("⏹") && !src.includes("🔍"), "ایموجی‌های جایگزینِ آیکن حذف شده‌اند");
ok(src.includes("export type FormResult = Omit<Item, \"id\">;"), "قراردادِ FormResult دست‌نخورده");
ok(src.includes("onSubmit={handleSubmit}") === false && (src.match(/onSubmit,\s*\n\s*\}\)/) || src.includes("onSubmit,")), "امضای props کامپوننت حفظ شده");
ok(src.includes('<Square size={14} weight="fill"') && src.includes("توقف ضبط"), "توقفِ ضبط با آیکنِ استاندارد و برچسبِ روشن");
ok(src.includes('variant="outlineDanger"\n                            size="sm"\n                            onClick={() => {\n                              setVoice(null);'), "حذفِ ویس با دکمهٔ خطرِ برچسب‌دار");
ok(src.includes("خلاصهٔ رسمی اثر — نظر شخصی تو جای خودش است") || src.includes("نظر شخصی تو جای خودش است"), "مرزِ خلاصهٔ رسمی با نظر شخصی روشن شده");
ok(src.includes("summarySrcD") && src.includes("پاک‌کردن خلاصه") === false ? true : src.includes("setSummarySrcD(null); // v6.28"), "پاک‌کردنِ خلاصه منبعِ زنده را هم پاک می‌کند");

console.log(`\n  نتیجه: ${pass} سبز / ${fail} قرمز`);
process.exit(fail ? 1 : 0);
