import * as THREE from 'three';

export const skyMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  depthTest: false,
  fog: false,
  uniforms: {
    uTime: { value: 0 },
    uHorizon: { value: new THREE.Color(0x2a1550) },
    uZenith: { value: new THREE.Color(0x05030f) },
    uGlowA: { value: new THREE.Color(0x00d8ff) },
    uGlowB: { value: new THREE.Color(0xff2a8a) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uHorizon;
    uniform vec3 uZenith;
    uniform vec3 uGlowA;
    uniform vec3 uGlowB;
    varying vec3 vDir;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.03;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 dir = normalize(vDir);
      float y = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uZenith, pow(y, 0.5));

      float az = atan(dir.z, dir.x);
      float band = exp(-y * 9.0);
      vec3 glow = mix(uGlowA, uGlowB, 0.5 + 0.5 * sin(az * 2.0 + 0.7));
      float cloud = fbm(vec2(az * 2.2 + uTime * 0.012, y * 6.0 - uTime * 0.01));
      col += glow * band * (0.35 + 0.65 * cloud) * 0.22;

      float highCloud = smoothstep(0.45, 0.8, fbm(vec2(az * 1.6, y * 3.2 + 4.0) + vec2(uTime * 0.01, 0.0)));
      col += uHorizon * highCloud * smoothstep(0.05, 0.5, y) * 0.35;

      vec2 suv = vec2(az * 8.0, y * 22.0);
      vec2 sid = floor(suv);
      float star = step(0.994, hash(sid)) * smoothstep(0.18, 0.5, y);
      float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + hash(sid) * 30.0);
      col += vec3(0.7, 0.8, 1.0) * star * twinkle * 0.5;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

export function updateSky(time) {
  skyMaterial.uniforms.uTime.value = time;
}
