import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const coneMats = new Map();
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
  uniform float uStrength;
  uniform float uCore;
  varying float vH;
  varying vec3 vWorld;
  varying vec3 vNormalW;

  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), u.x), mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), u.x), u.y),
      mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), u.x), mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), u.x), u.y),
      u.z
    );
  }

  void main() {
    vec3 viewDir = normalize(uCamPos - vWorld);
    float facing = abs(dot(normalize(vNormalW), viewDir));
    float soft = smoothstep(0.02, 0.62, facing);
    float h = clamp(vH, 0.0, 1.0);
    float fade = pow(h, 2.0);
    float n = noise(vWorld * 0.75 + vec3(0.0, -uTime * 0.32, uTime * 0.11));
    float n2 = noise(vWorld * 2.1 + vec3(uTime * 0.22, -uTime * 0.15, 0.0));
    float dust = 0.55 + 0.55 * n + 0.18 * n2;
    float dist = length(uCamPos - vWorld);
    float fogF = exp(-uFogDensity * uFogDensity * dist * dist * 0.3);
    float nearFade = smoothstep(0.8, 6.0, dist);
    float flicker = 0.88 + 0.12 * sin(uTime * 4.6 + vWorld.x * 0.8 + vWorld.z * 0.6);
    float intensity = uStrength * (0.085 + uCore * 0.06);
    float a = fade * soft * dust * fogF * nearFade * flicker * intensity;
    gl_FragColor = vec4(uColor * 1.55, a);
  }
`;

export function lightConeMaterial(color) {
  let m = coneMats.get(color);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uTime: shared.uTime,
        uCamPos: shared.uCamPos,
        uFogDensity: shared.uFogDensity,
        uStrength: { value: 1.0 },
        uCore: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader,
      fragmentShader,
    });
    coneMats.set(color, m);
  }
  return m;
}

export function headlightBeamMaterial() {
  const key = 'headlight';
  let m = coneMats.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xcfe6ff) },
        uTime: shared.uTime,
        uCamPos: shared.uCamPos,
        uFogDensity: shared.uFogDensity,
        uStrength: { value: 0.62 },
        uCore: { value: 0.4 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader,
      fragmentShader,
    });
    coneMats.set(key, m);
  }
  return m;
}

export function updateLightCones(time, camPos, fogDensity) {
  shared.uTime.value = time;
  if (camPos) shared.uCamPos.value.copy(camPos);
  if (fogDensity !== undefined) shared.uFogDensity.value = fogDensity;
}

let coneGeo = null;
export function getConeGeometry() {
  if (!coneGeo) {
    const outer = new THREE.CylinderGeometry(0.22, 3.0, 5.4, 16, 1, true).toNonIndexed();
    const inner = new THREE.CylinderGeometry(0.1, 1.4, 5.4, 12, 1, true).toNonIndexed();
    coneGeo = mergeGeometries([outer, inner], false);
    outer.dispose();
    inner.dispose();
    coneGeo.computeBoundingSphere();
  }
  return coneGeo;
}

let headGeo = null;
export function getHeadlightBeamGeometry() {
  if (!headGeo) {
    const outer = new THREE.CylinderGeometry(0.1, 2.1, 16, 14, 1, true);
    outer.translate(0, 8, 0);
    outer.rotateX(Math.PI / 2);
    const inner = new THREE.CylinderGeometry(0.05, 0.95, 16, 10, 1, true);
    inner.translate(0, 8, 0);
    inner.rotateX(Math.PI / 2);
    const o = outer.toNonIndexed();
    const i = inner.toNonIndexed();
    headGeo = mergeGeometries([o, i], false);
    outer.dispose();
    inner.dispose();
    o.dispose();
    i.dispose();
    headGeo.computeBoundingSphere();
  }
  return headGeo;
}
