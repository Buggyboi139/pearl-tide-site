// Pearl Tide's site: loops that play like GIFs while they're on screen
// (silent, round and round, no buttons; the opening's iPhone is one), one
// video with sound at a time (none once the page is left), the viewer for
// pictures and clips, the phone's dock, the tour's iPhone, playing each
// step's clip, a page's switch between sets (What's new: iPhone or iPad;
// the gallery: iPhone, iPad or Android), and Pause motion.
// Everything is served from this site; nothing loads from anywhere else.
(() => {
  // Where motion is unwelcome or data is being saved, loops hold on their
  // posters (a clip opened in the viewer still plays). Pause motion, in the
  // bar and the footer, holds them too, or lets them play; the choice is
  // kept on this device (pt-motion: paused or playing).
  const KEY = 'pt-motion';
  let pref = null;
  try { pref = localStorage.getItem(KEY); } catch {}
  let calm = pref === 'paused' ? true : pref === 'playing' ? false
    : matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData;

  // Loops: <video class="loop" data-src poster>. The file loads once it's
  // near; it plays while on screen.
  const seen = new IntersectionObserver((es) => {
    for (const e of es) {
      const v = e.target;
      if (e.isIntersecting && !calm) {
        if (!v.getAttribute('src')) { v.src = srcOf(v); v.preload = 'auto'; }
        v.play().catch(() => {});
      } else v.pause();
    }
  }, { rootMargin: '120px 0px', threshold: 0.2 });
  // (data-src-small instead where the screen is under 1600 pixels across.)
  const srcOf = (v) => (v.dataset.srcSmall && innerWidth * (devicePixelRatio || 1) < 1600 ? v.dataset.srcSmall : v.dataset.src);
  const loop = (v) => {
    v.muted = true; v.loop = true; v.playsInline = true; v.disablePictureInPicture = true; v.setAttribute('aria-hidden', 'true');
    seen.observe(v);
  };
  // Posters given as data-poster (the tour's small phones) load only once
  // they're near; one that isn't shown (display: none) never loads.
  const near = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { const v = e.target; v.poster = v.dataset.poster; near.unobserve(v); }
  }, { rootMargin: '600px 0px' });
  const posterLater = (v) => { if (v.dataset.poster && !v.getAttribute('poster')) near.observe(v); };
  const loops = () => document.querySelectorAll('video.loop');
  loops().forEach(loop);
  document.querySelectorAll('video[data-poster]').forEach(posterLater);
  let tour = () => {};
  const motion = [...document.querySelectorAll('.motion')];
  const setCalm = (c, keep) => {
    calm = c;
    if (keep) try { localStorage.setItem(KEY, c ? 'paused' : 'playing'); } catch {}
    for (const b of motion) b.setAttribute('aria-pressed', String(c));
    if (c) for (const v of loops()) v.pause();
    else for (const v of loops()) { seen.unobserve(v); seen.observe(v); }
    tour();
  };
  if (document.querySelector('video.loop, [data-screens]')) {
    for (const b of motion) { b.hidden = false; b.addEventListener('click', () => setCalm(!calm, true)); }
  }
  setCalm(calm, false);

  // One video with sound at a time: starting one (the trailer, a highlight)
  // pauses the others; and leaving the page (another tab or app, the home
  // screen, closing it) stops it.
  document.addEventListener('play', (e) => {
    const a = e.target;
    if (!(a instanceof HTMLVideoElement) || a.muted) return;
    for (const b of document.querySelectorAll('video')) if (b !== a && !b.muted) b.pause();
  }, true);
  const hush = () => { for (const v of document.querySelectorAll('video')) if (!v.muted) v.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
  addEventListener('pagehide', hush);

  // The viewer: anything with data-view opens over the page among the
  // page's other such things (one stop per file; arrows, swipes and the
  // arrow keys go through them, Escape or the background closes it):
  // data-full or a link's href a picture, data-loop a clip, data-video a
  // video with sound. A .watch button opens its video alone.
  const box = document.createElement('div');
  box.className = 'viewer'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Viewer');
  box.innerHTML = '<figure><div class="v-media"></div><figcaption></figcaption></figure>'
    + '<button class="v-close" type="button" aria-label="Close">×</button>'
    + '<button class="v-prev" type="button" aria-label="Previous">‹</button>'
    + '<button class="v-next" type="button" aria-label="Next">›</button>'
    + '<span class="v-count" aria-live="polite"></span>';
  document.body.append(box);
  const media = box.querySelector('.v-media'), cap = box.querySelector('figcaption'), count = box.querySelector('.v-count');
  let list = [], at = 0, back = null;
  const show = (k) => {
    at = (k + list.length) % list.length;
    const it = list[at];
    media.textContent = '';
    let el;
    if (it.kind === 'img') { el = new Image(); el.src = it.src; el.alt = it.cap || ''; }
    else {
      el = document.createElement('video'); el.playsInline = true; el.src = it.src;
      if (it.kind === 'loop') { el.muted = true; el.loop = true; } else el.controls = true;
      if (it.poster) el.poster = it.poster;
      el.play().catch(() => {});
    }
    media.append(el);
    cap.textContent = it.cap || '';
    box.setAttribute('aria-label', it.cap || 'Viewer');
    const many = list.length > 1;
    for (const b of box.querySelectorAll('.v-prev, .v-next')) b.hidden = !many;
    count.textContent = many ? `${at + 1} of ${list.length}` : '';
    // (The next picture ready before it's asked for.)
    const nx = list[(at + 1) % list.length];
    if (many && nx.kind === 'img') new Image().src = nx.src;
  };
  const view = (items, k = 0) => {
    list = items; back = document.activeElement;
    show(k); box.hidden = false; document.documentElement.classList.add('viewing');
    box.querySelector('.v-close').focus();
  };
  const close = () => { box.hidden = true; document.documentElement.classList.remove('viewing'); media.textContent = ''; back?.focus(); };
  box.querySelector('.v-close').addEventListener('click', close);
  box.querySelector('.v-prev').addEventListener('click', () => show(at - 1));
  box.querySelector('.v-next').addEventListener('click', () => show(at + 1));
  box.addEventListener('click', (e) => { if (e.target === box || e.target.tagName === 'FIGURE' || e.target.classList.contains('v-media')) close(); });
  addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft' && list.length > 1) show(at - 1);
    else if (e.key === 'ArrowRight' && list.length > 1) show(at + 1);
    else if (e.key === 'Tab') { // (Focus stays in the viewer.)
      const f = [...box.querySelectorAll('button:not([hidden]), video[controls]')], i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (x0 == null || list.length < 2) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
  });
  const itemOf = (el) => ({
    kind: el.dataset.video ? 'video' : el.dataset.loop ? 'loop' : 'img',
    src: el.dataset.video || el.dataset.loop || el.dataset.full || el.getAttribute('href'), cap: el.dataset.cap, poster: el.dataset.poster,
  });
  const open = (el) => {
    // (Not what a switch has hidden.)
    const all = [...new Map([...document.querySelectorAll('[data-view]')].filter((x) => !x.closest('[hidden]')).map((x) => [itemOf(x).src, itemOf(x)])).values()];
    view(all, all.findIndex((x) => x.src === itemOf(el).src));
  };
  document.addEventListener('click', (e) => {
    const w = e.target.closest('.watch[data-video]');
    if (w) { e.preventDefault(); view([itemOf(w)]); return; }
    const el = e.target.closest('[data-view]');
    if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); open(el);
  });
  // (A picture or clip that isn't a link opens from the keyboard too.)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest?.('[data-view][role="button"]');
    if (!el || !box.hidden) return;
    e.preventDefault(); open(el);
  });

  // A switch: a [data-show] button shows its section's [data-set] of that
  // name and hides the others (their loops start once they're on screen).
  for (const b of document.querySelectorAll('[data-show]')) {
    b.addEventListener('click', () => {
      const sec = b.closest('section');
      for (const x of sec.querySelectorAll('[data-show]')) x.setAttribute('aria-pressed', String(x === b));
      for (const p of sec.querySelectorAll('[data-set]')) p.hidden = p.dataset.set !== b.dataset.show;
    });
  }
  // (A link to #android, say, opens that set, and goes to its switch when
  // nothing on the page has that id. A fragment that isn't valid
  // percent-encoding, #50% say, is left alone.)
  const toSet = () => {
    let h = '';
    try { h = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const b = h && document.querySelector(`[data-show="${CSS.escape(h)}"]`);
    if (!b) return;
    b.click();
    if (!document.getElementById(h)) b.closest('section')?.scrollIntoView();
  };
  toSet(); addEventListener('hashchange', toSet);

  // The phone's dock: on once the opening's badge has gone by, off at the close.
  const dock = document.querySelector('.dock'), from = document.querySelector('[data-dock-from]'), to = document.querySelector('.closing');
  if (dock && from) {
    let past = false, near = false;
    const set = () => dock.classList.toggle('on', past && !near);
    new IntersectionObserver(([e]) => { past = !e.isIntersecting && e.boundingClientRect.top < 0; set(); }).observe(from);
    if (to) new IntersectionObserver(([e]) => { near = e.isIntersecting; set(); }).observe(to);
  }

  // The tour: the held phone plays the clip of the step crossing the middle
  // of the window; on narrower screens each step carries its own phone (in
  // the page; made here for a step without one).
  const steps = [...document.querySelectorAll('.step')];
  const screens = document.querySelector('[data-screens]'), heldCap = document.querySelector('[data-hold-cap]');
  if (steps.length && screens) {
    const clips = new Map();
    for (const s of steps) {
      const n = s.dataset.screen;
      if (!clips.has(n)) {
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.disablePictureInPicture = true; v.preload = 'none';
        v.dataset.poster = `/media/phone/${n}.jpg`; v.dataset.src = `/media/phone/${n}.mp4`; v.setAttribute('aria-hidden', 'true');
        screens.append(v); clips.set(n, v);
      }
      if (s.querySelector('.mini')) continue;
      const mini = document.createElement('div'); mini.className = 'mini'; mini.setAttribute('aria-hidden', 'true');
      mini.innerHTML = `<div class="phone"><div class="screen"><video class="loop" data-src="/media/phone/${n}.mp4" data-poster="/media/phone/${n}.jpg" preload="none"></video></div></div>`;
      s.prepend(mini);
      loop(mini.querySelector('video')); posterLater(mini.querySelector('video'));
    }
    let cur = null, shown = false, warm = false, at0 = 0;
    // (The held phone's posters: the step's and its neighbors', once the
    // phone is near.)
    const ready = (i) => { const v = steps[i] && clips.get(steps[i].dataset.screen); if (v && !v.getAttribute('poster')) v.poster = v.dataset.poster; };
    const readyAround = () => { if (warm) { ready(at0); ready(at0 - 1); ready(at0 + 1); } };
    const play = () => {
      for (const v of clips.values()) {
        if (v === cur && shown && !calm) { if (!v.getAttribute('src')) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
      }
    };
    const pick = (s) => {
      at0 = steps.indexOf(s); readyAround();
      for (const x of steps) x.classList.toggle('on', x === s);
      cur = clips.get(s.dataset.screen);
      for (const v of clips.values()) v.classList.toggle('on', v === cur);
      heldCap.textContent = s.dataset.cap;
      play();
    };
    tour = play;
    pick(steps[0]);
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) pick(e.target); }, { rootMargin: '-48% 0px -48% 0px' });
    steps.forEach((s) => io.observe(s));
    const phone = screens.parentElement;
    new IntersectionObserver(([e]) => { shown = e.isIntersecting; play(); }).observe(phone);
    new IntersectionObserver(([e]) => { if (e.isIntersecting) { warm = true; readyAround(); } }, { rootMargin: '600px 0px' }).observe(phone);
  }

  // The postcards' arrows.
  const strip = document.querySelector('[data-strip]');
  for (const b of document.querySelectorAll('.arrows button')) {
    b.addEventListener('click', () => strip.scrollBy({ left: +b.dataset.dir * strip.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' }));
  }
})();
