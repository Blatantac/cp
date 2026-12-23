import * as THREE from 'three';

const geoBox = new THREE.BoxGeometry(1, 1, 1);

export class Debris {
  constructor(scene) {
    this.scene = scene;
    this.pieces = [];
    this.max = 220;
  }

  burst(x, y, z, colors, count = 10, dirX = 0, dirZ = 0, power = 8) {
    while (this.pieces.length + count > this.max) {
      const old = this.pieces.shift();
      this.scene.remove(old.mesh);
      old.mat.dispose();
    }
    for (let i = 0; i < count; i++) {
      const c = colors[i % colors.length];
      const mat = new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.5,
        metalness: 0.4,
        emissive: c,
        emissiveIntensity: 0.32,
      });
      const m = new THREE.Mesh(geoBox, mat);
      m.scale.set(0.18 + Math.random() * 0.5, 0.14 + Math.random() * 0.42, 0.18 + Math.random() * 0.5);
      m.position.set(x + (Math.random() - 0.5) * 1.0, y + Math.random() * 1.7, z + (Math.random() - 0.5) * 1.0);
      m.rotation.set(Math.random() * 3.1, Math.random() * 3.1, Math.random() * 3.1);
      this.scene.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spread = 1.2 + Math.random() * 3.2;
      this.pieces.push({
        mesh: m,
        mat,
        vel: new THREE.Vector3(
          Math.cos(ang) * spread + dirX * power * (0.35 + Math.random() * 0.5),
          2.6 + Math.random() * 4.8,
          Math.sin(ang) * spread + dirZ * power * (0.35 + Math.random() * 0.5)
        ),
        ang: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9),
        life: 4 + Math.random() * 3.5,
      });
    }
  }

  update(dt) {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      const m = p.mesh;
      p.vel.y -= 18 * dt;
      m.position.addScaledVector(p.vel, dt);
      m.rotation.x += p.ang.x * dt;
      m.rotation.y += p.ang.y * dt;
      m.rotation.z += p.ang.z * dt;
      const half = m.scale.y * 0.5;
      if (m.position.y < half + 0.03) {
        m.position.y = half + 0.03;
        if (p.vel.y < -1.6) p.vel.y *= -0.36;
        else p.vel.y = 0;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
        p.ang.multiplyScalar(0.62);
      }
      p.life -= dt;
      if (p.life < 0.7) {
        const s = Math.max(0.9, 1 - dt * 2.5);
        m.scale.multiplyScalar(s);
      }
      if (p.life <= 0 || m.position.y < -6) {
        this.scene.remove(m);
        p.mat.dispose();
        this.pieces.splice(i, 1);
      }
    }
  }
}
