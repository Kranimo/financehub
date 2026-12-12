(function () {
  const STORAGE_KEY = "finlearn_lang";

  function getCurrentLang() {
    return document.documentElement.getAttribute("data-lang") || "en";
  }

  function updateTitle(lang) {
    const titleEl = document.querySelector("title");
    if (!titleEl) return;
    const en = titleEl.getAttribute("data-en");
    const tr = titleEl.getAttribute("data-tr");
    if (en && tr) {
      titleEl.textContent = lang === "tr" ? tr : en;
    }
  }

  function updateButton(lang) {
    const btn = document.getElementById("lang-toggle");
    if (!btn) return;
    btn.innerHTML = '<i class="ph ph-globe-simple" aria-hidden="true"></i><span class="lang-code">' +
      (lang === "tr" ? "EN" : "TR") + "</span>";
    btn.setAttribute(
      "aria-label",
      lang === "tr" ? "Switch to English" : "Türkçeye geç"
    );
  }

  function applyLang(lang) {
    document.documentElement.setAttribute("data-lang", lang);
    document.documentElement.setAttribute("lang", lang);
    localStorage.setItem(STORAGE_KEY, lang);
    updateTitle(lang);
    updateButton(lang);
    document.dispatchEvent(new CustomEvent("langchange", { detail: { lang } }));
  }

  window.FinanceHubLang = {
    getCurrentLang: getCurrentLang,
    applyLang: applyLang,
  };

  document.addEventListener("DOMContentLoaded", () => {
    updateTitle(getCurrentLang());
    updateButton(getCurrentLang());

    const btn = document.getElementById("lang-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const next = getCurrentLang() === "tr" ? "en" : "tr";
        applyLang(next);
      });
    }
  });
})();
