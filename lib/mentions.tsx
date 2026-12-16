"use client";

import type { ReactNode } from "react";

/* ============================================================================
   منشن در کامنت‌ها (v6.4 — فاز ۵)
   متن کامنت را روی «@نام عضو» می‌شکند و نام‌های شناخته‌شده را هایلایت می‌کند.
   نام‌ها از کِش اعضا می‌آید؛ هرجا نام عضو نیست، متن ساده رندر می‌شود.
   ============================================================================ */

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** بستگی به نام‌ها؛ برای انتخاب در جست‌وجوی پیکرها هم استفاده می‌شود */
export function findMentionFragment(text: string): string | null {
  const m = /(?:^|[\s(«"@])(?:@)([^\s@«»"]{0,24})$/.exec(text);
  return m ? m[1] : null;
}

/** متن با هایلایت منشن‌ها — نام‌های طولانی‌تر اول چک می‌شوند (@سارا محمدی قبل از @سارا) */
export function renderWithMentions(text: string, names: string[]): ReactNode {
  if (!text) return text;
  const uniq = [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length).slice(0, 120);
  if (!uniq.length) return text;
  const re = new RegExp(`@(${uniq.map(esc).join("|")})(?=\\s|$|[,،.!?؛«»)(])`, "g");
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <span
        key={key++}
        className="rounded bg-accent/15 px-1 font-bold text-accent"
      >
        @{m[1]}
      </span>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
