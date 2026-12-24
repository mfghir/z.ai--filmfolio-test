"use client";

import { useEffect, useRef, useState } from "react";
import { posterUrl } from "@/lib/utils";

const GRADS: Record<string, [string, string]> = {
  ko: ["#2c2670", "#080b18"],
  hw: ["#5a3a17", "#080b18"],
  cn: ["#5a2320", "#080b18"],
  jp: ["#1b4a41", "#080b18"],
};

function initials(t: string) {
  const words = t.split(/\s+/).filter(Boolean);
  const w = words.slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "");
  return w.join("") || "🎬";
}

export default function Poster({
  src,
  title,
  origin,
}: {
  src: string | null;
  title: string;
  origin: string;
}) {
  const [failed, setFailed] = useState(false);
  const [useFull, setUseFull] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const [g1, g2] = GRADS[origin] ?? GRADS.ko;

  /* اگر تصویر قبل از hydration خطا خورده باشد، onError از دست می‌رود */
  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth === 0) {
      setFailed(true);
    }
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className="flex aspect-2/3 w-full items-center justify-center rounded-xl border border-line"
        style={{ background: `linear-gradient(160deg, ${g1}, ${g2})` }}
        aria-label={title}
        role="img"
      >
        <div className="text-center px-2">
          <div className="text-2xl font-extrabold text-mute/90" dir="ltr">
            {initials(title)}
          </div>
          <div className="text-[10px] text-faint mt-1">پوستر نداریم</div>
        </div>
      </div>
    );
  }
  /* v6.11 — پوستر دو-اندازه‌ای: thumb ۲۴۰px برای اسلات‌های ≤۲۱۰px + نسخهٔ کامل ۳۸۰px.
     همهٔ جاهایی که Poster می‌آید (کارت کشف/داشبورد، مودال، صفحهٔ عمومی) زیر ۲۱۰px عرض دارند؛
     DPR×۱ خودکار thumb می‌گیرد و رتینا نسخهٔ کامل — مثل قبل، بدون افت.
     v6.12 — میزبان پوستر از env (Supabase Storage)؛ بدون env مسیر محلی مثل قبل. */
  const full = posterUrl(src);
  const thumb = src.startsWith("/posters/") ? posterUrl(src.replace("/posters/", "/posters/thumbs/")) : null;
  return (
    <img
      ref={imgRef}
      src={full}
      srcSet={thumb && !useFull ? `${thumb} 240w, ${full} 380w` : undefined}
      sizes={thumb ? "210px" : undefined}
      alt={`پوستر ${title}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        /* thumb نبود (۴۰۴) → یک‌بار نسخهٔ کامل؛ آن هم نبود → جای‌نگهدار */
        if (thumb && !useFull) setUseFull(true);
        else setFailed(true);
      }}
      className="aspect-2/3 w-full rounded-xl border border-line object-cover"
    />
  );
}
