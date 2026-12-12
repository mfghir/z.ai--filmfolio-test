# اتصال FilmFolio به Supabase و Vercel — راه‌اندازی نهایی (v4.2)

مهاجرت کد انجام شده: اکانت‌ها با **Supabase Auth** (ایمیل/رمز واقعی + گوگل OAuth)، داده‌ها در **Postgres** و آواتارها در جدول `avatars`. امنیت با **RLS** تضمین شده و خروجی استاتیک (`output: "export"`) دست‌نخورده مانده. کلیدهای پروژه در `.env.local` گذاشته شده‌اند (در build تزریق می‌شوند).

## کارهای باقی‌ماندهٔ خودت — فقط ۴ گام

### گام ۱ — اجرای SQL راه‌اندازی (اجباری، یک‌بار)

1. برو به `supabase.com/dashboard` → پروژه‌ات → **SQL Editor → New query**
2. محتوای فایل `supabase-setup.sql` را کامل Paste کن → **Run**
3. جداول `profiles / user_data / avatars / follows / activity` + تریگر ادمین + سیاست‌های RLS ساخته می‌شوند

تا وقتی این کار را نکنی، سایت به‌جای محتوا پیام «دیتابیس هنوز آماده نیست» با همین راهنما نشان می‌دهد.

> ⚠️ **بلافاصله بعد از اجرای SQL، خودت ثبت‌نام کن** — اولین اکانتِ ساخته‌شده خودکار ادمین سایت می‌شود (لیستش با کاتالوگ ۵۷۳تایی پر می‌شود و پنل مدیریت را می‌بیند). اگر کس دیگری اول ثبت‌نام کند ادمین خواهد شد؛ در آن صورت در SQL Editor اجرا کن:
> ```sql
> update profiles set role = 'admin' where username = 'نام‌کاربری-خودت';
> ```
> (و اگر لازم شد ادمینِ اشتباه را بگیر: `update profiles set role = 'user' where username = '...';`)

### گام ۲ — تأیید ایمیل (توصیه‌شده برای دمو)

در پنل: **Authentication → Sign In / Providers → Email** → گزینهٔ **Confirm email** را خاموش کن تا ثبت‌نام بدون رفت‌وآمد به ایمیل فوری وارد شود. (اگر روشن بماند هم چیز خراب نمی‌شود — بعد از ثبت‌نام پیام «ایمیل تأیید را چک کن» می‌بینی و بعد از تأیید وارد می‌شوی.)

همچنین در **Authentication → URL Configuration** مقدار **Site URL** را روی آدرس سایتت بگذار (اول `http://localhost:3000`، بعد از دیپلوی آدرس ورسل) — برای لینک بازیابی رمز لازم است.

### گام ۳ — ورود با گوگل (اختیاری)

دکمهٔ گوگل تا وقتی پروایدر فعال نشود پیام راهنما می‌دهد. برای فعال‌سازی:

1. در [console.cloud.google.com](https://console.cloud.google.com) → **APIs & Services → Credentials → Create OAuth client ID** (نوع Web)
2. **Authorized redirect URI:** مقداری که پنل Supabase می‌گوید — یعنی `https://orvqyphborkgvwjsjtfx.supabase.co/auth/v1/callback`
3. در پنل Supabase: **Authentication → Providers → Google → Enable** و چسباندن Client ID و Client Secret
4. همان آدرس سایت را در **Authorized JavaScript origins** هم اضافه کن

### گام ۴ — دیپلوی روی Vercel

1. پروژه را در GitHub بگذار (`git init` → push) — `.env.local` را کامیت **نکن** (در `.gitignore` است؛ کلیدها در ورسل جدا تعریف می‌شوند)
2. [vercel.com/new](https://vercel.com/new) → **Import** ریپو — Next.js خودکار تشخیص داده می‌شود
3. **Environment Variables** → دو متغیر (مقادیر در `.env.local` موجود است):
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://orvqyphborkgvwjsjtfx.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_...`
4. **Deploy** — دامنهٔ `*.vercel.app` می‌گیری. آدرس جدید را در Site URL پنل Supabase هم اضافه کن.

> چون کلید anon/publishable «عمومی» است و امنیت را RLS دیتابیس تضمین می‌کند، قرار گرفتنش در کد فرانت‌اندد طبیعی و امن است — فقط هرگز از **service_role key** در فرانت استفاده نکن.

## عیب‌یابی دیپلوی

**خطای TypeScript هنگام build در ورسل (مثل TS2724 / TS2339 روی LabelsManager.tsx):**
آپلود با «Add files → Upload files» در وب گیت‌هاب فایل‌های **حذف‌شده از نسخهٔ جدید** را از ریپو پاک نمی‌کند — فقط اضافه یا جایگزین می‌کند. مثلاً `components/LabelsManager.tsx` در v5.1 از پروژه حذف شد ولی در ریپو مانده و به ردهٔ سنی (حذف‌شده) ارجاع می‌دهد.

دو راه‌حل:

1. **حذف دستی (یک‌بار، تمیز):** در گیت‌هاب برو به `components/LabelsManager.tsx` → آیکون «…» بالای سمت راست فایل → **Delete file** → Commit changes → در ورسل **Redeploy** کن.
2. **خودکار (پیش‌فرض v5.1):** اسکریپت `scripts/prebuild-clean.js` (هوک `prebuild` در package.json) این فایل‌های جاافتاده را قبل از هر build خودش حذف می‌کند — اگر فقط `package.json` و پوشهٔ `scripts/` را آپلود کنی، دیپلوی بدون هیچ کاری سبز می‌شود.

قاعدهٔ کلی برای نسخه‌های بعدی: هر فایلی که در فهرست پروژهٔ جدید نیست ولی در ریپو هست، همان روش گزینهٔ ۱ پاکش کن؛ بقیهٔ فایل‌ها را فقط آپلود کن.

## معماری لایهٔ داده (پیاده‌سازی‌شده)

```
lib/db.ts        ← کلاینت Supabase + جداول + احراز هویت (ثبت‌نام/ورود/بازیابی رمز/گوگل/تغییر رمز)
lib/storage.ts   ← کِش همگام با همان امضاهای قبلی — کامپوننت‌ها دست‌نخورده مانده‌اند
                   bootApp() در شروع همه‌چیز را از دیتابیس می‌خواند؛ هر نوشتن بلافاصله در کِش
                   اعمال و به‌صورت async در دیتابیس ذخیره می‌شود (fire-and-forget)
```

نگاشت داده‌ها:

| جدول Supabase | جایگزینِ قبلی (localStorage) |
| --- | --- |
| `profiles` | `filmfolio-users` — id از Auth، نقش ادمین، نام نمایشی |
| `user_data` (store JSONB) | `filmfolio-data-<uid>` — همان ساختار Store |
| `avatars` (data URL ۲۵۶px) | `filmfolio-avatars` |
| `follows` | `filmfolio-follows` |
| `activity` | `filmfolio-activity` |
| auth.users (رمز هش‌شده روی سرور) | رمز خام در localStorage |
| نشست (localStorage) | نشست Supabase (refresh token خودکار) |

امنیت (RLS): همهٔ جدول‌ها عمومی‌خواندن (پروفایل‌ها/لیست‌ها عمومی هستند)، ولی نوشتن فقط با اکانتِ مالک؛ حذف پروفایل: خود کاربر یا ادمین؛ کاتالوگ ۵۷۳تایی فقط به لیستِ کاربرِ `role='admin'` داده می‌شود.

## نکات و محدودیت‌ها

- **حذف کامل اکانت از Auth:** حذفِ «مدیریت کاربران» یا «حذف اکانت» پروفایل و همهٔ داده‌ها را پاک می‌کند، ولی رکورد کاربر در `auth.users` می‌ماند (پاک‌کردنش نیاز به کلید service role/سرور دارد). اگر فرد دوباره وارد شود، پروفایلش از نو ساخته می‌شود. برای حذف قطعی: پنل Supabase → **Authentication → Users** → Delete.
- **ویس‌ها** به‌صورت data URL داخل JSONB ذخیره می‌شوند — برای دمو مناسب است؛ اگر روزی حجم بالا رفت، به Supabase Storage منتقل کن.
- **بازیابی رمز** با ایمیل واقعی ارسال می‌شود (فرستندهٔ پیش‌فرض Supabase). آدرس Site URL درست باشد تا لینک به سایت خودت برگردد.
- **چند دستگاه:** چون داده در دیتابیس است، ورود از هر دستگاه/مرورگری همان لیست را نشان می‌دهد؛ همگام‌سازیِ زنده بین تب‌های باز، با رفرش صفحه انجام می‌شود.
- **مهمان‌ها** بدون اکانت می‌توانند لندینگ، کارت کاربران و پروفایل‌ها را ببینند — همان سیاست نسخهٔ قبل.
