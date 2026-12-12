// FinanceHub calculators. Everything runs in your browser: nothing you type is sent, saved or tracked.
// Results are illustrations for learning, not advice or a prediction of what will happen.
(function () {
  var root = document.querySelector("[data-calc]");
  if (!root) return;
  var kind = root.getAttribute("data-calc");
  var form = root.querySelector("form");
  var out = root.querySelector(".calc-out");

  function lang() { return document.documentElement.getAttribute("data-lang") === "tr" ? "tr" : "en"; }
  function t(en, tr) { return lang() === "tr" ? tr : en; }
  function num(name, fallback) {
    var el = form.elements[name];
    if (!el) return fallback;
    var v = parseFloat(String(el.value).replace(",", "."));
    return isFinite(v) ? v : fallback;
  }
  function cur() { var el = form.elements.cur; return el ? el.value : ""; }
  function money(x) {
    var s = new Intl.NumberFormat(lang() === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 2 }).format(x);
    return cur() ? (lang() === "tr" ? s + " " + cur() : cur() + s) : s;
  }
  function pct(x) { return new Intl.NumberFormat(lang() === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1 }).format(x) + "%"; }
  function row(label, value, strong) { return '<div class="calc-row' + (strong ? " strong" : "") + '"><dt>' + label + "</dt><dd>" + value + "</dd></div>"; }
  function invalid(msg) { out.innerHTML = '<p class="calc-msg">' + msg + "</p>"; }
  function split(a, b, la, lb) {
    var total = a + b, pa = total > 0 ? Math.round((a / total) * 100) : 0;
    return '<div class="calc-bar" role="img" aria-label="' + la + " " + pa + "%, " + lb + " " + (100 - pa) + '%"><span style="width:' + pa + '%"></span></div>' +
      '<p class="calc-legend"><i class="k1"></i>' + la + " " + pa + '% <i class="k2"></i>' + lb + " " + (100 - pa) + "%</p>";
  }
  function monthsText(m) {
    var y = Math.floor(m / 12), mo = m % 12, parts = [];
    if (y) parts.push(y + t(y === 1 ? " year" : " years", " yıl"));
    if (mo || !y) parts.push(mo + t(mo === 1 ? " month" : " months", " ay"));
    return parts.join(" ");
  }

  // ---------- compound growth ----------
  function compound() {
    var P = num("initial", 0), C = num("monthly", 0), rate = num("rate", 0), years = num("years", 0), infl = num("inflation", 0);
    if (P < 0 || C < 0 || rate < 0 || infl < 0 || !(years >= 1 && years <= 80) || rate > 100)
      return invalid(t("Enter zero or positive numbers, a yearly return up to 100, and 1 to 80 years.", "Sıfır veya pozitif sayılar, 100'e kadar yıllık getiri ve 1 ile 80 yıl arası süre girin."));
    var r = rate / 100 / 12, n = Math.round(years * 12), bal = P, put = P, rows = [];
    for (var m = 1; m <= n; m++) {
      bal = bal * (1 + r) + C; put += C;
      if (m % 12 === 0 || m === n) rows.push({ y: Math.round((m / 12) * 10) / 10, bal: bal, put: put });
    }
    var gain = bal - put, real = bal / Math.pow(1 + infl / 100, years);
    var html = '<p class="calc-big">' + money(bal) + '</p><p class="calc-sub">' + t("Estimated balance after ", "Tahmini bakiye, ") + years + t(" years", " yıl sonra") + "</p>" +
      "<dl>" + row(t("Money you put in", "Yatırdığınız para"), money(put)) + row(t("Growth earned", "Kazanılan büyüme"), money(gain)) +
      (infl > 0 ? row(t("Value in today's money", "Bugünkü paranın değeriyle"), money(real)) : "") + "</dl>" +
      split(put, Math.max(gain, 0), t("Put in", "Yatırılan"), t("Growth", "Büyüme")) +
      '<details><summary>' + t("Year by year", "Yıl yıl") + '</summary><div class="calc-table"><table><thead><tr><th scope="col">' + t("Year", "Yıl") + '</th><th scope="col">' + t("Put in", "Yatırılan") + '</th><th scope="col">' + t("Balance", "Bakiye") + "</th></tr></thead><tbody>" +
      rows.map(function (x) { return "<tr><td>" + x.y + "</td><td>" + money(x.put) + "</td><td>" + money(x.bal) + "</td></tr>"; }).join("") + "</tbody></table></div></details>";
    out.innerHTML = html;
  }

  // ---------- 50/30/20 budget ----------
  function budget() {
    var inc = num("income", 0);
    if (!(inc > 0)) return invalid(t("Enter your monthly income after tax.", "Vergi sonrası aylık gelirinizi girin."));
    var cats = [
      { k: "needs", en: "Needs", tr: "İhtiyaçlar", share: 0.5 },
      { k: "wants", en: "Wants", tr: "İstekler", share: 0.3 },
      { k: "save", en: "Savings or debt repayment", tr: "Birikim veya borç ödeme", share: 0.2 },
    ];
    var any = false;
    var body = cats.map(function (c) {
      var target = inc * c.share, actual = num(c.k, NaN), cell = "–", note = "";
      if (isFinite(actual) && actual >= 0) {
        any = true;
        var share = (actual / inc) * 100, diff = actual - target;
        cell = money(actual) + " (" + pct(share) + ")";
        note = Math.abs(share - c.share * 100) < 1 ? t("close to the guideline", "ölçüte yakın") : diff > 0 ? t("above the guideline", "ölçütün üzerinde") : t("below the guideline", "ölçütün altında");
      }
      return "<tr><th scope=\"row\">" + t(c.en, c.tr) + "</th><td>" + Math.round(c.share * 100) + "% = " + money(target) + "</td><td>" + cell + "</td><td>" + note + "</td></tr>";
    }).join("");
    var spent = ["needs", "wants", "save"].reduce(function (s, k) { var v = num(k, NaN); return s + (isFinite(v) && v > 0 ? v : 0); }, 0);
    out.innerHTML = '<p class="calc-sub">' + t("A 50/30/20 split of ", "Şu gelirin 50/30/20 dağılımı: ") + "<strong>" + money(inc) + "</strong></p>" +
      '<div class="calc-table"><table><thead><tr><th scope="col">' + t("Category", "Kategori") + '</th><th scope="col">' + t("Guideline", "Ölçüt") + '</th><th scope="col">' + t("Your plan", "Sizin planınız") + '</th><th scope="col">' + t("Compared with the guideline", "Ölçütle karşılaştırma") + "</th></tr></thead><tbody>" + body + "</tbody></table></div>" +
      (any ? "<dl>" + row(t("Total of your plan", "Planınızın toplamı"), money(spent)) + row(t("Left unassigned", "Atanmamış kalan"), money(inc - spent)) + "</dl>" : '<p class="calc-sub">' + t("Optional: fill in your own amounts to compare.", "İsteğe bağlı: karşılaştırmak için kendi tutarlarınızı girin.") + "</p>");
  }

  // ---------- loan payment ----------
  function loan() {
    var P = num("amount", 0), rate = num("rate", 0), years = num("years", 0), extra = num("extra", 0);
    if (!(P > 0) || rate < 0 || rate > 200 || !(years > 0 && years <= 50) || extra < 0)
      return invalid(t("Enter a loan amount above zero, a yearly rate from 0 to 200, a term up to 50 years, and an extra payment of zero or more.", "Sıfırdan büyük bir kredi tutarı, 0 ile 200 arası yıllık oran, en fazla 50 yıllık vade ve sıfır veya daha fazla ek ödeme girin."));
    var n = Math.round(years * 12), r = rate / 100 / 12;
    var pay = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
    var total = pay * n, interest = total - P, i1 = P * r;
    var html = '<p class="calc-big">' + money(pay) + '</p><p class="calc-sub">' + t("Estimated monthly payment", "Tahmini aylık ödeme") + "</p>" +
      "<dl>" + row(t("Total you repay", "Toplam geri ödeme"), money(total)) + row(t("Total interest", "Toplam faiz"), money(interest)) +
      row(t("First month: interest", "İlk ay: faiz"), money(i1)) + row(t("First month: toward the loan", "İlk ay: krediye giden"), money(pay - i1)) + "</dl>" +
      split(P, Math.max(interest, 0), t("Loan amount", "Kredi tutarı"), t("Interest", "Faiz"));
    if (extra > 0) {
      var bal = P, paid = 0, m = 0;
      while (bal > 0.005 && m < 1200) {
        var i = bal * r, princ = pay + extra - i;
        if (princ <= 0) break;
        princ = Math.min(princ, bal); bal -= princ; paid += i; m++;
      }
      html += '<h3 class="calc-h">' + t("With an extra payment of ", "Aylık ek ödeme ile: ") + money(extra) + t(" a month", "") + "</h3><dl>" +
        row(t("Paid off in", "Kapanma süresi"), monthsText(m)) + row(t("Time saved", "Kazanılan süre"), monthsText(Math.max(n - m, 0))) +
        row(t("Interest saved", "Tasarruf edilen faiz"), money(Math.max(interest - paid, 0)), true) + "</dl>";
    }
    out.innerHTML = html;
  }

  // ---------- emergency fund ----------
  function emergency() {
    var keys = ["housing", "food", "transport", "debts", "other"];
    var vals = keys.map(function (k) { return num(k, 0); });
    if (vals.some(function (v) { return v < 0; }) || num("saved", 0) < 0 || num("saving", 0) < 0)
      return invalid(t("Enter zero or positive amounts.", "Sıfır veya pozitif tutarlar girin."));
    var essentials = vals.reduce(function (a, b) { return a + b; }, 0);
    if (!(essentials > 0)) return invalid(t("Enter your essential monthly costs.", "Aylık zorunlu giderlerinizi girin."));
    var months = num("months", 3), saved = num("saved", 0), saving = num("saving", 0);
    var target = essentials * months, gap = Math.max(target - saved, 0), prog = Math.min(100, Math.round((saved / target) * 100));
    var when = gap === 0 ? t("You have reached this target.", "Bu hedefe ulaştınız.") :
      saving > 0 ? t("About ", "Yaklaşık ") + monthsText(Math.ceil(gap / saving)) + t(" at ", ", aylık ") + money(saving) + t(" a month.", " ile.") :
      t("Enter a monthly saving amount to estimate the time.", "Süreyi tahmin etmek için aylık birikim tutarı girin.");
    out.innerHTML = '<p class="calc-big">' + money(target) + '</p><p class="calc-sub">' + t("Target for ", "Hedef: ") + months + t(" months of essentials", " aylık zorunlu gider") + "</p>" +
      "<dl>" + row(t("Essential costs per month", "Aylık zorunlu giderler"), money(essentials)) + row(t("Saved so far", "Şimdiye kadar biriken"), money(saved)) + row(t("Still to go", "Kalan"), money(gap), true) + "</dl>" +
      '<div class="calc-bar" role="img" aria-label="' + t("Progress", "İlerleme") + " " + prog + '%"><span style="width:' + prog + '%"></span></div><p class="calc-legend">' + t("Progress: ", "İlerleme: ") + prog + "%</p>" +
      '<p class="calc-sub">' + when + "</p>";
  }

  var run = { compound: compound, budget: budget, loan: loan, emergency: emergency }[kind];
  if (!run) return;
  form.addEventListener("input", run);
  form.addEventListener("change", run);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  document.addEventListener("langchange", run);
  run();
})();
