import * as THREE from 'three';

export const motesMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uPixelRatio: { value: 1 },
  },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    attribute vec3 aColor;
    attribute float aSize;
    uniform float uTime;
    uniform vec3 uCamPos;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      float span = 64.0;
      float halfSpan = 32.0;
      float wx = uCamPos.x + mod(p.x - uCamPos.x + halfSpan, span) - halfSpan;
      float wz = uCamPos.z + mod(p.z - uCamPos.z + halfSpan, span) - halfSpan;
      float wy = mod(p.y + uTime * (0.35 + aSeed * 0.55), 22.0);
      wx += sin(uTime * 0.35 + aSeed * 12.0) * 1.4;
      wz += cos(uTime * 0.28 + aSeed * 9.0) * 1.4;
      vec3 world = vec3(wx, wy, wz);
      vec4 mv = viewMatrix * vec4(world, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(1.0, -mv.z)), 1.0, 9.0);
      float twinkle = 0.55 + 0.45 * sin(uTime * 2.3 + aSeed * 40.0);
      vColor = aColor;
      vAlpha = twinkle * smoothstep(80.0, 20.0, -mv.z);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = smoothstep(1.0, 0.0, d);
      a *= a;
      gl_FragColor = vec4(vColor, a * vAlpha * 0.55);
    }
  `,
});

export class NeonMotes {
  constructor(scene, count = 240) {
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const palette = [
      new THREE.Color(0x00e8ff),
      new THREE.Color(0xff3a8a),
      new THREE.Color(0xffc44d),
      new THREE.Color(0xb46bff),
      new THREE.Color(0x5dffb0),
    ];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 64;
      positions[i * 3 + 1] = Math.random() * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 64;
      seeds[i] = Math.random();
      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      sizes[i] = 0.6 + Math.random() * 1.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.mesh = new THREE.Points(geo, motesMaterial);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  update(time, camPos, pixelRatio) {
    motesMaterial.uniforms.uTime.value = time;
    motesMaterial.uniforms.uCamPos.value.copy(camPos);
    motesMaterial.uniforms.uPixelRatio.value = pixelRatio;
  }
}
