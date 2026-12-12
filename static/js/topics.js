// Shared lesson ("topic") data layer and renderers.
// Lessons live in the Firestore "topics" collection (document id = slug).
// While that collection is empty, the site keeps showing the built-in lessons
// that are baked into the static HTML (see topics-seed.js).

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  query,
  orderBy,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { SEED } from "/financehub/static/js/topics-seed.js";

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Slugs that have their own pre-built page at /topic/<slug>.
// Lessons that exist only in the database and are kept off the public site (trading instructions read like advice).
const HIDDEN_SLUGS = new Set(["riskmanagement"]);
export const STATIC_SLUGS = new Set(SEED.map((t) => t.slug));

// Icons admins can pick from (Phosphor names).
export const ICON_CHOICES = [
  "chart-line-up", "trend-up", "trend-down", "chart-pie-slice", "scroll", "basket",
  "plant", "receipt", "piggy-bank", "credit-card", "wallet", "coins",
  "hand-coins", "currency-circle-dollar", "bank", "buildings", "house", "briefcase",
  "sun-horizon", "scales", "globe-hemisphere-west", "percent", "calculator", "shield-check",
  "lightbulb", "target", "graduation-cap", "book-open-text", "newspaper", "lock-key",
];

// ---------- small helpers ----------
export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Bilingual text using the site's lang-en / lang-tr switch. Missing Turkish falls back to English.
export function bi(pair, tag = "span") {
  const en = esc(pair?.en ?? "");
  const tr = esc(pair?.tr || pair?.en || "");
  return `<${tag} class="lang-en">${en}</${tag}><${tag} class="lang-tr">${tr}</${tag}>`;
}

export function tx(en, tr, tag = "span") {
  return `<${tag} class="lang-en">${en}</${tag}><${tag} class="lang-tr">${tr}</${tag}>`;
}

export function icon(name, extra = "") {
  const safe = String(name || "book-open-text").replace(/[^a-z0-9-]/g, "");
  return `<i class="ph ph-${safe}${extra ? " " + extra : ""}" aria-hidden="true"></i>`;
}

export function topicUrl(slug) {
  return STATIC_SLUGS.has(slug) ? `/financehub/topic/${slug}` : `/financehub/topic/?s=${encodeURIComponent(slug)}`;
}

function lessonCount(n) {
  return tx(`${n} lesson${n === 1 ? "" : "s"}`, `${n} ders`);
}

export function normalize(t) {
  return {
    slug: t.slug,
    order: Number(t.order) || 0,
    icon: t.icon || "book-open-text",
    category: { en: t.category?.en || "", tr: t.category?.tr || "" },
    title: { en: t.title?.en || "", tr: t.title?.tr || "" },
    summary: { en: t.summary?.en || "", tr: t.summary?.tr || "" },
    paragraphs: (t.paragraphs || []).map((p) => ({ en: p.en || "", tr: p.tr || "" })),
  };
}

function signature(list) {
  return JSON.stringify(list.map(normalize));
}
// True when Firestore holds exactly the built-in lessons, so the static HTML is already correct.
export function matchesSeed(list) {
  return signature(list) === signature(SEED);
}

// ---------- data ----------
// Lessons exactly as stored in the database (the admin panel edits these).
export async function fetchStoredTopics() {
  const snap = await getDocs(query(collection(db, "topics"), orderBy("order")));
  const list = [];
  snap.forEach((d) => list.push(normalize({ ...d.data(), slug: d.id })));
  return list;
}

// What visitors see: the stored lessons plus any built-in lesson not in the database yet (matched by slug),
// so new built-in lessons show up right away and the admin "Add lessons" button only makes them editable.
export async function fetchTopics() {
  const stored = await fetchStoredTopics();
  const have = new Set(stored.map((t) => t.slug));
  const extras = SEED.filter((t) => !have.has(t.slug)).map(normalize);
  return stored.concat(extras).filter((t) => !HIDDEN_SLUGS.has(t.slug)).sort((a, b) => a.order - b.order);
}

// Groups in order of first appearance; category identity is its English name.
export function groupByCategory(list) {
  const groups = [];
  const byKey = new Map();
  list.forEach((t) => {
    const key = (t.category.en || "").trim().toLowerCase();
    if (!byKey.has(key)) {
      const g = { key, category: t.category, items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    byKey.get(key).items.push(t);
  });
  return groups;
}

// ---------- home ----------
function tile(t, kind, style = "") {
  const url = esc(topicUrl(t.slug));
  if (kind === "feature") {
    return `
      <a class="tile tile--feature${style}" href="${url}">
        <img class="bg" src="/financehub/static/images/chart-bg.png" alt="" loading="lazy" width="971" height="457">
        <span class="ph-icon">${icon(t.icon)}</span>
        ${icon("arrow-up-right", "go")}
        <h3>${bi(t.title)}</h3>
        <p>${bi(t.summary)}</p>
      </a>`;
  }
  if (kind === "wide") {
    return `
      <a class="tile tile--wide" href="${url}">
        <span class="ph-icon">${icon(t.icon)}</span>
        <span class="text"><h3>${bi(t.title)}</h3><p>${bi(t.summary)}</p></span>
        ${icon("arrow-right", "go")}
      </a>`;
  }
  return `
      <a class="tile tile--${kind}${style}" href="${url}">
        <span class="ph-icon">${icon(t.icon)}</span>
        ${icon("arrow-up-right", "go")}
        <h3>${bi(t.title)}</h3>
        <p>${bi(t.summary)}</p>
      </a>`;
}

// Bento with exactly as many cells as lessons.
function bento(items) {
  const n = items.length;
  if (n === 1) return tile(items[0], "feature", " tile--solo");
  let html = tile(items[0], "feature");
  if (n === 2) return html + tile(items[1], "side", " tile--tall");
  html += tile(items[1], "side") + tile(items[2], "side");
  const rest = items.slice(3);
  const pairs = rest.length - (rest.length % 2);
  rest.forEach((t, i) => {
    html += i < pairs ? tile(t, "half") : tile(t, "wide");
  });
  return html;
}

function rows(items) {
  return items
    .map(
      (t) => `
        <li>
          <a class="row-link" href="${esc(topicUrl(t.slug))}">
            <span class="ph-icon">${icon(t.icon)}</span>
            <span><h3>${bi(t.title)}</h3><p>${bi(t.summary)}</p></span>
            ${icon("arrow-right", "go")}
          </a>
        </li>`
    )
    .join("");
}

function pair(g, idx) {
  const t = g.items[0];
  return `
      <a class="pair" href="${esc(topicUrl(t.slug))}">
        <span class="kicker"><h2 id="cat-single-${idx}">${bi(g.category)}</h2><span class="count">${lessonCount(1)}</span></span>
        <span class="body">
          ${icon(t.icon, "ph-big")}
          <h3>${bi(t.title)}</h3>
          <p>${bi(t.summary)}</p>
          <span class="more">${tx("Read lesson", "Dersi oku")}${icon("arrow-right")}</span>
        </span>
      </a>`;
}

export function renderHome(root, list) {
  const groups = groupByCategory(list);
  const multi = groups.filter((g) => g.items.length > 1);
  const singles = groups.filter((g) => g.items.length === 1);

  let html = "";
  multi.forEach((g, i) => {
    const id = `cat-${i}`;
    const body =
      i % 2 === 0
        ? `<div class="bento">${bento(g.items)}</div>`
        : `<ul class="lesson-rows">${rows(g.items)}</ul>`;
    html += `
  <section class="section" aria-labelledby="${id}">
    <div class="container">
      <div class="section-head">
        <h2 id="${id}">${bi(g.category)}</h2><span class="count">${lessonCount(g.items.length)}</span>
      </div>
      ${body}
    </div>
  </section>`;
  });
  if (singles.length) {
    html += `
  <section class="section">
    <div class="container">
      <div class="pair-band">${singles.map(pair).join("")}</div>
    </div>
  </section>`;
  }
  if (!list.length) {
    html = `
  <section class="section">
    <div class="container">
      <div class="blog-empty">${icon("books")}<strong>${tx("No lessons yet", "Henüz ders yok")}</strong>
      <span>${tx("New lessons will appear here soon.", "Yeni dersler yakında burada olacak.")}</span></div>
    </div>
  </section>`;
  }
  root.innerHTML = html;

  const lessons = document.getElementById("fact-lessons");
  if (lessons) lessons.textContent = String(list.length);
  document.querySelectorAll(".fact-topics").forEach((el) => (el.textContent = String(groups.length)));
}

// ---------- lesson page ----------
export function renderToc(el, list, currentSlug) {
  el.innerHTML = groupByCategory(list)
    .map(
      (g) => `<div class="toc-group"><h3>${bi(g.category)}</h3><ul>${g.items
        .map(
          (t) =>
            `<li><a href="${esc(topicUrl(t.slug))}"${t.slug === currentSlug ? ' aria-current="page"' : ""}>${icon(t.icon)}${bi(t.title)}</a></li>`
        )
        .join("")}</ul></div>`
    )
    .join("");
}

export function renderLesson(list, slug) {
  const t = list.find((x) => x.slug === slug);
  const set = (id, html) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  };
  if (!t) return false;

  set("lesson-cat", bi(t.category));
  set("lesson-icon", icon(t.icon));
  set("lesson-title", bi(t.title));
  set("lesson-summary", bi(t.summary));
  set("lesson-body", t.paragraphs.map((p) => `<p>${bi(p)}</p>`).join(""));

  const next = document.getElementById("lesson-next");
  if (next) {
    if (list.length > 1) {
      const n = list[(list.indexOf(t) + 1) % list.length];
      next.href = topicUrl(n.slug);
      next.innerHTML = `<span><small>${tx("Next lesson", "Sonraki ders")}</small><strong>${bi(n.title)}</strong></span>${icon("arrow-right")}`;
      next.hidden = false;
    } else {
      next.hidden = true;
    }
  }
  const toc = document.getElementById("lesson-toc");
  if (toc) renderToc(toc, list, slug);

  // Page title and description follow the lesson.
  const titleEl = document.querySelector("title");
  if (titleEl) {
    const en = `${t.title.en} | FinanceHub`;
    const tr = `${t.title.tr || t.title.en} | FinanceHub`;
    titleEl.setAttribute("data-en", en);
    titleEl.setAttribute("data-tr", tr);
    titleEl.textContent = document.documentElement.getAttribute("data-lang") === "tr" ? tr : en;
  }
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute("content", t.summary.en);
  return true;
}
