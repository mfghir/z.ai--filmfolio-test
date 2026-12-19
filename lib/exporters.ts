"use client";
import { faBig, faNum, faRate, genreFa, originFa, stateFa, typeFa } from "./constants";
import { posterUrl } from "./utils";
import { allOrigins, allTypes, deriveItems, loadStore, logActivity, saveStore } from "./storage";
import type { Item, Store } from "./types";

/* پشتیبان‌گیری و انتشار لیست — v5.1 از صفحهٔ تنظیمات صدا زده می‌شود (قبلاً داخل لیست بود) */

export function dlFile(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* خروجی JSON — همان قالبی که «ورودی JSON» می‌خواند و در data/movies.json پروژه هم منتشر می‌شود */
export function exportJsonData(uid: string, userName: string): string {
  const items = deriveItems(loadStore(uid));
  dlFile("filmfolio-data.json", new Blob([JSON.stringify({ items }, null, 2)], { type: "application/json;charset=utf-8" }));
  logActivity("backup", uid, userName);
  return "خروجی JSON دانلود شد ✔";
}

/* ورودی JSON — جایگزینی کامل لیست با فایل خروجی؛ فقط عنوان‌های با دستهٔ شناخته‌شده پذیرفته می‌شوند */
export function importJsonFile(uid: string, userName: string, f: File, done: (msg: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result as string);
      const arr = Array.isArray(parsed) ? parsed : parsed.items;
      if (!Array.isArray(arr) || !arr.length) throw new Error("bad");
      const store: Store = loadStore(uid);
      const validKeys = [...allOrigins(store).map((o) => o.key), ...allTypes(store).map((t) => t.key)];
      const clean = arr
        .filter((it) => it && it.t && validKeys.includes(it.origin))
        .map((it) => ({
          id: String(it.id ?? "u-" + Math.random().toString(36).slice(2, 10)),
          t: String(it.t),
          origin: String(it.origin),
          type: String(it.type),
          state: (it.state ?? "") as Item["state"],
          year: Number.isInteger(it.year) ? it.year : null,
          poster: it.poster ? posterUrl(it.poster) : null,
          note: it.note ?? null,
          voice: it.voice ?? null,
          voiceText: it.voiceText ?? null,
          vote: it.vote === 1 || it.vote === -1 ? it.vote : 0,
          genre: typeof it.genre === "string" ? it.genre : "",
          imdb: typeof it.imdb === "number" ? it.imdb : undefined,
          imdbVotes: typeof it.imdbVotes === "number" ? it.imdbVotes : undefined,
          summary: typeof it.summary === "string" ? it.summary : null,
        }));
      /* همه به‌عنوان افزوده‌شدهٔ کاربر؛ دادهٔ اولیه حذف می‌شود تا دوباره‌کاری نشود */
      const ids = new Set(clean.map((c) => c.id));
      const ns: Store = {
        ...store,
        added: clean,
        removed: [...new Set([...store.removed, ...ids])].filter((id) => !id.startsWith("u-")),
        edits: {},
      };
      saveStore(ns, uid);
      logActivity("import", uid, userName, `${faNum(clean.length)} عنوان`);
      done(`${faNum(clean.length)} عنوان وارد شد ✔`);
    } catch {
      done("فایل JSON معتبر نیست");
    }
  };
  reader.onerror = () => done("خواندن فایل ممکن نشد");
  reader.readAsText(f);
}

/* خروجی PDF — نمای چاپی کل لیست؛ در دیالوگ چاپ مرورگر گزینهٔ «ذخیره به‌صورت PDF» را انتخاب می‌کنی */
export function exportPdfData(uid: string, userName: string, onErr: (msg: string) => void) {
  const store: Store = loadStore(uid);
  const items = deriveItems(store);
  if (!items.length) {
    onErr("چیزی برای خروجی نیست");
    return;
  }
  const esc = (s: string) =>
    s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
  const rows = items
    .map((it) => {
      const meta = [
        originFa(it.origin, store.origins),
        typeFa(it.type, store.types),
        it.genre ? genreFa(it.genre, store.genres ?? []) : "",
        it.year ? `سال ${faNum(it.year)}` : "",
        it.state ? stateFa(it.state, store.states) : "",
        it.imdb != null ? `IMDb ${faRate(it.imdb)}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const note = it.note ?? it.voiceText ?? "";
      return `<tr>
        <td class="poster">${it.poster ? `<img src="${posterUrl(it.poster)}" referrerpolicy="no-referrer">` : ""}</td>
        <td class="info">
          <div class="t">${esc(it.t)}${it.year ? ` <span class="y">(${faNum(it.year)})</span>` : ""}</div>
          <div class="m">${esc(meta)}</div>
          ${note ? `<div class="n">${esc(note)}</div>` : ""}
        </td>
      </tr>`;
    })
    .join("");
  const w = window.open("", "_blank");
  if (!w) {
    onErr("پنجرهٔ چاپ باز نشد — بلاک‌کنندهٔ پاپ‌آپ را برای این سایت خاموش کن و دوباره بزن");
    return;
  }
  w.document.write(`<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8">
<title>لیستِ ${esc(userName)} — FilmFolio</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Vazirmatn, Tahoma, "Segoe UI", sans-serif; color: #171233; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .sub { color: #6f6aa0; font-size: 12px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; }
  tr { page-break-inside: avoid; }
  td { border-bottom: 1px solid #d8d4f5; padding: 10px 4px; vertical-align: top; }
  td.poster { width: 58px; }
  td.poster img { width: 54px; height: 80px; object-fit: cover; border-radius: 6px; border: 1px solid #d8d4f5; }
  .t { font-weight: 800; font-size: 14px; }
  .y { color: #6f6aa0; font-weight: 400; font-size: 12px; }
  .m { color: #56518f; font-size: 11.5px; margin-top: 2px; }
  .n { color: #171233; font-size: 12px; margin-top: 4px; white-space: pre-wrap; }
</style></head><body>
<h1>لیستِ ${esc(userName)}</h1>
<div class="sub">FilmFolio · ${faNum(items.length)} عنوان · ${new Date().toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" })}</div>
<table>${rows}</table>
</body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

/* فقط برای خوانا ماندن اندازهٔ تعداد رأی در پیام‌ها */
export const fmtVotes = (n: number) => faBig(n);
