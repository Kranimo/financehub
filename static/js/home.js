// Homepage: swap in the lessons from Firestore when they differ from the built-in ones.
import { fetchTopics, matchesSeed, renderHome } from "/financehub/static/js/topics.js";

document.addEventListener("DOMContentLoaded", async () => {
  const root = document.getElementById("lessons-root");
  if (!root) return;
  try {
    const list = await fetchTopics();
    if (!list.length || matchesSeed(list)) return; // static HTML already shows these
    renderHome(root, list);
  } catch (err) {
    console.warn("Lessons: using built-in list", err);
  }
});
