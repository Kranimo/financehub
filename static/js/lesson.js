// Lesson pages. Pre-built pages (/financehub/topic/<slug>) keep their HTML unless Firestore has a newer
// version; lessons added in the admin panel open at /topic/?s=<slug>.
import { fetchTopics, matchesSeed, renderLesson, renderToc } from "/financehub/static/js/topics.js";
import { SEED } from "/financehub/static/js/topics-seed.js";

function showState(name) {
  document.querySelectorAll("[data-state]").forEach((el) => {
    el.hidden = el.getAttribute("data-state") !== name;
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const main = document.querySelector("main[data-slug]");
  if (!main) return;
  const isStatic = main.getAttribute("data-slug") !== "";
  const slug = isStatic
    ? main.getAttribute("data-slug")
    : new URLSearchParams(location.search).get("s") || "";

  let list = [];
  try {
    list = await fetchTopics();
  } catch (err) {
    console.warn("Lessons: using built-in content", err);
  }

  // Nothing in Firestore yet: built-in lessons are the source of truth.
  if (!list.length) list = SEED;
  else if (isStatic && matchesSeed(list)) return;

  if (renderLesson(list, slug)) {
    showState("ready");
  } else {
    const toc = document.getElementById("missing-toc");
    if (toc) renderToc(toc, list, null);
    showState("missing");
    const rail = document.getElementById("ad-sidebar");
    if (rail) rail.remove(); // no ads on a page without lesson content
    document.title = document.documentElement.getAttribute("data-lang") === "tr"
      ? "Ders bulunamadı | FinanceHub"
      : "Lesson not found | FinanceHub";
  }
});
