"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/* دکمهٔ shadcn/ui — با توکن‌های تم FilmFolio (اکنت گلکسی + پنل/کارت) */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[13.5px] font-medium transition outline-none disabled:pointer-events-none disabled:opacity-50 focus-visible:border-accent cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-accent font-bold text-accent-ink hover:brightness-110",
        secondary: "border border-line bg-card text-ink hover:border-[#453268]",
        outline: "border border-line bg-panel text-mute hover:border-[#453268] hover:text-ink",
        ghost: "text-mute hover:bg-card hover:text-ink",
        destructive: "bg-[#f87171] font-bold text-[#2b0a0a] hover:brightness-110",
        outlineDanger:
          "border border-line bg-panel text-mute hover:border-[#f87171] hover:text-[#f87171]",
        link: "text-accent underline-offset-4 hover:underline",
      },
      size: {
        default: "px-4 py-2.5",
        sm: "rounded-lg px-3 py-1.5 text-[12.5px]",
        lg: "px-6 py-3 text-[14px]",
        icon: "size-9",
        iconSm: "size-8 rounded-lg",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
