# ============================================================================
# v6.18.1 — نرمال‌سازی فیلد poster کاتالوگ (data/movies.json)
# وضعیت پیش از فیکس: فیلدها کهنه بودند — ۵۷ آیتم به .png و ۱ آیتم به .webp
# اشاره می‌کردند در حالی که فایل‌های محلی همیشه <id>.jpg هستند؛ نتیجه: صدها
# پوسترِ دانلودشده در UI اصلاً نشان داده نمی‌شد (fallback «پوستر نداریم»).
# قانون جدید فیلد poster:
#   · اگر فایل محلی هست  →  /posters/<id>.jpg
#   · وگرنه اگر URL خارجی هست → همان URL (دست‌نخورده)
#   · وگرنه → null (کارت fallback درست نشان می‌دهد، نه تصویر شکسته)
# اجرا: python3 -I scripts/fix-poster-fields.py
# ============================================================================
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "movies.json")
PUB = os.path.join(ROOT, "public", "posters")

have = {f[:-4] for f in os.listdir(PUB) if f.endswith(".jpg")}

with open(DATA) as fh:
    data = json.load(fh)

changed = {"to_local": 0, "to_null": 0, "kept_remote": 0, "already_ok": 0}
for it in data["items"]:
    p = it.get("poster")
    if it["id"] in have:
        newp = f"/posters/{it['id']}.jpg"
        if p != newp:
            changed["to_local" if p else "to_null"] = changed.get("to_local", 0)
            changed["to_local"] += 1 if p else 0
            if not p:
                changed["to_null"] -= 1
        it["poster"] = newp
    elif p and p.startswith("http"):
        changed["kept_remote"] += 1
    else:
        if p is not None:
            changed["to_null"] += 1
        it["poster"] = None

with open(DATA, "w") as fh:
    json.dump(data, fh, ensure_ascii=False, indent=1)

# صحت‌سنجی نهایی
kinds = {"local": 0, "remote": 0, "null": 0, "broken": 0}
for it in data["items"]:
    p = it.get("poster")
    if p is None:
        kinds["null"] += 1
    elif p.startswith("http"):
        kinds["remote"] += 1
    elif os.path.exists(os.path.join(ROOT, "public", p.lstrip("/"))):
        kinds["local"] += 1
    else:
        kinds["broken"] += 1

print("تغییرها:", changed)
print("وضعیت نهایی فیلدها:", kinds)
assert kinds["broken"] == 0, "هنوز فیلد شکسته داریم!"
