/**
 * The page's theme, light or dark. The script in <head> picks it before the first paint; this
 * module reads it and changes it, and remembers a visitor's own choice.
 */

export type Theme = "light" | "dark";

const STORAGE_KEY = "theme";
const root = document.documentElement;

export const currentTheme = (): Theme => (root.dataset.theme === "light" ? "light" : "dark");

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked; the choice then lasts for this page only.
  }
  root.dataset.theme = theme;
}
