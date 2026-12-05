"use client";

import { useCallback, useEffect, useState } from "react";
import AdminActivity from "@/components/AdminActivity";
import AdminLogin from "@/components/AdminLogin";
import AdminOverview from "@/components/AdminOverview";
import AdminUsers from "@/components/AdminUsers";
import AppLayout from "@/components/AppLayout";
import AuthScreen from "@/components/AuthScreen";
import ChangePass from "@/components/ChangePass";
import Follows from "@/components/Follows";
import Landing from "@/components/Landing";
import Settings from "@/components/Settings";
import UserDash from "@/components/UserDash";
import Watchlist from "@/components/Watchlist";
import {
  clearSession,
  ensureAdmin,
  loadSession,
  loadUsers,
  logActivity,
  saveSession,
  type AppUser,
} from "@/lib/storage";

type View =
  | { kind: "home" } // لندینگ عمومی
  | { kind: "auth" }
  | { kind: "admin-login" }
  | { kind: "profile"; uid: string } // پروفایل عمومی
  /* صفحات داخل حساب با ساید‌بار */
  | { kind: "dash" }
  | { kind: "my-list" }
  | { kind: "follows" }
  | { kind: "password" }
  | { kind: "settings" }
  /* صفحات ادمین */
  | { kind: "site" }
  | { kind: "site-users" }
  | { kind: "site-activity" };

const APP_KINDS = ["dash", "my-list", "follows", "password", "settings"];
const ADMIN_KINDS = ["site", "site-users", "site-activity"];

/* مسیریابی هش: #/ (خانه) · #/auth · #/u/<id> · #/dash · #/my-list · #/follows ·
   #/password · #/settings · #/site · #/site-users · #/site-activity · #/admin-login */
const parseHash = (): View => {
  const h = window.location.hash;
  if (h.startsWith("#/u/")) return { kind: "profile", uid: decodeURIComponent(h.slice(4)) };
  if (h.startsWith("#/admin-login")) return { kind: "admin-login" };
  if (h.startsWith("#/admin")) return { kind: "site" }; // مسیر قدیمی پنل → نمای کلی سایت
  if (h.startsWith("#/auth")) return { kind: "auth" };
  for (const k of [...APP_KINDS, ...ADMIN_KINDS]) {
    if (h === `#/${k}`) return { kind: k } as View;
  }
  return { kind: "home" };
};

const hashOf = (v: View) => {
  if (v.kind === "profile") return `#/u/${encodeURIComponent(v.uid)}`;
  if (v.kind === "home") return "#/";
  return `#/${v.kind}`;
};

export default function FilmFolio() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<AppUser | null>(null);
  const [view, setView] = useState<View>({ kind: "home" });

  const navigate = useCallback((v: View) => {
    setView(v);
    const next = hashOf(v);
    if (window.location.hash !== next) window.location.hash = next;
  }, []);

  /* ناوبری با رشتهٔ هش — برای ساید‌بار (hashchange → parseHash → رندر) */
  const nav = useCallback((hash: string) => {
    if (window.location.hash === hash) return;
    window.location.hash = hash;
  }, []);

  useEffect(() => {
    ensureAdmin(); // حساب ادمین پیش‌فرض همیشه هست
    const uid = loadSession();
    const u = uid ? loadUsers().find((x) => x.id === uid) ?? null : null;
    setSession(u);
    const h = parseHash();
    let v: View = h;
    if (u && h.kind === "auth") v = { kind: "dash" }; // لاگین است → داشبورد خودش
    if (!u && h.kind === "admin-login") v = { kind: "admin-login" }; // مهمان → ورود ادمین
    setView(v);
    setReady(true);
    const onHash = () => setView(parseHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const handleLogout = useCallback(() => {
    const uid = loadSession();
    const name = uid ? loadUsers().find((x) => x.id === uid)?.name ?? "" : "";
    if (uid) logActivity("logout", uid, name);
    clearSession();
    setSession(null);
    navigate({ kind: "home" });
  }, [navigate]);

  const handleAuth = useCallback(
    (u: AppUser) => {
      saveSession(u.id);
      setSession(u);
      navigate(u.role === "admin" ? { kind: "site" } : { kind: "dash" });
    },
    [navigate]
  );

  const openProfile = (uid: string) => navigate({ kind: "profile", uid });
  const goHome = () => navigate({ kind: "home" });
  const goAuth = () => navigate({ kind: "auth" });

  if (!ready) return <div className="min-h-dvh" />; // جلوگیری از ناهماهنگی SSR

  /* ---------- صفحات عمومی ---------- */
  if (view.kind === "auth") return <AuthScreen onAuth={handleAuth} />;

  if (view.kind === "admin-login") {
    if (session?.role === "admin") return <AdminShell me={session} kind="site" session={session} onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
    return <AdminLogin onAuth={handleAuth} onHome={goHome} onUserLogin={goAuth} />;
  }

  if (view.kind === "profile") {
    const target = loadUsers().find((u) => u.id === view.uid);
    if (target) {
      return (
        <Watchlist
          key={target.id}
          user={target}
          isOwn={target.id === session?.id}
          viewer={session}
          onHome={goHome}
          onLogout={handleLogout}
          onLogin={goAuth}
        />
      );
    }
    return <LandingView me={session} onOpen={openProfile} onLogin={goAuth} onLogout={handleLogout} nav={nav} />;
  }

  /* ---------- صفحات ادمین (ساید‌بار کامل: بخش کاربر + بخش ادمین) ---------- */
  if (ADMIN_KINDS.includes(view.kind)) {
    if (session?.role === "admin") {
      return <AdminShell me={session} kind={view.kind} session={session} onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
    }
    // کاربر عادی → حساب خودش؛ مهمان → ورود ادمین
    if (session) return <UserShell me={session} kind="dash" onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
    return <AdminLogin onAuth={handleAuth} onHome={goHome} onUserLogin={goAuth} />;
  }

  /* ---------- صفحات کاربر (ساید‌بار) ---------- */
  if (APP_KINDS.includes(view.kind)) {
    if (!session) return <AuthScreen onAuth={handleAuth} />;
    return <UserShell me={session} kind={view.kind} onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
  }

  return <LandingView me={session} onOpen={openProfile} onLogin={goAuth} onLogout={handleLogout} nav={nav} />;
}

/* لندینگ عمومی — معرفی + کاربران */
function LandingView({
  me,
  onOpen,
  onLogin,
  onLogout,
  nav,
}: {
  me: AppUser | null;
  onOpen: (uid: string) => void;
  onLogin: () => void;
  onLogout: () => void;
  nav: (h: string) => void;
}) {
  return (
    <Landing
      me={me}
      onOpen={onOpen}
      onLogin={onLogin}
      onLogout={onLogout}
      onProfileSelf={() => me && nav(`#/u/${encodeURIComponent(me.id)}`)}
      onDash={() => nav(me?.role === "admin" ? "#/site" : "#/dash")}
      onAdminLogin={() => nav("#/admin-login")}
      onAdminPanel={() => nav("#/site")}
    />
  );
}

/* پوستهٔ حساب کاربر — ساید‌بار + صفحهٔ فعال */
function UserShell({
  me,
  kind,
  onLogout,
  nav,
  openProfile,
  goHome,
}: {
  me: AppUser;
  kind: string;
  onLogout: () => void;
  nav: (h: string) => void;
  openProfile: (uid: string) => void;
  goHome: () => void;
}) {
  return (
    <AppLayout me={me} active={kind} onNav={nav} onLogout={onLogout}>
      {kind === "dash" && <UserDash me={me} onNav={nav} onOpenProfile={openProfile} />}
      {kind === "my-list" && (
        <Watchlist
          key={"own-" + me.id}
          user={me}
          isOwn
          embedded
          viewer={me}
          onHome={goHome}
          onLogout={onLogout}
          onLogin={() => nav("#/dash")}
        />
      )}
      {kind === "follows" && <Follows me={me} onOpenProfile={openProfile} />}
      {kind === "password" && <ChangePass me={me} />}
      {kind === "settings" && (
        <Settings
          me={me}
          onDeleted={() => {
            clearSession();
            const reloadHome = () => {
              window.location.hash = "#/";
              window.location.reload();
            };
            reloadHome();
          }}
        />
      )}
    </AppLayout>
  );
}

/* پوستهٔ ادمین — همان ساید‌بار با بخش ادمین + صفحهٔ فعال */
function AdminShell({
  me,
  kind,
  session,
  onLogout,
  nav,
  openProfile,
  goHome,
}: {
  me: AppUser;
  kind: string;
  session: AppUser | null;
  onLogout: () => void;
  nav: (h: string) => void;
  openProfile: (uid: string) => void;
  goHome: () => void;
}) {
  void session; // session همان me است؛ برای هم‌شکلی امضا
  return (
    <AppLayout me={me} active={kind} onNav={nav} onLogout={onLogout}>
      {kind === "site" && <AdminOverview me={me} onNav={nav} onOpenProfile={openProfile} />}
      {kind === "site-users" && <AdminUsers me={me} onOpenProfile={openProfile} />}
      {kind === "site-activity" && <AdminActivity />}
      {/* صفحات کاربر هم برای ادمین در دسترس است */}
      {kind === "dash" && <UserDash me={me} onNav={nav} onOpenProfile={openProfile} />}
      {kind === "my-list" && (
        <Watchlist
          key={"own-" + me.id}
          user={me}
          isOwn
          embedded
          viewer={me}
          onHome={goHome}
          onLogout={onLogout}
          onLogin={() => nav("#/dash")}
        />
      )}
      {kind === "follows" && <Follows me={me} onOpenProfile={openProfile} />}
      {kind === "password" && <ChangePass me={me} />}
      {kind === "settings" && (
        <Settings
          me={me}
          onDeleted={() => {
            clearSession();
            window.location.hash = "#/";
            window.location.reload();
          }}
        />
      )}
    </AppLayout>
  );
}
