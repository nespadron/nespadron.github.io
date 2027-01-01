// ESPACIO: Estadio Jalisco (modelo espacial + lugares seleccionables)
// ------------------------------------------------------------------
// Este archivo solo sabe de GEOMETRÍA: dónde está cada grada, cada butaca y
// cada palco. No sabe de precios ni de disponibilidad (eso vive en datos.js)
// ni de cámara o clics (eso vive en motor.js y main.js).
//
// Qué es real y qué no:
//  - Forma en planta (rectángulo de esquinas redondas), techo en todo el
//    contorno, gradas bajas de concreto, palcos en tres niveles, butacas
//    amarillas con franjas azules: tomado de fotografías públicas.
//  - 28 gradas abajo y 24 arriba: ficha pública del estadio.
//  - Las MEDIDAS en metros, las secciones y la numeración son aproximadas
//    o inventadas para la demostración. No es un plano.
import * as THREE from 'three';
import { curtir } from './realismo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const M = 720; // puntos con los que se dibuja cada anillo

// Medidas base (metros). El eje largo de la cancha corre sobre Z (norte-sur).
export const G = {
  A: 48,          // semieje corto del borde interior de la tribuna (oriente-poniente)
  B: 66,          // semieje largo (norte-sur)
  N: 2.5,         // qué tan "cuadrado" es el óvalo (2 = elipse)
  PASO: 0.55,     // ancho de un lugar
  FONDO: 0.8,     // fondo de una fila
  SECCIONES: 36,  // gajos en que se parte la tribuna
  PASILLO: 0.7,   // medio pasillo a cada lado de la sección
};

// Niveles de tribuna, de adentro hacia afuera.
export const NIVELES = [
  { clave: 'BAJA',   corto: 'BAJ', nombre: 'Grada baja', tipo: 'butaca',  filas: 18, d0: 0.8,  y0: 1.75, sube: 0.36 },
  { clave: 'PLATEA', corto: 'PLA', nombre: 'Platea',     tipo: 'butaca', filas: 10, d0: 15.2, y0: 8.23, sube: 0.36 },
  { clave: 'ALTA',   corto: 'ALT', nombre: 'Grada alta', tipo: 'butaca', filas: 24, d0: 22,   y0: 23.4, sube: 0.55 },
];
export const PALCOS = { clave: 'PALCO', corto: 'PAL', nombre: 'Palcos', d: 26, alturas: [12.2, 15.5, 18.8], porSeccion: 6 };

// COLORES DE HOY (fotos que mandó Néstor el 17 nov 2026 y video de @mexicoendronegdl): butacas ROJAS abajo y
// en medio, arriba rojo oscuro con secciones grises, pasillos AMARILLOS y "ACADEMIA" en butacas blancas.
const ROJO_BUTACA = new THREE.Color('#c62a3a'), ROJO_ALTO = new THREE.Color('#8e2634'), GRIS_ALTO = new THREE.Color('#858a92');
const BLANCO_BUTACA = new THREE.Color('#f1f1ef'), VINO_VIP = new THREE.Color('#131417'); // el VIP va en negro (pedido suyo): no se confunde con el gris ni con ocupado
const AMARILLO = ROJO_BUTACA, AZUL = ROJO_ALTO; // nombres viejos, colores nuevos
// La N DE NÉSTOR en la grada baja oriente (v0.6, pedido suyo en lugar de "ACADEMIA"): se dibujan los dos
// polígonos de su logo en un canvas y cada butaca pregunta si cae dentro de la N.
const LETRAS = (() => {
  const w = 92, h = 88, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff';
  for (const pts of [[5, 0, 11.5, 0, 34, 22.5, 34, 0, 46, 0, 46, 41], [41, 44, 34.5, 44, 12, 21.5, 12, 44, 0, 44, 0, 3]]) { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i] * 2, pts[i + 1] * 2); g.closePath(); g.fill(); }
  return { d: g.getImageData(0, 0, w, h).data, w, h };
})();
const SECCIONES_LETRAS = [34, 35, 0, 1];
function enLetra(k, j, n, f, filas) {
  const pos = SECCIONES_LETRAS.indexOf(k); if (pos < 0 || f < FILAS_VIP) return false; // la N va arriba de los Palcos VIP
  const u = (pos + (j + 0.5) / n) / SECCIONES_LETRAS.length, v = 1 - (f - FILAS_VIP + 0.5) / (filas - FILAS_VIP);
  const x = Math.floor(u * LETRAS.w), y = Math.floor(v * LETRAS.h); return LETRAS.d[(y * LETRAS.w + x) * 4 + 3] > 120;
}
// ZONA VIP (v0.9, PLANO OFICIAL "Aforo Monumental Estadio Jalisco", marzo 2026, que mandó Néstor): los
// PALCOS VIP están en planta baja ORIENTE, al centro, en las primeras filas junto a la cancha (768 lugares).
const SECCIONES_VIP = new Set([34, 35, 0, 1]), FILAS_VIP = 5;
// Nombres de zona del plano oficial (lo que dice el boleto)
function zonaComercial(nv, zona, k, f) {
  const cab = zona === 'NORTE' || zona === 'SUR', lado = zona[0] + zona.slice(1).toLowerCase();
  if (nv.clave === 'ALTA') return cab ? `Zona "C" ${lado}` : `Zona "B" ${lado}`;
  if (nv.clave === 'BAJA' && SECCIONES_VIP.has(k) && f < FILAS_VIP) return 'Palcos VIP';
  if (nv.clave === 'PLATEA' && SECCIONES_VIP.has(k)) return 'Plateas';
  return cab ? `Zona "A" ${lado}` : `Preferente ${lado}`;
}
const CONCRETO_BANCA = new THREE.Color('#d2d5d9'), VIDRIO = new THREE.Color('#4d6275'); // vidrio entintado de los palcos

// ---------- La curva ----------
// Tabla de un "óvalo cuadrado" (superelipse) de tamaño 1. Cada anillo del
// estadio es esta misma curva estirada, por eso todos quedan alineados.
const cu = new Float32Array(M), su = new Float32Array(M);
for (let i = 0; i < M; i++) {
  const u = (i / M) * TAU, c = Math.cos(u), s = Math.sin(u);
  cu[i] = Math.sign(c) * Math.abs(c) ** (2 / G.N);
  su[i] = Math.sign(s) * Math.abs(s) ** (2 / G.N);
}
// Anillo a "d" metros hacia afuera del borde interior. Guarda sus puntos y
// la distancia recorrida hasta cada punto (para repartir butacas parejo).
export function anillo(d) {
  const a = G.A + d, b = G.B + d;
  const x = new Float32Array(M + 1), z = new Float32Array(M + 1), s = new Float32Array(M + 1);
  for (let i = 0; i <= M; i++) {
    x[i] = a * cu[i % M]; z[i] = b * su[i % M];
    if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
  }
  return { a, b, x, z, s, largo: s[M] };
}
const lerp = (p, q, t) => p + (q - p) * t;
function puntoEn(r, f) { const i = Math.min(Math.floor(f), M - 1), t = f - i; return [lerp(r.x[i], r.x[i + 1], t), lerp(r.z[i], r.z[i + 1], t)]; }
function distanciaEn(r, f) { const i = Math.min(Math.floor(f), M - 1); return lerp(r.s[i], r.s[i + 1], f - i); }
function indiceEn(r, s) { // índice (con decimales) donde el anillo lleva "s" metros recorridos
  let lo = 0, hi = M;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (r.s[mid] <= s) lo = mid; else hi = mid; }
  return lo + (s - r.s[lo]) / ((r.s[hi] - r.s[lo]) || 1);
}
function normalEn(r, x, z) { // hacia afuera del estadio
  const p = G.N - 1;
  const nx = Math.sign(x) * Math.abs(x / r.a) ** p / r.a, nz = Math.sign(z) * Math.abs(z / r.b) ** p / r.b;
  const l = Math.hypot(nx, nz) || 1; return [nx / l, nz / l];
}

// Dónde empieza y acaba cada sección (mismos índices para todos los anillos).
const REF = anillo(20);
const BORDES = Array.from({ length: G.SECCIONES + 1 }, (_, k) => indiceEn(REF, (REF.largo * k) / G.SECCIONES));
function zonaDe(k) {
  const [x, z] = puntoEn(REF, (BORDES[k] + BORDES[k + 1]) / 2);
  if (Math.abs(x) / REF.a >= Math.abs(z) / REF.b) return x > 0 ? 'ORIENTE' : 'PONIENTE';
  return z > 0 ? 'SUR' : 'NORTE';
}

// ---------- Piezas de construcción ----------
// Listón: superficie entre dos anillos (sirve para gradas, muros y techo).
function liston(dA, yA, dB, yB, material) {
  const rA = anillo(dA), rB = anillo(dB), pos = new Float32Array((M + 1) * 6), uv = new Float32Array((M + 1) * 4), idx = [];
  for (let i = 0; i <= M; i++) {
    pos.set([rA.x[i], yA, rA.z[i], rB.x[i], yB, rB.z[i]], i * 6);
    uv.set([rA.s[i] / 6, 0, rA.s[i] / 6, 1], i * 4); // u: cada 6 m se repite la textura; v: de un anillo al otro
    if (i < M) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}
function lazo(d, y, material) { // contorno de un anillo, para el "plano"
  const r = anillo(d), pts = [];
  for (let i = 0; i < M; i += 2) pts.push(new THREE.Vector3(r.x[i], y, r.z[i]));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), material);
}

function texturaCancha() {
  const E = 16, w = 68 * E, h = 105 * E, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  // Franjas de corte (como las deja la podadora) + miles de briznas de otro tono + desgaste en las áreas.
  for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#5b8a43' : '#4c7a39'; g.fillRect(0, (i * h) / 20, w, h / 20 + 1); }
  const tonos = ['rgba(104,142,72,.5)', 'rgba(56,94,44,.5)', 'rgba(132,158,86,.32)', 'rgba(44,76,36,.4)'];
  for (let i = 0; i < 90000; i++) { g.fillStyle = tonos[i % 4]; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 2.5 + Math.random() * 3); }
  for (const [cx, cy, r] of [[w / 2, 2.5 * E, 9 * E], [w / 2, h - 2.5 * E, 9 * E], [w / 2, h / 2, 6 * E]]) { // tierra donde más se pisa
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(120,98,60,.32)'); gr.addColorStop(1, 'rgba(120,98,60,0)'); g.fillStyle = gr; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  }
  g.strokeStyle = 'rgba(244,246,240,.92)'; g.lineWidth = 0.14 * E * 1.6; g.fillStyle = '#f2f5ee';
  const m = 0.3 * E, R = (x, y, ww, hh) => g.strokeRect(x, y, ww, hh);
  R(m, m, w - 2 * m, h - 2 * m);
  g.beginPath(); g.moveTo(m, h / 2); g.lineTo(w - m, h / 2); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 9.15 * E, 0, TAU); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 0.3 * E, 0, TAU); g.fill();
  for (const lado of [0, 1]) {
    const y0 = lado ? h - m : m, dir = lado ? -1 : 1;
    R(w / 2 - 20.16 * E, lado ? y0 - 16.5 * E : y0, 40.32 * E, 16.5 * E);
    R(w / 2 - 9.16 * E, lado ? y0 - 5.5 * E : y0, 18.32 * E, 5.5 * E);
    g.beginPath(); g.arc(w / 2, y0 + dir * 11 * E, 0.3 * E, 0, TAU); g.fill();
    g.beginPath(); g.arc(w / 2, y0 + dir * 11 * E, 9.15 * E, lado ? Math.PI + 0.93 : 0.93, lado ? TAU - 0.93 : Math.PI - 0.93); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- Texturas pintadas en código (v0.3) ----------
// Sin fotos ni archivos: se dibujan en un <canvas> y se pegan a la superficie.
// Las gradas llevan una franja clara (huella, donde se pisa) y una oscura
// (peralte, el escalón) por cada fila: así se "leen" los escalones de lejos.
function ruido(g, w, h, fuerza) {
  for (let i = 0; i < w * h * 0.06; i++) { g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * fuerza})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
}
function texturaGradas(filas, huella, peralte) {
  const w = 128, h = filas * 24, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  for (let f = 0; f < filas; f++) { g.fillStyle = huella; g.fillRect(0, f * 24, w, 17); g.fillStyle = peralte; g.fillRect(0, f * 24 + 17, w, 7); }
  ruido(g, w, h, 0.12);
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(w - 6, 0, 6, h); // junta de colado cada tramo
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function texturaConcreto(tono) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = tono; g.fillRect(0, 0, 128, 128); ruido(g, 128, 128, 0.14);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(124, 0, 4, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function texturaRed() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.strokeStyle = 'rgba(245,245,245,.95)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 16); g.lineTo(16, 0); g.lineTo(32, 16); g.lineTo(16, 32); g.closePath(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function texturaPiedra() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#5b5148'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) { // piedras irregulares con su junta oscura
    const x = Math.random() * 256, y = Math.random() * 256, r = 14 + Math.random() * 18, tono = 120 + Math.random() * 70;
    g.fillStyle = `rgb(${tono},${tono - 12},${tono - 26})`; g.beginPath();
    for (let a = 0; a < 7; a++) { const ang = (a / 7) * TAU, rr = r * (0.7 + Math.random() * 0.4); g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.75); }
    g.closePath(); g.fill(); g.strokeStyle = 'rgba(30,26,22,.8)'; g.lineWidth = 2; g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ALREDEDORES (v0.5): siguen la foto aérea de 2026 (Metropoli/Informador): avenidas, estacionamiento con
// coches, plaza con monumento, estación techada, árboles y colonias. El trazo es APROXIMADO.
function alrededores(grupo, mat, conMapa, ligero, datos) {
  // POSTES DE LUZ con base a franjas amarilla y negra (reel de la fachada)
  { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#111' : '#f2c400'; g.fillRect(0, i * 8, 8, 8); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const rp = anillo(57), n = 28;
    const postes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 10, 8).translate(0, 5, 0), mat('#4f5f7a'), n), bases = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 1.4, 10).translate(0, 0.7, 0), mat('#ffffff', { map: t }), n), o2 = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const [x, z] = puntoEn(rp, indiceEn(rp, (rp.largo * (i + 0.3)) / n)); o2.position.set(x, -0.5, z); o2.updateMatrix(); postes.setMatrixAt(i, o2.matrix); bases.setMatrixAt(i, o2.matrix); }
    grupo.add(postes, bases); }
  if (datos) return entornoReal(grupo, mat, conMapa, ligero, datos);
  const o = new THREE.Object3D(), plano = (w, d, x, z, m, y = -0.5) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); grupo.add(p); return p; };
  const asfalto = mat('#2f3034'), banqueta = mat('#a29f97'), linea = mat('#e9e6dc'), camellon = mat('#4f7a3c');
  grupo.add(liston(60, -0.52, 76, -0.52, asfalto));                          // la calle que rodea el estadio
  plano(34, 1500, -122, 0, asfalto, -0.51); plano(5, 1500, -122, 0, camellon, -0.49);   // avenida poniente con camellón
  plano(1500, 30, 0, 150, asfalto, -0.51); plano(1500, 4, 0, 150, camellon, -0.49);     // avenida sur
  for (let x = -700; x < 700; x += 9) plano(4, 0.25, x, 141, linea, -0.48);             // rayas de carril
  const est = new THREE.Mesh(new THREE.BoxGeometry(70, 0.4, 7), mat('#f2f3f1')); est.position.set(60, 4, 150); grupo.add(est); // estación techada
  for (let x = 30; x <= 90; x += 10) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), mat('#c9ccd0')); p.position.set(x, 2, 150); grupo.add(p); }
  // Plaza con monumento al sur
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(18, 40), banqueta); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, -0.48, 112); grupo.add(plaza);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 3, 16), mat('#d8d4ca')); pedestal.position.set(0, 1.5, 112); grupo.add(pedestal);
  const estatua = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 4, 10), mat('#3d3a35')); estatua.position.set(0, 5, 112); grupo.add(estatua);
  // Estacionamiento al oriente, con cajones pintados y coches
  const tCajones = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#3a3b3f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, 4, 64); g.fillRect(0, 62, 128, 3); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 10); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  plano(110, 130, 140, -10, mat('#ffffff', { map: tCajones }), -0.5);
  const colores = ['#e8e8e8', '#1c1d20', '#9aa0a6', '#b3202a', '#2d4f8a', '#c9c2b2', '#5b6168'].map((c) => new THREE.Color(c));
  const coches = [];
  for (let x = 90; x < 192; x += 2.75) for (let z = -72; z < 52; z += 13) { if (Math.random() < 0.7) coches.push([x, z + (Math.random() < 0.5 ? 0 : 6.4)]); }
  const autos = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(1.8, 0.75, 4.3).translate(0, 0.55, 0), new THREE.BoxGeometry(1.6, 0.55, 2.3).translate(0, 1.18, -0.2)]), mat('#ffffff'), coches.length);
  coches.forEach(([x, z], i) => { o.position.set(x, -0.5, z); o.rotation.set(0, (Math.random() - 0.5) * 0.06, 0); o.updateMatrix(); autos.setMatrixAt(i, o.matrix); autos.setColorAt(i, colores[i % colores.length]); });
  grupo.add(autos);
  // Árboles: alrededor de la plaza del estadio, en las avenidas y en el estacionamiento
  const pos = [];
  { const rb = anillo(83); for (let i = 0; i < 70; i++) { const [x, z] = puntoEn(rb, indiceEn(rb, (rb.largo * (i + 0.5)) / 70)); pos.push([x, z]); } } // banqueta de enfrente: ya no tapan la fachada
  for (let z = -600; z < 600; z += 22) pos.push([-122, z]);
  for (let x = -600; x < 600; x += 22) pos.push([x, 150]);
  for (let i = 0; i < 40; i++) pos.push([92 + Math.random() * 96, -74 + Math.random() * 126]);
  const troncos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 6).translate(0, 1.5, 0), mat('#5a4330'), pos.length);
  const copas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.2, 1).translate(0, 5, 0), mat('#ffffff'), pos.length);
  const verdes = ['#2f6b34', '#3b7a3a', '#2a5e30', '#4a8540'].map((c) => new THREE.Color(c));
  pos.forEach(([x, z], i) => { const s = 0.8 + Math.random() * 0.6; o.position.set(x, -0.5, z); o.rotation.set(0, Math.random() * TAU, 0); o.scale.set(s, s, s); o.updateMatrix(); troncos.setMatrixAt(i, o.matrix); copas.setMatrixAt(i, o.matrix); copas.setColorAt(i, verdes[i % 4]); });
  o.scale.set(1, 1, 1); grupo.add(troncos, copas);
  // Colonias: manzanas de casas de 1 a 3 pisos (Guadalajara: beige, terracota, blanco, salmón)
  const casas = [], paso = ligero ? 24 : 17;
  for (let x = -560; x <= 560; x += paso) for (let z = -560; z <= 560; z += paso) {
    const r = Math.hypot(x / 1.1, z); if (r < 175 || r > 600) continue;
    if (Math.abs(x + 122) < 26 || Math.abs(z - 150) < 24) continue;            // avenidas
    if (x > 80 && x < 200 && z > -82 && z < 62) continue;                        // estacionamiento
    if ((Math.round(x / paso) % 6 === 0) || (Math.round(z / paso) % 6 === 0)) continue; // calles de la colonia
    if (Math.random() < 0.12) continue;
    casas.push([x + (Math.random() - 0.5) * 3, z + (Math.random() - 0.5) * 3, 3 + Math.floor(Math.random() * 3) * 3 + Math.random()]);
  }
  const tonos = ['#d9c7a8', '#c47a55', '#ece6da', '#d79a7f', '#b9a58a', '#e6d3b3', '#9f6f55'].map((c) => new THREE.Color(c));
  const manz = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat('#ffffff', { userData: { tipo: 'ciudad' } }), casas.length);
  casas.forEach(([x, z, h], i) => { o.position.set(x, -0.5, z); o.rotation.set(0, 0, 0); o.scale.set(paso * 0.82, h, paso * 0.82); o.updateMatrix(); manz.setMatrixAt(i, o.matrix); manz.setColorAt(i, tonos[i % tonos.length]); });
  o.scale.set(1, 1, 1); grupo.add(manz);
}

// ENTORNO REAL (v0.8): calles, estacionamientos, edificios, parques y la Plaza de Toros Nuevo Progreso, de
// OpenStreetMap (© colaboradores de OpenStreetMap, ODbL). El mapa se giró para que la cancha quede como en el
// modelo; la cancha de OSM mide 69.8 × 107 m y el contorno del estadio 113 m del centro: la escala del modelo cuadra.
function entornoReal(grupo, mat, conMapa, ligero, D) {
  const o = new THREE.Object3D(), N = G.N;
  const fueraDe = (x, z, d) => (Math.abs(x) / (G.A + d)) ** N + (Math.abs(z) / (G.B + d)) ** N > 1;
  // Plaza peatonal alrededor del estadio: el espacio para caminar antes de cualquier calle o coche
  grupo.add(liston(60, -0.52, 80, -0.52, conMapa('#b5afa4')));
  const forma = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); return s; };
  const plana = (pts, m, y) => { const g = new THREE.ShapeGeometry(forma(pts)); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const me = new THREE.Mesh(g, m); me.receiveShadow = true; grupo.add(me); return me; };
  const adentro = (x, z, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  // Calles: una cinta por calle con su ancho real según el tipo
  const segs = [], cintas = { asf: [], bus: [] };
  for (const c of D.calles) {
    const pos = [], w = c.a / 2;
    for (let i = 0; i < c.p.length - 1; i++) {
      const [x1, z1] = c.p[i], [x2, z2] = c.p[i + 1], L = Math.hypot(x2 - x1, z2 - z1) || 1, nx = (-(z2 - z1) / L) * w, nz = ((x2 - x1) / L) * w, y = c.t === 'busway' ? -0.45 : -0.47;
      pos.push(x1 + nx, y, z1 + nz, x2 + nx, y, z2 + nz, x1 - nx, y, z1 - nz, x1 - nx, y, z1 - nz, x2 + nx, y, z2 + nz, x2 - nx, y, z2 - nz);
      segs.push([x1, z1, x2, z2, w]);
    }
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    (c.t === 'busway' ? cintas.bus : cintas.asf).push(g);
  }
  for (const [k, color] of [['asf', '#36373c'], ['bus', '#7b2a2e']]) if (cintas[k].length) { const m = new THREE.Mesh(mergeGeometries(cintas[k]), mat(color, { side: THREE.DoubleSide })); m.receiveShadow = true; grupo.add(m); }
  const cercaDeCalle = (x, z, holgura) => segs.some(([x1, z1, x2, z2, w]) => { const dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / L2)); return Math.hypot(x - (x1 + t * dx), z - (z1 + t * dz)) < w + holgura; });
  // Estacionamientos reales: piso con cajones pintados y coches, dejando libre el paso peatonal
  const tCaj = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#3e3f44'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, 3, 40); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 2.75, 1 / 6.5); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const coches = [], colores = ['#e8e8e8', '#1c1d20', '#9aa0a6', '#b3202a', '#2d4f8a', '#c9c2b2', '#5b6168'].map((c) => new THREE.Color(c));
  for (const pts of D.estacionamientos) {
    plana(pts, mat('#ffffff', { map: tCaj }), -0.49);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 2.75) for (let z = Math.min(...zs), fila = 0; z < Math.max(...zs); z += 6.5, fila++) {
      if (fila % 3 === 2 || Math.random() > 0.62) continue;                 // pasillo de circulación cada dos filas
      if (!adentro(x, z, pts) || !fueraDe(x, z, 86) || !adentro(x + 3.5, z, pts) || !adentro(x - 3.5, z, pts) || !adentro(x, z + 4, pts) || !adentro(x, z - 4, pts)) continue;
      coches.push([x, z]);
    }
  }
  if (coches.length) {
    const autos = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(1.8, 0.75, 4.3).translate(0, 0.55, 0), new THREE.BoxGeometry(1.6, 0.55, 2.3).translate(0, 1.18, -0.2)]), mat('#ffffff'), coches.length);
    coches.forEach(([x, z], i) => { o.position.set(x, -0.5, z); o.rotation.set(0, (Math.random() - 0.5) * 0.05, 0); o.updateMatrix(); autos.setMatrixAt(i, o.matrix); autos.setColorAt(i, colores[i % colores.length]); });
    autos.castShadow = true; grupo.add(autos);
  }
  // Parques con sus árboles
  const arboles = [];
  for (const pts of D.parques) {
    plana(pts, mat('#4c7a3b'), -0.48);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    for (let i = 0; i < 60; i++) { const x = Math.min(...xs) + Math.random() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + Math.random() * (Math.max(...zs) - Math.min(...zs)); if (adentro(x, z, pts) && fueraDe(x, z, 84)) arboles.push([x, z]); }
  }
  { const rb = anillo(84); for (let i = 0; i < 64; i++) { const [x, z] = puntoEn(rb, indiceEn(rb, (rb.largo * (i + 0.5)) / 64)); if (!D.estacionamientos.some((p) => adentro(x, z, p))) arboles.push([x, z]); } }
  if (arboles.length) {
    const troncos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 6).translate(0, 1.5, 0), mat('#5a4330'), arboles.length), copas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.2, 1).translate(0, 5, 0), mat('#ffffff'), arboles.length);
    const verdes = ['#2f6b34', '#3b7a3a', '#2a5e30', '#4a8540'].map((c) => new THREE.Color(c));
    arboles.forEach(([x, z], i) => { const s = 0.8 + Math.random() * 0.5; o.position.set(x, -0.5, z); o.rotation.set(0, Math.random() * TAU, 0); o.scale.set(s, s, s); o.updateMatrix(); troncos.setMatrixAt(i, o.matrix); copas.setMatrixAt(i, o.matrix); copas.setColorAt(i, verdes[i % 4]); });
    o.scale.set(1, 1, 1); copas.castShadow = true; grupo.add(troncos, copas);
  }
  // Edificios de OSM con su altura (o 1-3 pisos si no la trae) y casas en las manzanas que OSM no dibuja
  const tonos = ['#d9c7a8', '#c47a55', '#ece6da', '#d79a7f', '#b9a58a', '#e6d3b3', '#9f6f55'];
  const porTono = tonos.map(() => []);
  D.edificios.forEach((b, i) => { const h = b.h || 3 + (i % 3) * 3; const g = new THREE.ExtrudeGeometry(forma(b.p), { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, -0.5, 0); porTono[i % tonos.length].push(g); });
  const ocupados = [...D.estacionamientos, ...D.parques, ...D.edificios.map((b) => b.p), ...(D.plaza_toros ? [D.plaza_toros.p] : [])];
  const paso = ligero ? 22 : 16, caja = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), casas = [];
  for (let x = -640; x <= 640; x += paso) for (let z = -640; z <= 640; z += paso) {
    if (Math.hypot(x, z) > 650 || !fueraDe(x, z, 90)) continue;
    if (cercaDeCalle(x, z, paso * 0.45) || ocupados.some((p) => adentro(x, z, p))) continue;
    if (Math.random() < 0.1) continue;
    casas.push([x, z, 3 + Math.floor(Math.random() * 3) * 3 + Math.random()]);
  }
  casas.forEach(([x, z, h], i) => { porTono[i % tonos.length].push(caja.clone().scale(paso * 0.78, h, paso * 0.78).translate(x, -0.5, z)); });
  porTono.forEach((gs, i) => { if (!gs.length) return; const m = new THREE.Mesh(mergeGeometries(gs.map((g) => g.index ? g.toNonIndexed() : g)), mat(tonos[i], { userData: { tipo: 'ciudad' } })); m.castShadow = m.receiveShadow = true; grupo.add(m); });
  // Plaza de Toros Nuevo Progreso, vecina del estadio
  if (D.plaza_toros) { const g = new THREE.ExtrudeGeometry(forma(D.plaza_toros.p), { depth: 14, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, -0.5, 0); const m = new THREE.Mesh(g, mat('#d8d0c2')); m.castShadow = m.receiveShadow = true; grupo.add(m); }
}

// ---------- Construcción completa ----------
export function construirJalisco({ ligero = false } = {}) {
  const plano = new THREE.Group(), solido = new THREE.Group(), techo = new THREE.Group(), lugares = new THREE.Group();
  const mats = { solidos: [], techo: [], lineas: [], lugares: [] };
  const mat = (color, extra = {}) => { const m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, transparent: true, ...extra }); mats.solidos.push(m); return m; };
  const conMapa = (tono) => mat('#ffffff', { map: texturaConcreto(tono) });
  const blancoMarco = mat('#eceeef');
  const concreto = conMapa('#8f959b'), concretoOsc = conMapa('#4a5058'), concretoClaro = conMapa('#b9bcbf'), azulMuro = mat('#2a2d33'), blanco = mat('#e3b923'); // frente de palcos oscuro y barandal amarillo

  // Suelo de la cancha: óvalo de pasto oscuro + cancha con sus líneas
  const r0 = anillo(0.3), forma = new THREE.Shape();
  for (let i = 0; i < M; i += 2) (i ? forma.lineTo(r0.x[i], r0.z[i]) : forma.moveTo(r0.x[i], r0.z[i]));
  const pastoFuera = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#4a6b36'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(60,120,60,.5)' : 'rgba(20,70,35,.5)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 3); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.12, 0.12); return t; })();
  const ovalo = new THREE.Mesh(new THREE.ShapeGeometry(forma), mat('#ffffff', { map: pastoFuera })); ovalo.rotation.x = -Math.PI / 2; ovalo.position.y = 0.02; solido.add(ovalo);
  const cancha = new THREE.Mesh(new THREE.PlaneGeometry(68, 105), curtir(new THREE.MeshLambertMaterial({ map: texturaCancha(), transparent: true }), 'pasto', ligero)); // Lambert: recibe luz y sombra del techo
  cancha.rotation.x = -Math.PI / 2; cancha.position.y = 0.06; solido.add(cancha); mats.solidos.push(cancha.material);
  for (const s of [-1, 1]) { // porterías
    const marco = new THREE.Group(), tubo = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }); mats.solidos.push(tubo);
    const poste = (w, h, x, y) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), tubo); p.position.set(x, y, 0); marco.add(p); };
    poste(0.12, 2.44, -3.66, 1.22); poste(0.12, 2.44, 3.66, 1.22); poste(7.44, 0.12, 0, 2.44);
    // RED (v0.6): fondo, techo y lados con una textura de rombos transparente
    const red = (w, h) => { const t = texturaRed(); t.repeat.set(w / 0.14, h / 0.14); const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, depthWrite: false }); mats.solidos.push(m); return m; };
    const fondoR = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.0), red(7.32, 2)); fondoR.position.set(0, 1.0, s * 2.0); marco.add(fondoR);
    const techoR = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.05), red(7.32, 2.05)); techoR.position.set(0, 2.22, s * 1.0); techoR.rotation.x = Math.PI / 2 - s * 0.22; marco.add(techoR);
    for (const xl of [-3.66, 3.66]) { const lado = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.3), red(2, 2.3)); lado.position.set(xl, 1.15, s * 1.0); lado.rotation.y = Math.PI / 2; marco.add(lado); }
    marco.position.set(0, 0, s * 52.5); solido.add(marco);
  }

  // Gradas y estructura (cada "listón" es una superficie entre dos anillos)
  solido.add(liston(0.3, 0, 0.3, 1.5, mat('#ffffff', { map: texturaPiedra() }))); // muro de piedra al pie de la grada (fotos de 2025)
  solido.add(liston(0.3, 1.5, 23.4, 11.9, mat('#ffffff', { map: texturaGradas(28, '#7a8189', '#4b5158') }))); // grada baja + platea: 28 escalones pintados
  // PALCOS (v0.7): el muro corrido se quita para que se vean; quedan las losas, marcos blancos entre palco y
  // palco, la luz cálida del techo de cada uno y listones de anuncios entre niveles (como en las fotos).
  solido.add(liston(23.6, 11.9, 23.6, 12.2, azulMuro)); solido.add(liston(23.6, 21.5, 23.6, 22.6, azulMuro));
  // PASILLO frente a los palcos: el corredor plano por donde se camina, con su barandal amarillo
  solido.add(liston(22.75, 11.95, 23.6, 11.95, conMapa('#a9acaf'))); solido.add(liston(22.75, 11.95, 22.75, 12.95, blanco));
  { const tCinta = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 48; const g = c.getContext('2d');
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f4f4f2' : '#1b1d22'; g.fillRect(i * 128, 0, 128, 48); g.fillStyle = i % 2 ? '#c4162e' : '#ffffff'; g.font = '700 22px "Space Grotesk", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i % 2 ? 'MIRADOR' : 'GDL', i * 128 + 64, 25); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
    const cinta = mat('#ffffff', { map: tCinta });
    for (const y of [15.0, 18.3]) solido.add(liston(23.62, y - 0.05, 23.62, y + 0.45, cinta));
    const luzPalco = new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, side: THREE.DoubleSide }); mats.solidos.push(luzPalco);
    for (const y of [12.2, 15.5, 18.8]) { solido.add(liston(24.3, y + 2.5, 25.4, y + 2.5, luzPalco)); solido.add(liston(23.7, y - 0.1, 23.7, y + 0.05, blancoMarco)); }
    const rpm = anillo(24.15), nM = G.SECCIONES * PALCOS.porSeccion, marcos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 2.75, 0.2).translate(0, 1.37, 0), blancoMarco, nM * 3); let im = 0;
    for (let k = 0; k < G.SECCIONES; k++) { const sA = distanciaEn(rpm, BORDES[k]) + 0.3, sB = distanciaEn(rpm, BORDES[k + 1]) - 0.3, an = (sB - sA) / PALCOS.porSeccion;
      for (const y of PALCOS.alturas) for (let j = 0; j < PALCOS.porSeccion; j++) { const [x, z] = puntoEn(rpm, indiceEn(rpm, sA + j * an)); const o3 = new THREE.Object3D(); o3.position.set(x, y, z); o3.updateMatrix(); marcos.setMatrixAt(im++, o3.matrix); } }
    solido.add(marcos); }
  for (const y of PALCOS.alturas) solido.add(liston(23.4, y - 0.25, 24.6, y - 0.25, concretoOsc)); // losas de palcos
  solido.add(liston(21.6, 23.0, 41.6, 36.8, mat('#ffffff', { map: texturaGradas(24, '#9da2a8', '#5c6168') }))); // grada alta: 24 escalones
  solido.add(liston(21.6, 21.6, 21.6, 23.2, blanco));                 // barandal de la grada alta
  solido.add(liston(21.6, 24.25, 23.35, 24.25, conMapa('#b1b3b5')));  // PASILLO: corredor plano entre los palcos y la planta alta
  solido.add(liston(21.6, 23.0, 21.6, 24.25, concretoOsc)); solido.add(liston(21.62, 24.25, 21.62, 25.25, blanco)); // su frente y su barandal amarillo
  { // PALCO DE PRENSA: caja de vidrio oscuro arriba de la Zona "B" Oriente, al centro (plano oficial, 166 lugares)
    const rp2 = anillo(40.2), [px, pz] = puntoEn(rp2, 0), [nx2, nz2] = normalEn(rp2, px, pz);
    const prensa = new THREE.Mesh(new THREE.BoxGeometry(26, 3.4, 3.4), mat('#24272c')); prensa.position.set(px, 37.6, pz); prensa.rotation.y = Math.atan2(nx2, nz2); solido.add(prensa);
    const cristal = new THREE.Mesh(new THREE.PlaneGeometry(25, 1.6), mat('#5f7f9c')); cristal.position.set(px - nx2 * 1.72, 37.9, pz - nz2 * 1.72); cristal.rotation.y = Math.atan2(-nx2, -nz2); solido.add(cristal);
  }
  solido.add(liston(41.8, 30, 41.8, 38.4, concretoOsc));              // muro de fondo
  solido.add(liston(31, -0.5, 31, 23, concretoOsc));                // muro de los pasillos interiores: desde la calle ya no se ve la cancha entre las columnas
  for (const [y, dA] of [[7.5, 24], [14.5, 24], [21.5, 24], [29, 33]]) solido.add(liston(dA, y, 46, y, concretoOsc)); // entrepisos
  solido.add(liston(46, -0.5, 60, -0.5, conMapa('#8e8d88')));          // explanada de concreto
  // (los alrededores se arman desde main.js cuando llegan los datos de OpenStreetMap)
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(900, 72), conMapa('#3a3a41')); // la calle y los alrededores: recibe la sombra del estadio
  suelo.material.map.repeat.set(60, 60); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.62; solido.add(suelo);

  // FACHADA (v0.4, de fotos de stadiumdb.com): concreto aparente y abierto. Columnas en DIAGONAL
  // que forman "V" alrededor de todo el estadio, balcones volados en cada piso y rampas en zigzag.
  const o = new THREE.Object3D(), arriba3 = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const enAnillo = (d, s, y) => { const r = anillo(d), [x, z] = puntoEn(r, indiceEn(r, ((s % r.largo) + r.largo) % r.largo)); return new THREE.Vector3(x, y, z); };
  const largoRef = anillo(46).largo, nV = 64;
  const puntales = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), concretoClaro, nV * 2);
  for (let i = 0; i < nV; i++) {
    const s = (largoRef * i) / nV, base = enAnillo(43.8, s, 0);
    for (const lado of [-1, 1]) {
      const tope = enAnillo(47.6, s + lado * (largoRef / nV) * 0.5, 40.5);
      dir.subVectors(tope, base); const L = dir.length(); dir.normalize();
      o.position.copy(base).addScaledVector(dir, L / 2); o.quaternion.setFromUnitVectors(arriba3, dir); o.scale.set(1.7, L, 2.6); o.updateMatrix(); // macizas, como en el reel de la fachada
      puntales.setMatrixAt(i * 2 + (lado > 0 ? 1 : 0), o.matrix);
    }
  }
  o.scale.set(1, 1, 1); o.quaternion.identity(); solido.add(puntales);
  for (const y of [7.5, 14.5, 21.5, 29]) { solido.add(liston(46, y, 48.6, y, concreto)); solido.add(liston(48.6, y - 0.55, 48.6, y + 0.1, concretoClaro)); } // balcones volados
  solido.add(liston(46.1, 39.2, 46.1, 41, concreto));
  // RAMPAS (v0.8, como en el reel): torres de rampa pegadas a la fachada, entre puerta y puerta. Cada tramo es
  // largo y suave (sube medio piso en 22 m) y lleva PRETILES DE CONCRETO MACIZO de 1.2 m: de lejos se leen como
  // bandas en zigzag. Descansos alineados a la fachada en cada vuelta.
  const tramos = [], descansos = [], DR = 49.8, LT = 22, NT = 8, SUBE = 29 / NT;
  for (const fr of [0.08, 0.2, 0.42, 0.58, 0.8, 0.92]) { // entre puerta y puerta
    const s0 = largoRef * fr - LT / 2;
    for (let k = 0; k < NT; k++) {
      const ida = k % 2 === 0, a = enAnillo(DR, s0 + (ida ? 0 : LT), k * SUBE + 0.25), b = enAnillo(DR, s0 + (ida ? LT : 0), (k + 1) * SUBE + 0.25);
      tramos.push([a, b]); descansos.push([b, s0 + (ida ? LT + 2 : -2)]);
    }
  }
  const geoTramo = mergeGeometries([new THREE.BoxGeometry(3.4, 0.5, 1), new THREE.BoxGeometry(0.32, 1.2, 1).translate(-1.6, 0.85, 0), new THREE.BoxGeometry(0.32, 1.2, 1).translate(1.6, 0.85, 0)]);
  const rampas = new THREE.InstancedMesh(geoTramo, concretoClaro, tramos.length);
  tramos.forEach(([a, b], i) => { o.position.lerpVectors(a, b, 0.5); o.lookAt(b); o.scale.set(1, 1, a.distanceTo(b) + 0.4); o.updateMatrix(); rampas.setMatrixAt(i, o.matrix); });
  o.scale.set(1, 1, 1); solido.add(rampas);
  const desc = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(4, 0.5, 3.6), new THREE.BoxGeometry(4, 1.2, 0.32).translate(0, 0.85, 1.65)]), concretoClaro, descansos.length);
  descansos.forEach(([p, s2], i) => { const q = enAnillo(DR, s2, p.y), [nx, nz] = normalEn(anillo(DR), q.x, q.z); o.position.copy(q); o.rotation.set(0, Math.atan2(nx, nz), 0); o.updateMatrix(); desc.setMatrixAt(i, o.matrix); }); solido.add(desc);

  // PUERTAS: 12 accesos a nivel de calle con su letrero. La numeración y la ubicación son
  // APROXIMADAS; consta que existen la Puerta 5 y el Túnel 8 (comunicados del club, 2025).
  const rotulo = (texto) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#0d2a6e'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#ffffff'; g.font = '700 64px "Space Grotesk", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, 256, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true });
  };
  const hueco = mat('#07090c'), lona = mat('#f4f5f2'), azulAcceso = mat('#2456b8');
  // BASE DE PIEDRA a nivel de calle (reel de la fachada, 17 nov 2026)
  { const t = texturaPiedra(); const m = mat('#ffffff', { map: t }); solido.add(liston(45.2, -0.5, 45.2, 2.8, m)); }
  // PUERTAS del plano oficial: A y H al oriente (Calzada Independencia), B, C y D al sur, E, F y G al norte, y el acceso del Túnel 25 al poniente
  const PUERTAS = [['A', 0.03], ['B', 0.14], ['C', 0.25], ['D', 0.36], ['T25', 0.5], ['E', 0.64], ['F', 0.75], ['G', 0.86], ['H', 0.97]];
  for (let p = 0; p < PUERTAS.length; p++) {
    const s = largoRef * PUERTAS[p][1], pos = enAnillo(46.4, s, 0), [nx, nz] = normalEn(anillo(46.4), pos.x, pos.z), giro = Math.atan2(nx, nz);
    const puerta = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 0.8), hueco); puerta.position.set(pos.x, 1.7, pos.z); puerta.rotation.y = giro; solido.add(puerta);
    for (let e = 0; e < 4; e++) { // escalones azules frente a la puerta, con barandal azul
      const esc = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 0.5), azulAcceso); esc.position.set(pos.x + nx * (0.8 + e * 0.5), -0.4 + (3 - e) * 0.2, pos.z + nz * (0.8 + e * 0.5)); esc.rotation.y = giro; solido.add(esc);
    }
    for (const lado of [-1, 1]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 2.2), azulAcceso); const tx = Math.cos(giro), tz = -Math.sin(giro); bar.position.set(pos.x + nx * 1.6 + tx * lado * 2.6, 0.6, pos.z + nz * 1.6 + tz * lado * 2.6); bar.rotation.y = giro; solido.add(bar); }
    const m = rotulo(PUERTAS[p][0] === 'T25' ? 'TÚNEL 25' : 'PUERTA ' + PUERTAS[p][0]); mats.solidos.push(m);
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), m); letrero.position.set(pos.x + nx * 0.45, 4.1, pos.z + nz * 0.45); letrero.rotation.y = giro; solido.add(letrero);
    if ('ABGH'.includes(PUERTAS[p][0])) { // marquesina blanca de lona en los accesos principales (se ve en las fotos)
      const techito = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6, 20, 1, true, -Math.PI / 2, Math.PI), lona);
      techito.rotation.set(0, giro, Math.PI / 2); techito.position.set(pos.x + nx * 3.4, 4.6, pos.z + nz * 3.4); techito.scale.set(1, 1, 0.55); solido.add(techito);
    }
  }

  // PASILLOS AMARILLOS (v0.5, fotos de 2025-2026): una franja por cada borde de sección, en las dos gradas.
  const rojo = mat('#e3b923'), franjas = []; // (se llama "rojo" pero hoy los pasillos son amarillos)
  for (let k = 0; k < G.SECCIONES; k++) for (const [d0, y0, d1, y1] of [[0.3, 1.5, 23.4, 11.9], [21.6, 23, 41.6, 36.8]]) {
    const pos = [], idx = [], pasos = 24;
    for (let i = 0; i <= pasos; i++) {
      const d = d0 + ((d1 - d0) * i) / pasos, y = y0 + ((y1 - y0) * i) / pasos + 0.06, r = anillo(d), [x, z] = puntoEn(r, BORDES[k]), [x2, z2] = puntoEn(r, BORDES[k] + 1);
      const tl = Math.hypot(x2 - x, z2 - z) || 1, tx = ((x2 - x) / tl) * 0.6, tz = ((z2 - z) / tl) * 0.6;
      pos.push(x - tx, y, z - tz, x + tx, y, z + tz);
      if (i < pasos) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); franjas.push(g);
  }
  solido.add(new THREE.Mesh(mergeGeometries(franjas), rojo));

  // ANUNCIOS alrededor de la cancha (rojos, como en las fotos), con hueco frente a las bancas y el túnel
  const tAnuncio = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d');
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#111317' : '#c8102e'; g.fillRect(i * 256, 0, 256, 64); g.fillStyle = '#ffffff'; g.font = '700 34px "Space Grotesk", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i % 2 ? 'GUADALAJARA' : 'MIRADOR', i * 256 + 128, 34); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
  const tablero = (x, z, largo, giro) => { const t = tAnuncio.clone(); t.needsUpdate = true; t.repeat.set(largo / 16, 1); const m = new THREE.Mesh(new THREE.BoxGeometry(largo, 0.9, 0.25), [mat('#1a1d22'), mat('#1a1d22'), mat('#1a1d22'), mat('#1a1d22'), new THREE.MeshBasicMaterial({ map: t, transparent: true }), mat('#1a1d22')]); mats.solidos.push(m.material[4]); m.position.set(x, 0.45, z); m.rotation.y = giro; solido.add(m); };
  tablero(37, 0, 92, -Math.PI / 2);
  for (const z of [-31, 31]) tablero(-37, z, 30, Math.PI / 2);
  for (const s of [-1, 1]) tablero(0, s * 56, 64, s > 0 ? Math.PI : 0);
  // TÚNEL de los equipos: manga blanca del vestidor a la cancha, entre las dos bancas
  const manga = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 8, 18, 1, true, 0, Math.PI), mat('#eef0ee'));
  manga.rotation.set(0, 0, Math.PI / 2); manga.position.set(-44.5, 0, 0); solido.add(manga);

  // REFLECTORES (v0.4): 128 LED a lo largo del borde interior del techo (AEC Illuminazione /
  // Inteligis). De día se ven apagados; de noche encienden y prenden sus luces.
  const matReflector = new THREE.MeshBasicMaterial({ color: '#8d939b' });
  const nRef = 128, reflectores = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.55, 0.35), matReflector, nRef), rr = anillo(9.8);
  for (let i = 0; i < nRef; i++) {
    const [x, z] = puntoEn(rr, indiceEn(rr, (rr.largo * (i + 0.5)) / nRef)), [nx, nz] = normalEn(rr, x, z);
    o.position.set(x, 40.2, z); o.rotation.set(0.5, Math.atan2(-nx, -nz), 0); o.updateMatrix(); reflectores.setMatrixAt(i, o.matrix);
  }
  o.rotation.set(0, 0, 0); techo.add(reflectores);
  // Luces de noche: 4 focos grandes hacia la cancha y luz roja y negra en la fachada (desde 2025).
  const luces = new THREE.Group(); luces.visible = false; luces.userData.on = false;
  for (const [x, z] of [[-42, -58], [42, -58], [-42, 58], [42, 58]]) {
    const f = new THREE.SpotLight(0xfff6e2, 1.5, 0, Math.PI / 3.2, 0.7, 0); f.position.set(x, 41, z); f.target.position.set(0, 0, 0); luces.add(f, f.target);
  }
  const brillo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.3, 'rgba(255,240,200,.45)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const matBrillo = new THREE.SpriteMaterial({ map: brillo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (let i = 0; i < 32; i++) { const [x, z] = puntoEn(rr, indiceEn(rr, (rr.largo * (i + 0.5)) / 32)), sp = new THREE.Sprite(matBrillo); sp.position.set(x, 40, z); sp.scale.set(9, 9, 1); luces.add(sp); }
  const rf = anillo(49);
  for (let i = 0; i < 8; i++) { const [x, z] = puntoEn(rf, indiceEn(rf, (rf.largo * (i + 0.5)) / 8)), p = new THREE.PointLight(i % 2 ? 0xff1f2e : 0xff3b3b, 3.2, 55, 1); p.position.set(x, 3, z); luces.add(p); }
  function ponerNoche(n) { luces.userData.on = n; matReflector.color.set(n ? '#fffbea' : '#8d939b'); }

  // Techo en todo el contorno, con su tira de luces en el borde interior
  const mt = (color, extra = {}) => { const m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, transparent: true, ...extra }); mats.techo.push(m); return m; };
  techo.add(liston(9, 41.2, 45.8, 44.6, mt('#eceef0')));
  techo.add(liston(9, 40.7, 45.8, 44.1, mt('#1c2128')));
  techo.add(liston(9, 40.7, 9, 41.2, mt('#cfd3d8')));
  const luz = new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, side: THREE.DoubleSide }); mats.techo.push(luz);
  techo.add(liston(9.3, 40.55, 10.6, 40.6, luz));
  const halo = new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  halo.userData.tope = 0.16; mats.techo.push(halo); techo.add(liston(5, 40.4, 14, 40.5, halo));
  for (const s of [-1, 1]) { // marcadores en las cabeceras
    const m = new THREE.Mesh(new THREE.BoxGeometry(16, 5, 1), mt('#0b0e12')); m.position.set(0, 37.5, s * (G.B + 9.6)); techo.add(m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.2), new THREE.MeshBasicMaterial({ color: '#1558c9', transparent: true })); mats.techo.push(p.material);
    p.position.set(0, 37.5, s * (G.B + 9.6 - 0.55)); p.rotation.y = s > 0 ? Math.PI : 0; techo.add(p);
  }

  // El "plano": los mismos anillos, solo en línea
  const linea = new THREE.LineBasicMaterial({ color: '#2f7bff', transparent: true }), lineaFina = new THREE.LineBasicMaterial({ color: '#2f7bff', transparent: true, opacity: 0.45 });
  const lineaCancha = new THREE.LineBasicMaterial({ color: '#d4ff24', transparent: true });
  lineaFina.userData.tope = 0.45; mats.lineas.push(linea, lineaFina, lineaCancha);
  for (const [d, y] of [[0.3, 1.5], [15.2, 8.1], [23.4, 11.9], [21.6, 23], [41.6, 36.8], [46, 0], [9, 41.2], [45.8, 44.6]]) plano.add(lazo(d, y, linea));
  const radios = [], rIn = anillo(0.3), rMed = anillo(23.4), rAlt0 = anillo(21.6), rAlt1 = anillo(41.6);
  for (let k = 0; k < G.SECCIONES; k++) {
    const f = BORDES[k], [a, b] = puntoEn(rIn, f), [c, d] = puntoEn(rMed, f), [e, g2] = puntoEn(rAlt0, f), [h, i2] = puntoEn(rAlt1, f);
    radios.push(new THREE.Vector3(a, 1.5, b), new THREE.Vector3(c, 11.9, d), new THREE.Vector3(e, 23, g2), new THREE.Vector3(h, 36.8, i2));
  }
  plano.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(radios), lineaFina));
  const pc = [[-34, -52.5], [34, -52.5], [34, 52.5], [-34, 52.5]].map(([x, z]) => new THREE.Vector3(x, 0.1, z));
  plano.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pc), lineaCancha));
  plano.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-34, 0.1, 0), new THREE.Vector3(34, 0.1, 0)]), lineaCancha));
  const circ = []; for (let i = 0; i <= 64; i++) circ.push(new THREE.Vector3(Math.cos((i / 64) * TAU) * 9.15, 0.1, Math.sin((i / 64) * TAU) * 9.15));
  plano.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(circ), lineaCancha));

  // ---------- Lugares seleccionables ----------
  // Una malla instanciada por sección y nivel: miles de butacas se dibujan
  // con una sola orden, y al hacer clic solo se revisa la sección tocada.
  const caja = (w, h, d, y, z = 0) => new THREE.BoxGeometry(w, h, d).translate(0, y, z);
  const geoButaca = ligero ? caja(0.46, 0.42, 0.44, 0.21) : mergeGeometries([caja(0.46, 0.1, 0.42, 0.22), caja(0.46, 0.46, 0.08, 0.45, -0.19)]);
  const geoBanca = caja(0.5, 0.16, 0.5, 0.08), geoPalco = caja(1, 2.7, 3.6, 1.35);
  const mallas = [], total = { lugares: 0, palcos: 0 };
  const nuevaMalla = (geo, registros, nivel, k) => {
    const m = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true }); mats.lugares.push(m);
    const malla = new THREE.InstancedMesh(geo, m, registros.length);
    registros.forEach((r, i) => {
      o.position.set(r.x, r.y, r.z); o.rotation.set(0, Math.atan2(-r.nx, -r.nz), 0); o.scale.set(r.ancho || 1, 1, 1); o.updateMatrix();
      malla.setMatrixAt(i, o.matrix); malla.setColorAt(i, r.colorBase);
    });
    malla.userData = { nivel, seccion: k + 1, zona: zonaDe(k), registros };
    malla.computeBoundingSphere(); lugares.add(malla); mallas.push(malla);
  };
  const sec = (k) => 'S' + String(k + 1).padStart(2, '0');
  for (const nv of NIVELES) {
    const anillos = Array.from({ length: nv.filas }, (_, f) => anillo(nv.d0 + f * G.FONDO));
    for (let k = 0; k < G.SECCIONES; k++) {
      const registros = [], zona = zonaDe(k);
      anillos.forEach((r, f) => {
        if (nv.clave === 'ALTA' && f < 2) return; // PASILLO de la planta alta (plano oficial: accesos A-1 a A-19 dan a este corredor)
        const sA = distanciaEn(r, BORDES[k]), sB = distanciaEn(r, BORDES[k + 1]), util = sB - sA - 2 * G.PASILLO;
        const n = Math.floor(util / G.PASO) + 1, inicio = sA + G.PASILLO + (util - (n - 1) * G.PASO) / 2;
        for (let j = 0; j < n; j++) {
          const [x, z] = puntoEn(r, indiceEn(r, inicio + j * G.PASO)), [nx, nz] = normalEn(r, x, z);
          let colorBase; const vip = nv.clave === 'BAJA' && SECCIONES_VIP.has(k) && f < FILAS_VIP;
          if (vip) colorBase = VINO_VIP.clone().multiplyScalar(f % 2 ? 0.92 : 1);
          else if (nv.clave === 'BAJA') colorBase = (enLetra(k, j, n, f, nv.filas) ? BLANCO_BUTACA : ROJO_BUTACA).clone();
          else if (nv.clave === 'PLATEA') colorBase = ROJO_BUTACA.clone();
          else colorBase = ROJO_ALTO.clone(); // el gris de arriba se queda solo para el VIP: un color por cosa
          registros.push({
            id: `JAL-${vip ? 'VIP' : nv.corto}-${sec(k)}-F${String(f + 1).padStart(2, '0')}-${String(j + 1).padStart(3, '0')}`,
            tipo: nv.tipo, nivel: nv.clave, nivelNombre: zonaComercial(nv, zona, k, f), vip, zona, seccion: k + 1, fila: f + 1, num: j + 1,
            x, y: nv.y0 + f * nv.sube, z, nx, nz, colorBase,
          });
        }
      });
      total.lugares += registros.length;
      nuevaMalla(nv.tipo === 'banca' ? geoBanca : geoButaca, registros, nv.clave, k);
      if (nv.clave === 'BAJA' && SECCIONES_VIP.has(k)) mallas[mallas.length - 1].userData.vip = true;
    }
  }
  const rp = anillo(PALCOS.d);
  for (let k = 0; k < G.SECCIONES; k++) {
    const registros = [], zona = zonaDe(k), sA = distanciaEn(rp, BORDES[k]) + 0.3, sB = distanciaEn(rp, BORDES[k + 1]) - 0.3, ancho = (sB - sA) / PALCOS.porSeccion;
    PALCOS.alturas.forEach((y, nivel) => {
      for (let j = 0; j < PALCOS.porSeccion; j++) {
        const [x, z] = puntoEn(rp, indiceEn(rp, sA + (j + 0.5) * ancho)), [nx, nz] = normalEn(rp, x, z);
        registros.push({
          id: `JAL-PAL-${sec(k)}-N${nivel + 1}-${String(j + 1).padStart(2, '0')}`,
          tipo: 'palco', nivel: 'PALCO', nivelNombre: 'Palco', zona, seccion: k + 1, fila: nivel + 1, num: j + 1,
          x, y, z, nx, nz, ancho: ancho - 0.25, colorBase: VIDRIO.clone().multiplyScalar(j % 2 ? 1 : 0.86),
        });
      }
    });
    total.palcos += registros.length;
    nuevaMalla(geoPalco, registros, 'PALCO', k);
  }

  // SOMBRAS: el concreto y el techo proyectan y reciben; los lugares solo reciben
  // (decenas de miles de butacas proyectando sombra serían demasiado trabajo).
  for (const g of [solido, techo]) g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  reflectores.castShadow = false;
  ovalo.castShadow = cancha.castShadow = false;
  for (const m of mallas) m.receiveShadow = true;

  // Punto medio de cada zona, para enfocar la cámara
  const zonas = {}; for (const [n, f] of [['ORIENTE', 0], ['SUR', M / 4], ['PONIENTE', M / 2], ['NORTE', (3 * M) / 4]]) { const [x, z] = puntoEn(REF, f); zonas[n] = { x, z }; }
  const partido = crearPartido();
  const armarAlrededores = (datos) => alrededores(solido, mat, conMapa, ligero, datos);
  return { plano, solido, techo, lugares, luces, ponerNoche, armarAlrededores, partido: partido.grupo, animarPartido: partido.animar, enGol: partido.enGol, mallas, mats, total, zonas };
}

// ---------- Muros para la cámara (v0.4) ----------
// La cámara no atraviesa el concreto: si un movimiento la mete en las gradas, en el techo
// o en la fachada, se corrige a la superficie más cercana. Primero se averigua a cuántos
// metros del borde de la cancha está (d) resolviendo la curva del óvalo, y luego se compara
// su altura con la de lo que hay ahí.
function distanciaAlBorde(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), f = (d) => (ax / (G.A + d)) ** G.N + (az / (G.B + d)) ** G.N - 1;
  if (f(-40) <= 0) return -40;
  let lo = -40, hi = 4000;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const sube = (d, d0, y0, d1, y1) => y0 + ((d - d0) / (d1 - d0)) * (y1 - y0);
export function limitarCamara(p) {
  const d = distanciaAlBorde(p.x, p.z);
  let piso = 0.8;
  if (d < 0.3) piso = 1.2;
  else if (d < 21.6) piso = sube(d, 0.3, 1.5, 23.4, 11.9) + 1.6;
  else if (d < 41.8) piso = Math.max(sube(Math.min(d, 23.4), 0.3, 1.5, 23.4, 11.9), sube(d, 21.6, 23, 41.6, 36.8)) + 1.6;
  else if (d < 48.8) piso = 46;
  if (d >= 41.8 && d < 48.8 && p.y < piso) { // fachada: mejor empujarla hacia afuera que hacerla saltar al techo
    if (p.y < 34) { const k = 49 - d, a = G.A + d, b = G.B + d; p.x *= (a + k) / a; p.z *= (b + k) / b; return true; }
  }
  if (p.y < piso) { p.y = piso; return true; }
  if (d >= 9 && d <= 45.8) { const t = sube(d, 9, 41.2, 45.8, 44.6); if (Math.abs(p.y - t) < 1.4) { p.y = p.y > t ? t + 1.4 : t - 1.4; return true; } }
  return false;
}

// ---------- El partido (v0.5) ----------
// Monos sentados (suplentes y tus lugares): una sola pieza por color.
export function geoPersona(sentado = false) {
  const piezas = sentado
    ? [new THREE.CylinderGeometry(0.09, 0.08, 0.5, 7).rotateX(Math.PI / 2).translate(-0.1, 0.48, 0.2), new THREE.CylinderGeometry(0.09, 0.08, 0.5, 7).rotateX(Math.PI / 2).translate(0.1, 0.48, 0.2),
       new THREE.CylinderGeometry(0.07, 0.06, 0.45, 7).translate(-0.1, 0.22, 0.43), new THREE.CylinderGeometry(0.07, 0.06, 0.45, 7).translate(0.1, 0.22, 0.43),
       new THREE.CylinderGeometry(0.2, 0.17, 0.58, 10).translate(0, 0.84, -0.04), new THREE.CylinderGeometry(0.055, 0.045, 0.5, 6).translate(-0.25, 0.78, 0.02), new THREE.CylinderGeometry(0.055, 0.045, 0.5, 6).translate(0.25, 0.78, 0.02)]
    : [new THREE.CylinderGeometry(0.2, 0.16, 0.58, 10).translate(0, 1.16, 0)];
  return { cuerpo: mergeGeometries(piezas), cabeza: new THREE.SphereGeometry(0.115, 12, 10).translate(0, sentado ? 1.26 : 1.62, sentado ? -0.04 : 0) };
}
const PIEL = ['#8d5a3b', '#c68a62', '#a86f4b', '#e0b08a', '#6b4129'].map((c) => new THREE.Color(c));
const PELO = ['#1b1410', '#2e2018', '#0f0c0a', '#4a3424'].map((c) => new THREE.Color(c));

// MONOS ARTICULADOS: torso, short, dos piernas, dos brazos, cabeza y pelo, cada parte una malla
// instanciada. Las piernas y los brazos giran desde la cadera y el hombro al correr.
function crearMonos(n, grupo) {
  const P = {
    torso: new THREE.CylinderGeometry(0.21, 0.17, 0.6, 12).translate(0, 1.17, 0),
    short: new THREE.CylinderGeometry(0.18, 0.2, 0.26, 12).translate(0, 0.85, 0),
    pierna: mergeGeometries([new THREE.CylinderGeometry(0.08, 0.06, 0.82, 8).translate(0, -0.41, 0), new THREE.BoxGeometry(0.11, 0.08, 0.26).translate(0, -0.84, 0.06)]),
    brazo: new THREE.CylinderGeometry(0.058, 0.045, 0.6, 8).translate(0, -0.3, 0),
    cabeza: new THREE.SphereGeometry(0.115, 14, 12).translate(0, 1.62, 0),
    pelo: new THREE.SphereGeometry(0.122, 14, 8, 0, TAU, 0, Math.PI * 0.5).translate(0, 1.64, -0.012),
  };
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' }), m = {};
  for (const [k, g] of Object.entries(P)) { const cnt = k === 'pierna' || k === 'brazo' ? n * 2 : n; m[k] = new THREE.InstancedMesh(g, mat, cnt); m[k].castShadow = true; m[k].receiveShadow = true; m[k].instanceMatrix.setUsage(THREE.DynamicDrawUsage); grupo.add(m[k]); }
  const base = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), t = new THREE.Matrix4(), r = new THREE.Matrix4(), uno = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const mano = new THREE.Vector3();
  return {
    colores(i, c) { // c: {camisa, short, medias, piel, pelo, mangas}
      m.torso.setColorAt(i, c.camisa); m.short.setColorAt(i, c.short); m.cabeza.setColorAt(i, c.piel); m.pelo.setColorAt(i, c.pelo);
      for (const l of [0, 1]) { m.pierna.setColorAt(i * 2 + l, c.medias); m.brazo.setColorAt(i * 2 + l, c.mangas || c.piel); }
    },
    poner(i, x, z, rumbo, fase, amp, inclina = 0, brazoD = null, y = 0) { // brazoD: ángulo fijo del brazo derecho (banderazo)
      e.set(inclina, rumbo, 0); q.setFromEuler(e); base.compose(v.set(x, y, z), q, uno);
      m.torso.setMatrixAt(i, base); m.short.setMatrixAt(i, base); m.cabeza.setMatrixAt(i, base); m.pelo.setMatrixAt(i, base);
      const sw = Math.sin(fase) * amp;
      [[-0.1, sw], [0.1, -sw]].forEach(([hx, a], l) => { t.makeTranslation(hx, 0.86, 0); r.makeRotationX(a); m.pierna.setMatrixAt(i * 2 + l, base.clone().multiply(t).multiply(r)); });
      [[-0.26, -sw * 0.85], [0.26, brazoD ?? sw * 0.85]].forEach(([hx, a], l) => { t.makeTranslation(hx, 1.43, 0); r.makeRotationX(a); const mm = base.clone().multiply(t).multiply(r).multiply(new THREE.Matrix4().makeRotationZ(hx > 0 ? 0.08 : -0.08)); m.brazo.setMatrixAt(i * 2 + l, mm); if (l === 1) mano.set(0, -0.6, 0).applyMatrix4(mm); });
      return mano;
    },
    listo() { for (const k in m) m[k].instanceMatrix.needsUpdate = true; },
    fin() { for (const k in m) if (m[k].instanceColor) m[k].instanceColor.needsUpdate = true; },
  };
}

export function crearPartido() {
  const grupo = new THREE.Group(), o = new THREE.Object3D(), blancoLinea = new THREE.MeshBasicMaterial({ color: '#eef1ea' });
  for (const z0 of [-11, 11]) {
    const fondo = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 9), new THREE.MeshLambertMaterial({ color: '#1b2533' })); fondo.position.set(-40.2, 1.1, z0); grupo.add(fondo);
    const asiento = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 8.6), new THREE.MeshLambertMaterial({ color: '#2a3d63' })); asiento.position.set(-39.7, 0.22, z0); grupo.add(asiento);
    const techo = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 9.2), new THREE.MeshLambertMaterial({ color: '#2f78d8' })); techo.position.set(-39.3, 2.35, z0); techo.rotation.z = -0.12; grupo.add(techo); // carpa azul, como en las fotos
    const x0 = -39.1, x1 = -35, z1 = z0 - 6, z2 = z0 + 6;
    for (let z = z1; z < z2; z += 1) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.55), blancoLinea); l.rotation.x = -Math.PI / 2; l.position.set(x1, 0.08, z + 0.3); grupo.add(l); }
    for (const zz of [z1, z2]) for (let x = x0; x < x1; x += 1) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.1), blancoLinea); l.rotation.x = -Math.PI / 2; l.position.set(x + 0.3, 0.08, zz); grupo.add(l); }
  }
  const mesa = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 2.2), new THREE.MeshLambertMaterial({ color: '#d9dde3' })); mesa.position.set(-38.4, 0.4, 4); grupo.add(mesa);
  const alfombra = new THREE.Mesh(new THREE.PlaneGeometry(7, 40), new THREE.MeshLambertMaterial({ color: '#1f4fb4' })); alfombra.rotation.x = -Math.PI / 2; alfombra.position.set(-39.5, 0.065, 0); alfombra.receiveShadow = true; grupo.add(alfombra);

  const C = (h) => new THREE.Color(h);
  const U = { // uniformes
    local: { camisa: C('#c4162e'), short: C('#111214'), medias: C('#c4162e') }, visita: { camisa: C('#f1f1ee'), short: C('#f1f1ee'), medias: C('#1d2b52') },
    portL: { camisa: C('#2fbf71'), short: C('#1b1d20'), medias: C('#2fbf71') }, portV: { camisa: C('#ff8c1a'), short: C('#ff8c1a'), medias: C('#ff8c1a') },
    arbitro: { camisa: C('#121418'), short: C('#121418'), medias: C('#121418'), mangas: C('#121418') }, dt: { camisa: C('#2b2f36'), short: C('#2b2f36'), medias: C('#24272d'), mangas: C('#2b2f36') },
  };
  const f433 = [[0, -49.5], [-25, -32], [-9, -36], [9, -36], [25, -32], [-16, -16], [0, -20], [16, -16], [-22, -3], [0, -1.5], [22, -3]];
  const J = [];
  f433.forEach(([x, z], i) => J.push({ eq: 0, s: 1, base: [x, z], por: !i, u: i ? U.local : U.portL }));
  f433.forEach(([x, z], i) => J.push({ eq: 1, s: -1, base: [-x, -z], por: !i, u: i ? U.visita : U.portV }));
  const NJ = J.length, CEN = NJ, AA1 = NJ + 1, AA2 = NJ + 2, CUARTO = NJ + 3, DT1 = NJ + 4, DT2 = NJ + 5, N = NJ + 6;
  const monos = crearMonos(N, grupo);
  const gente = [...J.map((j) => j.u), U.arbitro, U.arbitro, U.arbitro, U.arbitro, U.dt, U.dt];
  gente.forEach((u, i) => monos.colores(i, { ...u, piel: PIEL[(i * 3) % PIEL.length], pelo: PELO[i % PELO.length] })); monos.fin();
  const st = Array.from({ length: N }, (_, i) => ({ x: i < NJ ? J[i].base[0] : 0, z: i < NJ ? J[i].base[1] : 0, rumbo: 0, fase: Math.random() * 6, vel: 0 }));
  st[CEN].x = 8; st[CEN].z = -6; st[AA1].x = 35.8; st[AA2].x = -35.8; st[CUARTO].x = -37.3; st[CUARTO].z = 6.5; st[DT1].x = -36.6; st[DT1].z = -11; st[DT2].x = -36.6; st[DT2].z = 11;
  // Suplentes sentados en sus bancas
  const gs = geoPersona(true), matS = new THREE.MeshLambertMaterial({ color: '#ffffff' }), sent = [];
  for (const [z0, u] of [[-11, U.local], [11, U.visita]]) for (let i = 0; i < 7; i++) sent.push({ p: [-39.6, z0 - 3.6 + i * 1.2], u });
  const cS = new THREE.InstancedMesh(gs.cuerpo, matS, sent.length), hS = new THREE.InstancedMesh(gs.cabeza, matS, sent.length);
  sent.forEach((s2, i) => { o.position.set(s2.p[0], 0, s2.p[1]); o.rotation.set(0, Math.PI / 2, 0); o.updateMatrix(); cS.setMatrixAt(i, o.matrix); hS.setMatrixAt(i, o.matrix); cS.setColorAt(i, s2.u.camisa); hS.setColorAt(i, PIEL[(i + 1) % PIEL.length]); });
  grupo.add(cS, hS);
  // Banderas de los asistentes (amarillo y rojo, a cuadros)
  const tBand = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#e3261c' : '#f5d300'; g.fillRect(i * 8, j * 8, 8, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t; })();
  const banderas = [AA1, AA2].map(() => { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.32), new THREE.MeshBasicMaterial({ map: tBand, side: THREE.DoubleSide })); grupo.add(b); return b; });
  const balon = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 2), new THREE.MeshLambertMaterial({ color: '#f7f7f5' })); balon.castShadow = true; grupo.add(balon);

  // NPC (v0.7): VENDEDORES que suben y bajan por los pasillos amarillos con su charola, y SEGURIDAD de
  // chaleco alrededor de la cancha (de espaldas al juego, viendo a la tribuna) y en las puertas.
  const NV = 14, seg = [];
  for (const x of [-36.6, 36.6]) for (let z = -44; z <= 44; z += 11) if (!(x < 0 && Math.abs(z) < 18)) seg.push([x, z, x > 0 ? Math.PI / 2 : -Math.PI / 2]);
  for (const z of [-56.2, 56.2]) for (let x = -24; x <= 24; x += 12) seg.push([x, z, z > 0 ? 0 : Math.PI]);
  const rpu = anillo(48.5); for (let p = 0; p < 12; p++) { const [x, z] = puntoEn(rpu, indiceEn(rpu, (rpu.largo * (p + 0.5)) / 12)), [nx, nz] = normalEn(rpu, x, z); for (const l of [-1, 1]) seg.push([x + nz * l * 2.6 + nx * 1.5, z - nx * l * 2.6 + nz * 1.5, Math.atan2(nx, nz)]); }
  const NPC = NV + seg.length, npc = crearMonos(NPC, grupo);
  const UV = { camisa: C('#f4f4f2'), short: C('#2a2c31'), medias: C('#2a2c31') }, US = { camisa: C('#ffb300'), short: C('#16171a'), medias: C('#16171a'), mangas: C('#16171a') };
  for (let i = 0; i < NPC; i++) npc.colores(i, { ...(i < NV ? UV : US), piel: PIEL[(i * 2) % PIEL.length], pelo: PELO[(i + 1) % PELO.length] });
  npc.fin();
  const charolas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.22, 0.34), new THREE.MeshLambertMaterial({ color: '#e0522b' }), NV); grupo.add(charolas);
  const pasillos = Array.from({ length: NV }, (_, i) => (i * 5 + 1) % G.SECCIONES);
  const oN = new THREE.Object3D();
  function dibujarNPC(t) {
    for (let i = 0; i < NV; i++) {
      const u = 0.5 + 0.5 * Math.sin(t * 0.06 + i * 1.7), d = 1.5 + u * 20.5, r = anillo(d), [x, z] = puntoEn(r, BORDES[pasillos[i]]), y = 1.5 + ((d - 0.3) / 23.1) * 10.4;
      const sube = Math.cos(t * 0.06 + i * 1.7) > 0, [nx, nz] = normalEn(r, x, z), rumbo = sube ? Math.atan2(nx, nz) : Math.atan2(-nx, -nz);
      npc.poner(i, x, z, rumbo, t * 5 + i, 0.5, 0, -0.9, y);
      oN.position.set(x + Math.sin(rumbo) * 0.35, y + 1.08, z + Math.cos(rumbo) * 0.35); oN.rotation.set(0, rumbo, 0); oN.updateMatrix(); charolas.setMatrixAt(i, oN.matrix);
    }
    seg.forEach(([x, z, r], k) => npc.poner(NV + k, x, z, r + Math.sin(t * 0.3 + k) * 0.25, 0, 0));
    npc.listo(); charolas.instanceMatrix.needsUpdate = true;
  }

  // ---- El juego: conducir, pasar, robar, tirar, atajar ----
  const b = new THREE.Vector3(0, 0.22, 0);
  let modo = 'conduce', con = 9, dest = null, t0 = 0, dur = 0, sig = 2, ultimo = 0, de = new THREE.Vector3(), a = new THREE.Vector3(), espera = 0;
  let rival = -1, disputaHasta = 0, goleador = -1, alto = 0, faltaHasta = 0, tarjeta = false, fueraPase = false, banderaAA = -1;
  const spot = new THREE.Vector3();
  const amarilla = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.13), new THREE.MeshBasicMaterial({ color: '#ffd400', side: THREE.DoubleSide })); amarilla.visible = false; grupo.add(amarilla);
  const marcador = [0, 0];
  // PANTALLAS en las dos cabeceras: marcador y minuto, pintados en un canvas que se repinta cada segundo
  const lienzo = document.createElement('canvas'); lienzo.width = 512; lienzo.height = 144;
  const tPant = new THREE.CanvasTexture(lienzo); tPant.colorSpace = THREE.SRGBColorSpace;
  for (const sg of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.2), new THREE.MeshBasicMaterial({ map: tPant })); pl.position.set(0, 37.5, sg * (G.B + 9.6 - 0.62)); pl.rotation.y = sg > 0 ? Math.PI : 0; grupo.add(pl); }
  let ultimoPintado = -1, aviso = '';
  function pintarPantalla(t) {
    const min = Math.floor(t % 95), clave = min + '|' + marcador.join('-') + aviso; if (clave === ultimoPintado) return; ultimoPintado = clave;
    const g = lienzo.getContext('2d'); g.fillStyle = '#05070b'; g.fillRect(0, 0, 512, 144);
    g.fillStyle = '#c4162e'; g.fillRect(0, 0, 10, 144); g.fillStyle = '#f1f1ee'; g.fillRect(502, 0, 10, 144);
    g.textBaseline = 'middle'; g.font = '700 46px "Space Grotesk", Arial, sans-serif'; g.fillStyle = '#ffffff';
    if (aviso) { g.textAlign = 'center'; g.fillStyle = '#ffd400'; g.font = '700 84px "Space Grotesk", Arial, sans-serif'; g.fillText(aviso, 256, 76); }
    else { g.textAlign = 'left'; g.fillText('LOCAL', 26, 74); g.textAlign = 'right'; g.fillText('VISITA', 486, 74); g.textAlign = 'center'; g.font = '700 62px "Space Grotesk", Arial, sans-serif'; g.fillText(marcador[0] + ' - ' + marcador[1], 256, 64); g.font = '500 26px "JetBrains Mono", monospace'; g.fillStyle = '#9fb3d1'; g.fillText(min + "'", 256, 118); }
    tPant.needsUpdate = true;
  }
  const dist = (i, x, z) => Math.hypot(st[i].x - x, st[i].z - z);
  const rivales = (eq) => J.map((j, i) => i).filter((i) => J[i].eq !== eq);
  const companeros = (eq, sin) => J.map((j, i) => i).filter((i) => J[i].eq === eq && i !== sin && !J[i].por);
  function pasar(t, receptor, largo = false) {
    // FUERA DE LUGAR: en campo rival, más adelante que el penúltimo defensor y que el balón, al momento del pase
    const sA = J[receptor].s, rz = st[receptor].z;
    const defZ = J.map((jj, ii) => ii).filter((ii) => J[ii].eq !== J[receptor].eq).map((ii) => st[ii].z).sort((p2, q2) => (sA > 0 ? q2 - p2 : p2 - q2))[1];
    fueraPase = !J[con]?.por && (sA > 0 ? rz > 0 : rz < 0) && (rz - defZ) * sA > 0.4 && (rz - b.z) * sA > 0;
    modo = 'pase'; de.copy(b); const r = st[receptor], sj = J[receptor].s;
    a.set(Math.max(-33, Math.min(33, r.x + (Math.random() - 0.5) * 4)), 0.22, Math.max(-51, Math.min(51, r.z + sj * (3 + Math.random() * 5))));
    dest = receptor; t0 = t; dur = Math.max(0.5, de.distanceTo(a) / (largo ? 21 : 16));
  }
  function tirar(t, x, y, z, vel = 26) { modo = 'tiro'; de.copy(b); a.set(x, y, z); t0 = t; dur = de.distanceTo(a) / vel; dest = null; }
  function decide(t) { // el que trae la pelota decide: toque corto, pase largo, centro o tiro
    const j = J[con], s = j.s, c = st[con], aGol = Math.abs(52.5 * s - c.z);
    if (!j.por && aGol < 26 && Math.abs(c.x) < 22 && Math.random() < (aGol < 18 ? 0.8 : 0.5)) return tirar(t, (Math.random() - 0.5) * 7, 0.3 + Math.random() * 1.9, 52.6 * s); // de frente al arco, se tira
    if (!j.por && aGol < 36 && Math.abs(c.x) > 17 && Math.random() < 0.6) { // CENTRO al área: va al que llega
      const llega = companeros(j.eq, con).filter((i) => Math.abs(st[i].x) < 18).sort((p, q) => Math.abs(52.5 * s - st[p].z) - Math.abs(52.5 * s - st[q].z))[0];
      if (llega != null) { modo = 'centro'; de.copy(b); a.set((Math.random() - 0.5) * 10, 0.22, 52.5 * s - s * (6 + Math.random() * 6)); dest = llega; t0 = t; dur = de.distanceTo(a) / 19; return; }
    }
    const op = companeros(j.eq, con).map((i) => ({ i, adelante: (st[i].z - c.z) * s, d: dist(i, c.x, c.z) })).filter((o2) => o2.d > 5 && o2.d < 44);
    const corto = Math.random() < (aGol < 45 ? 0.45 : 0.62); // cerca del área se busca el pase filtrado hacia adelante
    op.sort((p, q) => corto ? p.d - q.d : (q.adelante - q.d * 0.3) - (p.adelante - p.d * 0.3));
    const el = op[Math.floor(Math.random() * Math.min(corto ? 3 : 4, op.length))] || { i: companeros(j.eq, con)[0] };
    pasar(t, el.i, j.por || !corto);
  }
  function animar(t, ligero) {
    const dt = Math.min(0.05, t - ultimo || 0.016); ultimo = t;
    const eqB = J[con].eq;
    // 1) la pelota
    if (modo === 'corner') {
      b.copy(spot);
      if (t > faltaHasta) { aviso = ''; const s3 = J[con].s, llega = companeros(J[con].eq, con).sort((p2, q2) => Math.abs(52.5 * s3 - st[p2].z) - Math.abs(52.5 * s3 - st[q2].z))[0];
        modo = 'centro'; de.copy(b); a.set((Math.random() - 0.5) * 9, 0.22, 52.5 * s3 - s3 * (5 + Math.random() * 6)); dest = llega; t0 = t; dur = de.distanceTo(a) / 19; }
    } else if (modo === 'falta') {
      b.copy(spot);
      if (t > faltaHasta) { aviso = ''; tarjeta = false; banderaAA = -1; const op = companeros(J[con].eq, con).sort((p, q) => dist(p, spot.x, spot.z) - dist(q, spot.x, spot.z)); pasar(t, op[Math.floor(Math.random() * 3)]); }
    } else if (modo === 'conduce' || modo === 'portero') {
      const c = st[con]; b.set(c.x + Math.sin(c.rumbo) * 0.55, 0.22, c.z + Math.cos(c.rumbo) * 0.55);
      if (modo === 'conduce' && rival >= 0) { // DISPUTA: la pelota queda entre los dos hasta que alguien gana
        b.set((c.x + st[rival].x) / 2 + Math.sin(t * 9) * 0.25, 0.22, (c.z + st[rival].z) / 2);
        if (t > disputaHasta) {
          if (Math.random() < 0.2) { // FALTA: silbatazo, el balón se queda en el lugar y se cobra
            modo = 'falta'; spot.set(b.x, 0.22, b.z); faltaHasta = t + 4; tarjeta = Math.random() < 0.35; aviso = tarjeta ? 'AMARILLA' : 'FALTA';
          } else if (Math.random() < 0.45) con = rival;
          rival = -1; sig = t + 0.5 + Math.random() * 1.2;
        }
      } else if (t > sig) { if (modo === 'portero') pasar(t, companeros(J[con].eq, con)[3 + Math.floor(Math.random() * 6)], true); else decide(t); }
      else if (modo === 'conduce') { const r2 = rivales(eqB).find((i) => !J[i].por && dist(i, c.x, c.z) < 1.3); if (r2 != null) { rival = r2; disputaHasta = t + 0.7 + Math.random() * 0.8; } }
    } else {
      const k = Math.min(1, (t - t0) / dur); b.lerpVectors(de, a, k);
      if (modo === 'pase') b.y = 0.22 + Math.sin(Math.PI * k) * (de.distanceTo(a) > 28 ? 4 : 0.25);
      if (modo === 'centro') b.y = 0.22 + Math.sin(Math.PI * k) * 6;
      if (k >= 1) {
        if (modo === 'centro') { // remate de cabeza, despeje o control
          const s2 = J[dest].s, def = rivales(J[dest].eq).filter((i) => !J[i].por).sort((p, q) => dist(p, a.x, a.z) - dist(q, a.x, a.z))[0], r = Math.random();
          b.y = 1.9; alto = t + 0.35;
          if (r < 0.45) { con = dest; tirar(t, (Math.random() - 0.5) * 6, 0.4 + Math.random() * 1.6, 52.6 * s2, 18); }
          else if (r < 0.78) { con = def; pasar(t, companeros(J[def].eq, def)[Math.floor(Math.random() * 6) + 2], true); }
          else { con = dest; modo = 'conduce'; sig = t + 0.6; }
          return dibujar(t, dt);
        }
        if (modo === 'pase' && fueraPase) { // el asistente levanta la bandera, el central pita y cobra el que defendía
          fueraPase = false; modo = 'falta'; spot.set(a.x, 0.22, a.z); faltaHasta = t + 4; tarjeta = false; aviso = 'FUERA DE LUGAR'; banderaAA = a.z < 0 ? AA1 : AA2;
          con = rivales(J[dest].eq).filter((ii) => !J[ii].por).sort((p2, q2) => dist(p2, a.x, a.z) - dist(q2, a.x, a.z))[0];
          return dibujar(t, dt);
        }
        if (modo === 'pase') { const cerca = rivales(J[dest].eq).filter((i) => dist(i, a.x, a.z) < 2.2); con = cerca.length && Math.random() < 0.35 ? cerca[0] : dest; modo = 'conduce'; sig = t + 0.8 + Math.random() * 2.2; }
        else if (modo === 'tiro') {
          const por = J.findIndex((j, i) => j.por && j.eq !== eqB);
          if (Math.random() < 0.3) { // la desvía a TIRO DE ESQUINA
            const sa = J[con].s, lado = Math.random() < 0.5 ? -1 : 1; spot.set(lado * 33.9, 0.22, 52.4 * sa); modo = 'corner'; faltaHasta = t + 3.2; aviso = 'ESQUINA';
            con = J.map((jj, ii) => ii).filter((ii) => J[ii].eq === eqB && !J[ii].por).sort((p2, q2) => dist(p2, spot.x, spot.z) - dist(q2, spot.x, spot.z))[0];
          } else if (Math.random() < 0.72) { con = por; modo = 'portero'; sig = t + 1.6; } // atajada
          else { modo = 'gol'; espera = t + 4; marcador[eqB]++; goleador = con; aviso = '¡GOL!'; de.copy(a); a.z = Math.sign(a.z) * 54.2; a.y = Math.min(a.y, 1.6); t0 = t; dur = 0.25; } // la pelota se mete a la red // gol: festejo en la esquina y saque del centro
        }
      }
    }
    if (modo === 'gol' && t > espera) { aviso = ''; goleador = -1; const saca = J.findIndex((j) => j.eq !== eqB && !j.por && Math.abs(j.base[0]) < 1 && Math.abs(j.base[1]) < 3); con = saca >= 0 ? saca : 9; J.forEach((j, i) => { st[i].x = j.base[0]; st[i].z = j.base[1]; }); st[con].x = 0; st[con].z = 0; modo = 'conduce'; sig = t + 1.2; }
    // 2) los jugadores: el bloque sigue a la pelota; dos rivales presionan; el receptor va al balón
    const presion = modo === 'conduce' ? rivales(J[con].eq).filter((i) => !J[i].por).sort((p, q) => dist(p, b.x, b.z) - dist(q, b.x, b.z)).slice(0, 2) : [];
    J.forEach((j, i) => {
      const c = st[i], tiene = J[con].eq === j.eq; let tx, tz, vmax = 3.2;
      if (j.por) { tx = Math.max(-3.5, Math.min(3.5, b.x * 0.12)); tz = j.base[1] + j.s * Math.max(0, Math.min(6, (Math.abs(b.z - j.base[1]) < 30 ? 3 : 1))); if (modo === 'tiro' && j.eq !== eqB) { tx = a.x; vmax = 6; } }
      else {
        const corre = tiene ? j.s * 7 : -j.s * 3;
        tx = j.base[0] * 0.85 + b.x * 0.3; tz = j.base[1] + b.z * 0.55 + corre;
        if (tiene && Math.abs(j.base[0]) > 18) tx = Math.sign(j.base[0]) * 29;                      // extremos y laterales abren la cancha
        if (tiene && Math.abs(j.base[0]) < 2 && Math.abs(j.base[1]) < 6) tz = 52.5 * j.s - j.s * 13; // el 9 ataca el área
        if (modo === 'centro' && i === dest) { tx = a.x; tz = a.z; vmax = 7.5; }
        if (i === con && modo === 'conduce') { tx = c.x + (0 - c.x) * 0.12 + Math.sin(t * 1.3 + i) * 1.5; tz = c.z + j.s * 6; vmax = 6; } // conduce hacia el arco rival, con amague
        if (i === dest && modo === 'pase') { tx = a.x; tz = a.z; vmax = 7.2; }
        if (presion.includes(i)) { tx = b.x; tz = b.z; vmax = 6.4; }
        if (modo === 'gol') { const esq = [Math.sign(st[goleador]?.x || 1) * 33, 52 * J[goleador].s]; if (j.eq === J[goleador].eq) { tx = i === goleador ? esq[0] : esq[0] * 0.85 + (i % 3); tz = i === goleador ? esq[1] : esq[1] - J[goleador].s * (2 + (i % 4)); vmax = i === goleador ? 7 : 5.5; } else { tx = c.x; tz = c.z; } }
        if (i === rival) { tx = st[con].x; tz = st[con].z; vmax = 3; }
        if (modo === 'corner') { // todos al área: los que atacan buscan el remate, los que defienden marcan
          const sa = J[con].s; if (i === con) { tx = spot.x; tz = spot.z - sa * 0.6; } else if (!j.por) { tx = ((i * 7) % 15) - 7; tz = 52.5 * sa - sa * (4 + ((i * 3) % 9)); }
          vmax = 4.5;
        }
        if (modo === 'falta') { // la barrera y los rivales a 9.15 m; el que cobra se para junto al balón
          const dd = dist(i, spot.x, spot.z) || 1;
          if (i === con) { tx = spot.x; tz = spot.z - j.s * 0.7; } else if (j.eq !== J[con].eq && dd < 9.4) { tx = spot.x + ((c.x - spot.x) / dd) * 9.6; tz = spot.z + ((c.z - spot.z) / dd) * 9.6; } else { tx = c.x; tz = c.z; }
          vmax = 3.5;
        }
      }
      tx = Math.max(-33.5, Math.min(33.5, tx)); tz = Math.max(-52, Math.min(52, tz));
      mover(c, tx, tz, vmax, dt, i === con && modo !== 'pase' ? null : b);
    });
    // 3) árbitros: el central en diagonal; cada asistente en la línea del PENÚLTIMO defensor de su mitad
    // CENTRAL EN DIAGONAL: corre la diagonal de (-22,-38) a (22,38), la que no cubren los asistentes, para
    // que la jugada quede entre él y el asistente activo; se mantiene a 14-25 m del balón.
    { let rz = Math.max(-38, Math.min(38, b.z)), rx = (22 * rz) / 38; const dx = rx - b.x, dz = rz - b.z, dd = Math.hypot(dx, dz) || 1;
      if (dd < 14) { rx = b.x + (dx / dd) * 14; rz = b.z + (dz / dd) * 14; } else if (dd > 25) { rx = b.x + (dx / dd) * 25; rz = b.z + (dz / dd) * 25; }
      if (modo === 'falta') { rx = spot.x + 2.5; rz = spot.z + 2.5; }
      if (modo === 'corner') { rx = Math.sign(spot.x) * -14; rz = spot.z - Math.sign(spot.z) * 14; } // en la esquina, al borde del área contraria al cobro
      if (modo === 'gol') { rx = 0; rz = 0; } // tras el gol, al centro
      mover(st[CEN], rx, rz, modo === 'falta' || modo === 'gol' ? 7.6 : 6.8, dt, b); }
    const zLocal = J.map((j, i) => i).filter((i) => J[i].eq === 0).map((i) => st[i].z).sort((p, q) => p - q)[1];   // local defiende la portería sur (z negativo)
    const zVisita = J.map((j, i) => i).filter((i) => J[i].eq === 1).map((i) => st[i].z).sort((p, q) => q - p)[1]; // visita defiende la norte (z positivo)
    if (banderaAA !== AA1) mover(st[AA1], 35.8, Math.max(-52.5, Math.min(0, Math.min(zLocal, b.z))), 7, dt, null, Math.PI * 1.5); else mover(st[AA1], 35.8, st[AA1].z, 1, dt, null, Math.PI * 1.5);
    if (banderaAA !== AA2) mover(st[AA2], -35.8, Math.min(52.5, Math.max(0, Math.max(zVisita, b.z))), 7, dt, null, Math.PI * 0.5); else mover(st[AA2], -35.8, st[AA2].z, 1, dt, null, Math.PI * 0.5);
    mover(st[CUARTO], -37.3, 6.5, 1, dt, b);
    mover(st[DT1], -36.4 + Math.sin(t * 0.4) * 0.8, -11 + Math.sin(t * 0.23) * 4, 1.6, dt, b);
    mover(st[DT2], -36.4 + Math.cos(t * 0.37) * 0.8, 11 + Math.sin(t * 0.29 + 2) * 4, 1.6, dt, b);
    dibujar(t, dt);
  }
  function dibujar(t, dt) {
    pintarPantalla(t); dibujarNPC(t);
    st.forEach((c, i) => {
      const muestra = i === CEN && modo === 'falta' && tarjeta && dist(CEN, spot.x, spot.z) < 4.5;
      const senala = i === CEN && ((modo === 'falta' && !muestra && dist(CEN, spot.x, spot.z) < 6) || modo === 'corner' || modo === 'gol'); // brazo extendido: hacia dónde va
      let bandera = null; // ASISTENTES: bandera arriba en el fuera de lugar; en la esquina, apuntando al banderín
      if (i === banderaAA && modo === 'falta') bandera = t < faltaHasta - 2.2 ? -3.05 : -1.55;
      if (modo === 'corner' && ((i === AA1 && spot.z < 0) || (i === AA2 && spot.z > 0))) bandera = -0.8;
      const amp = Math.min(0.95, c.vel / 6.5), dtBrazo = bandera ?? (i === DT1 || i === DT2 ? (Math.sin(t * 2 + i) > 0.6 ? -1.2 : null) : muestra ? -2.8 : senala ? -1.55 : null);
      const mano = monos.poner(i, c.x, c.z, c.rumbo, c.fase, amp, Math.min(0.18, c.vel * 0.025), dtBrazo);
      if (i === CEN) { amarilla.visible = muestra; if (muestra) { amarilla.position.copy(mano).add(new THREE.Vector3(0, 0.12, 0)); amarilla.rotation.y = c.rumbo; } }
      if (i === AA1 || i === AA2) { const bd = banderas[i === AA1 ? 0 : 1]; bd.position.copy(mano).add(new THREE.Vector3(0, 0.12, 0)); bd.rotation.y = c.rumbo + Math.PI / 2; }
    });
    monos.listo();
    balon.position.copy(b); balon.rotation.x += dt * 4;
  }
  function mover(c, tx, tz, vmax, dt, mira, rumboFijo) {
    const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), v = Math.min(vmax, d * 1.4);
    c.vel += (v - c.vel) * Math.min(1, dt * 3);
    if (d > 0.05) { c.x += (dx / d) * c.vel * dt; c.z += (dz / d) * c.vel * dt; }
    c.fase += c.vel * dt * 2.2;
    let r = rumboFijo ?? (c.vel > 1.2 && d > 0.3 ? Math.atan2(dx, dz) : mira ? Math.atan2(mira.x - c.x, mira.z - c.z) : c.rumbo);
    let dr = r - c.rumbo; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); c.rumbo += dr * Math.min(1, dt * 8);
  }
  animar(0.016);
  return { grupo, animar, enGol: () => modo === 'gol' };
}

// Punto del contorno a "d" metros del borde de la cancha, en la fracción "f" (0-1) de la vuelta.
export function enContorno(d, f) { const r = anillo(d); return puntoEn(r, indiceEn(r, (((f % 1) + 1) % 1) * r.largo)); }
