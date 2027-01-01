// Lee LDraw en el navegador: biblioteca de piezas, modelos .ldr/.mpd y mallas con aristas suaves.
const Piezas = (() => {
  const txt = new Map(), ops = new Map(), geo = new Map(), cargado = new Map(); let color = null, medias = null, subs = new Map();
  const limpio = n => n.toLowerCase().replace(/\\/g, '/').trim();
  async function baja(ruta, avisa) {
    if (cargado.has(ruta)) return cargado.get(ruta);
    const p = (async () => {
      const r = await fetch(ruta); if (!r.ok) throw Error('No pude bajar ' + ruta);
      const lee = r.body.getReader(), t = []; let n = 0;
      for (;;) { const { done, value } = await lee.read(); if (done) break; t.push(value); n += value.length; avisa && avisa(n); }
      const s = await new Response(new Blob(t).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(), sal = [];
      for (const b of ('\n' + s).split('\n#')) { if (!b) continue; const i = b.indexOf('\n'), n = b.slice(0, i); if (n.endsWith('.ldr')) sal.push(b.slice(i + 1)); else if (!txt.has(n)) txt.set(n, b.slice(i + 1)); }
      return sal;
    })();
    cargado.set(ruta, p); p.catch(() => cargado.delete(ruta)); return p;
  }
  const cubeta = n => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 1000003; return h % 40; };
  async function colores() { return color ||= await (await fetch('piezas/colores.json')).json(); }
  const hay = n => subs.has(n) || txt.has(n);
  // nombres que Studio o BrickLink le ponen a la misma pieza: la versión sin estampado
  const parientes = n => { const b = n.replace(/\.dat$/, ''), v = [b.replace(/(?<=\d[a-z]?)(pb?|d|k|c)[0-9a-z]*$/, ''), b.replace(/[a-z]+$/, ''), b + 'a', b + 'b', b + 'c', b.replace(/[a-z]$/, 'a'), b.replace(/[a-z]$/, 'b')]; return [...new Set(v)].filter(x => x && x !== b).map(x => x + '.dat'); };
  async function consigue(nombres, avisa) {
    const falta = new Map(), pide = nombres.filter(n => !hay(n)); if (!pide.length) return falta;
    let kb = 0; const av = () => { let p = 0; return n => { kb += n - p; p = n; avisa && avisa(kb); }; };
    return new Map(pide.map(n => [n, null]));
    await Promise.all([baja('piezas/base.bin', av()), baja('piezas/comunes.bin', av())]);
    const raras = async L => { if (L.some(n => !hay(n) && medias.has(n.slice(0, -4)))) await baja('piezas/medias.bin', av()); const c = [...new Set(L.filter(n => !hay(n)).map(n => cubeta(n.slice(0, -4))))]; for (let i = 0; i < c.length; i += 6) await Promise.all(c.slice(i, i + 6).map(k => baja(`piezas/r${k}.bin`, av()))); };
    await raras(pide.filter(n => n.endsWith('.dat')));
    const seg = pide.filter(n => !hay(n)); await raras(seg.flatMap(parientes));
    for (const n of seg) falta.set(n, parientes(n).find(hay) || null);
    return falta;
  }
  function lee(n) {
    if (ops.has(n)) return ops.get(n);
    const t = subs.has(n) ? subs.get(n).join('\n') : txt.get(n), o = []; ops.set(n, o); if (t === undefined) { if (/^(8|48)\//.test(n)) { const p = lee(n.replace(/^\d+\//, '')); ops.set(n, p); return p; } return o; }
    for (const l of t.split('\n')) {
      const a = l.trim().split(/\s+/), k = a[0];
      if (k === '1') o.push([1, +a[1], a.slice(2, 14).map(Number), limpio(a.slice(14).join(' '))]);
      else if (k === '2' || k === '3' || k === '4') { const v = a.slice(2, 2 + 3 * k).map(Number); if (v.length === 3 * k && v.every(isFinite)) o.push([+k, +a[1], v]); }
      else if (a[1] === '!ESTAMPA') o.push([9, a[2], a[3], a.slice(4).map(Number)]);
    }
    return o;
  }
  const por = (A, B) => { const [x, y, z, a, b, c, d, e, f, g, h, i] = A, r = [0, 0, 0]; const q = (p, s, t) => [a * p + b * s + c * t, d * p + e * s + f * t, g * p + h * s + i * t]; const o = q(B[0], B[1], B[2]), m = [q(B[3], B[6], B[9]), q(B[4], B[7], B[10]), q(B[5], B[8], B[11])]; return [o[0] + x, o[1] + y, o[2] + z, m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]]; };
  const ID = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
  function caras(n) {   // triángulos sueltos: {c: color, e: estampa o null, p: 9 números, uv}
    const T = [];
    const va = (n, M, col, prof) => {
      const est = []; let ini = T.length; const P = (v, i) => { const x = v[i], y = v[i + 1], z = v[i + 2]; return [M[3] * x + M[4] * y + M[5] * z + M[0], M[6] * x + M[7] * y + M[8] * z + M[1], M[9] * x + M[10] * y + M[11] * z + M[2]]; };
      for (const o of lee(n)) {
        if (o[0] === 1) { if (prof < 24) va(o[3], por(M, o[2]), o[1] === 16 ? col : o[1], prof + 1); }
        else if (o[0] === 3) T.push({ c: o[1] === 16 ? col : o[1], p: [P(o[2], 0), P(o[2], 3), P(o[2], 6)] });
        else if (o[0] === 4) { const q = [P(o[2], 0), P(o[2], 3), P(o[2], 6), P(o[2], 9)], c = o[1] === 16 ? col : o[1]; T.push({ c, p: [q[0], q[1], q[2]] }, { c, p: [q[0], q[2], q[3]] }); }
        else if (o[0] === 9) est.push(o);
      }
      if (!est.length) return;
      // las estampas se escriben en coordenadas de su propia pieza: se regresa el punto con la inversa (rotación pura)
      const inv = q => { const d = [q[0] - M[0], q[1] - M[1], q[2] - M[2]]; return [M[3] * d[0] + M[6] * d[1] + M[9] * d[2], M[4] * d[0] + M[7] * d[1] + M[10] * d[2], M[5] * d[0] + M[8] * d[1] + M[11] * d[2]]; };
      for (let i = ini; i < T.length; i++) if (!T[i].e) for (const e of est) { const uv = estampa(T[i].p.map(inv), e[2], e[3]); if (uv) { T[i].e = e[1]; T[i].uv = uv; break; } }
    };
    va(n, ID, 16, 0); return T;
  }
  const cruz = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  function estampa(p, modo, v) {
    const n = cruz(...p), l = Math.hypot(...n), c = [0, 1, 2].map(i => (p[0][i] + p[1][i] + p[2][i]) / 3); if (l < 1e-9) return null;
    if (modo === 'plano') { if (Math.abs(n[2] / l) < .35 || c[2] > -4 || c[0] < v[0] - 1 || c[0] > v[2] + 1 || c[1] < v[1] - 1 || c[1] > v[3] + 1) return null; return p.map(q => [(q[0] - v[0]) / (v[2] - v[0]), 1 - (q[1] - v[1]) / (v[3] - v[1])]); }
    if (c[2] > 0 || Math.hypot(c[0], c[2]) < 9 || c[1] < v[1] || c[1] > v[2] || Math.abs(n[1] / l) > .8) return null;
    return p.map(q => [Math.atan2(q[0], -q[2]) * 180 / Math.PI / v[0] / 2 + .5, 1 - (q[1] - v[1]) / (v[2] - v[1])]);
  }
  function malla(n) {   // geometría en studs con Y hacia arriba; grupos por color
    if (geo.has(n)) return geo.get(n);
    const T = caras(n).filter(t => { t.n = cruz(...t.p); t.a = Math.hypot(...t.n); if (t.a < 1e-6) return false; t.n = t.n.map(x => x / t.a); return true; });
    const G = new Map(); for (const t of T) { const k = (t.e ? 'e:' + t.e + ':' : '') + t.c; (G.get(k) || G.set(k, []).get(k)).push(t); }
    const V = new Map(), cl = q => Math.round(q[0] * 40) + ',' + Math.round(q[1] * 40) + ',' + Math.round(q[2] * 40);
    for (const t of T) { t.k = t.p.map(cl); for (const k of t.k) (V.get(k) || V.set(k, []).get(k)).push(t); }
    const N = T.length * 9, pos = new Float32Array(N), nor = new Float32Array(N), uv = new Float32Array(T.length * 6), grupos = []; let j = 0, u = 0; const caja = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const [k, L] of G) {
      grupos.push([k, j / 3, L.length * 3]);
      for (const t of L) for (let i = 0; i < 3; i++) {
        const q = t.p[i]; let a = 0, b = 0, c = 0;
        for (const o of V.get(t.k[i])) { const d = o.n[0] * t.n[0] + o.n[1] * t.n[1] + o.n[2] * t.n[2]; if (Math.abs(d) > .845) { const s = d < 0 ? -1 : 1; a += o.n[0] * s; b += o.n[1] * s; c += o.n[2] * s; } }
        const l = Math.hypot(a, b, c) || 1, w = [q[0] / 20, -q[1] / 20, -q[2] / 20]; pos.set(w, j); nor[j] = a / l; nor[j + 1] = -b / l; nor[j + 2] = -c / l; j += 3;
        for (let x = 0; x < 3; x++) { caja[x] = Math.min(caja[x], w[x]); caja[x + 3] = Math.max(caja[x + 3], w[x]); }
        uv[u++] = t.uv ? t.uv[i][0] : -1; uv[u++] = t.uv ? t.uv[i][1] : -1;
      }
    }
    const g = { pos, nor, uv, grupos, caja, tri: T.length }; geo.set(n, g); return g;
  }
  // --- modelos
  function modelo(texto, nombre) {
    const S = new Map(); let act = null, prim = null; const meta = { nombre: (nombre || 'Mi set').replace(/\.(ldr|mpd|dat|l3b)$/i, ''), caps: [] };
    for (let l of texto.split(/\r?\n/)) { l = l.trim(); const f = l.match(/^0\s+FILE\s+(.+)/i); if (f) { act = limpio(f[1]); S.set(act, []); prim ??= act; continue; } if (act === null) { act = prim = '__uno__'; S.set(act, []); } S.get(act).push(l); }
    for (const n of S.keys()) if (n !== prim) { ops.delete(n); geo.delete(n); } subs = S;
    const esPieza = n => n !== prim && (/\.dat$/.test(n) && S.get(n).some(l => /^[34]\s/.test(l)) || S.get(n).some(l => /^0\s+!LDRAW_ORG\s+(Unofficial_)?Part/i.test(l)));
    const P = []; let paso = 1, dado = false, cap = null, eti = null, pag = 0; const et = {};
    const va = (n, M, col, prof) => {
      for (const l of S.get(n)) {
        const t = l.split(/\s+/);
        if (t[0] === '1') { const r = limpio(t.slice(14).join(' ')), c = +t[1] === 16 ? col : Number(t[1]), m = por(M, t.slice(2, 14).map(Number)); if (S.has(r) && !esPieza(r) && prof < 20) va(r, m, c, prof + 1); else { P.push({ n: r, c, m, paso }); et[paso] ??= { n: eti, pag }; dado = true; } }
        else if (t[0] === '0') {
          const k = (t[1] || '').toUpperCase();
          if (k === 'STEP' && dado && eti === null) { paso++; dado = false; }
          else if (k === '!PASO') { if (P.length) paso++; eti = /^\d+$/.test(t[2]) ? +t[2] : t.slice(2).join(' '); pag = +t[3] || 0; if (typeof eti === 'string') pag = 0; }
          else if (k === '!CAP') meta.caps.push([l.replace(/^0\s+!CAP\s+/i, ''), P.length ? paso + 1 : paso]);
          else if (k === '!NOMBRE') meta.nombre = t.slice(2).join(' '); else if (k === '!SET') meta.set = t[2]; else if (k === '!GIRAR') meta.girar = +t[2]; else if (k === '!REMATE') meta.remate = +t[2]; else if (k === '!BRILLA') meta.brilla = +t[2]; else if (k === '!NOCHE') meta.noche = t[2]; else if (k === '!PIEZAS') meta.piezas = +t[2]; else if (k === '!LUZ') meta.luz = +t[2];
        }
      }
    };
    { const d = (S.get(prim) || []).find(l => /^0\s+\S/.test(l)), q = d && d.replace(/^0\s+/, ''), k = (nombre || '').match(/(\d{4,6})(-\d)?/); if (k) meta.set = k[1]; if (q && k && !/^(main model|modelo|!|\/\/|name:|author:|step|untitled|file|bfc|rotstep)/i.test(q) && !/\.(ldr|mpd)$/i.test(q)) meta.nombre = q.replace(/^[\d-]+\s*-?\s*/, '').slice(0, 60) || meta.nombre; }
    if (!prim) throw Error('El archivo está vacío.'); va(prim, ID, 71, 0); if (!P.length) throw Error('No encontré piezas adentro. ¿Es un archivo LDraw (.ldr o .mpd)?');
    let n = P[P.length - 1].paso; meta.sinPasos = n < 2 && P.length > 6;
    if (meta.sinPasos) { P.sort((a, b) => b.m[1] - a.m[1] || b.m[2] - a.m[2] || a.m[0] - b.m[0]); const k = Math.max(3, Math.ceil(P.length / 120)); P.forEach((p, i) => p.paso = 1 + Math.floor(i / k)); n = P[P.length - 1].paso; }
    meta.pasos = Array.from({ length: n }, (_, i) => ({ n: et[i + 1]?.n ?? i + 1, pag: et[i + 1]?.pag || 0 }));
    return { P, meta };
  }
  return { baja, colores, consigue, malla, modelo, hay, limpio };
})();
