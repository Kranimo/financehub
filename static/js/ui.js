// Small UI helpers: mobile menu and scroll reveal.
(function () {
  document.addEventListener("DOMContentLoaded", () => {
    // ---- Mobile menu ----
    const btn = document.getElementById("menu-toggle");
    const menu = document.getElementById("mobile-menu");
    if (btn && menu) {
      const setOpen = (open) => {
        menu.classList.toggle("open", open);
        btn.setAttribute("aria-expanded", String(open));
        btn.innerHTML = open
          ? '<i class="ph ph-x" aria-hidden="true"></i>'
          : '<i class="ph ph-list" aria-hidden="true"></i>';
      };
      btn.addEventListener("click", () => setOpen(!menu.classList.contains("open")));
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && menu.classList.contains("open")) {
          setOpen(false);
          btn.focus();
        }
      });
      menu.addEventListener("click", (e) => {
        if (e.target.closest("a")) setOpen(false);
      });
      window.matchMedia("(min-width: 861px)").addEventListener("change", (e) => {
        if (e.matches) setOpen(false);
      });
    }

    // ---- Scroll reveal (IntersectionObserver, no scroll listeners) ----
    const items = document.querySelectorAll(".reveal");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!items.length) return;
    if (reduce || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
  });
})();
