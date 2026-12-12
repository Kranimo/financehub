// FinanceHub intro. Shown once per visit (sessionStorage) on public pages; stays until the visitor enters.
// The inline script in <head> adds html.fh-intro-on when it should play, which covers the page on first paint.
(function () {
  var root = document.documentElement;
  if (!root.classList.contains("fh-intro-on")) return;
  window.__fhIntro = true;

  var TEMPLATE = "<div id=\"fh-intro\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"fh-intro-word\">\n  <div class=\"aura\" aria-hidden=\"true\"></div>\n  <div class=\"spot\" aria-hidden=\"true\"></div>\n  <div class=\"vignette\" aria-hidden=\"true\"></div>\n  <div class=\"corner r langs\" role=\"group\" aria-label=\"Language / Dil\"><button type=\"button\" data-l=\"en\" lang=\"en\">EN</button><span class=\"sep\" aria-hidden=\"true\"></span><button type=\"button\" data-l=\"tr\" lang=\"tr\">TR</button></div>\n  <div class=\"stage\">\n    <div class=\"kicker\"><span class=\"en\">Daily finance news</span><span class=\"tr\">Günlük finans haberleri</span></div>\n    <div class=\"word\" id=\"fh-intro-word\">FinanceHub</div>\n    <div class=\"rule\" aria-hidden=\"true\"></div>\n    <p class=\"tag\"><span class=\"en\">Economy and markets news, every morning.</span><span class=\"tr\">Her sabah ekonomi ve piyasa haberleri.</span></p>\n    <ul class=\"trust\">\n      <li><span class=\"en\">Updated every morning</span><span class=\"tr\">Her sabah güncellenir</span></li>\n      <li><span class=\"en\">Sources in every story</span><span class=\"tr\">Her haberde kaynak</span></li>\n      <li><span class=\"en\">English and Türkçe</span><span class=\"tr\">Türkçe ve English</span></li>\n    </ul>\n    <p class=\"notice\" id=\"fh-notice\"><span class=\"en\">FinanceHub is free because of ads. By entering, you accept ads from Google AdSense, which may set cookies. <a href=\"/financehub/privacy#cookies\">Read the policy</a></span><span class=\"tr\">FinanceHub reklamlar sayesinde ücretsizdir. Giriş yaparak, çerez yerleştirebilen Google AdSense reklamlarını kabul etmiş olursunuz. <a href=\"/financehub/privacy#cookies\">Politikayı okuyun</a></span></p>\n    <button class=\"enter\" type=\"button\" aria-describedby=\"fh-notice\"><span class=\"en acc\">Accept &amp; enter</span><span class=\"en ent\">Enter</span><span class=\"tr acc\">Kabul et ve gir</span><span class=\"tr ent\">Giriş</span><i class=\"ph ph-arrow-right\" aria-hidden=\"true\"></i></button>\n  </div>\n  <p class=\"foot\"><span class=\"en\">News and general information. Not financial advice.</span><span class=\"tr\">Haber ve genel bilgi. Finansal tavsiye değildir.</span></p>\n</div>\n";

  function setLang(l) {
    if (window.FinanceHubLang) window.FinanceHubLang.applyLang(l);
    else root.setAttribute("data-lang", l);
    document.querySelectorAll("#fh-intro .langs button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.l === l));
    });
  }

  document.body.insertAdjacentHTML("beforeend", TEMPLATE);
  var d = document.getElementById("fh-intro");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hidden = [];

  // Keep keyboard and screen-reader focus inside the intro while it is open.
  Array.prototype.forEach.call(document.body.children, function (el) {
    if (el !== d && !el.hasAttribute("inert") && el.tagName !== "SCRIPT") { el.setAttribute("inert", ""); hidden.push(el); }
  });

  if (window.FinanceHubConsent && window.FinanceHubConsent.has()) d.classList.add("consented");
  setLang(root.getAttribute("data-lang") || "en");
  d.querySelectorAll(".langs button").forEach(function (b) {
    b.addEventListener("click", function (e) { e.stopPropagation(); setLang(b.dataset.l); });
  });

  // Start once the logo font is ready (max 1.5s wait).
  var started = false;
  function start() { if (started) return; started = true; d.classList.add("go"); var eb = d.querySelector("button.enter"); if (eb) eb.focus({ preventScroll: true }); }
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('1em "Baleday"'), document.fonts.load('1em "Geist"')]).then(start, start);
    setTimeout(start, 1500);
  } else start();

  // Soft spotlight that follows the pointer (desktop only). Updates CSS variables, nothing else.
  var raf = 0;
  function onMove(e) {
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      d.style.setProperty("--x", e.clientX + "px");
      d.style.setProperty("--y", e.clientY + "px");
    });
  }
  if (!reduce && window.matchMedia("(pointer: fine)").matches) {
    d.addEventListener("pointermove", onMove);
    setTimeout(function () { d.classList.add("ready"); }, 3500);
  }

  var gone = false;
  function enter() {
    if (gone) return;
    gone = true;
    try { sessionStorage.setItem("fh_intro_seen", "1"); } catch (e) {}
    d.removeEventListener("pointermove", onMove);
    d.classList.add("leaving");
    hidden.forEach(function (el) { el.removeAttribute("inert"); });

    setTimeout(function () {
      root.classList.remove("fh-intro-on");
      root.classList.add("fh-revealing");
      d.classList.add("leave");
      if (!reduce) {
        var seam = document.createElement("div");
        seam.className = "fh-seam";
        seam.setAttribute("aria-hidden", "true");
        document.body.appendChild(seam);
        setTimeout(function () { seam.remove(); }, 2000);
      }
    }, reduce ? 0 : 450);

    setTimeout(function () {
      d.remove();
      root.classList.remove("fh-revealing");
      var main = document.getElementById("main");
      if (main) { main.setAttribute("tabindex", "-1"); main.focus({ preventScroll: true }); main.removeAttribute("tabindex"); }
    }, reduce ? 500 : 1950);
  }
  // Entering is the only way in and doubles as accepting ads and cookies: no click-anywhere, no Escape.
  d.querySelector("button.enter").addEventListener("click", function () {
    if (window.FinanceHubConsent) window.FinanceHubConsent.accept();
    enter();
  });
})();
