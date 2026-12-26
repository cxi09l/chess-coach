// Runs before the page draws, so the saved theme never flashes. Any [data-theme-switch] button works, in React or in a guide page.
(() => {
  const root = document.documentElement, dark = matchMedia("(prefers-color-scheme: dark)");
  const saved = () => { try { return localStorage.getItem("theme"); } catch { return null; /* private mode */ } };
  const first = saved();
  if (first === "light" || first === "dark") root.dataset.theme = first;
  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element) || e.target.closest("[data-theme-switch]") === null) return;
    const next = (root.dataset.theme ?? (dark.matches ? "dark" : "light")) === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* private mode: the choice lasts for this page */ }
  });
})();
