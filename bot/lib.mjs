// Shared helpers for the news robot. Node 18+ only, no packages.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const BOT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(BOT_DIR, "..");
export const WORK = path.join(BOT_DIR, "work");
export const UA = "FinanceHubNewsBot/1.0 (+https://financehub.company/contact)";

export const CATEGORIES = ["economy", "markets", "central-banks", "turkey", "world", "personal-finance"];

export function readJSON(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fallback; }
}
export function writeJSON(p, v) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 2) + "\n", "utf8");
}

// Firebase web config (public values) from the site's own config file.
export function firebaseConfig() {
  const s = fs.readFileSync(path.join(ROOT, "static/js/firebase-config.js"), "utf8");
  const get = (k) => (s.match(new RegExp(`${k}:\\s*"([^"]+)"`)) || [])[1];
  const cfg = { apiKey: get("apiKey"), projectId: get("projectId") };
  if (!cfg.apiKey || !cfg.projectId) throw new Error("Could not read apiKey/projectId from static/js/firebase-config.js");
  return cfg;
}

export async function fetchText(url, timeoutMs = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/rss+xml, application/xml, text/xml, */*" }, signal: ctl.signal, redirect: "follow" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(t); }
}

// ---------- RSS / Atom ----------
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decode(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return isFinite(n) ? String.fromCodePoint(n) : m; }
      return ENT[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, " ").trim();
}
const tag = (block, name) => { const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i")); return m ? m[1] : ""; };
export function parseFeed(xml) {
  const out = [];
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const it of items) {
    out.push({ title: decode(tag(it, "title")), link: decode(tag(it, "link")) || decode(tag(it, "guid")), published: decode(tag(it, "pubDate") || tag(it, "dc:date")), summary: decode(tag(it, "description")).slice(0, 400) });
  }
  const entries = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  for (const e of entries) {
    const href = (e.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || "";
    out.push({ title: decode(tag(e, "title")), link: href, published: decode(tag(e, "updated") || tag(e, "published")), summary: decode(tag(e, "summary") || tag(e, "content")).slice(0, 400) });
  }
  return out.filter((x) => x.title && /^https?:\/\//.test(x.link));
}

// ---------- TCMB daily rates ----------
export function parseTcmb(xml) {
  const date = (xml.match(/<Tarih_Date[^>]*Tarih="([^"]+)"/) || [])[1] || "";
  const rates = {};
  for (const c of xml.match(/<Currency[\s\S]*?<\/Currency>/g) || []) {
    const code = (c.match(/CurrencyCode="([A-Z]{3})"/) || [])[1];
    const unit = parseFloat(tag(c, "Unit")) || 1;
    const buy = parseFloat(tag(c, "ForexBuying")), sell = parseFloat(tag(c, "ForexSelling"));
    if (code && isFinite(buy) && isFinite(sell)) rates[code] = { buy: buy / unit, sell: sell / unit };
  }
  return { date, rates };
}

// ---------- text utils ----------
export const words = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
export function jaccard(a, b) {
  const A = new Set(words(a).filter((w) => w.length > 2)), B = new Set(words(b).filter((w) => w.length > 2));
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / (A.size + B.size - n);
}
export function shingles(s, n = 8) {
  const w = words(s), out = new Set();
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(" "));
  return out;
}
export function slugify(s) {
  const map = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
  return String(s).toLowerCase().replace(/[çğıöşüâîû]/g, (c) => map[c]).normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").slice(0, 9).join("-");
}
export const normUrl = (u) => { try { const x = new URL(u); x.hash = ""; ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach((k) => x.searchParams.delete(k)); return x.toString().replace(/\/$/, ""); } catch { return String(u || ""); } };

// ---------- Firebase REST ----------
export async function signIn() {
  const email = process.env.FH_BOT_EMAIL, password = process.env.FH_BOT_PASSWORD;
  if (!email || !password) throw new Error("FH_BOT_EMAIL and FH_BOT_PASSWORD must be set in the environment.");
  const { apiKey } = firebaseConfig();
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Sign-in failed: " + (j.error?.message || r.status));
  return j.idToken;
}

export function enc(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  switch (typeof v) {
    case "string": return { stringValue: v };
    case "boolean": return { booleanValue: v };
    case "number": return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    default: return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  }
}
export function dec(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)]));
  return null;
}
const base = () => `https://firestore.googleapis.com/v1/projects/${firebaseConfig().projectId}/databases/(default)/documents`;

export async function listDocs(collection, { token, orderBy, pageSize = 100 } = {}) {
  const q = new URLSearchParams({ pageSize: String(pageSize) });
  if (orderBy) q.set("orderBy", orderBy);
  const r = await fetch(`${base()}/${collection}?${q}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const j = await r.json();
  if (!r.ok) throw new Error(`List ${collection} failed: ` + (j.error?.message || r.status));
  return (j.documents || []).map((d) => ({ id: d.name.split("/").pop(), ...dec({ mapValue: { fields: d.fields || {} } }) }));
}

// mustNotExist=true refuses to overwrite, so the robot can never replace a story an admin has edited.
export async function writeDoc(collection, id, data, token, { mustNotExist = false } = {}) {
  const q = mustNotExist ? "?currentDocument.exists=false" : "";
  const r = await fetch(`${base()}/${collection}/${encodeURIComponent(id)}${q}`, {
    method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ fields: enc(data).mapValue.fields }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Write ${collection}/${id} failed: ` + (j.error?.message || r.status));
  return j;
}
