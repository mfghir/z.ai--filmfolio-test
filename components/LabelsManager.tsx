"use client";

import { useEffect, useMemo, useState } from "react";
import ConfirmModal from "./ConfirmModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { faNum, DEFAULT_ORIGINS, DEFAULT_TYPES, STATES } from "@/lib/constants";
import { deriveItems, emptyStore, loadStore, logActivity, saveStore, type AppUser } from "@/lib/storage";
import type { Item, Label, Store } from "@/lib/types";

/* گروه‌های مدیریت‌پذیر */
type GroupKey = "origins" | "types" | "states";

const GROUPS: { key: GroupKey; title: string; hint: string; icon: string }[] = [
  { key: "origins", title: "دسته‌های اصلی", hint: "مثلاً: تایلندی، ترکی…", icon: "🌍" },
  { key: "types", title: "نوع‌ها (فرمت)", hint: "مثلاً: مستند، ریالیتی‌شو…", icon: "🎞" },
  { key: "states", title: "نظرهای شخصی", hint: "مثلاً: شاهکار، کش‌دار…", icon: "⭐️" },
];

/* صفحهٔ «دسته‌بندی‌های من» (v4.8) — تنها جای افزودن/ویرایش/حذف گزینه‌های
   دسته، نوع و نظر شخصی. گزینه‌های پیش‌فرض فقط نمایش داده می‌شوند و قابل حذف نیستند. */
export default function LabelsManager({ me }: { me: AppUser }) {
  const uid = me.id;
  const [store, setStore] = useState<Store>(emptyStore);
  useEffect(() => {
    setStore(loadStore(uid));
  }, [uid]);
  const commit = (ns: Store) => {
    setStore(ns);
    saveStore(ns, uid);
  };

  const [tab, setTab] = useState<GroupKey>("origins");
  const [newFa, setNewFa] = useState("");
  const [err, setErr] = useState("");
  const [renaming, setRenaming] = useState<{ key: string; fa: string } | null>(null);
  const [renameFa, setRenameFa] = useState("");
  const [deleting, setDeleting] = useState<Label | null>(null);

  const items = useMemo(() => deriveItems(store), [store]);
  const customOf = (g: GroupKey): Label[] =>
    g === "origins" ? store.origins : g === "types" ? store.types : store.states ?? [];
  const defaultsOf = (g: GroupKey): Label[] =>
    g === "origins" ? DEFAULT_ORIGINS : g === "types" ? DEFAULT_TYPES : STATES.map((s) => ({ key: s.key, fa: s.fa }));
  const fieldOf = (g: GroupKey) => (g === "origins" ? "origin" : g === "types" ? "type" : "state");

  /* چند عنوان از این گزینه استفاده می‌کنند؟ */
  const useCount = (g: GroupKey, key: string) => {
    const f = fieldOf(g);
    return items.filter((it) => it[f] === key).length;
  };

  const dupName = (g: GroupKey, fa: string, exceptKey?: string) =>
    [...defaultsOf(g), ...customOf(g)].some((l) => l.fa === fa.trim() && l.key !== exceptKey);

  /* افزودن گزینهٔ سفارشی — کلید مثل قبل ساخته می‌شود تا داده‌های قدیمی سازگار بمانند */
  const addLabel = () => {
    const fa = newFa.trim();
    setErr("");
    if (!fa) return;
    if (fa.length > 24) {
      setErr("نام گزینه حداکثر ۲۴ کاراکتر است");
      return;
    }
    if (dupName(tab, fa)) {
      setErr("گزینه‌ای با همین نام از قبل داری");
      return;
    }
    const rand = Math.random().toString(36).slice(2, 8);
    const key =
      tab === "states" ? "cs-" + rand : (tab === "origins" ? "o-" : "t-") + fa.slice(0, 12) + "-" + rand;
    if (tab === "origins") commit({ ...store, origins: [...store.origins, { key, fa }] });
    else if (tab === "types") commit({ ...store, types: [...store.types, { key, fa }] });
    else commit({ ...store, states: [...(store.states ?? []), { key, fa }] });
    logActivity(
      tab === "origins" ? "add-origin" : tab === "types" ? "add-type" : "add-state",
      uid,
      me.name,
      fa
    );
    setNewFa("");
  };

  /* تغییر نام گزینهٔ سفارشی — کلید عوض نمی‌شود؛ همهٔ عنوان‌هایی که دارند خودکار نام تازه را نشان می‌دهند */
  const saveRename = () => {
    const r = renaming;
    const fa = renameFa.trim();
    setErr("");
    if (!r || !fa) return;
    if (fa.length > 24) {
      setErr("نام گزینه حداکثر ۲۴ کاراکتر است");
      return;
    }
    if (dupName(tab, fa, r.key)) {
      setErr("گزینه‌ای با همین نام از قبل داری");
      return;
    }
    const upd = (list: Label[]) => list.map((l) => (l.key === r.key ? { ...l, fa } : l));
    if (tab === "origins") commit({ ...store, origins: upd(store.origins) });
    else if (tab === "types") commit({ ...store, types: upd(store.types) });
    else commit({ ...store, states: upd(store.states ?? []) });
    logActivity("edit", uid, me.name, `تغییر نام گزینه به «${fa}»`);
    setRenaming(null);
  };

  /* حذف گزینهٔ سفارشی — عنوان‌هایی که آن را دارند، این دسته/نوع/نظر ازشان برداشته می‌شود */
  const doDelete = () => {
    const d = deleting;
    if (!d) return;
    const f = fieldOf(tab);
    const patch: Partial<Omit<Item, "id">> =
      tab === "origins" ? { origin: "" } : tab === "types" ? { type: "" } : { state: "" };
    const affected = items.filter((it) => it[f] === d.key);
    let ns: Store = { ...store };
    if (tab === "origins") ns.origins = ns.origins.filter((l) => l.key !== d.key);
    else if (tab === "types") ns.types = ns.types.filter((l) => l.key !== d.key);
    else ns.states = (ns.states ?? []).filter((l) => l.key !== d.key);
    if (affected.length) {
      const edits = { ...ns.edits };
      const added = ns.added.map((a) => ({ ...a }));
      for (const it of affected) {
        const i = added.findIndex((a) => a.id === it.id);
        if (i >= 0) added[i] = { ...added[i], ...patch };
        else edits[it.id] = { ...(edits[it.id] ?? {}), ...patch };
      }
      ns = { ...ns, edits, added };
    }
    commit(ns);
    logActivity("edit", uid, me.name, `حذف گزینهٔ «${d.fa}»`);
    setDeleting(null);
  };

  const tabCls = (on: boolean) =>
    `rounded-xl px-4 py-2 text-[13px] font-bold transition ${
      on ? "bg-accent text-accent-ink" : "border border-line bg-panel text-mute hover:text-ink"
    }`;

  const rowCls = "flex items-center gap-2.5 rounded-xl border border-line bg-panel px-3.5 py-2.5";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[clamp(1.25rem,4.5vw,1.7rem)] font-extrabold leading-relaxed">دسته‌بندی‌های من</h1>
      <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
        گزینه‌های فیلترها و مودال «افزودن عنوان» از همین‌جا مدیریت می‌شوند — افزودن، تغییر نام و حذف.
        گزینه‌های پیش‌فرض سایت ثابت‌اند؛ گزینه‌های خودت را همین‌جا بساز.
      </p>

      {/* تب گروه‌ها */}
      <div className="mt-4 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <button key={g.key} onClick={() => { setTab(g.key); setErr(""); }} className={tabCls(tab === g.key)}>
            <span aria-hidden className="me-1">{g.icon}</span>
            {g.title}
            <b className="ms-1.5 text-[11px] opacity-80">{faNum(customOf(g.key).length)}</b>
          </button>
        ))}
      </div>

      {/* افزودن */}
      <div className="mt-5 rounded-2xl border border-line bg-panel p-4">
        <div className="text-[13px] font-bold text-ink">افزودن به «{GROUPS.find((g) => g.key === tab)!.title}»</div>
        <div className="mt-2.5 flex gap-2">
          <Input
            dir="auto"
            value={newFa}
            maxLength={24}
            onChange={(e) => setNewFa(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLabel(); } }}
            placeholder={GROUPS.find((g) => g.key === tab)!.hint}
            className="flex-1"
          />
          <Button onClick={addLabel} disabled={!newFa.trim()}>
            ＋ افزودن
          </Button>
        </div>
        {err && <p className="mt-2 text-[12.5px] text-[#f87171]">{err}</p>}
      </div>

      {/* گزینه‌های سفارشی */}
      <div className="mt-5">
        <div className="mb-2 text-[12.5px] font-bold text-mute">گزینه‌های من ({faNum(customOf(tab).length)})</div>
        {customOf(tab).length === 0 && (
          <div className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-[13px] leading-7 text-mute">
            هنوز گزینه‌ای نساخته‌ای — با فرم بالا اولین «{GROUPS.find((g) => g.key === tab)!.title}» خودت را بساز.
          </div>
        )}
        <div className="flex flex-col gap-2">
          {customOf(tab).map((l) => {
            const n = useCount(tab, l.key);
            const isRenaming = renaming?.key === l.key;
            return (
              <div key={l.key} className={rowCls}>
                {isRenaming ? (
                  <>
                    <Input
                      autoFocus
                      dir="auto"
                      value={renameFa}
                      maxLength={24}
                      onChange={(e) => setRenameFa(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveRename(); } }}
                      className="h-9 flex-1 py-1.5 text-[13px]"
                    />
                    <Button size="sm" onClick={saveRename}>ذخیره</Button>
                    <Button size="sm" variant="outline" onClick={() => setRenaming(null)}>انصراف</Button>
                  </>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-ink" dir="auto">{l.fa}</span>
                    {n > 0 && (
                      <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] text-faint">
                        {faNum(n)} عنوان
                      </span>
                    )}
                    <button
                      onClick={() => { setRenaming({ key: l.key, fa: l.fa }); setRenameFa(l.fa); setErr(""); }}
                      className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12px] text-mute transition hover:border-accent hover:text-ink"
                    >
                      ✏️ تغییر نام
                    </button>
                    <button
                      onClick={() => setDeleting(l)}
                      className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12px] text-mute transition hover:border-[#f87171] hover:text-[#f87171]"
                    >
                      🗑 حذف
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* گزینه‌های پیش‌فرض — فقط نمایش */}
      <div className="mt-6">
        <div className="mb-2 text-[12.5px] font-bold text-mute">پیش‌فرض‌های سایت (قابل تغییر نیستند)</div>
        <div className="flex flex-wrap gap-2">
          {defaultsOf(tab).map((l) => (
            <span key={l.key} className="rounded-full border border-line bg-panel px-3.5 py-1.5 text-[12.5px] text-mute" dir="auto">
              {l.fa}
            </span>
          ))}
        </div>
      </div>

      {/* مودال تأیید حذف */}
      <ConfirmModal
        open={!!deleting}
        title="حذف گزینه"
        message={
          deleting
            ? `«${deleting.fa}» حذف شود؟` +
              (useCount(tab, deleting.key) > 0
                ? ` ${faNum(useCount(tab, deleting.key))} عنوانی که این گزینه را دارند، آن را از دست می‌دهند (بدون ${tab === "origins" ? "دسته" : tab === "types" ? "نوع" : "نظر"} می‌شوند).`
                : "")
            : ""
        }
        confirmLabel="حذف کن"
        danger
        onConfirm={doDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
