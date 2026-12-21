"use client";

import { X } from "@phosphor-icons/react"; // v6.14 — فسفر
import { useRef, type ComponentProps, type ReactNode } from "react";
import { Input } from "./form";

/* ============================================================================
   v6.16.3 — ورودی جست‌وجوی قابل پاک‌کردن
   وقتی چیزی سرچ شده، ضربدرِ کوچکی داخل باکس می‌آید؛ با یک کلیک متن و نتیجهٔ
   سرچ پاک می‌شود و نشانگر در باکس می‌ماند تا کاربر از اول سرچ کند.
   icon: آیکون اختیاری ابتدای باکس (مثل ذره‌بین) · inputClassName: کلاس خود Input
   ============================================================================ */
export default function ClearableInput({
  onClear,
  className,
  inputClassName,
  icon,
  value,
  ...rest
}: ComponentProps<typeof Input> & {
  onClear: () => void;
  inputClassName?: string;
  icon?: ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const hasText = typeof value === "string" && value.length > 0;
  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      {/* icon می‌تواند گره تعاملی هم باشد (مثل دکمهٔ اجرای جست‌وجو در هدر) */}
      {icon && (
        <span className="absolute start-3 top-1/2 -translate-y-1/2 text-faint" aria-hidden>
          {icon}
        </span>
      )}
      <Input {...rest} value={value} className={`${icon ? "ps-10" : ""} pe-10 ${inputClassName ?? ""}`} />
      {hasText && (
        <button
          type="button"
          aria-label="پاک‌کردن جست‌وجو"
          title="پاک‌کردن جست‌وجو"
          onClick={() => {
            onClear();
            wrapRef.current?.querySelector("input")?.focus();
          }}
          className="absolute end-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-faint transition hover:bg-panel hover:text-ink"
        >
          <X size={14} weight="bold" aria-hidden className="ph" />
        </button>
      )}
    </div>
  );
}
