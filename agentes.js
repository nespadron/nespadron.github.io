/* Nestor.dev — arranque con láseres y agentes que arman la página (dic 2026)
   Se monta encima del diseño de siempre: si este archivo falla o el teléfono pide
   "reducir movimiento", la página se ve igual que antes, solo que sin la obra. */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof io === 'undefined') return; // las apariciones de script.js
  const raiz = document.documentElement;
  const cel = window.matchMedia('(max-width: 760px)').matches;
  let W = innerWidth, H = innerHeight;
  addEventListener('resize', () => { W = innerWidth; H = innerHeight; });
  raiz.classList.add('agentes');

  /* ---------- lo que se va a construir ---------- */
  const nombreDe = (el) => {
    if (el.dataset.obra) return el.dataset.obra;
    const h = el.querySelector('h3, h2');
    let t = (h ? h.textContent : el.textContent).trim().replace(/\s+/g, ' ');
    if (t.length > 22) t = t.slice(0, 21) + '…';
    return t.toLowerCase();
  };
  const hero = [['.hero h1', 'título'], ['.hero-photo', 'foto'], ['.hero-sub', 'texto'], ['.hero .cta-group', 'botones']]
    .map(([s, n]) => { const el = document.querySelector(s); if (el) el.dataset.obra = n; return el; }).filter(Boolean);
  const resto = [...document.querySelectorAll('.section-head, .hito, .p, .svc-row, .pasos-head, .pasos li, .about-grid > *, .contact > *')];
  const obras = [...hero, ...resto];
  obras.forEach((el) => { io.unobserve(el); el.classList.add('pend'); el.dataset.obraHero = hero.includes(el) ? '1' : ''; });
  const total = obras.length; let hechas = 0;

  const log = () => {};

  function termina(el, quien) {
    if (!el.classList.contains('pend')) return;
    el.classList.remove('pend'); el.classList.add('in');
    const d = el.querySelector('.draw'); if (d) d.classList.add('in');
    hechas++;
    if (!quien) return;
  }

  /* ---------- agentes ---------- */
  const capa = document.createElement('div'); capa.className = 'capa-agentes'; capa.setAttribute('aria-hidden', 'true');
  document.body.appendChild(capa);
  const NOMBRES = cel ? ['front', 'ux', 'seo', 'qa'] : ['front', 'odoo', 'seo', 'qa', 'deploy', 'ux', 'datos'];
  const COLORES = ['#00d4ff', '#ff8c3a', '#7cf3d0', '#ff8fd8', '#ffd45c', '#b9a6ff', '#7fc4ff'];
  const flecha = (c) => `<svg width="17" height="19" viewBox="0 0 18 20"><path d="M1 1 L16 9 L9 11 L6 18 Z" fill="${c}" stroke="#07080f" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
  const agentes = NOMBRES.map((nombre, i) => {
    const el = document.createElement('div'); el.className = 'agente';
    el.innerHTML = flecha(COLORES[i]) + `<span style="background:${COLORES[i]}">${nombre}</span>`;
    const sel = document.createElement('div'); sel.className = 'sel';
    sel.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
    capa.append(sel, el);
    const f = i / NOMBRES.length * 6.283;
    return { nombre, color: COLORES[i], el, sel, x: W / 2, y: H / 2, vx: 0, vy: 0, obj: null, hasta: 0, pausa: 0, fase: f, quieto: 0 };
  });
  let estado = 'orbita';

  const enVista = (r) => r.width > 0 && r.bottom > 40 && r.top < H - 30;
  const cerca = (r) => r.width > 0 && r.bottom > 0 && r.top < H * 1.9; // lo que está en pantalla y la siguiente pantalla
  function libre(a) {
    const tomadas = new Set(agentes.filter((b) => b !== a && b.obj).map((b) => b.obj));
    let mejor = null, dm = 1e9;
    for (const el of obras) {
      if (!el.classList.contains('pend') || tomadas.has(el)) continue;
      const r = el.getBoundingClientRect(); if (!cerca(r)) continue;
      // primero el inicio, luego de arriba hacia abajo, y el más cercano al agente
      const d = (el.dataset.obraHero ? 0 : 5000) + r.top * 2 + Math.hypot(r.left - a.x, r.top - a.y) * 0.5;
      if (d < dm) { dm = d; mejor = el; }
    }
    return mejor;
  }

  // si nadie llega a tiempo, la pieza se pone sola: la obra nunca detiene la lectura
  const visto = new Map();
  function respaldo(now) {
    for (const el of obras) {
      if (!el.classList.contains('pend')) continue;
      const r = el.getBoundingClientRect();
      if (!cerca(r)) { visto.delete(el); continue; }
      if (!visto.has(el)) visto.set(el, now);
      const espera = el.dataset.obraHero ? 2600 : (enVista(r) ? 700 : 900);
      if (now - visto.get(el) > espera && !agentes.some((a) => a.obj === el && a.hasta)) termina(el);
    }
  }

  function mueve(now) {
    const t = now / 1000;
    for (const a of agentes) {
      let tx, ty, op = 1;
      if (estado === 'orbita') {
        const ang = t * 2.4 + a.fase, rad = 42 + Math.sin(t * 3 + a.fase) * 7;
        tx = W / 2 + Math.cos(ang) * rad; ty = H / 2 + Math.sin(ang) * rad;
        a.x += (tx - a.x) * 0.22; a.y += (ty - a.y) * 0.22;
      } else if (estado === 'parvada') {
        const px = ((t * 0.16) % 1.4 - 0.2) * W, py = H * 0.5 + Math.sin(t * 1.2) * H * 0.16;
        let sx = 0, sy = 0;
        for (const b of agentes) if (b !== a) { const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 38) { sx += dx / d; sy += dy / d; } }
        a.vx += (px - a.x) * 0.0018 + sx * 0.35; a.vy += (py - a.y) * 0.0018 + sy * 0.35;
        const v = Math.hypot(a.vx, a.vy); if (v > 7) { a.vx *= 7 / v; a.vy *= 7 / v; }
        a.x += a.vx; a.y += a.vy; a.sel.classList.remove('on');
      } else {
        if (!a.obj && now > a.pausa) { a.obj = libre(a); a.hasta = 0; }
        if (a.obj) {
          a.quieto = 0;
          const r = a.obj.getBoundingClientRect();
          if (!cerca(r) || !a.obj.classList.contains('pend')) { a.obj = null; a.sel.classList.remove('on'); }
          else {
            tx = r.left + Math.min(r.width * 0.72, 170) + Math.sin(t * 1.7 + a.fase) * 5;
            ty = r.top + Math.min(r.height * 0.45, 36) + Math.cos(t * 1.3 + a.fase) * 4;
            a.x += (tx - a.x) * 0.11; a.y += (ty - a.y) * 0.11;
            const fuera = r.top > H - 20;
            if (fuera) { tx = Math.min(Math.max(tx, 20), W - 60); ty = H - 26; }
            if (!a.hasta && (Math.hypot(tx - a.x, ty - a.y) < 20)) {
              a.hasta = now + (fuera ? 260 : 650 + Math.random() * 350);
              const m = `${Math.round(r.width)}×${Math.round(r.height)}`;
              a.sel.querySelector('b').textContent = `${nombreDe(a.obj)} · ${m}`;
              if (!fuera) a.sel.classList.add('on');
              log(`› <b style="color:${a.color}">${a.nombre}</b> armó ${nombreDe(a.obj)} <span>${m}</span>`);
            }
            if (a.hasta) {
              a.sel.style.transform = `translate(${r.left - 5}px, ${r.top - 5}px)`;
              a.sel.style.width = (r.width + 10) + 'px'; a.sel.style.height = (r.height + 10) + 'px';
              if (now > a.hasta) { termina(a.obj, a); a.sel.classList.remove('on'); a.obj = null; a.pausa = now + 120 + Math.random() * 260; }
            }
          }
        } else {
          // sin nada que armar a la vista: se hacen a un lado y se apagan
          a.quieto = a.quieto || now;
          a.x += Math.sin(t * 0.9 + a.fase) * 0.5; a.y += Math.cos(t * 0.7 + a.fase) * 0.5;
          if (now - a.quieto > 900) op = 0;
        }
      }
      a.el.style.opacity = op;
      a.el.style.transform = `translate(${a.x}px, ${a.y}px)`;
    }
  }

  /* ---------- arranque: abanico de láseres ---------- */
  const primera = (() => { try { return !sessionStorage.getItem('nd-intro'); } catch (e) { return true; } })();
  try { sessionStorage.setItem('nd-intro', '1'); } catch (e) {}
  let intro = null, cx = null, cv = null, t0 = performance.now();
  if (primera) {
    intro = document.createElement('div'); intro.className = 'intro-laser'; intro.setAttribute('aria-hidden', 'true');
    intro.innerHTML = '<canvas></canvas><p class="mono">nestor<span>.dev</span></p>';
    document.body.appendChild(intro);
    cv = intro.querySelector('canvas'); cx = cv.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function rayo(x, y, ang, col, a) {
    const L = Math.hypot(W, H) * 1.2, x2 = x + Math.cos(ang) * L, y2 = y + Math.sin(ang) * L;
    const g = cx.createLinearGradient(x, y, x2, y2);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.55, `rgba(${col},${a * .22})`); g.addColorStop(1, `rgba(${col},0)`);
    cx.strokeStyle = g;
    cx.lineWidth = 9; cx.globalAlpha = .12; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x2, y2); cx.stroke();
    cx.lineWidth = 1.4; cx.globalAlpha = 1; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x2, y2); cx.stroke();
  }
  function laser(now) {
    if (!cx) return;
    const t = (now - t0) / 1000, k = Math.min(t / 1.3, 1), n = cel ? 9 : 15;
    cx.clearRect(0, 0, W, H); cx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (i / (n - 1) - .5) * 2.1 * k + Math.sin(t * 2 + i) * .04;
      rayo(W / 2, H + 4, ang, i % 3 === 0 ? '255,140,58' : '0,212,255', .9);
    }
    cx.globalCompositeOperation = 'source-over';
  }

  function arrancaObra() {
    if (intro) { intro.classList.add('fuera'); setTimeout(() => { intro.remove(); cx = null; }, 700); }
    agentes.forEach((a) => { a.x = W / 2 + Math.cos(a.fase) * 46; a.y = H / 2 + Math.sin(a.fase) * 46; });
    estado = 'dispersa';
    log('› esqueleto del inicio listo');
    setTimeout(() => { estado = 'trabajo'; }, 380);
  }
  if (primera) setTimeout(arrancaObra, 1700); else { estado = 'trabajo'; agentes.forEach((a) => { a.x = W * (.3 + Math.random() * .4); a.y = H * (.35 + Math.random() * .3); }); }

  // en contacto, ya con todo armado, los agentes se despiden en parvada
  const contacto = document.getElementById('contacto'); let despedida = false;
  if (contacto) new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting && hechas >= total - 2 && !despedida) { despedida = true; estado = 'parvada'; setTimeout(() => { if (estado === 'parvada') estado = 'trabajo'; }, 4200); }
    else if (!e.isIntersecting && estado === 'parvada') estado = 'trabajo';
  }), { threshold: .35 }).observe(contacto);

  (function cuadro(now) {
    laser(now);
    if (estado === 'dispersa') {
      for (const a of agentes) { a.x += (a.x - W / 2) * .09; a.y += (a.y - H / 2) * .09; a.el.style.transform = `translate(${a.x}px, ${a.y}px)`; }
    } else mueve(now);
    if (estado === 'trabajo') respaldo(now);
    requestAnimationFrame(cuadro);
  })(performance.now());
})();
