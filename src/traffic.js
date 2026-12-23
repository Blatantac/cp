import * as THREE from 'three';
import {
  TILE,
  neonMat,
  nodeInfo,
  edgeOpen,
  armIndex,
  ARMS,
  ROUNDABOUT_DRIVE,
  blockOutline,
  isRiverCol,
} from './city.js';
import { pbr } from './materials.js';
import { mergeStaticChildren } from './merge-utils.js';

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoSphere = new THREE.SphereGeometry(0.5, 8, 6);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
const geoCone = new THREE.ConeGeometry(1, 1, 8);
const geoTire = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14);
geoTire.rotateZ(Math.PI / 2);
const geoHub = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10);
geoHub.rotateZ(Math.PI / 2);

function extrudeProfile(points, width) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width - 0.1,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -(width - 0.1) / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

const CAR_PROFILES = {
  sedan: {
    body: extrudeProfile(
      [
        [-2.05, 0.28], [2.05, 0.28], [2.12, 0.55], [1.7, 0.7], [0.9, 0.78], [0.45, 1.05],
        [-0.55, 1.08], [-1.05, 0.82], [-1.95, 0.78], [-2.1, 0.5],
      ],
      1.75
    ),
    halfW: 0.88, front: 2.1, rear: -2.1, wheelZ: [1.3, -1.3],
    glass: { x: 0, y: 0.93, z: -0.05, w: 1.78, h: 0.32, d: 1.7 },
    headY: 0.6, tailY: 0.72, topY: 1.08,
  },
  coupe: {
    body: extrudeProfile(
      [
        [-2.0, 0.25], [2.0, 0.25], [2.15, 0.5], [1.8, 0.62], [0.8, 0.72], [0.2, 1.0],
        [-0.6, 1.02], [-1.2, 0.8], [-1.95, 0.74], [-2.1, 0.48],
      ],
      1.8
    ),
    halfW: 0.9, front: 2.12, rear: -2.1, wheelZ: [1.3, -1.3],
    glass: { x: 0, y: 0.88, z: -0.15, w: 1.83, h: 0.3, d: 1.55 },
    headY: 0.54, tailY: 0.66, topY: 1.02,
  },
  van: {
    body: extrudeProfile(
      [
        [-2.05, 0.28], [2.05, 0.28], [2.1, 0.6], [1.9, 0.85], [1.3, 0.95], [1.05, 1.6],
        [-1.85, 1.62], [-2.1, 1.2], [-2.12, 0.55],
      ],
      1.85
    ),
    halfW: 0.92, front: 2.08, rear: -2.12, wheelZ: [1.35, -1.35],
    glass: { x: 0, y: 1.24, z: 0.0, w: 1.88, h: 0.42, d: 2.5 },
    headY: 0.62, tailY: 0.8, topY: 1.62,
  },
  truck: {
    body: extrudeProfile(
      [
        [-2.0, 0.34], [2.0, 0.34], [2.05, 0.62], [1.75, 0.74], [1.6, 1.45], [0.55, 1.45],
        [0.45, 0.88], [-1.95, 0.88], [-2.05, 0.56],
      ],
      1.6
    ),
    halfW: 0.8, front: 2.04, rear: -2.04, wheelZ: [1.3, -1.2],
    glass: { x: 0, y: 1.14, z: 1.02, w: 1.64, h: 0.36, d: 0.9 },
    headY: 0.6, tailY: 0.72, topY: 1.45, truck: true,
  },
};

const CAR_PAINT = [0x4a5f80, 0x8a3a4a, 0x3a7078, 0x6a5488, 0x7a7a88, 0x3a6488, 0x7a604a, 0xa08a3a, 0x3a7a70, 0x8a4a78];
let paintMats = null;
let taxiMats = null;
function getCarPaint() {
  if (paintMats) return { paintMats, taxiMats };
  const m = pbr.metal;
  const mk = (c, envI = 1.9) => {
    const mat = new THREE.MeshStandardMaterial({
      color: c,
      normalMap: m ? m.nor : null,
      roughnessMap: m ? m.rough : null,
      metalness: 0.8,
      roughness: 0.36,
      envMapIntensity: envI,
    });
    if (m && m.nor) mat.normalScale.set(0.32, 0.32);
    return mat;
  };
  paintMats = CAR_PAINT.map((c) => mk(c));
  taxiMats = [mk(0xe8b21a, 1.6), mk(0x2a8a4a, 1.6), mk(0x30343a, 1.6)];
  return { paintMats, taxiMats };
}
const carGlassMat = new THREE.MeshStandardMaterial({ color: 0x081522, metalness: 1, roughness: 0.06, envMapIntensity: 1.9 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x040406, roughness: 0.9 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x070a12, metalness: 0.7, roughness: 0.4 });
const hubMat = neonMat(0x9fdcff, 1.2, 'tcarrim');
const headMat = neonMat(0xe8f4ff, 2.4, 'tcarhead');
const tailMat = neonMat(0xff2038, 2.4, 'tcartail');
const brakeMat = neonMat(0xff5a1a, 1.8, 'tcaramber');
const taxiLampMat = neonMat(0xffd23f, 2.2, 'taxilamp');
const crateMats = [0x6a4a2a, 0x4a3a5a, 0x2a5a4a, 0x7a3a3a].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.2 })
);

function makeTrafficCar(rng) {
  const g = new THREE.Group();
  const wheels = [];
  const { paintMats, taxiMats } = getCarPaint();
  const roll = rng();
  const kind = roll < 0.34 ? 'sedan' : roll < 0.56 ? 'coupe' : roll < 0.78 ? 'van' : roll < 0.9 ? 'truck' : 'taxi';
  const profile = kind === 'taxi' ? CAR_PROFILES.sedan : CAR_PROFILES[kind];
  const bodyMat = kind === 'taxi' ? taxiMats[Math.floor(rng() * taxiMats.length)] : paintMats[Math.floor(rng() * paintMats.length)];

  const add = (parent, material, x, y, z, w, h, d) => {
    const m = new THREE.Mesh(geoBox, material);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  };

  const body = new THREE.Mesh(profile.body, bodyMat);
  g.add(body);

  const gl = profile.glass;
  add(g, carGlassMat, gl.x, gl.y, gl.z, gl.w, gl.h, gl.d);

  add(g, trimMat, 0, 0.24, profile.front - 0.02, profile.halfW * 2 - 0.04, 0.14, 0.24);
  add(g, trimMat, 0, 0.26, profile.rear + 0.02, profile.halfW * 2 - 0.04, 0.14, 0.2);
  add(g, headMat, -profile.halfW * 0.62, profile.headY, profile.front + 0.01, 0.42, 0.07, 0.05);
  add(g, headMat, profile.halfW * 0.62, profile.headY, profile.front + 0.01, 0.42, 0.07, 0.05);
  add(g, tailMat, 0, profile.tailY, profile.rear - 0.01, profile.halfW * 1.5, 0.07, 0.05);
  add(g, brakeMat, 0, 0.4, profile.rear - 0.02, profile.halfW * 0.8, 0.04, 0.04);
  add(g, neonMat(0x00f0ff, 1.5, 'tcarunder'), 0, 0.3, 0, profile.halfW * 2 - 0.2, 0.03, 2.6);

  for (const sx of [-profile.halfW, profile.halfW]) {
    for (const wz of profile.wheelZ) {
      const w = new THREE.Mesh(geoTire, tireMat);
      w.position.set(sx, 0.34, wz);
      w.userData.noMerge = true;
      g.add(w);
      wheels.push(w);
    }
  }

  if (kind === 'taxi') {
    add(g, taxiLampMat, 0, profile.topY + 0.16, -0.1, 0.55, 0.18, 0.26);
  }
  if (profile.truck) {
    const n = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      add(g, crateMats[Math.floor(rng() * crateMats.length)], -0.35 + k * 0.38, 1.06 + (k % 2) * 0.28, -0.65 + (k % 2) * 0.5, 0.5, 0.42, 0.55);
    }
  }
  if (rng() < 0.4) {
    const accent = [0x00f0ff, 0xff2a6d, 0xffb000, 0x39ff88][Math.floor(rng() * 4)];
    add(g, neonMat(accent, 1.9, 'tcaraccent'), 0, profile.topY + 0.02, -0.4, 0.5, 0.05, 0.24);
  }
  mergeStaticChildren(g, null);
  g.traverse((o) => {
    if (o.isMesh && o.material && (o.material.isMeshStandardMaterial || o.material.isMeshPhysicalMaterial)) o.castShadow = true;
  });
  return { group: g, wheels, prefix: kind };
}

/* ---------------- pedestrians ---------------- */

const jackets = [0xff2a6d, 0x00d8ff, 0xffd23f, 0x9d4cff, 0x33ff99, 0xff7a3a, 0xe8e8f0, 0xff4f6d, 0x2f8cff, 0xf2f2ff];
const skins = [0xe8c4a0, 0xc98f6a, 0xf2d7bd, 0xa8754f, 0xd9a27c];
const hairs = [0x101018, 0x2a1a2a, 0xd8d8f0, 0x401828, 0x1a1030, 0xff4f8a, 0x2fd8ff];
const umbrellaColors = [0x8fe8ff, 0xff8ad8, 0xffe28a, 0xb48aff, 0x8affc8];
const visorColors = [0x00f0ff, 0xff2a6d, 0xffd23f, 0x39ff88, 0xb14cff];
const bagColors = [0x1a1a2a, 0x33223a, 0x2a3a2a, 0x40301a];

const jacketMats = new Map();
const skinMats = new Map();
const hairMats = new Map();
const visorMats = new Map();
const bagMats = new Map();
const umbrellaMats = new Map();
const legsMat = new THREE.MeshStandardMaterial({ color: 0x12131f, roughness: 0.8, metalness: 0.1 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0c0c14, roughness: 0.7 });

function getMat(cache, key, make) {
  let m = cache.get(key);
  if (!m) {
    m = make();
    cache.set(key, m);
  }
  return m;
}

function makePedestrian(rng, opts = {}) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const jacket = jackets[Math.floor(rng() * jackets.length)];
  const jacketMat = getMat(jacketMats, jacket, () => {
    const fab = pbr.fabric;
    const mat = new THREE.MeshStandardMaterial({
      color: jacket,
      normalMap: fab ? fab.nor : null,
      roughnessMap: fab ? fab.rough : null,
      roughness: 0.82,
      metalness: 0.12,
      emissive: jacket,
      emissiveIntensity: 0.15,
    });
    if (fab && fab.nor) mat.normalScale.set(0.5, 0.5);
    return mat;
  });
  const skin = skins[Math.floor(rng() * skins.length)];
  const skinMat = getMat(skinMats, skin, () => new THREE.MeshStandardMaterial({ color: skin, roughness: 0.7 }));
  const hair = hairs[Math.floor(rng() * hairs.length)];
  const hairMat = getMat(hairMats, hair, () => new THREE.MeshStandardMaterial({ color: hair, roughness: 0.6 }));
  const jacketTrim = neonMat(jacket, 1.4, 'pedtrim');

  const box = (parent, material, x, y, z, w, h, d) => {
    const m = new THREE.Mesh(geoBox, material);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  };

  const legL = new THREE.Group();
  legL.position.set(-0.11, 0.64, 0);
  box(legL, legsMat, 0, -0.31, 0, 0.15, 0.62, 0.17);
  box(legL, legsMat, 0, -0.59, 0.04, 0.17, 0.1, 0.26);
  inner.add(legL);
  const legR = new THREE.Group();
  legR.position.set(0.11, 0.64, 0);
  box(legR, legsMat, 0, -0.31, 0, 0.15, 0.62, 0.17);
  box(legR, legsMat, 0, -0.59, 0.04, 0.17, 0.1, 0.26);
  inner.add(legR);
  mergeStaticChildren(legL, null);
  mergeStaticChildren(legR, null);

  box(inner, jacketMat, 0, 0.94, 0, 0.46, 0.62, 0.26);
  box(inner, jacketTrim, 0, 1.06, 0.135, 0.42, 0.05, 0.02);
  if (rng() < 0.35) box(inner, jacketMat, 0, 0.68, 0, 0.5, 0.26, 0.3);

  const armL = new THREE.Group();
  armL.position.set(-0.29, 1.16, 0);
  box(armL, jacketMat, 0, -0.25, 0, 0.12, 0.5, 0.15);
  box(armL, skinMat, 0, -0.53, 0, 0.1, 0.1, 0.12);
  inner.add(armL);
  const armR = new THREE.Group();
  armR.position.set(0.29, 1.16, 0);
  box(armR, jacketMat, 0, -0.25, 0, 0.12, 0.5, 0.15);
  box(armR, skinMat, 0, -0.53, 0, 0.1, 0.1, 0.12);
  inner.add(armR);

  const head = new THREE.Mesh(geoSphere, skinMat);
  head.position.set(0, 1.39, 0);
  head.scale.setScalar(0.29);
  inner.add(head);

  const hairStyle = Math.floor(rng() * 4);
  box(inner, hairMat, 0, 1.5, -0.02, 0.31, 0.14, 0.31);
  if (hairStyle === 1) {
    box(inner, hairMat, -0.17, 1.34, -0.06, 0.09, 0.34, 0.1);
    box(inner, hairMat, 0.17, 1.34, -0.06, 0.09, 0.34, 0.1);
  } else if (hairStyle === 2) {
    box(inner, hairMat, 0, 1.38, -0.2, 0.12, 0.36, 0.1);
  } else if (hairStyle === 3) {
    box(inner, hairMat, 0, 1.61, 0, 0.07, 0.16, 0.3);
  }

  if (rng() < 0.55) {
    const vc = visorColors[Math.floor(rng() * visorColors.length)];
    const visorMat = getMat(visorMats, vc, () =>
      new THREE.MeshBasicMaterial({ color: new THREE.Color(vc).multiplyScalar(1.7), fog: true })
    );
    box(inner, visorMat, 0, 1.41, 0.128, 0.26, 0.045, 0.03);
  }

  const hasUmbrella = opts.umbrella !== false && rng() < 0.45;
  if (hasUmbrella) {
    const uc = umbrellaColors[Math.floor(rng() * umbrellaColors.length)];
    const umbrellaMat = getMat(umbrellaMats, uc, () =>
      new THREE.MeshStandardMaterial({
        color: uc,
        emissive: uc,
        emissiveIntensity: 0.38,
        transparent: true,
        opacity: 0.62,
        roughness: 0.3,
        side: THREE.DoubleSide,
      })
    );
    const stick = new THREE.Mesh(geoCyl, shoeMat);
    stick.position.set(0.24, 1.52, 0.02);
    stick.scale.set(0.03, 1.05, 0.03);
    inner.add(stick);
    const canopy = new THREE.Mesh(geoCone, umbrellaMat);
    canopy.position.set(0.24, 2.08, 0.02);
    canopy.scale.set(0.68, 0.25, 0.68);
    inner.add(canopy);
    armR.rotation.z = -0.5;
    armR.rotation.x = -0.25;
  }

  if (rng() < 0.35) {
    const bc = bagColors[Math.floor(rng() * bagColors.length)];
    const bagMat = getMat(bagMats, bc, () => new THREE.MeshStandardMaterial({ color: bc, roughness: 0.7, metalness: 0.1 }));
    box(inner, bagMat, 0, 0.98, -0.22, 0.3, 0.4, 0.16);
  }
  if (rng() < 0.2) {
    const antMat = neonMat(0x00f0ff, 1.6, 'pedant');
    box(inner, antMat, 0.16, 1.58, -0.04, 0.025, 0.18, 0.025);
  }

  inner.scale.setScalar(0.92 + rng() * 0.16);
  mergeStaticChildren(inner, null);
  return { root, inner, legL, legR, armL, armR, hasUmbrella, phase: rng() * 10, freq: 5 + rng() * 2.5 };
}

/* ---------------- paths & AI helpers ---------------- */

function buildPedPath(bi, bj) {
  const local = blockOutline(bi, bj, 1.7, 3);
  const cx = (bi + 0.5) * TILE;
  const cz = (bj + 0.5) * TILE;
  const pts = local.map((p) => [cx + p[0], cz + p[1]]);
  const cum = [0];
  const n = pts.length;
  for (let k = 1; k <= n; k++) {
    const a = pts[k - 1];
    const b = pts[k % n];
    cum.push(cum[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { pts, cum, total: cum[n], n };
}

function samplePath(path, s) {
  const total = path.total;
  const rem = ((s % total) + total) % total;
  const { pts, cum, n } = path;
  for (let k = 0; k < n; k++) {
    const next = cum[k + 1];
    if (rem <= next || k === n - 1) {
      const a = pts[k];
      const b = pts[(k + 1) % n];
      const segLen = Math.max(1e-5, cum[k + 1] - cum[k]);
      const t = Math.min(1, Math.max(0, (rem - cum[k]) / segLen));
      return {
        x: a[0] + (b[0] - a[0]) * t,
        z: a[1] + (b[1] - a[1]) * t,
        dx: (b[0] - a[0]) / segLen,
        dz: (b[1] - a[1]) / segLen,
      };
    }
  }
  return { x: 0, z: 0, dx: 0, dz: 1 };
}

export class Traffic {
  constructor(scene) {
    this.scene = scene;
    this.cars = [];
    this.peds = [];
    this.flyingPeds = [];
    this.carCount = 32;
    this.pedCount = 88;
    for (let i = 0; i < this.carCount; i++) {
      const built = makeTrafficCar(Math.random);
      scene.add(built.group);
      this.cars.push({
        mesh: built.group,
        wheels: built.wheels,
        wheelSpin: Math.random() * 6,
        pos: new THREE.Vector3(),
        axis: 'x',
        line: 0,
        dir: 1,
        targetIdx: 0,
        yaw: 0,
        speed: 10,
        baseSpeed: 10,
        via: [],
      });
    }
    for (let i = 0; i < this.pedCount; i++) {
      const ped = makePedestrian(Math.random);
      scene.add(ped.root);
      this.peds.push({
        ...ped,
        path: null,
        s: 0,
        dir: 1,
        speed: 1.5,
      });
    }
    this.vendors = new Map();
    this.visitors = [];
    this.storeTimer = 0;
    this.city = null;
    for (let i = 0; i < 12; i++) {
      const ped = makePedestrian(Math.random, { umbrella: false });
      ped.root.visible = false;
      scene.add(ped.root);
      this.visitors.push({ ped, pos: new THREE.Vector3(), target: null, state: 'idle', timer: 0, tx: 0, tz: 0, speed: 1.4 });
    }
    this.initialized = false;
  }

  init(playerPos) {
    for (const car of this.cars) this.spawnCar(car, playerPos, true);
    for (const ped of this.peds) this.spawnPed(ped, playerPos);
    this.initialized = true;
  }

  spawnCar(car, playerPos, initial = false) {
    const span = initial ? 130 : 160;
    let placed = false;
    for (let attempt = 0; attempt < 16 && !placed; attempt++) {
      const axis = Math.random() < 0.5 ? 'x' : 'z';
      const dir = Math.random() < 0.5 ? 1 : -1;
      const lineOffset = Math.round((Math.random() * 2 - 1) * 3);
      const along = (Math.random() * 2 - 1) * span;
      if (axis === 'x') {
        const k = Math.round(playerPos.z / TILE) + lineOffset;
        let x = playerPos.x + along;
        if (initial && Math.abs(x - playerPos.x) < 22) x += 40;
        const m = Math.floor(x / TILE);
        if (!edgeOpen(m, k, 2)) continue;
        car.pos.set(x, 0, k * TILE + dir * 2.6);
        car.line = k;
        car.targetIdx = dir > 0 ? m + 1 : Math.ceil(x / TILE) - 1;
        car.yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        const k = Math.round(playerPos.x / TILE) + lineOffset;
        let z = playerPos.z + along;
        if (initial && Math.abs(z - playerPos.z) < 22) z += 40;
        const m = Math.floor(z / TILE);
        if (!edgeOpen(k, m, 0)) continue;
        car.pos.set(k * TILE - dir * 2.6, 0, z);
        car.line = k;
        car.targetIdx = dir > 0 ? m + 1 : Math.ceil(z / TILE) - 1;
        car.yaw = dir > 0 ? 0 : Math.PI;
      }
      car.axis = axis;
      car.dir = dir;
      placed = true;
    }
    if (!placed) {
      car.pos.set(playerPos.x + 80, 0, playerPos.z + 30);
      car.axis = 'x';
      car.line = Math.round(playerPos.z / TILE);
      car.dir = 1;
      car.targetIdx = Math.floor(car.pos.x / TILE) + 1;
      car.yaw = Math.PI / 2;
    }
    car.baseSpeed = 8 + Math.random() * 7;
    car.speed = car.baseSpeed * 0.7;
    car.via = [];
    car.mesh.position.copy(car.pos);
    car.mesh.rotation.y = car.yaw;
  }

  targetPoint(car) {
    if (car.axis === 'x') return [car.targetIdx * TILE, car.line * TILE + car.dir * 2.6];
    return [car.line * TILE - car.dir * 2.6, car.targetIdx * TILE];
  }

  exitLanePoint(ni, nj, armIdx, dist) {
    const arm = ARMS[armIdx];
    return {
      x: ni * TILE + arm.nx * dist - arm.nz * 2.6,
      z: nj * TILE + arm.nz * dist + arm.nx * 2.6,
    };
  }

  applyArm(car, ni, nj, armIdx) {
    const arm = ARMS[armIdx];
    if (arm.nz !== 0) {
      car.axis = 'z';
      car.dir = arm.nz;
      car.line = ni;
      car.targetIdx = nj + arm.nz;
    } else {
      car.axis = 'x';
      car.dir = arm.nx;
      car.line = nj;
      car.targetIdx = ni + arm.nx;
    }
  }

  decideAtNode(car) {
    const ni = car.axis === 'x' ? car.targetIdx : car.line;
    const nj = car.axis === 'x' ? car.line : car.targetIdx;
    const arrivalArm = armIndex(car.axis, -car.dir);
    const info = nodeInfo(ni, nj);

    if (info.type === 'roundabout') {
      const weights = [];
      let totalW = 0;
      for (let a = 0; a < 4; a++) {
        if (a === arrivalArm) continue;
        if (!edgeOpen(ni, nj, a)) continue;
        const w = a === (arrivalArm ^ 1) ? 0.55 : 0.225;
        weights.push({ a, w });
        totalW += w;
      }
      let exitArm = arrivalArm;
      if (weights.length) {
        let pick = Math.random() * totalW;
        for (const c of weights) {
          pick -= c.w;
          if (pick <= 0) {
            exitArm = c.a;
            break;
          }
        }
      }
      const NX = ni * TILE;
      const NZ = nj * TILE;
      const dirIn = ARMS[arrivalArm];
      const exitVec = ARMS[exitArm];
      const a0 = Math.atan2(dirIn.nz, dirIn.nx);
      const a1 = Math.atan2(exitVec.nz, exitVec.nx);
      let delta = a1 - a0;
      while (delta < 0.3) delta += Math.PI * 2;
      const steps = Math.max(2, Math.ceil(delta / 0.5));
      const R = ROUNDABOUT_DRIVE;
      car.via = [];
      for (let s = 1; s <= steps; s++) {
        const ang = a0 + (delta * s) / steps;
        car.via.push({ x: NX + Math.cos(ang) * R, z: NZ + Math.sin(ang) * R });
      }
      this.applyArm(car, ni, nj, exitArm);
      car.via.push(this.exitLanePoint(ni, nj, exitArm, 17));
      return;
    }

    const options = [];
    const straight = arrivalArm ^ 1;
    const backVec = ARMS[arrivalArm];
    const tx = -backVec.nx;
    const tz = -backVec.nz;
    const rx = -tz;
    const rz = tx;
    const findArm = (vx, vz) => ARMS.findIndex((a) => a.nx === vx && a.nz === vz);
    const rightArm = findArm(rx, rz);
    const leftArm = findArm(-rx, -rz);
    const defs = [
      { a: straight, w: 0.55 },
      { a: leftArm, w: 0.2 },
      { a: rightArm, w: 0.18 },
      { a: arrivalArm, w: 0.07 },
    ];
    let totalW = 0;
    for (const d of defs) {
      if (d.a < 0) continue;
      if (d.a !== arrivalArm && !edgeOpen(ni, nj, d.a)) continue;
      options.push(d);
      totalW += d.w;
    }
    if (!options.length) {
      this.applyArm(car, ni, nj, arrivalArm);
      return;
    }
    let pick = Math.random() * totalW;
    let chosen = options[0].a;
    for (const o of options) {
      pick -= o.w;
      if (pick <= 0) {
        chosen = o.a;
        break;
      }
    }
    this.applyArm(car, ni, nj, chosen);
  }

  update(dt, player, time) {
    if (!this.initialized) return;
    const cars = this.cars;
    for (const car of cars) {
      let tx;
      let tz;
      if (car.via.length) {
        tx = car.via[0].x;
        tz = car.via[0].z;
      } else {
        [tx, tz] = this.targetPoint(car);
      }
      let dx = tx - car.pos.x;
      let dz = tz - car.pos.z;
      let dist = Math.hypot(dx, dz);

      const reach = car.via.length ? 2.4 : 3.2;
      if (dist < reach) {
        if (car.via.length) {
          car.via.shift();
          if (!car.via.length) {
            [tx, tz] = this.targetPoint(car);
            dx = tx - car.pos.x;
            dz = tz - car.pos.z;
          } else {
            dx = car.via[0].x - car.pos.x;
            dz = car.via[0].z - car.pos.z;
          }
        } else {
          this.decideAtNode(car);
          if (car.via.length) {
            dx = car.via[0].x - car.pos.x;
            dz = car.via[0].z - car.pos.z;
          } else {
            [tx, tz] = this.targetPoint(car);
            dx = tx - car.pos.x;
            dz = tz - car.pos.z;
          }
        }
        dist = Math.hypot(dx, dz);
      }

      const desiredYaw = Math.atan2(dx, dz);
      let dy = desiredYaw - car.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      car.yaw += THREE.MathUtils.clamp(dy, -4.5 * dt, 4.5 * dt);

      let targetSpeed = car.baseSpeed;
      if (Math.abs(dy) > 0.45 || car.via.length) targetSpeed = Math.min(targetSpeed, 7.5);

      const fx = Math.sin(car.yaw);
      const fz = Math.cos(car.yaw);
      for (const other of cars) {
        if (other === car) continue;
        const ox = other.pos.x - car.pos.x;
        const oz = other.pos.z - car.pos.z;
        const ahead = ox * fx + oz * fz;
        if (ahead > 0.5 && ahead < 9.5) {
          const side = Math.abs(-ox * fz + oz * fx);
          if (side < 2.3) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, other.speed - 0.5));
            if (ahead < 5.2) targetSpeed = Math.min(targetSpeed, Math.max(0, other.speed * 0.5));
          }
        }
      }
      const px = player.pos.x - car.pos.x;
      const pz = player.pos.z - car.pos.z;
      const aheadP = px * fx + pz * fz;
      if (aheadP > 0.5 && aheadP < 11) {
        const sideP = Math.abs(-px * fz + pz * fx);
        if (sideP < 2.6) targetSpeed = Math.min(targetSpeed, aheadP < 6 ? 0 : Math.max(0, Math.abs(player.vf) - 1));
      }

      car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 2.5);
      if (car.speed < 0.02 && targetSpeed === 0) car.speed = 0;

      car.pos.x += Math.sin(car.yaw) * car.speed * dt;
      car.pos.z += Math.cos(car.yaw) * car.speed * dt;
      car.mesh.position.set(car.pos.x, 0, car.pos.z);
      car.mesh.rotation.y = car.yaw;
      car.wheelSpin += (car.speed * dt) / 0.34;
      for (const w of car.wheels) w.rotation.x = car.wheelSpin;

      if (Math.hypot(car.pos.x - player.pos.x, car.pos.z - player.pos.z) > 250) {
        this.spawnCar(car, player.pos);
      }
    }

    const pr = 0.95;
    for (let iter = 0; iter < 2; iter++) {
      const pfx = Math.sin(player.yaw);
      const pfz = Math.cos(player.yaw);
      const poff = 1.18;
      const pcircles = [
        [player.pos.x + pfx * poff, player.pos.z + pfz * poff],
        [player.pos.x - pfx * poff, player.pos.z - pfz * poff],
      ];
      for (const car of cars) {
        const cfx = Math.sin(car.yaw);
        const cfz = Math.cos(car.yaw);
        const coff = 1.18;
        const ccircles = [
          [car.pos.x + cfx * coff, car.pos.z + cfz * coff],
          [car.pos.x - cfx * coff, car.pos.z - cfz * coff],
        ];
        let touched = false;
        for (let a = 0; a < 2; a++) {
          for (let b = 0; b < 2; b++) {
            const dx = pcircles[a][0] - ccircles[b][0];
            const dz = pcircles[a][1] - ccircles[b][1];
            const rr = pr + 0.95;
            const d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr || d2 < 1e-8) continue;
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const nz = dz / d;
            const push = Math.min(rr - d, 1.4);
            player.pos.x += nx * push * 0.8;
            player.pos.z += nz * push * 0.8;
            car.pos.x -= nx * push * 0.2;
            car.pos.z -= nz * push * 0.2;
            pcircles[a][0] += nx * push * 0.8;
            pcircles[a][1] += nz * push * 0.8;
            const cvx = cfx * car.speed;
            const cvz = cfz * car.speed;
            const rvx = player.vx - cvx;
            const rvz = player.vz - cvz;
            const vn = rvx * nx + rvz * nz;
            if (vn < 0) {
              player.vx -= vn * nx * 1.15;
              player.vz -= vn * nz * 1.15;
              player.vx *= 0.82;
              player.vz *= 0.82;
              car.speed *= 0.55;
            }
            touched = true;
          }
        }
        if (touched) {
          car.mesh.position.set(car.pos.x, 0, car.pos.z);
        }
      }
    }

    const playerSpeed = Math.hypot(player.vx, player.vz);
    for (const ped of this.peds) {
      if (!ped.path) continue;
      ped.s = (ped.s + ped.speed * ped.dir * dt + ped.path.total) % ped.path.total;
      const p = samplePath(ped.path, ped.s);
      ped.root.position.set(p.x, 0.25, p.z);
      ped.root.rotation.y = Math.atan2(p.dx * ped.dir, p.dz * ped.dir);
      const step = time * ped.freq + ped.phase;
      const swing = Math.sin(step);
      ped.inner.position.y = Math.abs(swing) * 0.05;
      ped.inner.rotation.z = swing * 0.035;
      ped.inner.rotation.x = 0.05;
      ped.legL.rotation.x = swing * 0.62;
      ped.legR.rotation.x = -swing * 0.62;
      ped.armL.rotation.x = -swing * 0.5;
      if (!ped.hasUmbrella) ped.armR.rotation.x = swing * 0.5;
      if (playerSpeed > 2.6 && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 1.45) {
        ped.path = null;
        this.flyingPeds.push({
          ped,
          vx: player.vx * 0.78 + (Math.random() - 0.5) * 5,
          vy: 3.2 + Math.random() * 3.5 + playerSpeed * 0.12,
          vz: player.vz * 0.78 + (Math.random() - 0.5) * 5,
          spinX: (Math.random() - 0.5) * 11,
          spinZ: (Math.random() - 0.5) * 11,
          y: 0.3,
          life: 4.2,
        });
        player.vx *= 0.96;
        player.vz *= 0.96;
        continue;
      }
      if (Math.hypot(p.x - player.pos.x, p.z - player.pos.z) > 185) {
        this.spawnPed(ped, player.pos);
      }
    }

    this.updateCrowd(dt, player, time);

    for (let i = this.flyingPeds.length - 1; i >= 0; i--) {
      const f = this.flyingPeds[i];
      f.vy -= 20 * dt;
      f.y += f.vy * dt;
      const root = f.ped.root;
      root.position.x += f.vx * dt;
      root.position.z += f.vz * dt;
      f.ped.inner.rotation.x += f.spinX * dt;
      f.ped.inner.rotation.z += f.spinZ * dt;
      if (f.y < 0.18) {
        f.y = 0.18;
        if (f.vy < -1.5) f.vy *= -0.34;
        else f.vy = 0;
        f.vx *= 0.68;
        f.vz *= 0.68;
        f.spinX *= 0.55;
        f.spinZ *= 0.55;
      }
      root.position.y = f.y;
      f.life -= dt;
      if (f.life < 0.6) root.scale.setScalar(Math.max(0.02, f.life / 0.6));
      if (f.life <= 0) {
        root.scale.setScalar(1);
        f.ped.inner.rotation.set(0, 0, 0);
        f.ped.inner.position.set(0, 0, 0);
        this.spawnPed(f.ped, player.pos);
        this.flyingPeds.splice(i, 1);
      }
    }
  }

  updateCrowd(dt, player, time) {
    const city = this.city;
    if (!city || !city.storeSpotsNear) return;
    this.storeTimer -= dt;
    if (this.storeTimer <= 0) {
      this.storeTimer = 0.5;
      const spots = city.storeSpotsNear(player.pos, 100);
      this.spots = spots;
      for (const spot of spots) {
        if (this.vendors.has(spot.key) || this.vendors.size >= 16) continue;
        const ped = makePedestrian(Math.random, { umbrella: false });
        ped.root.position.set(spot.vendorX, spot.vendorY || 0.25, spot.vendorZ);
        ped.root.rotation.y = Math.atan2(spot.faceX, spot.faceZ);
        this.scene.add(ped.root);
        this.vendors.set(spot.key, { ped, spot, phase: Math.random() * 10, kind: spot.type });
      }
      for (const [key, v] of this.vendors) {
        let found = false;
        for (const sp of spots) {
          if (sp.key === key) {
            found = true;
            break;
          }
        }
        if (!found) {
          this.scene.remove(v.ped.root);
          this.vendors.delete(key);
        }
      }
      const localSpots = [];
      for (const sp of spots) {
        if (Math.hypot(sp.frontX - player.pos.x, sp.frontZ - player.pos.z) < 62) localSpots.push(sp);
      }
      const pickList = localSpots.length ? localSpots : spots;
      for (const vis of this.visitors) {
        if (!vis.target && pickList.length) {
          const sp = pickList[Math.floor(Math.random() * pickList.length)];
          const lateral = (Math.random() * 2 - 1) * 12;
          const dist = 12 + Math.random() * 10;
          vis.pos.set(sp.frontX + sp.faceX * dist - sp.faceZ * lateral, 0.25, sp.frontZ + sp.faceZ * dist + sp.faceX * lateral);
          vis.target = sp;
          vis.state = 'toStore';
          vis.tx = sp.frontX;
          vis.tz = sp.frontZ;
          vis.speed = 1.15 + Math.random() * 0.9;
          vis.ped.root.visible = true;
          vis.ped.root.position.copy(vis.pos);
        }
      }
    }
    for (const v of this.vendors.values()) {
      const ped = v.ped;
      const step = time * 3.0 + v.phase;
      if (v.kind === 'ramen' || v.kind === 'takoyaki') {
        ped.armL.rotation.x = -1.0 + Math.sin(step * 1.7) * 0.4;
        ped.armR.rotation.x = -0.9 + Math.sin(step * 1.7 + 1.3) * 0.34;
      } else if (v.kind === 'sushi' || v.kind === 'konbini' || v.kind === 'tech') {
        ped.armL.rotation.x = -0.6 + Math.sin(step * 1.1) * 0.5;
        ped.armR.rotation.x = -0.25 + Math.sin(step * 0.7) * 0.18;
        ped.inner.rotation.y = Math.sin(step * 0.45) * 0.22;
      } else {
        ped.armL.rotation.x = -0.4 + Math.sin(step) * 0.25;
        ped.armR.rotation.x = -0.7 + Math.sin(step * 2.1) * 0.42;
      }
      ped.inner.position.y = Math.abs(Math.sin(step * 0.8)) * 0.028;
    }
    for (const vis of this.visitors) {
      if (!vis.target) continue;
      const ped = vis.ped;
      if (vis.state === 'toStore' || vis.state === 'leaving') {
        const dx = vis.tx - vis.pos.x;
        const dz = vis.tz - vis.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          if (vis.state === 'toStore') {
            vis.state = 'buying';
            vis.timer = 2.2 + Math.random() * 3.4;
            ped.root.rotation.y = Math.atan2(vis.target.faceX, vis.target.faceZ);
          } else {
            vis.target = null;
            ped.root.visible = false;
          }
        } else {
          const ux = dx / dist;
          const uz = dz / dist;
          vis.pos.x += ux * vis.speed * dt;
          vis.pos.z += uz * vis.speed * dt;
          ped.root.position.set(vis.pos.x, 0.25, vis.pos.z);
          ped.root.rotation.y = Math.atan2(ux, uz);
          const sw = Math.sin(time * ped.freq + ped.phase);
          ped.inner.position.y = Math.abs(sw) * 0.05;
          ped.inner.rotation.x = 0.05;
          ped.legL.rotation.x = sw * 0.62;
          ped.legR.rotation.x = -sw * 0.62;
          ped.armL.rotation.x = -sw * 0.5;
          ped.armR.rotation.x = sw * 0.5;
        }
      } else if (vis.state === 'buying') {
        vis.timer -= dt;
        const sw = Math.sin(time * 2.2 + ped.phase);
        ped.armR.rotation.x = -0.9 + sw * 0.28;
        ped.armL.rotation.x = -0.2;
        ped.inner.position.y = 0;
        if (vis.timer <= 0) {
          let ax = vis.target.frontX - player.pos.x;
          let az = vis.target.frontZ - player.pos.z;
          const al = Math.hypot(ax, az) || 1;
          ax /= al;
          az /= al;
          const lat = (Math.random() * 2 - 1) * 8;
          const d = 14 + Math.random() * 9;
          vis.tx = vis.target.frontX + ax * d - az * lat;
          vis.tz = vis.target.frontZ + az * d + ax * lat;
          vis.state = 'leaving';
        }
      }
    }
  }

  spawnPed(ped, playerPos) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 16 + Math.random() * 130;
    const wx = playerPos.x + Math.cos(angle) * dist;
    const wz = playerPos.z + Math.sin(angle) * dist;
    let bi = Math.floor(wx / TILE);
    let bj = Math.floor(wz / TILE);
    if (isRiverCol(bi)) bi += 1;
    ped.root.scale.setScalar(1);
    ped.path = buildPedPath(bi, bj);
    ped.s = Math.random() * ped.path.total;
    ped.dir = Math.random() < 0.5 ? 1 : -1;
    const jogger = Math.random() < 0.2;
    ped.speed = jogger ? 2.4 + Math.random() * 1.0 : 1.0 + Math.random() * 1.0;
    ped.phase = Math.random() * 10;
  }
}
