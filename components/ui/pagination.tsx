"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* صفحه‌بندی به سبک shadcn/ui — دکمه‌های قبلی/بعدی + شماره صفحه‌ها */
export function Pagination({ className, ...props }: React.ComponentProps<"nav">) {
  return <nav data-slot="pagination" aria-label="صفحه‌بندی" className={cn("flex flex-wrap items-center justify-center gap-1.5", className)} {...props} />;
}

export function PaginationContent({ className, ...props }: React.ComponentProps<"ul">) {
  return <ul data-slot="pagination-content" className={cn("flex items-center gap-1.5", className)} {...props} />;
}

export function PaginationItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li data-slot="pagination-item" className={cn("contents", className)} {...props} />;
}

type PageBtnProps = React.ComponentProps<"button"> & { isActive?: boolean };

export function PaginationPrevious({ className, disabled, ...props }: PageBtnProps) {
  return (
    <button
      type="button"
      data-slot="pagination-previous"
      disabled={disabled}
      className={cn(
        "cursor-pointer rounded-lg border border-line bg-panel px-3 py-1.5 text-[12.5px] text-mute transition hover:border-[#453268] disabled:cursor-default disabled:opacity-40",
        className
      )}
      {...props}
    />
  );
}

export function PaginationNext({ className, disabled, ...props }: PageBtnProps) {
  return (
    <button
      type="button"
      data-slot="pagination-next"
      disabled={disabled}
      className={cn(
        "cursor-pointer rounded-lg border border-line bg-panel px-3 py-1.5 text-[12.5px] text-mute transition hover:border-[#453268] disabled:cursor-default disabled:opacity-40",
        className
      )}
      {...props}
    />
  );
}

export function PaginationLink({ className, isActive, children, ...props }: PageBtnProps) {
  return (
    <button
      type="button"
      data-slot="pagination-link"
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "min-w-8 cursor-pointer rounded-lg px-2.5 py-1.5 text-[12.5px] transition",
        isActive
          ? "bg-accent font-bold text-accent-ink"
          : "border border-line bg-panel text-mute hover:border-[#453268]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function PaginationEllipsis({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span data-slot="pagination-ellipsis" className={cn("px-1.5 text-[12px] text-faint", className)} {...props}>
      …
    </span>
  );
}
