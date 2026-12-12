// All-lessons page: every lesson, grouped by category, with search and category filters.
// Shows the built-in lessons straight away, then swaps in the live list from Firestore if it differs.
import { fetchTopics, matchesSeed, groupByCategory, topicUrl, bi, tx, icon, esc } from "/financehub/static/js/topics.js";
import { SEED } from "/financehub/static/js/topics-seed.js";

const root = document.getElementById("all-lessons");
const search = document.getElementById("lesson-search");
const chipsEl = document.getElementById("lesson-chips");
const status = document.getElementById("lesson-status");
const countEls = document.querySelectorAll("[data-total]");

let list = [];
let activeCat = "";
let query = "";

function pad(n) { return String(n).padStart(2, "0"); }

function haystack(t) {
  return [t.title.en, t.title.tr, t.summary.en, t.summary.tr, t.category.en, t.category.tr].join(" ").toLowerCase();
}

function render() {
  const numbered = list.map((t, i) => ({ t, n: i + 1 }));
  const q = query.trim().toLowerCase();
  const shown = numbered.filter(({ t }) =>
    (!activeCat || (t.category.en || "").trim().toLowerCase() === activeCat) && (!q || haystack(t).includes(q))
  );

  const groups = groupByCategory(shown.map(({ t }) => t));
  const nOf = new Map(numbered.map(({ t, n }) => [t.slug, n]));

  root.innerHTML = groups.map((g, gi) => `
    <section class="lesson-group" aria-labelledby="lg-${gi}">
      <div class="section-head">
        <h2 id="lg-${gi}">${bi(g.category)}</h2>
        <span class="count">${tx(`${g.items.length} lesson${g.items.length === 1 ? "" : "s"}`, `${g.items.length} ders`)}</span>
      </div>
      <ul class="lesson-grid">
        ${g.items.map((t) => `
        <li>
          <a class="lesson-card" href="${esc(topicUrl(t.slug))}">
            <span class="lesson-n" aria-hidden="true">${pad(nOf.get(t.slug))}</span>
            <span class="ph-icon">${icon(t.icon)}</span>
            <span class="lc-text"><h3>${bi(t.title)}</h3><p>${bi(t.summary)}</p></span>
            ${icon("arrow-right", "go")}
          </a>
        </li>`).join("")}
      </ul>
    </section>`).join("");

  if (!shown.length) {
    root.innerHTML = `<p class="lesson-empty">${tx("No lessons match your search.", "Aramanızla eşleşen ders yok.")}</p>`;
  }
  const total = list.length;
  status.innerHTML = tx(`Showing ${shown.length} of ${total} lessons`, `${total} dersten ${shown.length} tanesi gösteriliyor`);
}

function renderChips() {
  const groups = groupByCategory(list);
  chipsEl.innerHTML =
    `<button type="button" class="chip-btn" data-cat="" aria-pressed="${activeCat === ""}">${tx("All", "Tümü")}</button>` +
    groups.map((g) => `<button type="button" class="chip-btn" data-cat="${esc(g.key)}" aria-pressed="${activeCat === g.key}">${bi(g.category)}</button>`).join("");
}

function setList(next) {
  list = next;
  if (activeCat && !groupByCategory(list).some((g) => g.key === activeCat)) activeCat = "";
  countEls.forEach((el) => { el.textContent = String(list.length); });
  renderChips();
  render();
}

chipsEl.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cat]");
  if (!b) return;
  activeCat = b.getAttribute("data-cat");
  chipsEl.querySelectorAll("[data-cat]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  render();
});
search.addEventListener("input", () => { query = search.value; render(); });

setList(SEED);
(async () => {
  try {
    const live = await fetchTopics();
    if (live.length && !matchesSeed(live)) setList(live);
  } catch (err) {
    console.warn("Lessons: using built-in list", err);
  }
})();
