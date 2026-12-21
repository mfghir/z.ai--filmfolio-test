"use client";

import { PencilSimple, Plus } from "@phosphor-icons/react"; // v6.14 — فسفر

import * as React from "react";
import { cn } from "@/lib/utils";

/* ============================================================================
   سلکت سفارشی FilmFolio (v5.0) — جایگزین Radix Select
   چرا جایگزین شد؟ در iOS Safari منوی Radix Select گاهی باز می‌ماند و با لمس
   بسته نمی‌شد. این نسخه با رویدادهای سادهٔ click و pointerdown کار می‌کند و
   روی همهٔ مرورگرها — از جمله آیفون — رفتار یکسانی دارد.
   API همان قبلی است (Select · SelectValue · SelectTrigger · SelectContent ·
   SelectItem) تا جای دیگری از کد تغییر نکند + کامپوننت تازهٔ SelectAdd برای
   «افزودن گزینهٔ جدید از داخل خود منو» (v5.0).
   ============================================================================ */

type SelectCtx = {
  value: string;
  change: (v: string) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  registerLabel: (value: string, label: string) => void;
  labels: Record<string, string>;
  up: boolean;
};

const Ctx = React.createContext<SelectCtx | null>(null);

const useCtx = () => {
  const c = React.useContext(Ctx);
  if (!c) throw new Error("اجزای Select باید داخل <Select> باشند");
  return c;
};

/* متن سادهٔ آیتم — برای نمایش «مقدار انتخاب‌شده» وقتی منو بسته است */
const extractText = (n: React.ReactNode): string => {
  if (n == null || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(extractText).join("");
  if (React.isValidElement(n)) return extractText((n.props as { children?: React.ReactNode }).children);
  return "";
};

export function Select({
  value = "",
  onValueChange,
  className,
  children,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const [up, setUp] = React.useState(false);
  const [labels, setLabels] = React.useState<Record<string, string>>({});
  const rootRef = React.useRef<HTMLDivElement>(null);

  const registerLabel = React.useCallback((v: string, l: string) => {
    setLabels((m) => (m[v] === l ? m : { ...m, [v]: l }));
  }, []);

  /* بستن با کلیک/لمس بیرون منو یا کلید Esc — pointerdown روی همهٔ مرورگرها کار می‌کند */
  React.useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDoc, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) {
      // اگر تا پایین منو جا نیست، رو به بالا باز کن
      const r = rootRef.current?.getBoundingClientRect();
      if (r) setUp(r.bottom + 300 > window.innerHeight && r.top > 320);
    }
    setOpen(!open);
  };

  const change = (v: string) => {
    onValueChange?.(v);
    setOpen(false); // انتخاب → بستن فوری (همان رفتاری که در آیفون می‌خواستیم)
  };

  return (
    <Ctx.Provider value={{ value, change, open, setOpen, registerLabel, labels, up }}>
      <div ref={rootRef} className={cn("relative", className)}>
        {children}
      </div>
    </Ctx.Provider>
  );
}

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<"button">) {
  const sel = useCtx();
  return (
    <button
      type="button"
      data-slot="select-trigger"
      onClick={() => sel.setOpen(!sel.open)}
      aria-haspopup="listbox"
      aria-expanded={sel.open}
      className={cn(
        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-panel px-3 py-2.5 text-[13.5px] text-ink outline-none transition",
        "hover:border-faint focus:border-accent disabled:cursor-not-allowed disabled:opacity-50",
        sel.open && "border-accent",
        className
      )}
      {...props}
    >
      {children}
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className={cn("shrink-0 opacity-60 transition-transform", sel.open && "rotate-180")}
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
}

export function SelectValue({
  placeholder,
  children,
}: {
  placeholder?: string;
  children?: React.ReactNode;
}) {
  const sel = useCtx();
  const label = sel.labels[sel.value];
  if (sel.value === "" || label === undefined) {
    return <span className="text-mute">{placeholder ?? children ?? ""}</span>;
  }
  return <span>{label}</span>;
}

export function SelectContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const sel = useCtx();
  return (
    <div
      role="listbox"
      /* همیشه در DOM است تا «مقدار انتخاب‌شده» از اول شناخته باشد؛ بسته = نامرئی */
      style={sel.open ? undefined : { display: "none" }}
      className={cn(
        "absolute z-[90] max-h-[300px] w-full min-w-[160px] overflow-y-auto overscroll-contain rounded-xl border border-line bg-panel p-1.5 text-ink shadow-2xl",
        sel.up ? "bottom-full mb-1.5" : "top-full mt-1.5",
        sel.open && "pop-in", // v6.15 — پاپ‌آپ نرم منو
        className
      )}
    >
      {children}
    </div>
  );
}

export function SelectItem({
  value,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { value: string }) {
  const sel = useCtx();
  const active = sel.value === value;
  React.useEffect(() => {
    const l = extractText(children);
    if (l) sel.registerLabel(value, l);
  });
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={() => sel.change(value)}
      className={cn(
        "relative flex w-full cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-2 text-right text-[13px] text-mute outline-none transition hover:bg-card hover:text-ink",
        active && "font-bold text-accent",
        className
      )}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {active && (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      )}
    </button>
  );
}

/* افزودن گزینهٔ جدید از داخل خود منو (v5.0) — Enter یا دکمهٔ <Plus size={15} aria-hidden className="ph" />؛
   afterAdd کلید تازه را برمی‌گرداند تا همان انتخاب شود؛ null یعنی نام تکراری است */
export function SelectAdd({
  onAdd,
  placeholder = "گزینهٔ جدید…",
  hint,
}: {
  onAdd: (name: string) => string | null;
  placeholder?: string;
  hint?: string;
}) {
  const sel = useCtx();
  const [v, setV] = React.useState("");
  const [err, setErr] = React.useState("");

  const add = () => {
    const name = v.trim();
    if (!name) return;
    const key = onAdd(name);
    if (key) {
      sel.change(key);
      setV("");
      setErr("");
    } else {
      setErr("گزینه‌ای با همین نام از قبل داری");
    }
  };

  return (
    <div className="mt-1 border-t border-line px-1.5 pb-1 pt-2">
      <div className="flex items-center gap-1.5">
        <input
          dir="auto"
          value={v}
          maxLength={24}
          onChange={(e) => {
            setV(e.target.value);
            setErr("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // داخل فرم نبودن، سابمیتِ فرم والد را هم می‌بندد
              add();
            }
          }}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12.5px] text-ink outline-none placeholder:text-faint focus:border-accent"
        />
        <button
          type="button"
          onClick={add}
          disabled={!v.trim()}
          title="افزودن و انتخاب"
          className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110 disabled:opacity-50"
        >
          <Plus size={17} aria-hidden className="ph" />
        </button>
      </div>
      {err ? (
        <p className="mt-1.5 px-1 text-[11px] text-danger">{err}</p>
      ) : (
        hint && <p className="mt-1.5 px-1 text-[11px] leading-5 text-faint">{hint}</p>
      )}
    </div>
  );
}

export const SelectGroup = ({ children }: { children: React.ReactNode }) => <>{children}</>;

/* v6.16 — ردیف «ویرایش و حذف گزینه‌ها» انتهای خود منو: مودال مدیریت همان گروه فیلتر را باز می‌کند
   (تغییر نام، حذف از فیلترها و بازگردانی گزینه‌های حذف‌شده) */
export function SelectManage({
  onClick,
  label = "ویرایش و حذف گزینه‌ها…",
}: {
  onClick: () => void;
  label?: string;
}) {
  const sel = useCtx();
  return (
    <div className="mt-1 border-t border-line px-1.5 pb-1 pt-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          sel.setOpen(false); // منو بسته شود تا مودال مدیریت روی آن باز شود
          onClick();
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-faint outline-none transition hover:bg-card hover:text-accent"
        title="تغییر نام، حذف و بازگردانی گزینه‌های این فیلتر"
      >
        <PencilSimple size={14} aria-hidden className="ph" />
        {label}
      </button>
    </div>
  );
}
