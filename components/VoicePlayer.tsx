"use client";

import { NotePencil } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useRef, useState } from "react";
import { faNum } from "@/lib/constants";
import { transcribeVoice, type TranscribeLang } from "@/lib/transcribe";

const SPEEDS = [0.75, 1, 1.5, 2];

const LANGS: { v: TranscribeLang; fa: string }[] = [
  { v: "fa", fa: "فارسی" },
  { v: "en", fa: "English" },
  { v: "ko", fa: "한국어" },
  { v: "", fa: "خودکار" },
];

/* پخش‌کنندهٔ نظر صوتی: تنظیم سرعت + «تبدیل به متن» (سروری، مستقل از مرورگر)
   v6.21 — متن ویس دیگر فقط به Web Speech API کروم وابسته نیست:
   · اگر متنِ ذخیره‌شده داریم → همان نشان داده می‌شود (بدون درخواست دوباره)
   · نبود → دکمهٔ «تبدیل به متن» با انتخاب زبان؛ فقط با کلیک کاربر اجرا می‌شود
   · خطا → پیام فارسیِ قابل فهم؛ صدا همچنان پخش می‌شود و چیزی پاک نمی‌شود
   · پس از تبدیلِ موفق، متن با callback به رکورد صاحب لیست ذخیره می‌شود (کش) */
export default function VoicePlayer({
  src,
  voiceText,
  onSaveText,
}: {
  src: string;
  voiceText?: string | null;
  onSaveText?: (text: string) => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(1);
  const [showText, setShowText] = useState(false);
  const [text, setText] = useState<string | null>(voiceText ?? null);
  useEffect(() => {
  setText(voiceText ?? null);
  }, [voiceText]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [lang, setLang] = useState<TranscribeLang>("fa");

  /* تغییر سرعت روی خود فایل صوتی (زیرنویس لحن حفظ می‌شود) */
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = rate;
  }, [rate, src]);

  const convert = async () => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const t = await transcribeVoice(src, lang);
      setText(t);
      setShowText(true);
      onSaveText?.(t); // متن کنار همان ویس ذخیره می‌شود — بار دیگر بدون درخواست نشان داده می‌شود
    } catch (e) {
      setErr(e instanceof Error ? e.message : "تبدیل به متن ممکن نشد");
    } finally {
      setBusy(false);
    }
  };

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
          <NotePencil size={15} aria-hidden className="ph" /> {showText ? "بستن متن" : text ? "نمایش متن ویس" : "متن ویس"}
        </button>
      </div>

      {showText &&
        (text ? (
          <p
            dir="auto"
            className="mt-2.5 whitespace-pre-wrap rounded-lg bg-panel px-3 py-2.5 text-[12.5px] leading-6 text-ink/90"
          >
            {text}
          </p>
        ) : (
          <div className="mt-2.5 rounded-lg bg-panel px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] text-mute">زبانِ گویش:</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as TranscribeLang)}
                aria-label="زبان گفتار ویس"
                className="cursor-pointer rounded-full border border-line bg-card px-2.5 py-1 text-[11.5px] text-mute outline-none focus:border-accent"
              >
                {LANGS.map((l) => (
                  <option key={l.fa} value={l.v}>{l.fa}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void convert()}
                disabled={busy}
                className="rounded-full bg-accent px-3 py-1.5 text-[11.5px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
              >
                <NotePencil size={14} aria-hidden className="ph" /> {busy ? "در حال تبدیل…" : "تبدیل به متن"}
              </button>
            </div>
            {busy && (
              <p className="mt-2 flex items-center gap-2 text-[11.5px] text-faint" role="status">
                <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
                در حال تبدیل ویس به متن — تا حدود یک دقیقه صبر کن؛ صدا همچنان در دسترس است.
              </p>
            )}
            {err && (
              <p className="mt-2 rounded-lg border border-danger/33 bg-danger/8 px-3 py-2 text-[12px] leading-6 text-danger-soft" role="alert">
                {err}
              </p>
            )}
          </div>
        ))}
    </div>
  );
}
