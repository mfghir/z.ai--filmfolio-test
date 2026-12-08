/* تم سایت — دارک/لایت با ذخیره در مرورگر و اعمال روی data-theme عنصر html */

export type Theme = "dark" | "light";

const KEY = "filmfolio-theme";

export function getTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(t: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = t;
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* مرورگر اجازهٔ ذخیره نمی‌دهد — فقط همین صفحه عوض می‌شود */
  }
  applyTheme(t);
}
