// @ts-check
// Before the first paint, so the page never flashes the other theme: the visitor's own choice,
// or else what their system asks for. Without scripts the page is dark.
(() => {
  let theme = "dark";
  try {
    const stored = localStorage.getItem("theme");
    theme =
      stored === "light" || stored === "dark"
        ? stored
        : matchMedia("(prefers-color-scheme: light)").matches
          ? "light"
          : "dark";
  } catch {
    // Storage can be blocked; the system's preference is then not read either, and dark stays.
  }
  document.documentElement.dataset.theme = theme;
})();
