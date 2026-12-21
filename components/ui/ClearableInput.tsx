"use client";

import { X } from "@phosphor-icons/react"; // v6.14 — فسفر
import { useRef, type ComponentProps } from "react";
import { Input } from "./form";

/* ============================================================================
   v6.16.2 — ورودی جست‌وجوی قابل پاک‌کردن
   وقتی چیزی سرچ شده، ضربدرِ کوچکی داخل باکس می‌آید؛ با یک کلیک متن و نتیجهٔ
   سرچ پاک می‌شود و نشانگر در باکس می‌ماند تا کاربر از اول سرچ کند.
   ============================================================================ */
export default function ClearableInput({
  onClear,
  className,
  value,
  ...rest
}: ComponentProps<typeof Input> & { onClear: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const hasText = typeof value === "string" && value.length > 0;
  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      <Input {...rest} value={value} className="pe-10" />
      {hasText && (
        <button
          type="button"
          aria-label="پاک‌کردن جست‌وجو"
          title="پاک‌کردن جست‌وجو"
          onClick={() => {
            onClear();
            wrapRef.current?.querySelector("input")?.focus();
          }}
          className="absolute inset-y-0 end-2.5 my-auto grid h-6 w-6 cursor-pointer place-items-center rounded-full text-faint transition hover:bg-panel hover:text-ink"
        >
          <X size={14} weight="bold" aria-hidden className="ph" />
        </button>
      )}
    </div>
  );
}
