"use client";

import { useEffect, useRef, useState } from "react";

const GRADS: Record<string, [string, string]> = {
  ko: ["#3b2f63", "#171c28"],
  hw: ["#5a3a17", "#171c28"],
  cn: ["#5a2320", "#171c28"],
  jp: ["#1b4a41", "#171c28"],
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
  return (
    <img
      ref={imgRef}
      src={src}
      alt={`پوستر ${title}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="aspect-2/3 w-full rounded-xl border border-line object-cover"
    />
  );
}
