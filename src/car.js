import * as THREE from 'three';
import { TILE, BLOCK_HALF, neonMat } from './city.js';
import { glowTexture } from './textures.js';
import { pbr } from './materials.js';
import { mergeStaticChildren } from './merge-utils.js';
import { headlightBeamMaterial, getHeadlightBeamGeometry } from './shaders/lightcone.js';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoTire = new THREE.CylinderGeometry(0.37, 0.37, 0.3, 18);
geoTire.rotateZ(Math.PI / 2);
const geoRim = new THREE.CylinderGeometry(0.23, 0.23, 0.32, 12);
geoRim.rotateZ(Math.PI / 2);
const geoHub = new THREE.CylinderGeometry(0.1, 0.1, 0.34, 8);
geoHub.rotateZ(Math.PI / 2);

function part(parent, material, x, y, z, w, h, d, rx = 0) {
  const m = new THREE.Mesh(geoBox, material);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  if (rx) m.rotation.x = rx;
  parent.add(m);
  return m;
}

function makeBodyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.05, 0.32);
  s.lineTo(2.0, 0.32);
  s.lineTo(2.12, 0.5);
  s.lineTo(1.75, 0.66);
  s.lineTo(0.72, 0.82);
  s.lineTo(0.12, 1.08);
  s.lineTo(-0.72, 1.14);
  s.lineTo(-1.42, 0.96);
  s.lineTo(-1.95, 0.9);
  s.lineTo(-2.12, 0.62);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.7,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.85);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function makeCanopyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.7, 0.83);
  s.lineTo(0.12, 1.14);
  s.lineTo(-0.72, 1.19);
  s.lineTo(-1.38, 0.98);
  s.lineTo(-1.38, 0.9);
  s.lineTo(0.7, 0.76);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.34,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0.07, -0.67);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export class PlayerCar {
  constructor(scene) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    scene.add(this.group);

    const metal = pbr.metal;
    const paint = new THREE.MeshPhysicalMaterial({
      color: 0x3f7fd0,
      normalMap: metal ? metal.nor : null,
      roughnessMap: metal ? metal.rough : null,
      metalness: 0.8,
      roughness: 0.38,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.8,
    });
    if (metal && metal.nor) paint.normalScale.set(0.3, 0.3);
    const darkTrim = pbr.darkMetal || new THREE.MeshStandardMaterial({
      color: 0x070a12,
      metalness: 0.8,
      roughness: 0.35,
      envMapIntensity: 1.0,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x081826,
      metalness: 1,
      roughness: 0.04,
      envMapIntensity: 2.0,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.9 });
    const cyan = neonMat(0x00f0ff, 2.6, 'car');
    const white = neonMat(0xcfe9ff, 3.2, 'carhead');
    const red = neonMat(0xff1648, 3.0, 'cartail');
    const magenta = neonMat(0xff2a8a, 2.2, 'caraccent');

    const bodyMesh = new THREE.Mesh(makeBodyGeometry(), paint);
    this.body.add(bodyMesh);
    const canopy = new THREE.Mesh(makeCanopyGeometry(), glassMat);
    this.body.add(canopy);

    // fenders and skirts
    for (const sx of [-0.88, 0.88]) {
      for (const sz of [-1.34, 1.34]) part(this.body, darkTrim, sx, 0.5, sz, 0.14, 0.36, 1.02);
      part(this.body, darkTrim, sx * 1.02, 0.26, 0, 0.08, 0.12, 2.25);
    }
    part(this.body, darkTrim, 0, 0.24, 1.98, 1.78, 0.06, 0.34);
    part(this.body, darkTrim, 0, 0.27, -2.05, 1.72, 0.18, 0.26);

    // lighting
    part(this.body, cyan, -0.925, 0.45, 0, 0.025, 0.045, 3.1);
    part(this.body, cyan, 0.925, 0.45, 0, 0.025, 0.045, 3.1);
    part(this.body, magenta, -0.915, 0.7, -0.25, 0.02, 0.03, 1.5);
    part(this.body, magenta, 0.915, 0.7, -0.25, 0.02, 0.03, 1.5);
    part(this.body, cyan, -0.42, 0.845, 1.08, 0.035, 0.02, 0.85);
    part(this.body, cyan, 0.42, 0.845, 1.08, 0.035, 0.02, 0.85);
    part(this.body, white, -0.6, 0.63, 2.06, 0.5, 0.055, 0.04);
    part(this.body, white, 0.6, 0.63, 2.06, 0.5, 0.055, 0.04);
    part(this.body, cyan, 0, 0.55, 2.09, 0.7, 0.028, 0.03);
    part(this.body, red, 0, 0.82, -2.1, 1.72, 0.07, 0.05);
    part(this.body, red, -0.86, 0.72, -2.09, 0.05, 0.28, 0.04);
    part(this.body, red, 0.86, 0.72, -2.09, 0.05, 0.28, 0.04);
    part(this.body, cyan, 0, 0.35, -2.13, 1.2, 0.045, 0.04);
    part(this.body, white, 0, 0.25, 2.14, 1.1, 0.03, 0.03);

    // mirrors
    for (const sx of [-1.0, 1.0]) {
      part(this.body, paint, sx, 0.98, 0.42, 0.16, 0.07, 0.12);
      part(this.body, cyan, sx * 1.04, 0.98, 0.42, 0.045, 0.045, 0.1);
    }

    // rear wing
    part(this.body, darkTrim, -0.6, 1.08, -1.9, 0.06, 0.24, 0.22);
    part(this.body, darkTrim, 0.6, 1.08, -1.9, 0.06, 0.24, 0.22);
    part(this.body, paint, 0, 1.25, -2.0, 1.75, 0.055, 0.4, -0.12);
    part(this.body, cyan, 0, 1.29, -2.18, 1.6, 0.03, 0.035);
    part(this.body, darkTrim, -0.88, 1.24, -2.0, 0.045, 0.17, 0.44);
    part(this.body, darkTrim, 0.88, 1.24, -2.0, 0.045, 0.17, 0.44);
    part(this.body, darkTrim, 0, 1.16, -0.5, 0.05, 0.06, 0.26);

    // exhausts
    part(this.body, neonMat(0xff7a3a, 1.8, 'exhaust'), -0.42, 0.3, -2.14, 0.09, 0.06, 0.05);
    part(this.body, neonMat(0xff7a3a, 1.8, 'exhaust'), 0.42, 0.3, -2.14, 0.09, 0.06, 0.05);

    const underglow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 5.4),
      new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: 0x9922ee,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.06;
    this.group.add(underglow);

    this.underglowLight = new THREE.PointLight(0xb020ff, 7, 7, 2);
    this.underglowLight.position.set(0, 0.35, 0);
    this.group.add(this.underglowLight);

    const headlight = new THREE.SpotLight(0xd6ecff, 150, 50, 0.52, 0.62, 1.35);
    headlight.position.set(0, 0.72, 2.0);
    headlight.target.position.set(0, 0.1, 16);
    this.group.add(headlight);
    this.group.add(headlight.target);
    const beamMat = headlightBeamMaterial();
    for (const sx of [-0.55, 0.55]) {
      const beam = new THREE.Mesh(getHeadlightBeamGeometry(), beamMat);
      beam.position.set(sx, 0.64, 2.02);
      beam.rotation.x = 0.035;
      beam.renderOrder = 3;
      beam.frustumCulled = false;
      this.group.add(beam);
    }

    // subtle colored brake light
    this.tailLight = new THREE.PointLight(0xff1648, 3, 5, 2);
    this.tailLight.position.set(0, 0.75, -2.3);
    this.group.add(this.tailLight);

    this.frontPivots = [];
    this.wheels = [];
    const rimMat = neonMat(0x39d8ff, 1.9, 'rim');
    const wheelDefs = [
      [-0.88, 0.37, 1.32, true],
      [0.88, 0.37, 1.32, true],
      [-0.88, 0.37, -1.32, false],
      [0.88, 0.37, -1.32, false],
    ];
    for (const [wx, wy, wz, front] of wheelDefs) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      const w = new THREE.Mesh(geoTire, tireMat);
      w.add(new THREE.Mesh(geoRim, rimMat));
      w.add(new THREE.Mesh(geoHub, darkTrim));
      pivot.add(w);
      this.body.add(pivot);
      this.wheels.push(w);
      if (front) this.frontPivots.push(pivot);
    }

    this.carGeos = [];
    mergeStaticChildren(this.body, this.carGeos);
    this.body.traverse((o) => {
      if (o.isMesh && o.material && (o.material.isMeshStandardMaterial || o.material.isMeshPhysicalMaterial)) o.castShadow = true;
    });

    this.pos = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.vx = 0;
    this.vz = 0;
    this.vf = 0;
    this.lastVf = 0;
    this.boost = 1;
    this.boostLocked = false;
    this.boosting = false;
    this.steerVis = 0;
    this.spin = 0;
    this.pitch = 0;
    this.groundY = 0;
    this.camPos = new THREE.Vector3(0, 3.6, -8.4);
    this.camLook = new THREE.Vector3(0, 1.1, 4.5);
    this.syncMesh();
  }

  get speedKmh() {
    return Math.abs(this.vf) * 3.6;
  }

  reset() {
    const ix = Math.round(this.pos.x / TILE) * TILE;
    const iz = Math.round(this.pos.z / TILE) * TILE;
    this.pos.set(ix, 0, iz);
    this.yaw = 0;
    this.vx = 0;
    this.vz = 0;
    this.vf = 0;
    this.lastVf = 0;
    this.pitch = 0;
    this.groundY = 0;
    this.boost = 1;
    this.boostLocked = false;
    this.snapCamera();
    this.syncMesh();
  }

  snapCamera() {
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    this.camPos.set(this.pos.x - fwdX * 8.4, 3.6, this.pos.z - fwdZ * 8.4);
    this.camLook.set(this.pos.x + fwdX * 4.5, 1.1, this.pos.z + fwdZ * 4.5);
  }

  syncMesh() {
    this.group.position.set(this.pos.x, this.groundY, this.pos.z);
    this.group.rotation.y = this.yaw;
  }

  update(dt, input, city) {
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rgtX = -fwdZ;
    const rgtZ = fwdX;
    let vf = this.vx * fwdX + this.vz * fwdZ;
    let vl = this.vx * rgtX + this.vz * rgtZ;

    const throttle = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = !!input.handbrake;
    if (this.boost <= 0.001) this.boostLocked = true;
    else if (this.boost > 0.3) this.boostLocked = false;
    const wantBoost = !!input.boost && !this.boostLocked && throttle > 0 && this.boost > 0 && vf > -1;
    this.boosting = wantBoost;

    const maxSpeed = wantBoost ? 54 : 38;
    if (throttle > 0) {
      const accel = wantBoost ? 34 : 19;
      if (vf < maxSpeed) vf += accel * Math.max(0.2, 1 - vf / maxSpeed) * dt;
    } else if (throttle < 0) {
      if (vf > 0.5) vf -= 36 * dt;
      else if (vf > -11) vf -= 12 * dt;
    }
    if (handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 16 * dt);

    vf -= vf * (0.35 + (throttle === 0 ? 0.5 : 0)) * dt;
    if (throttle === 0 && Math.abs(vf) < 0.4) vf = 0;

    if (wantBoost) this.boost = Math.max(0, this.boost - dt * 0.45);
    else this.boost = Math.min(1, this.boost + dt * 0.12);

    const speedAbs = Math.abs(vf);
    const steerFactor = Math.min(1, speedAbs / 7) * (1 - 0.45 * Math.min(1, speedAbs / 54));
    const dirSign = vf >= -0.2 ? 1 : -1;
    const steerAngle = steer * 2.3 * steerFactor * dirSign;
    this.yaw += steerAngle * dt;

    const grip = handbrake ? 1.3 : 7.5;
    vl *= Math.exp(-grip * dt);

    this.vx = fwdX * vf + rgtX * vl;
    this.vz = fwdZ * vf + rgtZ * vl;
    this.pos.x += this.vx * dt;
    this.pos.z += this.vz * dt;

    if (city) {
      city.collide(this, 1.1);
      city.collideBreakables(this);
    }

    const cx = (Math.floor(this.pos.x / TILE) + 0.5) * TILE;
    const cz = (Math.floor(this.pos.z / TILE) + 0.5) * TILE;
    const onWalk = Math.abs(this.pos.x - cx) < BLOCK_HALF && Math.abs(this.pos.z - cz) < BLOCK_HALF;
    this.groundY += ((onWalk ? 0.25 : 0) - this.groundY) * Math.min(1, dt * 12);

    this.vf = vf;
    const lag = Number.isFinite(this.lastVf) ? (vf - this.lastVf) / Math.max(dt, 0.001) : 0;
    this.lastVf = vf;
    this.pitch += (THREE.MathUtils.clamp(-lag * 0.0016, -0.045, 0.045) - this.pitch) * Math.min(1, dt * 6);
    this.steerVis += (steer - this.steerVis) * Math.min(1, dt * 10);

    this.group.position.set(this.pos.x, this.groundY, this.pos.z);
    this.group.rotation.y = this.yaw;
    this.body.rotation.z = -steer * 0.055 * steerFactor;
    this.body.rotation.x = this.pitch;
    for (const p of this.frontPivots) p.rotation.y = this.steerVis * 0.45;
    this.spin -= vf * dt * 2.6;
    for (const w of this.wheels) w.rotation.x = this.spin;
  }

  updateCamera(dt, camera, baseFov) {
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const speedK = Math.min(1, Math.abs(this.vf) / 52);
    const dist = 8.4 + speedK * 2.4;
    const height = 3.5 + speedK * 0.5 + this.groundY * 0.8;
    const tx = this.pos.x - fwdX * dist;
    const tz = this.pos.z - fwdZ * dist;
    const k = 1 - Math.exp(-dt * 5.0);
    this.camPos.x += (tx - this.camPos.x) * k;
    this.camPos.y += (height - this.camPos.y) * k;
    this.camPos.z += (tz - this.camPos.z) * k;
    camera.position.copy(this.camPos);

    const lx = this.pos.x + fwdX * 4.5;
    const lz = this.pos.z + fwdZ * 4.5;
    const k2 = 1 - Math.exp(-dt * 8.0);
    this.camLook.x += (lx - this.camLook.x) * k2;
    this.camLook.y += (1.1 + this.groundY * 0.8 - this.camLook.y) * k2;
    this.camLook.z += (lz - this.camLook.z) * k2;
    camera.lookAt(this.camLook);

    const targetFov = baseFov + speedK * 11 + (this.boosting ? 3 : 0);
    if (Math.abs(targetFov - camera.fov) > 0.01) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
  }
}
