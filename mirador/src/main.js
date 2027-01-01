// PÁGINA: une el motor, el espacio (Jalisco) y los datos con la interfaz
// ------------------------------------------------------------------
// Dos momentos:
//  1. HISTORIA  — el scroll mueve la cámara y arma el estadio (plano → concreto → lugares → vista).
//  2. EXPLORAR  — la persona gira, filtra, escoge lugares y ve la cancha desde su asiento.
import * as THREE from 'three';
import { crearMotor } from './motor.js';
import { curtir } from './realismo.js';
import { construirJalisco, limitarCamara, geoPersona, enContorno } from './espacio-jalisco.js';
import { consultar, ESTADOS, pesos } from './datos.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rampa = (p, a, b) => limitar((p - a) / (b - a));
const movil = matchMedia('(max-width: 760px)').matches;

const motor = crearMotor($('#lienzo'));
const J = construirJalisco({ ligero: movil });
motor.escena.add(J.plano, J.solido, J.techo, J.lugares, J.luces, J.partido);
// Alrededores reales (OpenStreetMap); si el archivo no llega, se arma la ciudad genérica.
fetch('./datos/entorno.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { J.armarAlrededores(d); for (const m of J.mats.solidos) curtir(m, m.userData.tipo ?? 'obra', movil); motor.sombrear(); });
for (const m of J.mats.solidos) curtir(m, m.userData.tipo ?? 'obra', movil);
for (const m of J.mats.techo) curtir(m, 'techo', movil);
if (movil) J.partido.traverse((o) => { o.castShadow = false; }); // las sombras del celular están fijas: los que corren no dejan la suya tirada
for (const m of J.mats.lineas) m.toneMapped = false; // el plano conserva su azul exacto
const rejilla = new THREE.GridHelper(1800, 90, 0x1558c9, 0x0c1c3d);
rejilla.position.y = -0.7; rejilla.material.transparent = true; rejilla.material.opacity = 0.4; motor.escena.add(rejilla);

// ---------- Estado de la página ----------
const E = { modo: 'historia', color: 'estadio', nivel: 'TODOS', techo: true, seleccion: [], vista: null, hover: null, p: 0 };
const MAX = 6;
const LEJOS = movil ? 1.8 : 1; // en pantalla vertical la cámara se aleja para que quepa el estadio
const VISTAS = { aerea: [[165 * LEJOS, 125 * LEJOS, 205 * LEJOS], [0, 10, 0]], cenital: [[0, 400 * LEJOS, 1], [0, 0, 0]], cancha: [[6, 2.4, -44], [0, 7, 30]], fuera: [[-138, 7, 34], [-92, 16, 4]] }; // v0.6: a pie de calle, frente a la fachada poniente

// ---------- Colores de los lugares ----------
const LIMA = new THREE.Color('#d4ff24'), BLANCO = new THREE.Color('#ffffff');
const COLOR_ESTADO = Object.fromEntries(Object.entries(ESTADOS).map(([k, v]) => [k, new THREE.Color(v.color)]));
const inventario = (l) => (l.inv ??= consultar(l)); // se consulta una vez por lugar
// v0.3: en "Como es el estadio", un lugar vendido ya no es una butaca vacía: es una
// persona. Cada una con un color de playera que sale de su identificador (siempre
// el mismo), y de lejos la tribuna se ve llena como en un partido.
// v0.5 (él: "no necesito tantos colores, uno para cada cosa"): ocupado es UN solo color, el mismo en los dos modos.
function colorDe(l) {
  if (E.seleccion.includes(l)) return LIMA;
  if (E.color !== 'estadio') return COLOR_ESTADO[inventario(l).estado];
  if (l.tipo !== 'palco' && inventario(l).estado === 'vendido') return COLOR_ESTADO.vendido;
  return l.colorBase;
}
function pintarTodo() {
  for (const a of aficion) a.visible = E.color === 'estadio'; // en "Disponibilidad" se ven los colores limpios
  for (const m of J.mallas) {
    m.userData.registros.forEach((l, i) => m.setColorAt(i, colorDe(l)));
    m.instanceColor.needsUpdate = true;
    m.visible = E.nivel === 'TODOS' || m.userData.nivel === E.nivel || (E.nivel === 'VIP' && !!m.userData.vip);
  }
}
function pintarUno(malla, i, color) { malla.setColorAt(i, color ?? colorDe(malla.userData.registros[i])); malla.instanceColor.needsUpdate = true; }
function mallaDe(l) { return J.mallas.find((m) => m.userData.nivel === l.nivel && m.userData.seccion === l.seccion); }

// Haz de luz sobre cada lugar escogido, para encontrarlo desde lejos
const haces = new THREE.Group(); motor.escena.add(haces);
const geoHaz = new THREE.CylinderGeometry(0.2, 0.2, 22, 8), matHaz = new THREE.MeshBasicMaterial({ color: '#d4ff24', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
// AFICIÓN (v0.7): en cada lugar ocupado, un mono sentado que se mueve y brinca (y en el gol, todos saltan).
// Una malla instanciada por sección, hija de esa sección: si la sección se oculta con un filtro, su gente también.
// El movimiento se hace en la tarjeta de video (vertex shader): cada mono tiene su propio ritmo según dónde está.
const uTiempo = { value: 0 }, uFiesta = { value: 0 }, aficion = [];
{
  // Monito ligero de afición: 4 cajas (~48 triángulos). Son ~18 mil: con el mono detallado serían ~9 millones de triángulos.
  const caja = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const geo = (await import('three/addons/utils/BufferGeometryUtils.js')).mergeGeometries([caja(0.38, 0.52, 0.24, 0, 0.8, -0.04), caja(0.2, 0.22, 0.2, 0, 1.2, -0.04), caja(0.34, 0.16, 0.42, 0, 0.47, 0.16), caja(0.3, 0.4, 0.14, 0, 0.22, 0.36)]);
  const PLAYERAS = ['#c4162e', '#e0283a', '#a5121f', '#c4162e', '#d43a2f', '#8e1222'].map((c) => new THREE.Color(c)); // solo rojos: blanco y negro ya significan otra cosa
  const matA = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true });
  matA.onBeforeCompile = (sh) => {
    sh.uniforms.uTiempo = uTiempo; sh.uniforms.uFiesta = uFiesta;
    sh.vertexShader = 'uniform float uTiempo; uniform float uFiesta;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float fase = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
      float salto = max(0.0, sin(uTiempo * (1.6 + fract(fase * 3.1) * 2.6) + fase));
      transformed.y += salto * (0.03 + 0.05 * step(5.5, fase) + uFiesta * 0.42);`);
  };
  J.mats.lugares.push(matA); for (const m of J.mats.lugares) curtir(m, 'lugar', movil);
  const o = new THREE.Object3D();
  for (const m of J.mallas) {
    if (m.userData.nivel === 'PALCO') continue;
    const sentados = m.userData.registros.filter((l, i) => inventario(l).estado === 'vendido' && (!movil || i % 2 === 0));
    if (!sentados.length) continue;
    const a = new THREE.InstancedMesh(geo, matA, sentados.length);
    sentados.forEach((l, i) => { o.position.set(l.x, l.y + 0.2, l.z); o.rotation.set(0, Math.atan2(-l.nx, -l.nz), 0); o.updateMatrix(); a.setMatrixAt(i, o.matrix); a.setColorAt(i, PLAYERAS[(i * 7 + m.userData.seccion) % PLAYERAS.length]); });
    a.receiveShadow = true; m.add(a); aficion.push(a);
  }
}
// v0.4: cada lugar que apartas se llena con un mono sentado (playera lima), para que veas que ya es tuyo.
const tuyos = new THREE.Group(); motor.escena.add(tuyos);
const gMono = geoPersona(true), matTuyo = new THREE.MeshLambertMaterial({ color: '#d4ff24' }), matPiel = new THREE.MeshLambertMaterial({ color: '#c68a62' });
function marcar() {
  haces.clear(); tuyos.clear();
  for (const l of E.seleccion) {
    if (l.tipo !== 'palco') { const m = new THREE.Group(); m.add(new THREE.Mesh(gMono.cuerpo, matTuyo), new THREE.Mesh(gMono.cabeza, matPiel)); m.position.set(l.x, l.y + (l.tipo === 'banca' ? 0.16 : 0.2), l.z); m.rotation.y = Math.atan2(-l.nx, -l.nz); tuyos.add(m); }
    if (!E.vista) { const h = new THREE.Mesh(geoHaz, matHaz); h.position.set(l.x, l.y + 11, l.z); haces.add(h); }
  }
}

// ---------- Historia: la cámara y el armado siguen al scroll ----------
const CLAVES = [
  { p: 0, pos: [0, 380 * LEJOS, 2], mira: [0, 0, 0] },
  { p: 0.3, pos: [215 * LEJOS, 150 * LEJOS, 255 * LEJOS], mira: [0, 12, 0] },
  { p: 0.55, pos: [185 * LEJOS, 78 * LEJOS, -135 * LEJOS], mira: [0, 14, 0] },
  { p: 0.8, pos: [80, 31.5, 12], mira: [0, 0, -8] },
  { p: 1, pos: VISTAS.aerea[0], mira: VISTAS.aerea[1] },
].map((k) => ({ p: k.p, pos: new THREE.Vector3(...k.pos), mira: new THREE.Vector3(...k.mira) }));
const tmpPos = new THREE.Vector3(), tmpMira = new THREE.Vector3(), mira = new THREE.Vector3();
function claveEn(p) {
  let i = 0; while (i < CLAVES.length - 2 && p > CLAVES[i + 1].p) i++;
  const a = CLAVES[i], b = CLAVES[i + 1]; let t = rampa(p, a.p, b.p); t = t * t * (3 - 2 * t);
  tmpPos.lerpVectors(a.pos, b.pos, t); tmpMira.lerpVectors(a.mira, b.mira, t);
}
function opacidad(lista, v) { for (const m of lista) { m.opacity = v * (m.userData.tope ?? 1); if (m.blending !== THREE.AdditiveBlending) m.depthWrite = v > 0.98; } }
let techoAhora = 1;
function revelar() {
  const p = E.modo === 'historia' ? E.p : 1;
  const lineas = 1 - rampa(p, 0.28, 0.55), solido = rampa(p, 0.1, 0.3), lugares = rampa(p, 0.36, 0.52), techo = rampa(p, 0.5, 0.66);
  // Visto desde muy arriba el techo estorba: se vuelve casi invisible solo.
  const alto = motor.camara.position.y > 190 || (motor.camara.position.y - motor.control.target.y) / motor.camara.position.distanceTo(motor.control.target) > 0.82;
  const meta = !E.techo ? 0 : alto && !E.vista ? 0.07 : 1;
  techoAhora += (meta - techoAhora) * 0.12;
  opacidad(J.mats.lineas, lineas); J.plano.visible = lineas > 0.01;
  opacidad(J.mats.solidos, solido); J.solido.visible = solido > 0.01;
  motor.ambiente(solido); rejilla.material.opacity = 0.4 * (1 - solido * 0.9); // del plano al horario escogido
  J.luces.visible = J.luces.userData.on && solido > 0.6; J.partido.visible = solido > 0.6;
  opacidad(J.mats.lugares, lugares); J.lugares.visible = lugares > 0.01;
  opacidad(J.mats.techo, techo * techoAhora); J.techo.visible = techo * techoAhora > 0.01;
  const sombra = (J.solido.visible ? 1 : 0) + (J.techo.visible ? 2 : 0); if (sombra !== revelar.s) { revelar.s = sombra; motor.sombrear(); }
}

const pin = $('#pin'), tarjetas = $$('.tarjeta'), pasos = $$('.riel button');
let pausa = false;
function medir() {
  const top = pin.offsetTop, y = scrollY, vh = innerHeight, fin = top + pin.offsetHeight;
  E.p = limitar(y / top);
  const modo = y < top - 4 ? 'historia' : y <= fin - vh + 4 ? 'explorar' : 'fuera';
  if (modo !== E.modo) cambiarModo(modo);
  pausa = y > fin;
  const activo = E.modo !== 'historia' ? 4 : E.p < 0.17 ? 0 : E.p < 0.44 ? 1 : E.p < 0.69 ? 2 : 3;
  tarjetas.forEach((t, i) => t.classList.toggle('activa', i === activo));
  pasos.forEach((b, i) => b.classList.toggle('activo', i === activo));
}
function cambiarModo(modo) {
  const antes = E.modo; E.modo = modo;
  document.body.classList.toggle('explorando', modo === 'explorar');
  motor.control.enabled = modo === 'explorar';
  if (modo === 'explorar' && antes === 'historia') { motor.control.target.copy(mira); motor.volar(...VISTAS.aerea, 900); }
  if (modo !== 'explorar') { if (E.vista) salirVista(false); ponerHover(null); }
  // v0.4: mientras exploras, la página no se desliza (antes se iba sola a la información de abajo).
  document.documentElement.classList.toggle('bloqueado', modo === 'explorar');
  if (modo === 'historia') mira.copy(motor.control.target);
}
addEventListener('scroll', medir, { passive: true }); addEventListener('resize', medir);
pasos.forEach((b, i) => b.addEventListener('click', () => scrollTo({ top: i === 4 ? pin.offsetTop + 2 : pin.offsetTop * CLAVES[i].p + (i ? innerHeight * 0.08 : 0), behavior: 'smooth' })));
$('#entrar').addEventListener('click', () => pasos[4].click());
const soltar = () => document.documentElement.classList.toggle('bloqueado', false);
$('#masInfo').addEventListener('click', () => { soltar(); scrollTo({ top: $('.despues').offsetTop, behavior: 'smooth' }); });
$('#aHistoria').addEventListener('click', () => { soltar(); scrollTo({ top: 0, behavior: 'smooth' }); });

// ---------- Explorar: tocar, escoger, ver ----------
const globo = $('#globo'), aviso = $('#aviso');
let avisoT;
function avisar(texto) { aviso.textContent = texto; aviso.classList.add('visible'); clearTimeout(avisoT); avisoT = setTimeout(() => aviso.classList.remove('visible'), 2600); }
const visibles = () => J.mallas.filter((m) => m.visible);
const describir = (l) => (l.tipo === 'palco' ? `${cap(l.zona)} · Palco · Nivel ${l.fila} · Núm. ${l.num}` : `${cap(l.zona)} · ${l.nivelNombre} · Fila ${l.fila} · Lugar ${l.num}`);
const cap = (t) => t[0] + t.slice(1).toLowerCase();

function ponerHover(t, e) {
  if (E.hover && (!t || t.lugar !== E.hover.lugar)) pintarUno(E.hover.malla, E.hover.i);
  E.hover = t; motor.lienzo.style.cursor = t ? 'pointer' : 'grab';
  if (!t) { globo.hidden = true; return; }
  pintarUno(t.malla, t.i, BLANCO);
  const inv = inventario(t.lugar);
  globo.innerHTML = `<b>${t.lugar.id}</b><span>${describir(t.lugar)}</span><span class="e-${inv.estado}">${ESTADOS[inv.estado].nombre} · ${pesos(inv.precio)} ${inv.unidad}</span>`;
  globo.hidden = false; globo.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 250)}px, ${e.clientY + 18}px)`;
}
function alternar(t) {
  const l = t.lugar, inv = inventario(l), ya = E.seleccion.indexOf(l);
  if (ya >= 0) E.seleccion.splice(ya, 1);
  else if (inv.estado !== 'disponible') return avisar(`${l.id} está ${ESTADOS[inv.estado].nombre.toLowerCase()}. Elige otro lugar.`);
  else if (E.seleccion.length >= MAX) return avisar(`La demostración aparta máximo ${MAX} lugares.`);
  else { E.seleccion.push(l); acercarA(l); }
  E.hover = null; pintarUno(t.malla, t.i); marcar(); listar();
}
// v0.4: al escoger un lugar, la cámara se acerca a esa parte del estadio (desde el lado de la cancha).
function acercarA(l) {
  if (E.vista) return;
  const lejos = l.tipo === 'palco' ? 30 : 26, pos = [l.x - l.nx * lejos, l.y + 7, l.z - l.nz * lejos];
  if (motor.camara.position.distanceTo(new THREE.Vector3(l.x, l.y, l.z)) < lejos + 6) return; // ya estás cerca
  motor.volar(pos, [l.x, l.y, l.z], 1100);
}
let abajo = null, pendiente = null;
motor.lienzo.addEventListener('pointerdown', (e) => { abajo = [e.clientX, e.clientY]; });
motor.lienzo.addEventListener('pointerup', (e) => {
  if (!abajo || E.modo !== 'explorar' || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 6) return;
  const t = motor.lugarEn(e.clientX, e.clientY, visibles()); if (t) alternar(t);
});
motor.lienzo.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || E.modo !== 'explorar' || e.buttons) return;
  pendiente = e;
});
motor.lienzo.addEventListener('pointerleave', () => { pendiente = null; ponerHover(null); });

function listar() {
  const ul = $('#lista'), n = E.seleccion.length;
  $('#vacio').hidden = n > 0; $('#resumen').hidden = n === 0; $('#cuenta').textContent = `${n} de ${MAX}`; $('#mini').textContent = `${n} de ${MAX}`;
  ul.innerHTML = E.seleccion.map((l, i) => `<li><div><b>${l.id}</b><span>${describir(l)}</span></div><em>${pesos(inventario(l).precio)}</em><button data-quitar="${i}" aria-label="Quitar ${l.id}">✕</button><button data-ver="${i}" title="Ver la cancha desde este lugar">Ver desde aquí</button></li>`).join('');
  $('#total').textContent = pesos(E.seleccion.reduce((s, l) => s + inventario(l).precio, 0));
}
$('#lista').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ver) return verDesde(E.seleccion[+b.dataset.ver]);
  const l = E.seleccion[+b.dataset.quitar]; E.seleccion.splice(+b.dataset.quitar, 1);
  const m = mallaDe(l); pintarUno(m, m.userData.registros.indexOf(l)); marcar(); listar();
});
$('#apartar').addEventListener('click', () => avisar('Demostración: aquí el pedido pasaría al sistema de boletos del recinto, que es quien confirma.'));

// Ver la cancha desde un lugar (vista simulada, sin calibrar con fotos)
function verDesde(l) {
  E.vista = l; const adentro = l.tipo === 'palco' ? 2.2 : 0.15;
  const pos = new THREE.Vector3(l.x - l.nx * adentro, l.y + (l.tipo === 'palco' ? 1.7 : 1.2), l.z - l.nz * adentro);
  const hacia = new THREE.Vector3(0, 1, 0).sub(pos).normalize().multiplyScalar(5).add(pos);
  Object.assign(motor.control, { minDistance: 0.5, maxDistance: 5.2, maxPolarAngle: Math.PI * 0.62 });
  motor.volar(pos.toArray(), hacia.toArray(), 1500);
  $('#franja').hidden = false; $('#franjaId').textContent = `${l.id} · ${describir(l)}`; marcar();
}
function salirVista(volver = true) {
  E.vista = null; Object.assign(motor.control, { minDistance: 9, maxDistance: 520, maxPolarAngle: Math.PI * 0.495 });
  $('#franja').hidden = true; marcar(); if (volver) motor.volar(...VISTAS.aerea, 1300);
}
$('#salirVista').addEventListener('click', () => salirVista());

function irA(pos, mira2, ms) { if (E.vista) salirVista(false); motor.volar(pos, mira2, ms); }
$$('[data-vista]').forEach((b) => b.addEventListener('click', () => { rodeo = null; irA(...VISTAS[b.dataset.vista]); }));
// RODEAR (v0.7): la cámara camina por la banqueta de enfrente, alrededor de todo el estadio, viendo la fachada.
let rodeo = null;
$('#rodear').addEventListener('click', () => { if (E.vista) salirVista(false); rodeo = { t0: performance.now(), f0: 0.5 }; if (movil) plegar(true); });
motor.lienzo.addEventListener('pointerdown', () => { rodeo = null; });
// v0.8: cuando mueves la cámara a mano, gira alrededor del CENTRO DE LA CANCHA (no de la última zona o lugar).
motor.control.addEventListener('start', () => {
  if (E.vista || motor.enVuelo() || motor.control.target.distanceTo(new THREE.Vector3(0, 8, 0)) < 2) return;
  motor.volar(motor.camara.position.toArray(), [0, 8, 0], 600);
});
// RECORRIDO GUIADO (v0.3): zona → nivel → la cámara se para frente a esas filas.
// Las zonas están medidas a 20 m del borde de la cancha; cada nivel queda a otra distancia y altura.
const NIVEL_EN = { BAJA: { d: 8, y: 5 }, PLATEA: { d: 19, y: 10 }, VIP: { d: 3, y: 3 }, PALCO: { d: 25, y: 15.5 }, ALTA: { d: 31, y: 29 } };
let zonaActual = null;
function acercar() {
  const z = J.zonas[zonaActual], n = NIVEL_EN[E.nivel]; if (!z || !n) return false;
  const L = Math.hypot(z.x, z.z), ux = z.x / L, uz = z.z / L, tx = z.x + ux * (n.d - 20), tz = z.z + uz * (n.d - 20);
  irA([tx - ux * 40, n.y + 8, tz - uz * 40], [tx, n.y, tz], 1300); return true;
}
$$('[data-zona]').forEach((b) => b.addEventListener('click', () => {
  zonaActual = b.dataset.zona; $$('[data-zona]').forEach((o) => o.classList.toggle('activo', o === b));
  if (acercar()) return;
  const z = J.zonas[zonaActual]; irA([-z.x * 0.5, 70, -z.z * 0.5], [z.x * 0.95, 14, z.z * 0.95]);
}));
$$('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
  if (E.vista) return; const t = motor.control.target, f = +b.dataset.zoom;
  const d = limitar(motor.camara.position.distanceTo(t) * f, 9, 520), pos = motor.camara.position.clone().sub(t).setLength(d).add(t);
  motor.volar(pos.toArray(), t.toArray(), 350);
}));
function grupo(selector, alElegir) { $$(selector).forEach((b) => b.addEventListener('click', () => { $$(selector).forEach((o) => o.classList.toggle('activo', o === b)); alElegir(b); })); }
grupo('[data-nivel]', (b) => {
  E.nivel = b.dataset.nivel; pintarTodo();
  if (E.nivel === 'VIP') { zonaActual = 'ORIENTE'; $$('[data-zona]').forEach((o) => o.classList.toggle('activo', o.dataset.zona === 'ORIENTE')); }
  if (acercar() && movil) plegar(true);
});

// ---------- Horario: la luz real según la hora de Guadalajara, o la que escojas ----------
const horaFija = parseFloat(new URLSearchParams(location.search).get('hora')); // ?hora=17.5 para verlo a otra hora
function horaGDL() { if (horaFija >= 0) return horaFija; const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':'); return +p[0] + p[1] / 60; }
const porHora = () => { const h = horaGDL(); return h >= 7.4 && h < 16.9 ? 'dia' : h >= 16.9 && h < 18.4 ? 'tarde' : 'noche'; }; // en noviembre el sol se mete ~18:05
let horarioElegido = 'ahora';
// v0.5: sin botones. La luz es la de la hora real; cada minuto se revisa.
function ponerHorario() { const real = porHora(), h = horaGDL(), clave = real + Math.floor(h * 6); if (clave === horarioElegido) return; horarioElegido = clave; motor.horario(real, h); J.ponerNoche(real === 'noche'); } // cada 10 min el sol se mueve a donde anda
horarioElegido = ''; ponerHorario(); setInterval(ponerHorario, 60000);

// ---------- Panel de celular: se pliega para ver el estadio ----------
const panel = $('.panel');
function plegar(si) { panel.classList.toggle('plegado', si); $('#manija').setAttribute('aria-expanded', String(!si)); }
if (movil) plegar(true); // v0.8: primero se ve el estadio; el panel se abre al tocarlo
$('#manija').addEventListener('click', () => plegar(!panel.classList.contains('plegado')));
grupo('[data-color]', (b) => { E.color = b.dataset.color; document.body.dataset.color = E.color; pintarTodo(); });
$('#techo').addEventListener('click', (e) => { E.techo = !E.techo; e.currentTarget.classList.toggle('activo', E.techo); e.currentTarget.setAttribute('aria-pressed', E.techo); });

// ---------- Arranque ----------
$$('[data-n="lugares"]').forEach((n) => (n.textContent = J.total.lugares.toLocaleString('es-MX')));
$$('[data-n="palcos"]').forEach((n) => (n.textContent = J.total.palcos.toLocaleString('es-MX')));
document.body.dataset.color = E.color;
pintarTodo(); listar(); medir();
motor.camara.position.copy(CLAVES[0].pos); mira.copy(CLAVES[0].mira);
if (location.hash === '#explorar') setTimeout(() => scrollTo(0, pin.offsetTop + 2), 60);

// En computadora el panel tapa la derecha: se corre el encuadre para que el estadio quede centrado en lo que sí se ve.
let corrimiento = 0, subida = 0;
function encuadrar(k) {
  const meta = E.modo === 'explorar' && !movil ? 183 : 0;
  const w = motor.lienzo.clientWidth, h = motor.lienzo.clientHeight;
  const metaY = movil ? (E.modo === 'explorar' ? h * (panel.classList.contains('plegado') ? 0.02 : 0.2) : E.modo === 'historia' ? h * 0.13 : 0) : 0; // en celular, lo que tapa es la parte de abajo
  corrimiento += (meta - corrimiento) * k; subida += (metaY - subida) * k;
  if (Math.abs(corrimiento) < 0.5 && Math.abs(subida) < 0.5) motor.camara.clearViewOffset(); else motor.camara.setViewOffset(w, h, corrimiento, subida, w, h);
}
let antesT = performance.now();
function cuadro() {
  requestAnimationFrame(cuadro);
  const ahora = performance.now(), k = 1 - Math.exp(-((ahora - antesT) / 1000) * 3.4); antesT = ahora; // suavizado que no depende de la velocidad del equipo
  if (pausa) return;
  if (E.modo === 'historia') {
    claveEn(E.p); motor.camara.position.lerp(tmpPos, k); mira.lerp(tmpMira, k);
    motor.camara.lookAt(mira); motor.control.target.copy(mira);
  } else if (rodeo) {
    const f = rodeo.f0 + (ahora - rodeo.t0) / 90000, [x, z] = enContorno(78, f), [mx, mz] = enContorno(46, f + 0.01); // desde la orilla de la calle, a ~30 m de la fachada
    motor.camara.position.set(x, 9, z); motor.control.target.set(mx, 13, mz); motor.camara.lookAt(motor.control.target);
  } else if (!motor.avanzarVuelo()) { motor.control.update(); if (!E.vista) limitarCamara(motor.camara.position); } // muros: no se entra al concreto
  if (J.partido.visible) J.animarPartido(ahora / 1000, movil);
  uTiempo.value = ahora / 1000; uFiesta.value += ((J.enGol() ? 1 : 0) - uFiesta.value) * 0.08;
  if (pendiente) { ponerHover(motor.lugarEn(pendiente.clientX, pendiente.clientY, visibles()), pendiente); pendiente = null; }
  encuadrar(k);
  revelar();
  motor.render.render(motor.escena, motor.camara); motor.cuidar(ahora);
}
cuadro();
$('#carga').classList.add('lista');
