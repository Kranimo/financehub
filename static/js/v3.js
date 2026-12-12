// FinanceHub v3 motion: scroll progress, header state, card spotlight, hero tilt, count-up, lesson note.
// Every effect is cosmetic and skipped under prefers-reduced-motion.
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(pointer: fine)").matches;

  document.addEventListener("DOMContentLoaded", function () {
    // ---- Scroll progress bar and header shadow ----
    var header = document.querySelector(".site-header");
    var bar = null;
    if (!reduce) {
      bar = document.createElement("div");
      bar.className = "scroll-progress";
      bar.setAttribute("aria-hidden", "true");
      document.body.appendChild(bar);
    }
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var h = document.documentElement;
        var max = h.scrollHeight - h.clientHeight;
        if (bar) bar.style.setProperty("--p", max > 0 ? Math.min(1, h.scrollTop / max).toFixed(4) : 0);
        if (header) header.classList.toggle("is-scrolled", h.scrollTop > 8);
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // ---- Card spotlight: one delegated listener covers cards rendered later ----
    if (!reduce && fine) {
      var raf = 0;
      document.addEventListener("pointermove", function (e) {
        var card = e.target.closest && e.target.closest(".tile, .term, .step a, .value, .lesson-card");
        if (!card || raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var r = card.getBoundingClientRect();
          card.style.setProperty("--mx", e.clientX - r.left + "px");
          card.style.setProperty("--my", e.clientY - r.top + "px");
        });
      });

      // ---- Hero chart: gentle 3D tilt toward the pointer ----
      var tilt = document.querySelector("[data-tilt]");
      if (tilt) {
        tilt.addEventListener("pointermove", function (e) {
          var r = tilt.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width - 0.5;
          var y = (e.clientY - r.top) / r.height - 0.5;
          tilt.style.transform = "rotateY(" + (x * 5).toFixed(2) + "deg) rotateX(" + (-y * 5).toFixed(2) + "deg)";
        });
        tilt.addEventListener("pointerleave", function () { tilt.style.transform = ""; });
      }
    }

    // ---- Count-up for numeric facts ----
    var facts = document.querySelectorAll(".facts dd");
    if (!reduce && "IntersectionObserver" in window && facts.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          var el = en.target;
          var n = parseInt(el.textContent, 10);
          if (!isFinite(n) || String(n) !== el.textContent.trim() || n < 2) return;
          var start = performance.now(), dur = 1100;
          (function tick(now) {
            var t = Math.min(1, (now - start) / dur);
            el.textContent = Math.round(n * (1 - Math.pow(1 - t, 3)));
            if (t < 1) requestAnimationFrame(tick);
            else el.textContent = n;
          })(start);
        });
      }, { threshold: 0.6 });
      facts.forEach(function (el) { io.observe(el); });
    }

    // ---- Steps line: draws when scrolled into view (handled by .reveal adding .is-in) ----

    // ---- Lesson pages: closing note under the lesson body ----
    var body = document.getElementById("lesson-body");
    if (body && !document.querySelector(".lesson-note")) {
      var note = document.createElement("aside");
      note.className = "lesson-note";
      note.innerHTML =
        '<i class="ph ph-warning-circle" aria-hidden="true"></i>' +
        '<p><span class="lang-en">This lesson is general education, not personal financial, tax or legal advice. Rules, rates and products differ by country and change over time, so check current official sources or speak to a qualified professional before deciding. Investing involves risk, including the loss of money. <a href="/financehub/terms">Read the full disclaimer</a>.</span>' +
        '<span class="lang-tr">Bu ders genel eğitim içeriğidir; kişiye özel finansal, vergi veya hukuki tavsiye değildir. Kurallar, oranlar ve ürünler ülkeye göre değişir; karar vermeden önce güncel resmi kaynakları kontrol edin veya nitelikli bir profesyonelle görüşün. Yatırım, para kaybı dahil risk içerir. <a href="/financehub/terms">Sorumluluk reddinin tamamını okuyun</a>.</span></p>';
      body.insertAdjacentElement("afterend", note);
    }
  });
})();

// ---- News chrome: date + TCMB rates in the top strip, current section highlighted ----
(function () {
  function lang() { return document.documentElement.getAttribute("data-lang") === "tr" ? "tr" : "en"; }
  var rates = null;
  function paint() {
    var d = document.querySelector("[data-today]");
    if (d) d.textContent = new Intl.DateTimeFormat(lang() === "tr" ? "tr-TR" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
    var ul = document.querySelector("[data-rates]");
    if (!ul || !rates) return;
    var nf = new Intl.NumberFormat(lang() === "tr" ? "tr-TR" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    ul.innerHTML = ["USD", "EUR", "GBP"].filter(function (c) { return rates[c]; }).map(function (c) {
      return "<li><span>" + c + "/TRY</span> <strong>" + nf.format(rates[c]) + "</strong></li>";
    }).join("");
  }
  function num(v) { return v ? Number(v.doubleValue != null ? v.doubleValue : v.integerValue) : NaN; }
  function loadRates() {
    if (typeof firebaseConfig === "undefined" || !document.querySelector("[data-rates]")) return;
    fetch("https://firestore.googleapis.com/v1/projects/" + firebaseConfig.projectId + "/databases/(default)/documents/market/daily")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var f = j && j.fields && j.fields.rates && j.fields.rates.mapValue && j.fields.rates.mapValue.fields;
        if (!f) return;
        rates = {};
        Object.keys(f).forEach(function (c) { var x = f[c].mapValue && f[c].mapValue.fields; if (x) rates[c] = num(x.sell) || num(x.buy); });
        paint();
      })
      .catch(function () {});
  }
  function markSection() {
    var here = location.pathname.replace(/\/+$/, "/");
    var cat = new URLSearchParams(location.search).get("cat") || "";
    var isStory = !!new URLSearchParams(location.search).get("id");
    document.querySelectorAll(".section-nav a").forEach(function (a) {
      var u = new URL(a.getAttribute("href"), location.origin);
      var p = u.pathname.replace(/\/+$/, "/"), c = u.searchParams.get("cat") || "";
      var on = p === "/financehub/news/" ? (here === "/financehub/news/" && !isStory && c === cat) : here.indexOf(p) === 0;
      if (on) a.setAttribute("aria-current", "page");
    });
  }
  document.addEventListener("DOMContentLoaded", function () { paint(); loadRates(); markSection(); });
  document.addEventListener("langchange", paint);
})();
