# تغییرات v6.22 — مدیریت پوسترها (Poster Manager)

این بسته فقط فایل‌های تغییر‌کرده/جدید را شامل می‌شود. ساختار پوشه‌ها عیناً مثل ریشهٔ پروژهٔ filmfolio است.

## محتوا

### فایل‌های جدید (۳ فایل)
| مسیر | توضیح |
|---|---|
| `components/AdminPosters.tsx` | صفحهٔ «مدیریت پوسترها» — فیلتر وضعیت، جست‌وجو، نوار پیشرفت، مودال گردش‌کار، آپلود با پیش‌نمایش و اعتبارسنجی |
| `lib/posterAdmin.ts` | منطق اصلی: ساخت پرس‌وجوی Google Images، تشخیص وضعیت پوستر، اعتبارسنجی فایل |
| `scripts/test-poster-admin.mjs` | ۳۳ تست منطقی (اجرا: `node scripts/test-poster-admin.mjs`) |

### فایل‌های جایگزین‌شونده (۶ فایل — نسخهٔ کامل، جای فایل قبلی بگذارید)
| مسیر | تغییر |
|---|---|
| `app/page.tsx` | اتصال روت `#/site-posters` به AdminPosters |
| `components/AppLayout.tsx` | افزودن آیتم منوی «مدیریت پوسترها» در سایدبار ادمین |
| `components/Landing.tsx` | گالری‌های صفحهٔ اصلی، پوسترهای با URL مطلق (آپلودی) را هم نشان می‌دهند |
| `lib/admin.ts` | ثبت برچسب ممیزی برای عملیات پوستر |
| `lib/types.ts` | فیلدهای اختیاری `posterSource` / `posterStatus` / `posterUpdatedAt` |
| `README.md` | یک خط مستندات |

## روش جایگزاری

۱. محتویات این پوشه را روی **ریشهٔ پروژه** کپی کنید (پوشه‌های `app/`، `components/`، `lib/`، `scripts/` هم‌نام‌اند؛ فایل‌های هم‌نام را جایگزین کنید).

۲. تست محلی (اختیاری):
```bash
node scripts/test-poster-admin.mjs   # باید 33/33 سبز شود
```

۳. کامیت و پوش:
```bash
git add -A
git commit -m "v6.22: add Poster Manager admin page (Google Images search + manual upload workflow)"
git push origin main
```

بعد از پوش، Vercel خودش بیلد می‌گیرد؛ مهاجرت دیتابیس یا تغییر متغیر محیطی لازم نیست. صفحه از پنل ادمین: `#/site-posters`

## نکتهٔ مهم
- آپلودها در مسیر `media/user-posters/<شناسه‌ادمین>/` باکت `media` ذخیره می‌شوند (تنها مسیری که RLS سمت کلاینت اجازه می‌دهد) و URL آن در overlay موجود `catalog_edits` ثبت می‌شود — بدون مهاجرت.
- مانیفست محلی `lib/posterManifest.ts` کهنه است (۵۶۰ شناسه در برابر ۱۸۴ فایل واقعی)؛ صفحه به‌جای آن **فهرست زندهٔ Storage** را می‌خواند و به مانیفست فقط به‌عنوان جایگزین تکیه می‌کند.
