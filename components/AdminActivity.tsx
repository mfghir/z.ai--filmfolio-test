"use client";

import { useMemo } from "react";
import { faNum } from "@/lib/constants";
import { activityFa, loadActivity } from "@/lib/storage";

/* لاگ کامل فعالیت‌های سایت — جدیدترین اول */
export default function AdminActivity() {
  const activity = useMemo(() => loadActivity(), []);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">فعالیت سایت</h1>
      <p className="mt-1 text-[13px] text-mute">
        {faNum(activity.length)} رویداد اخیر (جدیدترین اول) — ورود، ثبت‌نام، فالو، تغییر رمز، محتوا و…
      </p>

      <div className="mt-4 rounded-2xl border border-line bg-panel px-4 py-2">
        {activity.length ? (
          activity.map((e, i) => (
            <div
              key={e.ts + "-" + i}
              className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 border-b border-line/50 py-2.5 text-[12.5px] last:border-b-0"
            >
              <span className="shrink-0 text-[11.5px] text-faint">
                {(() => {
                  try {
                    return new Date(e.ts).toLocaleString("fa-IR");
                  } catch {
                    return "—";
                  }
                })()}
              </span>
              <b className="text-ink" dir="auto">
                {e.un}
              </b>
              <span className="text-mute">{activityFa[e.a] ?? e.a}</span>
              {e.d && (
                <span className="text-faint" dir="auto">
                  ({e.d})
                </span>
              )}
            </div>
          ))
        ) : (
          <p className="py-6 text-center text-[13px] text-mute">هنوز فعالیتی ثبت نشده.</p>
        )}
      </div>
    </div>
  );
}
