// Step 1 of the daily run: gather candidate stories, TCMB rates, recent posts and the lesson list into bot/work/.
// Usage: node bot/collect.mjs [--hours 36]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { BOT_DIR, ROOT, WORK, readJSON, writeJSON, fetchText, parseFeed, parseTcmb, listDocs, normUrl } from "./lib.mjs";

const hours = Number((process.argv.find((a, i) => process.argv[i - 1] === "--hours")) || 36);
const since = Date.now() - hours * 3600 * 1000;
const cfg = readJSON(path.join(BOT_DIR, "sources.json"), {});
fs.mkdirSync(path.join(WORK, "posts"), { recursive: true });
fs.mkdirSync(path.join(WORK, "done"), { recursive: true });

const report = { feeds: [], pages: [], errors: [] };

// ---- RSS feeds ----
const feeds = [...(cfg.official || []).map((f) => ({ ...f, kind: "official" })), ...(cfg.news || []).map((f) => ({ ...f, kind: "news" }))];
const candidates = [];
await Promise.all(feeds.map(async (f) => {
  if (f.type === "page") { report.pages.push({ name: f.name, url: f.url, note: "No RSS: open with web fetch and look for items from the last day." }); return; }
  try {
    const items = parseFeed(await fetchText(f.url));
    let kept = 0;
    for (const it of items) {
      const t = Date.parse(it.published);
      if (isFinite(t) && t < since) continue;
      if (kept >= 15) break;
      candidates.push({ source: f.name, kind: f.kind, lang: f.lang, title: it.title, link: normUrl(it.link), published: isFinite(t) ? new Date(t).toISOString() : null, summary: it.summary });
      kept++;
    }
    report.feeds.push({ name: f.name, items: items.length, kept });
  } catch (e) {
    report.errors.push(`${f.name}: ${e.message}`);
  }
}));
candidates.sort((a, b) => (a.kind === b.kind ? (b.published || "").localeCompare(a.published || "") : a.kind === "official" ? -1 : 1));
writeJSON(path.join(WORK, "candidates.json"), candidates);

// ---- TCMB rates ----
try {
  const r = parseTcmb(await fetchText(cfg.rates.url));
  writeJSON(path.join(WORK, "rates.json"), { ...r, source: "TCMB", sourceUrl: cfg.rates.url, fetchedAt: new Date().toISOString() });
  report.rates = `${Object.keys(r.rates).length} currencies for ${r.date}`;
} catch (e) {
  report.errors.push("TCMB rates: " + e.message);
}

// ---- recent posts (public read) for de-duplication ----
try {
  const recent = await listDocs("news", { orderBy: "publishedAt desc", pageSize: 80 });
  writeJSON(path.join(WORK, "recent.json"), recent.map((p) => ({ slug: p.id, title: p.title?.en || "", titleTr: p.title?.tr || "", sourceKey: p.sourceKey || "", publishedAt: p.publishedAt || null })));
  report.recent = recent.length;
} catch (e) {
  writeJSON(path.join(WORK, "recent.json"), []);
  report.errors.push("Recent posts: " + e.message + " (de-duplication will rely on publish.mjs)");
}

// ---- lessons the posts may link to ----
const { SEED } = await import(pathToFileURL(path.join(ROOT, "static/js/topics-seed.js")).href);
writeJSON(path.join(WORK, "lessons.json"), SEED.map((l) => ({ slug: l.slug, title: l.title.en, category: l.category.en })));

writeJSON(path.join(WORK, "collect-report.json"), report);
console.log(`Candidates: ${candidates.length} from ${report.feeds.length} feeds | pages to check: ${report.pages.length} | rates: ${report.rates || "missing"} | recent posts: ${report.recent ?? "unknown"}`);
if (report.errors.length) console.log("Warnings:\n  " + report.errors.join("\n  "));
