/* Nestor.dev — v3 (dic 2026) */
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);

/* ---- Menú móvil ---- */
const burger = document.querySelector('.burger');
const menu = document.getElementById('menu');
burger.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  burger.setAttribute('aria-expanded', open);
});
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  menu.classList.remove('open'); burger.setAttribute('aria-expanded', 'false');
}));

/* ---- Scroll: velocidad para que el fondo acelere al bajar ---- */
let boost = 0, lastY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  boost = Math.min(3, boost + Math.abs(y - lastY) / 60);
  lastY = y;
}, { passive: true });

function sizeCanvas(cv) {
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const cx = cv.getContext('2d'); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { cx, W, H };
}

/* ---- Fondo 1: malla de nodos ---- */
(function () {
  const cv = document.getElementById('canvas-net');
  let cx, W, H, pts, N; const D = 140; const mouse = { x: -9999, y: -9999 };
  function init() {
    ({ cx, W, H } = sizeCanvas(cv));
    N = W < 700 ? 40 : 80;
    pts = Array.from({ length: N }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .45, vy: (Math.random() - .5) * .45, r: Math.random() * 1.6 + .8, warm: Math.random() < .25 }));
  }
  function draw() {
    cx.clearRect(0, 0, W, H);
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = pts[i], b = pts[j], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
      if (d < D) {
        const al = ((1 - d / D) * .15).toFixed(2);
        cx.strokeStyle = (a.warm || b.warm) ? `rgba(255,140,58,${al})` : `rgba(0,212,255,${al})`;
        cx.lineWidth = .6; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke();
      }
    }
    for (const p of pts) { cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.283); cx.fillStyle = p.warm ? 'rgba(255,140,58,.55)' : 'rgba(0,212,255,.5)'; cx.fill(); }
  }
  function step() {
    for (const p of pts) {
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 110 && d > 0) { p.vx += dx / d * .07; p.vy += dy / d * .07; }
      const s = Math.hypot(p.vx, p.vy); if (s > 1.1) { p.vx = p.vx / s * 1.1; p.vy = p.vy / s * 1.1; }
      p.x += p.vx; p.y += p.vy - boost * .6;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10;
    }
    draw(); requestAnimationFrame(step);
  }
  init();
  window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - W) > 2) { init(); if (reduced) draw(); } }, { passive: true });
  window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  if (reduced) draw(); else step();
})();

/* ---- Fondo 2: las letras que caen ---- */
(function () {
  const cv = document.getElementById('canvas-rain');
  const chars = 'ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789<>{}[]=/\\'.split('');
  const FS = 14; let cx, W, H, streams;
  const rnd = () => chars[(Math.random() * chars.length) | 0];
  function mk(col) { const len = 5 + ((Math.random() * 16) | 0); return { col, y: -Math.random() * H * 1.2, len, ch: Array.from({ length: len }, rnd), spd: .9 + Math.random() * .9, warm: Math.random() < .2 }; }
  const GAP = FS * 2; // una línea de letras por cada dos de antes
  function init() { ({ cx, W, H } = sizeCanvas(cv)); streams = Array.from({ length: Math.floor(W / GAP) }, (_, i) => mk(i)); }
  function paint(s) {
    const x = s.col * GAP;
    for (let i = 0; i < s.len; i++) {
      const y = s.y - i * FS; if (y < -FS || y > H) continue;
      if (i === 0) cx.fillStyle = 'rgba(255,255,255,.82)';
      else if (i === 1) cx.fillStyle = s.warm ? 'rgba(255,140,58,.72)' : 'rgba(0,212,255,.72)';
      else { const f = ((1 - i / s.len) * .38).toFixed(2); cx.fillStyle = s.warm ? `rgba(255,140,58,${f})` : `rgba(0,212,255,${f})`; }
      if (!reduced && Math.random() < .03) s.ch[i] = rnd();
      cx.fillText(s.ch[i], x, y);
    }
  }
  function frame() {
    cx.fillStyle = 'rgba(7,8,15,.12)'; cx.fillRect(0, 0, W, H);
    cx.font = FS + 'px "IBM Plex Mono", "Courier New", monospace';
    const k = 1 + boost; boost *= .93;
    for (const s of streams) {
      paint(s); s.y += s.spd * k;
      if (s.y - s.len * FS > H) { const n = mk(s.col); n.y = -n.len * FS; Object.assign(s, n); }
    }
    requestAnimationFrame(frame);
  }
  function still() { // con "Reducir movimiento": la lluvia se ve, pero quieta
    cx.clearRect(0, 0, W, H); cx.font = FS + 'px "Courier New", monospace';
    for (const s of streams) { s.y = Math.random() * (H + s.len * FS); paint(s); }
  }
  init();
  window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - W) > 2) { init(); if (reduced) still(); } }, { passive: true });
  if (reduced) still(); else frame();
})();

/* ---- Barra de progreso ---- */
const bar = document.getElementById('scroll-progress');
function progress() { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; }
window.addEventListener('scroll', progress, { passive: true }); progress();

/* ---- Apariciones y líneas que llegan con la información ---- */
document.querySelectorAll('.section-head, .filters, .p, .hito, .svc-row, .pasos-head, .pasos li, .about-grid > *, .contact > *').forEach((el, i) => el.classList.add('rv'));
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.rv, .draw').forEach(el => io.observe(el));

/* ---- Trayectoria: la línea se dibuja y los números cuentan ---- */
(function () {
  const ruta = document.querySelector('.ruta'); if (!ruta) return;
  const cuenta = (b) => { const fin = +b.dataset.cuenta; if (reduced) { b.textContent = fin; return; } const t0 = performance.now(); b.textContent = '0';
    (function tick(now) { const p = Math.min((now - t0) / 1300, 1); b.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); })(t0); };
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { ruta.classList.add('in'); ruta.querySelectorAll('[data-cuenta]').forEach((b, i) => setTimeout(() => cuenta(b), 250 + i * 220)); o.disconnect(); } }), { threshold: .3 }).observe(ruta);
})();

/* ---- Lo que construyo: cada renglón filtra sus proyectos ---- */
document.querySelectorAll('.svc-row[data-f]').forEach(a => a.addEventListener('click', () => {
  const b = document.querySelector(`.filter[data-f="${a.dataset.f}"]`); if (b) b.click();
}));

/* ---- Filtros del trabajo ---- */
const cards = [...document.querySelectorAll('.p')];
document.querySelectorAll('.filter').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.filter').forEach(b => { b.classList.toggle('is-on', b === btn); b.setAttribute('aria-selected', b === btn); });
  const f = btn.dataset.f;
  cards.forEach(c => c.classList.toggle('hide', !c.classList.contains('p-next') && f !== 'todo' && !c.dataset.cat.split(' ').includes(f)));
}));

/* ---- Scroll suave ---- */
window.addEventListener('load', () => {
  if (reduced || typeof Lenis === 'undefined') return;
  const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
  function raf(t) { lenis.raf(t); requestAnimationFrame(raf); }
  requestAnimationFrame(raf);
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const t = document.querySelector(id); if (!t) return;
    e.preventDefault(); lenis.scrollTo(t, { offset: -70 });
  }));
});

/* ---- Escritura del inicio: funcionan → escalan → venden ---- */
(function () {
  const el = document.getElementById('typed');
  if (!el || reduced) return;
  const words = ['funcionan.', 'escalan.', 'venden.'];
  let wi = 0, ci = words[0].length, del = true;
  function type() {
    const w = words[wi];
    if (!del) { el.textContent = w.slice(0, ++ci); if (ci === w.length) { del = true; return setTimeout(type, 1800); } }
    else { el.textContent = w.slice(0, --ci); if (ci === 0) { del = false; wi = (wi + 1) % words.length; } }
    setTimeout(type, del ? 55 : 90);
  }
  setTimeout(type, 2600);
})();
