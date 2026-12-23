import * as THREE from 'three';

export function createSearchlightMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uFogDensity: { value: 0.0055 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying float vY;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vY = uv.y;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform float uFogDensity;
      varying float vY;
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
      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec3(1.7, 9.2, 3.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float h = clamp(vY, 0.0, 1.0);
        vec3 viewDir = normalize(uCamPos - vWorld);
        float facing = abs(dot(normalize(vNormalW), viewDir));
        float soft = smoothstep(0.04, 0.6, facing);
        float fade = smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(0.84, 1.0, h)) * (0.5 + 0.5 * h);
        float turb = fbm(vWorld * 0.045 + vec3(uTime * 0.12, -uTime * 0.05, uTime * 0.08));
        float dust = 0.55 + 0.8 * turb;
        float dist = length(uCamPos - vWorld);
        float fogF = exp(-uFogDensity * uFogDensity * dist * dist * 0.12);
        float ripple = 0.85 + 0.15 * sin(uTime * 1.1 + h * 20.0 + vWorld.x * 0.03);
        vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), 0.22 * pow(h, 2.0));
        float a = fade * soft * dust * fogF * ripple * 0.16;
        gl_FragColor = vec4(col * 1.75, a);
      }
    `,
  });
}
