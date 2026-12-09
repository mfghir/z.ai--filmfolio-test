"use client";

import seedData from "@/data/movies.json";
import type { Item, Label, Store } from "./types";
import { DEFAULT_ORIGINS, DEFAULT_TYPES } from "./constants";

export const SEED: Item[] = (seedData as { items: Item[] }).items;
const LS_KEY = "tamashakhaneh-v2";

export const emptyStore = (): Store => ({
  added: [],
  edits: {},
  removed: [],
  origins: [],
  types: [],
});

export function loadStore(): Store {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Store;
      if (s && typeof s === "object")
        return { ...emptyStore(), ...s };
    }
  } catch {
    /* storage خراب بود → دادهٔ اولیه */
  }
  return emptyStore();
}

export function saveStore(s: Store): boolean {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
    return true;
  } catch {
    /* سقف حافظهٔ مرورگر یا حالت خصوصی — ذخیره ممکن نشد */
    return false;
  }
}

/* دادهٔ نهایی = دادهٔ اولیه − حذف‌شده‌ها + ویرایش‌ها + افزوده‌های کاربر */
export function deriveItems(store: Store): Item[] {
  const seed = SEED.filter((it) => !store.removed.includes(it.id)).map(
    (it) => {
      const e = store.edits[it.id];
      return e ? { ...it, ...e } : it;
    }
  );
  return [...seed, ...store.added];
}

export function allOrigins(store: Store): Label[] {
  return [...DEFAULT_ORIGINS, ...store.origins];
}

export function allTypes(store: Store): Label[] {
  return [...DEFAULT_TYPES, ...store.types];
}
