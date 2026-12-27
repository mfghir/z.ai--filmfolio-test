"use client";

import { FilmSlate, Broadcast, Wrench, Prohibit } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import AppLayout from "@/components/AppLayout";
import Landing from "@/components/Landing";
import { Button } from "@/components/ui/button";
import { LockSimple } from "@phosphor-icons/react"; // v6.16 — صفحهٔ قفل لیست
import { authSignOut, supabase } from "@/lib/db";
import {
  bootApp,
  canViewList,
  dbState,
  followUser,
  isFollowing,
  loadUsers,
  logActivity,
  onData,
  unfollowUser,
  type AppUser,
} from "@/lib/storage";

/* ============================================================================
   v6.9 — code-splitting (یافتهٔ ممیزی Lighthouse فاز ۱۰): مهمانِ لندینگ فقط
   پوستهٔ سبک (Landing + AppLayout) را دانلود می‌کند؛ پنل ادمین، تماشای گروهی،
   کامنت‌ها و پروفایل‌ها فقط در اولین ورود به همان صفحه بارگیری می‌شوند.
   ssr:false مجاز است چون کل اپ کلاینتی است (مسیریابی هش) و خروجی استاتیک است.
   ============================================================================ */
const AdminActivity = dynamic(() => import("@/components/AdminActivity"), { ssr: false, loading: () => <Splash /> });
const AdminAudit = dynamic(() => import("@/components/AdminAudit"), { ssr: false, loading: () => <Splash /> }); // v6.19
const AdminCatalog = dynamic(() => import("@/components/AdminCatalog"), { ssr: false, loading: () => <Splash /> }); // v6.19
const AdminFeedback = dynamic(() => import("@/components/AdminFeedback"), { ssr: false, loading: () => <Splash /> }); // v6.19
const AdminFeatured = dynamic(() => import("@/components/AdminFeatured"), { ssr: false, loading: () => <Splash /> }); // v6.19
const AdminLists = dynamic(() => import("@/components/AdminLists"), { ssr: false, loading: () => <Splash /> }); // v6.19
const AdminLogin = dynamic(() => import("@/components/AdminLogin"), { ssr: false, loading: () => <Splash /> });
const AdminOverview = dynamic(() => import("@/components/AdminOverview"), { ssr: false, loading: () => <Splash /> });
const AdminPosters = dynamic(() => import("@/components/AdminPosters"), { ssr: false, loading: () => <Splash /> }); // v6.22 — مدیریت پوسترها
const AdminReports = dynamic(() => import("@/components/AdminReports"), { ssr: false, loading: () => <Splash /> });
const AdminRoles = dynamic(() => import("@/components/AdminRoles"), { ssr: false, loading: () => <Splash /> }); // v6.19
const AdminUsers = dynamic(() => import("@/components/AdminUsers"), { ssr: false, loading: () => <Splash /> });
const AuthScreen = dynamic(() => import("@/components/AuthScreen"), { ssr: false, loading: () => <Splash /> });
const ChangePass = dynamic(() => import("@/components/ChangePass"), { ssr: false, loading: () => <Splash /> });
const Follows = dynamic(() => import("@/components/Follows"), { ssr: false, loading: () => <Splash /> });
const ListsManager = dynamic(() => import("@/components/ListsManager"), { ssr: false, loading: () => <Splash /> });
const MyReviews = dynamic(() => import("@/components/MyReviews"), { ssr: false, loading: () => <Splash /> }); // v6.19
const NewComments = dynamic(() => import("@/components/NewComments"), { ssr: false, loading: () => <Splash /> });
const Notifications = dynamic(() => import("@/components/Notifications"), { ssr: false, loading: () => <Splash /> });
const PartyPage = dynamic(() => import("@/components/PartyPage"), { ssr: false, loading: () => <Splash /> });
const ProfilePublicTabs = dynamic(() => import("@/components/public/ProfilePublicTabs"), { ssr: false, loading: () => <Splash /> });
import SiteHeader from "@/components/SiteHeader"; // v6.13 — نوبار یکسان بالای پروفایل عمومی
const Settings = dynamic(() => import("@/components/Settings"), { ssr: false, loading: () => <Splash /> });
const UserDash = dynamic(() => import("@/components/UserDash"), { ssr: false, loading: () => <Splash /> });
const UsersPage = dynamic(() => import("@/components/UsersPage"), { ssr: false, loading: () => <Splash /> });
const Watchlist = dynamic(() => import("@/components/Watchlist"), { ssr: false, loading: () => <Splash /> });

type View =
  | { kind: "home" } // لندینگ عمومی
  | { kind: "users" } // لیست کاربران — صفحهٔ جداگانهٔ عمومی
  | { kind: "auth" }
  | { kind: "admin-login" }
  | { kind: "profile"; uid: string } // پروفایل عمومی
  /* صفحات داخل حساب با ساید‌بار */
  | { kind: "dash" }
  | { kind: "my-list" }
  | { kind: "lists" } // لیست‌های کاربری (v6.0)
  | { kind: "reviews" } // نقد و نظرهای من (v6.19)
  | { kind: "follows" }
  | { kind: "notifications" } // اعلان‌های بازخورد فیلم‌های من
  | { kind: "comments" } // کامنت‌های جدید بینندگان
  | { kind: "party" } // اتاق تماشای گروهی (v6.4)
  | { kind: "password" }
  | { kind: "settings" }
  /* صفحات ادمین */
  | { kind: "site" }
  | { kind: "site-users" }
  | { kind: "site-catalog" } // کاتالوگ فیلم‌ها (v6.19)
  | { kind: "site-posters" } // مدیریت پوسترها (v6.22)
  | { kind: "site-feedback" } // نقد و بازخوردها (v6.19)
  | { kind: "site-lists" } // لیست‌های اعضا (v6.19)
  | { kind: "site-reports" } // صف گزارش‌های تخلف (v6.0)
  | { kind: "site-featured" } // برگزیدهٔ صفحهٔ اصلی (v6.19)
  | { kind: "site-roles" } // نقش‌ها و دسترسی (v6.19)
  | { kind: "site-audit" } // حسابرسی مدیریتی (v6.19)
  | { kind: "site-activity" };

const APP_KINDS = ["dash", "my-list", "lists", "reviews", "party", "follows", "notifications", "comments", "password", "settings"];
const ADMIN_KINDS = ["site", "site-users", "site-catalog", "site-posters", "site-feedback", "site-lists", "site-reports", "site-featured", "site-roles", "site-audit", "site-activity"];
/* v6.2 — بخش‌های مدیریتی که «ناظر محتوا» (moderator) هم به آن‌ها دسترسی دارد */
const MOD_KINDS = ["site-reports"];
/* صفحهٔ اول پنل بر اساس نقش — ادمین: نمای کلی، ناظر: گزارش‌ها، کاربر: داشبورد */
const panelHome = (u: AppUser): "site" | "site-reports" | "dash" =>
  u.role === "admin" ? "site" : u.role === "moderator" ? "site-reports" : "dash";

/* مسیریابی هش: #/ (خانه) · #/auth · #/u/<id> · #/dash · #/my-list · #/lists · #/follows ·
   #/password · #/settings · #/site · #/site-users · #/site-reports · #/site-activity · #/admin-login */
const parseHash = (): View => {
  const h = window.location.hash;
  if (h.startsWith("#/users")) return { kind: "users" }; // لیست کاربران — قبل از چک #/u/
  if (h.startsWith("#/u/")) return { kind: "profile", uid: decodeURIComponent(h.slice(4)) };
  if (h.startsWith("#/admin-login")) return { kind: "admin-login" };
  if (h.startsWith("#/admin")) return { kind: "site" }; // مسیر قدیمی پنل → نمای کلی سایت
  if (h.startsWith("#/auth")) return { kind: "auth" };
  if (h.startsWith("#/party")) return { kind: "party" }; // اتاق تماشا — با کد: #/party?c=ABC123 (v6.4)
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
  const [booted, setBooted] = useState(false);
  const [setupMissing, setSetupMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [session, setSession] = useState<AppUser | null>(null);
  const [view, setView] = useState<View>({ kind: "home" });
  const [, setTick] = useState(0);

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
    let unsubAuth: (() => void) | undefined;
    let unsubData: (() => void) | undefined;
    let alive = true;

    /* هر نوشتن در کِش → یک رندر تازه */
    unsubData = onData(() => setTick((t) => t + 1));

    void (async () => {
      const res = await bootApp(); // خواندن همهٔ داده‌ها از Supabase + پروفایل من
      if (!alive) return;
      if (!res.ok) {
        setSetupMissing(res.setupMissing);
        setOffline(res.offline);
      }
      setSession(dbState().me);
      const h = parseHash();
      const me = dbState().me;
      let v: View = h;
      if (me && h.kind === "auth") v = { kind: panelHome(me) }; // لاگین است → پنل خودش
      setView(v);
      setBooted(true);

      // برگشت از ورود با گوگل و تغییر نشست در تب‌های دیگر
      const { data } = supabase.auth.onAuthStateChange((ev) => {
        if (ev === "SIGNED_IN") {
          void (async () => {
            /* اگر همین کاربر از قبل لاگین بود (مثلاً refresh توکن وسط ویرایش) →
               فقط نشست را تازه کن؛ جایی نپر — باگ «ادیت می‌پرد تو پنل» همین بود */
            const prev = dbState().me;
            await bootApp();
            const next = dbState().me;
            if (!next || !alive) return;
            setSession(next);
            setSetupMissing(false);
            setOffline(false);
            const alreadyIn = prev && prev.id === next.id;
            const atAuth = window.location.hash.startsWith("#/auth");
            if (alreadyIn && !atAuth) return;
            navigate({ kind: panelHome(next) });
          })();
        }
        if (ev === "SIGNED_OUT" && alive) {
          setSession(null);
          navigate({ kind: "home" });
        }
      });
      unsubAuth = () => data.subscription.unsubscribe();

      const onHash = () => setView(parseHash());
      window.addEventListener("hashchange", onHash);
      return () => window.removeEventListener("hashchange", onHash);
    })();

    return () => {
      alive = false;
      unsubData?.();
      unsubAuth?.();
    };
  }, [navigate]);

  const handleLogout = useCallback(() => {
    const me = dbState().me;
    if (me) logActivity("logout", me.id, me.name);
    void authSignOut(); // رویداد SIGNED_OUT هم.session را پاک و خانه را نشان می‌دهد
    setSession(null);
    navigate({ kind: "home" });
  }, [navigate]);

  /* بعد از ورود موفق در AuthScreen — نشست از کِش می‌آید */
  const handleAuth = useCallback(() => {
    const me = dbState().me;
    if (!me) return;
    setSession(me);
    navigate({ kind: panelHome(me) });
  }, [navigate]);

  const openProfile = (uid: string) => navigate({ kind: "profile", uid });
  const goHome = () => navigate({ kind: "home" });
  const goAuth = () => navigate({ kind: "auth" });

  /* لودینگ اولیه */
  if (!booted) return <Splash />;

  /* دیتابیس آماده نیست — راهنمای راه‌اندازی */
  if (setupMissing || offline) return <SetupNotice offline={offline} />;

  /* v6.19 — اکانت توسط ادمین تعلیق شده: نشست بسته شده و پیام تعلیق نشان داده می‌شود */
  if (dbState().suspendedMe) return <SuspendedNotice />;

  /* ---------- صفحات عمومی ---------- */
  if (view.kind === "auth") return <AuthScreen onAuth={handleAuth} />;

  if (view.kind === "admin-login") {
    if (session?.role === "admin" || session?.role === "moderator") return <AdminShell me={session} kind={panelHome(session)} onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
    return <AdminLogin onHome={goHome} onUserLogin={goAuth} />;
  }

  if (view.kind === "profile") {
    const target = loadUsers().find((u) => u.id === view.uid);
    /* v6.16 — قفل لیست: اگر بیننده مجاز نبود (حالت «فقط فالوها» یا «خصوصی») پیام قفل نشان داده می‌شود؛
       حالت «فقط با لینک» با لینک مستقیم برای همه باز است */
    if (target && !canViewList(target, session)) {
      return (
        <div className="min-h-dvh">
          <SiteHeader
            me={session}
            page="users"
            onLogin={goAuth}
            onDash={() => nav("#/dash")}
            onLogout={handleLogout}
            onSite={nav}
          />
          <main className="mx-auto max-w-xl px-4 pb-16 pt-14 min-[480px]:px-6">
            <div className="rounded-3xl border border-dashed border-line bg-panel px-6 py-12 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-warn/12 text-warn">
                <LockSimple size={26} aria-hidden className="ph" />
              </div>
              <h1 className="mt-4 text-[clamp(1.2rem,4.5vw,1.6rem)] font-extrabold leading-relaxed" dir="auto">
                لیستِ {target.name} قفل است
              </h1>
              <p className="mx-auto mt-2.5 max-w-[48ch] text-[13px] leading-7 text-mute">
                {target.listPrivacy === "private"
                  ? "صاحب این لیست آن را کاملاً خصوصی کرده — فقط خودش می‌تواند محتوایش را ببیند."
                  : "این لیست فقط برای فالوهای صاحبش باز می‌شود — با فالو متقابل (تو او را فالو کنی یا او تو را) قفل باز می‌شود."}
              </p>
              {!session && (
                <Button className="mt-5" onClick={goAuth}>
                  ورود یا ثبت‌نام
                </Button>
              )}
              {session && session.id !== target.id && target.listPrivacy === "followers" && (
                <Button
                  className="mt-5"
                  onClick={() => {
                    if (isFollowing(session.id, target.id)) {
                      unfollowUser(session.id, target.id);
                      logActivity("unfollow", session.id, session.name, target.name);
                    } else {
                      followUser(session.id, target.id);
                      logActivity("follow", session.id, session.name, target.name);
                    }
                  }}
                >
                  {isFollowing(session.id, target.id) ? "✓ فالو‌شده — لغو" : `+ فالو ${target.name}`}
                </Button>
              )}
            </div>
          </main>
        </div>
      );
    }
    if (target) {
      /* v6.13 — پروفایل عمومی حالا با نوبار یکسانِ سایت بالا می‌آید و لیست داخلش
         embedded است؛ دیگر نوبار دوم داخل کادر خط‌چین رندر نمی‌شود (باگ عکس کاربر) */
      return (
        <div className="min-h-dvh">
          <SiteHeader
            me={session}
            page="users"
            onLogin={goAuth}
            onDash={() => nav("#/dash")}
            onLogout={handleLogout}
            onSite={nav}
          />
          <main className="mx-auto max-w-5xl px-4 pb-16 min-[480px]:px-6">
            <ProfilePublicTabs
              key={target.id}
              target={target}
              viewer={session}
              watchlist={
                <Watchlist
                  embedded
                  hideHeader
                  user={target}
                  isOwn={target.id === session?.id}
                  viewer={session}
                  onHome={goHome}
                  onLogout={handleLogout}
                  onLogin={goAuth}
                  onNavHash={nav}
                />
              }
            />
          </main>
        </div>
      );
    }
    return <LandingView me={session} onOpen={openProfile} onLogin={goAuth} onLogout={handleLogout} nav={nav} />;
  }

  /* ---------- صفحات ادمین (ساید‌بار کامل: بخش کاربر + بخش ادمین) ---------- */
  if (ADMIN_KINDS.includes(view.kind)) {
    /* v6.2 — ناظر محتوا فقط بخش گزارش‌ها را می‌بیند؛ بقیهٔ بخش‌های مدیریت مخصوص ادمین است */
    const modAllowed = session?.role === "moderator" && MOD_KINDS.includes(view.kind);
    if (session?.role === "admin" || modAllowed) {
      return <AdminShell me={session} kind={view.kind} onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
    }
    // کاربر عادی → حساب خودش؛ مهمان → راهنمای ادمین
    if (session) return <UserShell me={session} kind="dash" onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
    return <AdminLogin onHome={goHome} onUserLogin={goAuth} />;
  }

  /* ---------- صفحات کاربر (ساید‌بار) ---------- */
  if (APP_KINDS.includes(view.kind)) {
    if (!session) return <AuthScreen onAuth={handleAuth} />;
    return <UserShell me={session} kind={view.kind} onLogout={handleLogout} nav={nav} openProfile={openProfile} goHome={goHome} />;
  }

  /* ---------- لیست کاربران — صفحهٔ عمومی جداگانه ---------- */
  if (view.kind === "users") {
    return (
      <UsersPage
        me={session}
        onOpen={openProfile}
        onLogin={goAuth}
        onDash={() => nav(session ? `#/${panelHome(session)}` : "#/dash")}
        onLogout={handleLogout}
        onSite={nav}
      />
    );
  }

  return <LandingView me={session} onOpen={openProfile} onLogin={goAuth} onLogout={handleLogout} nav={nav} />;
}

/* اسپلش شروع — تا خواندن داده‌ها از دیتابیس */
function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="text-center">
        <div className="text-4xl"><FilmSlate size={17} aria-hidden className="ph" /></div>
        <p className="mt-3 text-[13px] text-mute">در حال اتصال به دیتابیس…</p>
      </div>
    </div>
  );
}

/* جداول Supabase ساخته نشده یا اتصال برقرار نیست */
function SetupNotice({ offline }: { offline: boolean }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-10 min-[480px]:px-6">
      <div className="rounded-2xl border border-line bg-panel p-6 text-center">
        <div className="text-4xl">{offline ? <Broadcast size={40} aria-hidden className="ph" /> : <Wrench size={40} aria-hidden className="ph" />}</div>
        <h1 className="mt-3 text-[clamp(1.15rem,4.5vw,1.5rem)] font-extrabold leading-relaxed">
          {offline ? "اتصال به دیتابیس برقرار نشد" : "دیتابیس هنوز آماده نیست"}
        </h1>
        {offline ? (
          <p className="mt-2.5 text-[13px] leading-7 text-mute">
            به Supabase وصل نشدیم — اتصال اینترنت را چک کن و دوباره تلاش کن.
          </p>
        ) : (
          <div className="mt-2.5 text-right">
            <p className="text-[13px] leading-7 text-mute">
              جداول Supabase ساخته نشده‌اند. فقط یک‌بار لازم است: فایل{" "}
              <code dir="ltr" className="rounded bg-[#080b18] px-2 py-0.5 text-[12px] text-[#93c5fd]">supabase-setup.sql</code>{" "}
              را در پنل Supabase اجرا کن:
            </p>
            <ol className="mt-2.5 list-decimal space-y-1.5 ps-5 text-[12.5px] leading-7 text-mute">
              <li>
                <span dir="ltr">supabase.com/dashboard</span> → پروژه‌ات → <b className="text-ink">SQL Editor</b>
              </li>
              <li>محتوای فایل را کامل Paste کن → دکمهٔ <b className="text-ink">Run</b></li>
              <li>
                (پیشنهادی) در <b className="text-ink">Authentication → Providers → Email</b> گزینهٔ Confirm email را خاموش کن
              </li>
              <li>اینجا دکمهٔ «تلاش دوباره» را بزن</li>
            </ol>
          </div>
        )}
        <button
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl bg-accent px-5 py-2.5 text-[13px] font-bold text-accent-ink transition hover:brightness-110"
        >
          تلاش دوباره
        </button>
      </div>
    </div>
  );
}

/* v6.19 — اکانت توسط ادمین تعلیق شده — نشست بسته شده و این صفحه نشان داده می‌شود */
function SuspendedNotice() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-10 min-[480px]:px-6">
      <div className="rounded-2xl border border-danger/30 bg-panel p-6 text-center">
        <div className="text-4xl"><Prohibit size={40} aria-hidden className="ph" /></div>
        <h1 className="mt-3 text-[clamp(1.15rem,4.5vw,1.5rem)] font-extrabold leading-relaxed">
          اکانتت تعلیق شده است
        </h1>
        <p className="mt-2.5 text-[13px] leading-7 text-mute">
          دسترسی این اکانت توسط ادمین سایت موقتاً بسته شده است. اگر فکر می‌کنی اشتباهی رخ داده،
          با ادمین سایت تماس بگیر. داده‌های لیستت حفظ شده‌اند و بعد از بازفعال‌سازی در دسترس خواهند بود.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl border border-line bg-card px-5 py-2.5 text-[13px] font-bold text-mute transition hover:border-accent hover:text-ink"
        >
          تلاش دوباره
        </button>
      </div>
    </div>
  );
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
      onDash={() => nav(me ? `#/${panelHome(me)}` : "#/dash")}
      onUsers={() => nav("#/users")}
      onAdminLogin={() => nav("#/admin-login")}
      onSite={nav}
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
      {kind === "reviews" && <MyReviews me={me} onNav={nav} />}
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
      {kind === "lists" && <ListsManager key={"lists-" + me.id} me={me} />}
      {kind === "follows" && <Follows me={me} onOpenProfile={openProfile} />}
      {kind === "notifications" && <Notifications me={me} />}
      {kind === "comments" && <NewComments me={me} />}
      {kind === "party" && <PartyPage me={me} />}
      {kind === "password" && <ChangePass me={me} />}
      {kind === "settings" && (
        <Settings
          me={me}
          onDeleted={async () => {
            await authSignOut(); // پروفایل در Settings حذف شده — نشست هم بسته شود
            window.location.hash = "#/";
            window.location.reload();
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
      {kind === "site" && <AdminOverview me={me} onNav={nav} onOpenProfile={openProfile} />}
      {kind === "site-users" && <AdminUsers me={me} onOpenProfile={openProfile} />}
      {kind === "site-catalog" && <AdminCatalog me={me} />}
      {kind === "site-posters" && <AdminPosters me={me} />}
      {kind === "site-feedback" && <AdminFeedback me={me} />}
      {kind === "site-lists" && <AdminLists me={me} />}
      {kind === "site-reports" && <AdminReports me={me} />}
      {kind === "site-featured" && <AdminFeatured me={me} />}
      {kind === "site-roles" && <AdminRoles me={me} />}
      {kind === "site-activity" && <AdminActivity />}
      {kind === "site-audit" && <AdminAudit me={me} />}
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
      {kind === "lists" && <ListsManager key={"lists-" + me.id} me={me} />}
      {kind === "follows" && <Follows me={me} onOpenProfile={openProfile} />}
      {kind === "notifications" && <Notifications me={me} />}
      {kind === "comments" && <NewComments me={me} />}
      {kind === "party" && <PartyPage me={me} />}
      {kind === "password" && <ChangePass me={me} />}
      {kind === "settings" && (
        <Settings
          me={me}
          onDeleted={async () => {
            await authSignOut();
            window.location.hash = "#/";
            window.location.reload();
          }}
        />
      )}
    </AppLayout>
  );
}
