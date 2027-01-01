{
const $ = i => document.getElementById(i), el = (t, p = {}, ...h) => { const e = Object.assign(document.createElement(t), p); for (const [k, v] of Object.entries(p)) if (k.startsWith('aria')) e.setAttribute(k.replace('aria', 'aria-').toLowerCase(), v); e.append(...h.filter(x => x != null)); return e; };
const ESTILOS = [['cine', 'Plano y cine', 'Del plano azul al set real, y al final anochece', 40], ['pasos', 'Paso a paso', 'Va del 1 al 2 al 3, con el número en pantalla', 60], ['desarme', 'Se me desarmó', 'Se cae todo y se vuelve a armar', 30], ['vuelta', 'Vuelta completa', 'La cámara le da la vuelta mientras crece', 30], ['lluvia', 'Vuelan a su lugar', 'Las piezas llegan de todos lados', 15]];
const FONDOS = [['Crema', '#E9DFCF'], ['Salvia', '#A5A79B'], ['Vino', '#7A1A20'], ['Cobalto', '#1D57B8'], ['Hueso', '#F4F4F0'], ['Carbón', '#2A2D33']], PAPEL = [['Azul de plano', '#1B3F8F'], ['Vino', '#590907'], ['Negro', '#0B0D12'], ['Salvia', '#6E7364']];
const BASE = { estilo: 'cine', dur: 40, girar: 0, desde: 1, hasta: 1, remate: 0, az: 0, el: 0, zoom: 1, forma: '9:16', lado: 1080, fps: 24, stop: true, calidad: 12, fondo: '#E9DFCF', papel: '#1B3F8F', tinta: '#DCE8FF', noche: true, brilla: 0, brillo: '#FFB84D', luz: 1, lente: .4, titulo: '', sub: '', letrero: true, contador: true, ene: true, clics: 1, musica: .8 };
const SECC = { set: [], estilo: ['estilo', 'dur'], parte: ['desde', 'hasta'], camara: ['girar', 'az', 'el', 'zoom', 'remate', 'lente'], formato: ['forma', 'lado', 'fps', 'stop', 'calidad'], fondo: ['fondo', 'papel', 'noche', 'brilla', 'brillo', 'luz'], letrero: ['titulo', 'sub', 'letrero', 'contador', 'ene'], sonido: ['clics', 'musica'] };
let C = { ...BASE }, INI = { ...BASE }, meta = null, info = null, hist = [], t = 0, anda = false, grabando = false, corta = false, pas = 0, sucio = true, propios = [], actual = 'cafe', abierto = 'estilo', audio = null, pdf = null, pagina = 1, falta = new Map(), urls = [];
const g2 = $('tele').getContext('2d'), guarda = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }, lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const bd = f => new Promise(si => { try { const r = indexedDB.open('demo-taller', 1); r.onupgradeneeded = () => r.result.createObjectStore('sets', { keyPath: 'id' }); r.onerror = () => si(null); r.onsuccess = () => { try { const q = f(r.result.transaction('sets', 'readwrite').objectStore('sets')); q.onsuccess = () => si(q.result); q.onerror = () => si(null); } catch { si(null); } }; } catch { si(null); } });
const medida = (c, L) => { const [a, b] = c.forma.split(':').map(Number), e = L / Math.min(a, b); return [Math.round(a * e / 2) * 2, Math.round(b * e / 2) * 2]; }, mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const nomPaso = p => { const x = meta?.pasos[p - 1]; return x ? (typeof x.n === 'number' ? 'Paso ' + x.n : x.n) : ''; };
// --- cambios: todo se puede deshacer
let ult = 0; const cambia = (o, junto) => { const s = JSON.stringify(C); if (!junto || Date.now() - ult > 900) { hist.push(s); if (hist.length > 60) hist.shift(); } ult = Date.now(); Object.assign(C, o); aplica(); };
function aplica(pinta = true) { C.desde = Math.max(1, Math.min(C.desde, meta.pasos.length)); C.hasta = Math.max(C.desde, Math.min(C.hasta, meta.pasos.length)); Cine.guion({ ...C }); t = Math.min(t, C.dur); audio = null; sucio = true; pas = 0; $('deshacer').disabled = !hist.length; guarda('demo-taller-' + actual, C); if (pinta) dibuja(); resumen(); }
$('deshacer').onclick = () => { if (hist.length) { C = JSON.parse(hist.pop()); aplica(); } };
$('reinicio').onclick = () => cambia({ ...INI });
// --- el letrero, encima del cuadro
function letrero(g, W, H, s, c) {
  const e = Math.min(W, H) / 1080, P = Cine.plan, m = 64 * e, abajo = H - (c.forma === '9:16' ? H * .135 : 64 * e), F = (n, w = 700) => g.font = `${w} ${n * e}px "Barlow Condensed", "Arial Narrow", sans-serif`; const osc = !(Cine.claro ?? false); g.save(); g.textBaseline = 'alphabetic'; g.shadowColor = '#0008'; g.shadowBlur = 14 * e; g.fillStyle = g.strokeStyle = '#fff';
  if (c.letrero && c.titulo) {
    let n = 68; F(n); const lim = W - 2 * m - (c.ene ? 110 * e : 0); while (g.measureText(c.titulo).width > lim && n > 34) F(--n); const y = abajo; g.textAlign = 'left'; g.lineWidth = 3 * e; g.beginPath(); const yt = y - (c.sub ? 50 : 0) * e; g.moveTo(m, yt - n * e - 6 * e); g.lineTo(W - m, yt - n * e - 6 * e); g.stroke(); g.fillText(c.titulo, m, yt); if (c.sub) { F(38, 600); g.fillText(c.sub, m, y); }
  }
  if (c.ene) { const a = 76 * e, x = W - m - a, y = c.letrero && c.titulo ? abajo - (c.sub ? 50 : 0) * e - 52 * e : abajo - 56 * e, k = a / 46; for (const p of ['5,0 11.5,0 34,22.5 34,0 46,0 46,41', '41,44 34.5,44 12,21.5 12,44 0,44 0,3']) { g.beginPath(); p.split(' ').forEach((q, i) => { const [u, v] = q.split(','); g[i ? 'lineTo' : 'moveTo'](x + u * k, y + v * k); }); g.fill(); } }
  if (c.contador && c.estilo === 'pasos' && s < P.TA) { const p = Cine.pasoEn(s), q = p && meta.pasos[p.p - 1], y = (c.forma === '9:16' ? H * .12 : 64 * e); if (q) { g.textAlign = 'left'; const num = typeof q.n === 'number'; if (num) { F(44, 600); g.fillText('Paso', m, y + 40 * e); F(190); g.fillText(q.n, m, y + 200 * e); } else { F(84); g.fillText(q.n, m, y + 84 * e); } F(44, 600); g.fillText(`+${p.n} ${p.n === 1 ? 'pieza' : 'piezas'}`, m, y + (num ? 256 : 144) * e); } }
  g.restore();
}
function compon(g, W, H, s, c) { g.drawImage(Cine.lienzo, 0, 0, W, H); letrero(g, W, H, s, c); }
// --- vista previa
function dibuja() {
  if (!Cine.plan || grabando) return; const [W, H] = medida(C, 540); if ($('tele').width !== W || $('tele').height !== H) { $('tele').width = W; $('tele').height = H; } Cine.tamano(W, H);
  if (anda) { Cine.cuadro(t, 1); pas = 0; } else if (sucio) { Cine.cuadro(t, 1); pas = 0; sucio = false; } else { Cine.cuadro(t, 1, 0 + pas); }
  compon(g2, W, H, t, C); $('linea').value = Math.round(t / C.dur * 1000); const p = Cine.pasoEn(t), x = p && meta.pasos[p.p - 1]; const pg = x && (pdf?.mapa.get(x.n) || x.pag); $('donde').textContent = x ? `${nomPaso(p.p)}${pg ? ', página ' + pg : ''}` : ''; $('linea').setAttribute('aria-valuetext', `${mmss(t)}, ${$('donde').textContent}`); if (pdf && $('sigue').checked && x && seVe) { const q = pdf.mapa.get(x.n) || x.pag; if (q && q !== pagina) verPagina(q); }
}
let seVe = false; new IntersectionObserver(e => { seVe = e[0].isIntersecting; if (seVe) { sucio = true; if (pdf?.id && !pagina) verPagina(indice[pdf.id].pasos.at(-1)[1]); } }).observe($('hoja'));
let antes = 0, nodo = null, ac = null, ritmo = 0; const afina = matchMedia('(pointer:coarse)').matches ? 10 : 20;
function ciclo(ms) {
  requestAnimationFrame(ciclo); if (!Cine.plan || libro || grabando || document.hidden) { antes = ms; return; }
  if (anda) { t += Math.min(.25, (ms - antes) / 1000); if (t >= C.dur) { t = C.dur - .01; para(); sucio = true; } dibuja(); }
  else if (sucio) { const a = performance.now(); dibuja(); ritmo = performance.now() - a; }
  else if (pas < afina && ms - ult > 250) { if (!pas) { const [W, H] = medida(C, 540); Cine.tamano(W, H); Cine.cuadro(t, 2, 0); compon(g2, W, H, t, C); pas = 2; } else { dibuja(); pas++; } }
  antes = ms;
}
function para() { anda = false; $('toca').textContent = 'Ver'; try { nodo?.stop(); } catch { } nodo = null; }
$('toca').onclick = () => { if (!Cine.plan) return; if (anda) { para(); sucio = true; return; } if (t > C.dur - .1) t = 0; anda = true; $('toca').textContent = 'Pausa'; try { if (C.clics || C.musica) { ac ||= new AudioContext(); audio ||= Sonido.hace(Cine.plan.golpes, C.dur, C); const b = ac.createBuffer(2, audio.n, audio.sr); b.copyToChannel(audio.I, 0); b.copyToChannel(audio.D, 1); nodo = ac.createBufferSource(); nodo.buffer = b; nodo.connect(ac.destination); nodo.start(0, t); } } catch { } antes = performance.now(); };
$('linea').oninput = e => { if (libro) return hojea(+e.target.value); para(); t = Math.min(C.dur - .01, e.target.value / 1000 * C.dur); ult = performance.now(); sucio = true; };
const salta = d => { if (libro) { const P = [...new Set(libro.L.map(x => x[1]))], k = d > 0 ? P.find(x => x > pagN) : P.filter(x => x < pagN).at(-1); return hojea(k ?? pagN + d); } if (!Cine.plan) return; para(); const L = Cine.plan.pasos, i = L.indexOf(Cine.pasoEn(t)), k = Math.max(0, Math.min(L.length - 1, i + d)); const s = L[k]; const fin = s.t + s.d * .9 + .36, sig = L[k + 1]; t = Math.min(C.dur - .01, sig ? Math.max(s.t + .001, Math.min(fin, sig.t - .002)) : fin); sucio = true; };
$('menos').onclick = () => salta(-1); $('mas').onclick = () => salta(1);
{ let a = null; const T = $('tele'); T.onpointerdown = e => { a = [e.clientX, e.clientY, C.az, C.el]; hist.push(JSON.stringify(C)); T.setPointerCapture(e.pointerId); }; T.onpointermove = e => { if (!a) return; C.az = Math.round(a[2] - (e.clientX - a[0]) * .5); if (e.pointerType === 'mouse') C.el = Math.max(-40, Math.min(60, Math.round(a[3] + (e.clientY - a[1]) * .3))); while (C.az > 180) C.az -= 360; while (C.az < -180) C.az += 360; Cine.guion({ ...C }); ult = performance.now(); sucio = true; }; T.onpointerup = T.onpointercancel = () => { if (!a) return; a = null; aplica(false); sucio = true; }; }
// --- panel
const boton = (txt, sub, on, f) => el('button', { type: 'button', ariaPressed: String(on), onclick: f }, txt, sub ? el('small', {}, sub) : null);
const raya = (id, nom, min, max, paso, fmt = v => v) => { const o = el('output', {}, fmt(C[id])), i = el('input', { id: 'c-' + id, type: 'range', min, max, step: paso, value: C[id] }); i.oninput = () => { o.textContent = fmt(+i.value); cambia({ [id]: +i.value }, 1); }; return el('div', { className: 'camp' }, el('span', {}, el('label', { htmlFor: 'c-' + id }, nom), o), i); };
const palo = (id, nom) => { const i = el('input', { type: 'checkbox', id: 'c-' + id, checked: !!C[id] }); i.onchange = () => cambia({ [id]: i.checked }); return el('label', { className: 'ch' }, i, nom); };
const texto = (id, nom) => { const i = el('input', { type: 'text', id: 'c-' + id, value: C[id], maxLength: 60, autocomplete: 'off' }); i.oninput = () => cambia({ [id]: i.value }, 1); return el('div', { className: 'camp' }, el('label', { htmlFor: 'c-' + id }, nom), i); };
const pinturas = (id, nom, L) => { const i = el('input', { type: 'color', id: 'c-' + id, value: C[id].toLowerCase(), ariaLabel: nom + ', otro color' }); i.oninput = () => cambia({ [id]: i.value }, 1); return el('div', { className: 'camp' }, el('span', {}, nom), el('div', { className: 'col' }, ...L.map(([n, h]) => { const b = el('button', { type: 'button', title: n, ariaLabel: n, ariaPressed: String(C[id].toLowerCase() === h.toLowerCase()), onclick: () => cambia({ [id]: h }) }); b.style.background = h; return b; }), i)); };
const cuantas = () => Cine.plan ? Cine.plan.N : 0;
function resumen() {
  if (!meta || libro) return; const e = ESTILOS.find(x => x[0] === C.estilo), [W, H] = medida(C, C.lado); $('resumen').textContent = `${e[1]}, ${C.dur} s`; if (!grabando) $('avance').textContent = `${W} × ${H}${C.desde > 1 || C.hasta < meta.pasos.length ? `, ${cuantas()} piezas` : ''}`; panel();
}
const RES = { set: () => libro?.nombre || meta.nombre, estilo: () => ESTILOS.find(x => x[0] === C.estilo)[1], parte: () => C.desde === 1 && C.hasta === meta.pasos.length ? 'Todo el set' : `${nomPaso(C.desde)} a ${nomPaso(C.hasta).toLowerCase()}`, camara: () => C.az || C.el || C.zoom !== 1 ? 'A tu gusto' : 'Automática', formato: () => `${C.forma}, ${C.lado}p`, fondo: () => (FONDOS.find(f => f[1] === C.fondo) || ['Tu color'])[0] + (C.noche ? ', anochece' : ''), letrero: () => C.letrero && C.titulo || 'Sin letrero', sonido: () => [C.clics && 'clics', C.musica && 'música'].filter(Boolean).join(' y ') || 'Sin sonido' };
const NOM = { set: 'Set', estilo: 'Estilo', parte: 'Qué parte', camara: 'Cámara', formato: 'Formato', fondo: 'Fondo y luz', letrero: 'Letrero', sonido: 'Sonido' };
const DENTRO = {
  set: () => [el('div', { className: 'op dos' }, boton('Café Tapatío', 'Edificio original, 308 piezas', true, () => {})), el('p', { className: 'nota' }, 'En la versión completa se abre cualquier modelo en formato LDraw.')],
  estilo: () => [el('div', { className: 'op estilos' }, ...ESTILOS.map(([k, n, d, s]) => { const b = boton(n, d, C.estilo === k, () => { t = 0; cambia({ estilo: k, dur: C.dur === (ESTILOS.find(x => x[0] === C.estilo)[3]) ? s : C.dur }); }); b.prepend(el('img', { src: `estilos/${k}.webp`, alt: '', width: 320, height: 320 })); return b; })), raya('dur', 'Duración', 6, 180, 1, v => v + ' s')],
  parte: () => {
    const caps = meta.caps, n = meta.pasos.length, sel = (id, nom) => { const s = el('select', { id: 'c-' + id }, ...meta.pasos.map((p, i) => el('option', { value: i + 1, selected: C[id] === i + 1 }, nomPaso(i + 1) + (p.pag ? `, pág. ${p.pag}` : '')))); s.onchange = () => { t = 0; const v = +s.value; cambia(id === 'desde' ? { desde: v, hasta: Math.max(v, C.hasta) } : { hasta: v, desde: Math.min(v, C.desde) }); }; return el('div', { className: 'camp' }, el('label', { htmlFor: 'c-' + id }, nom), s); };
    return [el('div', { className: 'op dos' }, boton('Todo el set', `${n} pasos`, C.desde === 1 && C.hasta === n, () => { t = 0; cambia({ desde: 1, hasta: n }); }), ...caps.map(([c, a], i) => { const b = (caps[i + 1]?.[1] ?? n + 1) - 1, [x, y] = c.split(': '); return boton(x, y || '', C.desde === a && C.hasta === b, () => { t = 0; cambia({ desde: a, hasta: b }); }); })), el('div', { className: 'op' }, sel('desde', 'Desde'), sel('hasta', 'Hasta')), el('p', { className: 'nota' }, 'Lo anterior sale ya armado y lo que sigue no aparece.')];
  },
  camara: () => [raya('az', 'Girar la cámara', -180, 180, 1, v => v + '°'), raya('el', 'Altura', -40, 60, 1, v => v + '°'), raya('zoom', 'Acercar', .6, 2.4, .05, v => v.toFixed(2) + '×'), raya('girar', 'Cuál es el frente del set', -180, 180, 5, v => v + '°'), raya('lente', 'Fondo desenfocado', 0, 1.5, .1, v => v ? v.toFixed(1) : 'No')],
  formato: () => [el('div', { className: 'op' }, ...[['9:16', 'Reel, Shorts'], ['4:5', 'Publicación'], ['1:1', 'Cuadrado'], ['16:9', 'YouTube']].map(([k, d]) => boton(k, d, C.forma === k, () => cambia({ forma: k })))), el('div', { className: 'op' }, ...[[720, 'Ligero'], [1080, 'Normal'], [1440, 'Grande']].map(([k, d]) => boton(k + 'p', d, C.lado === k, () => cambia({ lado: k })))), el('div', { className: 'op' }, ...[[1, 'Rápida', 'Para probar'], [12, 'Buena', 'Sombras suaves'], [32, 'De cine', 'Tarda más']].map(([k, n, d]) => boton(n, d, C.calidad === k, () => cambia({ calidad: k })))), palo('stop', 'Cuadro por cuadro, como stop motion'), palo60()],
  fondo: () => [pinturas('fondo', 'Fondo', FONDOS), C.estilo === 'cine' ? pinturas('papel', 'Papel del plano', PAPEL) : null, raya('luz', 'Luz', .5, 1.6, .05, v => Math.round(v * 100) + '%'), palo('noche', 'Anochece al final'), brillo()],
  letrero: () => [palo('letrero', 'Poner el letrero'), texto('titulo', 'Título'), texto('sub', 'Segunda línea'), palo('contador', 'Número de paso en el estilo paso a paso'), palo('ene', 'Mi logo, la N')],
  sonido: () => [raya('clics', 'Clic de cada pieza', 0, 1.5, .1, v => v ? Math.round(v * 100) + '%' : 'No'), raya('musica', 'Música suave', 0, 1.5, .1, v => v ? Math.round(v * 100) + '%' : 'No'), el('p', { className: 'nota' }, 'Los dos sonidos se crean aquí mismo; no son de nadie más. Déjalo sin música si vas a ponerle una canción en Instagram.')]
};
const palo60 = () => { const i = el('input', { type: 'checkbox', id: 'c-fps', checked: C.fps === 60 }); i.onchange = () => cambia({ fps: i.checked ? 60 : 24, stop: i.checked ? false : C.stop }); return el('label', { className: 'ch' }, i, '60 cuadros por segundo, muy fluido'); };
const brillo = () => { const s = el('select', { id: 'c-brilla' }, el('option', { value: 0 }, 'Nada'), ...Cine.colores().sort((a, b) => a - b).filter(c => colores[c]).map(c => el('option', { value: c, selected: C.brilla === c }, nombreColor(c)))); s.onchange = () => cambia({ brilla: +s.value }); return el('div', { className: 'camp' }, el('label', { htmlFor: 'c-brilla' }, 'Qué color se prende de noche'), s); };
let colores = {}; const nombreColor = c => { const [h, a] = colores[c], n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let s; if (d < 28) s = M > 220 ? 'blanco' : M > 150 ? 'gris claro' : M > 70 ? 'gris' : 'negro'; else { const x = (M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360; s = x < 14 || x > 345 ? 'rojo' : x < 42 ? (M < 150 ? 'café' : d < 110 ? 'arena' : 'naranja') : x < 68 ? 'amarillo' : x < 165 ? 'verde' : x < 200 ? 'turquesa' : x < 255 ? 'azul' : x < 300 ? 'morado' : 'rosa'; } return `${s[0].toUpperCase() + s.slice(1)}${a < 255 ? ' transparente' : ''} (${c})`; };
let firma = ''; function panel() {
  const act = document.activeElement?.id, P = $('panel'), tec = act && /^c-/.test(act) && /range|text|color/.test(document.activeElement.type);
  if (tec && firma === C.estilo + actual) { for (const d of P.children) d.querySelector('summary span').textContent = RES[d.dataset.k](); return; } firma = C.estilo + actual;
  P.replaceChildren(...Object.keys(NOM).filter(k => !libro || k === 'set').map(k => { const d = el('details', { open: abierto === k }, el('summary', {}, el('h2', {}, NOM[k]), el('span', {}, RES[k]()))); d.dataset.k = k; if (abierto === k) d.append(el('div', { className: 'dentro' }, ...DENTRO[k]().filter(Boolean), SECC[k].length ? el('button', { type: 'button', onclick: () => cambia(Object.fromEntries(SECC[k].map(x => [x, INI[x]]))) }, 'Reiniciar ' + NOM[k].toLowerCase()) : null)); d.firstChild.onclick = e => { e.preventDefault(); abierto = abierto === k ? '' : k; firma = ''; document.activeElement?.blur?.(); panel(); $('panel').querySelector(`[data-k=${k}] summary`).focus({ preventScroll: true }); }; return d; }));
  if (act && $(act)) $(act).focus({ preventScroll: true });
}
// --- instructivos que ya viven en la app: {num: {nombre, n: páginas, pasos: [[paso, página]], modelo, estampas}}
let indice = {}, libro = null, pagN = 1; const paqs = new Map();
// las páginas vienen en tiras de 8, una abajo de otra; indice.alto dice cuánto mide cada una
async function hojaDe(id, n) {
  const I = indice[id], k = Math.floor((n - 1) / 8), r = `manuales/${id}/${k}.webp`; if (!paqs.has(r)) { const i = new Image(); i.src = r; const p = i.decode().then(() => i, () => { throw Error('No pude bajar esa página. Revisa tu conexión.'); }); paqs.set(r, p); p.catch(() => paqs.delete(r)); if (paqs.size > 3) paqs.delete(paqs.keys().next().value); }
  let y = 0; for (let j = k * 8; j < n - 1; j++) y += I.alto[j]; return { i: await paqs.get(r), y, h: I.alto[n - 1] };
}
const pega = (k, o, n) => { k.width = o.i.width; k.height = o.h; k.getContext('2d').drawImage(o.i, 0, o.y, o.i.width, o.h, 0, 0, o.i.width, o.h); k.setAttribute('aria-label', `Página ${n} del instructivo`); };
const mio = id => propios.find(p => p.id === id), armado = id => id === 'cafe' || !!indice[id]?.modelo || !!mio(id);
let nube = null; const avisa3d = () => dispatchEvent(new Event('modelos'));
async function subeModelo(f, num, nombre) {
  if (grabando) return 'Espera a que termine el video y súbelo otra vez.'; if (!/^\w+$/.test(num || '')) return 'A este set le falta su número. Pónselo en Editar.';
  let txt; try { txt = await leeModelo(f); Piezas.modelo(txt, f.name); } catch (e) { return e.message; }
  const p = { id: num, set: num, nombre, txt, ts: Date.now() }; propios = [...propios.filter(x => x.id !== num), p]; await bd(s => s.put(p)); avisa3d(); abreSet(num, 1).then(() => { abierto = 'estilo'; firma = ''; panel(); if (nube) nube.doc('modelos/' + num).set({ nombre, txt, ts: p.ts }).catch(e => { console.warn(e); $('avance').textContent = 'Quedó solo en este equipo'; }); }); return '';
}
async function quitaModelo(id) { const p = mio(id); await bd(s => s.delete(id)); propios = propios.filter(x => x.id !== id); if (p?.set && nube) nube.doc('modelos/' + id).delete().catch(e => console.warn(e)); avisa3d(); abreSet(indice[id] ? id : 'cafe'); }
async function conecta() {
  nube = window.claude ? await claude.use('db') : null; if (!nube) return;
  nube.collection('modelos').onSnapshot(async s => {
    if (s.metadata?.fromCache) return; let hay = 0; const D = new Map(s.docs.map(d => [d.id, d.data()]));
    for (const [id, d] of D) { const a = mio(id); if (typeof d.txt !== 'string' || a && a.ts >= d.ts) continue; const p = { id, set: id, nombre: String(d.nombre || 'Set ' + id), txt: d.txt, ts: d.ts, nube: 1 }; propios = [...propios.filter(x => x.id !== id), p]; await bd(q => q.put(p)); hay = 1; }
    for (const p of propios.filter(x => x.nube && !D.has(x.id))) { propios = propios.filter(x => x !== p); await bd(q => q.delete(p.id)); hay = 1; }
    for (const p of propios) if (D.has(p.id) && !p.nube) { p.nube = 1; await bd(q => q.put(p)); }
    if (hay) { avisa3d(); if (libro && mio(libro.id)) abreSet(libro.id); else { firma = ''; if (meta) panel(); } }
  }, e => console.warn(e));
}
// un set con instructivo pero todavía sin 3D: se ve paso a paso en el mismo escenario
function abreLibro(id) {
  const I = indice[id]; para(); libro = { id, nombre: I.nombre, n: I.n, L: I.pasos }; actual = id; guarda('demo-taller-ultimo', id); pdf = null; $('hoja').hidden = true; document.body.classList.add('libro'); $('libro').hidden = false; $('linea').max = I.n; $('linea').min = 1; $('linea').setAttribute('aria-label', 'Página del instructivo');
  $('cual').textContent = `${I.nombre}, ${I.pasos.length} pasos`; $('resumen').textContent = 'Falta su 3D'; $('avance').textContent = 'Con él haces el video'; $('pide3d').hidden = false; di(''); hojea(+lee('taller-pag-' + id) || I.pasos[0]?.[1] || 1); abierto = 'set'; firma = ''; panel();
}
function hojea(n) {
  pagN = Math.max(1, Math.min(libro.n, n)); const q = libro.L.filter(x => x[1] === pagN).map(x => x[0]), m = ++turno, v = pagN; hojaDe(libro.id, v).then(i => { if (m === turno) { di(''); pega($('libro'), i, v); } }, e => di(e.message, 1));
  $('linea').value = pagN; $('donde').textContent = `${q.length ? (q.length > 1 ? `Pasos ${q[0]} a ${q.at(-1)}` : `Paso ${q[0]}`) + ', p' : 'P'}ágina ${pagN}`; guarda('taller-pag-' + libro.id, pagN);
}
function cierraLibro() { if (!libro) return; libro = null; $('pide3d').hidden = true; document.body.classList.remove('libro'); $('libro').hidden = true; $('linea').min = 0; $('linea').max = 1000; $('linea').setAttribute('aria-label', 'Momento del video'); }
// --- abrir sets
const di = (m, mal) => { $('espera').hidden = !m; $('espera').textContent = m || ''; $('espera').className = mal ? 'mal' : ''; };
async function abreSet(id, fresco) {
  if (grabando) return; para(); const p = propios.find(x => x.id === id); if (!p && indice[id] && !armado(id)) return abreLibro(id); if (!p && !armado(id)) id = 'cafe'; cierraLibro(); pdf = null; $('hoja').hidden = true; di('Bajando las piezas');
  try {
    let txt, ims = []; const kb = n => di(`Bajando las piezas, ${(n / 1e6).toFixed(1)} MB`); colores = await Piezas.colores();
    if (p) txt = p.txt; else { [txt] = await Piezas.baja(`sets/${id}.bin`, kb);  }
    const M = Piezas.modelo(txt, p?.nombre); if (p?.set) { M.meta.nombre = p.nombre; M.meta.set = p.set; } falta = await Piezas.consigue([...new Set(M.P.map(x => x.n))], kb); for (const x of M.P) if (falta.has(x.n)) x.usa = falta.get(x.n) || (x.n = null);
    if (ims.length) await Cine.estampas(ims[0]); di('Acomodando las piezas'); info = await Cine.pon(M, colores, u => di(`Acomodando las piezas, ${Math.round(u * 100)}%`)); if (!info.piezas) throw Error('Ninguna pieza de este modelo está en la biblioteca.');
    meta = M.meta; actual = id; hist = []; INI = { ...BASE, girar: meta.girar || 0, remate: meta.remate || 0, brilla: meta.brilla || 0, hasta: meta.pasos.length, titulo: meta.nombre.slice(0, 60), sub: `${meta.set ? `Set ${meta.set}, ` : ''}${info.piezas} piezas` };
    const v = !fresco && lee('demo-taller-' + id); C = { ...INI, ...(v || {}) }; t = 0; $('cual').textContent = `${meta.nombre}, ${meta.pasos.length} pasos`; guarda('demo-taller-ultimo', id); firma = ''; Cine.guion({ ...C }); t = C.dur - .05; if (indice[id]) { const I = indice[id]; pdf = { d: { numPages: I.n }, id, mapa: new Map(I.pasos) }; pagina = 0; $('hojaT').textContent = `Instructivo, ${I.n} páginas`; $('hoja').hidden = false; } aplica(); di('');
  } catch (e) { console.warn(e); di(e.message || 'No se pudo abrir.', 1); if (!meta) return; }
}
async function leeModelo(f) { const txt = /\.io$/i.test(f.name) ? await deStudio(await f.arrayBuffer()) : await f.text(); if (/^PK\x03\x04/.test(txt.slice(0, 4))) throw Error('Ese archivo viene comprimido. Ábrelo primero y sube el .ldr o .mpd que trae adentro.'); return txt; }

async function recibe(L) {
  for (const f of L) {
    try {
      const n = f.name.toLowerCase(); if (n.endsWith('.pdf') || f.type === 'application/pdf') { if (libro) throw Error('Este set ya trae su instructivo.'); await abrePdf(f); continue; }
      const txt = await leeModelo(f);
      Piezas.modelo(txt, f.name); const p = { id: 's-' + Date.now().toString(36), nombre: f.name.replace(/\.\w+$/, '').slice(0, 60), txt }; propios.push(p); await bd(s => s.put(p)); await abreSet(p.id, 1); abierto = 'set'; firma = ''; panel();
    } catch (e) { di(e.message, 1); }
  }
}
// .io de Studio es un zip; los nuevos vienen abiertos, los viejos con candado
async function deStudio(b) {
  const v = new DataView(b), u = new Uint8Array(b); let e = b.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('No pude leer ese .io. Expórtalo desde Studio: File, Export As, LDraw.');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), L = []; for (let i = 0; i < n; i++) { const ln = v.getUint16(p + 28, true); L.push({ n: new TextDecoder().decode(u.subarray(p + 46, p + 46 + ln)), f: v.getUint16(p + 8, true), m: v.getUint16(p + 10, true), c: v.getUint32(p + 20, true), o: v.getUint32(p + 42, true) }); p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  const q = L.find(x => x.n === 'model.ldr') || L.find(x => /\.ldr$/i.test(x.n)); if (!q || q.f & 1) throw Error('Ese .io trae candado de Studio. Ábrelo ahí y expórtalo: File, Export As, LDraw.');
  const a = q.o + 30 + v.getUint16(q.o + 26, true) + v.getUint16(q.o + 28, true), d = u.slice(a, a + q.c); return q.m ? new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(d);
}

// --- el instructivo
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
async function abrePdf(f) {
  di('Leyendo el instructivo'); if (!window.pdfjsLib) await new Promise((a, b) => { const s = el('script', { src: PDFJS + 'pdf.min.js' }); s.onload = a; s.onerror = () => b(Error('No cargó el lector de PDF. Revisa tu conexión.')); document.head.append(s); });
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; let d; try { d = await pdfjsLib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise; } catch { throw Error('Ese PDF no se pudo abrir. Prueba a descargarlo otra vez de lego.com.'); }
  // el número de cada paso está escrito con la letra más grande de la página: se busca la cuenta más larga 1, 2, 3… aunque falte alguno
  const L = []; for (let i = 1; i <= d.numPages; i++) { const q = await (await d.getPage(i)).getTextContent(); for (const x of q.items) if (/^\s*\d{1,3}\s*$/.test(x.str)) L.push([i, +x.str, Math.round(Math.hypot(x.transform[2], x.transform[3]))]); if (i % 10 === 0) di(`Leyendo el instructivo, página ${i} de ${d.numPages}`); }
  let mejor = new Map(); for (const h of new Set(L.map(x => x[2]))) { const Q = L.filter(x => x[2] >= h - 1 && x[2] <= h + 1 && x[1]), B = [], De = []; let f = -1; for (let j = 0; j < Q.length; j++) { B[j] = 1 - .3 * (Q[j][1] - 1); De[j] = -1; for (let i = Math.max(0, j - 400); i < j; i++) { const g = Q[j][1] - Q[i][1], v = B[i] + 1 - .3 * (g - 1); if (g > 0 && v > B[j]) { B[j] = v; De[j] = i; } } if (f < 0 || B[j] > B[f]) f = j; } const m = new Map(); for (let j = f; j >= 0; j = De[j]) m.set(Q[j][1], Q[j][0]); if (m.size > mejor.size) mejor = m; }
  pdf = { d, mapa: mejor, nombre: f.name }; $('hoja').hidden = false; const n = mejor.size, mio = meta.pasos.filter(p => typeof p.n === 'number').length; $('hojaT').textContent = n > 3 ? `${d.numPages} páginas, ${n} pasos encontrados` : `${d.numPages} páginas`; di(''); pagina = 0; const x = Cine.pasoEn(t), y = x && meta.pasos[x.p - 1]; await verPagina(y && mejor.get(y.n) || 1);
  $('avance').textContent = n > 3 && Math.abs(n - mio) > mio * .2 + 3 ? `El PDF tiene ${n} pasos y este modelo ${mio}. ¿Es el mismo set?` : 'Instructivo abierto abajo del video'; $('hoja').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
let turno = 0; async function verPagina(n) { if (!pdf) return; n = Math.max(1, Math.min(pdf.d.numPages, n)); pagina = n; const m = ++turno; if (pdf.id) { try { const i = await hojaDe(pdf.id, n); if (m === turno) pega($('pagina'), i, n); } catch { } return; } const p = await pdf.d.getPage(n), a = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: Math.min(2.5, 1100 / a.width) }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; if (m !== turno) return; const k = $('pagina'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); k.setAttribute('aria-label', 'Página ' + n + ' del instructivo'); }
$('pagA').onclick = () => { $('sigue').checked = false; verPagina(pagina - 1); }; $('pagB').onclick = () => { $('sigue').checked = false; verPagina(pagina + 1); }; $('hojaX').onclick = () => { $('hoja').hidden = true; pdf = null; };
// --- filmar de verdad
const respira = () => new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = () => { m.port1.close(); r(); }; m.port2.postMessage(0); });
async function codec(W, H, fps) { if (!window.VideoEncoder || !window.Mp4Muxer) return null; for (const [c, m] of [['avc1.640033', 'avc'], ['avc1.64002a', 'avc'], ['avc1.640028', 'avc'], ['avc1.4d0033', 'avc'], ['avc1.420033', 'avc'], ['hvc1.1.6.L123.B0', 'hevc'], ['vp09.00.50.08', 'vp9'], ['av01.0.09M.08', 'av1']]) { const q = { codec: c, width: W, height: H, framerate: fps, bitrate: Math.round(W * H * fps * .24) }; try { if ((await VideoEncoder.isConfigSupported(q)).supported) return [q, m]; } catch { } } return null; }
async function graba(c, av) {
  const [W, H] = medida(c, c.lado), k = await codec(W, H, c.fps); if (!k) throw Error('Este navegador no sabe guardar video. Ábrelo en Chrome, Edge o Safari al día.');
  const lz = el('canvas', { width: W, height: H }), g = lz.getContext('2d', { alpha: false }), P = Cine.guion({ ...c }), tot = Math.round(c.dur * c.fps); let ca = null; const son = c.clics || c.musica ? Sonido.hace(P.golpes, c.dur, c) : null;
  if (son && window.AudioEncoder) for (const [x, m] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const q = { codec: x, sampleRate: m === 'opus' ? 48000 : 44100, numberOfChannels: 2, bitrate: 160000 }; try { if (m === 'aac' && (await AudioEncoder.isConfigSupported(q)).supported) { ca = [q, m]; break; } if (m === 'opus' && (await AudioEncoder.isConfigSupported(q)).supported) { ca = [q, m]; break; } } catch { } }
  const mx = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: k[1], width: W, height: H, frameRate: c.fps }, ...(ca ? { audio: { codec: ca[1], sampleRate: ca[0].sampleRate, numberOfChannels: 2 } } : {}), fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let mal = null; const ve = new VideoEncoder({ output: (x, m) => mx.addVideoChunk(x, m), error: e => mal = e }); ve.configure(k[0]);
  if (ca) { const ae = new AudioEncoder({ output: (x, m) => mx.addAudioChunk(x, m), error: e => mal = e }); ae.configure(ca[0]); let A = son; if (ca[0].sampleRate !== son.sr) { const f = son.sr / ca[0].sampleRate, n = Math.floor(son.n / f), r = q => Float32Array.from({ length: n }, (_, i) => { const x = i * f, j = x | 0; return q[j] + ((q[j + 1] || 0) - q[j]) * (x - j); }); A = { sr: ca[0].sampleRate, n, I: r(son.I), D: r(son.D) }; } const B = 4096; for (let i = 0; i < A.n; i += B) { const n = Math.min(B, A.n - i), d = new Float32Array(n * 2); d.set(A.I.subarray(i, i + n), 0); d.set(A.D.subarray(i, i + n), n); const u = new AudioData({ format: 'f32-planar', sampleRate: A.sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / A.sr * 1e6), data: d }); ae.encode(u); u.close(); } await ae.flush(); ae.close(); }
  Cine.tamano(W, H); const t0 = performance.now(); let va = -1, mini = null, hechos = 0;
  for (let i = 0; i < tot; i++) {
    if (corta || mal) break; const s = i / c.fps, q = c.stop && s < P.TA ? Math.floor(s * 12 + 1e-6) : i + 1e6; if (q !== va) { Cine.cuadro(s, c.calidad); compon(g, W, H, s, c); va = q; hechos++; }
    const v = new VideoFrame(lz, { timestamp: Math.round(i * 1e6 / c.fps), duration: Math.round(1e6 / c.fps) }); ve.encode(v, { keyFrame: i % (c.fps * 2) === 0 }); v.close(); while (ve.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4));
    if (i % 4 === 0) { const f = (i + 1) / tot, r = (performance.now() - t0) / f * (1 - f) / 1000; av(f, r); if (i % 12 === 0) { g2.drawImage(lz, 0, 0, $('tele').width, $('tele').height); } await respira(); }
  }
  if (mal || corta) { try { ve.close(); } catch { } if (mal) throw Error('El navegador se quedó sin memoria para el video. Prueba en 720p.'); return null; }
  await ve.flush(); ve.close(); mx.finalize(); return new Blob([mx.target.buffer], { type: 'video/mp4' });
}
const arch = (c, x) => `${meta.nombre} - ${ESTILOS.find(e => e[0] === c.estilo)[1]} ${c.forma.replace(':', 'x')}.${x}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\\/:*?"<>|]/g, '');
async function salva(b, n, av) { const d = window.claude ? await claude.use('downloads') : null; if (d) { try { await d.save({ filename: n, data: b }); av('Guardado'); } catch (e) { av(e.code === 'declined' ? 'No se guardó' : e.code === 'host_unavailable' ? 'Ábrelo en el navegador para guardarlo' : 'No se pudo guardar, intenta otra vez'); } } else if (!window.claude) { el('a', { href: URL.createObjectURL(b), download: n }).click(); av('Guardado'); } else av('Aquí no se puede guardar; ábrelo en claude.ai'); }
function lista(b, c, ext, seg) {
  const u = URL.createObjectURL(b), n = arch(c, ext), a = el('p', { className: 'nota' }, `${(b.size / 1e6).toFixed(1)} MB${seg ? `, hecho en ${mmss(seg)}` : ''}`), k = el('article', { className: 'toma' }, ext === 'mp4' ? el('video', { src: u, controls: true, playsInline: true, preload: 'metadata' }) : el('img', { src: u, alt: n }), el('strong', {}, n.replace(/\.\w+$/, '')), a, el('div', { className: 'fila' }, el('button', { className: 'fuerte', type: 'button', onclick: () => salva(b, n, m => a.textContent = m) }, 'Guardar'), el('button', { type: 'button', onclick: () => { URL.revokeObjectURL(u); k.remove(); $('vacio').hidden = !!$('tira').children.length; } }, 'Quitar'))); $('tira').prepend(k); $('vacio').hidden = true; return k;
}
async function filma(L) {
  if (grabando) { corta = true; return; } if (!meta) return; para(); grabando = true; corta = false; $('filma').textContent = 'Detener'; for (const i of ['foto', 'todos', 'deshacer', 'reinicio', 'toca', 'menos', 'mas']) $(i).disabled = true; $('panel').inert = true; $('linea').disabled = true; const tm = [medida(C, 540)]; let wl = null; try { wl = await navigator.wakeLock?.request('screen'); } catch { }
  let u = null, er = ''; try { for (const [i, c] of L.entries()) { if (corta) break; const a = performance.now(), [w, h] = medida(c, 540); $('tele').width = w; $('tele').height = h; $('resumen').textContent = `Filmando: ${ESTILOS.find(e => e[0] === c.estilo)[1]}${L.length > 1 ? ` (${i + 1} de ${L.length})` : ''}`; const b = await graba(c, (f, r) => { $('avance').textContent = `${Math.round(f * 100)}%, faltan ${r > 90 ? Math.round(r / 60) + ' min' : Math.ceil(r) + ' s'}`; $('lleva').firstChild.style.width = f * 100 + '%'; }); if (b) u = lista(b, c, 'mp4', (performance.now() - a) / 1000); } } catch (e) { console.warn(e); er = e.message; }
  try { wl?.release(); } catch { } grabando = false; $('filma').textContent = 'Hacer video'; for (const i of ['foto', 'todos', 'reinicio', 'toca', 'menos', 'mas']) $(i).disabled = false; $('panel').inert = false; $('linea').disabled = false; $('lleva').firstChild.style.width = 0; aplica(); if (er) $('avance').textContent = er; else if (u) { $('avance').textContent = 'Listo, está en Tus videos'; u.scrollIntoView({ behavior: 'smooth', block: 'center' }); } else $('avance').textContent = 'Detenido';
}
$('filma').onclick = () => filma([{ ...C }]); $('todos').onclick = () => filma(ESTILOS.map(e => ({ ...C, estilo: e[0], dur: e[3] })));
$('foto').onclick = async () => { if (!meta) return; para(); grabando = true; const [W, H] = medida(C, C.lado); $('avance').textContent = 'Tomando la foto'; await respira(); try { Cine.tamano(W, H); for (let i = 0; i < 48; i += 4) { Cine.cuadro(t, 4, i); await respira(); } const c = el('canvas', { width: W, height: H }); compon(c.getContext('2d'), W, H, t, C); const b = await new Promise(r => c.toBlob(r, 'image/png')); grabando = false; lista(b, C, 'png').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('avance').textContent = 'Foto lista'; } catch (e) { $('avance').textContent = 'No salió la foto, intenta en 720p'; } grabando = false; sucio = true; };
// --- arranque
Cine.perdido = () => di('Se cerró la tarjeta de video. Recarga la página; tus ajustes siguen guardados.', 1);
(async () => { try { Cine.arranca(); } catch { di('Este equipo no abre gráficos 3D en el navegador.', 1); return; }  try { await Promise.all([document.fonts.load('700 40px "Barlow Condensed"'), document.fonts.load('600 40px "Barlow Condensed"')]); } catch { }  { const q = location.hash.match(/^#filmar\/(.+)/); await abreSet(q ? decodeURIComponent(q[1]) : lee('demo-taller-ultimo') || 'cafe'); } requestAnimationFrame(ciclo); const H = window.claude?.hot; if (H) { try { H.snapshot(() => ({ C, t, actual })); H.ready?.(d => { if (d?.C && d.actual === actual) { C = { ...INI, ...d.C }; t = d.t || 0; aplica(); } }); } catch { } } window.taller = { para, get indice() { return indice; }, get libro() { return libro; }, get actual() { return actual; }, get mapa() { return pdf?.mapa; }, get C() { return C; }, cambia, filma, abreSet, recibe, mio, subeModelo, get t() { return t; }, set t(v) { t = v; sucio = true; } }; avisa3d(); conecta().catch(e => console.warn(e)); })();
}
