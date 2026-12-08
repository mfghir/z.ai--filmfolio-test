"use client";

import { useEffect } from "react";

/* مودال تأیید عمومی — برای خروج از حساب، حذف اکانت و بازیابی لیست.
   بستن با کلیک روی پس‌زمینه یا کلید Escape. */
export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "تأیید",
  cancelLabel = "انصراف",
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean; // دکمهٔ تأیید قرمز شود (کار خطرناک)
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center px-4">
      <div
        className="absolute inset-0 bg-[rgba(8,4,18,0.72)] backdrop-blur-[2px]"
        onClick={onCancel}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-sm rounded-2xl border border-line bg-panel p-5 shadow-2xl"
      >
        <h2 className="text-[15px] font-extrabold text-ink">{title}</h2>
        <p className="mt-2 text-[13px] leading-7 text-mute">{message}</p>
        <div className="mt-4 flex gap-2.5">
          <button
            onClick={onCancel}
            className="flex-1 rounded-xl border border-line bg-card px-4 py-2.5 text-[13px] text-mute transition hover:text-ink"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            autoFocus
            className={`flex-1 rounded-xl px-4 py-2.5 text-[13px] font-bold transition ${
              danger
                ? "bg-[#f87171] text-[#2b0a0a] hover:brightness-110"
                : "bg-accent text-accent-ink hover:brightness-110"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
