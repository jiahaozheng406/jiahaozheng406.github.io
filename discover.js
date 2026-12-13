import { icon } from "./viewer.js";

const pages = [...document.querySelectorAll(".header-inner nav a")];
const current = pages.find(a => a.hasAttribute("aria-current")).dataset.page;
const cache = new Map();

// Load only the requested HTML; a template keeps images, media and scripts inert.
function entries(page) {
  if (!cache.has(page)) cache.set(page, readEntries(page));
  return cache.get(page);
}

async function readEntries(page) {
  const nav = pages.find(a => a.dataset.page === page);
  let root = document;
  if (page !== current) {
    const response = await fetch(nav.href);
    if (!response.ok) throw new Error("Page unavailable");
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    root = template.content;
  }
  const items = root.querySelectorAll(".content > section[id], .work[id]");
  return [...items].map(item => {
    const title = item.querySelector("h2, h3").textContent.trim();
    const thumb = item.querySelector("figure img, .inspiration-photo");
    const label = nav.textContent.trim();
    const description = item.querySelector(".meta, p")?.textContent.trim() || "";
    const body = item.querySelector(".work") ? title : item.textContent;
    return {
      id: item.id, label, title, description,
      thumbnail: thumb?.getAttribute("src"),
      href: (page === current ? "" : nav.getAttribute("href")) + "#" + item.id,
      text: [title, item.id.replaceAll("-", " "), item.dataset.label, body].join(" ").toLowerCase(),
    };
  });
}

const trigger = document.querySelector(".search-open");
const search = document.createElement("dialog");
search.className = "search-box";
search.setAttribute("aria-label", "Search this site");
search.innerHTML = `
  <div class="search-field">
    ${icon("Search")}
    <input type="text" inputmode="search" role="combobox" aria-controls="search-results" aria-expanded="true" aria-label="Search pages, research and projects" placeholder="Search Jiahao’s site" autocomplete="off" autofocus>
    <button class="dialog-close" aria-label="Close" title="Close">${icon("X")}</button>
  </div>
  <div class="search-results" role="listbox" id="search-results" aria-label="Results"></div>
  <p class="sr-only" role="status"></p>`;
document.body.append(search);
const field = search.querySelector("input");
const results = search.querySelector(".search-results");
let records = [], selected = 0, ready = false;
function renderResults() {
  const query = field.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = query.length
    ? records.filter(item => query.every(word => item.text.includes(word)))
      .sort((a, b) => score(b) - score(a))
    : records.filter(item => ["chac", "research", "lmms-eval", "robotics", "venture", "honors", "community"].includes(item.id));
  function score(item) {
    return query.filter(word => (item.title + " " + item.id).toLowerCase().includes(word)).length;
  }
  results.replaceChildren();
  for (const item of matches) {
    const a = document.createElement("a");
    a.href = item.href;
    a.id = "result-" + item.id;
    a.tabIndex = -1;
    a.setAttribute("role", "option");
    a.innerHTML = "<span></span><small></small>" + icon("ArrowUpRight");
    a.querySelector("span").textContent = item.title;
    a.querySelector("small").textContent = item.label;
    results.append(a);
  }
  selected = 0;
  results.scrollTop = 0;
  const status = matches.length ? matches.length + " results" : ready ? "No results found" : "Searching…";
  field.removeAttribute("aria-activedescendant");
  if (matches.length) selectResult(0);
  else results.textContent = status;
  search.querySelector('[role="status"]').textContent = status;
}
trigger.hidden = false;
trigger.onclick = async () => {
  field.value = "";
  search.showModal();
  renderResults();
  if (!ready) {
    const data = await Promise.allSettled(pages.map(a => entries(a.dataset.page)));
    records = data.flatMap(r => r.status === "fulfilled" ? r.value : []);
    ready = true;
    renderResults();
  }
};
field.addEventListener("input", renderResults);
search.addEventListener("click", event => {
  if (event.target.closest(".search-results a")) search.close();
  if (event.target !== search) return;
  const {left, right, top, bottom} = search.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) search.close();
});
search.querySelector(".dialog-close").onclick = () => search.close();
function selectResult(next) {
  results.querySelector('[aria-selected="true"]')?.removeAttribute("aria-selected");
  selected = next;
  const a = results.children[next];
  a.setAttribute("aria-selected", "true");
  field.setAttribute("aria-activedescendant", a.id);
  a.scrollIntoView({block: "nearest"});
}
field.addEventListener("keydown", event => {
  const count = results.childElementCount;
  if (!count) return;
  if (event.key === "Enter") results.children[selected].click();
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  selectResult((selected + (event.key === "ArrowDown" ? 1 : -1) + count) % count);
});

// Hover or keyboard focus gives a preview without intercepting clicks or taps.
const preview = document.createElement("aside");
preview.className = "link-peek";
preview.hidden = true;
preview.setAttribute("aria-hidden", "true");
document.body.append(preview);
let timer, anchor;
function hidePreview() {
  clearTimeout(timer);
  anchor = null;
  preview.hidden = true;
}
function dismissSoon() {
  clearTimeout(timer);
  timer = setTimeout(hidePreview, 110);
}
async function previewLink(link) {
  const [page, id] = link.getAttribute("href").split("#");
  const items = await entries(page).catch(() => []);
  const entry = items.find(item => item.id === id);
  if (!entry || anchor !== link || document.querySelector("dialog[open]")) return;

  preview.replaceChildren();
  if (entry.thumbnail) {
    const thumb = new Image();
    thumb.src = entry.thumbnail;
    thumb.alt = "";
    preview.append(thumb);
  }
  const info = document.createElement("div");
  info.innerHTML = "<small></small><strong></strong><p></p>";
  info.querySelector("small").textContent = entry.label;
  info.querySelector("strong").textContent = entry.title;
  info.querySelector("p").textContent = entry.description;
  preview.append(info);
  preview.hidden = false;
  const rect = link.getBoundingClientRect();
  const {offsetWidth, offsetHeight} = preview;
  const top = rect.bottom + offsetHeight + 20 < innerHeight ? rect.bottom + 9 : rect.top - offsetHeight - 9;
  preview.style.left = Math.max(12, Math.min(rect.left, innerWidth - offsetWidth - 24)) + "px";
  preview.style.top = Math.max(8, top) + "px";
}
for (const link of document.querySelectorAll(".content p a[href*='.html#'], .news dd a[href*='.html#']")) {
  const schedule = () => {
    hidePreview();
    anchor = link;
    timer = setTimeout(() => previewLink(link), 270);
  };
  link.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") schedule(); });
  link.addEventListener("focus", () => { if (link.matches(":focus-visible")) schedule(); });
  link.addEventListener("pointerleave", dismissSoon);
  link.addEventListener("blur", hidePreview);
  link.addEventListener("click", hidePreview);
}
preview.addEventListener("pointerenter", () => clearTimeout(timer));
preview.addEventListener("pointerleave", hidePreview);
document.addEventListener("keydown", event => { if (event.key === "Escape") hidePreview(); });
document.addEventListener("scroll", hidePreview, {capture: true, passive: true});
window.addEventListener("resize", hidePreview);
