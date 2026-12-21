"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/* ============================================================================
   v6.16.3 — ظاهرشدن هنگام اسکرول: هر چیزی که داخل Reveal باشد وقتی وارد
   دید کاربر شود با انیمیشن fadeUp می‌آید (فقط یک‌بار). delay = تاخیر هزارم
   ثانیه برای stagger کردن بخش‌های کنار هم. با prefers-reduced-motion انیمیشن
   در globals.css خاموش است و محتوا بدون حرکت دیده می‌شود.
   ============================================================================ */
export default function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -48px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${shown ? "anim-in" : "opacity-0"} ${className}`}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
