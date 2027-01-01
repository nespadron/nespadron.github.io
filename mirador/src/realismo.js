// REALISMO (v0.8): lo que hace que deje de verse de plástico
// ------------------------------------------------------------------
// 1. Nada sale limpio: el concreto lleva manchas, escurrimientos de lluvia y juntas según su lugar en el mundo.
// 2. Donde no llega el cielo hay sombra suave (abajo del techo, entre niveles), aunque no le pegue el sol.
// 3. El cielo tiene sol, bruma y nubes; lo lejano se va perdiendo en ese mismo color.
import * as THREE from 'three';

export const NOCHE = { value: 0 }; // 1 = ventanas de la ciudad prendidas

const RUIDO = `
float az(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1,0)), f.x), mix(az(i + vec2(0,1)), az(i + vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < OCT; i++) { s += a * rn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

// Le agrega vida a un material Lambert sin cambiarle el color. tipo: 'obra' | 'techo' | 'lugar' | 'pasto'
export function curtir(m, tipo = 'obra', ligero = false) {
  if (!m.isMeshLambertMaterial || m.userData.curtido) return m;
  m.userData.curtido = tipo; const antes = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    antes?.call(m, sh, r); if (tipo === 'ciudad') sh.uniforms.noche = NOCHE;
    sh.vertexShader = 'varying vec3 vMun;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 mun = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        mun = instanceMatrix * mun;
      #endif
      vMun = (modelMatrix * mun).xyz;`);
    const suciedad = {
      obra: `float g1 = ${ligero ? '1.7 * ' : ''}fb(vMun.xz * .09 + vMun.y * .07), g2 = fb(vec2((vMun.x + vMun.z) * 1.1, vMun.y * .12 + g1 * 2.)) * ${ligero ? '1.7' : '1.'}, g3 = az(floor(vMun.xz * 7. + vMun.y * 7.));
        float pared = 1. - abs(nm.y);
        diffuseColor.rgb *= mix(.8, 1.1, g1);
        diffuseColor.rgb *= (1. - pared * .2 * smoothstep(.5, .82, g2)) * (.975 + .05 * g3);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.94, .87, .77), .55 * smoothstep(5., .0, vMun.y) * smoothstep(.3, .7, g1));`,
      ciudad: `float g1 = ${ligero ? '1.7 * ' : ''}fb(vMun.xz * .11), pared = step(abs(nm.y), .5), lado = abs(nm.x) > abs(nm.z) ? vMun.z : vMun.x;
        vec2 q = vec2(lado / 3.1, (vMun.y + .5) / 2.9), f = fract(q); float id = az(floor(q) + floor(vMun.xz * .03));
        float cerca = smoothstep(620., 160., distance(cameraPosition, vMun));
        float ven = step(.28, f.x) * step(f.x, .7) * step(.36, f.y) * step(f.y, .78) * step(.3, id) * pared * step(.1, q.y) * cerca;
        diffuseColor.rgb *= mix(.76, 1.08, g1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .12, .15), ven * .8); prendida = ven * noche * step(.68, id);
        float azotea = step(.5, nm.y); // impermeabilizante rojo en unas, cemento en otras, y su tinaco negro
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.42, .40, .37), vec3(.44, .2, .14), step(.55, az(floor(vMun.xz * .06)))), azotea * .62);
        vec2 t = fract(vMun.xz / 9.) - .5; diffuseColor.rgb *= 1. - .8 * azotea * cerca * step(length(t), .075) * step(.35, az(floor(vMun.xz / 9.)));`,
      techo: `float ar = atan(vMun.z / 66., vMun.x / 48.), g1 = fb(vMun.xz * .07), g2 = fb(vec2(ar * 46., length(vMun.xz) * .05));
        float junta = smoothstep(.06, .0, abs(fract(ar * 180. / 6.2831853 * 1.) - .5) * 2. - .0);
        diffuseColor.rgb *= mix(.82, 1.06, g1) * (1. - .24 * smoothstep(.42, .8, g2)) * (1. - .3 * junta);`,
      lugar: `diffuseColor.rgb *= mix(.72, 1.12, az(floor(vMun.xz * 2.2)));`,
      pasto: `float g1 = ${ligero ? '1.7 * ' : ''}fb(vMun.xz * .12), g2 = rn(vMun.xz * vec2(9., 5.)), lej = smoothstep(30., 4., distance(cameraPosition, vMun));
        diffuseColor.rgb *= mix(.78, 1.16, g1) * mix(1., mix(.88, 1.1, g2), lej);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.22, 1.04, .72), .5 * smoothstep(.5, .78, g1));`,
    }[tipo];
    sh.fragmentShader = `varying vec3 vMun; ${tipo === 'ciudad' ? 'uniform float noche; float prendida = 0.;' : ''}\n#define OCT ${ligero ? 1 : 3}\n${RUIDO}\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 nm = normalize(cross(dFdx(vMun), dFdy(vMun)) + 1e-6); if (dot(nm, cameraPosition - vMun) < 0.) nm = -nm;
      ${suciedad}
      // cuánto cielo alcanza a ver este punto desde adentro del estadio
      float dentro = (length(vMun.xz / vec2(48., 66.)) - 1.) * 56.;
      float cara = ${tipo === 'lugar' ? '1.' : 'smoothstep(.25, -.15, dot(nm, normalize(vec3(vMun.x, 0., vMun.z) + 1e-4)))'};
      float hondo = smoothstep(4., 42., dentro) * smoothstep(46., 40., dentro * step(vMun.y, 41.) * .0 + vMun.y) * step(dentro, 47.);
      diffuseColor.rgb *= 1. - ${tipo === 'pasto' ? '0.' : '.44'} * hondo * cara;`);
    if (tipo === 'ciudad') sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += prendida * vec3(1., .66, .3) * .9;');
  };
  m.customProgramCacheKey = () => 'curtido-' + tipo + (ligero ? 'L' : '') + (antes ? antes.toString().length : 0);
  m.needsUpdate = true; return m;
}

// Cielo con sol, nubes y estrellas. Una esfera que viaja con la cámara.
export function crearCielo(ligero) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { arriba: { value: new THREE.Color() }, medio: { value: new THREE.Color() }, orilla: { value: new THREE.Color() }, suelo: { value: new THREE.Color() }, sol: { value: new THREE.Vector3(0, 1, 0) }, cSol: { value: new THREE.Color() }, nubes: { value: 0.5 }, estrellas: { value: 0 }, opaco: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `#define OCT ${ligero ? 3 : 5}
      varying vec3 d; uniform vec3 arriba, medio, orilla, suelo, sol, cSol; uniform float nubes, estrellas, opaco;${RUIDO}
      void main(){ vec3 v = normalize(d); float h = v.y, cerca = max(dot(v, sol), 0.);
        vec3 c = mix(orilla, medio, smoothstep(-.01, .22, h)); c = mix(c, arriba, smoothstep(.16, .78, h)); c = mix(c, suelo, smoothstep(0., -.2, h));
        c += cSol * (.38 * pow(cerca, 9.) + .5 * pow(cerca, 90.) + 9. * smoothstep(.99955, .99985, cerca)) * smoothstep(-.05, .02, h);
        if (h > .015) { vec2 p = v.xz / (h + .16); float n = fb(p * 1.25 + 3.), n2 = fb(p * 1.25 + 3. + sol.xz * .09);
          float k = smoothstep(.5, .78, n) * nubes * smoothstep(.015, .16, h); vec3 blanco = mix(orilla * 1.06, vec3(1.) * (medio.b * .5 + .62), .6) + cSol * .22 * pow(cerca, 3.);
          c = mix(c, blanco * mix(1.06, .74, smoothstep(-.02, .12, n2 - n + .05)), k * .86);
          c += estrellas * step(.9972, az(floor(v.xz / (h + .3) * 190.))) * .7 * smoothstep(.1, .5, h); }
        gl_FragColor = vec4(c, opaco);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), mat); m.renderOrder = -10; m.frustumCulled = false;
  m.onBeforeRender = (r, s, cam) => { m.position.copy(cam.position); m.updateMatrixWorld(); m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld); };
  return m;
}

// Por dónde anda el sol en Guadalajara a esa hora del día de hoy. En el modelo el norte es -z y el oriente +x.
export function solEn(hora, hoy = new Date()) {
  const n = Math.floor((hoy - new Date(hoy.getFullYear(), 0, 0)) / 864e5), r = Math.PI / 180;
  const dec = -23.44 * Math.cos((2 * Math.PI * (n + 10)) / 365) * r, lat = 20.705 * r, H = (hora - 12.88) * 15 * r;
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));
  return { alt, az, dir: new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)) };
}
