"use client";

import { NotePencil } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useRef, useState } from "react";
import { faNum } from "@/lib/constants";

const SPEEDS = [0.75, 1, 1.5, 2];

/* پخش‌کنندهٔ نظر صوتی: تنظیم سرعت + نمایش متن تشخیص‌داده‌شدهٔ ویس */
export default function VoicePlayer({
  src,
  voiceText,
}: {
  src: string;
  voiceText?: string | null;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(1);
  const [showText, setShowText] = useState(false);

  /* تغییر سرعت روی خود فایل صوتی (زیرنویس لحن حفظ می‌شود) */
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = rate;
  }, [rate, src]);

  return (
    <div className="rounded-xl border border-line bg-card px-3.5 py-3">
      <div className="mb-2 text-[12px] text-mute">نظر ضبط‌شده:</div>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={ref}
        controls
        preload="metadata"
        src={src}
        className="h-10 w-full"
      />

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[11.5px] text-faint">سرعت پخش:</span>
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setRate(s)}
            title={`سرعت ${faNum(s)}`}
            className={`rounded-full border px-2.5 py-1 text-[11.5px] transition ${
              rate === s
                ? "border-accent bg-accent/15 font-bold text-ink"
                : "border-line text-mute hover:border-accent"
            }`}
          >
            {faNum(s)}×
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowText((v) => !v)}
          className={`ms-auto rounded-full border px-2.5 py-1 text-[11.5px] transition ${
            showText
              ? "border-accent bg-accent/15 font-bold text-ink"
              : "border-line text-mute hover:border-accent"
          }`}
        >
          <NotePencil size={15} aria-hidden className="ph" /> {showText ? "بستن متن" : "نمایش متن ویس"}
        </button>
      </div>

      {showText &&
        (voiceText ? (
          <p
            dir="auto"
            className="mt-2.5 whitespace-pre-wrap rounded-lg bg-panel px-3 py-2.5 text-[12.5px] leading-6 text-ink/90"
          >
            {voiceText}
          </p>
        ) : (
          <p className="mt-2.5 rounded-lg bg-panel px-3 py-2.5 text-[12px] leading-6 text-faint">
            متنی از این ویس ذخیره نشده — موقع ضبط، تبدیل به متن در دسترس نبود.
          </p>
        ))}
    </div>
  );
}
