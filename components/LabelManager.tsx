"use client";

import { Check, Eye, EyeSlash, PencilSimple, Plus, X } from "@phosphor-icons/react"; // v6.15 — فسفر

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/form";
import {
  labelHideId,
  loadStore,
  logActivity,
  mergedGroup,
  saveStore,
  withAddedLabel,
  withHiddenLabel,
  withRenamedLabel,
  type LabelGroup,
} from "@/lib/storage";
import type { Store } from "@/lib/types";

/* ============================================================================
   v6.15 — مدیر گزینه‌های فیلترها (در تنظیمات)
   چهار گروه: کشور (دستهٔ اصلی)، نوع، نظر من، ژانر — برای هر گزینه:
   - ویرایش نام (حتی گزینه‌های از پیش موجود؛ سازوکار mergeLabels با کلید یکسان)
   - حذف = پنهان‌سازی از فیلترها با hiddenLabels + امکان بازگردانی
   - افزودن گزینهٔ تازه
   همه‌چیز در استور همان کاربر ذخیره و بلافاصله در دیتابیس همگام می‌شود.
   ============================================================================ */

const GROUPS: { g: LabelGroup; title: string; hint: string; ph: string }[] = [
  { g: "origins", title: "کشور (دستهٔ اصلی)", hint: "دسته‌های اصلی مثل کره‌ای، هالیوودی، چینی و ژاپنی", ph: "کشور یا دستهٔ جدید…" },
  { g: "types", title: "نوع", hint: "سریال، مینی‌سریال، فیلم سینمایی، انیمه، نوجوانانه", ph: "نوع جدید…" },
  { g: "states", title: "نظر من", hint: "شش سطح نظر + نظرهای سفارشی خودت", ph: "نظر جدید…" },
  { g: "genres", title: "ژانر", hint: "ژانرهای کاتالوگ از IMDb + ژانرهای خودت", ph: "ژانر جدید…" },
];

const isCustomKey = (store: Store, g: LabelGroup, key: string) => {
  const list = g === "origins" ? store.origins : g === "types" ? store.types : g === "states" ? store.states ?? [] : store.genres ?? [];
  return list.some((l) => l.key === key);
};

export default function LabelManager({ uid, userName }: { uid: string; userName: string }) {
  const [store, setStore] = useState<Store | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // "group:key"
  const [draft, setDraft] = useState("");
  const [addDraft, setAddDraft] = useState<Record<string, string>>({});
  const [showHidden, setShowHidden] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => setStore(loadStore(uid)), [uid]);
  if (!store) return null;

  const commit = (fn: (s: Store) => Store) => {
    setStore((s) => {
      if (!s) return s;
      const ns = fn(s);
      saveStore(ns, uid);
      return ns;
    });
  };

  const hiddenIds = store.hiddenLabels ?? [];

  const startEdit = (g: LabelGroup, key: string, fa: string) => {
    setEditing(`${g}:${key}`);
    setDraft(fa);
    setMsg("");
  };

  const saveEdit = (g: LabelGroup, key: string) => {
    const fa = draft.trim();
    if (!fa) return;
    if (mergedGroup(store, g).some((l) => l.fa === fa && l.key !== key)) {
      setMsg("این نام از قبل در همین گروه هست.");
      return;
    }
    commit((s) => withRenamedLabel(s, g, key, fa));
    logActivity("rename-label", uid, userName, `${g}: ${fa}`);
    setEditing(null);
    setMsg("");
  };

  const addOne = (g: LabelGroup) => {
    const res = withAddedLabel(store, g, addDraft[g] ?? "");
    if (!res) {
      setMsg("این نام خالی است یا از قبل در همین گروه هست.");
      return;
    }
    commit(() => res.store);
    logActivity("add-label", uid, userName, `${g}: ${(addDraft[g] ?? "").trim()}`);
    setAddDraft((d) => ({ ...d, [g]: "" }));
    setMsg("");
  };

  return (
    <div className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-2">
      {GROUPS.map(({ g, title, hint, ph }) => {
        const labels = mergedGroup(store, g);
        const visible = labels.filter((l) => !hiddenIds.includes(labelHideId(g, l.key)));
        const hidden = labels.filter((l) => hiddenIds.includes(labelHideId(g, l.key)));
        return (
          <div key={g} className="rounded-2xl border border-line bg-card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[13.5px] font-extrabold">{title}</h3>
              <span className="text-[11px] text-faint">{visible.length} گزینه</span>
            </div>
            <p className="mt-0.5 text-[11px] leading-5 text-faint">{hint}</p>

            {/* فهرست گزینه‌ها */}
            <div className="mt-2.5 flex flex-col gap-1">
              {visible.map((l) => {
                const id = `${g}:${l.key}`;
                if (editing === id) {
                  return (
                    <div key={l.key} className="flex items-center gap-1.5">
                      <Input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit(g, l.key);
                          if (e.key === "Escape") setEditing(null);
                        }}
                        autoFocus
                        dir="auto"
                        className="py-1.5 text-[13px]"
                      />
                      <button
                        onClick={() => saveEdit(g, l.key)}
                        className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-ink transition hover:brightness-110"
                        aria-label="ذخیرهٔ نام"
                        title="ذخیره"
                      >
                        <Check size={15} aria-hidden className="ph" />
                      </button>
                      <button
                        onClick={() => setEditing(null)}
                        className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-mute transition hover:border-danger hover:text-danger"
                        aria-label="انصراف"
                        title="انصراف"
                      >
                        <X size={15} aria-hidden className="ph" />
                      </button>
                    </div>
                  );
                }
                return (
                  <div
                    key={l.key}
                    className="group/row flex items-center gap-1.5 rounded-xl px-1.5 py-1 transition hover:bg-panel"
                  >
                    <span className="min-w-0 flex-1 truncate text-[13px]" dir="auto">
                      {l.fa}
                      {!isCustomKey(store, g, l.key) && (
                        <span className="ms-1.5 rounded-full bg-panel px-1.5 py-px text-[10px] text-faint">از پیش</span>
                      )}
                    </span>
                    <button
                      onClick={() => startEdit(g, l.key, l.fa)}
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-faint opacity-0 transition hover:bg-panel hover:text-ink group-hover/row:opacity-100 focus-visible:opacity-100"
                      aria-label={`ویرایش نام ${l.fa}`}
                      title="ویرایش نام"
                    >
                      <PencilSimple size={14} aria-hidden className="ph" />
                    </button>
                    <button
                      onClick={() => {
                        commit((s) => withHiddenLabel(s, g, l.key, true));
                        logActivity("hide-label", uid, userName, `${g}: ${l.fa}`);
                      }}
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-faint opacity-0 transition hover:bg-panel hover:text-danger group-hover/row:opacity-100 focus-visible:opacity-100"
                      aria-label={`حذف ${l.fa} از فیلترها`}
                      title="حذف از فیلترها (قابل بازگردانی)"
                    >
                      <EyeSlash size={14} aria-hidden className="ph" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* افزودن */}
            <div className="mt-2.5 flex items-center gap-1.5">
              <Input
                value={addDraft[g] ?? ""}
                onChange={(e) => setAddDraft((d) => ({ ...d, [g]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addOne(g);
                }}
                placeholder={ph}
                dir="auto"
                className="py-1.5 text-[13px]"
              />
              <button
                onClick={() => addOne(g)}
                className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-mute transition hover:border-accent hover:text-accent"
                aria-label={`افزودن به ${title}`}
                title="افزودن"
              >
                <Plus size={15} aria-hidden className="ph" />
              </button>
            </div>

            {/* حذف‌شده‌ها — باز شدنی */}
            {hidden.length > 0 && (
              <div className="mt-2">
                <button
                  onClick={() => setShowHidden((v) => (v === g ? null : g))}
                  className="flex items-center gap-1.5 text-[11.5px] text-faint transition hover:text-mute"
                >
                  <EyeSlash size={13} aria-hidden className="ph" />
                  حذف‌شده‌ها ({hidden.length}) — بازگردانی
                </button>
                {showHidden === g && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {hidden.map((l) => (
                      <button
                        key={l.key}
                        onClick={() => {
                          commit((s) => withHiddenLabel(s, g, l.key, false));
                          logActivity("restore-label", uid, userName, `${g}: ${l.fa}`);
                        }}
                        className="flex items-center gap-1 rounded-full border border-dashed border-line px-2.5 py-1 text-[11.5px] text-mute transition hover:border-success hover:text-success"
                        title="بازگرداندن این گزینه"
                      >
                        <Eye size={12} aria-hidden className="ph" />
                        {l.fa}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {msg && <p className="min-[760px]:col-span-2 text-[12px] text-warn">{msg}</p>}
      <p className="min-[760px]:col-span-2 text-[11.5px] leading-6 text-faint">
        تغییرها فقط روی فیلترهای لیست خودت اعمال می‌شود؛ فیلترهای بقیهٔ اعضا دست‌نخورده می‌ماند. گزینه‌های حذف‌شده
        از دیتای عنوان‌ها پاک نمی‌شوند — فقط از فهرست فیلتر پنهان می‌شوند و هر وقت بخواهی برمی‌گردند.
      </p>
    </div>
  );
}
