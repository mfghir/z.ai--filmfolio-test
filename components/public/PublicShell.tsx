"use client";

import { useEffect, useState, type ReactNode } from "react";
import SiteHeader from "@/components/SiteHeader";
import { authSignOut } from "@/lib/db";
import { ensureBooted } from "@/lib/publicData";

/* ============================================================================
   پوستهٔ صفحات عمومی با URL مستقل (v6.1 — فاز ۲ بازسازی)
   /discover · /lists · /movie/[id] — با همان SiteHeader لندینگ؛
   ورود/داشبورد با کل مسیر "/#/…" برمی‌گردد به SPA اصلی.
   ============================================================================ */

export default function PublicShell({
  page,
  children,
}: {
  page: "discover" | "lists" | "search" | "movie";
  children: ReactNode;
}) {
  const [me, setMe] = useState<Parameters<typeof SiteHeader>[0]["me"]>(null);

  useEffect(() => {
    void (async () => {
      const r = await ensureBooted();
      setMe(r.me);
    })();
  }, []);

  const go = (path: string) => {
    window.location.href = path;
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader
        me={me}
        page={page}
        onLogin={() => go("/#/auth")}
        onDash={() => go("/#/dash")}
        onLogout={async () => {
          await authSignOut();
          go("/");
        }}
        onSite={(h) => go("/" + h)}
      />
      <main className="px-4 pb-16 pt-6 min-[480px]:px-6 min-[760px]:px-10 min-[1200px]:px-[120px]">{children}</main>
      <footer className="border-t border-line py-6 text-center text-[12px] text-faint">
        FilmFolio — پورتفولیوی فیلم‌های شما · ساخته‌شده با ❤ برای اهل سینما
      </footer>
    </div>
  );
}
