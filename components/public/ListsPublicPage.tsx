"use client";

import { Cards, FilmSlate, Flag, Warning } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import ConfirmModal from "@/components/ConfirmModal";
import { Button } from "@/components/ui/button";
import { faNum } from "@/lib/constants";
import { fetchListById, fetchPublicLists } from "@/lib/lists";
import { insertReportRow } from "@/lib/reports";
import { ensureBooted } from "@/lib/publicData";
import { logActivity, type AppUser } from "@/lib/storage";
import type { MovieList } from "@/lib/types";

/* ============================================================================
   دایرکتوری عمومی لیست‌های اعضا (v6.1 — §۴٫۶ سند design.me)
   URL مستقل /lists — فهرست همهٔ لیست‌های عمومی + جزئیات هر لیست با ?l=<id>
   (تاریخ‌چهٔ مرورگر با pushState مدیریت می‌شود تا دکمهٔ «بازگشت» کار کند).
   از همین صفحه گزارش تخلف لیست هم ثبت می‌شود (target_type = 'list').
   ============================================================================ */

const REPORT_REASONS = ["محتوای نامناسب", "اسپم یا تبلیغ", "توهین یا آزار", "عنوان‌های جعلی/نامرتبط"];

const faDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });

const readListId = () => new URLSearchParams(window.location.search).get("l");

export default function ListsPublicPage() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [dir, setDir] = useState<MovieList[] | null>(null);
  const [list, setList] = useState<MovieList | null>(null);
  const [missing, setMissing] = useState(false);
  const [me, setMe] = useState<AppUser | null>(null);
  const [reportFor, setReportFor] = useState<MovieList | null>(null);
  const [reported, setReported] = useState(false);
  const [dbErr, setDbErr] = useState(false);

  const loadDetail = useCallback(async (lid: string) => {
    setOpenId(lid);
    setList(null);
    setMissing(false);
    setReported(false);
    const l = await fetchListById(lid);
    if (l) setList(l);
    else setMissing(true);
  }, []);

  useEffect(() => {
    void (async () => {
      const r = await ensureBooted();
      setMe(r.me);
      setDbErr(r.setupMissing || r.offline);
      const rows = await fetchPublicLists();
      setDir(rows);
    })();
    const onPop = () => {
      const lid = readListId();
      if (lid) void loadDetail(lid);
      else {
        setOpenId(null);
        setList(null);
        setMissing(false);
      }
    };
    window.addEventListener("popstate", onPop);
    const initial = readListId();
    if (initial) void loadDetail(initial);
    return () => window.removeEventListener("popstate", onPop);
  }, [loadDetail]);

  const openDetail = (lid: string) => {
    history.pushState(null, "", `/lists?l=${encodeURIComponent(lid)}`);
    void loadDetail(lid);
  };
  const backToDir = () => {
    history.pushState(null, "", "/lists");
    setOpenId(null);
    setList(null);
    setMissing(false);
  };

  const doReport = (reason: string) => {
    if (!me || !reportFor) return;
    void insertReportRow({
      reporter: me.id,
      reporterName: me.name,
      targetType: "list",
      targetUid: reportFor.owner,
      targetId: reportFor.id,
      reason,
    });
    logActivity("report", me.id, me.name, `${reason} · لیست «${reportFor.title.slice(0, 40)}»`);
    setReportFor(null);
    setReported(true);
  };

  /* ---------- حالت خطای دیتابیس ---------- */
  if (dbErr) {
    return (
      <div className="rounded-2xl border border-line bg-panel px-4 py-4 text-[13px] leading-7 text-mute">
        <Warning size={15} aria-hidden className="ph" /> اتصال به دیتابیس برقرار نشد — لیست‌های اعضا فعلاً در دسترس نیستند.
        <div className="mt-3">
          <Button variant="outline" asChild><a href="/discover">→ کشف عنوان‌ها</a></Button>
        </div>
      </div>
    );
  }

  /* ---------- جزئیات یک لیست ---------- */
  if (openId) {
    if (missing) {
      return (
        <div className="rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><Cards size={40} aria-hidden className="ph" /></div>
          <h1 className="mt-3 font-extrabold">لیست پیدا نشد</h1>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            ممکن است این لیست حذف شده یا خصوصی باشد — لیست خصوصی فقط برای صاحبش دیده می‌شود.
          </p>
          <Button className="mt-4" variant="outline" onClick={backToDir}>→ همهٔ لیست‌ها</Button>
        </div>
      );
    }

    return (
      <div>
        <button onClick={backToDir} className="text-[12.5px] text-mute transition hover:text-ink">
          → همهٔ لیست‌ها
        </button>

        <div className="mt-3 rounded-2xl border border-line bg-panel p-4">
          <h1 className="text-[clamp(1.25rem,4vw,1.6rem)] font-extrabold leading-relaxed" dir="auto">
            {list?.title ?? "در حال خواندن…"}
          </h1>
          {list?.description && (
            <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-7 text-mute" dir="auto">{list.description}</p>
          )}
          {list && (
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <a
                href={`/#/u/${encodeURIComponent(list.owner)}`}
                className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-1.5 transition hover:border-accent"
              >
                <Avatar uid={list.owner} name={list.ownerName ?? "عضو"} size={26} />
                <span className="text-[12.5px] font-bold" dir="auto">{list.ownerName ?? "عضو"}</span>
              </a>
              <span className="rounded-full bg-card px-2.5 py-1 text-[11.5px] text-faint">{faNum(list.items.length)} عنوان</span>
              {list.visibility !== "public" && (
                <span className="rounded-full bg-warn/12 px-2.5 py-1 text-[11px] font-bold text-warn">
                  {list.visibility === "link" ? "این لیست فقط با لینک دیده می‌شود" : "این لیست فقط برای فالوها باز است"}
                </span>
              )}
              <span className="text-[11.5px] text-faint">آخرین ویرایش: {faDate(list.updatedAt)}</span>
            </div>
          )}
        </div>

        {list && (
          <div className="mt-4 grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 min-[860px]:grid-cols-4">
            {list.items.map((row) => (
              <div key={row.id} className="overflow-hidden rounded-2xl border border-line bg-panel">
                {row.poster ? (
                  <img src={row.poster} alt={row.title} referrerPolicy="no-referrer" loading="lazy" className="aspect-2/3 w-full object-cover" />
                ) : (
                  <div className="grid aspect-2/3 w-full place-items-center bg-card text-3xl"><FilmSlate size={17} aria-hidden className="ph" /></div>
                )}
                <div className="p-2.5">
                  <b className="block truncate text-[12.5px]" dir="auto" title={row.title}>{row.title}</b>
                  <span className="text-[11px] text-faint">{row.year ? faNum(row.year) : "—"}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        {list && list.items.length === 0 && (
          <div className="mt-4 rounded-2xl border border-dashed border-line px-5 py-8 text-center text-[13px] text-mute">
            این لیست هنوز خالی است.
          </div>
        )}

        {/* گزارش لیست — فقط عضوِ لاگین و غیر از صاحب */}
        {me && list && me.id !== list.owner && (
          <div className="mt-6 border-t border-line pt-4">
            {reported ? (
              <p className="text-[12.5px] font-medium text-success">گزارش ثبت شد ✔ ادمین سایت بررسی می‌کند.</p>
            ) : (
              <button onClick={() => setReportFor(list)} className="text-[11.5px] text-faint transition hover:text-danger">
                <Flag size={15} aria-hidden className="ph" /> گزارش این لیست
              </button>
            )}
          </div>
        )}

        <ConfirmModal
          open={!!reportFor}
          title="گزارش لیست"
          message={`دلیل گزارش «${reportFor?.title ?? ""}» را انتخاب کن — گزارش فقط برای ادمین سایت ارسال می‌شود.`}
          confirmLabel="ثبت"
          onConfirm={() => doReport(REPORT_REASONS[0])}
          onCancel={() => setReportFor(null)}
        />
        {reportFor && (
          <div className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-panel px-4 py-3">
            <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-2">
              <b className="text-[12.5px] text-mute">دلیل گزارش:</b>
              {REPORT_REASONS.map((r) => (
                <button
                  key={r}
                  onClick={() => doReport(r)}
                  className="rounded-xl border border-line bg-card px-3 py-1.5 text-[12px] transition hover:border-danger hover:text-danger"
                >
                  {r}
                </button>
              ))}
              <button onClick={() => setReportFor(null)} className="ms-auto text-[12px] text-faint hover:text-ink">
                انصراف
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------- دایرکتوری لیست‌ها ---------- */
  return (
    <div>
      <h1 className="text-[clamp(1.3rem,4.5vw,1.8rem)] font-extrabold leading-relaxed">لیست‌های عمومی اعضا</h1>
      <p className="mt-1.5 max-w-[70ch] text-[13.5px] leading-7 text-mute">
        مجموعه‌های موضوعی که اعضا از میان فیلم‌ها و سریال‌هایشان ساخته‌اند — از «بهترین پایان‌بندی‌ها»
        تا «پیشنهاد برای شب‌های هالیوود». یک لیست را باز کن و راحت با URL مستقل به اشتراکش بگذار.
      </p>

      {dir === null ? (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-mute">
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
          در حال خواندن لیست‌ها…
        </p>
      ) : dir.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><Cards size={40} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">هنوز لیست عمومی‌ای ساخته نشده</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            عضو شو و اولین لیست عمومی سایت را بساز — در پنل «لیست‌های من».
          </p>
          <Button className="mt-4" asChild><a href="/#/auth">عضویت رایگان</a></Button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3">
          {dir.map((l) => (
            <button
              key={l.id}
              onClick={() => openDetail(l.id)}
              className="rounded-2xl border border-line bg-panel p-4 text-right transition hover:border-accent"
            >
              <div className="flex items-center gap-2">
                <Avatar uid={l.owner} name={l.ownerName ?? "عضو"} size={28} />
                <b className="min-w-0 flex-1 truncate text-[14px]" dir="auto">{l.title}</b>
              </div>
              {l.description && (
                <p className="mt-1.5 line-clamp-2 text-[12px] leading-6 text-mute" dir="auto">{l.description}</p>
              )}
              <div className="mt-3 flex gap-1.5">
                {l.items.slice(0, 6).map((row) =>
                  row.poster ? (
                    <img key={row.id} src={row.poster} alt="" referrerPolicy="no-referrer" loading="lazy" className="aspect-2/3 h-[56px] w-[38px] rounded-md border border-line object-cover" />
                  ) : (
                    <div key={row.id} className="grid aspect-2/3 h-[56px] w-[38px] place-items-center rounded-md border border-line bg-card text-sm"><FilmSlate size={17} aria-hidden className="ph" /></div>
                  )
                )}
                {l.items.length === 0 && <span className="text-[11.5px] text-faint">خالی</span>}
              </div>
              <div className="mt-2.5 text-[11.5px] text-faint">
                {faNum(l.items.length)} عنوان · به‌روزشده {faDate(l.updatedAt)}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
