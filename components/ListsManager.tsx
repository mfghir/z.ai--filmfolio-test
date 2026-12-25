"use client";

import { Cards, FilmSlate, Globe, Handshake, LinkSimple, LockSimple, PencilSimple, Plus, Trash, Users, X } from "@phosphor-icons/react"; // v6.14 — فسفر

import { useEffect, useMemo, useState } from "react";
import ConfirmModal from "./ConfirmModal";
import Avatar from "./Avatar";
import { Dialog, DialogCloseX, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form";
import ClearableInput from "@/components/ui/ClearableInput"; // v6.16.2 — جست‌وجوی قابل پاک‌کردن
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { faNum } from "@/lib/constants";
import {
  addCollaborator,
  addListItem,
  createList,
  deleteList,
  fetchCollaboratorLists,
  fetchListsForOwner,
  removeCollaborator,
  removeListItem,
  saveItemPositions,
  updateList,
} from "@/lib/lists";
import { deriveItems, loadStore, loadUsers, logActivity, type AppUser } from "@/lib/storage";
import type { ListVisibility, ListItemRow, MovieList } from "@/lib/types";
import type { Item } from "@/lib/types";

/* ============================================================================
   لیست‌های من (v6.0 — §۵٫۴ و §۵٫۵ سند design.me)
   ساخت/ویرایش/حذف لیست، عمومی یا خصوصی، افزودن عنوان از کاتالوگ/استور خودم،
   ترتیب دستی و حذف عنوان. داده در جدول‌های lists و list_items با RLS ذخیره می‌شود.
   ============================================================================ */

const faDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });

type DlgState = null | { mode: "create" } | { mode: "edit"; list: MovieList };

export default function ListsManager({ me }: { me: AppUser }) {
  const [lists, setLists] = useState<MovieList[] | null>(null); // null = در حال خواندن
  const [shared, setShared] = useState<MovieList[] | null>(null); // v6.3 — لیست‌هایی که من هم‌سفرم
  const [openId, setOpenId] = useState<string | null>(null);
  const [dlg, setDlg] = useState<DlgState>(null);
  const [confirmDel, setConfirmDel] = useState<MovieList | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickQ, setPickQ] = useState("");
  const [inviteUid, setInviteUid] = useState(""); // v6.3 — انتخاب عضو برای دعوت به سبد مشترک
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  /* فرم لیست */
  const [fTitle, setFTitle] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fVis, setFVis] = useState<ListVisibility>("public");

  /* لیست باز‌شده ممکن است مال خودم باشد یا از بخش «مشترک با من» — v6.3 */
  const openList = lists?.find((l) => l.id === openId) ?? shared?.find((l) => l.id === openId) ?? null;
  const openIsShared = !!openList && !lists?.some((l) => l.id === openList.id);

  /* عنوان‌های استور خودم — منبع «افزودن به لیست» (کاتالوگ برای ادمین، افزوده‌ها برای کاربر عادی) */
  const myItems = useMemo(() => deriveItems(loadStore(me.id)) as Item[], [me.id]);

  useEffect(() => {
    void (async () => {
      const [mine, collabs] = await Promise.all([fetchListsForOwner(me.id), fetchCollaboratorLists(me.id)]);
      setLists(mine);
      setShared(collabs);
    })();
  }, [me.id]);

  const reload = async () => {
    const [mine, collabs] = await Promise.all([fetchListsForOwner(me.id), fetchCollaboratorLists(me.id)]);
    setLists(mine);
    setShared(collabs);
  };

  const openDlg = (mode: "create" | "edit", list?: MovieList) => {
    if (mode === "create") {
      setFTitle("");
      setFDesc("");
      setFVis("public");
      setDlg({ mode: "create" });
    } else if (list) {
      setFTitle(list.title);
      setFDesc(list.description ?? "");
      setFVis(list.visibility);
      setDlg({ mode: "edit", list });
    }
    setErr("");
  };

  const submitDlg = async () => {
    if (!dlg) return;
    if (fTitle.trim().length < 2) {
      setErr("عنوان لیست حداقل ۲ نویسه باشد");
      return;
    }
    setBusy(true);
    setErr("");
    let fail = "";
    if (dlg.mode === "create") {
      const created = await createList({
        owner: me.id,
        ownerName: me.name,
        title: fTitle,
        description: fDesc,
        visibility: fVis,
      });
      if (!created) fail = "ساخت لیست در دیتابیس ممکن نشد";
      else logActivity("list-create", me.id, me.name, created.title);
    } else {
      const ok = await updateList(dlg.list.id, {
        title: fTitle,
        description: fDesc,
        visibility: fVis,
      });
      if (!ok) fail = "ذخیرهٔ تغییرات ممکن نشد";
      else logActivity("list-edit", me.id, me.name, fTitle);
    }
    setBusy(false);
    if (fail) {
      setErr(fail); // مودال باز می‌ماند تا کاربر دوباره تلاش کند
      return;
    }
    setDlg(null);
    await reload();
  };

  const doDelete = async () => {
    if (!confirmDel) return;
    setBusy(true);
    const ok = await deleteList(confirmDel.id);
    setBusy(false);
    if (ok) {
      logActivity("list-delete", me.id, me.name, confirmDel.title);
      if (openId === confirmDel.id) setOpenId(null);
    } else setErr("حذف لیست ممکن نشد");
    setConfirmDel(null);
    await reload();
  };

  const addTo = async (list: MovieList, it: Item) => {
    if (list.items.some((x) => x.movieId === it.id)) return;
    setBusy(true);
    const ok = await addListItem(list.id, {
      movieId: it.id,
      title: it.t,
      year: it.year,
      poster: it.poster,
      position: list.items.length,
    });
    setBusy(false);
    if (ok) logActivity("list-add", me.id, me.name, `${it.t} → ${list.title}`);
    await reload();
  };

  const removeFrom = async (list: MovieList, row: ListItemRow) => {
    setBusy(true);
    await removeListItem(list.id, row.id);
    setBusy(false);
    await reload();
  };

  const move = async (list: MovieList, idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= list.items.length) return;
    const arr = [...list.items];
    [arr[idx], arr[j]] = [arr[j], arr[idx]];
    setBusy(true);
    await saveItemPositions(list.id, arr.map((x, i) => ({ id: x.id, position: i })));
    setBusy(false);
    await reload();
  };

  /* نتایج جست‌وجوی پیکر افزودن — حذف آن‌هایی که از قبل در لیستند */
  const pickResults = useMemo(() => {
    if (!openList) return [];
    const inList = new Set(openList.items.map((x) => x.movieId));
    const q = pickQ.trim().toLowerCase();
    return myItems
      .filter((it) => !inList.has(it.id))
      .filter((it) => !q || it.t.toLowerCase().includes(q))
      .slice(0, 24);
  }, [myItems, pickQ, openList]);

  /* v6.16 — نشان وضعیت visibility برای هر چهار حالت */
  const visChip = (l: MovieList) => {
    if (l.visibility === "public")
      return (
        <span className="rounded-full bg-success/12 px-2.5 py-1 text-[11px] font-bold text-success"><Globe size={15} aria-hidden className="ph" /> عمومی</span>
      );
    if (l.visibility === "followers")
      return (
        <span className="rounded-full bg-accent/12 px-2.5 py-1 text-[11px] font-bold text-accent"><Users size={15} aria-hidden className="ph" /> فقط فالوها</span>
      );
    if (l.visibility === "link")
      return (
        <span className="rounded-full bg-warn/12 px-2.5 py-1 text-[11px] font-bold text-warn"><LinkSimple size={15} aria-hidden className="ph" /> فقط با لینک</span>
      );
    return (
      <span className="rounded-full bg-warn/12 px-2.5 py-1 text-[11px] font-bold text-warn"><LockSimple size={15} aria-hidden className="ph" /> خصوصی</span>
    );
  };

  /* ---------- v6.3 — سبد تماشای مشترک: دعوت/حذف هم‌سفر (فقط صاحب لیست) ---------- */
  const invite = async () => {
    if (!openList || !inviteUid) return;
    setBusy(true);
    const ok = await addCollaborator(openList.id, inviteUid);
    setBusy(false);
    if (ok) {
      const name = loadUsers().find((u) => u.id === inviteUid)?.name ?? "عضو";
      logActivity("list-share", me.id, me.name, `${name} → ${openList.title}`);
      setInviteUid("");
      await reload();
    } else setErr("دعوت ثبت نشد — مهاجرت v6.2 اجرا شده است؟");
  };

  const uninvite = async (uid: string) => {
    if (!openList) return;
    setBusy(true);
    await removeCollaborator(openList.id, uid);
    setBusy(false);
    await reload();
  };

  /* کاندیدهای دعوت — همهٔ اعضا به‌جز خودم، صاحب لیست و هم‌سفرهای فعلی */
  const candidates = useMemo(() => {
    if (!openList) return [];
    const taken = new Set([openList.owner, ...(openList.collaborators ?? []).map((c) => c.uid)]);
    return loadUsers().filter((u) => !taken.has(u.id));
  }, [openList]);

  /* ---------- نمای جزئیات یک لیست ---------- */
  if (openList) {
    return (
      <div className="mx-auto max-w-5xl">
        <button
          onClick={() => setOpenId(null)}
          className="mb-3 rounded-xl border border-line bg-panel px-3.5 py-2 text-[12.5px] text-mute transition hover:border-accent hover:text-ink"
        >
          → همهٔ لیست‌ها
        </button>

        <div className="rounded-2xl border border-line bg-panel p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[clamp(1.2rem,4vw,1.6rem)] font-extrabold leading-relaxed" dir="auto">
                {openList.title}
              </h1>
              {openList.description && (
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-7 text-mute" dir="auto">
                  {openList.description}
                </p>
              )}
            </div>
            {!openIsShared && (
              <div className="flex shrink-0 gap-2">
                <Button variant="secondary" onClick={() => openDlg("edit", openList)}>
                  <PencilSimple size={15} aria-hidden className="ph" /> ویرایش
                </Button>
                <Button variant="outline" onClick={() => setConfirmDel(openList)}>
                  <Trash size={15} aria-hidden className="ph" /> حذف
                </Button>
              </div>
            )}
            {openIsShared && (
              <span className="shrink-0 rounded-full bg-accent/15 px-3 py-1.5 text-[11.5px] font-bold text-accent">
                <Handshake size={15} aria-hidden className="ph" /> سبد مشترک از {openList.ownerName ?? "عضو"}
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-faint">
            {visChip(openList)}
            <span className="rounded-full bg-card px-2.5 py-1">{faNum(openList.items.length)} عنوان</span>
            <span>آخرین ویرایش: {faDate(openList.updatedAt)}</span>
            {/* هم‌سفرها — فقط صاحب لیست می‌تواند حذف کند */}
            {(openList.collaborators ?? []).map((c) => (
              <span key={c.uid} className="flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-mute">
                <Avatar uid={c.uid} name={c.name} size={18} />
                {c.name}
                {!openIsShared && (
                  <button
                    onClick={() => void uninvite(c.uid)}
                    disabled={busy}
                    className="text-[11px] text-danger transition hover:opacity-70"
                    title="حذف هم‌سفر"
                    aria-label={`حذف ${c.name} از هم‌سفرها`}
                  >
                    <X size={17} aria-hidden className="ph" />
                  </button>
                )}
              </span>
            ))}
          </div>
          {/* دعوت هم‌سفر — فقط برای صاحب لیست */}
          {!openIsShared && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
              <span className="text-[12px] text-mute"><Handshake size={15} aria-hidden className="ph" /> دعوت به سبد تماشای مشترک:</span>
              <Select value={inviteUid || undefined} onValueChange={setInviteUid}>
                <SelectTrigger className="w-[170px]" aria-label="انتخاب عضو برای دعوت">
                  <SelectValue placeholder="انتخاب عضو…" />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="secondary" onClick={() => void invite()} disabled={!inviteUid || busy}>
                دعوت
              </Button>
              <span className="text-[11px] text-faint">هم‌سفرها مثل تو می‌توانند عنوان اضافه/حذف کنند و ترتیب را عوض کنند.</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-extrabold">عنوان‌های لیست</h2>
          <Button onClick={() => { setPickQ(""); setPickerOpen(true); }} disabled={busy}>
            <Plus size={15} aria-hidden className="ph" /> افزودن فیلم
          </Button>
        </div>

        {openList.items.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-line px-5 py-8 min-[900px]:py-8 text-center">
            <div className="text-4xl"><Cards size={17} aria-hidden className="ph" /></div>
            <h3 className="mt-3 font-extrabold">این لیست هنوز خالی است</h3>
            <p className="mx-auto mt-2 max-w-[44ch] text-[13px] leading-7 text-mute">
              با «افزودن فیلم» از لیست خودت عنوان انتخاب کن — ترتیبشان را با دکمه‌های بالا/پایین تنظیم کن.
            </p>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            {openList.items.map((row, i) => (
              <div key={row.id} className="flex items-center gap-3 rounded-2xl border border-line bg-panel p-3">
                {/* پوستر کوچک با جایگزین ایموجی */}
                {row.poster ? (
                  <img
                    src={row.poster}
                    alt={row.title}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="aspect-2/3 h-[72px] w-[48px] shrink-0 rounded-lg border border-line object-cover"
                  />
                ) : (
                  <div className="grid aspect-2/3 h-[72px] w-[48px] shrink-0 place-items-center rounded-lg border border-line bg-card text-lg"><FilmSlate size={17} aria-hidden className="ph" /></div>
                )}
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[13.5px]" dir="auto">{row.title}</b>
                  <span className="text-[11.5px] text-faint">
                    {row.year ? faNum(row.year) : "سال نامشخص"} · ردیف {faNum(i + 1)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={() => void move(openList, i, -1)}
                    disabled={busy || i === 0}
                    title="جابه‌جایی به بالا"
                    aria-label="جابه‌جایی به بالا"
                    className="grid size-8 place-items-center rounded-lg border border-line bg-card text-mute transition hover:border-accent hover:text-ink disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => void move(openList, i, 1)}
                    disabled={busy || i === openList.items.length - 1}
                    title="جابه‌جایی به پایین"
                    aria-label="جابه‌جایی به پایین"
                    className="grid size-8 place-items-center rounded-lg border border-line bg-card text-mute transition hover:border-accent hover:text-ink disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    onClick={() => void removeFrom(openList, row)}
                    disabled={busy}
                    title="حذف از لیست"
                    aria-label="حذف از لیست"
                    className="grid size-8 place-items-center rounded-lg border border-line bg-card text-mute transition hover:border-danger hover:text-danger disabled:opacity-40"
                  >
                    <X size={17} aria-hidden className="ph" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {err && <p className="mt-3 text-[13px] text-danger">{err}</p>}

        {/* ---------- مودال ویرایش مشخصات لیست ---------- */}
        {dlg?.mode === "edit" && (
          <ListFormDialog
            mode="edit"
            fTitle={fTitle} setFTitle={setFTitle}
            fDesc={fDesc} setFDesc={setFDesc}
            fVis={fVis} setFVis={setFVis}
            busy={busy} err={err}
            onSubmit={() => void submitDlg()}
            onClose={() => setDlg(null)}
          />
        )}

        {/* تأیید حذف لیست */}
        <ConfirmModal
          open={!!confirmDel}
          title="حذف لیست"
          message={`لیست «${confirmDel?.title ?? ""}» و همهٔ عنوان‌هایش برای همیشه حذف می‌شود. مطمئنی؟`}
          confirmLabel="بله، حذف کن"
          danger
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirmDel(null)}
        />

        {/* ---------- مودال افزودن فیلم ---------- */}
        {pickerOpen && (
          <Dialog open onOpenChange={(o) => { if (!o) setPickerOpen(false); }}>
            <DialogContent className="w-[min(94vw,560px)]">
              <div className="flex items-center justify-between gap-3">
                <DialogTitle>افزودن فیلم به «{openList.title}»</DialogTitle>
                <DialogCloseX onClose={() => setPickerOpen(false)} />
              </div>
              <ClearableInput
                dir="auto"
                value={pickQ}
                onChange={(e) => setPickQ(e.target.value)}
                onClear={() => setPickQ("")}
                placeholder="جست‌وجو در عنوان‌های لیست خودت…"
                className="mt-3"
                autoFocus
              />
              {pickResults.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-[12.5px] leading-6 text-mute">
                  {pickQ.trim()
                    ? "عنوانی با این نام در لیست خودت پیدا نشد."
                    : "همهٔ عنوان‌های لیستت در این لیست هستند یا هنوز چیزی ثبت نکرده‌ای."}
                </p>
              ) : (
                <div className="thin-scroll mt-3 grid max-h-[46vh] grid-cols-2 gap-2 overflow-y-auto min-[430px]:grid-cols-3">
                  {pickResults.map((it) => (
                    <button
                      key={it.id}
                      onClick={() => { void addTo(openList, it); setPickQ(""); }}
                      disabled={busy}
                      className="flex items-center gap-2 rounded-xl border border-line bg-card p-2 text-right transition hover:border-accent disabled:opacity-50"
                    >
                      {it.poster ? (
                        <img src={it.poster} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-[52px] w-[35px] shrink-0 rounded-md object-cover" />
                      ) : (
                        <div className="grid h-[52px] w-[35px] shrink-0 place-items-center rounded-md border border-line bg-panel"><FilmSlate size={17} aria-hidden className="ph" /></div>
                      )}
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[12px]" dir="auto">{it.t}</b>
                        <span className="text-[10.5px] text-faint">{it.year ? faNum(it.year) : "—"}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </DialogContent>
          </Dialog>
        )}
      </div>
    );
  }

  /* ---------- فهرست همهٔ لیست‌های من ---------- */
  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[clamp(1.25rem,4.5vw,1.7rem)] font-extrabold leading-relaxed">لیست‌های من</h1>
        <Button onClick={() => openDlg("create")}><Plus size={15} aria-hidden className="ph" /> لیست جدید</Button>
      </div>
      <p className="mt-1.5 text-[13.5px] leading-7 text-mute">
        مجموعه‌های موضوعی بساز — مثلاً «بهترین پایان‌بندی‌ها» — و هر لیست را عمومی یا خصوصی کن.
        لیست عمومی در پروفایلت برای بقیه دیده می‌شود.
      </p>

      {lists === null ? (
        <p className="mt-6 flex items-center gap-2 text-[13px] text-mute">
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
          در حال خواندن لیست‌ها…
        </p>
      ) : lists.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-line px-5 py-9 min-[900px]:py-11 text-center">
          <div className="text-4xl"><Cards size={17} aria-hidden className="ph" /></div>
          <h3 className="mt-3 font-extrabold">هنوز لیستی نساخته‌ای</h3>
          <p className="mx-auto mt-2 max-w-[46ch] text-[13px] leading-7 text-mute">
            اولین لیستت را بساز؛ مثلاً «سریال‌هایی که دو بار دیدم» یا «معرفی به دوستان».
          </p>
          <Button className="mt-4" onClick={() => openDlg("create")}><Plus size={15} aria-hidden className="ph" /> ساخت اولین لیست</Button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3">
          {lists.map((l) => (
            <button
              key={l.id}
              onClick={() => setOpenId(l.id)}
              className="rounded-2xl border border-line bg-panel p-4 text-right transition hover:border-accent"
            >
              <div className="flex items-start justify-between gap-2">
                <b className="min-w-0 truncate text-[14px]" dir="auto">{l.title}</b>
                {visChip(l)}
              </div>
              {l.description && (
                <p className="mt-1 line-clamp-2 text-[12px] leading-6 text-mute" dir="auto">{l.description}</p>
              )}
              {/* نوار پوسترها — تا ۶ تای اول */}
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
                {faNum(l.items.length)} عنوان · آخرین ویرایش {faDate(l.updatedAt)}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ---------- v6.3 — لیست‌های مشترک با من (سبد تماشای مشترک) ---------- */}
      {shared !== null && shared.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[15px] font-extrabold"><Handshake size={15} aria-hidden className="ph" /> لیست‌های مشترک با من</h2>
          <p className="mt-1 text-[12.5px] leading-6 text-mute">
            صاحب لیست من را هم‌سفر کرده — مثل لیست خودم می‌توانم عنوان اضافه/حذف کنم و ترتیب را بچینم؛
            فقط نام و دیده‌شدن لیست دست اوست.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3">
            {shared.map((l) => (
              <button
                key={l.id}
                onClick={() => setOpenId(l.id)}
                className="rounded-2xl border border-line bg-panel p-4 text-right transition hover:border-accent"
              >
                <div className="flex items-start justify-between gap-2">
                  <b className="min-w-0 truncate text-[14px]" dir="auto">{l.title}</b>
                  <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-[10.5px] font-bold text-accent">
                    از {l.ownerName ?? "عضو"}
                  </span>
                </div>
                {l.description && (
                  <p className="mt-1 line-clamp-2 text-[12px] leading-6 text-mute" dir="auto">{l.description}</p>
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
                  {faNum(l.items.length)} عنوان · آخرین ویرایش {faDate(l.updatedAt)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {err && <p className="mt-3 text-[13px] text-danger">{err}</p>}

      {/* ---------- مودال ساخت لیست ---------- */}
      {dlg?.mode === "create" && (
        <ListFormDialog
          mode="create"
          fTitle={fTitle} setFTitle={setFTitle}
          fDesc={fDesc} setFDesc={setFDesc}
          fVis={fVis} setFVis={setFVis}
          busy={busy} err={err}
          onSubmit={() => void submitDlg()}
          onClose={() => setDlg(null)}
        />
      )}
    </div>
  );
}

/* مودال مشترک ساخت/ویرایش لیست */
function ListFormDialog({
  mode,
  fTitle, setFTitle,
  fDesc, setFDesc,
  fVis, setFVis,
  busy, err,
  onSubmit,
  onClose,
}: {
  mode: "create" | "edit";
  fTitle: string; setFTitle: (v: string) => void;
  fDesc: string; setFDesc: (v: string) => void;
  fVis: ListVisibility; setFVis: (v: ListVisibility) => void;
  busy: boolean;
  err: string;
  onSubmit: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="w-[min(94vw,460px)]">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle>{mode === "create" ? "لیست جدید" : "ویرایش لیست"}</DialogTitle>
          <DialogCloseX onClose={onClose} />
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); onSubmit(); }}
          noValidate
        >
          <label className="mt-3 block text-[13px] text-mute">
            عنوان لیست
            <Input
              dir="auto"
              maxLength={60}
              value={fTitle}
              onChange={(e) => setFTitle(e.target.value)}
              placeholder="مثلاً: بهترین پایان‌بندی‌های سینما"
              className="mt-1.5"
              autoFocus
            />
          </label>
          <label className="mt-3 block text-[13px] text-mute">
            توضیح <small>(اختیاری)</small>
            <Textarea
              dir="auto"
              rows={3}
              maxLength={300}
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="چرا این مجموعه را ساختی؟"
              className="mt-1.5"
            />
          </label>
          <div className="mt-3 text-[13px] text-mute">
            دیده‌شدن
            <div className="mt-1.5">
              <Select value={fVis} onValueChange={(v) => setFVis(v as ListVisibility)}>
                <SelectTrigger aria-label="دیده‌شدن لیست">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public"><Globe size={15} aria-hidden className="ph" /> عمومی — در پروفایلم دیده می‌شود</SelectItem>
                  <SelectItem value="followers"><Users size={15} aria-hidden className="ph" /> فقط فالوها — فالوهای من یا فالوکننده‌ها</SelectItem>
                  <SelectItem value="link"><LinkSimple size={15} aria-hidden className="ph" /> فقط با لینک — از صفحات عمومی حذف؛ لینک برای همه باز است</SelectItem>
                  <SelectItem value="private"><LockSimple size={15} aria-hidden className="ph" /> خصوصی — فقط خودم می‌بینم</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {err && <p className="mt-3 text-[13px] text-danger">{err}</p>}
          <div className="mt-5 grid grid-cols-2 gap-2.5 min-[480px]:flex min-[480px]:justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              انصراف
            </Button>
            <Button type="submit" disabled={busy}>
              {mode === "create" ? "ساخت لیست" : "ذخیره"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
