import '@fontsource-variable/imbue/opsz.css';
import '@fontsource/spectral/300.css';
import '@fontsource/spectral/300-italic.css';
import '@fontsource/spectral/400.css';
import '@fontsource/spectral/500.css';
import '@fontsource/spectral-sc/500.css';
import './cjk-fonts.css';
import './styles.css';

import { gsap } from 'gsap';
import Lenis from 'lenis';
import { createRain } from './rain.js';

const root = document.documentElement;
root.classList.add('js');

const coarse = matchMedia('(pointer: coarse)').matches;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ───────── Viewport: pinned on touch so toolbars never rescale the page ───────── */

function stageHeight() {
  if (!coarse) return innerHeight;
  // Cover the tallest the visible area can get (toolbars hidden). iOS never swaps screen.* on rotation,
  // and some webviews report screen.* oddly, so never exceed 1.35x the current inner height.
  const long = Math.max(screen.width, screen.height);
  const short = Math.min(screen.width, screen.height);
  const full = innerWidth > innerHeight ? short : long;
  return Math.round(Math.min(Math.max(innerHeight, full), innerHeight * 1.35));
}

let live = null; // the animated hero scene, once loaded (see the end of this file)
let pinnedH = innerHeight;
let stageH = stageHeight();
let portrait = innerHeight >= innerWidth;
let interacted = false;
function applyViewport() {
  root.style.setProperty('--app-h', `${pinnedH}px`);
  root.style.setProperty('--stage-h', `${stageH}px`);
}
applyViewport();

const rain = createRain($('.rain'), { height: stageH, coarse });

if (coarse) {
  const settle = () => { interacted = true; };
  addEventListener('touchstart', settle, { once: true, passive: true });
  addEventListener('scroll', settle, { once: true, passive: true });
  addEventListener('resize', () => {
    const nowPortrait = innerHeight >= innerWidth;
    if (nowPortrait !== portrait) { // rotation: re-pin everything once
      portrait = nowPortrait;
      pinnedH = innerHeight;
      stageH = stageHeight();
      interacted = false;
      applyViewport();
      rain.resize(stageH);
      live?.resize();
    } else if (!interacted && innerHeight > pinnedH) { // still loading: let it grow, never shrink
      pinnedH = innerHeight;
      applyViewport();
    }
    // toolbar show/hide after the first touch or scroll: deliberately nothing
  });
} else {
  addEventListener('resize', () => {
    pinnedH = stageH = innerHeight;
    applyViewport();
    rain.resize(innerHeight);
    live?.resize();
  });
}

if (reduce) rain.still(); else rain.play();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { rain.pause(); live?.pause(); }
  else { if (!reduce && !viewer.open) rain.play(); if (current === 1) live?.play(); }
});

/* ───────── The armillary ring (authored geometry) ───────── */

const ringTurn = $('.ring__turn');
ringTurn.innerHTML = ringMarkup();

function ringMarkup() {
  const R = 500;
  const pt = (deg, r) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [+(Math.cos(a) * r).toFixed(1), +(Math.sin(a) * r).toFixed(1)];
  };
  let s = `<circle class="r-main" r="${R}"/><circle class="r-thin" r="${R - 18}"/><circle class="r-thin" r="${R - 70}"/>`;
  s += `<ellipse class="r-band" rx="${R - 18}" ry="170" transform="rotate(-24)"/>`;
  s += `<ellipse class="r-band" rx="150" ry="${R - 70}" transform="rotate(22)"/>`;
  for (let d = 0; d < 360; d += 2) {
    const major = d % 10 === 0;
    const [x1, y1] = pt(d, R - (major ? 18 : 7));
    const [x2, y2] = pt(d, R);
    s += `<line class="r-tick${major ? ' r-tick--major' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }
  for (let d = 0; d < 360; d += 30) {
    const [x, y] = pt(d, R + 26);
    s += `<text class="r-label" x="${x}" y="${y}">${d}</text>`;
  }
  // two constellations in the three star inks plus bronze four-point sparkles
  const sparkle = (x, y, r) =>
    `<path class="s-spark" d="M${x},${y - r}L${x + r * 0.22},${y - r * 0.22}L${x + r},${y}L${x + r * 0.22},${y + r * 0.22}L${x},${y + r}L${x - r * 0.22},${y + r * 0.22}L${x - r},${y}L${x - r * 0.22},${y - r * 0.22}Z"/>`;
  const groups = [
    [[-505, -395, 'red'], [-455, -330, 'bone'], [-520, -262, 'black'], [-430, -228, 'red'], [-372, -300, 'bone']],
    [[-318, -300, 'red'], [-250, -214, 'black'], [-356, -150, 'bone'], [-420, -40, 'red']],
    [[262, 70, 'bone'], [318, 150, 'red'], [402, 120, 'black'], [446, 210, 'red'], [350, 252, 'bone']],
  ];
  for (const g of groups) s += `<polyline class="r-line" points="${g.map(([x, y]) => `${x},${y}`).join(' ')}"/>`;
  s += groups.flat().map(([x, y, c]) => `<circle class="s-${c}" cx="${x}" cy="${y}" r="${c === 'black' ? 5 : 4.5}"/>`).join('');
  s += [[-470, -140, 13], [-210, -420, 9], [210, -20, 11], [452, 40, 8], [-140, -330, 7]].map(([x, y, r]) => sparkle(x, y, r)).join('');
  // vermilion lock cap at north
  s += `<rect class="r-cap" x="-5" y="${-R - 9}" width="10" height="18"/>`;
  return s;
}

function turnRing(angle) {
  const rotation = -angle;
  if (reduce) gsap.set(ringTurn, { rotation, svgOrigin: '0 0' });
  else gsap.to(ringTurn, { rotation, svgOrigin: '0 0', duration: 1.8, ease: 'power3.out', overwrite: 'auto' });
}

/* ───────── Hero: one authored entrance ───────── */

if (!reduce) {
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from('.stage__plate[data-plate="scene"]', { scale: 1.06, duration: 2.8, clearProps: 'transform' }, 0)
    .from('.hero__cjk', { clipPath: 'inset(0 0 100% 0)', duration: 1.5, clearProps: 'clipPath' }, 0.35)
    .from('.hero__title', { clipPath: 'inset(0 100% 0 0)', duration: 1.5, clearProps: 'clipPath' }, 0.5)
    .from('.play', { opacity: 0, duration: 1.4, clearProps: 'opacity' }, 0.9)
    .from(['.hero .badges', '.hero__roles', '.hero__facts', '.next-entry'], { opacity: 0, y: 12, stagger: 0.07, duration: 1.1, clearProps: 'transform,opacity' }, 0.8);
}

/* ───────── Entries: ticks, ring, plates, rain ───────── */

const entries = $$('.entry');
const tickLinks = $$('.ticks a');
const navLinks = $$('.masthead__nav a, .index-panel__list a');
const plates = $$('.stage__plate');
const stage = $('.stage');
let current = 0;

function setActive(section) {
  const n = +section.dataset.entry;
  if (n === current) return;
  current = n;
  // seven ticks cover the eleven entries: a tick is current from its entry until the next tick's
  const at = tickLinks.findLast((a) => +a.dataset.entry <= n);
  tickLinks.forEach((a) => {
    a.classList.toggle('is-read', +a.dataset.entry < +at.dataset.entry);
    a.setAttribute('aria-current', String(a === at));
  });
  navLinks.forEach((a) => a.setAttribute('aria-current', String(a.hash === `#${section.id}`)));
  const plate = section.dataset.plate;
  plates.forEach((p) => p.classList.toggle('is-on', p.dataset.plate === plate));
  stage.dataset.mode = n === 1 ? 'hero' : n === entries.length ? 'end' : 'read';
  if (n === 1) live?.play(); else live?.pause(); // the animated scene only runs while it is on screen
  turnRing(+section.dataset.ring);
}

const entryIO = new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) setActive(e.target);
}, { rootMargin: '-45% 0px -50% 0px' });
entries.forEach((s) => entryIO.observe(s));
setActive(entries[0]);

// rule each entry's register line once, as it arrives
const ruleIO = new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { e.target.classList.add('is-ruled'); ruleIO.unobserve(e.target); }
}, { rootMargin: '0px 0px -15% 0px' });
entries.slice(1).forEach((s) => ruleIO.observe(s));

// "The rain... has it stopped?": once the line is fully in view the rain lets up over a few seconds
new IntersectionObserver(([e]) => {
  if (reduce) return;
  if (e.intersectionRatio >= 0.99) rain.stop(); else rain.start(); // leaving full view also fires, still intersecting
}, { rootMargin: '0px 0px -10% 0px', threshold: 1 }).observe($('.end-line'));

/* ───────── Tabs (panels stacked in one grid cell: no height change) ───────── */

function selectPanel(panels, panel) {
  for (const p of panels) {
    const on = p === panel;
    p.classList.toggle('is-on', on);
    p.inert = !on;
    p.removeAttribute('hidden');
  }
}

for (const list of $$('[role="tablist"]')) {
  const tabs = $$('[role="tab"]', list);
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const select = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    selectPanel(panels, document.getElementById(tab.getAttribute('aria-controls')));
    if (focus) tab.focus({ preventScroll: true });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (ev) => {
      const k = ev.key;
      const j = k === 'ArrowRight' ? i + 1 : k === 'ArrowLeft' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : null;
      if (j === null) return;
      ev.preventDefault();
      select(tabs[(j + tabs.length) % tabs.length], true);
    });
  });
  select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0]);
}

/* ───────── Video: privacy-friendly, nothing loads before a click ───────── */

const embed = (id, start) => {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1${start ? `&start=${start}` : ''}`;
  f.title = 'YouTube video player';
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  return f;
};

const viewer = $('.viewer');
$('.hero .play').addEventListener('click', (ev) => {
  const b = ev.currentTarget;
  $('.viewer__frame', viewer).replaceChildren(embed(b.dataset.video, b.dataset.start));
  $('.viewer__title', viewer).textContent = b.dataset.title;
  viewer.showModal();
  rain.pause();
});
$('.viewer__close', viewer).addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (ev) => { if (ev.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => {
  $('.viewer__frame', viewer).replaceChildren();
  if (!reduce && !document.hidden) rain.play();
});

const player = $('.player');
const frameBtn = $('.player__frame', player);
const cards = $$('.deck__card');
const track = $('.deck__track');
const [prevBtn, nextBtn] = $$('.deck__step', $('.deck__bar'));
let videoIndex = 0;
let liveFrame = null;
let voice = 'en'; // a card with data-ja-video carries both voices; EN is the default
const voiceBtns = $$('.player__voice button', player);

// the clip, title and thumbnail for the current card in the chosen voice
function showing() {
  const c = cards[videoIndex];
  const ja = voice === 'ja' && c.dataset.jaVideo;
  return {
    c,
    id: ja ? c.dataset.jaVideo : c.dataset.video,
    title: ja ? c.dataset.jaTitle : $('.deck__title', c).textContent,
    thumb: ja ? `/assets/video/${c.dataset.jaVideo}.webp` : $('img', c).src,
    lang: ja ? 'ja' : $('.deck__title', c).lang,
  };
}

frameBtn.addEventListener('click', () => {
  const { c, id } = showing();
  liveFrame = document.createElement('div');
  liveFrame.className = 'player__frame';
  liveFrame.append(embed(id, c.dataset.start));
  frameBtn.replaceWith(liveFrame);
});

function showVideo(i, scroll = true) {
  videoIndex = Math.max(0, Math.min(cards.length - 1, i));
  const { c, title, thumb, lang } = showing();
  cards.forEach((k) => k.setAttribute('aria-pressed', String(k === c)));
  if (liveFrame) { liveFrame.replaceWith(frameBtn); liveFrame = null; }
  $('.player__thumb', player).src = thumb;
  $('.player__title', player).textContent = title;
  if (lang) $('.player__title', player).lang = lang; else $('.player__title', player).removeAttribute('lang');
  $('.player__voice', player).hidden = !c.dataset.jaVideo;
  voiceBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.voice === voice)));
  $('time', player).dateTime = c.dataset.date;
  $('time', player).textContent = c.dataset.date;
  $('.player__dur', player).textContent = c.dataset.dur;
  $('.deck__now').textContent = videoIndex + 1;
  prevBtn.disabled = videoIndex === 0;
  nextBtn.disabled = videoIndex === cards.length - 1;
  if (scroll) track.scrollTo({ left: c.parentElement.offsetLeft - track.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
}
voiceBtns.forEach((b) => b.addEventListener('click', () => { voice = b.dataset.voice; showVideo(videoIndex, false); }));
cards.forEach((c, i) => c.addEventListener('click', () => showVideo(i, false)));
prevBtn.addEventListener('click', () => showVideo(videoIndex - 1));
nextBtn.addEventListener('click', () => showVideo(videoIndex + 1));
$('.deck__total').textContent = cards.length;
showVideo(0, false);

/* ───────── Fan art strip (phones): counter and arrows over the sideways scroll ───────── */

const gTrack = $('.gallery__row:not(.gallery__row--wide)');
const pieces = $$('li', gTrack);
const [gPrev, gNext] = $$('.deck__step', $('.gallery__bar'));
$('.gallery__total').textContent = pieces.length;
const gStart = () => pieces[0].offsetLeft; // the strip's left padding
function gIndex() {
  const x = gTrack.scrollLeft + gStart();
  let best = 0;
  pieces.forEach((p, i) => { if (Math.abs(p.offsetLeft - x) < Math.abs(pieces[best].offsetLeft - x)) best = i; });
  return best;
}
function gUpdate() {
  const i = gIndex();
  const end = gTrack.scrollLeft + gTrack.clientWidth >= gTrack.scrollWidth - 2;
  $('.gallery__now').textContent = end ? pieces.length : i + 1;
  gPrev.disabled = gTrack.scrollLeft <= 2;
  gNext.disabled = end;
}
function gGo(step) {
  const i = Math.max(0, Math.min(pieces.length - 1, gIndex() + step));
  gTrack.scrollTo({ left: pieces[i].offsetLeft - gStart(), behavior: reduce ? 'auto' : 'smooth' });
}
let gTick = 0;
gTrack.addEventListener('scroll', () => { cancelAnimationFrame(gTick); gTick = requestAnimationFrame(gUpdate); }, { passive: true });
gPrev.addEventListener('click', () => gGo(-1));
gNext.addEventListener('click', () => gGo(1));
gUpdate();

/* ───────── Index panel (phone menu): focus trap + Escape ───────── */

const menuBtn = $('.masthead__menu');
const panel = $('#index-panel');
function openIndex() {
  panel.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  root.style.overflow = 'hidden';
  ($('a[aria-current="true"]', panel) ?? $('a', panel)).focus({ preventScroll: true });
}
function closeIndex(restoreFocus = true) {
  panel.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
  root.style.overflow = '';
  if (restoreFocus) menuBtn.focus({ preventScroll: true });
}
menuBtn.addEventListener('click', openIndex);
$('.index-panel__close').addEventListener('click', () => closeIndex());
panel.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') { ev.preventDefault(); closeIndex(); return; }
  if (ev.key !== 'Tab') return;
  const f = $$('a, button', panel);
  const first = f[0], last = f[f.length - 1];
  if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
});
$$('a', panel).forEach((a) => a.addEventListener('click', () => closeIndex(false)));

/* ───────── Live scene: the official Spine idle, loaded after first paint ───────── */

if (!reduce && !navigator.connection?.saveData) {
  const canvas = $('.scene__live');
  const plate = canvas.parentElement;
  // the layer hint stays until the blur has fully lifted, then goes so the hero is a plain layer again
  const focus = () => {
    if (!plate.classList.contains('is-loading')) return;
    plate.classList.add('is-focusing');
    plate.classList.remove('is-loading');
    plate.addEventListener('transitionend', (e) => e.propertyName === 'filter' && plate.classList.remove('is-focusing'));
  };
  plate.classList.add('is-loading'); // out of focus until the animation is in at full sharpness
  // right after first paint rather than on 'load', so the Spine files download alongside the other plates, not after them
  requestAnimationFrame(() => setTimeout(() => {
    import('./live.js').then(({ startLive }) => {
      live = startLive(canvas, $('.scene'), { coarse, onReady: () => canvas.classList.add('is-live'), onSharp: focus });
      if (!live) focus(); // no WebGL: the still splash stays, in focus
      else if (current !== 1) live.pause();
    }, focus);
  }));
}

/* ───────── Smooth scroll: desktop pointers only; touch keeps native scrolling ───────── */

if (!coarse && !reduce) {
  const lenis = new Lenis({ lerp: 0.11, anchors: true });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
