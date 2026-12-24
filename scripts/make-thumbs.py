# ============================================================================
# v6.18.1 — ساخت thumbهای ۲۴۰px برای پوسترهایی که thumb ندارند
# کامپوننت Poster دو-اندازه‌ای است (v6.11): اسلات‌های ≤۲۱۰px از
# /posters/thumbs/<id>.jpg می‌خوانند — بدون thumb، کارت ۴۰۴ می‌خورد و
# با وجود فایل کاملِ پوستر، fallback «پوستر نداریم» نشان داده می‌شود.
# اجرا: python3 -I scripts/make-thumbs.py   (بعد از هر موج دانلود)
# ============================================================================
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public", "posters")
THUMBS = os.path.join(PUB, "thumbs")
WIDTH = 240

os.makedirs(THUMBS, exist_ok=True)

posters = sorted(f for f in os.listdir(PUB) if f.endswith(".jpg"))
made = 0
for f in posters:
    pid = f[:-4]
    dst = os.path.join(THUMBS, pid + ".jpg")
    if os.path.exists(dst):
        continue
    im = Image.open(os.path.join(PUB, f))
    im = im.convert("RGB")
    w, h = im.size
    if w > WIDTH:
        im = im.resize((WIDTH, round(h * WIDTH / w)), Image.LANCZOS)
    im.save(dst, "JPEG", quality=78, optimize=True)
    made += 1

have = {f[:-4] for f in os.listdir(PUB) if f.endswith(".jpg")}
th = {f[:-4] for f in os.listdir(THUMBS) if f.endswith(".jpg")}
missing = have - th
print(f"thumb ساخته شد: {made} | پوستر: {len(have)} | thumb: {len(th)} | بدون thumb: {len(missing)}")
if missing:
    print("باقی‌مانده‌ها:", sorted(missing)[:10])
