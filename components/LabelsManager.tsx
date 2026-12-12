"use client";

import { useEffect, useMemo, useState } from "react";
import ConfirmModal from "./ConfirmModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { faNum, DEFAULT_AGES, DEFAULT_GENRES, DEFAULT_ORIGINS, DEFAULT_TYPES, STATES } from "@/lib/constants";
import { deriveItems, emptyStore, loadStore, logActivity, saveStore, type AppUser } from "@/lib/storage";
import type { Item, Label, Store } from "@/lib/types";

/* پنج مجموعهٔ مدیریت‌پذیر (v5.0): کشور/دسته، نوع، نظر، ژانر، ردهٔ سنی */
type GroupKey = "origins" | "types" | "states" | "genres" | "ages";

const GROUPS: { key: GroupKey; title: string; hint: string; icon: string }[] = [
  { key: "origins", title: "کشورها (دستهٔ اصلی)", hint: "مثلاً: تایلندی، ترکی…", icon: "🌍" },
  { key: "types", title: "نوع‌ها (فرمت)", hint: "مثلاً: مستند، ریالیتی‌شو…", icon: "🎞" },
  { key: "states", title: "نظرهای شخصی", hint: "مثلاً: شاهکار، کش‌دار…", icon: "⭐️" },
  { key: "genres", title: "ژانرها", hint: "مثلاً: معمایی-جنایی، بقا…", icon: "🎭" },
  { key: "ages", title: "رده‌های سنی", hint: "مثلاً: مناسب بالای ۱۰ سال…", icon: "🔞" },
];

/* صفحهٔ «دسته‌بندی‌های من» — تنها جای مدیریت کامل گزینه‌ها.
   v5.0: نام گزینه‌های پیش‌فرض هم قابل تغییر است (حذف فقط برای گزینه‌های خود کاربر)؛
   گزینهٔ تازه را می‌توان از داخل خود دراپ‌داون‌ها هم با «＋» ساخت و این‌جا مدیریتش کرد. */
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
    g === "origins" ? store.origins
      : g === "types" ? store.types
      : g === "states" ? store.states ?? []
      : g === "genres" ? store.genres ?? []
      : store.ages ?? [];

  const defaultsOf = (g: GroupKey): Label[] =>
    g === "origins" ? DEFAULT_ORIGINS
      : g === "types" ? DEFAULT_TYPES
      : g === "states" ? STATES.map((s) => ({ key: s.key, fa: s.fa }))
      : g === "genres" ? DEFAULT_GENRES
      : DEFAULT_AGES;

  const fieldOf = (g: GroupKey) =>
    g === "origins" ? "origin" : g === "types" ? "type" : g === "states" ? "state" : g === "genres" ? "genre" : "age";

  /* چند عنوان از این گزینه استفاده می‌کنند؟ */
  const useCount = (g: GroupKey, key: string) => {
    const f = fieldOf(g);
    return items.filter((it) => it[f] === key).length;
  };

  const isDefaultKey = (g: GroupKey, key: string) => defaultsOf(g).some((l) => l.key === key);

  const dupName = (g: GroupKey, fa: string, exceptKey?: string) =>
    [...defaultsOf(g), ...customOf(g)].some((l) => l.fa === fa.trim() && l.key !== exceptKey);

  /* افزودن گزینهٔ سفارشی — کلید تصادفی تا با کلیدهای پیش‌فرض (مثل g-action دیتاست IMDb) برخورد نکند */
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
      tab === "origins" ? "o-" + rand
        : tab === "types" ? "t-" + rand
        : tab === "states" ? "cs-" + rand
        : tab === "genres" ? "g-" + rand
        : "a-" + rand;
    commit({ ...store, [tab]: [...customOf(tab), { key, fa }] } as Store);
    logActivity(
      tab === "origins" ? "add-origin" : tab === "types" ? "add-type" : tab === "states" ? "add-state" : tab === "genres" ? "add-genre" : "add-age",
      uid,
      me.name,
      fa
    );
    setNewFa("");
  };

  /* تغییر نام — هم گزینهٔ سفارشی و هم پیش‌فرض.
     برای پیش‌فرض: همان کلید با نام تازه در لیست سفارشی می‌نشیند و موقع ادغام جایگزین می‌شود؛
     کلید عوض نمی‌شود پس هیچ عنوانی از دست نمی‌رود */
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
    const list = customOf(tab);
    const exists = list.some((l) => l.key === r.key);
    const next = exists
      ? list.map((l) => (l.key === r.key ? { ...l, fa } : l))
      : [...list, { key: r.key, fa }];
    commit({ ...store, [tab]: next } as Store);
    logActivity("label-rename", uid, me.name, `«${r.fa}» → «${fa}»`);
    setRenaming(null);
  };

  /* حذف — فقط از لیست سفارشی. اگر گزینه، تغییرنامِ یک پیش‌فرض بود، نام پیش‌فرض برمی‌گردد؛
     اگر گزینهٔ مستقل سفارشی بود، از عنوان‌هایی که دارند برداشته می‌شود */
  const doDelete = () => {
    const d = deleting;
    if (!d) return;
    const wasDefault = isDefaultKey(tab, d.key);
    const patch: Partial<Omit<Item, "id">> =
      tab === "origins" ? { origin: "" }
        : tab === "types" ? { type: "" }
        : tab === "states" ? { state: "" }
        : tab === "genres" ? { genre: "" }
        : { age: "" };
    const affected = wasDefault ? [] : items.filter((it) => it[fieldOf(tab)] === d.key);
    let ns: Store = { ...store, [tab]: customOf(tab).filter((l) => l.key !== d.key) } as Store;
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
    logActivity(
      "label-delete",
      uid,
      me.name,
      wasDefault ? `بازگشت نام پیش‌فرض «${d.fa}»` : `حذف گزینهٔ «${d.fa}»`
    );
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
        گزینه‌های پنج فیلتر سایت — کشور، نوع، نظر، ژانر و ردهٔ سنی — از همین‌جا مدیریت می‌شوند:
        افزودن، تغییر نام و حذف. نام پیش‌فرض‌ها را هم می‌توانی عوض کنی؛ حذف فقط برای گزینه‌های خودت است.
        راه سریع‌تر: داخل خود منوها دکمهٔ «＋» هست که همان‌جا گزینهٔ تازه می‌سازد.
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
        {err && <p className="mt-2 text-[12.5px] text-danger">{err}</p>}
      </div>

      {/* گزینه‌های سفارشی (و تغییرنام‌های پیش‌فرض) */}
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
                      className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12px] text-mute transition hover:border-[#f87171] hover:text-danger"
                    >
                      {isDefaultKey(tab, l.key) ? "↩ بازگشت نام پیش‌فرض" : "🗑 حذف"}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* گزینه‌های پیش‌فرض — نامشان تغییرپذیر، حذف‌ناپذیر */}
      <div className="mt-6">
        <div className="mb-2 text-[12.5px] font-bold text-mute">پیش‌فرض‌های سایت (با «تغییر نام» بالای فهرست، قابل تغییرند)</div>
        <div className="flex flex-wrap gap-2">
          {defaultsOf(tab).map((l) => (
            <button
              key={l.key}
              onClick={() => { setRenaming({ key: l.key, fa: l.fa }); setRenameFa(l.fa); setErr(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              title="تغییر نام این گزینهٔ پیش‌فرض"
              className="cursor-pointer rounded-full border border-line bg-panel px-3.5 py-1.5 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
              dir="auto"
            >
              {l.fa}
            </button>
          ))}
        </div>
      </div>

      {/* مودال تأیید حذف */}
      <ConfirmModal
        open={!!deleting}
        title="حذف گزینه"
        message={
          deleting
            ? isDefaultKey(tab, deleting.key)
              ? `تغییر نام «${deleting.fa}» پس گرفته شود و نام پیش‌فرض برگردد؟`
              : `«${deleting.fa}» حذف شود؟` +
                (useCount(tab, deleting.key) > 0
                  ? ` ${faNum(useCount(tab, deleting.key))} عنوانی که این گزینه را دارند، آن را از دست می‌دهند.`
                  : "")
            : ""
        }
        confirmLabel={deleting && isDefaultKey(tab, deleting.key) ? "بازگشت نام" : "حذف کن"}
        danger={!deleting || !isDefaultKey(tab, deleting.key)}
        onConfirm={doDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
