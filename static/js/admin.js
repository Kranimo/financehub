// Lesson admin panel (/financehub/admin).
// Access: signed-in users that have a document in the "admins" collection (same check as the blog).
// Writes are protected by Firestore rules; this UI only hides what non-admins can't do anyway.

import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  doc,
  getDoc,
  writeBatch,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import {
  app, db, fetchStoredTopics, groupByCategory, topicUrl, ICON_CHOICES, esc, bi, tx, icon,
} from "/financehub/static/js/topics.js";
import { SEED } from "/financehub/static/js/topics-seed.js";

const auth = getAuth(app);
const $ = (id) => document.getElementById(id);
const lang = () => document.documentElement.getAttribute("data-lang") || "en";
const pick = (en, tr) => (lang() === "tr" ? tr : en);
const NEW_CAT = "__new__";
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

let topics = [];
let editing = null; // topic being edited, or null when creating
let slugTouched = false;
let dirty = false;
let pendingDelete = null;
let renameKey = null;

// ---------------------------------------------------------------- states
function setState(name) {
  document.querySelectorAll("[data-admin-state]").forEach((el) => {
    el.hidden = el.getAttribute("data-admin-state") !== name;
  });
}

let toastTimer;
function toast(html, kind = "ok") {
  const el = $("toast");
  el.className = `toast show ${kind}`;
  el.innerHTML = `${icon(kind === "error" ? "warning-circle" : "check-circle")}<span>${html}</span>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3600);
}

// ---------------------------------------------------------------- list
async function load() {
  try {
    topics = await fetchStoredTopics();
    renderList();
    setState("ready");
  } catch (err) {
    console.error(err);
    showError(err);
  }
}

// Explain the most common failure (rules not published) instead of a generic message.
function showError(err) {
  const box = document.querySelector('[data-admin-state="error"]');
  let detail = box.querySelector(".error-detail");
  if (!detail) {
    detail = document.createElement("p");
    detail.className = "error-detail help";
    box.querySelector("p").after(detail);
  }
  const code = (err && err.code) || "unknown";
  detail.innerHTML =
    code === "permission-denied"
      ? tx(
          "Firestore blocked reading the <code>topics</code> collection. Add the topics rules in Firebase Console, then Publish.",
          "Firestore <code>topics</code> koleksiyonunun okunmasını engelledi. Firebase Console'da topics kurallarını ekleyip Yayınla'ya basın."
        )
      : tx(`Error code: <code>${esc(code)}</code>`, `Hata kodu: <code>${esc(code)}</code>`);
  setState("error");
}

function displayOrder() {
  return groupByCategory(topics).flatMap((g) => g.items);
}

// Built-in lessons that are not in the database yet (matched by slug, so existing lessons are never touched).
function missingSeed() {
  const have = new Set(topics.map((t) => t.slug));
  return SEED.filter((t) => !have.has(t.slug));
}

function updateSeedBanner() {
  const missing = missingSeed();
  $("seed-banner").hidden = missing.length === 0;
  if (!missing.length) return;
  const n = missing.length;
  $("seed-text").innerHTML = topics.length
    ? `<h2>${tx(`${n} new lesson${n === 1 ? " is" : "s are"} ready to add`, `${n} yeni ders eklenmeye hazır`)}</h2><p>${tx("These built-in lessons are not in your database yet. Adding them leaves all your existing lessons exactly as they are.", "Bu yerleşik dersler henüz veritabanınızda yok. Eklemek, mevcut derslerinizi olduğu gibi bırakır.")}</p>`
    : `<h2>${tx("Start from the current lessons", "Mevcut derslerle başlayın")}</h2><p>${tx(`The database has no lessons yet, so the site is showing the ${n} built-in ones. Import them to edit or reorder them here.`, `Veritabanında henüz ders yok, bu yüzden site yerleşik ${n} dersi gösteriyor. Burada düzenlemek veya sıralamak için içe aktarın.`)}</p>`;
}

function renderList() {  updateSeedBanner();
  const list = $("topic-list");
  if (!topics.length) {
    list.innerHTML = "";
    return;
  }
  list.innerHTML = groupByCategory(topics)
    .map((g) => {
      const rows = g.items
        .map((t, i) => {
          const name = esc(t.title.en);
          return `
        <li class="admin-row">
          <span class="ph-icon">${icon(t.icon)}</span>
          <div class="admin-row-text">
            <strong>${esc(t.title.en)}</strong>
            <span class="tr">${esc(t.title.tr) || `<em>${tx("No Turkish title", "Türkçe başlık yok")}</em>`}</span>
            <code>${esc(topicUrl(t.slug))}</code>
          </div>
          <div class="admin-row-actions">
            <button class="icon-btn" type="button" data-move="up" data-slug="${esc(t.slug)}" ${i === 0 ? "disabled" : ""} aria-label="Move ${name} up" title="${pick("Move up", "Yukarı taşı")}">${icon("arrow-up")}</button>
            <button class="icon-btn" type="button" data-move="down" data-slug="${esc(t.slug)}" ${i === g.items.length - 1 ? "disabled" : ""} aria-label="Move ${name} down" title="${pick("Move down", "Aşağı taşı")}">${icon("arrow-down")}</button>
            <a class="icon-btn" href="${esc(topicUrl(t.slug))}" target="_blank" rel="noopener" aria-label="View ${name}" title="${pick("View on site", "Sitede görüntüle")}">${icon("eye")}</a>
            <button class="icon-btn" type="button" data-edit="${esc(t.slug)}" aria-label="Edit ${name}" title="${pick("Edit", "Düzenle")}">${icon("pencil-simple")}</button>
            <button class="icon-btn danger" type="button" data-delete="${esc(t.slug)}" aria-label="Delete ${name}" title="${pick("Delete", "Sil")}">${icon("trash")}</button>
          </div>
        </li>`;
        })
        .join("");
      const n = g.items.length;
      return `
      <section class="admin-group">
        <div class="admin-group-head">
          <h2>${bi(g.category)}</h2>
          <span class="count">${tx(`${n} lesson${n === 1 ? "" : "s"}`, `${n} ders`)}</span>
          <button class="link-btn" type="button" data-rename="${esc(g.key)}">${icon("pencil-simple")}${tx("Rename", "Yeniden adlandır")}</button>
        </div>
        <ul class="admin-rows">${rows}</ul>
      </section>`;
    })
    .join("");
}

// Write order = display order (10, 20, 30...), touching only documents that changed.
async function saveOrder(ordered, batch = writeBatch(db), extraSlug = null) {
  ordered.forEach((t, i) => {
    const order = (i + 1) * 10;
    if (t.order !== order && t.slug !== extraSlug) batch.update(doc(db, "topics", t.slug), { order });
    t.order = order;
  });
  await batch.commit();
}

async function move(slug, dir) {
  const groups = groupByCategory(topics);
  const g = groups.find((x) => x.items.some((t) => t.slug === slug));
  const i = g.items.findIndex((t) => t.slug === slug);
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= g.items.length) return;
  [g.items[i], g.items[j]] = [g.items[j], g.items[i]];
  const ordered = groups.flatMap((x) => x.items);
  try {
    await saveOrder(ordered);
    topics = ordered;
    renderList();
    const btn = document.querySelector(`[data-move="${dir}"][data-slug="${CSS.escape(slug)}"]`);
    (btn && !btn.disabled ? btn : document.querySelector(`[data-edit="${CSS.escape(slug)}"]`))?.focus();
  } catch (err) {
    console.error(err);
    toast(tx("Couldn't reorder. Check your permissions.", "Sıralanamadı. Yetkilerinizi kontrol edin."), "error");
    load();
  }
}

// ---------------------------------------------------------------- editor
function slugify(s) {
  const map = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u" };
  return s
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => map[c])
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function categories() {
  const groups = groupByCategory(topics.length ? topics : SEED);
  return groups.map((g) => ({ key: g.key, ...g.category }));
}

function fillCategorySelect(selectedKey) {
  const sel = $("f-category");
  const cats = categories();
  sel.innerHTML =
    cats.map((c) => `<option value="${esc(c.key)}">${esc(pick(c.en, c.tr || c.en))}</option>`).join("") +
    `<option value="${NEW_CAT}">${pick("New category...", "Yeni kategori...")}</option>`;
  sel.value = selectedKey && cats.some((c) => c.key === selectedKey) ? selectedKey : (cats[0]?.key ?? NEW_CAT);
  $("new-cat-fields").hidden = sel.value !== NEW_CAT;
}

function fillIcons(selected) {
  const list = ICON_CHOICES.includes(selected) ? ICON_CHOICES : [selected, ...ICON_CHOICES];
  $("f-icons").innerHTML = list
    .map(
      (name) => `
      <label class="icon-choice" title="${esc(name)}">
        <input type="radio" name="icon" value="${esc(name)}" ${name === selected ? "checked" : ""}>
        ${icon(name)}<span class="sr-only">${esc(name.replace(/-/g, " "))}</span>
      </label>`
    )
    .join("");
}

function paraRow(p = { en: "", tr: "" }) {
  const row = document.createElement("div");
  row.className = "para";
  const uid = Math.random().toString(36).slice(2, 8);
  row.innerHTML = `
    <div class="para-head">
      <span class="para-num"></span>
      <div class="para-actions">
        <button type="button" class="icon-btn" data-para="up">${icon("arrow-up")}</button>
        <button type="button" class="icon-btn" data-para="down">${icon("arrow-down")}</button>
        <button type="button" class="icon-btn danger" data-para="remove">${icon("trash")}</button>
      </div>
    </div>
    <div class="field-pair">
      <div class="field">
        <label for="p-en-${uid}">${tx("English", "İngilizce")}</label>
        <textarea id="p-en-${uid}" class="p-en" rows="4"></textarea>
      </div>
      <div class="field">
        <label for="p-tr-${uid}">${tx("Turkish", "Türkçe")}</label>
        <textarea id="p-tr-${uid}" class="p-tr" rows="4"></textarea>
      </div>
    </div>`;
  row.querySelector(".p-en").value = p.en;
  row.querySelector(".p-tr").value = p.tr;
  return row;
}

function renumberParas() {
  const rows = [...$("f-paras").children];
  rows.forEach((row, i) => {
    row.querySelector(".para-num").innerHTML = tx(`Paragraph ${i + 1}`, `Paragraf ${i + 1}`);
    const [up, down, rm] = row.querySelectorAll("[data-para]");
    up.disabled = i === 0;
    down.disabled = i === rows.length - 1;
    rm.disabled = rows.length === 1;
    up.setAttribute("aria-label", `Move paragraph ${i + 1} up`);
    down.setAttribute("aria-label", `Move paragraph ${i + 1} down`);
    rm.setAttribute("aria-label", `Remove paragraph ${i + 1}`);
  });
}

function clearErrors() {
  document.querySelectorAll("#topic-form .field-error").forEach((el) => (el.textContent = ""));
  document.querySelectorAll("#topic-form [aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  $("form-error").textContent = "";
}

function openEditor(t = null) {
  editing = t;
  slugTouched = !!t;
  dirty = false;
  clearErrors();
  $("editor-title").innerHTML = t ? tx("Edit lesson", "Dersi düzenle") : tx("New lesson", "Yeni ders");
  fillCategorySelect(t ? (t.category.en || "").trim().toLowerCase() : null);
  $("f-cat-en").value = "";
  $("f-cat-tr").value = "";
  $("f-slug").value = t ? t.slug : "";
  $("f-slug").readOnly = !!t;
  $("f-title-en").value = t?.title.en || "";
  $("f-title-tr").value = t?.title.tr || "";
  $("f-summary-en").value = t?.summary.en || "";
  $("f-summary-tr").value = t?.summary.tr || "";
  fillIcons(t?.icon || ICON_CHOICES[0]);
  const paras = $("f-paras");
  paras.innerHTML = "";
  (t?.paragraphs.length ? t.paragraphs : [{ en: "", tr: "" }]).forEach((p) => paras.appendChild(paraRow(p)));
  renumberParas();
  $("editor").showModal();
  (t ? $("f-title-en") : $("f-category")).focus();
}

function closeEditor(force = false) {
  if (!force && dirty && !confirm(pick("Discard your changes?", "Değişiklikleriniz silinsin mi?"))) return;
  dirty = false;
  $("editor").close();
}

function fail(id, en, tr) {
  $(`${id}-err`).innerHTML = tx(en, tr);
  const input = $(id);
  if (input) input.setAttribute("aria-invalid", "true");
  return id;
}

function readForm() {
  clearErrors();
  const bad = [];
  const catSel = $("f-category").value;
  let category;
  if (catSel === NEW_CAT) {
    const en = $("f-cat-en").value.trim();
    const tr = $("f-cat-tr").value.trim();
    if (!en) bad.push(fail("f-cat-en", "Enter a category name.", "Bir kategori adı girin."));
    category = { en, tr };
  } else {
    const c = categories().find((x) => x.key === catSel);
    category = { en: c.en, tr: c.tr };
  }

  const slug = $("f-slug").value.trim();
  if (!editing) {
    if (!slug) bad.push(fail("f-slug", "Enter a web address.", "Bir web adresi girin."));
    else if (!SLUG_RE.test(slug)) bad.push(fail("f-slug", "Use lowercase letters, numbers and single hyphens only.", "Yalnızca küçük harf, rakam ve tek tire kullanın."));
    else if (topics.some((t) => t.slug === slug)) bad.push(fail("f-slug", "Another lesson already uses this address.", "Bu adresi başka bir ders kullanıyor."));
  }

  const title = { en: $("f-title-en").value.trim(), tr: $("f-title-tr").value.trim() };
  const summary = { en: $("f-summary-en").value.trim(), tr: $("f-summary-tr").value.trim() };
  if (!title.en) bad.push(fail("f-title-en", "Enter an English title.", "İngilizce bir başlık girin."));
  if (!summary.en) bad.push(fail("f-summary-en", "Enter an English summary.", "İngilizce bir özet girin."));

  const paragraphs = [...$("f-paras").children]
    .map((row) => ({ en: row.querySelector(".p-en").value.trim(), tr: row.querySelector(".p-tr").value.trim() }))
    .filter((p) => p.en || p.tr);
  if (!paragraphs.length) {
    $("f-paras-err").innerHTML = tx("Add at least one paragraph.", "En az bir paragraf ekleyin.");
    bad.push("f-paras");
  } else if (paragraphs.some((p) => !p.en)) {
    $("f-paras-err").innerHTML = tx("Every paragraph needs English text.", "Her paragrafın İngilizce metni olmalı.");
    bad.push("f-paras");
  }

  const iconName = document.querySelector('#f-icons input[name="icon"]:checked')?.value || ICON_CHOICES[0];

  if (bad.length) {
    const first = $(bad[0]);
    if (first && first.focus && bad[0] !== "f-paras") first.focus();
    else $("f-paras").querySelector("textarea")?.focus();
    $("form-error").innerHTML = tx("Check the highlighted fields.", "İşaretli alanları kontrol edin.");
    return null;
  }
  return { slug: editing ? editing.slug : slug, category, title, summary, paragraphs, icon: iconName };
}

async function save(e) {
  e.preventDefault();
  const data = readForm();
  if (!data) return;

  const btn = $("save-btn");
  btn.disabled = true;
  btn.querySelector(".save-label").innerHTML = tx("Saving...", "Kaydediliyor...");

  try {
    const catKey = data.category.en.trim().toLowerCase();
    const moved = !editing || (editing.category.en || "").trim().toLowerCase() !== catKey;
    const record = { ...data, order: editing ? editing.order : 0 };

    // Build the new display order: new or re-categorised lessons go to the end of their category.
    let ordered = displayOrder().filter((t) => t.slug !== data.slug);
    if (moved) {
      let at = -1;
      ordered.forEach((t, i) => {
        if ((t.category.en || "").trim().toLowerCase() === catKey) at = i;
      });
      if (at === -1) ordered.push(record);
      else ordered.splice(at + 1, 0, record);
    } else {
      const i = displayOrder().findIndex((t) => t.slug === data.slug);
      ordered.splice(i, 0, record);
    }
    ordered.forEach((t, i) => {
      if (t.slug === data.slug) record.order = (i + 1) * 10;
    });

    const batch = writeBatch(db);
    const payload = { ...data, order: record.order, updatedAt: serverTimestamp() };
    if (!editing) payload.createdAt = serverTimestamp();
    batch.set(doc(db, "topics", data.slug), payload, { merge: true });
    await saveOrder(ordered, batch, data.slug);

    closeEditor(true);
    toast(editing ? tx("Lesson saved.", "Ders kaydedildi.") : tx("Lesson added.", "Ders eklendi."));
    await load();
  } catch (err) {
    console.error(err);
    $("form-error").innerHTML = tx("Couldn't save. You may not have permission, or you're offline.", "Kaydedilemedi. Yetkiniz olmayabilir veya çevrimdışısınız.");
  } finally {
    btn.disabled = false;
    btn.querySelector(".save-label").innerHTML = tx("Save lesson", "Dersi kaydet");
  }
}

// ---------------------------------------------------------------- delete / rename / import
function askDelete(slug) {
  pendingDelete = topics.find((t) => t.slug === slug);
  if (!pendingDelete) return;
  $("confirm-name").textContent = pick(pendingDelete.title.en, pendingDelete.title.tr || pendingDelete.title.en);
  $("confirm-delete").returnValue = "";
  $("confirm-delete").showModal();
}

$("confirm-delete").addEventListener("close", async () => {
  if ($("confirm-delete").returnValue !== "confirm" || !pendingDelete) return;
  const t = pendingDelete;
  pendingDelete = null;
  try {
    await deleteDoc(doc(db, "topics", t.slug));
    toast(tx("Lesson deleted.", "Ders silindi."));
    await load();
    $("new-topic").focus();
  } catch (err) {
    console.error(err);
    toast(tx("Couldn't delete. Check your permissions.", "Silinemedi. Yetkilerinizi kontrol edin."), "error");
  }
});

function openRename(key) {
  const g = groupByCategory(topics).find((x) => x.key === key);
  if (!g) return;
  renameKey = key;
  $("c-en").value = g.category.en;
  $("c-tr").value = g.category.tr;
  $("c-en-err").textContent = "";
  $("c-en").removeAttribute("aria-invalid");
  $("cat-dialog").showModal();
  $("c-en").focus();
}

$("cat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const en = $("c-en").value.trim();
  const tr = $("c-tr").value.trim();
  if (!en) {
    $("c-en-err").innerHTML = tx("Enter a name.", "Bir ad girin.");
    $("c-en").setAttribute("aria-invalid", "true");
    $("c-en").focus();
    return;
  }
  const g = groupByCategory(topics).find((x) => x.key === renameKey);
  try {
    const batch = writeBatch(db);
    g.items.forEach((t) => batch.update(doc(db, "topics", t.slug), { category: { en, tr }, updatedAt: serverTimestamp() }));
    await batch.commit();
    $("cat-dialog").close();
    toast(tx("Category renamed.", "Kategori yeniden adlandırıldı."));
    await load();
  } catch (err) {
    console.error(err);
    toast(tx("Couldn't rename. Check your permissions.", "Yeniden adlandırılamadı. Yetkilerinizi kontrol edin."), "error");
  }
});

async function importSeed() {
  const btn = $("import-seed");
  const todo = missingSeed();
  if (!todo.length) {
    toast(tx("Nothing to import.", "İçe aktarılacak bir şey yok."));
    return;
  }
  btn.disabled = true;
  try {
    // Only lessons whose slug is missing are written, so edits to existing lessons are never overwritten.
    for (let i = 0; i < todo.length; i += 400) {
      const batch = writeBatch(db);
      todo.slice(i, i + 400).forEach((t) =>
        batch.set(doc(db, "topics", t.slug), { ...t, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      );
      await batch.commit();
    }
    toast(tx(`${todo.length} lessons imported.`, `${todo.length} ders içe aktarıldı.`));
    await load();
  } catch (err) {
    console.error(err);
    toast(tx("Couldn't import. Check your permissions.", "İçe aktarılamadı. Yetkilerinizi kontrol edin."), "error");
  } finally {
    btn.disabled = false;
  }
}
// ---------------------------------------------------------------- wiring
function wire() {
  $("new-topic").addEventListener("click", () => openEditor());
  $("import-seed").addEventListener("click", importSeed);
  $("retry-btn").addEventListener("click", () => {
    setState("loading");
    load();
  });

  $("topic-list").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.edit) openEditor(topics.find((t) => t.slug === b.dataset.edit));
    else if (b.dataset.delete) askDelete(b.dataset.delete);
    else if (b.dataset.move) move(b.dataset.slug, b.dataset.move);
    else if (b.dataset.rename) openRename(b.dataset.rename);
  });

  const form = $("topic-form");
  form.addEventListener("submit", save);
  form.addEventListener("input", (e) => {
    dirty = true;
    const err = e.target.id && $(`${e.target.id}-err`);
    if (err) err.textContent = "";
    e.target.removeAttribute?.("aria-invalid");
    if (e.target.closest("#f-paras")) $("f-paras-err").textContent = "";
    if (e.target.id === "f-slug") slugTouched = true;
    if (e.target.id === "f-title-en" && !editing && !slugTouched) $("f-slug").value = slugify(e.target.value);
  });
  $("f-category").addEventListener("change", (e) => {
    dirty = true;
    $("new-cat-fields").hidden = e.target.value !== NEW_CAT;
    if (e.target.value === NEW_CAT) $("f-cat-en").focus();
  });
  $("add-para").addEventListener("click", () => {
    const row = paraRow();
    $("f-paras").appendChild(row);
    renumberParas();
    dirty = true;
    row.querySelector("textarea").focus();
  });
  $("f-paras").addEventListener("click", (e) => {
    const b = e.target.closest("[data-para]");
    if (!b) return;
    const row = b.closest(".para");
    const act = b.dataset.para;
    if (act === "up" && row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
    if (act === "down" && row.nextElementSibling) row.parentNode.insertBefore(row.nextElementSibling, row);
    if (act === "remove") {
      const focusTo = row.previousElementSibling || row.nextElementSibling;
      row.remove();
      focusTo?.querySelector("textarea")?.focus();
    }
    renumberParas();
    dirty = true;
    if (act !== "remove") b.focus();
  });

  document.querySelectorAll("dialog [data-close]").forEach((b) =>
    b.addEventListener("click", () => {
      const dlg = b.closest("dialog");
      if (dlg.id === "editor") closeEditor();
      else dlg.close();
    })
  );
  $("editor").addEventListener("cancel", (e) => {
    e.preventDefault();
    closeEditor();
  });

  document.addEventListener("langchange", () => {
    renderList();
    if ($("editor").open) {
      const keep = $("f-category").value;
      fillCategorySelect(keep === NEW_CAT ? null : keep);
      if (keep === NEW_CAT) {
        $("f-category").value = NEW_CAT;
        $("new-cat-fields").hidden = false;
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  wire();
  onAuthStateChanged(auth, async (user) => {
    if (!user) return setState("signed-out");
    try {
      const snap = await getDoc(doc(db, "admins", user.uid));
      if (!snap.exists()) return setState("denied");
    } catch (err) {
      console.error(err);
      return showError(err);
    }
    load();
  });
});
