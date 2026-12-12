// /news/ : the latest-news list (optionally one section with ?cat=<section>), or a single story with ?id=<slug>.
import { fetchLatest, fetchPost, rowItem, catLabel, dateText, newsUrl, CATS, NOT_ADVICE } from "/financehub/static/js/news.js";
import { bi, tx, esc, icon } from "/financehub/static/js/topics.js";
import { SEED } from "/financehub/static/js/topics-seed.js";

const params = new URLSearchParams(location.search);
const slug = params.get("id");
const cat = CATS[params.get("cat")] ? params.get("cat") : "";
const views = document.querySelectorAll("[data-view]");
const show = (name) => views.forEach((v) => { v.hidden = v.getAttribute("data-view") !== name; });

function setTitle(en, tr, desc) {
  const t = document.querySelector("title");
  t.setAttribute("data-en", `${en} | FinanceHub`);
  t.setAttribute("data-tr", `${tr} | FinanceHub`);
  t.textContent = document.documentElement.getAttribute("data-lang") === "tr" ? `${tr} | FinanceHub` : `${en} | FinanceHub`;
  const d = document.querySelector('meta[name="description"]');
  if (d && desc) d.setAttribute("content", desc);
}

// ---------- single story ----------
function renderArticle(p) {
  const lessons = p.relatedLessons.map((s) => SEED.find((x) => x.slug === s)).filter(Boolean);
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  const updated = p.updatedAt && String(p.updatedAt) !== String(p.publishedAt);
  document.getElementById("news-article").innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/financehub/news/">${tx("News", "Haberler")}</a><span class="sep" aria-hidden="true">/</span><a href="/financehub/news/?cat=${esc(p.category)}">${catLabel(p.category)}</a></nav>
    <header class="news-article-head">
      <h1>${bi(p.title)}</h1>
      <p class="summary">${bi(p.summary)}</p>
      <p class="news-byline"><span>${dateText(p.publishedAt, true)}</span>${updated ? `<span>${tx("Updated", "Güncellendi")} ${dateText(p.updatedAt, true)}</span>` : ""}
        <span>${p.aiAssisted ? tx("Written with AI assistance from the sources below", "Aşağıdaki kaynaklardan yapay zekâ desteğiyle yazıldı") : tx("FinanceHub newsroom", "FinanceHub haber masası")}</span></p>
    </header>
    ${p.keyPoints.length ? `<section class="key-points" aria-labelledby="kp-h"><h2 id="kp-h">${tx("Key points", "Öne çıkanlar")}</h2><ul>${p.keyPoints.map((k) => `<li>${bi(k)}</li>`).join("")}</ul></section>` : ""}
    <div class="lesson-body">${p.body.map((x) => `<p>${bi(x)}</p>`).join("")}</div>
    ${p.sources.length ? `<section class="news-sources" aria-labelledby="src-h"><h2 id="src-h">${tx("Sources", "Kaynaklar")}</h2><ul>${p.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener nofollow">${esc(s.name)}<span class="src-host">${esc(host(s.url))}</span><span class="sr-only"> ${tx("(opens in a new tab)", "(yeni sekmede açılır)")}</span></a></li>`).join("")}</ul></section>` : ""}
    <aside class="lesson-note">${icon("warning-circle")}<p>${NOT_ADVICE}</p></aside>
    ${lessons.length ? `<section class="related" aria-labelledby="rl-h"><h2 id="rl-h">${tx("Understand the background", "Arka planı anlayın")}</h2><ul class="related-list">${lessons.map((l) => `<li><a href="/financehub/topic/${esc(l.slug)}">${bi(l.title)}</a></li>`).join("")}</ul></section>` : ""}`;
  setTitle(p.title.en, p.title.tr, p.summary.en);
  show("article");
}

async function articleSide(current) {
  const el = document.getElementById("article-side");
  try {
    const { posts } = await fetchLatest(7);
    const list = posts.filter((x) => x.slug !== current).slice(0, 6);
    el.innerHTML = list.length
      ? list.map((x) => `<li><a href="${esc(newsUrl(x.slug))}"><span class="news-cat">${catLabel(x.category)}</span>${bi(x.title)}</a></li>`).join("")
      : `<li class="news-empty">${tx("No other stories yet.", "Henüz başka haber yok.")}</li>`;
  } catch { el.innerHTML = ""; }
}

async function article() {
  try {
    const p = await fetchPost(slug);
    if (!p) return show("missing");
    renderArticle(p);
    articleSide(p.slug);
  } catch (err) {
    console.warn("News:", err);
    show("missing");
  }
}

// ---------- latest news list ----------
async function archive() {
  const list = document.getElementById("news-list");
  const more = document.getElementById("news-more");
  document.getElementById("section-links").innerHTML =
    `<li><a href="/financehub/news/"${cat ? "" : ' aria-current="page"'}>${tx("All sections", "Tüm bölümler")}</a></li>` +
    Object.keys(CATS).map((k) => `<li><a href="/financehub/news/?cat=${k}"${k === cat ? ' aria-current="page"' : ""}>${bi(CATS[k])}</a></li>`).join("");
  if (cat) {
    document.getElementById("archive-title").innerHTML = bi(CATS[cat]);
    document.getElementById("archive-sub").innerHTML = tx(`The latest ${CATS[cat].en.toLowerCase()} news from FinanceHub.`, `FinanceHub'dan en son ${CATS[cat].tr.toLocaleLowerCase("tr")} haberleri.`);
    setTitle(CATS[cat].en, CATS[cat].tr);
  }
  let posts = [], last = null;
  const render = () => {
    const shown = cat ? posts.filter((p) => p.category === cat) : posts;
    list.setAttribute("aria-busy", "false");
    list.innerHTML = shown.length ? shown.map((p) => rowItem(p)).join("") : `<li class="news-empty">${tx("No stories in this section yet.", "Bu bölümde henüz haber yok.")}</li>`;
  };
  const page = async () => {
    more.disabled = true;
    try {
      const r = await fetchLatest(20, last);
      posts = posts.concat(r.posts);
      last = r.last;
      more.hidden = r.done;
    } catch (err) {
      console.warn("News:", err);
      more.hidden = true;
    }
    more.disabled = false;
    render();
  };
  more.addEventListener("click", page);
  show("archive");
  await page();
}

if (slug) article(); else archive();
