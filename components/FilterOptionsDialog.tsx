"use client";

import { Check, Eye, EyeSlash, PencilSimple, Plus, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useState } from "react";
import { Input } from "@/components/ui/form";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  labelHideId,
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
   v6.16 — مودال مدیریت گزینه‌های یک فیلتر، بازشده مستقیم از داخل خود دراپ‌داون
   (ردیف «ویرایش و حذف گزینه‌ها…» در انتهای منو). برای هر گزینه:
   - تغییر نام (حتی گزینه‌های از پیش موجود — سازوکار mergeLabels با کلید یکسان)
   - حذف از فیلترها = پنهان‌سازی با hiddenLabels (دادهٔ اصلی دست‌نخورده می‌ماند)
   - بازگردانی گزینه‌های حذف‌شده
   - افزودن گزینهٔ تازه
   همان سازوکار مدیر کامل گزینه‌ها در تنظیمات است؛ فقط برای یک گروه.
   ============================================================================ */

const GROUP_META: Record<LabelGroup, { title: string; ph: string }> = {
  origins: { title: "کشور (دستهٔ اصلی)", ph: "کشور یا دستهٔ جدید…" },
  types: { title: "نوع", ph: "نوع جدید…" },
  states: { title: "نظر من", ph: "نظر جدید…" },
  genres: { title: "ژانر", ph: "ژانر جدید…" },
};

const isCustomKey = (store: Store, g: LabelGroup, key: string) => {
  const list = g === "origins" ? store.origins : g === "types" ? store.types : g === "states" ? store.states ?? [] : store.genres ?? [];
  return list.some((l) => l.key === key);
};

export default function FilterOptionsDialog({
  group,
  store,
  uid,
  userName,
  onClose,
  onChange,
}: {
  group: LabelGroup;
  store: Store;
  uid: string;
  userName: string;
  onClose: () => void;
  onChange: (ns: Store) => void; // کِش محلی صفحه (استور صفحهٔ لیست) هم تازه شود
}) {
  const [editing, setEditing] = useState<string | null>(null); // کلید گزینه در حال ویرایش
  const [draft, setDraft] = useState("");
  const [addDraft, setAddDraft] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [msg, setMsg] = useState("");

  const meta = GROUP_META[group];
  const labels = mergedGroup(store, group);
  const hiddenIds = store.hiddenLabels ?? [];
  const visible = labels.filter((l) => !hiddenIds.includes(labelHideId(group, l.key)));
  const hidden = labels.filter((l) => hiddenIds.includes(labelHideId(group, l.key)));

  const commit = (fn: (s: Store) => Store) => {
    const ns = fn(store);
    saveStore(ns, uid);
    onChange(ns);
    return ns;
  };

  const saveEdit = (key: string) => {
    const fa = draft.trim();
    if (!fa) return;
    if (labels.some((l) => l.fa === fa && l.key !== key)) {
      setMsg("این نام از قبل در همین گروه هست.");
      return;
    }
    commit((s) => withRenamedLabel(s, group, key, fa));
    logActivity("label-rename", uid, userName, `${group}: ${fa}`);
    setEditing(null);
    setMsg("");
  };

  const addOne = () => {
    const res = withAddedLabel(store, group, addDraft);
    if (!res) {
      setMsg("این نام خالی است یا از قبل در همین گروه هست.");
      return;
    }
    commit(() => res.store);
    logActivity("add-label", uid, userName, `${group}: ${addDraft.trim()}`);
    setAddDraft("");
    setMsg("");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(94vw,520px)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="min-w-0" dir="auto">
              گزینه‌های فیلتر «{meta.title}»
            </DialogTitle>
            <p className="mt-1 text-[12px] leading-6 text-mute">
              نام هر گزینه را عوض کن، از فهرست فیلتر حذفش کن یا گزینهٔ تازه اضافه کن — فقط روی فیلترهای لیست خودت اعمال می‌شود.
            </p>
          </div>
          <DialogCloseX onClose={onClose} />
        </div>

        {/* فهرست گزینه‌ها */}
        <div className="mt-3.5 flex max-h-[42dvh] flex-col gap-0.5 overflow-y-auto thin-scroll pe-1">
          {visible.map((l) =>
            editing === l.key ? (
              <div key={l.key} className="flex items-center gap-1.5">
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveEdit(l.key);
                    if (e.key === "Escape") setEditing(null);
                  }}
                  autoFocus
                  dir="auto"
                  className="py-1.5 text-[13px]"
                />
                <button
                  onClick={() => saveEdit(l.key)}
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
            ) : (
              <div key={l.key} className="group/row flex items-center gap-1.5 rounded-xl px-1.5 py-1 transition hover:bg-card">
                <span className="min-w-0 flex-1 truncate text-[13px]" dir="auto">
                  {l.fa}
                  {!isCustomKey(store, group, l.key) && (
                    <span className="ms-1.5 rounded-full bg-card px-1.5 py-px text-[10px] text-faint">از پیش</span>
                  )}
                </span>
                <button
                  onClick={() => {
                    setEditing(l.key);
                    setDraft(l.fa);
                    setMsg("");
                  }}
                  className="grid size-7 shrink-0 place-items-center rounded-lg text-faint transition hover:bg-card hover:text-ink sm:opacity-0 sm:group-hover/row:opacity-100 sm:focus-visible:opacity-100"
                  aria-label={`ویرایش نام ${l.fa}`}
                  title="ویرایش نام"
                >
                  <PencilSimple size={14} aria-hidden className="ph" />
                </button>
                <button
                  onClick={() => {
                    commit((s) => withHiddenLabel(s, group, l.key, true));
                    logActivity("label-delete", uid, userName, `${group}: ${l.fa}`);
                  }}
                  className="grid size-7 shrink-0 place-items-center rounded-lg text-faint transition hover:bg-card hover:text-danger sm:opacity-0 sm:group-hover/row:opacity-100 sm:focus-visible:opacity-100"
                  aria-label={`حذف ${l.fa} از فیلترها`}
                  title="حذف از فیلترها (قابل بازگردانی)"
                >
                  <EyeSlash size={14} aria-hidden className="ph" />
                </button>
              </div>
            )
          )}
        </div>

        {/* افزودن گزینهٔ تازه */}
        <div className="mt-3 flex items-center gap-1.5">
          <Input
            value={addDraft}
            onChange={(e) => setAddDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addOne();
            }}
            placeholder={meta.ph}
            dir="auto"
            className="py-1.5 text-[13px]"
          />
          <button
            onClick={addOne}
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-mute transition hover:border-accent hover:text-accent"
            aria-label={`افزودن به ${meta.title}`}
            title="افزودن"
          >
            <Plus size={15} aria-hidden className="ph" />
          </button>
        </div>

        {/* حذف‌شده‌ها — باز شدنی */}
        {hidden.length > 0 && (
          <div className="mt-2.5">
            <button
              onClick={() => setShowHidden((v) => !v)}
              className="flex items-center gap-1.5 text-[11.5px] text-faint transition hover:text-mute"
            >
              <EyeSlash size={13} aria-hidden className="ph" />
              حذف‌شده‌ها ({hidden.length}) — بازگردانی
            </button>
            {showHidden && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {hidden.map((l) => (
                  <button
                    key={l.key}
                    onClick={() => {
                      commit((s) => withHiddenLabel(s, group, l.key, false));
                      logActivity("restore-label", uid, userName, `${group}: ${l.fa}`);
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

        {msg && <p className="mt-2 text-[12px] text-warn">{msg}</p>}
        <p className="mt-2 text-[11.5px] leading-6 text-faint">
          گزینه‌های حذف‌شده از دیتای عنوان‌ها پاک نمی‌شوند — فقط از فهرست فیلتر پنهان می‌شوند و هر وقت بخواهی برمی‌گردند.
        </p>
      </DialogContent>
    </Dialog>
  );
}
