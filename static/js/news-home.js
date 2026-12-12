// Front page: lead story, top headlines, latest list and the TCMB rates box.
import { fetchLatest, fetchMarket, card, topItem, rowItem, ratesHtml } from "/financehub/static/js/news.js";
import { tx } from "/financehub/static/js/topics.js";

const top = document.getElementById("front-top");
const latest = document.getElementById("front-latest");
const ratesBody = document.getElementById("rates-body");

function render(posts) {
  top.setAttribute("aria-busy", "false");
  if (!posts.length) {
    top.innerHTML = `<div class="news-empty front-empty"><h3>${tx("Today's stories are on their way.", "Günün haberleri yolda.")}</h3><p>${tx("New stories are published every morning. In the meantime, the lessons explain the basics.", "Her sabah yeni haberler yayımlanır. Bu arada dersler temel konuları anlatıyor.")}</p><a class="btn btn-primary" href="/financehub/lessons">${tx("View lessons", "Dersleri görüntüle")}</a></div>`;
    latest.innerHTML = "";
    return;
  }
  const [lead, ...rest] = posts;
  const side = rest.slice(0, 3);
  top.innerHTML = card(lead, true) + (side.length ? `<div class="front-top-list">${side.map(topItem).join("")}</div>` : "");
  const more = rest.slice(3);
  latest.innerHTML = more.length ? more.map((p) => rowItem(p)).join("") : `<li class="news-empty">${tx("More stories will appear here as they are published.", "Yeni haberler yayımlandıkça burada görünecek.")}</li>`;
}

fetchLatest(16).then((r) => render(r.posts)).catch((err) => { console.warn("News:", err); render([]); });

fetchMarket()
  .then((m) => { ratesBody.innerHTML = ratesHtml(m) || `<p class="rates-note">${tx("Rates will appear after the next daily update.", "Kurlar bir sonraki günlük güncellemeden sonra görünecek.")}</p>`; })
  .catch(() => { ratesBody.innerHTML = `<p class="rates-note">${tx("Rates are not available right now.", "Kurlar şu anda kullanılamıyor.")}</p>`; });
