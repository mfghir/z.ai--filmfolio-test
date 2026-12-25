-- ============================================================================
-- qa-cleanup-v621.sql — پاک‌سازی بقایای آزمون‌های QA نسخهٔ v6.21
-- اجرا: Supabase Dashboard → SQL Editor (با دسترسی service/postgres — RLS را دور می‌زند)
--
-- زمینه: برای آزمون‌های این نسخه یک اکانت آزمایشی ساخته شد:
--   · نام نمایشی: QA621 — ایمیل: qa621-tv@filmfolio-test.com
-- ردیف «profiles» و دادهٔ لیستش از طریق خود اپ حذف شده‌اند؛ این بقایا مانده‌اند:
--   ۱) ردیف‌های لاگ فعالیت (activity) با نام QA621
--   ۲) ردیف خالی user_data با uid زیر
--   ۳) کاربر در جدول auth (با کلید anon قابل حذف نیست — از Dashboard پاک کن)
-- اگر این‌ها را می‌خواهی نگه داری (تاریخچه)، اجرا نکن — هیچ‌کدام اثری در UI
-- عمومی ندارند و تنها در پنل ادمین دیده می‌شوند.
-- ============================================================================

-- ۱) لاگ‌های آزمون QA621 (۹ ردیف: signup/add/edit/import/account-deleted)
DELETE FROM activity WHERE actor_name = 'QA621';

-- ۲) ردیف خالی user_data (استور اکانت آزمایشی — بعد از حذف پروفایل یتیم شده)
DELETE FROM user_data WHERE uid = '3055912e-b48d-4d6d-aec8-87ff9c196d9d';
DELETE FROM avatars WHERE uid = '3055912e-b48d-4d6d-aec8-87ff9c196d9d';
DELETE FROM follows WHERE follower = '3055912e-b48d-4d6d-aec8-87ff9c196d9d' OR followee = '3055912e-b48d-4d6d-aec8-87ff9c196d9d';

-- ۳) حذف نهایی کاربر از auth — با SQL Editor مستقیم ممکن نیست؛ از رابط کاربری:
--    Dashboard → Authentication → Users → جست‌وجوی «qa621-tv@filmfolio-test.com» → ⋯ → Delete user
-- (اگر اول SQL بالا را اجرا کنی و بعد کاربر را حذف کنی، trigger بازسازی پروفایل
--  چیزی از نو نمی‌سازد چون auth.user دیگر ثبت‌نام نمی‌شود.)
