import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mats = new Map();
const shared = {
  uTime: { value: 0 },
  uCamPos: { value: new THREE.Vector3() },
  uFogDensity: { value: 0.0055 },
};

const vertexShader = /* glsl */ `
  varying float vH;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vH = uv.y;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform vec3 uCamPos;
  uniform float uFogDensity;
  uniform float uOpacity;
  varying float vH;
  varying vec3 vWorld;
  varying vec3 vNormalW;

  void main() {
    vec3 viewDir = normalize(uCamPos - vWorld);
    float facing = abs(dot(normalize(vNormalW), viewDir));
    float soft = smoothstep(0.03, 0.55, facing);
    float h = clamp(vH, 0.0, 1.0);
    float fade = smoothstep(0.0, 0.06, h) * (1.0 - smoothstep(0.82, 1.0, h));
    float scan = 0.62 + 0.38 * sin(vWorld.y * 0.85 - uTime * 2.6 + vWorld.x * 0.15 + vWorld.z * 0.12);
    float drift = 0.72 + 0.28 * sin(vWorld.x * 0.6 + uTime * 0.8) * sin(vWorld.z * 0.55 - uTime * 0.6 + vWorld.y * 0.3);
    float dist = length(uCamPos - vWorld);
    float fogF = exp(-uFogDensity * uFogDensity * dist * dist * 0.18);
    float nearFade = smoothstep(1.5, 9.0, dist);
    float a = fade * soft * scan * drift * fogF * nearFade * uOpacity;
    vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), 0.18 * h);
    gl_FragColor = vec4(col * 1.65, a);
  }
`;

function beamMat(key, color, opacity) {
  let m = mats.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uTime: shared.uTime,
        uCamPos: shared.uCamPos,
        uFogDensity: shared.uFogDensity,
        uOpacity: { value: opacity },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader,
      fragmentShader,
    });
    mats.set(key, m);
  }
  return m;
}

export function roofBeamMaterial(color) {
  return beamMat(`roof:${color}`, color, 0.12);
}
export function uplightMaterial(color) {
  return beamMat(`up:${color}`, color, 0.1);
}
export function spillMaterial(color) {
  return beamMat(`spill:${color}`, color, 0.11);
}

let roofGeo = null;
export function getRoofBeamGeometry() {
  if (!roofGeo) {
    const outer = new THREE.CylinderGeometry(3.4, 0.35, 64, 14, 1, true);
    outer.translate(0, 32, 0);
    const inner = new THREE.CylinderGeometry(1.5, 0.16, 64, 10, 1, true);
    inner.translate(0, 32, 0);
    const o = outer.toNonIndexed();
    const i = inner.toNonIndexed();
    roofGeo = mergeGeometries([o, i], false);
    outer.dispose();
    inner.dispose();
    o.dispose();
    i.dispose();
    roofGeo.computeBoundingSphere();
  }
  return roofGeo;
}

let upGeo = null;
export function getUplightGeometry() {
  if (!upGeo) {
    const outer = new THREE.CylinderGeometry(0.9, 0.22, 26, 10, 1, true);
    outer.translate(0, 13, 0);
    const inner = new THREE.CylinderGeometry(0.4, 0.1, 26, 8, 1, true);
    inner.translate(0, 13, 0);
    const o = outer.toNonIndexed();
    const i = inner.toNonIndexed();
    upGeo = mergeGeometries([o, i], false);
    outer.dispose();
    inner.dispose();
    o.dispose();
    i.dispose();
    upGeo.computeBoundingSphere();
  }
  return upGeo;
}

let spillGeo = null;
export function getSpillGeometry() {
  if (!spillGeo) {
    const outer = new THREE.CylinderGeometry(2.4, 0.22, 6.4, 12, 1, true);
    outer.translate(0, 3.2, 0);
    outer.rotateX(Math.PI / 2);
    const inner = new THREE.CylinderGeometry(1.05, 0.1, 6.4, 9, 1, true);
    inner.translate(0, 3.2, 0);
    inner.rotateX(Math.PI / 2);
    const o = outer.toNonIndexed();
    const i = inner.toNonIndexed();
    spillGeo = mergeGeometries([o, i], false);
    outer.dispose();
    inner.dispose();
    o.dispose();
    i.dispose();
    spillGeo.computeBoundingSphere();
  }
  return spillGeo;
}

export function updateBuildingBeams(time, camPos, fogDensity) {
  shared.uTime.value = time;
  if (camPos) shared.uCamPos.value.copy(camPos);
  if (fogDensity !== undefined) shared.uFogDensity.value = fogDensity;
}
