#!/bin/bash
# v6.16.5 — هماهنگ‌کنندهٔ بازسازی پوسترها با دو منبع:
#   هر دور: یک موج سرویس تصویر-جستجو + یک موج ویکی (سقف ۱۵ دقیقه)؛
#   اگر دورِ کم‌بازده بود استراحت بلند، وگرنه کوتاه. تا ۱۲ دور.
cd /home/z/my-project/download/my-movies-app || exit 1
TARGET=573
for i in $(seq 1 12); do
  N0=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
  if [ "$N0" -ge "$TARGET" ]; then break; fi
  echo "=== دور $i — موجود: $N0/$TARGET ==="
  node scripts/rebuild-posters-search.mjs
  N1=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
  D1=$((N1 - N0))
  echo "موج سرچ: +$D1 (مجموع $N1)"
  if [ "$N1" -ge "$TARGET" ]; then break; fi
  timeout 900 node scripts/rebuild-posters.mjs || true
  N2=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
  D2=$((N2 - N1))
  echo "موج ویکی: +$D2 (مجموع $N2)"
  if [ "$N2" -ge "$TARGET" ]; then break; fi
  if [ $((D1 + D2)) -lt 10 ]; then
    echo "دور کم‌بازده — استراحت ۹۰۰s"; sleep 900
  else
    echo "استراحت ۲۴۰s"; sleep 240
  fi
done
echo "FINAL: $(ls scripts/out/posters-raw 2>/dev/null | wc -l)/$TARGET"
