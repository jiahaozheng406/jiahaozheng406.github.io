const symbols = new URL("assets/icons.svg", import.meta.url);
export const icon = name => `<svg class="icon" aria-hidden="true"><use href="${symbols}#${name}"></use></svg>`;

// Keep figure links as ordinary links when opening a new tab or browsing without JS.
const dialog = document.createElement("dialog");
dialog.className = "lightbox";
dialog.setAttribute("aria-label", "Image viewer");
dialog.innerHTML = `
  <div class="viewer-bar">
    <span></span>
    <button type="button" class="viewer-zoom"></button>
    <a target="_blank" rel="noopener" title="Open original" aria-label="Open original">${icon("ExternalLink")}</a>
    <button type="button" class="viewer-close" autofocus title="Close" aria-label="Close">${icon("X")}</button>
  </div>
  <div class="viewer-main">
    <button type="button" class="viewer-skip" title="Previous image" aria-label="Previous image">${icon("ChevronLeft")}</button>
    <div class="viewer-viewport"><img alt="" draggable="false"></div>
    <button type="button" class="viewer-skip" title="Next image" aria-label="Next image">${icon("ChevronRight")}</button>
  </div>
  <p class="viewer-caption" aria-live="polite"></p>`;
document.body.append(dialog);
const image = dialog.querySelector("img");
const viewport = dialog.querySelector(".viewer-viewport");
const zoom = dialog.querySelector(".viewer-zoom");
const [prev, next] = dialog.querySelectorAll(".viewer-skip");
let items = [], index = 0, touchStart;

function setZoom(enlarge, point) {
  const rect = image.getBoundingClientRect();
  const x = point && rect.width ? (point.clientX - rect.left) / rect.width : .5;
  const y = point && rect.height ? (point.clientY - rect.top) / rect.height : .5;
  viewport.classList.toggle("zoomed", enlarge);
  image.style.width = enlarge ? Math.max(rect.width * 2, image.naturalWidth) + "px" : "";
  zoom.title = enlarge ? "Zoom out" : "Zoom in";
  zoom.setAttribute("aria-label", zoom.title);
  zoom.innerHTML = icon(enlarge ? "ZoomOut" : "ZoomIn");
  viewport.scrollLeft = image.width * x - viewport.clientWidth / 2;
  viewport.scrollTop = image.height * y - viewport.clientHeight / 2;
}

function show(position) {
  index = (position + items.length) % items.length;
  setZoom(false);
  const {src, alt} = items[index];
  image.src = src;
  image.alt = alt;
  dialog.querySelector(".viewer-bar a").href = src;
  dialog.querySelector(".viewer-bar span").textContent = (index + 1) + " / " + items.length;
  dialog.querySelector(".viewer-caption").textContent = alt;
  prev.style.visibility = next.style.visibility = items.length > 1 ? "visible" : "hidden";
}

export function openViewer(list, start) {
  items = list;
  show(start);
  dialog.showModal();
}

dialog.querySelector(".viewer-close").onclick = () => dialog.close();
dialog.addEventListener("click", event => {
  if (event.target === dialog || event.target === viewport) dialog.close();
});
dialog.addEventListener("close", () => {
  image.removeAttribute("src");
  items = [];
  touchStart = null;
});
image.addEventListener("error", () => {
  if (image.hasAttribute("src")) dialog.querySelector(".viewer-caption").textContent = "Unable to load this image.";
});
zoom.onclick = () => setZoom(!viewport.classList.contains("zoomed"));
// Mouse users can drag a magnified figure; touch users keep native scrolling.
let pan = null, dragged = false;
image.addEventListener("pointerdown", event => {
  dragged = false;
  if (event.pointerType !== "mouse" || event.button !== 0 || !viewport.classList.contains("zoomed")) return;
  pan = {x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop};
  image.setPointerCapture(event.pointerId);
});
image.addEventListener("pointermove", event => {
  if (!pan) return;
  const dx = event.clientX - pan.x, dy = event.clientY - pan.y;
  if (!dragged && Math.hypot(dx, dy) < 4) return;
  dragged = true;
  viewport.classList.add("panning");
  viewport.scrollTo(pan.left - dx, pan.top - dy);
});
image.addEventListener("lostpointercapture", () => {
  pan = null;
  viewport.classList.remove("panning");
});
image.onclick = event => {
  if (!dragged) setZoom(!viewport.classList.contains("zoomed"), event);
};
prev.onclick = () => show(index - 1);
next.onclick = () => show(index + 1);
dialog.addEventListener("keydown", event => {
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
  if (items.length < 2 || viewport.classList.contains("zoomed")) return;
  event.preventDefault();
  show(index + (event.key === "ArrowRight" ? 1 : -1));
});
viewport.addEventListener("touchstart", event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
}, {passive: true});
// A horizontal swipe must not start a native fling that eats the next tap.
viewport.addEventListener("touchmove", event => {
  if (items.length < 2 || !touchStart || viewport.classList.contains("zoomed") || !event.cancelable) return;
  if (Math.abs(event.touches[0].clientX - touchStart.clientX) > 12) event.preventDefault();
}, {passive: false});
viewport.addEventListener("touchcancel", () => { touchStart = null; });
viewport.addEventListener("touchend", event => {
  if (!touchStart || items.length < 2 || viewport.classList.contains("zoomed")) return;
  const dx = event.changedTouches[0].clientX - touchStart.clientX;
  const dy = event.changedTouches[0].clientY - touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
}, {passive: true});

for (const group of document.querySelectorAll(".result, .journey-visual, #venture")) {
  const links = [...group.querySelectorAll("a")].filter(a => a.querySelector("img"));
  const slides = links.map(a => ({src: a.href, alt: a.querySelector("img").alt}));
  links.forEach((a, i) => {
    a.classList.add("zoomable");
    a.setAttribute("aria-haspopup", "dialog");
    a.insertAdjacentHTML("beforeend", icon("Maximize2"));
    a.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      openViewer(slides, i);
    });
  });
}
