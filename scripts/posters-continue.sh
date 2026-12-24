#!/bin/bash
# ============================================================================
# v6.18.1 — ادامهٔ پوسترها با مدیریت محدودیت سرویس تصویر-جستجو
# الگوی مشاهده‌شده: سرویس بورستِ ~۴۰ کوئری می‌دهد و بعد سرد می‌شود.
# راهبرد: موج سرچ (خودش موقع محدودیت قطع می‌شود) → اگر بازده کافی نبود،
# همان زمان سردشدن صرف موج ویکی می‌شود → استراحت تطبیقی → دور بعد.
# هر دور ابتدا finalize می‌کند تا مفقودها واقعی باشند. سقف ۴۵ دقیقه.
# ============================================================================
cd /home/z/my-project/download/my-movies-app || exit 1
CAT=573
END_AT=$(( $(date +%s) + 2700 ))
for i in $(seq 1 20); do
  [ $(date +%s) -ge $END_AT ] && { echo "سقف زمان — توقف"; break; }
  python3 -I scripts/finalize-posters.py > /dev/null 2>&1
  M=$(python3 -c "import json,os;d=json.load(open('data/movies.json'))['items'];have={f[:-4] for f in os.listdir('public/posters') if f.endswith('.jpg')};print(sum(1 for it in d if it['id'] not in have))")
  echo "=== دور $i — پوشش نهایی: $((CAT-M))/$CAT (مفقود: $M) ==="
  [ "$M" -le 0 ] && break
  N0=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
  node scripts/rebuild-posters-search.mjs > scripts/out/search-wave.log 2>&1
  N1=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
  D=$((N1-N0))
  echo "موج سرچ: +$D (خام کل: $N1)"
  [ "$D" -ge 5 ] && sleep 120 || {
    echo "سردشدن سرچ — موج ویکی ۶۰۰s"
    timeout 600 node scripts/rebuild-posters.mjs > scripts/out/wiki-wave.log 2>&1
    N2=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
    echo "موج ویکی: +$((N2-N1))"
    sleep 240
  }
done
python3 -I scripts/finalize-posters.py
echo "FINAL: $(ls public/posters/*.jpg 2>/dev/null | wc -l)/$CAT نهایی · $(ls scripts/out/posters-raw 2>/dev/null | wc -l) خام باقی"
