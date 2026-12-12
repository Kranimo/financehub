// News admin (/financehub/admin/news/). Admins (users with a doc in "admins") can write, edit, publish, hide and delete stories.
// Published stories live in "news"; drafts and hidden stories in "news_drafts". Firestore rules enforce access.
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  collection, doc, getDoc, getDocs, query, orderBy, limit, writeBatch, deleteDoc, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { app, db, esc, tx, icon } from "/financehub/static/js/topics.js";
import { CATS, normalizePost, newsUrl, dateText, toDate } from "/financehub/static/js/news.js";
import { SEED } from "/financehub/static/js/topics-seed.js";

const auth = getAuth(app);
const $ = (id) => document.getElementById(id);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
let items = { published: [], draft: [], hidden: [] };
let tab = "published";
let editing = null; // { post, where: "news" | "news_drafts" } or null when creating

function setState(name) {
  document.querySelectorAll("[data-admin-state]").forEach((el) => { el.hidden = el.getAttribute("data-admin-state") !== name; });
}
let toastTimer;
function toast(html, kind = "ok") {
  const el = $("toast");
  el.className = `toast show ${kind}`;
  el.innerHTML = `${icon(kind === "error" ? "warning-circle" : "check-circle")}<span>${html}</span>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3600);
}

// ---------- load ----------
async function load() {
  try {
    const pub = await getDocs(query(collection(db, "news"), orderBy("publishedAt", "desc"), limit(200)));
    const dr = await getDocs(collection(db, "news_drafts"));
    items = { published: [], draft: [], hidden: [] };
    pub.forEach((d) => items.published.push({ ...normalizePost(d.id, d.data()), _raw: d.data() }));
    dr.forEach((d) => {
      const p = { ...normalizePost(d.id, d.data()), _raw: d.data() };
      (p.status === "hidden" ? items.hidden : items.draft).push(p);
    });
    const byNew = (a, b) => (toDate(b._raw.updatedAt || b._raw.createdAt)?.getTime() || 0) - (toDate(a._raw.updatedAt || a._raw.createdAt)?.getTime() || 0);
    items.draft.sort(byNew); items.hidden.sort(byNew);
    render();
    setState("ready");
  } catch (err) {
    console.error(err);
    $("error-detail").innerHTML = err?.code === "permission-denied"
      ? tx("Firestore blocked access to the news collections. Add the news rules from <code>firestore-news-rules.txt</code> in Firebase Console, then Publish.",
           "Firestore haber koleksiyonlarına erişimi engelledi. <code>firestore-news-rules.txt</code> içindeki kuralları Firebase Console'a ekleyip Yayınla'ya basın.")
      : tx(`Error code: <code>${esc(err?.code || "unknown")}</code>`, `Hata kodu: <code>${esc(err?.code || "bilinmiyor")}</code>`);
    setState("error");
  }
}

function render() {
  document.querySelectorAll("[data-tab]").forEach((b) => {
    const k = b.getAttribute("data-tab");
    b.setAttribute("aria-pressed", String(k === tab));
    b.querySelector(".n").textContent = items[k].length;
  });
  const list = items[tab];
  $("news-admin-list").innerHTML = list.length ? list.map((p) => `
    <li class="admin-row">
      <span class="ph-icon">${icon(CATS[p.category]?.icon || "newspaper")}</span>
      <span class="admin-row-text">
        <strong>${esc(p.title.en || "(untitled)")}</strong>
        <span class="tr">${esc(p.title.tr)}</span>
        <code>${esc(CATS[p.category]?.en || p.category)} · ${tab === "published" ? dateText(p.publishedAt, true) : dateText(p._raw.updatedAt || p._raw.createdAt, true)} · ${p.createdBy === "bot" ? "robot" : "admin"}</code>
        ${p.checkNotes.length ? `<span class="check-notes">${icon("warning-circle")}${esc(p.checkNotes.join(" · "))}</span>` : ""}
      </span>
      <span class="admin-row-actions">
        ${tab === "published" ? `<a class="icon-btn" href="${esc(newsUrl(p.slug))}" target="_blank" rel="noopener" aria-label="${tx("View", "Görüntüle")}">${icon("arrow-up-right")}</a>` : ""}
        <button type="button" class="icon-btn" data-act="edit" data-slug="${esc(p.slug)}" aria-label="${tx("Edit", "Düzenle")}">${icon("pencil-simple")}</button>
        ${tab === "published"
          ? `<button type="button" class="icon-btn" data-act="hide" data-slug="${esc(p.slug)}" aria-label="${tx("Hide", "Gizle")}">${icon("prohibit")}</button>`
          : `<button type="button" class="icon-btn" data-act="publish" data-slug="${esc(p.slug)}" aria-label="${tx("Publish", "Yayınla")}">${icon("check")}</button>`}
        <button type="button" class="icon-btn danger" data-act="delete" data-slug="${esc(p.slug)}" aria-label="${tx("Delete", "Sil")}">${icon("trash")}</button>
      </span>
    </li>`).join("") : `<li class="news-empty">${tx("Nothing here.", "Burada bir şey yok.")}</li>`;
}

// ---------- moves between collections ----------
async function move(p, from, to, extra) {
  const batch = writeBatch(db);
  batch.delete(doc(db, from, p.slug));
  batch.set(doc(db, to, p.slug), { ...p._raw, ...extra, updatedAt: serverTimestamp() });
  await batch.commit();
}
async function publish(p) {
  const extra = { status: "published", checkNotes: [] };
  if (!p._raw.publishedAt) extra.publishedAt = serverTimestamp();
  await move(p, "news_drafts", "news", extra);
  toast(tx("Published.", "Yayınlandı."));
}
async function hide(p) {
  await move(p, "news", "news_drafts", { status: "hidden" });
  toast(tx("Hidden from the site.", "Siteden gizlendi."));
}

// ---------- editor ----------
const lines = (s) => s.split(/\n/).map((x) => x.trim()).filter(Boolean);
const paras = (s) => s.split(/\n\s*\n/).map((x) => x.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
const zip = (en, trList) => en.map((e, i) => ({ en: e, tr: trList[i] || "" }));
function slugify(s) {
  const map = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", İ: "i" };
  return s.toLowerCase().replace(/[çğıöşüİ]/g, (c) => map[c] || c).normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").slice(0, 8).join("-");
}

function openEditor(p, where) {
  editing = p ? { post: p, where } : null;
  const f = $("news-form");
  f.reset();
  $("ne-title").textContent = p ? tx("Edit story", "Haberi düzenle") : tx("New story", "Yeni haber");
  $("nf-category").innerHTML = Object.entries(CATS).map(([k, c]) => `<option value="${k}">${esc(c.en)} / ${esc(c.tr)}</option>`).join("");
  $("nf-lessons").innerHTML = SEED.map((l) => `<option value="${esc(l.slug)}">${esc(l.title.en)}</option>`).join("");
  if (p) {
    $("nf-category").value = p.category;
    $("nf-title-en").value = p.title.en; $("nf-title-tr").value = p._raw.title?.tr || "";
    $("nf-summary-en").value = p.summary.en; $("nf-summary-tr").value = p._raw.summary?.tr || "";
    $("nf-body-en").value = p.body.map((x) => x.en).join("\n\n"); $("nf-body-tr").value = (p._raw.body || []).map((x) => x.tr || "").join("\n\n");
    $("nf-kp-en").value = p.keyPoints.map((x) => x.en).join("\n"); $("nf-kp-tr").value = (p._raw.keyPoints || []).map((x) => x.tr || "").join("\n");
    $("nf-sources").value = p.sources.map((s) => `${s.name} | ${s.url}`).join("\n");
    [...$("nf-lessons").options].forEach((o) => { o.selected = p.relatedLessons.includes(o.value); });
  }
  $("nf-error").textContent = "";
  $("news-editor").showModal();
}

async function save(asDraft) {
  const err = (m) => { $("nf-error").textContent = m; };
  const titleEn = $("nf-title-en").value.trim(), bodyEn = paras($("nf-body-en").value);
  if (!titleEn) return err(tx("Add an English title.", "İngilizce başlık ekleyin."));
  if (!bodyEn.length) return err(tx("Add the English text.", "İngilizce metni ekleyin."));
  const sources = lines($("nf-sources").value).map((l) => {
    const [a, b] = l.includes("|") ? l.split("|").map((x) => x.trim()) : [l, l];
    return { name: a, url: b };
  });
  if (sources.some((s) => !/^https?:\/\/\S+$/.test(s.url))) return err(tx("Each source needs a full link, for example: Reuters | https://...", "Her kaynağın tam bağlantısı olmalı, örneğin: Reuters | https://..."));
  const data = {
    category: $("nf-category").value,
    title: { en: titleEn, tr: $("nf-title-tr").value.trim() },
    summary: { en: $("nf-summary-en").value.trim(), tr: $("nf-summary-tr").value.trim() },
    body: zip(bodyEn, paras($("nf-body-tr").value)),
    keyPoints: zip(lines($("nf-kp-en").value), lines($("nf-kp-tr").value)),
    sources,
    relatedLessons: [...$("nf-lessons").selectedOptions].map((o) => o.value),
  };
  const btns = document.querySelectorAll("#news-form [data-save]");
  btns.forEach((b) => (b.disabled = true));
  try {
    const batch = writeBatch(db);
    if (editing) {
      const p = editing.post, from = editing.where;
      const to = asDraft ? "news_drafts" : "news";
      const base = { ...p._raw, ...data, slug: p.slug, updatedAt: serverTimestamp(), checkNotes: [] };
      if (to === "news") { base.status = "published"; if (!p._raw.publishedAt) base.publishedAt = serverTimestamp(); }
      else base.status = p.status === "hidden" ? "hidden" : "draft";
      if (from !== to) batch.delete(doc(db, from, p.slug));
      batch.set(doc(db, to, p.slug), base);
    } else {
      const today = new Date().toISOString().slice(0, 10);
      let slug = `${today}-${slugify(titleEn)}`;
      if (!SLUG_RE.test(slug)) slug = `${today}-story-${Date.now()}`;
      const exists = (await getDoc(doc(db, "news", slug))).exists() || (await getDoc(doc(db, "news_drafts", slug))).exists();
      if (exists) slug = `${slug}-${Date.now().toString(36)}`;
      const base = { ...data, slug, createdBy: "admin", aiAssisted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), checkNotes: [] };
      if (asDraft) batch.set(doc(db, "news_drafts", slug), { ...base, status: "draft" });
      else batch.set(doc(db, "news", slug), { ...base, status: "published", publishedAt: serverTimestamp() });
    }
    await batch.commit();
    $("news-editor").close();
    toast(asDraft ? tx("Saved as a draft.", "Taslak olarak kaydedildi.") : tx("Published.", "Yayınlandı."));
    await load();
  } catch (e) {
    console.error(e);
    err(tx("Couldn't save. Check your permissions and connection.", "Kaydedilemedi. Yetkilerinizi ve bağlantınızı kontrol edin."));
  } finally {
    btns.forEach((b) => (b.disabled = false));
  }
}

// ---------- wiring ----------
function find(slug) {
  for (const k of ["published", "draft", "hidden"]) {
    const p = items[k].find((x) => x.slug === slug);
    if (p) return { p, where: k === "published" ? "news" : "news_drafts" };
  }
  return null;
}
let pendingDelete = null;
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tab = b.getAttribute("data-tab"); render(); }));
  $("new-story").addEventListener("click", () => openEditor(null));
  $("retry-btn").addEventListener("click", () => { setState("loading"); load(); });
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
  document.querySelectorAll("#news-form [data-save]").forEach((b) => b.addEventListener("click", () => save(b.getAttribute("data-save") === "draft")));
  $("news-form").addEventListener("submit", (e) => e.preventDefault());
  $("news-admin-list").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const hit = find(b.getAttribute("data-slug"));
    if (!hit) return;
    const act = b.getAttribute("data-act");
    try {
      if (act === "edit") return openEditor(hit.p, hit.where);
      if (act === "delete") { pendingDelete = hit; $("nd-name").textContent = hit.p.title.en; return $("news-confirm").showModal(); }
      b.disabled = true;
      if (act === "publish") await publish(hit.p);
      if (act === "hide") await hide(hit.p);
      await load();
    } catch (err) {
      console.error(err);
      toast(tx("Couldn't update the story. Check your permissions.", "Haber güncellenemedi. Yetkilerinizi kontrol edin."), "error");
    } finally { b.disabled = false; }
  });
  $("news-confirm").addEventListener("close", async () => {
    if ($("news-confirm").returnValue !== "confirm" || !pendingDelete) return;
    try {
      await deleteDoc(doc(db, pendingDelete.where, pendingDelete.p.slug));
      toast(tx("Deleted.", "Silindi."));
      await load();
    } catch (err) {
      console.error(err);
      toast(tx("Couldn't delete. Check your permissions.", "Silinemedi. Yetkilerinizi kontrol edin."), "error");
    }
    pendingDelete = null;
  });

  onAuthStateChanged(auth, async (user) => {
    if (!user) return setState("signed-out");
    try {
      const isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
      if (!isAdmin) return setState("denied");
      setState("loading");
      await load();
    } catch (err) {
      console.error(err);
      setState("denied");
    }
  });
});
