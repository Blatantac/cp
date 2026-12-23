import * as THREE from 'three';

export const waterMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color(0x1a0e33) },
    uFogDensity: { value: 0.0055 },
  },
  vertexShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec2 vUv;

    float wave(vec2 p, float t) {
      return sin(p.x * 0.35 + t * 0.9 + sin(p.y * 0.22 + t * 0.4) * 1.4) * 0.5
           + sin(p.y * 0.5 - t * 1.15) * 0.35
           + sin((p.x + p.y) * 0.28 + t * 0.6) * 0.3;
    }

    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float h = wave(wp.xz, uTime);
      wp.y += h * 0.09;
      vWorld = wp.xyz;
      float eps = 0.6;
      float hx = wave(wp.xz + vec2(eps, 0.0), uTime) - h;
      float hz = wave(wp.xz + vec2(0.0, eps), uTime) - h;
      vNormalW = normalize(vec3(-hx * 0.09 / eps, 1.0, -hz * 0.09 / eps));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uCamPos;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec2 vUv;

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
        p *= 2.02;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 viewDir = normalize(uCamPos - vWorld);
      vec2 rp = vWorld.xz * 0.55;
      float n1 = fbm(rp + vec2(uTime * 0.22, -uTime * 0.35));
      float n2 = fbm(rp * 1.9 - vec2(uTime * 0.5, uTime * 0.2));
      vec3 n = normalize(vNormalW + vec3((n1 - 0.5) * 0.55, 0.0, (n2 - 0.5) * 0.55));
      float fres = pow(1.0 - max(dot(viewDir, n), 0.0), 4.0);

      vec3 deep = vec3(0.004, 0.012, 0.035);
      vec3 skyTint = mix(vec3(0.05, 0.16, 0.32), vec3(0.22, 0.05, 0.3), clamp(vWorld.x * 0.02 + 0.5, 0.0, 1.0));
      vec3 col = mix(deep, skyTint, fres * 0.85);

      float streaks = smoothstep(0.55, 0.95, fbm(vec2(vWorld.x * 0.9, vWorld.z * 0.16 + uTime * 0.25)));
      vec3 neon = mix(vec3(0.0, 0.85, 1.0), vec3(1.0, 0.18, 0.55), fbm(vec2(vWorld.z * 0.1, vWorld.x * 0.07 + 3.0)));
      col += neon * streaks * (0.25 + fres * 0.9) * 0.85;

      float sp = pow(max(noise(vWorld.xz * 3.2 + uTime * 0.7) - 0.78, 0.0) * 6.0, 2.0);
      col += vec3(0.5, 0.7, 1.0) * sp * 0.25;
      col += vec3(0.25, 0.35, 0.5) * pow(max(n.y, 0.0), 10.0) * 0.15;

      float dist = length(uCamPos - vWorld);
      float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
      col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

export function updateWater(time, camPos, fogColor, fogDensity) {
  waterMaterial.uniforms.uTime.value = time;
  waterMaterial.uniforms.uCamPos.value.copy(camPos);
  if (fogColor !== undefined) waterMaterial.uniforms.uFogColor.value.copy(fogColor);
  if (fogDensity !== undefined) waterMaterial.uniforms.uFogDensity.value = fogDensity;
}
