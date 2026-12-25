"use client";

import { MagnifyingGlass, EyeSlash, Eye, Cards, LockSimple } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import { faNum } from "@/lib/constants";
import { fetchAllListsAdmin, logAudit, setListHiddenRow, type AdminList } from "@/lib/admin";
import type { AppUser } from "@/lib/storage";

/* ============================================================================
   لیست‌های اعضا (v6.19 — صفحهٔ تازه؛ §۴٫۵ spec پنل ادمین)
   همهٔ لیست‌های موضوعی اعضا (RLS ادمین: lists_admin_read) با وضعیت انتشار.
   · لیست خصوصی: فقط متادیتا — محتوایش ماسک می‌شود (گردش‌کار مجازِ رسیدگی)
   · مخفی‌کردن/بازگردانی لیست گزارش‌شده با ثبت دلیل در حسابرسی
   ============================================================================ */

export default function AdminLists({ me }: { me: AppUser }) {
  const [lists, setLists] = useState<AdminList[] | null>(null);
  const [q, setQ] = useState("");
  const [visF, setVisF] = useState<"all" | "public" | "followers" | "link" | "private">("all");
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [tick, setTick] = useState(0);

  const reload = () => {
    void (async () => setLists(await fetchAllListsAdmin()))();
  };
  useEffect(reload, [tick]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (lists ?? []).filter((l) => {
      if (visF !== "all" && l.visibility !== visF) return false;
      if (hiddenOnly && !l.hidden) return false;
      if (!query) return true;
      return (
        l.title.toLowerCase().includes(query) ||
        (l.ownerName ?? "").toLowerCase().includes(query)
      );
    });
  }, [lists, q, visF, hiddenOnly]);

  const setHidden = (l: AdminList, hidden: boolean) => {
    void (async () => {
      setBusyId(l.id);
      const ok = await setListHiddenRow(l.id, hidden);
      setBusyId(null);
      if (!ok) {
        setMsg("ثبت وضعیت ناموفق بود — مهاجرت v6.19 (سیاست lists_admin_update) اجرا شده است؟");
        return;
      }
      await logAudit({
        actor: me.id,
        actorName: me.name,
        action: hidden ? "list-hide" : "list-restore",
        target: `لیست «${l.title}» از ${l.ownerName ?? "عضو"} (${l.id.slice(0, 8)}…)`,
        before: { hidden: !hidden, visibility: l.visibility },
        after: { hidden, visibility: l.visibility },
      });
      setMsg(hidden ? "لیست از نمایش عمومی مخفی شد ✔" : "لیست بازگردانی شد ✔");
      setTick((t) => t + 1);
    })();
  };

  const visFa: Record<string, string> = { public: "عمومی", followers: "فالوها", link: "با لینک", private: "خصوصی" };
  const visCls: Record<string, string> = {
    public: "bg-success/12 text-success",
    followers: "bg-accent/12 text-accent",
    link: "bg-warn/12 text-warn",
    private: "bg-card text-faint",
  };

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-[clamp(1.35rem,4.5vw,1.9rem)] font-extrabold leading-relaxed">لیست‌های اعضا</h1>
      <p className="mt-1 text-[13px] text-mute">
        همهٔ لیست‌های موضوعی برای رسیدگی. محتوای لیست خصوصی ماسک است — فقط در گردش‌کار گزارشِ مستند باز می‌شود.
      </p>

      {/* سرچ + فیلتر */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
          <MagnifyingGlass size={15} aria-hidden className="ph text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجو در عنوان لیست یا نام صاحب…"
            aria-label="جست‌وجوی لیست"
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none"
            dir="auto"
          />
        </div>
        <select
          value={visF}
          onChange={(e) => setVisF(e.target.value as typeof visF)}
          className="cursor-pointer rounded-lg border border-line bg-card px-2.5 py-2 text-[12.5px] text-mute"
          aria-label="فیلتر حالت انتشار"
        >
          <option value="all">همهٔ حالت‌ها</option>
          <option value="public">عمومی</option>
          <option value="followers">فالوها</option>
          <option value="link">با لینک</option>
          <option value="private">خصوصی</option>
        </select>
        <button
          onClick={() => setHiddenOnly((v) => !v)}
          aria-pressed={hiddenOnly}
          className={`rounded-full px-3.5 py-1.5 text-[12px] transition ${
            hiddenOnly ? "bg-danger font-bold text-danger-ink" : "bg-card text-mute hover:text-ink"
          }`}
        >
          فقط مخفی‌شده‌ها
        </button>
      </div>
      {msg && <p className="mt-2 text-[12px] text-success">{msg}</p>}

      {lists === null ? (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-mute">
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
          در حال خواندن لیست‌ها…
        </p>
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><Cards size={34} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">لیستی این‌جا نیست</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            {q || visF !== "all" || hiddenOnly ? "با این فیلترها لیستی پیدا نشد." : "هنوز هیچ لیستی ساخته نشده است."}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line" style={{ WebkitOverflowScrolling: "touch" }}>
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead>
              <tr className="bg-card text-mute">
                <th className="px-3.5 py-3 text-right font-bold">لیست</th>
                <th className="px-3.5 py-3 text-right font-bold">صاحب</th>
                <th className="px-3.5 py-3 text-center font-bold">حالت</th>
                <th className="px-3.5 py-3 text-center font-bold">عنوان‌ها</th>
                <th className="px-3.5 py-3 text-center font-bold">وضعیت</th>
                <th className="px-3.5 py-3 text-center font-bold">اقدام</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className={`border-t border-line/70 ${l.hidden ? "opacity-60" : ""}`}>
                  <td className="px-3.5 py-3">
                    <b className="block truncate" dir="auto">{l.title}</b>
                    {l.description && (
                      <span className="mt-0.5 line-clamp-1 block max-w-[320px] text-[11px] text-faint" dir="auto">
                        {l.description}
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-3 text-mute">
                    <button
                      onClick={() => (window.location.hash = `#/u/${encodeURIComponent(l.owner)}`)}
                      className="text-accent hover:underline"
                      dir="auto"
                    >
                      {l.ownerName ?? "عضو"}
                    </button>
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${visCls[l.visibility]}`}>
                      {l.visibility === "private" && <LockSimple size={11} aria-hidden className="ph" />}
                      {visFa[l.visibility]}
                    </span>
                  </td>
                  <td className="px-3.5 py-3 text-center text-mute">
                    {l.privateMasked ? <span className="text-faint">ماسک</span> : faNum(l.items.length)}
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    {l.hidden ? (
                      <span className="rounded-full bg-danger/12 px-2 py-0.5 text-[10.5px] font-bold text-danger-soft">مخفی</span>
                    ) : (
                      <span className="rounded-full bg-success/12 px-2 py-0.5 text-[10.5px] font-bold text-success">نمایش</span>
                    )}
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {!l.privateMasked && (l.visibility === "public" || l.visibility === "link") && (
                        <a
                          href={`/lists?l=${encodeURIComponent(l.id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-mute transition hover:border-accent/60 hover:text-accent"
                        >
                          دیدن
                        </a>
                      )}
                      {!l.hidden ? (
                        <button
                          onClick={() => setHidden(l, true)}
                          disabled={busyId === l.id}
                          className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-warn transition hover:border-warn disabled:opacity-50"
                        >
                          <EyeSlash size={13} aria-hidden className="ph" /> مخفی
                        </button>
                      ) : (
                        <button
                          onClick={() => setHidden(l, false)}
                          disabled={busyId === l.id}
                          className="rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-success transition hover:border-success disabled:opacity-50"
                        >
                          <Eye size={13} aria-hidden className="ph" /> بازگردانی
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
