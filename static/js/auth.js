import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
let isAdmin = false;

const TEXT = {
  en: {
    loggingIn: "Signing in...",
    loginBtn: "Sign In",
    error: "Incorrect ID or key. Please try again.",
    logout: "Log Out",
    login: "Sign In",
    admin: "Admin",
  },
  tr: {
    loggingIn: "Giriş yapılıyor...",
    loginBtn: "Giriş Yap",
    error: "ID veya key hatalı. Lütfen tekrar deneyin.",
    logout: "Çıkış",
    login: "Giriş Yap",
    admin: "Yönetim",
  },
};

function currentLang() {
  return document.documentElement.getAttribute("data-lang") || "en";
}

function idToEmail(id) {
  return id.trim().toLowerCase() + "@" + ID_EMAIL_DOMAIN;
}

function emailToId(email) {
  return email.split("@")[0];
}

// ---- Login form handling (used on login.html) ----
function wireLoginForm() {
  const form = document.getElementById("login-form");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const t = TEXT[currentLang()];
    const id = document.getElementById("login-id").value;
    const key = document.getElementById("login-key").value;
    const errorBox = document.getElementById("login-error");
    const submitBtn = form.querySelector("button[type=submit]");

    errorBox.textContent = "";
    submitBtn.disabled = true;
    submitBtn.textContent = t.loggingIn;

    signInWithEmailAndPassword(auth, idToEmail(id), key)
      .then(() => {
        window.location.href = "/financehub/";
      })
      .catch(() => {
        errorBox.textContent = t.error;
        submitBtn.disabled = false;
        submitBtn.textContent = t.loginBtn;
      });
  });
}

// ---- Nav bar login/logout state (used on every page) ----
let lastUser = undefined;

function renderNavAuthSlot() {
  const slot = document.getElementById("nav-auth-slot");
  if (!slot || lastUser === undefined) return;
  const t = TEXT[currentLang()];

  if (lastUser) {
    const id = emailToId(lastUser.email || "");
    slot.innerHTML = `
      ${isAdmin ? `<a href="/financehub/admin" class="nav-admin" aria-label="${t.admin}"><i class="ph ph-gear-six" aria-hidden="true"></i><span class="lbl">${t.admin}</span></a>` : ""}
      <span class="nav-user">${id}</span>
      <a href="#" id="nav-logout" aria-label="${t.logout}"><i class="ph ph-sign-out" aria-hidden="true"></i><span class="lbl">${t.logout}</span></a>
    `;
    document.getElementById("nav-logout").addEventListener("click", (e) => {
      e.preventDefault();
      signOut(auth).then(() => {
        window.location.href = "/financehub/";
      });
    });
  } else {
    slot.innerHTML = `<a href="/financehub/login">${t.login}</a>`;
  }
}

function wireNavAuthState() {
  const slot = document.getElementById("nav-auth-slot");
  if (!slot) return;

  onAuthStateChanged(auth, async (user) => {
    lastUser = user;
    isAdmin = false;
    renderNavAuthSlot();
    if (user) {
      try {
        isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
      } catch {
        isAdmin = false;
      }
      if (lastUser === user) renderNavAuthSlot();
    }
  });

  document.addEventListener("langchange", renderNavAuthSlot);
}

document.addEventListener("DOMContentLoaded", () => {
  wireLoginForm();
  wireNavAuthState();
});
