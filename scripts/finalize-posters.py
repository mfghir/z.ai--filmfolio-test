# ============================================================================
# v6.18.1 — نهایی‌سازی پوسترها: تبدیل خام‌های دانلودشده به jpg استاندارد
# ورودی:  scripts/out/posters-raw/<id>.img  (هر فرمتی که سرچ/ویکی داده)
# خروجی:  public/posters/<id>.jpg  — RGB، عرض/ارتفاع سقف ۷۲۰، کیفیت ۸۲
#         پوستر غیرمطمئن رد می‌شود (خیلی کوچک، نسبت غیرپوستری، خراب).
# اجرا:   python3 -I scripts/finalize-posters.py   (بعد از هر موج دانلود)
# ============================================================================
import json
import os
import sys

from PIL import Image, ImageFile

ImageFile.LOAD_TRUNCATED_IMAGES = False

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "scripts", "out", "posters-raw")
PUB = os.path.join(ROOT, "public", "posters")
REPORT = os.path.join(ROOT, "scripts", "out", "finalize-report.json")

MAX_SIDE = 720
MIN_W = 200  # از ۲۴۰ اسکریپت سرچ کمی بخشنده‌تر؛ زیر این واقعاً بی‌کیفیت است
RATIO_MIN, RATIO_MAX = 1.05, 2.2  # نسبت h/w قابل‌قبول برای پوستر

os.makedirs(PUB, exist_ok=True)


def finalize_one(src: str) -> str:
    """خروجی: None یعنی موفق، رشته یعنی دلیل رد."""
    try:
        im = Image.open(src)
        im.load()
        if im.mode != "RGB":
            im = im.convert("RGB")
        w, h = im.size
        if w < MIN_W:
            return f"خیلی کوچک: {w}x{h}"
        ratio = h / w
        if not (RATIO_MIN <= ratio <= RATIO_MAX):
            return f"نسبت غیرپوستری: {w}x{h}"
        if max(w, h) > MAX_SIDE:
            scale = MAX_SIDE / max(w, h)
            im = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
        dst = os.path.join(PUB, os.path.basename(src)[:-4] + ".jpg")
        im.save(dst, "JPEG", quality=82, optimize=True)
        # thumb ۲۴۰px — کامپوننت Poster برای اسلات‌های ≤۲۱۰px از thumbs می‌خواند (v6.11)؛
        # بدون آن کارت ۴۰۴ می‌خورد و fallback نشان می‌دهد (باگ v6.18.1)
        th_dir = os.path.join(PUB, "thumbs")
        os.makedirs(th_dir, exist_ok=True)
        tw, th_ = im.size
        if tw > 240:
            im = im.resize((240, round(th_ * 240 / tw)), Image.LANCZOS)
        im.save(os.path.join(th_dir, os.path.basename(src)[:-4] + ".jpg"), "JPEG", quality=78, optimize=True)
        return None
    except Exception as e:  # noqa: BLE001 — هر فایل خرابی باید رد شود نه کرش
        return f"باز نشد: {type(e).__name__}"


def main() -> int:
    if not os.path.isdir(RAW):
        print("پوشهٔ خام موجود نیست:", RAW)
        return 1
    raws = sorted(f for f in os.listdir(RAW) if f.endswith(".img"))
    done, rejected = [], []
    for f in raws:
        pid = f[:-4]
        dst = os.path.join(PUB, pid + ".jpg")
        if os.path.exists(dst):
            done.append(pid)  # قبلاً نهایی شده
            continue
        why = finalize_one(os.path.join(RAW, f))
        if why is None:
            done.append(pid)
        else:
            rejected.append({"id": pid, "why": why})
    have = {f[:-4] for f in os.listdir(PUB) if f.endswith(".jpg")}
    import json as _j

    catalog = _j.load(open(os.path.join(ROOT, "data", "movies.json")))["items"]
    missing = [it["id"] for it in catalog if it["id"] not in have]
    summary = {
        "raw_seen": len(raws),
        "finalized_total": len(have),
        "newly_saved": len(done) - (len(raws) - len(rejected)),
        "rejected": rejected,
        "missing_after": len(missing),
        "missing_ids": missing,
    }
    _j.dump(summary, open(REPORT, "w"), ensure_ascii=False, indent=1)
    print(f"خام: {len(raws)} | پوستر نهایی کل: {len(have)}/{len(catalog)} | ردشده: {len(rejected)} | باقی: {len(missing)}")
    for r in rejected[:10]:
        print("رد:", r["id"], "—", r["why"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
