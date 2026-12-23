import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCamPos;
  uniform float uFogDensity;
  uniform float uOpacity;
  uniform float uScale;
  uniform float uSpeed;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec3 vWorld;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = noise(p) * 0.55;
    v += noise(p * 2.07 + vec2(3.1, 7.7)) * 0.3;
    v += noise(p * 4.13 + vec2(1.7, 2.3)) * 0.15;
    return v;
  }

  void main() {
    vec2 uv = vWorld.xz * uScale;
    float t = uTime * uSpeed;
    float n = fbm(uv + vec2(t, -t * 0.55));
    float mist = smoothstep(0.36, 0.8, n);
    float cm = noise(uv * 0.6 + vec2(t * 0.6, 4.0));
    vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.85, cm));
    float dist = length(uCamPos - vWorld);
    float fogF = exp(-uFogDensity * uFogDensity * dist * dist * 0.22);
    float nearF = smoothstep(2.0, 16.0, dist);
    float farF = 1.0 - smoothstep(190.0, 300.0, dist);
    float pulse = 0.78 + 0.22 * sin(uTime * 0.3 + vWorld.x * 0.015 + vWorld.z * 0.01);
    float a = mist * uOpacity * fogF * nearF * farF * pulse;
    gl_FragColor = vec4(col * 1.45, a);
  }
`;

export class GroundMist {
  constructor(scene) {
    this.layers = [];
    const geo = new THREE.PlaneGeometry(420, 420);
    const defs = [
      { y: 0.9, scale: 0.05, speed: 0.02, opacity: 0.09, a: 0x2a56ff, b: 0x00d8ff },
      { y: 3.4, scale: 0.032, speed: 0.012, opacity: 0.06, a: 0x7a3cff, b: 0xff2a8a },
      { y: 8.0, scale: 0.02, speed: 0.008, opacity: 0.04, a: 0x5a6cff, b: 0xff3c9a },
    ];
    for (const d of defs) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCamPos: { value: new THREE.Vector3() },
          uFogDensity: { value: 0.0055 },
          uOpacity: { value: d.opacity },
          uScale: { value: d.scale },
          uSpeed: { value: d.speed },
          uColorA: { value: new THREE.Color(d.a) },
          uColorB: { value: new THREE.Color(d.b) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader,
        fragmentShader,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = d.y;
      mesh.renderOrder = 1;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.layers.push({ mesh, mat, y: d.y });
    }
  }

  update(time, camPos, fogDensity) {
    for (const l of this.layers) {
      l.mesh.position.x = camPos.x;
      l.mesh.position.z = camPos.z;
      l.mat.uniforms.uTime.value = time;
      l.mat.uniforms.uCamPos.value.copy(camPos);
      l.mat.uniforms.uFogDensity.value = fogDensity;
    }
  }
}
