import * as THREE from 'three';

export class Rain {
  constructor(scene, count = 2800) {
    this.max = count;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 2 * 3);
    const tip = new Float32Array(count * 2);
    const rnd = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 90;
      const y = Math.random() * 55;
      const z = (Math.random() - 0.5) * 90;
      const r = Math.random();
      for (let k = 0; k < 2; k++) {
        const idx = i * 2 + k;
        pos[idx * 3] = x;
        pos[idx * 3 + 1] = y;
        pos[idx * 3 + 2] = z;
        tip[idx] = k;
        rnd[idx] = r;
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aTip', new THREE.BufferAttribute(tip, 1));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCamPos: { value: new THREE.Vector3() },
        uOpacity: { value: 0.4 },
        uColor: { value: new THREE.Color(0xbfe4ff) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aTip;
        attribute float aRand;
        uniform float uTime;
        uniform vec3 uCamPos;
        varying float vA;
        void main() {
          vec3 p = position;
          float speed = 34.0 + aRand * 18.0;
          float f = mod(p.y - uTime * speed, 55.0);
          vec3 wp = uCamPos + vec3(p.x, f - 6.0, p.z);
          if (aTip > 0.5) {
            wp += vec3(0.35, 1.7 + aRand * 0.6, 0.1);
          }
          vA = 0.3 + aRand * 0.55;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vA;
        void main() {
          gl_FragColor = vec4(uColor, uOpacity * vA);
        }
      `,
    });
    this.mesh = new THREE.LineSegments(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  update(time, camPos, intensity) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uCamPos.value.copy(camPos);
    this.material.uniforms.uOpacity.value = intensity * 0.55;
    this.mesh.geometry.setDrawRange(0, Math.floor(this.max * 2 * Math.min(1, intensity * 1.2)));
    this.mesh.visible = intensity > 0.002;
  }
}
