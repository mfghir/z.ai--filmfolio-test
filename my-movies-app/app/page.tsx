"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AddDialog, { type FormResult } from "@/components/AddDialog";
import DetailDialog from "@/components/DetailDialog";
import MovieCard from "@/components/MovieCard";
import { faNum, STATES, originFa, ORIGIN_COLORS } from "@/lib/constants";
import {
  allOrigins,
  allTypes,
  deriveItems,
  emptyStore,
  loadStore,
  saveStore,
} from "@/lib/storage";
import type { Filter, Item, Store } from "@/lib/types";

export default function Home() {
  const [store, setStore] = useState<Store>(emptyStore);
  const [filter, setFilter] = useState<Filter>({
    origin: "all",
    type: "all",
    state: "all",
    q: "",
    sort: "alpha",
  });
  const [dialogItem, setDialogItem] = useState<Item | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const [pick, setPick] = useState<Item | null>(null);
  const [detailItem, setDetailItem] = useState<Item | null>(null);
  const gridTop = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* بارگذاری از localStorage فقط در سمت کلاینت */
  useEffect(() => {
    setStore(loadStore());
  }, []);

  const say = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };

  const items = useMemo(() => deriveItems(store), [store]);
  const origins = useMemo(() => allOrigins(store), [store]);
  const types = useMemo(() => allTypes(store), [store]);

  const countBy = (fn: (it: Item) => boolean) =>
    faNum(items.filter(fn).length);

  const visible = useMemo(() => {
    let list = items.filter(
      (it) =>
        (filter.origin === "all" || it.origin === filter.origin) &&
        (filter.type === "all" || it.type === filter.type) &&
        (filter.state === "all" ||
          (filter.state === "none" ? it.state === "" : it.state === filter.state))
    );
    const q = filter.q.trim().toLowerCase();
    if (q) list = list.filter((it) => it.t.toLowerCase().includes(q));
    if (filter.sort === "alpha")
      list = [...list].sort((a, b) => a.t.localeCompare(b.t, "en"));
    else if (filter.sort === "year")
      list = [...list].sort(
        (a, b) => (b.year ?? -1) - (a.year ?? -1) || a.t.localeCompare(b.t, "en")
      );
    return list; // "added": ترتیب افزودن (جدیدها آخر)
  }, [items, filter]);

  const setF = (patch: Partial<Filter>) => setFilter((f) => ({ ...f, ...patch }));

  /* ---------- CRUD ---------- */
  const upsert = (data: FormResult, isNew: boolean, targetId?: string) => {
    setStore((s) => {
      const ns: Store = {
        ...s,
        added: [...s.added],
        edits: { ...s.edits },
        removed: [...s.removed],
      };
      if (isNew) {
        ns.added.push({
          ...data,
          id: "u-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        });
      } else if (targetId) {
        if (targetId.startsWith("u-")) {
          ns.added = ns.added.map((it) =>
            it.id === targetId ? { ...it, ...data } : it
          );
        } else {
          ns.edits[targetId] = { ...ns.edits[targetId], ...data };
        }
      }
      return ns;
    });
    saveStoreWrapper();
  };

  // ذخیره پس از به‌روزرسانی state
  const saveStoreWrapper = () => {
    setTimeout(() => {
      setStore((s) => {
        const ok = saveStore(s);
        if (!ok)
          say("حجم داده از حافظهٔ مرورگر گذشت — با «خروجی JSON» بکاپ بگیر");
        return s;
      });
    }, 0);
  };

  const openNew = () => {
    setDialogItem(null);
    setDialogOpen(true);
  };

  const openEdit = (it: Item) => {
    setDialogItem(it);
    setDialogOpen(true);
  };

  const handleSubmit = (data: FormResult, isNew: boolean) => {
    const targetId = dialogItem?.id;
    upsert(data, isNew, targetId);
    say(isNew ? "اضافه شد ✔" : "ویرایش شد ✔");
    if (isNew) {
      setF({ origin: data.origin, type: "all", state: "all", q: "", sort: "added" });
      // کارت جدید در انتهای لیست → اسکرول + هایلایت
      setTimeout(() => {
        const cards = document.querySelectorAll("[data-card]");
        const last = cards[cards.length - 1];
        if (last) {
          (last as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
          setFlashId(last.getAttribute("data-card"));
          setTimeout(() => setFlashId(null), 2400);
        }
      }, 80);
    } else {
      setFlashId(targetId ?? null);
      setTimeout(() => setFlashId(null), 2400);
    }
  };

  const handleDelete = (it: Item) => {
    if (!confirm(`«${it.t}» از فهرست حذف شود؟`)) return;
    setStore((s) => {
      const ns: Store = {
        ...s,
        removed: s.removed.includes(it.id)
          ? s.removed
          : [...s.removed, it.id],
        added: s.added.filter((a) => a.id !== it.id),
      };
      saveStore(ns);
      return ns;
    });
    say("حذف شد");
  };

  const addOriginKey = (fa: string) => {
    const key = "o-" + fa.trim().slice(0, 12) + "-" + Math.random().toString(36).slice(2, 5);
    setStore((s) => {
      const ns = { ...s, origins: [...s.origins, { key, fa: fa.trim() }] };
      saveStore(ns);
      return ns;
    });
    return key;
  };

  const addTypeKey = (fa: string) => {
    const key = "t-" + fa.trim().slice(0, 12) + "-" + Math.random().toString(36).slice(2, 5);
    setStore((s) => {
      const ns = { ...s, types: [...s.types, { key, fa: fa.trim() }] };
      saveStore(ns);
      return ns;
    });
    return key;
  };

  /* ---------- اشتراک‌گذاری ---------- */
  const share = async () => {
    const data = {
      title: "تماشاخانهٔ من",
      text: "لیست فیلم‌ها و سریال‌هایی که دیدم — با نظراتم",
      url: location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(location.href);
      say("لینک صفحه کپی شد ✔");
    } catch {
      prompt("لینک صفحه:", location.href);
    }
  };

  const dice = () => {
    if (!visible.length) {
      say("چیزی برای انتخاب نیست");
      return;
    }
    setPick(visible[Math.floor(Math.random() * visible.length)]);
  };

  /* ---------- پشتیبان ---------- */
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ items }, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    dl("tamashakhaneh-data.json", blob);
    say("خروجی JSON دانلود شد ✔");
  };

  const importJson = (f: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        const arr = Array.isArray(parsed) ? parsed : parsed.items;
        if (!Array.isArray(arr) || !arr.length) throw new Error("bad");
        const validKeys = [...origins.map((o) => o.key), ...types.map((t) => t.key)];
        const clean = arr
          .filter((it) => it && it.t && validKeys.includes(it.origin))
          .map((it) => ({
            id: String(it.id ?? "u-" + Math.random().toString(36).slice(2, 10)),
            t: String(it.t),
            origin: String(it.origin),
            type: String(it.type),
            state: (STATES.find((s) => s.key === it.state)?.key ?? "") as Item["state"],
            year: Number.isInteger(it.year) ? it.year : null,
            poster: it.poster ?? null,
            note: it.note ?? null,
            voice: it.voice ?? null,
          }));
        // همه به‌عنوان افزوده‌شدهٔ کاربر؛ دادهٔ اولیه حذف می‌شود تا دوباره‌کاری نشود
        const ids = new Set(clean.map((c) => c.id));
        setStore((s) => {
          const ns: Store = {
            ...s,
            added: clean,
            removed: [...new Set([...s.removed, ...ids])].filter(
              (id) => !id.startsWith("u-")
            ),
            edits: {},
          };
          saveStore(ns);
          return ns;
        });
        say(`${faNum(clean.length)} عنوان وارد شد ✔`);
      } catch {
        say("فایل JSON معتبر نیست");
      }
    };
    reader.readAsText(f);
  };

  const reset = () => {
    if (!confirm("همهٔ تغییرات پاک شود و فهرست به حالت اولیهٔ شیت برگردد؟")) return;
    localStorage.removeItem("tamashakhaneh-v2");
    location.reload();
  };

  function dl(name: string, blob: Blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---------- UI ---------- */
  const pill = (small = false) =>
    `inline-flex shrink-0 items-center gap-2 rounded-full border transition cursor-pointer ${
      small ? "px-3.5 py-1.5 text-[12px]" : "px-4 py-2 text-[13px]"
    }`;
  const pillOn = "border-accent bg-accent/10 text-ink";
  const pillOff = "border-line bg-panel text-mute hover:border-[#39415a]";

  return (
    <div className="mx-auto max-w-6xl px-4 min-[480px]:px-6">
      <div className="h-2.5 w-full opacity-55 [background:repeating-linear-gradient(90deg,var(--color-line)_0_14px,transparent_14px_28px)]" />

      <header className="pt-7 min-[480px]:pt-10">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="text-2xl">🎬</span>
          <span className="text-[15px] font-extrabold tracking-wide text-mute">تماشاخانهٔ من</span>
        </div>
        <h1 className="bg-gradient-to-l from-accent via-[#f6d98a] to-accent bg-clip-text text-[clamp(1.7rem,6vw,3rem)] font-extrabold leading-[1.45] text-transparent">
          هر چیزی که دیدم،
          <br />
          با یک کلمه نظر
        </h1>
        <p className="mt-2.5 max-w-[60ch] text-[14px] min-[480px]:text-[15px] text-mute">
          فهرست شخصی فیلم‌ها، سریال‌ها و انیمه‌هایی که تماشا کردم — کره‌ای، هالیوودی، چینی و ژاپنی.
          می‌شود نظر داد، عنوان و دستهٔ جدید اضافه کرد و لینکش را با بقیه به اشتراک گذاشت.
        </p>
      </header>

      {/* فیلتر دستهٔ اصلی */}
      <div className="thin-scroll mt-6 flex gap-2.5 overflow-x-auto pb-2">
        <button className={`${pill} ${filter.origin === "all" ? pillOn : pillOff}`} onClick={() => setF({ origin: "all" })}>
          همه <b className="text-[15px]">{faNum(items.length)}</b>
        </button>
        {origins.map((o) => (
          <button
            key={o.key}
            className={`${pill} ${filter.origin === o.key ? pillOn : pillOff}`}
            onClick={() => setF({ origin: o.key })}
          >
            <span className="size-2 rounded-full" style={{ background: ORIGIN_COLORS[o.key] ?? "#8b93a7" }} />
            {o.fa} <b className="text-[15px]">{countBy((it) => it.origin === o.key)}</b>
          </button>
        ))}
      </div>

      {/* فیلتر نوع */}
      <div className="thin-scroll mt-2 flex gap-2 overflow-x-auto pb-2">
        <button className={`${pill(true)} ${filter.type === "all" ? pillOn : pillOff}`} onClick={() => setF({ type: "all" })}>
          همهٔ انواع
        </button>
        {types.map((tp) => (
          <button key={tp.key} className={`${pill(true)} ${filter.type === tp.key ? pillOn : pillOff}`} onClick={() => setF({ type: tp.key })}>
            {tp.fa} <b>{countBy((it) => it.type === tp.key)}</b>
          </button>
        ))}
      </div>

      {/* فیلتر نظر */}
      <div className="thin-scroll mt-2 flex gap-2 overflow-x-auto pb-2">
        <button className={`${pill(true)} ${filter.state === "all" ? pillOn : pillOff}`} onClick={() => setF({ state: "all" })}>
          همهٔ نظرات
        </button>
        {STATES.map((s) => (
          <button
            key={s.key}
            className={`${pill(true)} ${filter.state === s.key ? pillOn : pillOff}`}
            style={filter.state === s.key ? { borderColor: s.color, background: s.color + "22" } : undefined}
            onClick={() => setF({ state: s.key })}
          >
            {s.key} <b>{countBy((it) => it.state === s.key)}</b>
          </button>
        ))}
        <button className={`${pill(true)} ${filter.state === "none" ? pillOn : pillOff}`} onClick={() => setF({ state: "none" })}>
          بدون نظر <b>{countBy((it) => it.state === "")}</b>
        </button>
      </div>

      {/* تولبار */}
      <div className="mt-3 flex flex-wrap gap-2.5">
        <div className="relative min-w-0 grow basis-[210px]">
          <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-45" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            value={filter.q}
            onChange={(e) => setF({ q: e.target.value })}
            placeholder="جستجوی نام…"
            className="w-full rounded-xl border border-line bg-panel px-3.5 py-2.5 pr-10 text-[14px] outline-none placeholder:text-faint focus:border-accent"
          />
        </div>
        <select
          value={filter.sort}
          onChange={(e) => setF({ sort: e.target.value as Filter["sort"] })}
          className="min-w-0 grow basis-[150px] rounded-xl border border-line bg-panel px-3.5 py-2.5 text-[13px] outline-none focus:border-accent"
        >
          <option value="alpha">مرتب‌سازی: الفبایی</option>
          <option value="year">مرتب‌سازی: سال (جدیدترین)</option>
          <option value="added">مرتب‌سازی: ترتیب افزودن</option>
        </select>
        <button onClick={dice} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-[13px] hover:border-[#39415a]">
          🎲 شانسی
        </button>
        <button onClick={share} className="rounded-xl border border-line bg-panel px-4 py-2.5 text-[13px] hover:border-[#39415a]">
          🔗 اشتراک‌گذاری
        </button>
        <button onClick={openNew} className="rounded-xl bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink">
          ＋ افزودن
        </button>
      </div>

      <div ref={gridTop} className="mt-5 text-[13px] text-faint">
        نمایش {faNum(visible.length)} از {faNum(items.length)} عنوان
      </div>

      <main className="mt-3">
        <section className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3 min-[820px]:grid-cols-4 min-[1024px]:grid-cols-5">
          {visible.map((it) => (
            <div key={it.id} data-card={it.id} className={flashId === it.id ? "card-flash rounded-2xl" : undefined}>
              <MovieCard
                item={it}
                customOrigins={store.origins}
                customTypes={store.types}
                onEdit={openEdit}
                onDelete={handleDelete}
                onOpen={setDetailItem}
              />
            </div>
          ))}
        </section>
        {!visible.length && (
          <div className="rounded-2xl border border-dashed border-line px-4 py-14 text-center text-mute">
            <div className="mb-2 text-3xl">🍿</div>
            چیزی پیدا نشد؛ فیلتر یا عبارت جستجو را عوض کن.
          </div>
        )}
      </main>

      <details className="mt-11 rounded-2xl border border-line bg-panel px-5 py-2">
        <summary className="cursor-pointer py-3 font-bold">پشتیبان‌گیری و انتشار نظرات برای همه</summary>
        <div className="flex flex-wrap gap-2.5 pb-3 pt-1">
          <button onClick={exportJson} className="rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-[#39415a]">
            ⬇️ خروجی JSON
          </button>
          <label className="cursor-pointer rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-[#39415a]">
            ⬆️ ورودی JSON
            <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} />
          </label>
          <button onClick={reset} className="rounded-xl border border-line px-4 py-2.5 text-[13px] text-[#f87171] hover:border-[#f87171]">
            بازگشت به دادهٔ اولیه
          </button>
        </div>
        <p className="pb-4 text-[13px] leading-7 text-faint">
          تغییرات اول در مرورگر همین دستگاه ذخیره می‌شوند. برای اینکه بقیه هم نظرات و عنوان‌های جدیدت را ببینند،
          «خروجی JSON» بگیر، محتوای آن را در فایل <code dir="ltr">data/movies.json</code> پروژه جایگزین کن و دوباره دیپلوی کن
          (راهنما در README پروژه هست). لینک سایت را می‌توانی با دکمهٔ «اشتراک‌گذاری» بفرستی.
        </p>
      </details>

      <footer className="pb-10 pt-8 text-center text-[13px] text-faint">
        ساخته‌شده از روی شیت گوگل فهرست تماشاها · {faNum(items.length)} عنوان · سال‌ها و پوسترها از Wikipedia/Wikidata
      </footer>

      {/* دیالوگ جزئیات عنوان */}
      <DetailDialog
        item={detailItem}
        customOrigins={store.origins}
        customTypes={store.types}
        onClose={() => setDetailItem(null)}
        onEdit={(it) => {
          setDetailItem(null);
          openEdit(it);
        }}
        onDelete={(it) => {
          setDetailItem(null);
          handleDelete(it);
        }}
      />

      {/* دیالوگ افزودن/ویرایش */}
      {dialogOpen && (
        <AddDialog
          openItem={dialogItem}
          store={store}
          onAddOrigin={addOriginKey}
          onAddType={addTypeKey}
          onClose={() => setDialogOpen(false)}
          onSubmit={handleSubmit}
        />
      )}

      {/* دیالوگ شانسی */}
      {pick && (
        <>
          <div className="fixed inset-0 z-40 bg-[rgba(5,7,12,0.65)] backdrop-blur-[2px]" onClick={() => setPick(null)} />
          <dialog open className="fixed inset-0 z-50 m-auto h-fit max-h-[88dvh] w-[min(92vw,420px)] overflow-y-auto rounded-2xl border border-line bg-panel p-5 text-center text-ink min-[480px]:p-6">
            <div className="text-4xl">🎲</div>
            <div className="mt-1 text-[13px] text-mute">از فهرست فعلی، این یکی را ببین:</div>
            <h2 className="my-3 text-xl font-bold" dir="auto">{pick.t}</h2>
            <div className="mb-4 text-[13px] text-faint">
              {originFa(pick.origin, store.origins)}
              {pick.year ? ` · ${faNum(pick.year)}` : ""}
              {pick.state ? ` · ${pick.state}` : ""}
            </div>
            <div className="flex justify-center gap-2.5">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setPick(visible[Math.floor(Math.random() * visible.length)]);
                }}
                className="rounded-xl border border-line px-4 py-2.5 text-[13px] hover:border-[#39415a]"
              >
                یکی دیگه 🎲
              </button>
              <button onClick={() => setPick(null)} className="rounded-xl bg-accent px-5 py-2.5 text-[13px] font-bold text-accent-ink">
                باشه
              </button>
            </div>
          </dialog>
        </>
      )}

      <div
        className={`fixed bottom-5 left-1/2 z-50 max-w-[88vw] -translate-x-1/2 rounded-xl border border-[#39415a] bg-[#1d2432] px-5 py-2.5 text-center text-[13px] transition ${toast ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
        role="status"
      >
        {toast}
      </div>
    </div>
  );
}
