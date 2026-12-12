// Shared news helpers for the public pages (home feed, archive, article) and the admin panel.
// Published posts live in "news" (public read). Drafts and hidden posts live in "news_drafts" (admins only).
import {
  collection, doc, getDoc, getDocs, query, orderBy, limit, startAfter,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { db, bi, tx, esc, icon } from "/financehub/static/js/topics.js";

export const CATS = {
  economy: { en: "Economy", tr: "Ekonomi", icon: "globe-hemisphere-west" },
  markets: { en: "Markets", tr: "Piyasalar", icon: "chart-line-up" },
  "central-banks": { en: "Central banks", tr: "Merkez bankaları", icon: "bank" },
  turkey: { en: "Turkey", tr: "Türkiye", icon: "buildings" },
  world: { en: "World", tr: "Dünya", icon: "globe-hemisphere-west" },
  "personal-finance": { en: "Personal finance", tr: "Kişisel finans", icon: "wallet" },
};
export const catLabel = (k) => (CATS[k] ? bi(CATS[k]) : bi({ en: "News", tr: "Haber" }));
export const newsUrl = (slug) => `/financehub/news/?id=${encodeURIComponent(slug)}`;

const lang = () => (document.documentElement.getAttribute("data-lang") === "tr" ? "tr" : "en");

// Firestore timestamps, ISO strings and millis all become a Date.
export function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === "function") return v.toDate();
  const d = new Date(v);
  return isNaN(d) ? null : d;
}
export function dateText(v, withTime = false) {
  const d = toDate(v);
  if (!d) return "";
  const fmt = (l) => new Intl.DateTimeFormat(l === "tr" ? "tr-TR" : "en-GB", withTime
    ? { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "long", year: "numeric" }).format(d);
  return tx(fmt("en"), fmt("tr"));
}

export function normalizePost(id, x) {
  const pair = (p) => ({ en: p?.en || "", tr: p?.tr || p?.en || "" });
  return {
    slug: x.slug || id,
    category: CATS[x.category] ? x.category : "economy",
    title: pair(x.title),
    summary: pair(x.summary),
    body: (x.body || []).map(pair),
    keyPoints: (x.keyPoints || []).map(pair),
    sources: (x.sources || []).filter((s) => s && /^https?:\/\//.test(s.url || "")).map((s) => ({ name: s.name || s.url, url: s.url })),
    relatedLessons: x.relatedLessons || [],
    publishedAt: x.publishedAt || x.createdAt || null,
    updatedAt: x.updatedAt || null,
    createdBy: x.createdBy || "admin",
    aiAssisted: !!x.aiAssisted,
    status: x.status || "published",
    checkNotes: x.checkNotes || [],
  };
}

// ---------- reads ----------
export async function fetchLatest(n = 12, after = null) {
  const parts = [collection(db, "news"), orderBy("publishedAt", "desc")];
  if (after) parts.push(startAfter(after));
  parts.push(limit(n));
  const snap = await getDocs(query(...parts));
  const posts = [];
  snap.forEach((d) => posts.push(normalizePost(d.id, d.data())));
  return { posts, last: snap.docs[snap.docs.length - 1] || null, done: snap.size < n };
}
export async function fetchPost(slug) {
  const s = await getDoc(doc(db, "news", slug));
  return s.exists() ? normalizePost(s.id, s.data()) : null;
}
export async function fetchMarket() {
  const s = await getDoc(doc(db, "market", "daily"));
  return s.exists() ? s.data() : null;
}

// ---------- rendering ----------
export function card(p, lead = false) {
  return `
    <a class="news-card${lead ? " news-card--lead" : ""}" href="${esc(newsUrl(p.slug))}">
      <span class="news-meta"><span class="news-cat">${catLabel(p.category)}</span><span class="news-date">${whenText(p.publishedAt)}</span></span>
      <h3>${bi(p.title)}</h3>
      <p>${bi(p.summary)}</p>
      ${lead ? `<span class="news-go">${tx("Read the story", "Haberi oku")}${icon("arrow-right")}</span>` : ""}
    </a>`;
}

// "14:20" for today's stories, the date for older ones.
export function whenText(v) {
  const d = toDate(v);
  if (!d) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    const t = (l) => new Intl.DateTimeFormat(l === "tr" ? "tr-TR" : "en-GB", { hour: "2-digit", minute: "2-digit" }).format(d);
    return tx(`Today, ${t("en")}`, `Bugün, ${t("tr")}`);
  }
  return dateText(d);
}

// Compact headline used in "Top stories" next to the lead.
export function topItem(p) {
  return `
    <a class="top-item" href="${esc(newsUrl(p.slug))}">
      <span class="news-meta"><span class="news-cat">${catLabel(p.category)}</span><span class="news-date">${whenText(p.publishedAt)}</span></span>
      <h3>${bi(p.title)}</h3>
    </a>`;
}

// One row of a news list: time and section on the left, headline and summary on the right.
export function rowItem(p, withSummary = true) {
  return `
    <li class="row-item">
      <span class="row-when">${whenText(p.publishedAt)}<span class="news-cat">${catLabel(p.category)}</span></span>
      <a class="row-main" href="${esc(newsUrl(p.slug))}"><h3>${bi(p.title)}</h3>${withSummary ? `<p>${bi(p.summary)}</p>` : ""}</a>
    </li>`;
}

export function ratesHtml(m) {
  if (!m || !m.rates) return "";
  const nf = (l, v) => new Intl.NumberFormat(l === "tr" ? "tr-TR" : "en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(v);
  const items = ["USD", "EUR", "GBP"].filter((c) => m.rates[c]).map((c) => {
    const r = m.rates[c];
    const v = r.sell || r.buy;
    return `<li><span class="rate-pair">${c}/TRY</span><span class="rate-val">${tx(nf("en", v), nf("tr", v))}</span></li>`;
  }).join("");
  return `<ul class="rates-list">${items}</ul><p class="rates-note">${tx(
    `Indicative selling rates from the Central Bank of the Republic of Türkiye (TCMB) for ${esc(m.date || "")}. For information only.`,
    `Türkiye Cumhuriyet Merkez Bankası (TCMB) gösterge satış kurları, ${esc(m.date || "")}. Yalnızca bilgi amaçlıdır.`)}</p>`;
}

export const NOT_ADVICE = tx(
  'This is news and general information, not financial or investment advice. Markets move quickly and details can change after publication, so check the original sources. <a href="/financehub/terms">Read the full disclaimer</a>.',
  'Bu bir haber ve genel bilgidir; finansal veya yatırım tavsiyesi değildir. Piyasalar hızlı değişir ve ayrıntılar yayından sonra değişebilir; orijinal kaynakları kontrol edin. <a href="/financehub/terms">Sorumluluk reddinin tamamını okuyun</a>.'
);
