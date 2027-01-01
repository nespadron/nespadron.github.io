// Sonido propio, sin derechos de nadie: un clic por cada pieza que cae y una base suave.
const Sonido = (() => {
  const sr = 44100;
  function hace(golpes, dur, cfg) {
    const n = Math.ceil(dur * sr), I = new Float32Array(n), D = new Float32Array(n); let s = 3; const az = () => { s = Math.imul(s ^ s >>> 15, 2246822507) + 0x6D2B79F5 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; };
    const suma = (x, t, v, pan) => { const i = Math.round(t * sr), a = v * (1 - Math.max(0, pan)), b = v * (1 + Math.min(0, pan)); for (let k = Math.max(0, -i); k < x.length && i + k < n; k++) { I[i + k] += x[k] * a; D[i + k] += x[k] * b; } };
    if (cfg.clics) {
      const L = []; for (let j = 0; j < 14; j++) { const m = .05 * sr | 0, y = new Float32Array(m), k = .9 + az() * .25; for (const [f, a, d] of [[1750, .6, 160], [3150, .8, 240], [5200, .45, 330], [620, .5, 120]]) { const h = az() * 6; for (let i = 0; i < m; i++) y[i] += a * Math.sin(6.28318 * f * k * i / sr + h) * Math.exp(-d * i / sr); } for (let i = 0; i < m; i++) y[i] += (az() - .5) * 1.8 * Math.exp(-900 * i / sr); const q = .012 * sr | 0; for (let i = m - 1; i >= q; i--) y[i] += .5 * y[i - q]; for (let i = 0; i < m; i++) y[i] *= Math.min(1, i / sr * 4000); L.push(y); }
      let u = -1; for (const t of golpes) { const v = (t - u > .09 ? .17 : .1) * cfg.clics; if (t - u < .012) continue; u = t; suma(L[az() * 14 | 0], t, v * (.7 + az() * .4), az() * .8 - .4); }
    }
    if (cfg.musica) {
      const hz = m => 440 * 2 ** ((m - 69) / 12), b = 60 / 104, AC = [[48, 64, 67, 71], [45, 60, 64, 67], [41, 57, 60, 64], [43, 59, 62, 65]], ya = {};
      const nota = (m, d, br) => ya[m + '/' + d] ||= (() => { const x = new Float32Array(d * sr | 0), f = hz(m); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = (Math.sin(6.28318 * f * t) + br * Math.sin(25.1327 * f * t) * Math.exp(-14 * t)) * Math.exp(-t * 3.2 / d) * Math.min(1, t * 300); } return x; })();
      for (let t = 0, k = 0; t < dur; t += 4 * b, k++) { const a = AC[k % 4]; suma(nota(a[0] - 12, b * 3, 0), t, .16 * cfg.musica, 0);[1, 3, 2, 3, 1, 2, 3, 2].forEach((q, i) => suma(nota(a[q] + 12, b * 1.3, .25), t + i * b / 2, .055 * cfg.musica, i % 2 ? .3 : -.3)); }
    }
    let p = .6; for (const x of [I, D]) for (let i = 0; i < n; i++) { x[i] = Math.tanh(x[i] * 1.3) * Math.min(1, i / sr / .3) * Math.min(1, Math.max(0, (dur - i / sr) / 1.2)); p = Math.max(p, Math.abs(x[i])); }
    for (const x of [I, D]) for (let i = 0; i < n; i++) x[i] *= .85 / p; return { sr, I, D, n };
  }
  return { hace };
})();
