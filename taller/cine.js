// El estudio: acomoda el set, decide cuándo cae cada pieza, mueve la cámara y pinta el cuadro del segundo t.
const Cine = (() => {
  const T = THREE, CAE = .34, su = x => x * x * (3 - 2 * x), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rad = Math.PI / 180;
  const azar = s => { let a = s | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  let R, esc, cam, orto, llave, cielo, amb, piso, O = [], mallas = [], mats = new Map(), COL = {}, meta = {}, cfg = {}, plan = null, est = null, W = 0, H = 0, rt, suma, borde, tapa, tex = new Map(), claveBorde = '', estado = [], girado = null, base = '';
  const lienzo = document.createElement('canvas'), V = (...a) => new T.Vector3(...a);
  const quad = f => new T.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, uniforms: {} });
  let pinta, junta, mId, qe, qc, qm;
  function arranca() {
    R = new T.WebGLRenderer({ canvas: lienzo, antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping; R.setClearColor(0, 0); R.autoClear = true; R.info.autoReset = true;
    esc = new T.Scene(); cam = new T.PerspectiveCamera(38, 1, .5, 900); orto = new T.OrthographicCamera(-1, 1, 1, -1, .1, 900);
    llave = new T.DirectionalLight('#FFEBD2', 2.6); cielo = new T.DirectionalLight('#EAF0FF', 1.5); amb = new T.HemisphereLight('#F4F1FF', '#C9B79C', .5);
    for (const l of [llave, cielo]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0004; l.shadow.normalBias = .035; esc.add(l, l.target); } esc.add(amb);
    // un cuarto de luz suave para los brillos del plástico
    const s = new T.Scene(), caja = (x, y, z, w, h, d, c, i) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    caja(0, 0, 0, 60, 40, 60, '#B9AEA0', .55); caja(-12, 18, 8, 16, .5, 12, '#FFF1DE', 9); caja(16, 10, 14, .5, 12, 10, '#D6E4FF', 4); caja(4, 15, -18, 14, 8, .5, '#FFE3C2', 3); caja(0, -14, 0, 60, .5, 60, '#A8967C', .5);
    const p = new T.PMREMGenerator(R); esc.environment = p.fromScene(s, .03).texture;
    const pts = [[0, 0], [24, 0]]; for (let i = 1; i <= 14; i++) pts.push([24 + 9 * Math.sin(i * Math.PI / 28), 9 - 9 * Math.cos(i * Math.PI / 28)]); pts.push([33, 70]);
    piso = new T.Mesh(new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), 72), new T.MeshStandardMaterial({ roughness: .92, side: T.DoubleSide, envMapIntensity: .3 })); piso.receiveShadow = true; esc.add(piso);
    qe = new T.Scene(); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); qm = new T.Mesh(new T.PlaneGeometry(2, 2)); qm.frustumCulled = false; qe.add(qm);
    junta = quad('uniform sampler2D a;varying vec2 u;void main(){gl_FragColor=texture2D(a,u);}'); junta.uniforms = { a: { value: null } }; Object.assign(junta, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor });
    pinta = quad(`uniform sampler2D a,b;uniform float n,ex,pl,stud,cuad,gr;uniform vec2 px;uniform vec3 papel,tinta;varying vec2 u;
vec3 agx(vec3 v){mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=clamp(log2(max(m*v,1e-6)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;}
vec3 ojo(vec3 v){float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.28));l=dot(v,vec3(.2126,.7152,.0722));v=l+1.32*(v-l);mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(m*v,0.,1.);}
float dif(vec2 d){vec4 p=texture2D(b,u+d*px),q=texture2D(b,u-d*px*(gr-1.));return (min(p.a,q.a)<.01&&max(p.a,q.a)>.01?1.:.62)*max(max(abs(p.r-q.r),abs(p.g-q.g)),max(abs(p.b-q.b),step(.004,abs(p.a-q.a))));}
void main(){vec4 c=texture2D(a,u)/n;vec3 v=ojo(agx(c.rgb/max(c.a,.001)*ex));if(pl>.5){vec2 g=(u-.5)/px/stud,h=abs(fract(g-.5)-.5)*stud,k=abs(fract(g/4.-.5)-.5)*stud*4.;vec3 f=mix(papel,tinta,.07*(1.-smoothstep(0.,1.4,min(h.x,h.y))));f=mix(f,tinta,.17*(1.-smoothstep(.4,1.8,min(k.x,k.y))));f=mix(f,papel,1.-cuad);float e=max(max(dif(vec2(1.,0.)),dif(vec2(0.,1.))),max(dif(vec2(.7)),dif(vec2(.7,-.7))));f=mix(f,tinta,.9*smoothstep(.1,.62,e)*max(.55,min(1.,e)));v=mix(f,v,c.a);}gl_FragColor=vec4(v,1.);}`);
    pinta.uniforms = { a: { value: null }, b: { value: null }, n: { value: 1 }, ex: { value: 1.25 }, pl: { value: 0 }, stud: { value: 20 }, cuad: { value: 1 }, gr: { value: 1 }, px: { value: new T.Vector2 }, papel: { value: new T.Vector3 }, tinta: { value: new T.Vector3 } };
    mId = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `varying vec3 w;varying float k;void main(){mat4 m=modelMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;
#endif
w=normalize(mat3(viewMatrix)*mat3(m)*normal);k=fract(sin(dot(m[3].xyz,vec3(12.98,78.23,37.71)))*4375.5);gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);}`, fragmentShader: 'varying vec3 w;varying float k;void main(){vec3 n=normalize(w);if(!gl_FrontFacing)n=-n;gl_FragColor=vec4(n*.5+.5,.15+.85*k);}', blending: T.NoBlending, toneMapped: false });
    lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); api.perdido && api.perdido(); });
  }
  function material(k) {
    if (mats.has(k)) return mats.get(k);
    const e = k.startsWith('e:') ? k.split(':') : null, c = e ? +e[2] : +k; let h = COL[c]; if (!h) { const s = c.toString(16).padStart(6, '0'); h = c >= 0x2000000 ? ['#' + s.slice(-6), 255, ''] : ['#9BA19D', 255, '']; }
    const m = new T.MeshPhysicalMaterial({ color: h[0], roughness: .24, side: T.DoubleSide, envMapIntensity: .55, clearcoat: .25, clearcoatRoughness: .12 }); m.name = '' + c;
    if (h[2] === 'CHROME' || h[2] === 'METAL') { m.metalness = .9; m.roughness = .2; m.envMapIntensity = 1; } else if (h[2] === 'PEARLESCENT') { m.metalness = .35; m.roughness = .34; } else if (h[2] === 'RUBBER') { m.roughness = .75; m.clearcoat = 0; }
    if (h[1] < 255) { m.transparent = true; m.opacity = .5; m.depthWrite = false; m.roughness = .05; m.userData.t = 1; }
    if (e) { const t = tex.get(e[1]); if (t) { m.map = t; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 dib=texture2D(map,vMapUv);if(vMapUv.x<0.||vMapUv.x>1.||vMapUv.y<0.||vMapUv.y>1.)dib.a=0.;diffuseColor.rgb=mix(diffuseColor.rgb,dib.rgb,dib.a);'); }; } }
    mats.set(k, m); return m;
  }
async function estampas(ruta) { try { const L = await (await fetch(ruta)).json(); await Promise.all(L.map(async ([n, u]) => { if (tex.has(n)) return; const t = await new T.TextureLoader().loadAsync(u); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; tex.set(n, t); })); } catch (e) { console.warn('sin estampas', e); } }
  // --- el set
  async function pon(M, colores, avisa) {
    COL = colores; meta = M.meta; for (const m of mallas) { esc.remove(m); m.geometry.dispose(); m.dispose(); } mallas = []; for (const m of mats.values()) m.dispose(); mats.clear(); O = [];
    const G = new Map(), D = [1, -1, -1]; let i = 0;
    for (const p of M.P) {
      const n = p.usa || p.n; if (!n) continue; const g = Piezas.malla(n); if (!g.tri) continue; if (++i % 60 === 0) { avisa && avisa(i / M.P.length); await new Promise(r => setTimeout(r)); }
      const a = p.m, b = new T.Matrix4().set(a[3], -a[4], -a[5], a[0] / 20, -a[6], a[7], a[8], -a[1] / 20, -a[9], a[10], a[11], -a[2] / 20, 0, 0, 0, 1);
      const c = g.caja, ce = V((c[0] + c[3]) / 2, (c[1] + c[4]) / 2, (c[2] + c[5]) / 2), f = (d, h) => d > 0 ? Math.max(d - h, d * .9) / d : 1;
      b.multiply(new T.Matrix4().makeTranslation(ce)).multiply(new T.Matrix4().makeScale(f(c[3] - c[0], .035), f(c[4] - c[1], .02), f(c[5] - c[2], .035))).multiply(new T.Matrix4().makeTranslation(-ce.x, -ce.y, -ce.z));
      const k = n + '|' + p.c; if (!G.has(k)) G.set(k, { g, c: p.c, L: [] }); const o = { b0: b, ce, g, paso: p.paso, c: p.c }; G.get(k).L.push(o); O.push(o);
    }
    for (const { g, c, L } of G.values()) {
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(g.pos, 3)); q.setAttribute('normal', new T.BufferAttribute(g.nor, 3)); q.setAttribute('uv', new T.BufferAttribute(g.uv, 2));
      const ms = g.grupos.map(([k, a, n], j) => { q.addGroup(a, n, j); const e = k.startsWith('e:') ? k.split(':') : null, x = +(e ? e[2] : k), y = x === 16 ? c : x; return material(e ? `e:${e[1]}:${y}` : '' + y); });
      const m = new T.InstancedMesh(q, ms, L.length); m.frustumCulled = false; m.castShadow = !ms.every(x => x.userData.t); m.receiveShadow = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (ms.some(x => x.userData.t)) m.renderOrder = 2; L.forEach((o, i) => { o.m = m; o.i = i; }); mallas.push(m); esc.add(m);
    }
    girado = null; claveBorde = ''; return { piezas: O.length, distintas: G.size, tri: O.reduce((s, o) => s + o.g.tri, 0) };
  }
  function gira(g) {
    if (girado === g) return; girado = g; const r = new T.Matrix4().makeRotationY(-g * rad), v = V();
    for (const o of O) { o.b = r.clone().multiply(o.b0); o.w = o.ce.clone().applyMatrix4(o.b); const a = o.g.caja; o.lo = V(1e9, 1e9, 1e9); o.hi = V(-1e9, -1e9, -1e9); for (let i = 0; i < 8; i++) { v.set(a[i & 1 ? 3 : 0], a[i & 2 ? 4 : 1], a[i & 4 ? 5 : 2]).applyMatrix4(o.b); o.lo.min(v); o.hi.max(v); } }
  }
  const caja = L => { const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (const o of L) { lo.min(o.lo); hi.max(o.hi); } return { lo, hi, cx: (lo.x + hi.x) / 2, cz: (lo.z + hi.z) / 2, y: lo.y, alto: hi.y - lo.y, med: Math.max(hi.x - lo.x, hi.z - lo.z) }; };
  // --- el guion: cuándo cae cada pieza y qué hace la cámara
  function guion(c) {
    cfg = c; gira(c.girar); const A = c.desde, B = c.hasta, todas = A <= 1 && B >= meta.pasos.length; const ya = O.filter(o => o.paso < A), L = O.filter(o => o.paso >= A && o.paso <= B);
    L.sort((a, b) => a.paso - b.paso || Math.round((a.lo.y - b.lo.y) * 20) || Math.round(a.w.z) - Math.round(b.w.z) || a.w.x - b.w.x);
    const vis = caja(ya.concat(L)), f = todas ? vis : caja(L); if (!todas) { f.med = Math.max(f.med * 1.15, 7); f.cx = f.cx; }
    const N = L.length, dur = c.dur, fin = Math.min(6.5, Math.max(1.2, dur * .2)), pre = c.estilo === 'desarme' ? Math.min(3.4, dur * .22) : 0, TA = dur - fin, az = azar(7); const MED = f.med + .6, GR = Math.max(1, (vis.med + 2) / 17);
    const P = { L, ya, vis, f, N, dur, fin, pre, TA, MED, GR, TOPE: f.alto, pasos: [], todas, A, B };
    if (c.estilo === 'pasos') {
      const g = new Map(); for (const o of L) (g.get(o.paso) || g.set(o.paso, []).get(o.paso)).push(o); const pe = [...g].map(([p, l]) => [p, l, .7 + .14 * Math.min(l.length, 12)]), s = pe.reduce((a, x) => a + x[2], 0); let t = .15;
      for (const [p, l, w] of pe) { const d = (TA - .3) * w / s, ca = Math.min(CAE, d * .55); l.forEach((o, i) => { o.t = t + (d * .62 - ca) * (l.length > 1 ? i / (l.length - 1) : 0); o.d = ca; }); const k = caja(l); P.pasos.push({ p, t, d, n: l.length, c: V((k.lo.x + k.hi.x) / 2, (k.lo.y + k.hi.y) / 2, (k.lo.z + k.hi.z) / 2) }); t += d; }
    } else {
      const d = c.estilo === 'lluvia' ? Math.min(1, TA * .2) : c.estilo === 'desarme' ? .6 : CAE, t0 = pre + .2; L.forEach((o, i) => { o.t = t0 + (TA - d - t0) * i / Math.max(1, N - 1); o.d = d; });
      for (const o of L) { const u = P.pasos[P.pasos.length - 1]; if (!u || u.p !== o.paso) P.pasos.push({ p: o.paso, t: o.t, d: 0, n: 1 }); else { u.n++; u.d = o.t - u.t; } }
    }
    // dónde caen al desarmarse y de dónde vienen volando
    const ord = L.map((_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1));[ord[i], ord[j]] = [ord[j], ord[i]]; }
    L.forEach((o, i) => { const g = ord[i] * 2.39996, r = P.MED * (todas ? .82 : .7) * Math.sqrt((ord[i] + .5) / N); o.s = V(f.cx + Math.cos(g) * r, 0, f.cz + Math.sin(g) * r); o.s.y = vis.y + (o.w.y - o.lo.y); o.yaw = az() * 6.28; o.eje = V(az() - .5, az() - .5, az() - .5).normalize(); o.ret = az() * .35; const h = az() * 6.28, e = az() * 1.1 + .1; o.v = V(Math.cos(h) * Math.cos(e), Math.sin(e), Math.sin(h) * Math.cos(e)).multiplyScalar(P.MED * (1 + az() * .5)); });
    P.alt = t => { let s = 0; for (let g = -.75; g <= .76; g += .25) { let m = ya.length ? caja0 - f.y : 0; for (const o of L) if (o.t <= t + g) m = Math.max(m, o.hi.y - f.y); s += m; } return s / 7; }; const caja0 = ya.length ? Math.min(caja(ya).hi.y, f.hi.y) : f.y;
    const tab = Array.from({ length: 121 }, (_, i) => P.alt(dur * i / 120)); P.alt = t => { const x = cl(t / dur) * 120, i = Math.min(119, x | 0); return tab[i] + (tab[i + 1] - tab[i]) * (x - i); };
    const cu = x => (L.find(o => o.hi.y - f.y >= x * P.TOPE) || { t: TA }).t; let C = [.31, .52, .74, .86].map(cu), k = [0, ...C, TA]; if (Math.min(...k.slice(1).map((x, i) => x - k[i])) < Math.max(1.2, .08 * TA)) C = [.27, .45, .63, .8].map(x => x * TA); const X = TA + .4, re = c.remate || 0;
    P.tomas = { cine: [[0, C[0], 0, 0, 0, 0, 1], [C[0], C[1], -38, -22, 20, 26], [C[1], C[2], 0, 0, 0, 0, 1], [C[2], C[3], 28, 44, 34, 40], [C[3], X, -30, 0, 52, 22], [X, dur, 0, 360 + re, 14, 20]], pasos: [[0, X, -26, 22, 27, 24], [X, dur, 22, 360 + re, 24, 18]], vuelta: [[0, X, -30, 330, 30, 22], [X, dur, 330, 360 + re, 22, 16]], desarme: [[0, pre, -16, 0, 14, 24], [pre, X, 0, 300, 24, 26], [X, dur, 300, 360 + re, 26, 16]], lluvia: [[0, X, -20, 25, 12, 24], [X, dur, 25, 360 + re, 24, 17]] }[c.estilo];
    P.golpes = L.map(o => o.t + o.d).filter(t => t < dur); plan = P; estado = new Int8Array(L.length).fill(-1); pesta = -1; return P;
  }
  let pesta = -1; const CERO = new T.Matrix4().makeScale(0, 0, 0), M1 = new T.Matrix4(), M2 = new T.Matrix4(), Q = new T.Quaternion(), Qy = new T.Quaternion(), UP = V(0, 1, 0), v1 = V();
  function acomoda(t, completo) {
    const P = plan, toc = new Set(), pon = (o, m) => { o.m.setMatrixAt(o.i, m); toc.add(o.m); };
    const giraEn = (o, p, q) => { M1.makeTranslation(p.x, p.y, p.z).multiply(M2.makeRotationFromQuaternion(q)).multiply(M2.makeTranslation(-o.w.x, -o.w.y, -o.w.z)).multiply(o.b); pon(o, M1); };
    if (pesta < 0) { const s = new Set(P.L), y = new Set(P.ya); for (const o of O) if (!s.has(o)) pon(o, y.has(o) ? o.b : CERO); pesta = 1; }
    P.L.forEach((o, i) => {
      const u = completo ? 1 : (t - o.t) / o.d;
      if (u >= 1) { if (estado[i] !== 1) { pon(o, o.b); estado[i] = 1; } return; }
      if (cfg.estilo === 'desarme') {
        const t0 = P.pre * .3 + o.ret * P.pre * .3, dd = P.pre * .42, a = (t - t0) / dd;
        if (a <= 0 && t < P.pre) { if (estado[i] !== 1) { pon(o, o.b); estado[i] = 1; } return; }
        Qy.setFromAxisAngle(UP, o.yaw);
        if (a < 1 && t < P.pre) { const k = cl(a); v1.lerpVectors(o.w, o.s, k); v1.y = o.w.y + (o.s.y - o.w.y) * k * k + Math.sin(k * Math.PI) * 1.2; Q.setFromAxisAngle(o.eje, Math.sin(k * Math.PI) * 2.6).multiply(Qy.slerpQuaternions(new T.Quaternion(), Qy.clone(), k)); giraEn(o, v1, Q); estado[i] = 2; return; }
        if (u <= 0) { if (estado[i] !== 3) { giraEn(o, o.s, Qy); estado[i] = 3; } return; }
        const k = su(u); v1.lerpVectors(o.s, o.w, k); v1.y += Math.sin(u * Math.PI) * (3 + .3 * o.w.distanceTo(o.s)) * (1 - .35 * u); Q.slerpQuaternions(Qy, new T.Quaternion(), k); giraEn(o, v1, Q); estado[i] = 2; return;
      }
      if (u < 0) { if (estado[i] !== 0) { pon(o, CERO); estado[i] = 0; } return; }
      estado[i] = 2;
      if (cfg.estilo === 'lluvia') { const k = 1 - (1 - u) ** 3; v1.copy(o.v).multiplyScalar(1 - k).add(o.w); Q.setFromAxisAngle(o.eje, (1 - k) * 4); giraEn(o, v1, Q); return; }
      const c = u < .82 ? 5.5 * (1 - u * u) : 5.5 * (1 - u * u) * .55; pon(o, M1.makeTranslation(0, c * (cfg.estilo === 'pasos' ? .7 : 1), 0).multiply(o.b));
    });
    for (const m of toc) m.instanceMatrix.needsUpdate = true;
  }
  function toma(t) {
    const P = plan, f = P.f, S = P.tomas, q = S.find(q => t < q[1]) || S[S.length - 1], ul = q === S[S.length - 1], u = cl((t - q[0]) / Math.max(.01, q[1] - q[0])), k = ul || cfg.estilo === 'desarme' && q === S[0] ? su(u) : u; const A = W / H;
    const gi = (q[2] + (q[3] - q[2]) * k + cfg.az) * rad, el = cl(q[4] + (q[5] - q[4]) * k + cfg.el, -4, 88) * rad, comp = ul || cfg.estilo === 'desarme' || cfg.estilo === 'lluvia' || q === S[S.length - 2] && cfg.estilo === 'cine', h = comp ? P.TOPE : P.alt(t), z = 1 / cfg.zoom;
    if (q[6]) { const al = (A < 1 ? Math.max(P.TOPE * 1.3, (P.f.med + .6) * 1.08 / A) : Math.max(P.TOPE * 1.45, P.f.med * 1.4 / A)) * z; return { orto: true, al, mira: V(f.cx, f.y + P.TOPE * .5, f.cz), dir: V(0, 0, 1), d: 60 + P.GR * 40 }; }
    const v0 = Math.atan(18 / 52), fv = A < 1 ? v0 : Math.atan(Math.tan(v0) / A), fh = Math.atan(Math.tan(fv) * A), ra = P.MED * .62; let d = Math.max(ra / Math.tan(fh) + ra * .3, Math.max(h, Math.min(7, P.MED * .5)) * .62 / Math.tan(fv) + ra) * z; const mira = V(f.cx, f.y + h * (ul ? .5 : .56), f.cz);
    if (ul) d *= 1 - .2 * k; if (cfg.estilo === 'desarme') d *= ul ? 1.12 : 1.12 + .1 * su(cl(t / P.pre));
    if (cfg.estilo === 'pasos' && !ul && P.pasos.length) { let i = P.pasos.findIndex(x => t < x.t + x.d); if (i < 0) i = P.pasos.length - 1; const m = V(); let s = 0; for (let j = Math.max(0, i - 3); j <= Math.min(P.pasos.length - 1, i + 3); j++) { const x = P.pasos[j], w = Math.exp(-(((t - x.t - x.d / 2) / Math.max(.5, x.d * 1.2)) ** 2)); m.addScaledVector(x.c, w); s += w; } if (s > 1e-4) mira.lerp(m.multiplyScalar(1 / s), .4 * cl((P.TA - t) / 1.5)); d *= .84; }
    return { orto: false, fov: 2 * fv / rad, mira, dir: V(Math.sin(gi) * Math.cos(el), Math.sin(el), Math.cos(gi) * Math.cos(el)), d };
  }
  function tamano(w, h) { if (w === W && h === H) return; W = w; H = h; R.setSize(w, h, false); for (const x of [rt, suma, borde]) x && x.dispose(); const hf = T.HalfFloatType, o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, type: hf }; rt = [1, 4].map(s => new T.WebGLRenderTarget(w, h, { ...o, samples: s === 1 ? 0 : 4 })); rt.dispose = () => rt.forEach?.(x => x.dispose()); suma = new T.WebGLRenderTarget(w, h, { ...o, type: R.extensions.has('EXT_float_blend') && R.extensions.has('EXT_color_buffer_float') && R.extensions.has('OES_texture_float_linear') ? T.FloatType : hf, depthBuffer: false }); borde = new T.WebGLRenderTarget(w, h, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); claveBorde = ''; }
  const mezcla = (a, b, n) => new T.Color(a).lerp(new T.Color(b), n), hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  // t en segundos; muestras = pasadas de luz que se promedian; sigue = agregar pasadas a lo ya pintado
  let claro = 0;
  function cuadro(t, muestras = 1, sigue = 0) {
    const P = plan; if (!P) return; const c = cfg; let ta = t; if (c.stop && t < P.TA) ta = Math.floor(t * 12 + 1e-6) / 12;
    if (!sigue) acomoda(ta); const q = toma(ta), C = q.orto ? orto : cam, no = c.noche ? su(cl((t - P.TA - .4) / Math.min(1.6, P.fin * .4))) : 0;
    { const f = new T.Color(c.fondo), l = .3 * f.r + .59 * f.g + .11 * f.b; claro = q.orto || l < .35 ? 0 : 1 - no; } // qué tan de día está, para la tinta del letrero
    if (q.orto) { orto.top = q.al / 2; orto.bottom = -q.al / 2; orto.left = -q.al / 2 * W / H; orto.right = -orto.left; } else { cam.fov = q.fov; cam.aspect = W / H; } C.position.copy(q.mira).addScaledVector(q.dir, q.d); C.lookAt(q.mira); C.near = Math.max(.3, q.d - 200); C.far = q.d + 700; C.updateProjectionMatrix();
    const der = V().crossVectors(UP, q.dir).normalize(), arr = V().crossVectors(q.dir, der), pos = C.position.clone();
    piso.visible = false;
    if (q.orto) { const k = [W, H, q.al, c.girar, P.A, P.B, c.estilo].join(); if (k !== claveBorde) { claveBorde = k; const g = estado; estado = new Int8Array(P.L.length).fill(-1); acomoda(0, true); esc.overrideMaterial = mId; const e = esc.environment; R.shadowMap.autoUpdate = false; R.setRenderTarget(borde); R.clear(); R.render(esc, C); esc.overrideMaterial = null; R.shadowMap.autoUpdate = true; estado = g.fill(-1); acomoda(ta); } }
    piso.visible = !q.orto; piso.position.set(P.vis.cx, P.vis.y - .02, P.vis.cz); piso.scale.setScalar(2.2 * P.GR * (c.estilo === 'desarme' ? 1.15 : 1));
    const co = q.orto ? '#E9DFCF' : c.fondo; piso.material.color.copy(mezcla(co, c.fondoNoche || '#6B6478', no)); 
    const rs = (P.vis.med * .5 + P.vis.alto * .5 + 5) * (c.estilo === 'desarme' ? 1.7 : c.estilo === 'lluvia' ? 1.3 : 1), ce = V(P.vis.cx, P.vis.y + P.vis.alto * .45, P.vis.cz); for (const l of [llave, cielo]) { const s = l.shadow.camera; if (s.right !== rs) { s.left = s.bottom = -rs; s.right = s.top = rs; s.near = 1; s.far = rs * 8; s.updateProjectionMatrix(); } l.target.position.copy(ce); l.target.updateMatrixWorld(); }
    const cine = muestras > 1 || sigue > 0, d1 = new T.Color('#FFEBD2'), luz = c.luz; llave.color.copy(mezcla('#FFEBD2', '#A9B4E6', no)); llave.intensity = 2.5 * luz * (1 - .58 * no); cielo.visible = cine; cielo.color.copy(mezcla('#F2F1FF', '#8C93C4', no)); cielo.intensity = 1.9 * luz * (1 - .48 * no); amb.intensity = (cine ? .28 : 1.15) * luz * (1 - .6 * no);
    for (const [k, m] of mats) { m.envMapIntensity = (m.metalness > .5 ? 1 : .5) * (1 - .55 * no); const b = c.brilla && m.name === '' + c.brilla ? su(cl((t - P.TA - .9) / Math.min(.6, P.fin * .2))) : 0; m.emissive.set(b ? c.brillo || '#FFB84D' : 0); m.emissiveIntensity = 1.7 * b; if (m.userData.t) m.opacity = .5 + .4 * b; } piso.material.envMapIntensity = .3 * (1 - .6 * no);
    R.setRenderTarget(suma); if (!sigue) R.clear(); const base = V(-20, 30, 22), r = V();
    for (let i = sigue; i < sigue + muestras; i++) {
      if (cine) {
        const a = hal(i + 1, 2), b = hal(i + 1, 3), e = hal(i + 1, 5), g = hal(i + 1, 7); C.setViewOffset(W, H, a - .5, b - .5, W, H); const rl = 3.2 * Math.sqrt(e), an = g * 6.283; r.set(Math.cos(an) * rl, Math.sin(an) * rl * .6, Math.sin(an) * rl); llave.position.copy(ce).add(base.clone().add(r).normalize().multiplyScalar(rs * 4));
        const y = Math.sqrt(1 - .94 * b), s = Math.sqrt(1 - y * y), an2 = a * 6.283 + e * 2; cielo.position.copy(ce).add(V(Math.cos(an2) * s, y, Math.sin(an2) * s).multiplyScalar(rs * 4));
        if (c.lente && !q.orto) { const ap = c.lente * P.MED * .02 * Math.sqrt(g), x = e * 6.283; C.position.copy(pos).addScaledVector(der, Math.cos(x) * ap).addScaledVector(arr, Math.sin(x) * ap); C.lookAt(q.mira); }
      } else { C.clearViewOffset(); llave.position.copy(ce).add(base.clone().normalize().multiplyScalar(rs * 4)); }
      const des = cine && muestras + sigue >= 6 ? rt[0] : rt[1]; R.setRenderTarget(des); R.clear(); R.render(esc, C); qm.material = junta; junta.uniforms.a.value = des.texture; R.autoClear = false; R.setRenderTarget(suma); R.render(qe, qc); R.autoClear = true;
    }
    C.clearViewOffset(); const u = pinta.uniforms; u.a.value = suma.texture; u.b.value = borde.texture; u.n.value = sigue + muestras; u.pl.value = q.orto ? 1 : 0; u.px.value.set(1 / W, 1 / H); u.stud.value = H / (q.al || 40); const rgb = (v, h) => { const n = parseInt(h.slice(1), 16); v.set((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }; rgb(u.papel.value, c.papel); rgb(u.tinta.value, c.tinta); u.ex.value = 1.5; u.gr.value = cl(Math.round(Math.min(W, H) / 540), 1, 3); qm.material = pinta; R.setRenderTarget(null); R.render(qe, qc);
  }
  const pasoEn = t => { if (!plan) return null; let r = plan.pasos[0]; for (const p of plan.pasos) if (p.t <= t + 1e-4) r = p; else break; return r; };
  const api = { lienzo, arranca, pon, estampas, guion, cuadro, tamano, pasoEn, get plan() { return plan; }, get meta() { return meta; }, get claro() { return claro; }, colores: () => [...new Set(O.map(o => o.c))], get info() { return R.info; } }; return api;
})();
