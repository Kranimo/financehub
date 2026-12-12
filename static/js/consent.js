// Ads and cookies. FinanceHub is funded by ads, so entering the site means accepting Google AdSense.
// Acceptance happens on the welcome screen (intro.js calls accept()). On pages where that screen does not
// show (sign-in, admin, or if it failed to load) a banner asks instead. Ads load only after acceptance.
// Theme, language, music and the sign-in session are strictly necessary storage and need no consent.
(function () {
  var STORAGE_KEY = "fh_consent_v1";
  var MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000; // ask again after about six months
  var ADS_CLIENT = "ca-pub-3031353487076105";
  var root = document.documentElement;
  var banner = null;
  var adsLoaded = false;
  // Search and ad crawlers get the page without the welcome screen so they can read every lesson.
  var BOT = /Googlebot|Mediapartners-Google|AdsBot-Google|bingbot/i.test(navigator.userAgent);

  try { localStorage.removeItem("finlearn_kvkk_consent_date"); } catch (e) {} // retired popup

  function has() {
    try {
      var v = JSON.parse(localStorage.getItem(STORAGE_KEY));
      // Records from older builds that stored an explicit "no" do not count as acceptance.
      return !!(v && v.ads !== false && Date.now() - v.t < MAX_AGE_MS);
    } catch (e) { return false; }
  }

  function loadAds() {
    if (adsLoaded) return;
    // Ad units exist only on content pages (home, About, lessons). Nothing from Google loads anywhere else.
    var rail = document.getElementById("ad-sidebar");
    if (!rail) return;
    adsLoaded = true;
    var s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + ADS_CLIENT;
    s.onload = function () {
      if (!rail) return;
      rail.hidden = false;
      root.classList.add("ads-on");
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    };
    document.head.appendChild(s);
  }

  function accept() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ t: Date.now() })); } catch (e) {}
    if (banner) { banner.remove(); banner = null; }
    loadAds();
  }

  function openBanner() {
    if (banner || has()) return;
    banner = document.createElement("section");
    banner.id = "consent-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-modal", "false");
    banner.setAttribute("aria-labelledby", "consent-title");
    banner.setAttribute("aria-describedby", "consent-text");
    banner.tabIndex = -1;
    banner.innerHTML =
      '<h2 id="consent-title"><span class="lang-en">Ads and cookies</span><span class="lang-tr">Reklamlar ve çerezler</span></h2>' +
      '<p id="consent-text"><span class="lang-en">FinanceHub is free because of ads. Continuing means you accept ads from Google AdSense, which may set cookies on your device. The site itself sets none.</span>' +
      '<span class="lang-tr">FinanceHub reklamlar sayesinde ücretsizdir. Devam etmeniz, cihazınıza çerez yerleştirebilen Google AdSense reklamlarını kabul ettiğiniz anlamına gelir. Site kendisi çerez yerleştirmez.</span> ' +
      '<a href="/financehub/privacy#cookies"><span class="lang-en">Read the policy</span><span class="lang-tr">Politikayı okuyun</span></a></p>' +
      '<div class="consent-actions">' +
      '<button type="button" class="btn btn-primary" data-accept><span class="lang-en">Accept and continue</span><span class="lang-tr">Kabul et ve devam et</span></button>' +
      "</div>";
    var header = document.querySelector(".site-header");
    document.body.insertBefore(banner, header || document.body.firstChild);
    banner.querySelector("[data-accept]").addEventListener("click", accept);
  }

  function whenIntroDone(fn) {
    if (!root.classList.contains("fh-intro-on")) return fn();
    var mo = new MutationObserver(function () {
      if (!root.classList.contains("fh-intro-on")) { mo.disconnect(); fn(); }
    });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
  }

  window.FinanceHubConsent = { has: has, accept: accept };

  document.addEventListener("DOMContentLoaded", function () {
    if (BOT) { loadAds(); return; }
    if (has()) loadAds();
    else whenIntroDone(openBanner); // if the welcome screen collects acceptance, openBanner sees has() and stays quiet
  });
})();
