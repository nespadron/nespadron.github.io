// MOTOR: lo que sirve para cualquier espacio (estadio, salón, edificio)
// ------------------------------------------------------------------
// Escena, cámara, render, vuelo de cámara y "picking" (saber qué lugar
// quedó debajo del cursor). No sabe nada del Jalisco.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { crearCielo, solEn, NOCHE } from './realismo.js';

export function crearMotor(contenedor) {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#030407');
  escena.fog = new THREE.Fog('#030407', 380, 900);

  const camara = new THREE.PerspectiveCamera(40, 1, 0.3, 1400);
  const render = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const movil = matchMedia('(max-width: 760px)').matches;
  render.setPixelRatio(Math.min(devicePixelRatio || 1, movil ? 1.5 : 2));
  render.outputColorSpace = THREE.SRGBColorSpace;
  render.toneMapping = THREE.ACESFilmicToneMapping; // v0.8: la luz se comporta como en una cámara, no se quema ni se ve plana
  contenedor.appendChild(render.domElement);

  // La rueda del mouse mueve la página (la historia va con el scroll).
  // Para acercar: botones + y −, pellizco en el celular o Ctrl + rueda.
  contenedor.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopPropagation(); }, { capture: true });

  const control = new OrbitControls(camara, render.domElement);
  control.enableDamping = true; control.dampingFactor = 0.07; control.enablePan = false;
  control.minDistance = 9; control.maxDistance = 520; control.maxPolarAngle = Math.PI * 0.495;
  control.enabled = false;

  // LUZ DE TARDE (v0.3): el sol bajo y cálido es lo que más "quita lo maqueta":
  // sombras largas, un lado de la tribuna iluminado y el otro en penumbra.
  const hemi = new THREE.HemisphereLight(0xb9c8ee, 0x3b2f2a, 1.05); escena.add(hemi);
  const sol = new THREE.DirectionalLight(0xffd3a1, 2.4); sol.position.set(-150, 95, 110);
  // v0.8: en celular también hay sombras, pero se calculan una sola vez (con cada cambio de hora o de techo), no en cada cuadro.
  render.shadowMap.enabled = true; render.shadowMap.type = movil ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; render.shadowMap.autoUpdate = !movil;
  sol.castShadow = true; sol.shadow.mapSize.set(movil ? 1536 : 3072, movil ? 1536 : 3072); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.35;
  Object.assign(sol.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 20, far: 520 }); sol.shadow.camera.updateProjectionMatrix();
  const sombrear = () => { render.shadowMap.needsUpdate = true; };
  escena.add(sol);
  const relleno = new THREE.DirectionalLight(0x86a2ff, 0.4); relleno.position.set(140, 60, -120); escena.add(relleno);

  // CIELO: una esfera enorme pintada por dentro, con color por altura (vertex colors).
  // Empieza invisible (el plano es azul sobre negro) y aparece con el concreto.
  // HORARIOS (v0.4): día, tarde y noche. "Ahora" escoge solo según la hora real de Guadalajara.
  const HORARIOS = {
    dia:   { cielo: ['#1f5fb8', '#6ea6dc', '#dbe6ec', '#8d9297'], bruma: '#b9cad6', sol: [0xfff0d8, 3.9], hemi: [0xbfd8ff, 0x8a7a62, 1.5], relleno: 0.3, expo: 0.98, nubes: 0.85, estrellas: 0 },
    tarde: { cielo: ['#1a2f63', '#7d86ad', '#f7b06c', '#4b3b3c'], bruma: '#b39c93', sol: [0xffcf9e, 3.7], hemi: [0xb4c0e4, 0x77604e, 1.45], relleno: 0.45, expo: 1.02, nubes: 0.9, estrellas: 0 },
    noche: { cielo: ['#02040b', '#070f22', '#1c2742', '#04060b'], bruma: '#0d1526', sol: [0x9fb4ff, 0.22], hemi: [0x5470a8, 0x12131a, 0.42], relleno: 0.1, expo: 1.12, nubes: 0.35, estrellas: 1 },
  };
  const cielo = crearCielo(movil), U = cielo.material.uniforms; escena.add(cielo);
  const NEGRO = new THREE.Color('#030407'), BRUMA = new THREE.Color();
  let horarioActual = '';
  function horario(nombre, hora) {
    const h = HORARIOS[nombre]; if (!h) return; horarioActual = nombre; NOCHE.value = nombre === 'noche' ? 1 : 0;
    ['arriba', 'medio', 'orilla', 'suelo'].forEach((k, i) => U[k].value.set(h.cielo[i])); BRUMA.set(h.bruma);
    // El sol va donde anda de verdad a esta hora; nunca más abajo de 7°, para que alcance a pegar en la tribuna.
    const d = nombre === 'noche' ? new THREE.Vector3(0.5, 0.75, -0.3).normalize() : solEn(hora ?? (nombre === 'dia' ? 11 : 17.3)).dir;
    d.y = Math.max(d.y, 0.12); d.normalize();
    sol.color.setHex(h.sol[0]); sol.intensity = h.sol[1]; sol.position.copy(d).multiplyScalar(230);
    U.sol.value.copy(d); U.cSol.value.setHex(h.sol[0]).multiplyScalar(nombre === 'noche' ? 0.06 : 1); U.nubes.value = h.nubes; U.estrellas.value = h.estrellas;
    hemi.color.setHex(h.hemi[0]); hemi.groundColor.setHex(h.hemi[1]); hemi.intensity = h.hemi[2]; relleno.intensity = h.relleno; render.toneMappingExposure = h.expo; sombrear();
  }
  horario('tarde');
  function ambiente(t) { // 0 = plano sobre negro, 1 = el horario escogido
    U.opaco.value = t; cielo.visible = t > 0.01;
    escena.fog.color.copy(NEGRO).lerp(BRUMA, t); escena.background.copy(escena.fog.color);
    escena.fog.near = 380 - (movil ? 0 : 250) * t; escena.fog.far = 900 + (movil ? 700 : 250) * t; // con la ciudad ya puesta, lo lejano se pierde en la bruma
  }

  function ajustar() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    camara.aspect = w / h; camara.updateProjectionMatrix(); render.setSize(w, h);
  }
  new ResizeObserver(ajustar).observe(contenedor); ajustar();

  // v0.8: si el equipo no alcanza a dibujar ~28 cuadros por segundo, baja la nitidez un escalón (nunca menos de 1, o 0.75 si va muy lento).
  let nitidez = render.getPixelRatio(), cuadros = 0, desde = 0;
  function cuidar(t) {
    if (document.hidden || !desde) { desde = t; cuadros = 0; return; }
    if (++cuadros < 24) return; const ms = (t - desde) / cuadros; desde = t; cuadros = 0;
    const piso = ms > 90 ? 0.75 : 1; if (ms > 36 && nitidez > piso) { nitidez = Math.max(piso, nitidez - 0.25); render.setPixelRatio(nitidez); ajustar(); }
  }

  // Vuelo de cámara: de donde está a (pos, mira) en "ms" milisegundos.
  let vuelo = null;
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  function volar(pos, mira, ms = 1100) {
    vuelo = { p0: camara.position.clone(), m0: control.target.clone(), p1: new THREE.Vector3(...pos), m1: new THREE.Vector3(...mira), t0: performance.now(), ms };
  }
  function avanzarVuelo() {
    if (!vuelo) return false;
    const t = Math.min((performance.now() - vuelo.t0) / vuelo.ms, 1), k = suave(t);
    camara.position.lerpVectors(vuelo.p0, vuelo.p1, k); control.target.lerpVectors(vuelo.m0, vuelo.m1, k); camara.lookAt(control.target);
    if (t >= 1) vuelo = null;
    return true;
  }

  // Picking: de un punto de la pantalla al lugar que quedó debajo.
  const rayo = new THREE.Raycaster(), punto = new THREE.Vector2();
  function lugarEn(clientX, clientY, mallas) {
    const r = render.domElement.getBoundingClientRect();
    punto.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(punto, camara);
    const toque = rayo.intersectObjects(mallas, false)[0];
    return toque ? { malla: toque.object, i: toque.instanceId, lugar: toque.object.userData.registros[toque.instanceId] } : null;
  }

  return { cuidar, escena, camara, render, control, volar, avanzarVuelo, lugarEn, ambiente, horario, horarioActual: () => horarioActual, sombrear, sombras: !movil, enVuelo: () => !!vuelo, lienzo: render.domElement };
}
