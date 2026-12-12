# FinanceHub

**Daily finance news, lessons and calculators, in English and Turkish.**

🔗 **Live demo:** https://kranimo.github.io/financehub/

FinanceHub was a bilingual (EN / TR) personal-finance website for ordinary people in Turkey and abroad. It started as a small Flask app, grew into a static learning site with 60+ lessons and free calculators, and finally became a daily economy and markets news site with an automated news-writing robot.

> **Status: archived.** The project is no longer maintained. This repository holds the final version (v4.1, October 2026) so the code and design stay available. Earlier versions are in the commit history.

---

## Features

- **Daily news front page:** lead story, headline lists, section bar (economy, markets, central banks…) and a top strip with the date and live **TCMB** (Central Bank of the Republic of Türkiye) exchange rates.
- **60+ bilingual lessons** on budgeting, saving, credit, loans, mortgages, inflation, investing basics, ETFs, bonds and retirement, with a searchable, filterable lessons page.
- **Free calculators:** 50/30/20 budget, compound interest, emergency fund and loan payment, with a Tools hub and related-tool blocks inside lessons.
- **English ↔ Türkçe switch** on every page, plus light/dark theme.
- **Admin panels** (Firebase Auth + Firestore) to write, edit, publish, hide and delete lessons and news stories.
- **News robot** (`bot/`): a scheduled AI routine collects stories from official sources and RSS feeds, fact-checks them, writes 3–5 short stories in both languages and publishes them through a script with safety checks. Anything that fails a check waits in Drafts for a human.
- Animated intro screen, music player, cookie/consent notice, SEO sitemap, and AdSense-ready layout with Terms, Privacy and Contact pages.

## Tech stack

| Area | Used |
|---|---|
| Front end | Hand-written HTML, CSS and vanilla JavaScript (ES modules), no framework |
| Data & auth | Firebase Authentication, Cloud Firestore |
| News robot | Node.js scripts (`bot/collect.mjs`, `bot/publish.mjs`) driven by a scheduled Claude routine (`bot/ROUTINE.md`) |
| Build helpers | Node.js scripts in `scripts/` that generate the news, archive and admin pages |
| Fonts & icons | Geist, Geist Mono, Phosphor Icons |
| Original hosting | Static hosting on cPanel at `financehub.company` |

## Project structure

```
index.html            news front page
news/                 news archive and article pages
lessons/  topic/      lessons list and 60+ lesson pages
tools/                calculators
admin/                lesson and news admin panels (login required)
about/ blog/ contact/ privacy/ terms/ login/
static/               css, js, fonts, icons, images, audio
bot/                  daily news robot (collect, publish, sources, safety tests)
scripts/              page-generation scripts
docs/                 setup notes and Firestore security rules
```

## Running it locally

It's a static site, so any static file server works:

```bash
npx serve .
# or
python -m http.server 8000
```

The GitHub Pages copy in this repository has all internal links prefixed with `/financehub/` so it works at `kranimo.github.io/financehub/`. Locally, open `http://localhost:8000/financehub/` by serving the parent folder, or search-and-replace `/financehub/` back to `/`.

News, rates and admin features read from the original Firebase project. If that project is switched off, those sections show their empty states, while lessons and calculators keep working.

## Versions

- **v1:** Flask app (`main.py`, Jinja templates), see early commits.
- **v3.x:** static redesign: animated hero chart, ticker, learning path, 50 bilingual lessons, lessons page, AdSense fixes.
- **v4.0–4.1:** calculators and Tools hub; site turned into a daily news site with TCMB rates and the news robot.

## Disclaimer

FinanceHub provides news and general information only. It is **not** financial, investment, tax or legal advice.

---

Made by [Kranimo](https://github.com/Kranimo).
