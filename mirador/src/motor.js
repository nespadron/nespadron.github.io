// MOTOR: lo que sirve para cualquier espacio (estadio, salón, edificio)
// ------------------------------------------------------------------
// Escena, cámara, render, vuelo de cámara y "picking" (saber qué lugar
// quedó debajo del cursor). No sabe nada del Jalisco.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function crearMotor(contenedor) {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#030407');
  escena.fog = new THREE.Fog('#030407', 380, 900);

  const camara = new THREE.PerspectiveCamera(40, 1, 0.3, 1400);
  const render = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const movil = matchMedia('(max-width: 760px)').matches;
  render.setPixelRatio(Math.min(devicePixelRatio || 1, movil ? 1.5 : 2));
  render.outputColorSpace = THREE.SRGBColorSpace;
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
  if (!movil) { // en celular las sombras cuestan mucho: solo en computadora
    render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap;
    sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.5;
    Object.assign(sol.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 20, far: 520 }); sol.shadow.camera.updateProjectionMatrix();
  }
  escena.add(sol);
  const relleno = new THREE.DirectionalLight(0x86a2ff, 0.4); relleno.position.set(140, 60, -120); escena.add(relleno);

  // CIELO: una esfera enorme pintada por dentro, con color por altura (vertex colors).
  // Empieza invisible (el plano es azul sobre negro) y aparece con el concreto.
  // HORARIOS (v0.4): día, tarde y noche. "Ahora" escoge solo según la hora real de Guadalajara.
  const HORARIOS = {
    dia:   { cielo: ['#2f6fd1', '#86b6ea', '#dfeaf3', '#5b6670'], bruma: '#a9c1d8', sol: [0xfff3df, 2.7, [-90, 210, 80]], hemi: [0xcfe2ff, 0x5a4d3f, 1.2], relleno: 0.35 },
    tarde: { cielo: ['#13224a', '#5d6f9e', '#f2a35c', '#2b2231'], bruma: '#4a4862', sol: [0xffd3a1, 2.4, [-150, 95, 110]], hemi: [0xb9c8ee, 0x3b2f2a, 1.05], relleno: 0.4 },
    noche: { cielo: ['#02040b', '#08122a', '#1a2846', '#04060b'], bruma: '#0a1120', sol: [0x9fb4ff, 0.18, [120, 160, -60]], hemi: [0x5470a8, 0x0a0c12, 0.28], relleno: 0.08 },
  };
  const R = 1000, geoCielo = new THREE.SphereGeometry(R, 48, 24), c = new THREE.Color();
  geoCielo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geoCielo.attributes.position.count * 3), 3));
  function pintarCielo([ar, me, ho, ab]) {
    const arriba = new THREE.Color(ar), medio = new THREE.Color(me), horizonte = new THREE.Color(ho), abajo = new THREE.Color(ab);
    const pc = geoCielo.attributes.position, cc = geoCielo.attributes.color;
    for (let i = 0; i < pc.count; i++) {
      const h = pc.getY(i) / R;
      if (h < 0) c.copy(horizonte).lerp(abajo, Math.min(1, -h * 4));
      else if (h < 0.16) c.copy(horizonte).lerp(medio, h / 0.16);
      else c.copy(medio).lerp(arriba, Math.min(1, (h - 0.16) / 0.55));
      cc.setXYZ(i, c.r, c.g, c.b);
    }
    cc.needsUpdate = true;
  }
  const cielo = new THREE.Mesh(geoCielo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  cielo.renderOrder = -1; escena.add(cielo);
  // El cielo viaja con la cámara: si se quedara fijo, al alejarte el plano lejano de la cámara lo recortaría.
  cielo.onBeforeRender = (r, s, cam) => { cielo.position.copy(cam.position); cielo.updateMatrixWorld(); };
  const NEGRO = new THREE.Color('#030407'), BRUMA = new THREE.Color('#4a4862');
  let horarioActual = 'tarde';
  function horario(nombre) {
    const h = HORARIOS[nombre]; if (!h) return; horarioActual = nombre;
    pintarCielo(h.cielo); BRUMA.set(h.bruma);
    sol.color.setHex(h.sol[0]); sol.intensity = h.sol[1]; sol.position.set(...h.sol[2]);
    hemi.color.setHex(h.hemi[0]); hemi.groundColor.setHex(h.hemi[1]); hemi.intensity = h.hemi[2]; relleno.intensity = h.relleno;
  }
  horario('tarde');
  function ambiente(t) { // 0 = plano sobre negro, 1 = el horario escogido
    cielo.material.opacity = t; cielo.visible = t > 0.01;
    escena.fog.color.copy(NEGRO).lerp(BRUMA, t); escena.background.copy(escena.fog.color);
  }

  function ajustar() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    camara.aspect = w / h; camara.updateProjectionMatrix(); render.setSize(w, h);
  }
  new ResizeObserver(ajustar).observe(contenedor); ajustar();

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

  return { escena, camara, render, control, volar, avanzarVuelo, lugarEn, ambiente, horario, horarioActual: () => horarioActual, sombras: !movil, enVuelo: () => !!vuelo, lienzo: render.domElement };
}
