// Step 3 of the daily run: check every story in bot/work/posts/ and publish it, or save it as a draft with the reasons.
// The checks here are the safety net; they do not trust the writer.
// Usage: node bot/publish.mjs [--dry-run] [--max 5]
import fs from "node:fs";
import path from "node:path";
import { WORK, CATEGORIES, readJSON, writeJSON, signIn, listDocs, writeDoc, words, jaccard, shingles, slugify, normUrl } from "./lib.mjs";

const DRY = process.argv.includes("--dry-run");
const MAX = Number((process.argv.find((a, i) => process.argv[i - 1] === "--max")) || 5);
const POSTS = path.join(WORK, "posts"), DONE = path.join(WORK, "done");
fs.mkdirSync(DONE, { recursive: true });

// Wording that reads as advice, hype or a promise. A match sends the story to Drafts for a human to look at.
const ADVICE = [
  /\b(you should|you must|we recommend|our recommendation|buy now|sell now|strong buy|must[- ]buy|time to (buy|sell)|load up on|don'?t miss)\b/i,
  /\b(guaranteed|risk[- ]free|can'?t lose|sure thing|to the moon|price target|get rich|double your money)\b/i,
  /(almalısınız|satmalısınız|hemen al|hemen sat|kesin kazanç|garantili (kazanç|getiri)|risksiz (kazanç|getiri)|tavsiye ediyoruz|önerimiz|al sinyali|sat sinyali|hedef fiyat|zengin ol|paranızı ikiye katla)/i,
];
const lessons = new Set(readJSON(path.join(WORK, "lessons.json"), []).map((l) => l.slug));
const candidates = readJSON(path.join(WORK, "candidates.json"), []);
const candShingles = new Set();
for (const c of candidates) for (const s of shingles(`${c.title} ${c.summary}`)) candShingles.add(s);

const token = DRY ? null : await signIn();
const recent = await listDocs("news", { orderBy: "publishedAt desc", pageSize: 150 }).catch(() => []);
const drafts = token ? await listDocs("news_drafts", { token, pageSize: 200 }).catch(() => []) : [];
const existing = [...recent, ...drafts];
const usedSlugs = new Set(existing.map((p) => p.id));
const usedKeys = new Set(existing.map((p) => p.sourceKey).filter(Boolean));
const tenDays = Date.now() - 10 * 86400000;
const recentTitles = existing.filter((p) => !p.publishedAt || Date.parse(p.publishedAt) > tenDays).map((p) => p.title?.en || "");

const pair = (x) => ({ en: String(x?.en || "").trim(), tr: String(x?.tr || "").trim() });
const files = fs.existsSync(POSTS) ? fs.readdirSync(POSTS).filter((f) => f.endsWith(".json")).sort() : [];
const today = new Date().toISOString().slice(0, 10);
const report = { dryRun: DRY, published: [], drafts: [], rejected: [], rates: null };
let publishedNow = 0;

for (const f of files) {
  const raw = readJSON(path.join(POSTS, f), null);
  if (!raw) { report.rejected.push({ file: f, reason: "Not valid JSON" }); continue; }
  const hard = [], soft = [];
  const p = {
    category: raw.category,
    title: pair(raw.title), summary: pair(raw.summary),
    body: (raw.body || []).map(pair).filter((x) => x.en || x.tr),
    keyPoints: (raw.keyPoints || []).map(pair).filter((x) => x.en || x.tr).slice(0, 5),
    sources: (raw.sources || []).map((s) => ({ name: String(s?.name || "").trim(), url: normUrl(s?.url) })).filter((s) => /^https:\/\//.test(s.url)).slice(0, 6),
    relatedLessons: (raw.relatedLessons || []).filter((s) => lessons.has(s)).slice(0, 3),
  };
  // ---- hard checks: the story is not usable at all ----
  if (!CATEGORIES.includes(p.category)) hard.push(`unknown category "${raw.category}"`);
  if (!p.title.en || !p.summary.en || !p.body.length) hard.push("missing English title, summary or text");
  if (!p.sources.length) hard.push("no https source link");
  if (hard.length) { report.rejected.push({ file: f, reason: hard.join("; ") }); continue; }

  // ---- soft checks: usable, but a human should look first ----
  const textEn = [p.title.en, p.summary.en, ...p.body.map((x) => x.en), ...p.keyPoints.map((x) => x.en)].join(" ");
  const textTr = [p.title.tr, p.summary.tr, ...p.body.map((x) => x.tr), ...p.keyPoints.map((x) => x.tr)].join(" ");
  const nEn = words(p.body.map((x) => x.en).join(" ")).length, nTr = words(p.body.map((x) => x.tr).join(" ")).length;
  if (nEn < 150 || nEn > 900) soft.push(`English text is ${nEn} words (expected 150 to 900)`);
  if (!p.title.tr || !p.summary.tr || p.body.some((x) => !x.tr) || nTr < 120) soft.push("Turkish version incomplete");
  if (ADVICE.some((re) => re.test(textEn) || re.test(textTr))) soft.push("wording reads like advice or hype");
  if ((textEn.match(/!/g) || []).length > 1) soft.push("too many exclamation marks");
  let copied = 0;
  for (const s of shingles(p.body.map((x) => x.en).join(" "))) if (candShingles.has(s)) copied++;
  if (copied >= 2) soft.push(`${copied} phrases match the source feed word for word (possible copying)`);
  const key = normUrl(raw.sourceKey || p.sources[0].url);
  if (usedKeys.has(key)) soft.push("this source story was already covered");
  const similar = recentTitles.find((t) => jaccard(t, p.title.en) >= 0.5);
  if (similar) soft.push(`similar to a recent story: "${similar.slice(0, 80)}"`);
  if (p.sources.every((s) => /financehub\.company/.test(s.url))) soft.push("no outside source");

  let slug = `${today}-${slugify(raw.slug || p.title.en)}`;
  for (let k = 2; usedSlugs.has(slug); k++) slug = `${today}-${slugify(raw.slug || p.title.en)}-${k}`;

  const goLive = !soft.length && publishedNow < MAX;
  if (!soft.length && !goLive) soft.push(`daily limit of ${MAX} published stories reached`);
  const now = new Date();
  const doc = {
    ...p, slug, sourceKey: key, createdBy: "bot", aiAssisted: true,
    status: goLive ? "published" : "draft", checkNotes: soft, createdAt: now, updatedAt: now,
    ...(goLive ? { publishedAt: now } : {}),
  };
  try {
    if (!DRY) await writeDoc(goLive ? "news" : "news_drafts", slug, doc, token, { mustNotExist: true });
    usedSlugs.add(slug); usedKeys.add(key); recentTitles.push(p.title.en);
    if (goLive) { publishedNow++; report.published.push({ slug, title: p.title.en }); }
    else report.drafts.push({ slug, title: p.title.en, notes: soft });
    if (!DRY) fs.renameSync(path.join(POSTS, f), path.join(DONE, f));
  } catch (e) {
    report.rejected.push({ file: f, reason: e.message });
  }
}

// ---- TCMB rates for the home page ----
const rates = readJSON(path.join(WORK, "rates.json"), null);
if (rates && Object.keys(rates.rates || {}).length) {
  const keep = Object.fromEntries(["USD", "EUR", "GBP", "CHF", "JPY", "SAR"].filter((c) => rates.rates[c]).map((c) => [c, rates.rates[c]]));
  try {
    if (!DRY) await writeDoc("market", "daily", { date: rates.date, rates: keep, source: "TCMB", sourceUrl: rates.sourceUrl, updatedAt: new Date() }, token);
    report.rates = `${Object.keys(keep).join(", ")} for ${rates.date}`;
  } catch (e) { report.rejected.push({ file: "rates", reason: e.message }); }
}

writeJSON(path.join(WORK, "publish-report.json"), report);
console.log(JSON.stringify(report, null, 2));
