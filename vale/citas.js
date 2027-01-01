/* Motor de citas: la parte que ve el cliente y el panel del dueño.
   CITAS = { negocio:'berna', url:'', llave:'' }. Sin url corre en modo demo: todo se guarda en ese teléfono. */
(() => {
const C = window.CITAS || {}, VIVO = !!C.url, PIDE = !VIVO && !!C.pide, Z = 'America/Mexico_City', MIN = 6e4, DIA = 864e5;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const f = (o, d) => new Intl.DateTimeFormat('es-MX', {timeZone: Z, ...o}).format(new Date(d));
const dia = d => new Intl.DateTimeFormat('en-CA', {timeZone: Z}).format(new Date(d));
const hora = d => f({hour:'numeric', minute:'2-digit', hour12:true}, d).replace(/\s?a\.\s?m\./i, ' AM').replace(/\s?p\.\s?m\./i, ' PM');
const a12 = h => { const [a, b] = h.split(':'); return `${a % 12 || 12}:${b} ${a < 12 ? 'AM' : 'PM'}`; };
const mas = (d, n) => dia(Date.parse(d + 'T12:00-06:00') + n * DIA);
const dow = d => new Date(d + 'T12:00Z').getUTCDay();
const nomDia = d => { const h = dia(Date.now()); return d === h ? 'Hoy' : d === mas(h, 1) ? 'Mañana' : f({weekday:'long'}, d + 'T12:00-06:00').replace(/^./, c => c.toUpperCase()); };
const largo = d => f({weekday:'long', day:'numeric', month:'long'}, d).replace(',', '');
const corto = d => f({day:'numeric', month:'short'}, d + 'T12:00-06:00').replace('.', '');
const pesos = n => n == null ? '' : '$' + Number(n).toLocaleString('es-MX');
const guarda = { lee: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, pon: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const wa = (tel, txt) => `https://wa.me/${tel ? '52' + tel : ''}?text=${encodeURIComponent(txt)}`;
const ERR = { OCUPADA:'Esa hora se acaba de ocupar. Escoge otra.', TELEFONO:'El teléfono lleva 10 números.', NOMBRE:'Falta tu nombre.', LIMITE:'Ya tienes 2 citas apartadas con este teléfono. Cancela una para apartar otra.', NO_SE_PUEDE:'Esa cita ya pasó o ya no está activa.', ENCIMA:'Se encima con otra cita.', CLAVE:'El correo o la contraseña no coinciden.', RED:'No hay conexión. Revisa tu internet e intenta otra vez.' };
const falla = c => Object.assign(new Error(c), {c}), dice = e => ERR[e.c] || 'Algo falló. Intenta otra vez en un minuto.';

/* ---------- De dónde salen los datos ---------- */
const llave = 'citas-' + C.negocio, sesion = { v: guarda.lee(llave + '-sesion') };
async function red(ruta, op = {}, otra) {
  let r; try { r = await fetch(C.url + ruta, {...op, headers: {apikey: C.llave, 'Content-Type':'application/json', ...(op.dueno && sesion.v ? {Authorization:'Bearer ' + sesion.v.access_token} : {}), ...op.headers}}); } catch { throw falla('RED'); }
  if (r.status === 401 && op.dueno && !otra && sesion.v?.refresh_token) { await entrar('refresh_token', {refresh_token: sesion.v.refresh_token}); return red(ruta, op, 1); }
  const j = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw falla(/sin_encimar/.test(j?.message) ? 'ENCIMA' : ERR[j?.message] ? j.message : 'OTRO');
  return j;
}
async function entrar(tipo, datos) {
  try { sesion.v = await red('/auth/v1/token?grant_type=' + tipo, {method:'POST', body: JSON.stringify(datos)}); }
  catch (e) { sesion.v = null; guarda.pon(llave + '-sesion', null); throw e.c === 'RED' ? e : falla('CLAVE'); }
  guarda.pon(llave + '-sesion', sesion.v);
}
const vivo = {
  rpc: (n, a) => red('/rest/v1/rpc/' + n, {method:'POST', body: JSON.stringify(a)}),
  lista: (t, q = '') => red(`/rest/v1/${t}?select=*${q}`, {dueno: 1}),
  pon: (t, d) => red('/rest/v1/' + t, {dueno: 1, method:'POST', body: JSON.stringify(d), headers:{Prefer:'return=representation'}}).then(r => r[0]),
  cambia: (t, id, d) => red(`/rest/v1/${t}?id=eq.${id}`, {dueno: 1, method:'PATCH', body: JSON.stringify(d), headers:{Prefer:'return=representation'}}).then(r => r[0]),
  quita: (t, id) => red(`/rest/v1/${t}?id=eq.${id}`, {dueno: 1, method:'DELETE'}),
};

/* Demo: las mismas reglas de la base, en el teléfono. */
const demo = (() => {
  const iso = (d, h) => new Date(`${d}T${h}:00-06:00`).toISOString();
  const nuevo = () => {
    const s = C.demo, b = {servicios: s.servicios.map((x, i) => ({id:'s' + i, orden:i, activo:true, colchon:0, ...x})), horarios: [], citas: []};
    s.dias.forEach(d => s.bloques.forEach(([a, c]) => b.horarios.push({id: uuid(), dia:d, fecha:null, abre:a, cierra:c})));
    let k = 0; for (let n = 0; n < 9; n++) { const d = mas(dia(Date.now()), n); if (!s.dias.includes(dow(d))) continue;
      s.ocupadas[n % s.ocupadas.length].forEach(([h, i]) => { const ini = iso(d, h);
        b.citas.push({id: uuid(), token: uuid(), servicio:'s' + i, inicio: ini, fin: new Date(Date.parse(ini) + (s.servicios[i].minutos + (s.servicios[i].colchon || 0)) * MIN).toISOString(), nombre: s.nombres[k++ % s.nombres.length], telefono:'33555501' + String(k % 90 + 10), estado:'apartada', ej:1}); }); }
    return b; };
  const K = llave + '-demo2'; let B = C.demo ? guarda.lee(K) : null;
  if (C.demo && (!B || B.de !== dia(Date.now()))) { const mias = (B?.citas || []).filter(c => !c.ej), cfg = B && {servicios: B.servicios, horarios: B.horarios}; B = {...nuevo(), ...cfg, de: dia(Date.now())};
    B.citas = B.citas.filter(c => !mias.some(m => m.estado !== 'cancelada' && m.inicio < c.fin && c.inicio < m.fin)).concat(mias); }
  const ok = () => { guarda.pon(K, B); window.dispatchEvent(new Event('citas')); }, choca = (i, fi, id) => B.citas.some(c => c.id !== id && c.estado !== 'cancelada' && c.inicio < fi && i < c.fin);
  const serv = id => { const s = B.servicios.find(x => x.id === id); if (!s) throw falla('OTRO'); return s; };
  const dura = id => { const s = serv(id); return (s.minutos + s.colchon) * MIN; };
  const json = c => { const s = serv(c.servicio); return {...c, fin: new Date(Date.parse(c.inicio) + s.minutos * MIN).toISOString(), servicio: s.nombre, servicio_id: s.id, precio: s.precio}; };
  const libres = (sid, desde, n) => { const s = serv(sid), out = [], min = Date.now() + (C.demo.antes || 60) * MIN;
    for (let k = 0; k < n; k++) { const d = mas(desde, k), esp = B.horarios.filter(h => h.fecha === d), hs = (esp.length ? esp : B.horarios.filter(h => h.dia === dow(d))).filter(h => h.abre);
      hs.forEach(h => { for (let t = Date.parse(iso(d, h.abre)); t + s.minutos * MIN <= Date.parse(iso(d, h.cierra)); t += (C.demo.paso || 20) * MIN) { const i = new Date(t).toISOString(); if (t >= min && !choca(i, new Date(t + dura(sid)).toISOString())) out.push(i); } }); }
    return [...new Set(out)].sort(); };
  const por = tk => B.citas.find(c => c.token === tk), F = {
    negocio_publico: () => ({nombre: C.demo.nombre, whatsapp: C.demo.whatsapp, dias_max: 30, servicios: B.servicios.filter(s => s.activo).sort((a, b) => a.orden - b.orden), horario: B.horarios.filter(h => h.dia != null && h.abre).sort((a, b) => a.dia - b.dia || a.abre.localeCompare(b.abre))}),
    horas_libres: a => libres(a.p_servicio, a.p_desde, a.p_dias),
    apartar: a => { const ya = por(a.p_token); if (ya) return json(ya); const tel = a.p_telefono.replace(/\D/g, '').slice(-10);
      if (a.p_nombre.trim().length < 2) throw falla('NOMBRE'); if (tel.length !== 10) throw falla('TELEFONO');
      if (B.citas.filter(c => c.telefono === tel && c.estado === 'apartada' && Date.parse(c.inicio) > Date.now()).length >= 2) throw falla('LIMITE');
      if (!libres(a.p_servicio, dia(a.p_inicio), 1).includes(a.p_inicio)) throw falla('OCUPADA');
      const c = {id: uuid(), token: a.p_token, servicio: a.p_servicio, inicio: a.p_inicio, fin: new Date(Date.parse(a.p_inicio) + dura(a.p_servicio)).toISOString(), nombre: a.p_nombre.trim(), telefono: tel, estado:'apartada', nueva:1}; B.citas.push(c); ok(); return json(c); },
    mi_cita: a => { const c = por(a.p_token); return c ? json(c) : null; },
    cancelar: a => { const c = por(a.p_token); if (!c || Date.parse(c.inicio) < Date.now()) throw falla('NO_SE_PUEDE'); c.estado = 'cancelada'; ok(); return json(c); },
    mover: a => { const c = por(a.p_token); if (!c || c.estado !== 'apartada') throw falla('NO_SE_PUEDE'); if (!libres(c.servicio, dia(a.p_inicio), 1).includes(a.p_inicio)) throw falla('OCUPADA');
      c.inicio = a.p_inicio; c.fin = new Date(Date.parse(a.p_inicio) + dura(c.servicio)).toISOString(); ok(); return json(c); } };
  const pon = (t, d) => { const x = {id: uuid(), ...d}; if (t === 'citas') { x.token ||= uuid(); x.estado ||= 'apartada'; x.fin = new Date(Date.parse(x.inicio) + dura(x.servicio)).toISOString(); if (x.estado !== 'cancelada' && choca(x.inicio, x.fin, x.id)) throw falla('ENCIMA'); } B[t].push(x); ok(); return {...x}; };
  const A = g => async (...a) => structuredClone(g(...a) ?? null);
  return { rpc: A((n, a) => F[n](a)), lista: A((t, q = '') => { const r = q.match(/inicio=gte\.([^&]+)&inicio=lt\.([^&]+)/); return r ? B[t].filter(c => c.inicio >= decodeURIComponent(r[1]) && c.inicio < decodeURIComponent(r[2])).sort((a, b) => a.inicio.localeCompare(b.inicio)) : B[t]; }),
    pon: A(pon), cambia: A((t, id, d) => { const x = B[t].find(y => y.id === id), n = {...x, ...d}; if (t === 'citas') { if (d.inicio) n.fin = new Date(Date.parse(n.inicio) + dura(n.servicio)).toISOString(); if (n.estado !== 'cancelada' && choca(n.inicio, n.fin, id)) throw falla('ENCIMA'); } Object.assign(x, n); ok(); return n; }),
    quita: A((t, id) => { B[t] = B[t].filter(x => x.id !== id); ok(); }), reinicia: () => { B = {...nuevo(), de: dia(Date.now())}; guarda.pon(llave + '-mias', null); ok(); } };
})();
/* Por WhatsApp: sin base de datos. No enseña horas libres porque no las sabe: el cliente dice qué día y qué rato le queda,
   el mensaje sale ya escrito y el negocio confirma la hora. CITAS.pide = { nombre, whatsapp, servicios:[…], ratos:[…] } */
function pide(el) {
  const Q = C.pide, yo = guarda.lee(llave + '-yo') || {}, hoy = dia(Date.now()), ds = Array.from({length: 14}, (_, i) => mas(hoy, i)), E = {s: null, d: null, r: null, n: yo.n || '', x: ''};
  const bt = (k, v, t, c) => `<button type="button" class="${c}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${E[k] === v}">${t}</button>`;
  const cuando = d => `${d === hoy ? 'hoy ' : d === mas(hoy, 1) ? 'mañana ' : ''}${largo(d + 'T12:00-06:00')}`;
  const texto = () => `Hola ${Q.nombre}, soy ${E.n.trim()}. Quiero ${Q.articulo ? Q.articulo + ' ' : ''}${E.s.toLowerCase()}. ¿Tienes lugar ${cuando(E.d)}, ${E.r.toLowerCase()}?${E.x.trim() ? ' ' + (Q.antesNota || '') + E.x.trim() : ''}`;
  const falta = () => !E.s ? 'Escoge qué necesitas' : !E.d ? 'Escoge el día' : !E.r ? 'Escoge a qué hora te queda' : E.n.trim().length < 2 ? 'Escribe tu nombre' : '';
  const pie = () => { const f = falta(), b = el.querySelector('#c-manda'); b.textContent = f || 'Pedir mi cita por WhatsApp'; b.toggleAttribute('aria-disabled', !!f); if (f) b.removeAttribute('href'); else b.href = wa(Q.whatsapp, texto()); };
  const marca = () => { el.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', E[b.dataset.k] === b.dataset.v)); pie(); };
  el.innerHTML = `<fieldset><legend>${esc(C.pregunta || '¿Qué necesitas?')}</legend><div class="c-servs">${Q.servicios.map(s => bt('s', s, `<b>${esc(s)}</b>`, 'c-s')).join('')}</div></fieldset>
    <fieldset><legend>¿Qué día?</legend><div class="c-dias">${ds.map(d => bt('d', d, `<span>${nomDia(d)}</span><b>${corto(d)}</b>`, 'c-d')).join('')}</div></fieldset>
    <fieldset><legend>¿A qué hora te queda?</legend><div class="c-servs">${Q.ratos.map(r => bt('r', r, `<b>${esc(r)}</b>`, 'c-s')).join('')}</div></fieldset>
    <label for="c-nombre">Tu nombre</label><input id="c-nombre" autocomplete="name" maxlength="60" value="${esc(E.n)}">
    ${Q.nota ? `<label for="c-nota">${esc(Q.nota)}</label><input id="c-nota" maxlength="140">` : ''}
    <a class="c-btn p" id="c-manda" target="_blank" rel="noopener" role="button"></a><p class="c-nota">${esc(C.consentimiento || '')} ${esc(Q.nombre)} te confirma la hora por ahí mismo. <a href="#aviso" data-a="aviso">Aviso de privacidad</a></p>`;
  el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { E[b.dataset.k] = b.dataset.v; return marca(); }
    if (e.target.closest('[data-a=aviso]')) { const m = document.getElementById('aviso'); if (m?.showModal) { e.preventDefault(); m.showModal(); } }
    if (e.target.closest('#c-manda')) { if (falta()) { e.preventDefault(); if (/nombre/.test(falta())) el.querySelector('#c-nombre').focus(); } else guarda.pon(llave + '-yo', {...yo, n: E.n.trim()}); } });
  el.addEventListener('input', e => { if (e.target.id === 'c-nombre') E.n = e.target.value; if (e.target.id === 'c-nota') E.x = e.target.value; pie(); });
  pie(); return {ir: s => { if (Q.servicios.includes(s)) { E.s = s; marca(); } return Promise.resolve(); }};
}

const api = VIVO ? vivo : demo, slug = {p_slug: C.negocio};
const libres = (s, d, n) => api.rpc('horas_libres', {...slug, p_servicio: s, p_desde: d, p_dias: n}).then(l => l.map(x => new Date(x).toISOString()));

/* ---------- Lo que ve el cliente ---------- */
async function cliente(el) {
  if (PIDE) return pide(el);
  const E = {paso: 'escoger', s: null, d: null, h: null, horas: {}, err: '', mueve: null, cita: null, tk: uuid()};
  let N, turno = 0; const borrador = v => { try { return v ? sessionStorage.setItem(llave + '-borrador', JSON.stringify(v)) : JSON.parse(sessionStorage.getItem(llave + '-borrador')); } catch { return null; } };
  const quien = borrador() || guarda.lee(llave + '-yo') || {};
  const mias = () => guarda.lee(llave + '-mias') || [];
  const carga = async () => { const v = ++turno, hoy = dia(Date.now()); E.carga = 1; pinta();
    try { const l = await libres(E.s, hoy, Math.min(N.dias_max, 21)); if (v !== turno) return; E.horas = {}; l.forEach(x => (E.horas[dia(x)] ||= []).push(x));
      if (!E.horas[E.d]) E.d = Object.keys(E.horas)[0] || null; if (E.h && !l.includes(E.h)) E.h = null; E.carga = 0; } catch (e) { if (v !== turno) return; E.carga = 0; E.err = dice(e); } pinta(); };
  const texto = (c, que) => `Hola ${N.nombre}, soy ${c.nombre}. ${que} ${c.servicio.toLowerCase()} el ${largo(c.inicio)} a las ${hora(c.inicio)}${C.extra ? '. ' + C.extra : ''}`;
  const google = c => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(`${c.servicio} con ${N.nombre}`) + '&dates=' + [c.inicio, c.fin].map(x => new Date(x).toISOString().replace(/[-:]|\.\d+/g, '')).join('/');
  const aviso = () => VIVO ? '' : `<p class="c-demo">Página de prueba: lo que apartes aquí se queda en tu celular y no le llega a ${esc(N.nombre)}.</p>`;
  function pinta() {
    const foco = document.activeElement?.id, serv = N.servicios.find(s => s.id === E.s);
    if (E.paso === 'lista') { const c = E.cita, viva = c.estado === 'apartada';
      el.innerHTML = `<div class="c-listo">${aviso()}<p class="c-sello">${viva ? 'Apartada' : 'Cancelada'}</p><h3 tabindex="-1" id="c-t">${esc(c.servicio)}</h3><p class="c-cuando">${esc(largo(c.inicio))}<br><b>${hora(c.inicio)}</b></p>
        ${viva ? `<p class="c-nota">${E.cambio ? 'Cambio guardado. ' : ''}Avísale a ${esc(N.nombre)} con un toque. El mensaje ya va escrito.</p>
        <a class="c-btn p" target="_blank" rel="noopener" href="${esc(wa(N.whatsapp, texto(c, E.cambio ? 'Cambié mi cita de' : 'Aparté')))}">Avisar por WhatsApp</a>
        <div class="c-dos"><a class="c-btn" target="_blank" rel="noopener" href="${esc(google(c))}">A mi calendario</a><button class="c-btn" data-a="mover">Cambiar hora</button></div>
        ${E.seguro ? `<div class="c-dos"><button class="c-btn r" data-a="si-cancela">Sí, cancelar</button><button class="c-btn" data-a="no-cancela">No, la dejo</button></div>` : '<button class="c-liga" data-a="cancelar">Cancelar mi cita</button>'}`
        : `<p class="c-nota">La hora quedó libre para alguien más.</p>`}
        <button class="c-liga" data-a="otra">Apartar otra</button><p class="c-err" role="alert">${esc(E.err)}</p></div>`;
    } else {
      const ds = Object.keys(E.horas).slice(0, 14), hs = E.horas[E.d] || [], man = hs.filter(h => +f({hour:'numeric', hour12:false}, h) < 12), tar = hs.filter(h => !man.includes(h));
      const grupo = (t, l) => l.length ? `<p class="c-sub">${t}</p><div class="c-horas">${l.map(h => `<button class="c-h" data-h="${h}" aria-pressed="${h === E.h}">${hora(h)}</button>`).join('')}</div>` : '';
      const ya = mias().length && !E.mueve ? `<button class="c-mia" data-a="ver">Ver mi cita apartada</button>` : '';
      el.innerHTML = `${aviso()}${ya}${E.mueve ? `<p class="c-mia">Escoge la hora nueva. Tu cita de las ${hora(E.cita.inicio)} sigue apartada hasta que confirmes.</p>` : `<fieldset><legend>${esc(C.pregunta || '¿Qué necesitas?')}</legend><div class="c-servs">${N.servicios.map(s => `<button class="c-s" data-s="${esc(s.id)}" aria-pressed="${s.id === E.s}"><b>${esc(s.nombre)}</b><span>${s.minutos} min${s.precio != null ? ' · ' + pesos(s.precio) : ''}</span></button>`).join('')}</div></fieldset>`}
        ${E.s ? `<fieldset><legend>¿Qué día?</legend>${E.carga ? '<p class="c-nota">Buscando horas libres…</p>' : ds.length ? `<div class="c-dias">${ds.map(d => `<button class="c-d" data-d="${d}" aria-pressed="${d === E.d}"><span>${nomDia(d)}</span><b>${corto(d)}</b></button>`).join('')}</div></fieldset><fieldset><legend>¿A qué hora?</legend>${grupo('En la mañana', man)}${grupo('En la tarde', tar)}` : '<p class="c-nota">No hay horas libres en estos días.</p>'}</fieldset>` : ''}
        ${E.h ? `<form class="c-datos" novalidate>${E.mueve ? '' : `<label for="c-nombre">Tu nombre</label><input id="c-nombre" name="nombre" autocomplete="name" maxlength="60" value="${esc(quien.n)}"><label for="c-tel">Tu WhatsApp, 10 números</label><input id="c-tel" name="tel" type="tel" inputmode="numeric" autocomplete="tel-national" value="${esc(quien.t)}">`}
          <button class="c-btn p" ${E.manda ? 'disabled' : ''}>${E.manda ? 'Apartando…' : `${E.mueve ? 'Cambiar a' : 'Apartar'} ${nomDia(E.d).toLowerCase()}, ${hora(E.h)}`}</button>${E.mueve ? '' : `<p class="c-nota">${esc(C.consentimiento || 'Tu nombre y teléfono solo se usan para esta cita.')} <a href="#aviso" data-a="aviso">Aviso de privacidad</a></p>`}</form>` : ''}
        ${E.mueve ? '<button class="c-liga" data-a="no-mover">Dejarla como estaba</button>' : ''}<p class="c-err" role="alert">${esc(E.err)}</p>`;
    }
    if (foco && document.activeElement?.id !== foco) document.getElementById(foco)?.focus({preventScroll: true});
  }
  const listo = c => { E.cita = c; E.paso = 'lista'; E.err = ''; E.seguro = 0; pinta(); document.getElementById('c-t')?.focus({preventScroll: true}); el.scrollIntoView({block:'start'}); };
  const nuevo = () => { Object.assign(E, {paso:'escoger', h:null, cita:null, mueve:null, err:'', cambio:0, tk: uuid()}); carga(); };
  el.addEventListener('input', e => { if (e.target.name === 'nombre') quien.n = e.target.value; if (e.target.name === 'tel') quien.t = e.target.value; borrador(quien); });
  el.addEventListener('click', async e => { const b = e.target.closest('[data-s],[data-d],[data-h],[data-a]'); if (!b) return; const {s, d, h, a} = b.dataset; E.err = '';
    const donde = el.querySelector('.c-dias')?.scrollLeft;
    if (s) { E.s = s; return carga(); } if (d) { E.d = d; E.h = null; pinta(); el.querySelector('.c-dias').scrollLeft = donde; return; }
    if (h) { E.h = h; pinta(); el.querySelector('.c-dias').scrollLeft = donde; const x = el.querySelector('.c-datos'); x.scrollIntoView({block:'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); return; }
    try { if (a === 'ver') { for (const t of mias().reverse()) { const c = await api.rpc('mi_cita', {p_token: t}); if (c && c.estado === 'apartada' && Date.parse(c.inicio) > Date.now()) return listo(c); } guarda.pon(llave + '-mias', null); pinta(); }
      if (a === 'otra') nuevo(); if (a === 'cancelar') { E.seguro = 1; pinta(); } if (a === 'no-cancela') { E.seguro = 0; pinta(); }
      if (a === 'si-cancela') { const c = await api.rpc('cancelar', {p_token: E.cita.token}); guarda.pon(llave + '-mias', mias().filter(t => t !== c.token)); listo(c); }
      if (a === 'mover') { Object.assign(E, {paso:'escoger', mueve: E.cita.token, s: E.cita.servicio_id, h:null, seguro:0}); carga(); }
      if (a === 'no-mover') { E.mueve = null; listo(E.cita); }
      if (a === 'aviso') { const m = document.getElementById('aviso'); if (m?.showModal) { e.preventDefault(); m.showModal(); } } } catch (x) { E.err = dice(x); pinta(); } });
  el.addEventListener('submit', async e => { e.preventDefault(); if (E.manda) return; E.manda = 1; E.err = ''; pinta();
    try { let c; if (E.mueve) { c = await api.rpc('mover', {p_token: E.mueve, p_inicio: E.h}); E.cambio = 1; } else {
        c = await api.rpc('apartar', {...slug, p_servicio: E.s, p_inicio: E.h, p_nombre: quien.n || '', p_telefono: quien.t || '', p_token: E.tk}); E.cambio = 0; guarda.pon(llave + '-mias', [...mias(), c.token]); guarda.pon(llave + '-yo', quien); }
      E.manda = 0; E.mueve = null; listo(c);
    } catch (x) { E.manda = 0; E.err = dice(x); if (x.c === 'OCUPADA') { E.h = null; await carga(); E.err = dice(x); } pinta(); } });
  try { N = await api.rpc('negocio_publico', slug); if (!N) throw falla('OTRO'); } catch (e) { el.innerHTML = `<p class="c-err">${esc(dice(e))}</p>`; return; }
  E.s = N.servicios[0]?.id; window.addEventListener('citas', () => api.rpc('negocio_publico', slug).then(n => { N = n; if (E.paso !== 'escoger' || E.manda) return; if (!N.servicios.some(s => s.id === E.s)) E.s = N.servicios[0]?.id; carga(); }));
  await carga();
  return { negocio: N, ir: (s, h) => { if (E.paso === 'lista') Object.assign(E, {paso:'escoger', cita:null, tk: uuid()}); if (s) E.s = s; E.mueve = null; return carga().then(() => { if (h && Object.values(E.horas).flat().includes(h)) { E.d = dia(h); E.h = h; pinta(); } }); } };
}

/* ---------- Lo que ve el dueño ---------- */
async function panel(el) {
  const P = {v:'dia', d: dia(Date.now()), err:'', aviso:'', hist: []}, DS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']; let N, neg, per;
  const rango = (a, b) => `&inicio=gte.${encodeURIComponent(new Date(a + 'T00:00-06:00').toISOString())}&inicio=lt.${encodeURIComponent(new Date(b + 'T00:00-06:00').toISOString())}&order=inicio`;
  const nuevoDe = o => VIVO ? {negocio: neg, ...o} : o, conPer = o => VIVO ? {personal: per, ...nuevoDe(o)} : o;
  async function datos() { P.serv = (await api.lista('servicios')).sort((a, b) => a.orden - b.orden); P.hor = await api.lista('horarios'); P.citas = await api.lista('citas', rango(P.d, mas(P.d, 1))); P.sem = await api.lista('citas', rango(dia(Date.now()), mas(dia(Date.now()), 7))); }
  const ver = async () => { try { await datos(); } catch (e) { P.err = dice(e); if (VIVO && !sesion.v) P.fuera = 1; } pinta(); };
  const haz = async (que, ida, vuelta) => { P.err = ''; try { const r = await ida(); P.aviso = que; P.hist.push([que, () => vuelta(r)]); if (P.hist.length > 30) P.hist.shift(); } catch (e) { P.err = dice(e); } await ver(); };
  const limpia = x => { const {id, ...o} = x; return VIVO ? x : x; };
  function pinta() {
    if (VIVO && (!sesion.v || P.fuera)) { el.innerHTML = `<form class="p-caja p-entra"><h2>Tu agenda</h2><label for="p-c">Correo</label><input id="p-c" type="email" autocomplete="username" required><label for="p-p">Contraseña</label><input id="p-p" type="password" autocomplete="current-password" required><button class="c-btn p">Entrar</button><p class="c-err" role="alert">${esc(P.err)}</p></form>`; return; }
    const act = document.activeElement?.id, hoy = dia(Date.now()), vivas = P.citas.filter(c => c.estado !== 'cancelada'), S = id => P.serv.find(s => s.id === id) || {nombre:'Servicio'};
    const tab = (v, t) => `<button data-v="${v}" aria-pressed="${P.v === v}">${t}</button>`;
    let c = '';
    if (P.v === 'dia') { const sig = vivas.find(x => x.estado === 'apartada' && Date.parse(x.fin) > Date.now()), suma = vivas.filter(x => x.estado !== 'no_llego').reduce((a, x) => a + Number(S(x.servicio).precio || 0), 0), cerrado = P.hor.some(h => h.fecha === P.d && !h.abre);
      c = `<div class="p-nav"><button class="c-btn" data-m="-1" aria-label="Día anterior">‹</button><h2>${nomDia(P.d)}<small>${esc(largo(P.d + 'T12:00-06:00'))}</small></h2><button class="c-btn" data-m="1" aria-label="Día siguiente">›</button></div>
      <p class="p-res">${vivas.length ? `<b>${vivas.length} ${vivas.length === 1 ? 'cita' : 'citas'}</b>${suma ? ` · ${pesos(suma)} si llegan todos` : ''}${P.d === hoy && sig ? ` · Sigue ${esc(sig.nombre)}, ${hora(sig.inicio)}` : ''}` : cerrado ? 'Día cerrado: nadie puede apartar.' : 'Sin citas todavía.'}</p>
      <ul class="p-lista">${P.citas.map(x => `<li class="${x.estado}${x.nueva ? ' nueva' : ''}"><div class="p-h"><b>${hora(x.inicio)}</b><span>${S(x.servicio).minutos || ''} min</span></div><div class="p-q"><b>${esc(x.nombre)}</b><span>${esc(S(x.servicio).nombre)}${{llego:' · Llegó', no_llego:' · No llegó', cancelada:' · Cancelada', apartada:''}[x.estado]}</span></div>
        <div class="p-ac">${x.estado === 'apartada' ? `${x.telefono ? `<a class="c-btn" target="_blank" rel="noopener" href="${esc(wa(x.telefono, `Hola ${x.nombre}, te recuerdo tu cita de ${S(x.servicio).nombre.toLowerCase()} el ${largo(x.inicio)} a las ${hora(x.inicio)}. ¿Sí llegas?`))}">Recordar</a>` : ''}<button class="c-btn" data-e="llego" data-i="${x.id}">Llegó</button><button class="c-btn" data-e="no_llego" data-i="${x.id}">No llegó</button><button class="c-btn" data-e="cancelada" data-i="${x.id}">Cancelar</button>` : `<button class="c-btn" data-e="apartada" data-i="${x.id}">Regresar</button>`}</div></li>`).join('')}</ul>
      <details class="p-caja"${P.abre ? ' open' : ''}><summary>Anotar una cita a mano</summary><form data-f="cita" class="p-form"><label for="p-n">Nombre</label><input id="p-n" required minlength="2" maxlength="60"><label for="p-t">WhatsApp (si lo tienes)</label><input id="p-t" type="tel" inputmode="numeric"><label for="p-s">Servicio</label><select id="p-s">${P.serv.filter(s => s.activo).map(s => `<option value="${s.id}">${esc(s.nombre)} · ${s.minutos} min</option>`).join('')}</select><label for="p-hh">Hora</label><input id="p-hh" type="time" step="300" required><button class="c-btn p">Anotar</button></form></details>
      <button class="c-btn" data-cierra="${cerrado ? 0 : 1}">${cerrado ? 'Volver a abrir este día' : 'Cerrar este día'}</button>`; }
    if (P.v === 'horario') c = `<h2>Tu horario</h2><p class="p-res">Lo que queda entre dos bloques es tu comida: nadie puede apartar ahí.</p><div class="p-sem">${[1,2,3,4,5,6,0].map(d => { const hs = P.hor.filter(h => h.dia === d && h.abre).sort((a, b) => a.abre.localeCompare(b.abre)); return `<div class="p-caja"><h3>${DS[d]}</h3>${hs.map(h => `<div class="p-blo"><input type="time" id="a${h.id}" aria-label="${DS[d]}, abre" value="${h.abre.slice(0, 5)}" data-hi="${h.id}" data-c="abre"><span>a</span><input type="time" id="z${h.id}" aria-label="${DS[d]}, cierra" value="${h.cierra.slice(0, 5)}" data-hi="${h.id}" data-c="cierra"><button class="c-btn" data-qh="${h.id}" aria-label="Quitar este bloque">Quitar</button></div>`).join('') || '<p class="c-nota">Cerrado</p>'}<button class="c-liga" data-mh="${d}">Agregar bloque</button></div>`; }).join('')}</div>`;
    if (P.v === 'servicios') c = `<h2>Servicios y precios</h2><div class="p-sem">${P.serv.map(s => `<div class="p-caja ${s.activo ? '' : 'apag'}"><label for="n${s.id}">Nombre</label><input id="n${s.id}" value="${esc(s.nombre)}" data-si="${s.id}" data-c="nombre" maxlength="60"><div class="c-dos"><div><label for="m${s.id}">Minutos</label><input id="m${s.id}" type="number" min="5" max="480" step="5" value="${s.minutos}" data-si="${s.id}" data-c="minutos"></div><div><label for="r${s.id}">Precio</label><input id="r${s.id}" type="number" min="0" value="${s.precio ?? ''}" placeholder="Sin precio" data-si="${s.id}" data-c="precio"></div></div><label for="k${s.id}">Minutos de traslado o limpieza al terminar</label><input id="k${s.id}" type="number" min="0" max="180" step="5" value="${s.colchon}" data-si="${s.id}" data-c="colchon"><button class="c-btn" data-as="${s.id}">${s.activo ? 'Esconder de la página' : 'Volver a mostrar'}</button></div>`).join('')}</div><button class="c-btn" data-ns="1">Agregar servicio</button>`;
    if (P.v === 'semana') { const ds = [...Array(7)].map((_, i) => mas(hoy, i)), por = d => P.sem.filter(x => dia(x.inicio) === d && x.estado !== 'cancelada'), mx = Math.max(1, ...ds.map(d => por(d).length)); c = `<h2>Los próximos 7 días</h2><ul class="p-barras">${ds.map(d => `<li><button data-ir="${d}"><span>${nomDia(d)} ${corto(d)}</span><i><u style="width:${por(d).length / mx * 100}%"></u></i><b>${por(d).length}</b></button></li>`).join('')}</ul><button class="c-btn" data-x="1">Copiar estas citas</button><p class="c-nota">Se pegan en Excel o en una nota. Tus datos son tuyos.</p>`; }
    el.innerHTML = `<div class="p-tabs">${tab('dia', 'Día')}${tab('semana', 'Semana')}${tab('horario', 'Horario')}${tab('servicios', 'Servicios')}</div>${c}<div class="p-pie"><p role="status">${esc(P.err || P.aviso)}</p>${P.hist.length ? '<button class="c-btn" data-u="1">Deshacer</button>' : ''}${VIVO ? '<button class="c-liga" data-sale="1">Cerrar sesión</button>' : '<button class="c-liga" data-rei="1">Reiniciar la demostración</button>'}</div>`;
    if (act) document.getElementById(act)?.focus({preventScroll: true});
  }
  el.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.form) return; const D = b.dataset;
    if (D.v) { P.v = D.v; P.aviso = P.err = ''; return ver(); } if (D.m) { P.d = mas(P.d, +D.m); P.aviso = P.err = ''; return ver(); } if (D.ir) { P.d = D.ir; P.v = 'dia'; return ver(); }
    if (D.u) { const [q, v] = P.hist.pop(); P.err = ''; try { await v(); P.aviso = 'Deshecho: ' + q.toLowerCase(); } catch (x) { P.err = dice(x); } return ver(); }
    if (D.e) { const x = P.citas.find(c => c.id === D.i), antes = x.estado; return haz({llego:`${x.nombre} llegó`, no_llego:`${x.nombre} no llegó`, cancelada:`Cita de ${x.nombre} cancelada`, apartada:`Cita de ${x.nombre} de regreso`}[D.e], () => api.cambia('citas', x.id, {estado: D.e}), () => api.cambia('citas', x.id, {estado: antes})); }
    if (D.cierra) { const esp = P.hor.filter(h => h.fecha === P.d); return D.cierra === '1'
      ? haz('Día cerrado', async () => { for (const h of esp) await api.quita('horarios', h.id); return api.pon('horarios', conPer({fecha: P.d, dia: null, abre: null, cierra: null})); }, async r => { await api.quita('horarios', r.id); for (const h of esp) await api.pon('horarios', h); })
      : haz('Día abierto otra vez', async () => { for (const h of esp) await api.quita('horarios', h.id); }, async () => { for (const h of esp) await api.pon('horarios', h); }); }
    if (D.qh) { const h = P.hor.find(x => x.id === D.qh); return haz('Bloque quitado', () => api.quita('horarios', h.id), () => api.pon('horarios', h)); }
    if (D.mh) { const d = +D.mh, hs = P.hor.filter(h => h.dia === d && h.abre).sort((a, b) => a.cierra.localeCompare(b.cierra)), u = hs.at(-1)?.cierra.slice(0, 5), a = !u ? '10:00' : u < '21:00' ? String(+u.slice(0, 2) + 1).padStart(2, '0') + ':00' : null; if (!a) { P.err = 'Ese día ya llega a la noche. Cambia la hora de cierre.'; return pinta(); } return haz('Bloque agregado', () => api.pon('horarios', conPer({dia: d, fecha: null, abre: a, cierra: String(+a.slice(0, 2) + 2).padStart(2, '0') + ':00'})), r => api.quita('horarios', r.id)); }
    if (D.as) { const s = P.serv.find(x => x.id === D.as); return haz(s.activo ? `${s.nombre} ya no sale en la página` : `${s.nombre} sale otra vez`, () => api.cambia('servicios', s.id, {activo: !s.activo}), () => api.cambia('servicios', s.id, {activo: s.activo})); }
    if (D.ns) return haz('Servicio agregado', () => api.pon('servicios', nuevoDe({nombre:'Servicio nuevo', minutos: 40, colchon: 0, precio: null, orden: Math.max(0, ...P.serv.map(s => s.orden)) + 1, activo: true})), r => api.quita('servicios', r.id));
    if (D.x) { const t = ['Día\tHora\tNombre\tTeléfono\tServicio\tEstado', ...P.sem.map(c => [dia(c.inicio), hora(c.inicio), c.nombre, c.telefono || '', P.serv.find(s => s.id === c.servicio)?.nombre, c.estado].join('\t'))].join('\n'); try { await navigator.clipboard.writeText(t); P.aviso = 'Copiadas'; } catch { P.err = 'El navegador no dejó copiar.'; } return pinta(); }
    if (D.rei) { demo.reinicia(); P.hist = []; P.aviso = 'Demostración reiniciada'; P.d = dia(Date.now()); return ver(); } if (D.sale) { sesion.v = null; guarda.pon(llave + '-sesion', null); pinta(); } });
  el.addEventListener('change', e => { const {hi, si, c} = e.target.dataset; if (!c) return; const t = hi ? 'horarios' : 'servicios', x = (hi ? P.hor : P.serv).find(y => y.id === (hi || si)); let v = e.target.value; if (c === 'minutos' || c === 'colchon') v = Math.round(+v); if (c === 'precio') v = v === '' ? null : +v;
    const mal = hi ? !v || (c === 'abre' ? v >= x.cierra.slice(0, 5) : v <= x.abre.slice(0, 5)) : c === 'nombre' ? v.trim().length < 2 : c === 'minutos' ? !(v >= 5 && v <= 480) : c === 'colchon' ? !(v >= 0 && v <= 180) : v < 0; if (mal) { P.err = hi ? 'La hora de cierre va después de la de abrir.' : 'Ese dato no se puede guardar así.'; return pinta(); }
    haz(hi ? 'Horario guardado' : 'Servicio guardado', () => api.cambia(t, x.id, {[c]: v}), () => api.cambia(t, x.id, {[c]: x[c]})); });
  el.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS') P.abre = e.target.open; }, true);
  el.addEventListener('submit', async e => { e.preventDefault(); const q = i => el.querySelector('#' + i).value;
    if (e.target.dataset.f === 'cita') { const tel = q('p-t').replace(/\D/g, '').slice(-10); if (tel && tel.length !== 10) { P.err = ERR.TELEFONO; el.querySelector('.p-pie p').textContent = P.err; return; } const n = q('p-n').trim(), ini = new Date(`${P.d}T${q('p-hh')}:00-06:00`).toISOString();
      return haz(`Cita de ${n} anotada`, () => api.pon('citas', conPer({nombre: n, telefono: tel || null, servicio: q('p-s'), inicio: ini, fin: new Date(Date.parse(ini) + MIN).toISOString(), ...(VIVO ? {} : {nueva: 1})})), r => api.quita('citas', r.id)); }
    try { await entrar('password', {email: q('p-c'), password: q('p-p')}); P.fuera = 0; P.err = ''; await arranca(); } catch (x) { P.err = dice(x); pinta(); } });
  async function arranca() { if (VIVO) { if (!sesion.v) return pinta(); const n = (await api.lista('negocios', '&slug=eq.' + encodeURIComponent(C.negocio)))[0]; if (!n) { P.err = 'Esta cuenta no tiene agenda asignada.'; P.fuera = 1; return pinta(); } neg = n.id; per = (await api.lista('personal'))[0].id; } await ver(); }
  window.addEventListener('citas', () => { if (el.offsetParent && !el.contains(document.activeElement)) ver(); });
  if (VIVO) setInterval(() => { if (!document.hidden && sesion.v && !el.contains(document.activeElement)) ver(); }, 6e4);
  try { await arranca(); } catch (e) { P.err = dice(e); pinta(); }
  return { ver };
}
document.documentElement.classList.toggle('pide', PIDE);
window.Citas = { PIDE, cliente, panel, libres, hora, a12, nomDia, dia, pesos, wa, VIVO, negocio: () => api.rpc('negocio_publico', slug) };
})();
