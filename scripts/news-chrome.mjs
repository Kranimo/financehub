// Turns every page into a news-site layout and wording. Safe to re-run.
// Adds the top strip (date + TCMB rates) and the section bar, rebuilds the front page, news page and About page,
// and replaces "educational" wording with news wording while keeping the not-advice disclaimers.
// Usage: node scripts/news-chrome.mjs   (from the site root)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = path.join(ROOT, "scripts");
const read = (p) => fs.readFileSync(p, "utf8");
const write = (p, s) => fs.writeFileSync(p, s, "utf8");
const b = (en, tr) => `<span class="lang-en">${en}</span><span class="lang-tr">${tr}</span>`;
const mainOf = /<main id="main"[\s\S]*?<\/main>/;
const counts = {};
const bump = (k) => (counts[k] = (counts[k] || 0) + 1);

const TOPBAR = `<div class="topbar"><div class="container"><span class="tb-date" data-today></span><ul class="tb-rates" data-rates aria-label="Exchange rates (TCMB)"></ul><span class="tb-note">${b("Updated every morning", "Her sabah güncellenir")}</span></div></div>\n`;
const SECTIONS = [["", "Latest", "Son haberler"], ["economy", "Economy", "Ekonomi"], ["markets", "Markets", "Piyasalar"], ["central-banks", "Central banks", "Merkez bankaları"], ["turkey", "Turkey", "Türkiye"], ["world", "World", "Dünya"], ["personal-finance", "Personal finance", "Kişisel finans"]];
const SECTION_NAV = `<nav class="section-nav" aria-label="News sections"><div class="container">${SECTIONS.map(([k, en, tr]) => `<a href="/news/${k ? `?cat=${k}` : ""}">${b(en, tr)}</a>`).join("")}<span class="sn-sep" aria-hidden="true"></span><a href="/lessons">${b("Lessons", "Dersler")}</a><a href="/tools">${b("Tools", "Araçlar")}</a></div></nav>\n`;

const COPY = [
  // footer disclaimer (every page)
  ["FinanceHub provides general educational information only. It is not financial, investment, tax or legal advice",
   "FinanceHub publishes finance news and general information. It is not financial, investment, tax or legal advice"],
  ["FinanceHub yalnızca genel eğitim amaçlı bilgi sunar. Finansal, yatırım, vergi veya hukuki tavsiye değildir",
   "FinanceHub finans haberleri ve genel bilgiler yayımlar. Finansal, yatırım, vergi veya hukuki tavsiye değildir"],
  // sign-in page caption
  ["Financial literacy, explained simply.", "Daily finance news, explained clearly."],
  ["Finansal okuryazarlık, sade bir dille.", "Günlük finans haberleri, anlaşılır biçimde."],
  // privacy page
  ["You can read every lesson without an account, a form, or a cookie.", "You can read every story and lesson without an account, a form, or a cookie."],
  ["Tüm dersleri hesap, form veya çerez olmadan okuyabilirsiniz.", "Tüm haberleri ve dersleri hesap, form veya çerez olmadan okuyabilirsiniz."],
  ["FinanceHub is educational. It is not financial advice.", "FinanceHub publishes news and general information. It is not financial advice."],
  ["FinanceHub eğitim amaçlıdır. Finansal tavsiye değildir.", "FinanceHub haber ve genel bilgi yayımlar. Finansal tavsiye değildir."],
  ['<span class="lang-en">Educational use only</span><span class="lang-tr">Yalnızca eğitim amaçlı</span>', '<span class="lang-en">News and general information</span><span class="lang-tr">Haber ve genel bilgi</span>'],
  ["Everything on FinanceHub is general education.", "Everything on FinanceHub is general news and information."],
  ["FinanceHub'daki her şey genel eğitim içeriğidir.", "FinanceHub'daki her şey genel haber ve bilgi içeriğidir."],
  // terms page
  ["1. Educational information only, not advice", "1. News and general information only, not advice"],
  ["1. Yalnızca eğitim amaçlı bilgi, tavsiye değil", "1. Yalnızca haber ve genel bilgi, tavsiye değil"],
  ["FinanceHub publishes general information to help people learn about money.", "FinanceHub publishes finance news and general information about money and the economy."],
  ["FinanceHub, insanların para konusunda bilgi edinmesine yardımcı olmak için genel bilgi yayımlar.", "FinanceHub, para ve ekonomi hakkında finans haberleri ve genel bilgiler yayımlar."],
  ['content="FinanceHub provides general educational information only. It is not financial, investment, tax or legal advice. Read the full terms and disclaimer."', 'content="FinanceHub publishes finance news and general information, not financial, investment, tax or legal advice. Read the full terms and disclaimer."'],
];

// ---------- every page ----------
const files = [];
(function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if ([".git", "bot", "scripts", "docs", "node_modules"].includes(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) w(f); else if (e.name === "index.html") files.push(f); } })(ROOT);

for (const f of files) {
  let h = read(f), o = h;
  if (!h.includes('class="topbar"')) { h = h.replace('<header class="site-header">', TOPBAR + '<header class="site-header">'); bump("topbar"); }
  if (!h.includes('class="section-nav"')) { h = h.replace("</header>\n", "</header>\n" + SECTION_NAV); bump("section-nav"); }
  // the logo already links home, so the desktop menu drops "Home"
  h = h.replace(/(<nav class="site-nav" aria-label="Main">\s*)<a href="\/"[^>]*><span class="lang-en">Home<\/span><span class="lang-tr">Anasayfa<\/span><\/a>\s*/, (m, a) => { bump("home-link"); return a; });
  for (const [from, to] of COPY) if (h.includes(from)) { h = h.split(from).join(to); bump("copy"); }
  if (h !== o) write(f, h);
}

// ---------- front page ----------
{
  const p = path.join(ROOT, "index.html");
  let h = read(p);
  h = h.replace(mainOf, () => read(path.join(S, "home-news-main.html")).trim());
  write(p, h); bump("front-page");
}
// ---------- news page ----------
{
  const p = path.join(ROOT, "news/index.html");
  let h = read(p);
  h = h.replace(mainOf, () => read(path.join(S, "news-main.html")).trim());
  h = h.replace(/<title data-en="[^"]*" data-tr="[^"]*">[^<]*<\/title>/, '<title data-en="Latest news | FinanceHub" data-tr="Son haberler | FinanceHub">Latest news | FinanceHub</title>');
  write(p, h); bump("news-page");
}
// ---------- about page ----------
{
  const p = path.join(ROOT, "about/index.html");
  let h = read(p);
  h = h.replace(mainOf, () => read(path.join(S, "about-main.html")).trim());
  h = h.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="FinanceHub is a bilingual finance news site: daily economy, markets and central bank news with sources, plus lessons and calculators.">');
  h = h.replace(/<title data-en="[^"]*" data-tr="[^"]*">[^<]*<\/title>/, '<title data-en="About FinanceHub" data-tr="FinanceHub hakkında">About FinanceHub</title>');
  write(p, h); bump("about-page");
}
// ---------- welcome screen ----------
{
  const p = path.join(ROOT, "static/js/intro.js");
  let s = read(p);
  const R = [
    ['<span class=\\"en\\">Financial education</span><span class=\\"tr\\">Finansal eğitim</span>', '<span class=\\"en\\">Daily finance news</span><span class=\\"tr\\">Günlük finans haberleri</span>'],
    ['<span class=\\"en\\">Money, explained plainly.</span><span class=\\"tr\\">Para, sade bir dille.</span>', '<span class=\\"en\\">Economy and markets news, every morning.</span><span class=\\"tr\\">Her sabah ekonomi ve piyasa haberleri.</span>'],
    ['<span class=\\"en\\">Every lesson free</span><span class=\\"tr\\">Tüm dersler ücretsiz</span>', '<span class=\\"en\\">Updated every morning</span><span class=\\"tr\\">Her sabah güncellenir</span>'],
    ['<span class=\\"en\\">No sign-up needed</span><span class=\\"tr\\">Kayıt gerekmiyor</span>', '<span class=\\"en\\">Sources in every story</span><span class=\\"tr\\">Her haberde kaynak</span>'],
    ['<span class=\\"en\\">Educational content only. Not financial advice.</span><span class=\\"tr\\">Yalnızca eğitim amaçlıdır. Finansal tavsiye değildir.</span>', '<span class=\\"en\\">News and general information. Not financial advice.</span><span class=\\"tr\\">Haber ve genel bilgi. Finansal tavsiye değildir.</span>'],
  ];
  for (const [a, c] of R) if (s.includes(a)) { s = s.replace(a, c); bump("intro-copy"); }
  write(p, s);
}
console.log(JSON.stringify(counts));
