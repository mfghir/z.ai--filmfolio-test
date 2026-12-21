#!/bin/bash
# v6.16.5 — حلقهٔ ازسرگیری بازسازی پوسترها: هر اجرا هر چه می‌تواند می‌گیرد؛
# بین اجراها ۱۰ دقیقه استراحت تا محدودیت سرویس ریست شود؛ تا ۱۰ دور.
cd /home/z/my-project/download/my-movies-app
TARGET=573
for i in $(seq 1 10); do
  N=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
  echo "=== دور $i — موجود: $N/$TARGET ==="
  if [ "$N" -ge "$TARGET" ]; then echo "تکمیل شد"; break; fi
  node scripts/rebuild-posters-search.mjs
  N=$(ls scripts/out/posters-raw 2>/dev/null | wc -l)
  if [ "$N" -ge "$TARGET" ]; then echo "تکمیل شد"; break; fi
  echo "استراحت ۱۰ دقیقه — موجود: $N"
  sleep 600
done
echo "FINAL: $(ls scripts/out/posters-raw | wc -l)/$TARGET"
