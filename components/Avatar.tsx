"use client";

import { getAvatar } from "@/lib/storage";

/* رنگ آواتار — از نام کاربر به‌صورت پایدار (وقتی تصویری آپلود نشده) */
export const AVATAR_COLORS = ["#a78bfa", "#f6a12c", "#2dd4a8", "#f472b6", "#38bdf8", "#fb923c"];
export const avatarColor = (name: string) => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

/* آواتار کاربر: تصویر آپلودشده (تنظیمات) یا حرف اول نام با رنگ ثابت */
export default function Avatar({
  uid,
  name,
  size = 40,
  className = "",
}: {
  uid: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const radius = Math.max(8, Math.round(size * 0.28));
  const src = getAvatar(uid);
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        className={`shrink-0 object-cover ${className}`}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center font-extrabold text-white ${className}`}
      style={{ width: size, height: size, background: avatarColor(name), borderRadius: radius, fontSize: Math.round(size * 0.42) }}
    >
      {name.trim().charAt(0) || "؟"}
    </span>
  );
}
