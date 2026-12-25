"use client";

import { MagnifyingGlass, EyeSlash, Eye, ChatCircleText } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import { faNum } from "@/lib/constants";
import { fetchAllFeedbackAdmin, logAudit, setFeedbackModeration } from "@/lib/admin";
import type { FeedbackRow } from "@/lib/db";
import { catalogBase, deriveItems, loadStore, loadUsers, type AppUser } from "@/lib/storage";

/* ============================================================================
   نقد و بازخوردها (v6.19 — صفحهٔ تازه؛ §۴٫۴ spec پنل ادمین)
   همهٔ لایک/دیس‌لایک/کامنت‌های سایت با زمینهٔ کامل (نویسنده، صاحب لیست، عنوان).
   رسیدگی: مخفی‌کردن (approved=false) و بازگردانی — «متنِ نقدِ کاربر هرگز ویرایش
   نمی‌شود» و دلیلِ رسیدگی در جدول append-only audit_log ثبت می‌شود.
   دسترسی با RLS تضمین شده (سیاست feedback_admin_update — فقط ادمین/ناظر).
   ============================================================================ */

type KindF = "all" | "published" | "pending" | "comments" | "votes";

export default function AdminFeedback({ me }: { me: AppUser }) {
  const [rows, setRows] = useState<FeedbackRow[] | null>(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<KindF>("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState<{ title: string; message: string; run: () => void } | null>(null);
  const [tick, setTick] = useState(0);

  const reload = () => {
    void (async () => setRows(await fetchAllFeedbackAdmin()))();
  };
  useEffect(reload, [tick]);

  /* زمینهٔ هر ردیف: نام نویسنده/صاحب لیست + عنوان فیلم از استور صاحب */
  const ctx = useMemo(() => {
    const users = loadUsers();
    const base = catalogBase();
    return (r: FeedbackRow) => {
      const owner = users.find((u) => u.id === r.movie_uid);
      const voter = users.find((u) => u.id === r.voter);
      const it = (deriveItems(loadStore(r.movie_uid)) as { id: string; t: string }[]).find((x) => x.id === r.movie_id);
      return {
        ownerName: owner?.name ?? "کاربر حذف‌شده",
        ownerUid: r.movie_uid,
        voterName: r.voter_name ?? voter?.name ?? "کاربر",
        voterUid: r.voter,
        title: it?.t ?? base.find((b) => b.id === r.movie_id)?.t ?? "عنوان حذف‌شده",
      };
    };
  }, [tick]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (kind === "published" && r.approved !== true) return false;
      if (kind === "pending" && r.approved === true) return false;
      if (kind === "comments" && !r.comment) return false;
      if (kind === "votes" && r.vote == null) return false;
      if (!query) return true;
      const c = ctx(r);
      return (
        (r.comment ?? "").toLowerCase().includes(query) ||
        c.voterName.toLowerCase().includes(query) ||
        c.ownerName.toLowerCase().includes(query) ||
        c.title.toLowerCase().includes(query)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, kind, tick]);

  const hide = (r: FeedbackRow) => {
    const c = ctx(r);
    setConfirm({
      title: "مخفی‌کردن نقد",
      message: `کامنت «${c.voterName}» روی «${c.title}» از نمایش عمومی مخفی شود؟ متنش حذف نمی‌شود و هر وقت خواستی بازگردانی می‌کنی. دلیل رسیدگی در حسابرسی ثبت می‌شود.`,
      run: () => {
        void (async () => {
          setBusyKey(r.movie_uid + "/" + r.movie_id + "/" + r.voter);
          const ok = await setFeedbackModeration(r.movie_uid, r.movie_id, r.voter, false);
          setBusyKey(null);
          if (!ok) {
            setMsg("ثبت مخفی‌سازی ناموفق بود — مهاجرت v6.19 (سیاست feedback_admin_update) اجرا شده است؟");
            setConfirm(null);
            return;
          }
          await logAudit({
            actor: me.id,
            actorName: me.name,
            action: "feedback-hide",
            target: `کامنت ${c.voterName} روی «${c.title}» از لیست ${c.ownerName}`,
            before: { approved: r.approved === true, comment: (r.comment ?? "").slice(0, 120) },
            after: { approved: false },
          });
          setConfirm(null);
          setMsg("نقد مخفی شد ✔");
          setTick((t) => t + 1);
        })();
      },
    });
  };

  const restore = (r: FeedbackRow) => {
    const c = ctx(r);
    void (async () => {
      setBusyKey(r.movie_uid + "/" + r.movie_id + "/" + r.voter);
      const ok = await setFeedbackModeration(r.movie_uid, r.movie_id, r.voter, true);
      setBusyKey(null);
      if (!ok) {
        setMsg("بازگردانی ناموفق بود");
        return;
      }
      await logAudit({
        actor: me.id,
        actorName: me.name,
        action: "feedback-restore",
        target: `کامنت ${c.voterName} روی «${c.title}» از لیست ${c.ownerName}`,
        before: { approved: false },
        after: { approved: true },
      });
      setMsg("نقد بازگردانی شد ✔");
      setTick((t) => t + 1);
    })();
  };

  const tabCls = (on: boolean) =>
    `rounded-full px-3.5 py-1.5 text-[12px] transition ${
      on ? "bg-accent font-bold text-accent-ink" : "bg-card text-mute hover:text-ink"
    }`;

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">نقد و بازخوردها</h1>
      <p className="mt-1 text-[13px] text-mute">
        همهٔ رأی‌ها و کامنت‌های ثبت‌شده روی فیلم‌های اعضا. ادمین فقط «انتشار» را مدیریت می‌کند — متنِ نقد کاربران هرگز ویرایش نمی‌شود.
      </p>

      {/* سرچ + فیلترها */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
          <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجو در متن، نام نویسنده یا عنوان…"
            aria-label="جست‌وجو در بازخوردها"
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            dir="auto"
          />
        </div>
        {(
          [
            ["all", "همه"],
            ["pending", "در انتظار تأیید صاحب لیست"],
            ["published", "منتشرشده"],
            ["comments", "فقط کامنت‌ها"],
            ["votes", "فقط رأی‌ها"],
          ] as [KindF, string][]
        ).map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)} className={tabCls(kind === k)}>
            {l}
          </button>
        ))}
      </div>
      {msg && <p className="mt-2 text-[12px] text-success">{msg}</p>}

      {rows === null ? (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-mute">
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
          در حال خواندن بازخوردها…
        </p>
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><ChatCircleText size={34} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">بازخوردی این‌جا نیست</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            {q || kind !== "all" ? "با این فیلتر چیزی پیدا نشد." : "هنوز هیچ لایک یا کامنتی ثبت نشده است."}
          </p>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-2.5">
          {filtered.map((r) => {
            const c = ctx(r);
            const key = r.movie_uid + "/" + r.movie_id + "/" + r.voter;
            const busy = busyKey === key;
            const hidden = r.approved !== true;
            return (
              <article key={key} className={`rounded-2xl border p-3.5 ${hidden ? "border-danger/25 bg-danger/3" : "border-line bg-panel"}`}>
                <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <b className="text-ink" dir="auto">{c.title}</b>
                  <span className="text-faint">— لیست {c.ownerName}</span>
                  {r.vote === 1 && <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[10.5px] font-bold text-accent">👍 لایک</span>}
                  {r.vote === -1 && <span className="rounded-full bg-card px-2 py-0.5 text-[10.5px] font-bold text-faint">👎 دیس‌لایک</span>}
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${hidden ? "bg-danger/12 text-danger-soft" : "bg-success/12 text-success"}`}>
                    {hidden ? "مخفی" : "منتشرشده"}
                  </span>
                  <span className="ms-auto text-[10.5px] text-faint">{new Date(r.created_at).toLocaleString("fa-IR")}</span>
                </div>
                {r.comment && (
                  <p className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-card px-3 py-2 text-[12.5px] leading-6 text-mute" dir="auto">
                    {r.comment}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] text-faint">
                  نویسنده:{" "}
                  <button
                    onClick={() => (window.location.hash = `#/u/${encodeURIComponent(c.voterUid)}`)}
                    className="text-accent hover:underline"
                    dir="auto"
                  >
                    {c.voterName}
                  </button>
                  <span className="ms-auto flex gap-2">
                    {!hidden ? (
                      <button
                        onClick={() => hide(r)}
                        disabled={busy}
                        className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-warn transition hover:border-warn disabled:opacity-50"
                      >
                        <EyeSlash size={13} aria-hidden className="ph" /> مخفی‌کردن
                      </button>
                    ) : (
                      <button
                        onClick={() => restore(r)}
                        disabled={busy}
                        className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-success transition hover:border-success disabled:opacity-50"
                      >
                        <Eye size={13} aria-hidden className="ph" /> بازگردانی
                      </button>
                    )}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title ?? ""}
        message={confirm?.message ?? ""}
        confirmLabel="بله، مخفی شود"
        danger
        onConfirm={() => confirm?.run()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
