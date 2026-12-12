import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let isAdmin = false;

const TEXT = {
  en: {
    empty: "No posts yet.",
    emptyHint: "New articles from the team will show up here.",
    errorHint: "Check your connection and refresh the page.",
    loadError: "Couldn't load posts.",
    delete: "Delete",
    confirmDelete: "Are you sure you want to delete this post?",
    publishError: "Couldn't publish the post. You may not have permission.",
  },
  tr: {
    empty: "Henüz yazı yok.",
    emptyHint: "Ekibimizin yeni yazıları burada görünecek.",
    errorHint: "Bağlantınızı kontrol edip sayfayı yenileyin.",
    loadError: "Yazılar yüklenemedi.",
    delete: "Sil",
    confirmDelete: "Bu yazıyı silmek istediğinize emin misiniz?",
    publishError: "Yazı yayınlanamadı. Yetkiniz olmayabilir.",
  },
};

function currentLang() {
  return document.documentElement.getAttribute("data-lang") || "en";
}

function formatDate(timestamp) {
  if (!timestamp || !timestamp.toDate) return "";
  const locale = currentLang() === "tr" ? "tr-TR" : "en-US";
  return timestamp.toDate().toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

async function checkAdmin(uid) {
  try {
    const snap = await getDoc(doc(db, "admins", uid));
    return snap.exists();
  } catch {
    return false;
  }
}

async function loadPosts() {
  const listEl = document.getElementById("blog-list");
  if (!listEl) return;
  const t = TEXT[currentLang()];

  try {
    const q = query(collection(db, "posts"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);

    if (snap.empty) {
      listEl.innerHTML = `<div class="blog-empty"><i class="ph ph-note-blank" aria-hidden="true"></i><strong>${t.empty}</strong><span>${t.emptyHint}</span></div>`;
      return;
    }

    listEl.innerHTML = "";
    snap.forEach((docSnap) => {
      const post = docSnap.data();
      const el = document.createElement("article");
      el.className = "blog-post";
      el.innerHTML = `
        <h3>${escapeHtml(post.title || "")}</h3>
        <div class="blog-meta">${escapeHtml(post.authorName || "")} · ${formatDate(post.createdAt)}</div>
        <div class="blog-content">${escapeHtml(post.content || "")}</div>
        ${isAdmin ? `<button class="blog-delete" data-id="${docSnap.id}"><i class="ph ph-trash" aria-hidden="true"></i>${t.delete}</button>` : ""}
      `;
      listEl.appendChild(el);
    });

    if (isAdmin) {
      listEl.querySelectorAll(".blog-delete").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!confirm(TEXT[currentLang()].confirmDelete)) return;
          await deleteDoc(doc(db, "posts", btn.dataset.id));
          loadPosts();
        });
      });
    }
  } catch (err) {
    listEl.innerHTML = `<div class="blog-empty" role="alert"><i class="ph ph-warning-circle" aria-hidden="true"></i><strong>${t.loadError}</strong><span>${t.errorHint}</span></div>`;
    console.error(err);
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function wireNewPostForm() {
  const form = document.getElementById("new-post-form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("post-title").value.trim();
    const content = document.getElementById("post-content").value.trim();
    const errorBox = document.getElementById("post-error");
    errorBox.textContent = "";

    if (!title || !content) return;

    try {
      await addDoc(collection(db, "posts"), {
        title,
        content,
        authorName: currentUser ? currentUser.email.split("@")[0] : "admin",
        authorId: currentUser ? currentUser.uid : null,
        createdAt: serverTimestamp(),
      });
      form.reset();
      loadPosts();
    } catch (err) {
      errorBox.textContent = TEXT[currentLang()].publishError;
      console.error(err);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  wireNewPostForm();
  loadPosts();

  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    isAdmin = user ? await checkAdmin(user.uid) : false;

    const box = document.getElementById("new-post-box");
    if (box) box.style.display = isAdmin ? "block" : "none";

    // Re-render posts so delete buttons show/hide correctly
    loadPosts();
  });

  document.addEventListener("langchange", loadPosts);
});
