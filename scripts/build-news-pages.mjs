// Builds the news pages from existing page chrome and adds "News" to the menus. Safe to re-run.
// Usage: node scripts/build-news-pages.mjs   (from the site root)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = path.join(ROOT, "scripts");
const read = (p) => fs.readFileSync(p, "utf8");
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s, "utf8"); };
const must = (c, m) => { if (!c) throw new Error(m); };
const mainOf = /<main id="main"[\s\S]*?<\/main>/;
const setTitle = (h, en, tr, desc) => h
  .replace(/<title data-en="[^"]*" data-tr="[^"]*">[^<]*<\/title>/, `<title data-en="${en}" data-tr="${tr}">${en}</title>`)
  .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);

// ---- home page: news feed ----
{
  const p = path.join(ROOT, "index.html");
  let h = read(p);
  if (!h.includes('class="news-home"')) {
    must(mainOf.test(h), "home main not found");
    h = h.replace(mainOf, () => read(path.join(S, "home-news-main.html")).trim());
    h = h.replace('<script type="module" src="/static/js/home.js"></script>', '<script type="module" src="/static/js/news-home.js"></script>');
    h = setTitle(h, "FinanceHub | Daily Finance News", "FinanceHub | Günlük Finans Haberleri", "Daily economy, markets and central bank news in English and Turkish, with sources, plus free lessons and calculators.");
    write(p, h);
    console.log("home: news feed");
  }
}

// ---- /news/ : archive + article (About chrome, keeps the ad slot) ----
{
  const about = read(path.join(ROOT, "about/index.html"));
  let h = about.replace(mainOf, () => read(path.join(S, "news-main.html")).trim());
  h = h.replace(/ class="active" aria-current="page"/g, "");
  h = setTitle(h, "Finance News | FinanceHub", "Finans Haberleri | FinanceHub", "Daily finance news from official sources and trusted outlets, explained in English and Turkish.");
  h = h.replace('<script src="/static/js/lang.js"></script>', '<script type="module" src="/static/js/news-page.js"></script>\n<script src="/static/js/lang.js"></script>');
  write(path.join(ROOT, "news/index.html"), h);
  console.log("news page written");
}

// ---- /admin/news/ : admin chrome from the sign-in page (noindex, no ads) ----
{
  const login = read(path.join(ROOT, "login/index.html"));
  let h = login.replace(mainOf, () => read(path.join(S, "admin-news-main.html")).trim());
  h = h.replace(/ class="active" aria-current="page"/g, "");
  h = setTitle(h, "News admin | FinanceHub", "Haber yönetimi | FinanceHub", "Manage FinanceHub news.");
  h = h.replace('<script src="/static/js/lang.js"></script>', '<script type="module" src="/static/js/admin-news.js"></script>\n<script src="/static/js/lang.js"></script>');
  must(h.includes("noindex"), "admin chrome must be noindex");
  write(path.join(ROOT, "admin/news/index.html"), h);
  console.log("admin news page written");
}

// ---- lessons admin: link to the news admin ----
{
  const p = path.join(ROOT, "admin/index.html");
  let h = read(p);
  const btn = '<button class="btn btn-primary" type="button" id="new-topic">';
  if (!h.includes('href="/admin/news/"') && h.includes(btn)) {
    h = h.replace(btn, '<a class="btn btn-ghost" href="/admin/news/"><span class="lang-en">Manage news</span><span class="lang-tr">Haberleri yönet</span></a>\n        ' + btn);
    write(p, h);
    console.log("lessons admin: news link");
  }
}

// ---- "News" in the menus of every page ----
const files = [];
(function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if ([".git", "node_modules", "bot", "scripts"].includes(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) w(f); else if (e.name === "index.html") files.push(f); } })(ROOT);
let n = 0;
for (const f of files) {
  let h = read(f);
  if (h.includes('href="/news/"><span class="lang-en">News')) continue;
  const re = /<a href="\/lessons"[^>]*>(?:(?!<\/a>)[\s\S])*<\/a>/g;
  const out = h.replace(re, (m) => (m.includes("ph-caret-right")
    ? '<a href="/news/"><span class="lang-en">News</span><span class="lang-tr">Haberler</span><i class="ph ph-caret-right" aria-hidden="true"></i></a>'
    : '<a href="/news/"><span class="lang-en">News</span><span class="lang-tr">Haberler</span></a>') + m);
  if (out !== h) { write(f, out); n++; }
}
{
  const p = path.join(ROOT, "news/index.html");
  write(p, read(p).replace(/<a href="\/news\/">/g, '<a href="/news/" class="active" aria-current="page">'));
}
console.log("menus updated:", n, "pages");

// ---- sitemap ----
{
  const p = path.join(ROOT, "sitemap.xml");
  let s = read(p);
  if (!s.includes("/news/</loc>")) {
    s = s.replace("<loc>https://financehub.company/lessons</loc>", "<loc>https://financehub.company/news/</loc><lastmod>2026-10-18</lastmod></url>\n  <url><loc>https://financehub.company/lessons</loc>");
    write(p, s);
    console.log("sitemap: /news/ added");
  }
}
