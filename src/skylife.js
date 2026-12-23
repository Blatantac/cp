import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pbr } from './materials.js';
import { createSearchlightMaterial } from './shaders/searchlight.js';

function boxGeo(w, h, d, x, y, z, color) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  if (color) {
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return g;
}

function strip(g) {
  if (g.index) return g.toNonIndexed();
  return g;
}

export class SkyLife {
  constructor(scene) {
    this.scene = scene;
    this.count = 18;
    this.cars = [];

    const bodyParts = [
      boxGeo(1.8, 0.42, 4.2, 0, 0, 0),
      boxGeo(1.45, 0.34, 1.9, 0, 0.34, -0.35),
      boxGeo(1.1, 0.22, 1.0, 0, 0.28, 1.35),
      boxGeo(0.34, 0.28, 4.5, -0.95, -0.04, 0),
      boxGeo(0.34, 0.28, 4.5, 0.95, -0.04, 0),
    ].map((g) => g.toNonIndexed());
    const bodyGeo = mergeGeometries(bodyParts, false);
    bodyParts.forEach((g) => g.dispose());

    const neonParts = [
      boxGeo(1.25, 0.08, 0.06, 0, 0.02, 2.12, 0xd8f2ff),
      boxGeo(1.5, 0.08, 0.06, 0, 0.05, -2.12, 0xff2048),
      boxGeo(0.05, 0.05, 3.0, -0.98, -0.08, 0, 0x00f0ff),
      boxGeo(0.05, 0.05, 3.0, 0.98, -0.08, 0, 0x00f0ff),
      boxGeo(0.42, 0.12, 0.3, -0.45, -0.22, -2.05, 0xbf7dff),
      boxGeo(0.42, 0.12, 0.3, 0.45, -0.22, -2.05, 0xbf7dff),
    ].map((g) => g.toNonIndexed());
    const neonGeo = mergeGeometries(neonParts, false);
    neonParts.forEach((g) => g.dispose());

    const bodyMat = pbr.darkMetal || new THREE.MeshStandardMaterial({ color: 0x2a3040, metalness: 0.9, roughness: 0.3 });
    const neonMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 2.2, 2.2), fog: true });
    this.bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, this.count);
    this.neonMesh = new THREE.InstancedMesh(neonGeo, neonMat, this.count);
    this.bodyMesh.frustumCulled = false;
    this.neonMesh.frustumCulled = false;
    this.bodyMesh.castShadow = false;
    this.neonMesh.castShadow = false;
    scene.add(this.bodyMesh, this.neonMesh);

    this.dummy = new THREE.Object3D();
    for (let i = 0; i < this.count; i++) {
      this.cars.push({
        pos: new THREE.Vector3(),
        yaw: 0,
        speed: 22 + Math.random() * 18,
        axis: Math.random() < 0.5 ? 'x' : 'z',
        dir: Math.random() < 0.5 ? 1 : -1,
        lane: (Math.random() * 2 - 1) * 70,
        alt: 24 + Math.random() * 26,
        scale: 0.9 + Math.random() * 0.5,
      });
    }
    this.initialized = false;

    // searchlights
    this.beams = [];
    const outerBeam = new THREE.CylinderGeometry(6.8, 0.7, 140, 18, 1, true);
    outerBeam.translate(0, 70, 0);
    const innerBeam = new THREE.CylinderGeometry(2.6, 0.25, 140, 12, 1, true);
    innerBeam.translate(0, 70, 0);
    const beamGeo = mergeGeometries([outerBeam.toNonIndexed(), innerBeam.toNonIndexed()], false);
    outerBeam.dispose();
    innerBeam.dispose();
    const beamDefs = [
      { color: 0x00d8ff, ox: 78, oz: -55, tilt: 0.3, phase: 0.3 },
      { color: 0xff2a8a, ox: -86, oz: 48, tilt: -0.27, phase: 1.7 },
      { color: 0xb14cff, ox: 42, oz: 92, tilt: 0.24, phase: 3.1 },
      { color: 0xffc44d, ox: -58, oz: -96, tilt: -0.22, phase: 4.4 },
      { color: 0x39ff88, ox: 128, oz: 64, tilt: -0.3, phase: 5.6 },
      { color: 0x00f0ff, ox: -124, oz: -54, tilt: 0.26, phase: 2.5 },
    ];
    for (const d of beamDefs) {
      const pivot = new THREE.Group();
      const mat = createSearchlightMaterial(d.color);
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      pivot.add(mesh);
      scene.add(pivot);
      this.beams.push({ pivot, mat, def: d, mesh });
    }
  }

  init(playerPos) {
    for (const c of this.cars) this.spawn(c, playerPos, true);
    this.initialized = true;
  }

  spawn(car, playerPos, initial = false) {
    car.axis = Math.random() < 0.5 ? 'x' : 'z';
    car.dir = Math.random() < 0.5 ? 1 : -1;
    car.lane = (Math.random() * 2 - 1) * 70;
    car.alt = 24 + Math.random() * 26;
    car.speed = 22 + Math.random() * 18;
    car.scale = 0.9 + Math.random() * 0.5;
    const along = initial ? (Math.random() * 2 - 1) * 190 : car.dir * (170 + Math.random() * 30);
    car.pos.set(0, 0, 0);
    if (car.axis === 'x') {
      car.pos.set(playerPos.x + along, car.alt, playerPos.z + car.lane);
      car.yaw = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      car.pos.set(playerPos.x + car.lane, car.alt, playerPos.z + along);
      car.yaw = car.dir > 0 ? 0 : Math.PI;
    }
  }

  update(dt, playerPos, time, camPos, fogDensity) {
    if (!this.initialized) return;
    for (let i = 0; i < this.count; i++) {
      const car = this.cars[i];
      if (car.axis === 'x') {
        car.pos.x += car.dir * car.speed * dt;
        car.pos.z += Math.sin(time * 0.25 + i) * 0.6 * dt;
      } else {
        car.pos.z += car.dir * car.speed * dt;
        car.pos.x += Math.cos(time * 0.22 + i * 1.3) * 0.6 * dt;
      }
      const dx = car.pos.x - playerPos.x;
      const dz = car.pos.z - playerPos.z;
      if (Math.hypot(dx, dz) > 230) this.spawn(car, playerPos);
      this.dummy.position.copy(car.pos);
      this.dummy.rotation.set(0, car.yaw, Math.sin(time * 0.8 + i) * 0.04);
      this.dummy.scale.setScalar(car.scale);
      this.dummy.updateMatrix();
      this.bodyMesh.setMatrixAt(i, this.dummy.matrix);
      this.neonMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.bodyMesh.instanceMatrix.needsUpdate = true;
    this.neonMesh.instanceMatrix.needsUpdate = true;

    for (let b = 0; b < this.beams.length; b++) {
      const beam = this.beams[b];
      const d = beam.def;
      beam.pivot.position.set(playerPos.x + d.ox, 0, playerPos.z + d.oz);
      const sweep = d.tilt + Math.sin(time * 0.18 + d.phase) * 0.38;
      beam.pivot.rotation.set(Math.sin(time * 0.11 + d.phase) * 0.22, 0, sweep);
      beam.mat.uniforms.uTime.value = time;
      if (camPos) beam.mat.uniforms.uCamPos.value.copy(camPos);
      if (fogDensity !== undefined) beam.mat.uniforms.uFogDensity.value = fogDensity;
    }
  }
}
