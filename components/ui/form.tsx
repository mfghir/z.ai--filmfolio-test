"use client";

import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cn } from "@/lib/utils";

/* ورودی‌های فرم shadcn/ui — هم‌سبک فرم‌های فعلی FilmFolio */

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full rounded-xl border border-line bg-card px-3.5 text-[14px] text-ink outline-none transition placeholder:text-faint hover:border-[#453268] focus:border-accent disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-[72px] w-full resize-y rounded-xl border border-line bg-card px-3.5 py-2.5 text-[14px] leading-7 text-ink outline-none transition placeholder:text-faint hover:border-[#453268] focus:border-accent disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn("block text-[13px] text-mute", className)}
      {...props}
    />
  );
}

/* برچسب کوچک وضعیت */
function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-[11.5px] text-mute",
        className
      )}
      {...props}
    />
  );
}

export { Input, Textarea, Label, Badge };
