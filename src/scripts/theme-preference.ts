/**
 * The page's theme. A visitor chooses light, dark or system; system follows what their device
 * asks for and is what applies until they choose. The script in <head> picks the theme before
 * the first paint; this module reads and changes the choice and remembers it.
 */

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

const STORAGE_KEY = "theme";
const root = document.documentElement;
const prefersLight = matchMedia("(prefers-color-scheme: light)");

function stored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** What the visitor chose. */
export function themeChoice(): ThemeChoice {
  const value = stored();
  return value === "light" || value === "dark" ? value : "system";
}

/** The theme on screen. */
export const currentTheme = (): Theme => (root.dataset.theme === "light" ? "light" : "dark");

const resolve = (choice: ThemeChoice): Theme =>
  choice === "system" ? (prefersLight.matches ? "light" : "dark") : choice;

export function setThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Storage can be blocked; the choice then lasts for this page only.
  }
  root.dataset.theme = resolve(choice);
}

// On system, the page follows the device as it changes, at sunset for instance.
prefersLight.addEventListener("change", () => {
  if (themeChoice() === "system") root.dataset.theme = resolve("system");
});
