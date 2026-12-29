import "./discover.js";
import { icon } from "./viewer.js";
import "./portrait-carousel.js";

const $ = selector => document.querySelector(selector);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wechat = $("#wechat-dialog");
const copy = $(".copy-id");

$(".wechat-trigger").onclick = () => {
  $(".copy-status").textContent = "";
  copy.innerHTML = icon("Copy");
  wechat.showModal();
};
wechat.addEventListener("click", event => {
  const {left, right, top, bottom} = wechat.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) wechat.close();
});
copy.onclick = async () => {
  const id = $(".wechat-id");
  try {
    await navigator.clipboard.writeText(id.textContent);
    copy.innerHTML = icon("Check");
    $(".copy-status").textContent = "WeChat ID copied";
  } catch {
    window.getSelection().selectAllChildren(id);
    $(".copy-status").textContent = "WeChat ID selected";
  }
};

if ($(".local-time")) {
  const clock = new Intl.DateTimeFormat("en-GB", {timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit"});
  const tick = () => { $(".local-time time").textContent = clock.format(new Date()); };
  tick();
  $(".local-time").hidden = false;
  setInterval(tick, 15000);
}

const news = $(".news-scroll");
if (news) {
  const controls = $(".news-controls");
  const [up, down] = controls.querySelectorAll("button");
  const sync = () => {
    const end = news.scrollHeight - news.clientHeight;
    controls.hidden = end <= 1;
    up.disabled = news.scrollTop <= 1;
    down.disabled = news.scrollTop >= end - 1;
  };
  function step(direction) {
    const top = news.getBoundingClientRect().top;
    const rows = [...news.children];
    if (direction < 0) rows.reverse();
    const next = rows.find(row => (row.getBoundingClientRect().top - top) * direction > 2);
    if (next) news.scrollTop += next.getBoundingClientRect().top - top;
    sync();
  }
  up.onclick = () => step(-1);
  down.onclick = () => step(1);
  news.addEventListener("scroll", sync, {passive: true});
  new ResizeObserver(sync).observe(news);
  document.fonts.ready.then(sync);
  sync();
}

// Native lazy loading often starts more than a screen ahead. Reserve each
// figure's footprint, but only request its original image near the viewport.
const deferred = document.querySelectorAll(".institution-logo img, .result img, #venture img");
if (deferred.length && "IntersectionObserver" in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.querySelector("img").hidden = false;
      target.style.removeProperty("aspect-ratio");
      reveal.unobserve(target);
    }
  }, {rootMargin: "220px 0px"});
  for (const img of deferred) {
    const frame = img.parentElement;
    if (!img.hasAttribute("width") || !img.hasAttribute("height")) continue;
    if (!frame.classList.contains("institution-logo")) {
      frame.style.aspectRatio = img.getAttribute("width") + " / " + img.getAttribute("height");
    }
    if (frame.matches("a:not([aria-label])")) frame.setAttribute("aria-label", img.alt);
    img.hidden = true;
    reveal.observe(frame);
  }
}

// Only play visible demos. Reduced-motion mode keeps a still frame from the same video.
const videos = document.querySelectorAll("video[data-src]");
const onScreen = new Set();
// Some embedded browsers report MP4 support but fail when decoding the first frame.
for (const video of videos) {
  if (!video.dataset.webm) continue;
  video.addEventListener("error", () => {
    if (!video.currentSrc.endsWith(".mp4")) return;
    video.dataset.src = video.dataset.webm;
    syncVideos();
  });
}
const eva = $("#eva-film");
if (eva) {
  const clips = document.querySelectorAll(".eva-switcher button");
  const controls = $(".eva-controls");
  const toggle = controls.querySelector(".eva-toggle");
  const expand = controls.querySelector(".eva-expand");
  const seek = controls.querySelector("input");
  const clock = controls.querySelector(".eva-time");
  const time = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  function progress() {
    const duration = Number.isFinite(eva.duration) ? eva.duration : 0;
    seek.max = duration || 1;
    seek.value = eva.currentTime;
    seek.style.setProperty("--played", 100 * seek.value / seek.max + "%");
    clock.textContent = time(eva.currentTime) + " / " + time(duration);
    seek.setAttribute("aria-valuetext", clock.textContent);
  }
  function showState() {
    const label = eva.paused ? "Play" : "Pause";
    toggle.innerHTML = icon(label);
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
  }
  function toggleFilm() {
    if (eva.paused) {
      delete eva.dataset.paused;
      eva.play().catch(showState);
    } else {
      eva.dataset.paused = "true";
      eva.pause();
    }
  }
  toggle.onclick = toggleFilm;
  eva.onclick = () => { if (!eva.controls) toggleFilm(); };
  seek.oninput = () => {
    eva.currentTime = Number(seek.value);
    progress();
  };
  expand.innerHTML = icon("Maximize2");
  expand.hidden = !document.fullscreenEnabled && !eva.webkitEnterFullscreen;
  expand.onclick = () => {
    if (document.fullscreenEnabled) eva.requestFullscreen().catch(() => { eva.controls = true; });
    else eva.webkitEnterFullscreen();
  };
  document.addEventListener("fullscreenchange", () => { eva.controls = document.fullscreenElement === eva; });
  eva.onplay = eva.onpause = showState;
  eva.ontimeupdate = eva.ondurationchange = progress;
  progress();
  showState();
  eva.controls = false;
  controls.hidden = false;
  clips.forEach(button => button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") {
      if (eva.paused) toggleFilm();
      return;
    }
    clips.forEach(clip => clip.setAttribute("aria-pressed", String(clip === button)));
    eva.setAttribute("aria-label", "EVA: " + button.textContent);
    eva.removeAttribute("poster");
    delete eva.dataset.paused;
    eva.defaultPlaybackRate = Number(button.dataset.rate || 1);
    eva.dataset.src = button.dataset.clip;
    eva.dataset.webm = button.dataset.webm;
    syncVideos();
  }));
}
function syncVideos() {
  for (const video of videos) {
    const active = onScreen.has(video) && !video.closest("[inert], [hidden]") &&
      !document.hidden && !$("dialog[open]");
    if (active && video.dataset.src) {
      video.autoplay = false;
      video.preload = "auto";
      video.src = video.dataset.webm && !video.canPlayType('video/mp4; codecs="avc1.4D401F"')
        ? video.dataset.webm : video.dataset.src;
      delete video.dataset.src;
      video.load();
      video.playbackRate = video.defaultPlaybackRate;
    }
    if (!active || reduceMotion.matches || video.dataset.paused) video.pause();
    else video.play().catch(() => {});
  }
}
if (videos.length) {
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (isIntersecting) onScreen.add(target);
        else onScreen.delete(target);
      }
      syncVideos();
    });
    videos.forEach(video => observer.observe(video));
  } else {
    videos.forEach(video => onScreen.add(video));
    syncVideos();
  }
  reduceMotion.addEventListener("change", syncVideos);
  document.addEventListener("visibilitychange", syncVideos);
  const modals = new MutationObserver(syncVideos);
  document.querySelectorAll("dialog").forEach(d => modals.observe(d, {attributes: true, attributeFilter: ["open"]}));
}

const rail = document.createElement("nav");
rail.className = "page-index";
rail.setAttribute("aria-label", "On this page");
document.body.append(rail);
const progress = $(".reading-progress");
let sections = [], links = [], frame = 0;
function redraw() {
  frame = 0;
  const available = document.documentElement.scrollHeight - innerHeight;
  const ratio = available > 0 ? Math.min(1, Math.max(0, scrollY / available)) : 0;
  let at = 0;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= innerHeight * .34) at = i;
  });
  if (scrollY < 12) at = 0;
  else if (ratio >= .999) at = sections.length - 1;
  progress.style.transform = "scaleX(" + ratio + ")";
  links.forEach((link, i) => {
    if (i === at) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
function refreshRail() {
  sections = [...document.querySelectorAll(".content > section[id]:not(#research), #research .work:not([hidden])")];
  links = sections.map(section => {
    const link = document.createElement("a");
    link.href = "#" + section.id;
    const label = document.createElement("span");
    label.textContent = section.dataset.label || section.querySelector("h2").textContent;
    link.append(label);
    return link;
  });
  rail.replaceChildren(...links);
  rail.hidden = links.length < 2;
  redraw();
}
function schedule() { if (!frame) frame = requestAnimationFrame(redraw); }
window.addEventListener("scroll", schedule, {passive: true});
window.addEventListener("resize", schedule);
// Land directly on deep links; animate only subsequent in-page navigation.
window.addEventListener("pageshow", () => {
  document.documentElement.classList.add("loaded");
  schedule();
});

const filters = $(".research-filters");
if (filters) {
  const buttons = [...filters.querySelectorAll("button")];
  const papers = [...document.querySelectorAll("#research .work")];
  function filter(topic) {
    let count = 0;
    for (const paper of papers) {
      paper.hidden = topic !== "all" && !paper.dataset.topics.split(" ").includes(topic);
      if (!paper.hidden) count++;
    }
    buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.topic === topic)));
    filters.querySelector("output").textContent = count + " / " + papers.length;
    syncVideos();
    refreshRail();
  }
  for (const button of buttons) {
    button.onclick = () => {
      filter(button.dataset.topic);
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    };
  }
  window.addEventListener("hashchange", () => {
    const paper = document.getElementById(location.hash.slice(1));
    if (!paper || !paper.hidden || !papers.includes(paper)) return;
    filter("all");
    paper.scrollIntoView();
  });
  filters.hidden = false;
  filter("all");
} else refreshRail();
