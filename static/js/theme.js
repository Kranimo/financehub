(function () {
  const STORAGE_KEY = "finlearn_theme";

  function currentLang() {
    return document.documentElement.getAttribute("data-lang") || "en";
  }

  function getCurrentTheme() {
    return document.documentElement.getAttribute("data-theme") ||
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEY, theme);
    updateIcon(theme);
  }

  function updateIcon(theme) {
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    btn.innerHTML = theme === "dark"
      ? '<i class="ph ph-sun" aria-hidden="true"></i>'
      : '<i class="ph ph-moon" aria-hidden="true"></i>';
    btn.setAttribute(
      "aria-label",
      currentLang() === "tr"
        ? (theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç")
        : (theme === "dark" ? "Switch to light theme" : "Switch to dark theme")
    );
  }

  document.addEventListener("DOMContentLoaded", () => {
    updateIcon(getCurrentTheme());

    const btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const next = getCurrentTheme() === "dark" ? "light" : "dark";
        applyTheme(next);
      });
    }

    document.addEventListener("langchange", () => updateIcon(getCurrentTheme()));
  });
})();
