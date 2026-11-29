/**
 * The notebook's behaviour. Nothing here runs per frame or on scroll events:
 * timing is worked out once per scene, and the browser runs the CSS.
 *
 *  - The pen: one pen on the page. Scenes queue as they arrive; inside a scene,
 *    beats run in order and only one thing is written at a time. Reading text
 *    never waits long, and when the reader moves ahead of the pen it writes faster.
 *  - Contents highlight and the phone menu.
 *  - The experiment (pick a sound, the model answers or holds back).
 *  - "Read more" sheets (native <dialog>).
 */
const root = document.documentElement;
const motion = root.classList.contains('motion');
const pinned = root.classList.contains('pin-on');
const now = () => performance.now();

/* ---------------- The pen ---------------- */
const GAP = 90;
const NON_INK = { rise: [550, 140], settle: [760, 420], drop: [950, 640], thump: [380, 260], pop: [420, 170] };
let penFree = 0;

function time(ink, base = 0, k = 1) {
  let t = base;
  const speed = Number(ink.dataset.speed || 36);
  ink.querySelectorAll('.ln, .wipe').forEach((el) => {
    if (el.offsetParent === null && !el.closest('.abstain')) return;
    const n = el.textContent.trim().length;
    if (!n && el.classList.contains('ln')) return;
    const d = Math.max(16, (Number(el.dataset.d) || Math.max(260, Math.min(1000, n * speed))) * k);
    el.style.setProperty('--d', d + 'ms');
    el.style.setProperty('--dl', t + 'ms');
    t += d + GAP * k;
  });
  return t;
}
function go(el) {
  el.classList.remove('go');
  void el.offsetWidth;
  el.classList.add('go');
}

function beatsOf(scene) {
  const targets = scene.dataset.plays
    ? scene.dataset.plays.split(',').map((s) => document.querySelector(s)).filter(Boolean)
    : [scene];
  const list = [];
  targets.forEach((t) => {
    if (t.dataset.beat) list.push(t);
    // A [data-own] block (a head note that belongs to a later page) only plays when it is the target.
    const own = t.closest('[data-own]');
    list.push(...[...t.querySelectorAll('[data-beat]')].filter((b) => (b.closest('[data-own]') ?? own) === own));
  });
  return list.sort((a, b) => (Number(a.dataset.order) || 0) - (Number(b.dataset.order) || 0));
}

function runScene(scene, instant = false) {
  // A new scene waits a moment for the pen, never longer: whatever was still being
  // written has usually scrolled away, and the reader is looking here now.
  let t = instant ? 0 : Math.min(Math.max(0, penFree - now()), 450);
  const k = instant ? 0.01 : 1;
  for (const b of beatsOf(scene)) {
    if (b.classList.contains('go') && !b.closest('.lab')) continue; // written once, stays written
    if (b.offsetParent === null && getComputedStyle(b).position !== 'fixed') continue; // hidden on this screen
    const type = b.dataset.beat;
    if (type === 'ink') {
      t = time(b, t, k);
      go(b);
      continue;
    }
    const spec = NON_INK[type];
    if (!spec) continue;
    const [d, hold] = spec;
    const start = type === 'rise' ? Math.min(t, 350) : t; // content never waits on the pen
    b.style.setProperty('--d', d * Math.max(k, 0.5) + 'ms');
    b.style.setProperty('--dl', start + 'ms');
    go(b);
    t = Math.max(t, start + hold * k);
  }
  if (!instant) penFree = now() + t;
}

// Pinned chapters bring pages in with the scroll itself, so those pages carry no entry beat.
if (pinned) document.querySelectorAll('.chapter [data-beat="settle"]').forEach((s) => s.removeAttribute('data-beat'));

const mode = pinned ? 'pinned' : 'flow';
const scenes = [...document.querySelectorAll('[data-scene]')].filter((s) => !s.dataset.mode || s.dataset.mode === mode);
const order = (a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

if (!motion) {
  scenes.forEach((s) => runScene(s, true));
} else {
  document.querySelectorAll('[data-scene="load"]').forEach((s) => runScene(s));

  // Jumping through the contents: hold scenes until the page lands, then fill in what was skipped.
  let jumping = false;
  let jumpTimer = 0;
  const pending = new Set();
  const io = new IntersectionObserver(
    (es) => {
      es.filter((e) => e.isIntersecting)
        .map((e) => e.target)
        .sort(order)
        .forEach((s) => {
          if (jumping) {
            pending.add(s);
            return;
          }
          io.unobserve(s);
          runScene(s, s.getBoundingClientRect().bottom < 0);
        });
    },
    { rootMargin: '0px 0px -18% 0px' },
  );
  const land = () => {
    if (!jumping) return;
    jumping = false;
    clearTimeout(jumpTimer);
    [...pending].sort(order).forEach((s) => {
      const r = s.getBoundingClientRect();
      if (r.bottom < 0) {
        io.unobserve(s);
        runScene(s, true);
      } else if (r.top < innerHeight * 0.82) {
        io.unobserve(s);
        runScene(s);
      }
    });
    pending.clear();
  };
  document.querySelectorAll('a[href^="#"]').forEach((a) =>
    a.addEventListener('click', () => {
      jumping = true;
      clearTimeout(jumpTimer);
      if ('onscrollend' in window) addEventListener('scrollend', land, { once: true });
      jumpTimer = setTimeout(land, 1500);
    }),
  );
  scenes.filter((s) => s.dataset.scene !== 'load').forEach((s) => io.observe(s));

  // Crossing the size where chapters pin (a tablet turning, a window resizing) needs a fresh layout.
  const roomy = matchMedia('(min-width: 901px) and (min-height: 700px)');
  roomy.addEventListener?.('change', () => {
    if (CSS.supports('animation-timeline: view()') && roomy.matches !== pinned) location.reload();
  });
}

/* ---------------- Contents ---------------- */
const links = [...document.querySelectorAll('.toc a, .mnav a')];
if (links.length) {
  const navIo = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id ? 'true' : 'false'));
      }),
    { rootMargin: '-45% 0px -50% 0px' },
  );
  document.querySelectorAll('main section[id]').forEach((s) => navIo.observe(s));
}

const bar = document.querySelector('.topbar');
if (bar) {
  const menu = bar.querySelector('.menu');
  const mnav = bar.querySelector('.mnav');
  const setMenu = (open) => {
    bar.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
    mnav.inert = !open;
  };
  menu.addEventListener('click', () => setMenu(!bar.classList.contains('menu-open')));
  mnav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setMenu(false);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenu(false);
  });
}

/* ---------------- "Read more" sheets ---------------- */
document.querySelectorAll('[data-open]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const dlg = document.getElementById(btn.dataset.open);
    if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
  }),
);
document.querySelectorAll('dialog.dlg').forEach((dlg) =>
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close(); // a click on the backdrop closes it
  }),
);

/* ---------------- Experiment ---------------- */
const lab = document.querySelector('.lab');
if (lab) {
  const wave = lab.querySelector('.wave');
  const R = JSON.parse(lab.dataset.results || '{}');
  const N = 34;
  const bars = [];
  const rnd = (s) => {
    const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < N; i++) {
    const b = document.createElement('span');
    b.className = 'bar';
    b.style.cssText = `--i:${i};--w:${5 + Math.round(rnd(i) * 3)}px;--r:${(rnd(i + 40) * 3 - 1.5).toFixed(1)}deg;--o:${(0.7 + rnd(i + 80) * 0.3).toFixed(2)}`;
    wave.appendChild(b);
    bars.push(b);
  }
  // Waveform shapes: quiet, a steady voice, a spiking voice, a wall of noise.
  const shape = {
    idle: (i) => 0.05 + 0.05 * Math.abs(Math.sin(i * 1.7)),
    relaxed: (i) => 0.16 + 0.26 * (0.5 + 0.5 * Math.sin(i / 3.1)) * (1 - Math.abs(i - N / 2) / N),
    raised: (i) => 0.3 + 0.7 * Math.pow(rnd(i * 3 + 1), 0.6) * (1 - (0.5 * Math.abs(i - N / 2)) / N),
    noisy: (i) => 0.28 + 0.5 * rnd(i * 7 + 2),
  };
  const setWave = (s) => bars.forEach((b, i) => b.style.setProperty('--h', (shape[s] || shape.raised)(i).toFixed(3)));
  setWave('idle');

  const labelInk = lab.querySelector('.res-label');
  const noteInk = lab.querySelector('.res-note');
  const abstain = lab.querySelector('.abstain');
  const conf = lab.querySelector('.conf');
  const num = lab.querySelector('.conf-num');
  const qMark = document.querySelector('.q-mark');

  lab.querySelectorAll('.choice').forEach((btn) =>
    btn.addEventListener('click', () => {
      const s = btn.dataset.c;
      const r = R[s];
      if (!r) return;
      lab.querySelectorAll('.choice').forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
      lab.dataset.state = r.abstain ? 'noisy' : s;
      setWave(s);
      labelInk.querySelector('.ln > span').textContent = r.label;
      noteInk.querySelectorAll('.ln > span').forEach((el, i) => {
        el.textContent = r.notes[i] || '';
      });
      noteInk.dataset.speed = '20';
      num.textContent = Number(r.v).toFixed(2);
      [abstain, qMark].forEach((el) => el && el.classList.remove('go'));

      const k = motion ? 1 : 0.01;
      let t = time(labelInk, 260 * k, k); // the waveform settles, then the label (and its strike)
      conf.style.setProperty('--cd', t + 'ms'); // the pencil fills the confidence bar
      conf.style.setProperty('--v', r.v);
      t += 800 * k;
      t = time(noteInk, t, k); // the reasoning, line by line
      go(labelInk);
      go(noteInk);
      if (r.abstain) {
        t = time(abstain, t + 120 * k, k); // not sure, circled, arrow to the quote
        if (qMark) {
          time(qMark, t, k); // and the quote's key phrase gets underlined
          go(qMark);
        }
        go(abstain);
      }
    }),
  );

  new IntersectionObserver(([e]) => wave.classList.toggle('off', !e.isIntersecting)).observe(wave);
  document.addEventListener('visibilitychange', () => wave.classList.toggle('hidden', document.hidden));
}
