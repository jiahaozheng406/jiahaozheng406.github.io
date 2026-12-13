import { openViewer } from "./viewer.js";

const photos = [
  ['profile.jpg', 'Jiahao Zheng outdoors', '57% 50%', 1.06, -2],
  ['images/portrait-business.jpg', 'Jiahao Zheng in a shirt and tie', '50% 7%'],
  ['images/portrait-formal-hd.png', 'Jiahao Zheng in formal attire', '50% 17%']
];
const host = document.querySelector('.portrait');
if (host) {
  const originals = photos.map(([src, alt]) => ({src: new URL(src, import.meta.url).href, alt}));
  host.setAttribute('role', 'group'); host.setAttribute('aria-label', 'Personal photos');
  const stage = document.createElement('div'); stage.className = 'portrait-stage';
  const dots = document.createElement('div'); dots.className = 'portrait-dots';
  let current = 0, start = null, suppress = false;
  const slides = photos.map(([src, alt, position, zoom = 1, offsetY = 0], i) => {
    const button = document.createElement('button'); button.type = 'button';
    button.className = 'portrait-slide'; button.setAttribute('aria-label', alt);
    const img = i === 0 ? host.querySelector("img") : document.createElement("img");
    img.src = originals[i].src;
    if (i !== 0) img.fetchPriority = "low";
    img.alt = alt; img.draggable = false; img.style.objectPosition = position;
    img.style.transform = `translateY(${offsetY}%) scale(${zoom})`;
    const frame = document.createElement("span");
    frame.append(img);
    button.append(frame);
    button.addEventListener('click', event => {
      if (suppress && event.detail) return;
      if (i === current) openViewer(originals, i);
      else select(i);
    });
    stage.append(button);
    const dot = document.createElement('button'); dot.type = 'button';
    dot.setAttribute('aria-label', `Show photo ${i + 1}`);
    dot.addEventListener('click', () => select(i)); dots.append(dot);
    return button;
  });
  function select(index) {
    current = (index + photos.length) % photos.length;
    slides.forEach((slide, i) => {
      slide.dataset.slot = i === current ? 'center' : i === (current + 1) % photos.length ? 'right' : 'left';
      slide.setAttribute("aria-label", (i === current ? "Enlarge: " : "Show: ") + photos[i][1]);
      slide.tabIndex = i === current ? 0 : -1;
      dots.children[i].setAttribute('aria-current', String(i === current));
    });
  }
  host.replaceChildren(stage, dots); select(0);
  host.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      select(current + (event.key === 'ArrowRight' ? 1 : -1));
      (dots.contains(event.target) ? dots.children[current] : slides[current]).focus({preventScroll: true});
    }
  });
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    suppress = false; start = [event.clientX, event.clientY];
    event.target.closest('.portrait-slide')?.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointerup', event => {
    if (!start) return;
    const dx = event.clientX - start[0], dy = event.clientY - start[1]; start = null;
    if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) {
      suppress = true; select(current + (dx < 0 ? 1 : -1));
      setTimeout(() => { suppress = false; }, 350);
    }
  });
  stage.addEventListener('pointercancel', () => { start = null; });
}
