import * as THREE from 'three';
import {
  signTexture,
  billboardTexture,
  windowsTexture,
  bandTexture,
  finTexture,
  vendingTexture,
  glowTexture,
  streakTexture,
  storefrontTexture,
  gradientWashTexture,
  holoTreeTexture,
  shopInteriorTexture,
} from './textures.js';
import { pbr } from './materials.js';
import { waterMaterial } from './shaders/water.js';
import { lightConeMaterial, getConeGeometry } from './shaders/lightcone.js';
import { mergeStaticChildren } from './merge-utils.js';
import { getSignAtlas } from './shaders/signAtlas.js';
import { roofBeamMaterial, uplightMaterial, spillMaterial, getRoofBeamGeometry, getUplightGeometry, getSpillGeometry } from './shaders/buildingbeams.js';

export const TILE = 60;
export const ROAD_HALF = 7;
export const BLOCK_HALF = 23;
export const DETAIL_RADIUS = 4;
export const STREAM_RADIUS = 7;
export const ROUNDABOUT_RING = 13.5;
export const ROUNDABOUT_DRIVE = 9.8;
const SIDEWALK = 3.6;
const LOT_HALF = BLOCK_HALF - SIDEWALK;
const BUILDING_CUT = 17.7;

export const ARMS = [
  { nx: 0, nz: 1, ry: 0 },
  { nx: 0, nz: -1, ry: Math.PI },
  { nx: 1, nz: 0, ry: Math.PI / 2 },
  { nx: -1, nz: 0, ry: -Math.PI / 2 },
];

export function isRiverCol(i) {
  return ((i % 10) + 10) % 10 === 4;
}

export function armIndex(axis, dir) {
  if (axis === 'x') return dir > 0 ? 2 : 3;
  return dir > 0 ? 0 : 1;
}

const NEON = [0x00f0ff, 0xff2a6d, 0xffb000, 0xb14cff, 0x39ff88, 0xff5e3a, 0x4d8bff, 0xffe066];
const SIGN_WORDS = [
  'ラーメン', '寿司', '居酒屋', 'カラオケ', 'パチンコ', '電脳', '未来', '24時間', '深夜', '酒', '麺', '鮨',
  '焼肉', 'ゲーム', 'ホテル', '薬', 'アニメ', '東京', 'ネオン', 'サイバー', '酒場', '電気', '回転寿司', '深夜食堂',
  '麻雀', '質屋', '喫茶', 'ラーメン', '寿司', '居酒屋', '電脳', 'サイバー', '新宿', '渋谷', 'アキバ', '夜',
];
const STOREFRONT_PALETTE = [0x5fe8ff, 0xff5ab8, 0xffc45a, 0x9a6bff, 0x5affc0];
const WASH_PAIRS = [
  [0x00f0ff, 0xff2a6d],
  [0xff2a6d, 0xffb000],
  [0xb14cff, 0x00f0ff],
  [0x39ff88, 0x00f0ff],
  [0xff6a3a, 0xb14cff],
];
const OBSTACLE_DIMS = {
  ramen: [3.0, 2.6],
  sushi: [5.4, 2.3],
  konbini: [6.2, 2.4],
  vending: [2.5, 1.2],
  billboard: [0.9, 0.7],
};
const BREAK_INFO = {
  ramen: { colors: [0xff6a3a, 0x4d2a17, 0x2a1310, 0xffd23f, 0xffe066], count: 12, y: 1.2 },
  sushi: { colors: [0x35e8ff, 0xffd18a, 0x121a26, 0xff7a59, 0x26e6ff], count: 14, y: 1.5 },
  konbini: { colors: [0x39ff88, 0xd8fff0, 0x2fb8ff, 0x121a26], count: 14, y: 1.6 },
  vending: { colors: [0x00c8ff, 0xff2a6d, 0xffb000, 0x0a0d15], count: 9, y: 1.0 },
  billboard: { colors: [0xff2a8a, 0x0a0d15, 0x2a1a3a, 0x00f0ff], count: 12, y: 3.0 },
};

const CORNER_ORDER = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoPlane = new THREE.PlaneGeometry(1, 1);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
const geoSphere = new THREE.SphereGeometry(0.5, 10, 8);
const geoCone = new THREE.ConeGeometry(1, 1, 8);
const geoRound = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
const geoHex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
const geoOct = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const geoIcosa = new THREE.IcosahedronGeometry(1, 1);
const geoBand = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);

const matCache = new Map();
const spriteCache = new Map();

function mat(key, make) {
  let m = matCache.get(key);
  if (!m) {
    m = make();
    matCache.set(key, m);
  }
  return m;
}

function spriteMat(key, make) {
  let m = spriteCache.get(key);
  if (!m) {
    m = make();
    spriteCache.set(key, m);
  }
  return m;
}

export const glowUniforms = {
  uMap: { value: glowTexture() },
  uScale: { value: 1000 },
  uFogDensity: { value: 0.0055 },
};

const glowMat = new THREE.ShaderMaterial({
  uniforms: glowUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute float aSize;
    attribute vec4 aColor;
    uniform float uScale;
    uniform float uFogDensity;
    varying vec4 vColor;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(aSize * uScale / max(1.0, -mv.z), 1.0, 900.0);
      gl_Position = projectionMatrix * mv;
      float f = exp(-uFogDensity * uFogDensity * mv.z * mv.z);
      vColor = vec4(aColor.rgb, aColor.a * f);
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    varying vec4 vColor;
    void main() {
      vec4 t = texture2D(uMap, gl_PointCoord);
      gl_FragColor = vec4(vColor.rgb, vColor.a * t.a);
    }
  `,
});

export function neonMat(color, boost = 2.4, key = '') {
  return mat(`neon:${color}:${boost}:${key}`, () =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(boost * 0.72), fog: true })
  );
}

function neonBandMat(color, boost = 1.8) {
  return mat(`neonband:${color}:${boost}`, () =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(boost * 0.72),
      side: THREE.DoubleSide,
      fog: true,
    })
  );
}

function interiorMat(variant) {
  return mat('interior:' + variant, () =>
    new THREE.MeshBasicMaterial({
      map: shopInteriorTexture(variant),
      color: new THREE.Color(0.56, 0.56, 0.56),
      fog: true,
    })
  );
}
function matAwning(color) {
  return mat('awning:' + color, () => {
    if (pbr.fabric) {
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.2),
        map: pbr.fabric.diff,
        normalMap: pbr.fabric.nor,
        roughnessMap: pbr.fabric.rough,
        roughness: 0.82,
        metalness: 0.06,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.2,
        side: THREE.DoubleSide,
      });
    }
    return new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide });
  });
}

const matSidewalk = () =>
  mat('sidewalk', () => pbr.pavement || new THREE.MeshStandardMaterial({ color: 0x151824, roughness: 0.78, metalness: 0.2, envMapIntensity: 0.6 }));
const matPark = () =>
  mat('park', () =>
    pbr.panelA
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x2c5c54),
          map: pbr.panelA.diff,
          normalMap: pbr.panelA.nor,
          roughnessMap: pbr.panelA.rough,
          aoMap: pbr.panelA.ao,
          roughness: 0.72,
          metalness: 0.55,
          envMapIntensity: 1.15,
        })
      : new THREE.MeshStandardMaterial({ color: 0x08170f, roughness: 0.85, metalness: 0.05 })
  );
const matDark = () =>
  mat('dark', () => pbr.darkMetal || new THREE.MeshStandardMaterial({ color: 0x0a0d15, roughness: 0.45, metalness: 0.75, envMapIntensity: 0.8 }));
const matWood = () =>
  mat('wood', () =>
    pbr.metalPlain
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(0xc08a58),
          map: pbr.metalPlain.diff,
          normalMap: pbr.metalPlain.nor,
          roughnessMap: pbr.metalPlain.rough,
          metalnessMap: pbr.metalPlain.metal || null,
          roughness: 0.6,
          metalness: 0.78,
          envMapIntensity: 1.45,
        })
      : new THREE.MeshStandardMaterial({ color: 0x4d2a17, roughness: 0.75, metalness: 0.08 })
  );
const matRoof = () =>
  mat('roof', () =>
    pbr.metal
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x3d4658),
          map: pbr.metal.diff,
          normalMap: pbr.metal.nor,
          roughnessMap: pbr.metal.rough,
          metalnessMap: pbr.metal.metal || null,
          roughness: 0.55,
          metalness: 0.9,
          envMapIntensity: 1.7,
        })
      : new THREE.MeshStandardMaterial({ color: 0x2a1310, roughness: 0.65, metalness: 0.25 })
  );
const matShopBody = () =>
  mat('shopbody', () =>
    pbr.panelA
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x9aa6c8),
          map: pbr.panelA.diff,
          normalMap: pbr.panelA.nor,
          roughnessMap: pbr.panelA.rough,
          aoMap: pbr.panelA.ao,
          roughness: 0.62,
          metalness: 0.72,
          envMapIntensity: 1.55,
        })
      : new THREE.MeshStandardMaterial({ color: 0x121a26, roughness: 0.42, metalness: 0.55, envMapIntensity: 0.9 })
  );
const matNoren = () =>
  mat('noren', () =>
    pbr.fabric
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x2f4aa0),
          map: pbr.fabric.diff,
          normalMap: pbr.fabric.nor,
          roughnessMap: pbr.fabric.rough,
          emissive: new THREE.Color(0x143270),
          emissiveIntensity: 0.35,
          roughness: 0.9,
          metalness: 0.05,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({ color: 0x1b2350, roughness: 0.9, side: THREE.DoubleSide })
  );
const matRice = () =>
  mat('rice', () => new THREE.MeshStandardMaterial({ color: 0xf2f2e8, emissive: 0x888878, emissiveIntensity: 0.4, roughness: 0.5 }));
const matSalmon = () =>
  mat('salmon', () => new THREE.MeshStandardMaterial({ color: 0xff7a59, emissive: 0xff4a2a, emissiveIntensity: 0.5, roughness: 0.5 }));
const matTuna = () =>
  mat('tuna', () => new THREE.MeshStandardMaterial({ color: 0xc2283a, emissive: 0x8a1020, emissiveIntensity: 0.5, roughness: 0.5 }));
const matTorii = () =>
  mat('torii', () => {
    const surf = pbr.metalPlain || pbr.metal;
    if (surf) {
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(0xff5a45),
        map: surf.diff,
        normalMap: surf.nor,
        roughnessMap: surf.rough,
        metalnessMap: surf.metal || null,
        emissive: 0xff2a1a,
        emissiveIntensity: 0.36,
        roughness: 0.42,
        metalness: 0.9,
        envMapIntensity: 1.7,
      });
    }
    return new THREE.MeshStandardMaterial({ color: 0xd82f2a, emissive: 0xff2a1a, emissiveIntensity: 0.55, roughness: 0.5, metalness: 0.2 });
  });
const matTreeTrunk = () =>
  mat('tree', () =>
    pbr.metal
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x3d4d60),
          map: pbr.metal.diff,
          normalMap: pbr.metal.nor,
          roughnessMap: pbr.metal.rough,
          metalnessMap: pbr.metal.metal || null,
          roughness: 0.5,
          metalness: 0.92,
          envMapIntensity: 1.8,
        })
      : new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.8, metalness: 0.1 })
  );
function holoTreeMat(color) {
  return mat('holotree:' + color, () => {
    const tex = holoTreeTexture();
    const c = new THREE.Color(color);
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      color: c.clone().multiplyScalar(0.6),
      emissive: c,
      emissiveIntensity: 1.75,
      roughness: 0.32,
      metalness: 0.45,
      transparent: true,
      opacity: 0.97,
      envMapIntensity: 1.35,
    });
  });
}
const matSignalOff = () =>
  mat('sigoff', () => new THREE.MeshBasicMaterial({ color: 0x1a1016 }));
const matSignalRed = () => neonMat(0xff2040, 2.8);
const matSignalGreen = () => neonMat(0x22ff88, 2.8);
const matSignalAmber = () =>
  mat('sigamber', () => new THREE.MeshBasicMaterial({ color: 0x4a3210 }));
const matDash = () =>
  mat('dash', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.78, 0.5), fog: true }));
const matCross = () =>
  mat('cross', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.82, 0.86, 0.92), fog: true }));
const matWater = () => waterMaterial;
const matCrate = (c) =>
  mat('crate:' + c, () => {
    const surf = pbr.metalBlue || pbr.metal;
    if (surf) {
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.3),
        map: surf.diff,
        normalMap: surf.nor,
        roughnessMap: surf.rough,
        roughness: 0.52,
        metalness: 0.82,
        envMapIntensity: 1.55,
      });
    }
    return new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.2 });
  });

const BUILDING_TINTS = [
  0x7fa6d8, 0x9a7fd8, 0x62b8c0, 0xc87aa8, 0x7288d0, 0x9d78cc, 0xc87a8e, 0x66bca8,
  0x8f9fd8, 0x8a70c8, 0x6aa8c8, 0xb884a8, 0x7f9ad8, 0xb87a9f, 0x6cb2b4, 0x9892c8,
];
export const BUILDING_MATS = [];

function surfaceFor(v) {
  if (v % 3 === 0 && pbr.panelA) return pbr.panelA;
  if (v % 3 === 1 && pbr.panelB) return pbr.panelB;
  if (v % 3 === 2 && pbr.metalBlue) return pbr.metalBlue;
  return pbr.panelA || pbr.panelB || pbr.metalBlue || null;
}

function buildingMat(tint, tex, intensity, v) {
  const surf = surfaceFor(v);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tint),
    map: surf ? surf.diff : null,
    normalMap: surf ? surf.nor : null,
    aoMap: surf && surf.ao ? surf.ao : null,
    aoMapIntensity: 0.75,
    roughnessMap: surf ? surf.rough : null,
    roughness: 0.58,
    metalness: 0.68,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: intensity,
    envMapIntensity: 1.55,
  });
  if (surf && surf.nor) mat.normalScale.set(0.95, 0.95);
  return mat;
}

export function initBuildingMaterials() {
  if (BUILDING_MATS.length) return;
  for (let v = 0; v < 8; v++) BUILDING_MATS.push(buildingMat(BUILDING_TINTS[v], windowsTexture(v), 0.72 + (v % 3) * 0.07, v));
  for (let v = 0; v < 4; v++) BUILDING_MATS.push(buildingMat(BUILDING_TINTS[8 + v], bandTexture(v), 0.66 + (v % 2) * 0.08, v + 1));
  for (let v = 0; v < 4; v++) BUILDING_MATS.push(buildingMat(BUILDING_TINTS[12 + v], finTexture(v), 0.68 + (v % 2) * 0.08, v + 2));
}

let signAtlasReady = null;
function signAtlasMat() {
  return mat('signatlas', () => {
    signAtlasReady = getSignAtlas([...new Set([...SIGN_WORDS, 'コンビニ 24時間', '神社'])]);
    return new THREE.MeshBasicMaterial({
      map: signAtlasReady.texture,
      vertexColors: true,
      color: new THREE.Color(1.35, 1.35, 1.35),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: true,
    });
  });
}

const signGeoCache = new Map();
function signGeometry(word, color, vertical) {
  const key = `${word}|${color}|${vertical}`;
  let g = signGeoCache.get(key);
  if (!g) {
    signAtlasMat();
    const rect = signAtlasReady.map.get(`${word}|${vertical}`) || signAtlasReady.map.values().next().value;
    const [u0, v0, u1, v1] = rect;
    g = new THREE.BufferGeometry();
    const pos = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
    const uv = new Float32Array([u0, v0, u1, v0, u1, v1, u0, v1]);
    const c = new THREE.Color(color).multiplyScalar(1.5);
    const col = new Float32Array([c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    signGeoCache.set(key, g);
  }
  return g;
}

function addSign(parent, word, color, vertical, x, y, z, w, h, ry = 0) {
  const m = new THREE.Mesh(signGeometry(word, color, vertical), signAtlasMat());
  m.position.set(x, y, z);
  m.scale.set(w, h, 1);
  if (ry) m.rotation.y = ry;
  parent.add(m);
  return m;
}

function storefrontMat(color) {
  return mat(`storefront:${color}`, () =>
    new THREE.MeshBasicMaterial({
      map: storefrontTexture(color),
      color: new THREE.Color(1.15, 1.15, 1.15),
      fog: true,
    })
  );
}

function streakMat(color, opacity) {
  return mat(`streak:${color}:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      map: streakTexture(),
      color: new THREE.Color(color).multiplyScalar(1.7),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    })
  );
}

function washMat(c1, c2, opacity) {
  return mat(`wash:${c1}:${c2}:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      map: gradientWashTexture(c1, c2),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    })
  );
}

function box(parent, material, x, y, z, w, h, d, ry = 0) {
  const m = new THREE.Mesh(geoBox, material);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  if (ry) m.rotation.y = ry;
  parent.add(m);
  return m;
}

function plane(parent, material, x, y, z, w, h, ry = 0) {
  const m = new THREE.Mesh(geoPlane, material);
  m.position.set(x, y, z);
  m.scale.set(w, h, 1);
  if (ry) m.rotation.y = ry;
  parent.add(m);
  return m;
}

function cyl(parent, material, x, y, z, r, h) {
  const m = new THREE.Mesh(geoCyl, material);
  m.position.set(x, y, z);
  m.scale.set(r * 2, h, r * 2);
  parent.add(m);
  return m;
}

function sph(parent, material, x, y, z, r) {
  const m = new THREE.Mesh(geoSphere, material);
  m.position.set(x, y, z);
  m.scale.setScalar(r * 2);
  parent.add(m);
  return m;
}

function addGlow(rec, parent, color, x, y, z, size, opacity = 0.4) {
  const c = new THREE.Color(color);
  let wx = x;
  let wy = y;
  let wz = z;
  if (parent !== rec.group) {
    const ry = parent.rotation.y;
    const cs = Math.cos(ry);
    const sn = Math.sin(ry);
    wx = parent.position.x + x * cs + z * sn;
    wy = parent.position.y + y;
    wz = parent.position.z - x * sn + z * cs;
  }
  rec.glows.push({
    x: wx,
    y: wy,
    z: wz,
    size,
    r: c.r * 1.15,
    g: c.g * 1.15,
    b: c.b * 1.15,
    a: Math.min(1, opacity * 0.8),
  });
}

function finalizeGlows(rec, parent) {
  if (!rec.glows || !rec.glows.length) return;
  const n = rec.glows.length;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 4);
  const size = new Float32Array(n);
  rec.glows.forEach((gp, i) => {
    pos[i * 3] = gp.x;
    pos[i * 3 + 1] = gp.y;
    pos[i * 3 + 2] = gp.z;
    col[i * 4] = gp.r;
    col[i * 4 + 1] = gp.g;
    col[i * 4 + 2] = gp.b;
    col[i * 4 + 3] = gp.a;
    size[i] = gp.size;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const pts = new THREE.Points(geo, glowMat);
  geo.computeBoundingSphere();
  pts.frustumCulled = true;
  parent.add(pts);
  rec.glows = null;
}

function addStreak(parent, color, x, z, y, dirX, dirZ, len = 10, width = 2.6, opacity = 0.22) {
  const m = new THREE.Mesh(geoPlane, streakMat(color, +(opacity * 1.2).toFixed(3)));
  m.rotation.order = 'YXZ';
  m.rotation.y = Math.atan2(-dirX, -dirZ);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x + dirX * (len / 2), y, z + dirZ * (len / 2));
  m.scale.set(width, len, 1);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

function addWash(parent, c1, c2, x, z, dirX, dirZ, len, width, opacity) {
  const m = new THREE.Mesh(geoPlane, washMat(c1, c2, +(opacity * 1.55).toFixed(2)));
  m.rotation.order = 'YXZ';
  m.rotation.y = Math.atan2(-dirX, -dirZ);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.046, z);
  m.scale.set(width, len, 1);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

function sidePos(sideIdx, d, t) {
  const s = ARMS[sideIdx];
  return { x: s.nx * d + s.nz * t, z: s.nz * d - s.nx * t };
}

function hash2(i, j) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = h ^ (h >>> 13);
  h = Math.imul(h, 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rawNodeCache = new Map();
function rawNode(ni, nj) {
  const key = `${ni},${nj}`;
  let info = rawNodeCache.get(key);
  if (!info) {
    if (isRiverCol(ni) || isRiverCol(ni - 1)) {
      info = { type: 'four', blocked: -1 };
    } else {
      const h = hash2(ni * 7 + 1013, nj * 11 + 2027);
      const r = h / 4294967296;
      const type = r < 0.07 ? 'roundabout' : r < 0.18 ? 't' : 'four';
      info = { type, blocked: type === 't' ? (h >>> 8) & 3 : -1 };
    }
    rawNodeCache.set(key, info);
  }
  return info;
}

const nodeCache = new Map();
export function nodeInfo(ni, nj) {
  const key = `${ni},${nj}`;
  let info = nodeCache.get(key);
  if (info) return info;
  const raw = rawNode(ni, nj);
  info = raw;
  if (raw.type === 't') {
    const arm = ARMS[raw.blocked];
    const nb = rawNode(ni + arm.nx, nj + arm.nz);
    if (nb.type === 't' && nb.blocked === (raw.blocked ^ 1)) info = { type: 'four', blocked: -1 };
  }
  nodeCache.set(key, info);
  return info;
}

export function edgeOpen(ni, nj, armIdx) {
  if (nodeInfo(ni, nj).blocked === armIdx) return false;
  const arm = ARMS[armIdx];
  if (nodeInfo(ni + arm.nx, nj + arm.nz).blocked === (armIdx ^ 1)) return false;
  return true;
}

function cornerQ(inset) {
  const R = ROUNDABOUT_RING + inset;
  const dx = 30 - (BLOCK_HALF - inset);
  return 30 - Math.sqrt(Math.max(0, R * R - dx * dx));
}

export function blockOutline(i, j, inset = 0, arcSteps = 6) {
  const h = BLOCK_HALF - inset;
  const q = cornerQ(inset);
  const R = ROUNDABOUT_RING + inset;
  const pts = [];
  for (const [sx, sz] of CORNER_ORDER) {
    const ni = i + (sx > 0 ? 1 : 0);
    const nj = j + (sz > 0 ? 1 : 0);
    if (nodeInfo(ni, nj).type !== 'roundabout') {
      pts.push([sx * h, sz * h]);
      continue;
    }
    const horizontalIn = sx * sz < 0;
    const entry = horizontalIn ? [sx * q, sz * h] : [sx * h, sz * q];
    const exit = horizontalIn ? [sx * h, sz * q] : [sx * q, sz * h];
    const cx = sx * 30;
    const cz = sz * 30;
    const a1 = Math.atan2(entry[1] - cz, entry[0] - cx);
    const a2 = Math.atan2(exit[1] - cz, exit[0] - cx);
    let d = a2 - a1;
    while (d > 0) d -= Math.PI * 2;
    while (d < -Math.PI * 2) d += Math.PI * 2;
    if (Math.abs(d) < 1e-4) d = -Math.PI / 4;
    for (let s = 0; s <= arcSteps; s++) {
      const ang = a1 + (d * s) / arcSteps;
      pts.push([cx + Math.cos(ang) * R, cz + Math.sin(ang) * R]);
    }
  }
  return pts;
}

function blockRoundCuts(i, j) {
  const cuts = [];
  for (const [sx, sz] of CORNER_ORDER) {
    const ni = i + (sx > 0 ? 1 : 0);
    const nj = j + (sz > 0 ? 1 : 0);
    if (nodeInfo(ni, nj).type === 'roundabout') cuts.push({ x: sx * 30, z: sz * 30 });
  }
  return cuts;
}

function fitRect(x0, x1, z0, z1, cuts) {
  if (!cuts.length) return { x0, x1, z0, z1 };
  for (let iter = 0; iter < 4; iter++) {
    let changed = false;
    for (const c of cuts) {
      const nx = Math.min(Math.max(c.x, x0), x1);
      const nz = Math.min(Math.max(c.z, z0), z1);
      const dist = Math.hypot(nx - c.x, nz - c.z);
      if (dist < BUILDING_CUT) {
        const push = BUILDING_CUT - dist + 0.3;
        if (c.x > (x0 + x1) / 2) x1 -= push;
        else x0 += push;
        if (c.z > (z0 + z1) / 2) z1 -= push;
        else z0 += push;
        changed = true;
      }
    }
    if (!changed) break;
    if (x1 - x0 < 5 || z1 - z0 < 5) return null;
  }
  if (x1 - x0 < 5 || z1 - z0 < 5) return null;
  return { x0, x1, z0, z1 };
}

function circleFits(px, pz, r, cuts) {
  for (const c of cuts) {
    if (Math.hypot(px - c.x, pz - c.z) < BUILDING_CUT + r) return false;
  }
  return true;
}

function addMarker(rec, g, color) {
  rec.markers.push({ x: g.position.x, z: g.position.z, color });
}

/* ---------------- street props ---------------- */

function buildRamen(rec, g, rng) {
  box(g, matWood(), 0, 0.6, -0.1, 2.5, 1.15, 1.0);
  box(g, matDark(), 0, 0.1, -0.1, 2.7, 0.2, 1.2);
  box(g, matRoof(), 0, 2.08, -0.15, 3.1, 0.14, 1.8);
  for (const sx of [-1.38, 1.38]) for (const sz of [-0.85, 0.55]) box(g, matWood(), sx, 1.3, sz, 0.09, 1.6, 0.09);
  addSign(g, 'ラーメン', 0xff6a3a, false, 0, 2.46, 0.76, 2.1, 0.62, 0);
  addGlow(rec, g, 0xff6a3a, 0, 2.46, 0.85, 3.2, 0.32);
  for (const lx of [-0.78, 0, 0.78]) {
    sph(g, neonMat(0xff3a1c, 2.5), lx, 1.62, 0.58, 0.16);
    addGlow(rec, g, 0xff4a2a, lx, 1.62, 0.64, 1.15, 0.5);
  }
  for (let k = 0; k < 4; k++) plane(g, matNoren(), -0.66 + k * 0.44, 1.3, 0.44, 0.36, 0.55, 0);
  for (const sx of [-0.8, 0, 0.8]) cyl(g, matDark(), sx, 0.22, 1.05, 0.17, 0.44);

  const steamMat = spriteMat('steam', () =>
    new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xd8e4ff,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const puffs = [];
  for (let k = 0; k < 4; k++) {
    const sp = new THREE.Sprite(steamMat);
    g.add(sp);
    puffs.push({ sp, phase: rng(), speed: 0.35 + rng() * 0.3, x: 0.5 + rng() * 0.4 });
  }
  rec.anim.push((t) => {
    for (const p of puffs) {
      const f = (t * p.speed + p.phase) % 1;
      p.sp.position.set(p.x + Math.sin((t + p.phase * 5) * 1.7) * 0.12, 1.6 + f * 2.2, 0.2);
      p.sp.scale.setScalar(0.4 + f * 1.1);
    }
  });

  addStreak(g, 0xff6a3a, 0, 2.0, -0.22, 0, 1, 10, 2.8, 0.22);
  const spill = new THREE.Mesh(getSpillGeometry(), spillMaterial(0xff6a3a));
  spill.position.set(0, 1.05, 0.9);
  spill.rotation.x = 0.05;
  g.add(spill);
  addMarker(rec, g, 0xff6a3a);
}

function buildSushi(rec, g, rng) {
  box(g, matShopBody(), 0, 1.55, -0.35, 5.2, 3.1, 1.7);
  box(g, matDark(), 0, 0.12, -0.35, 5.4, 0.24, 1.9);
  plane(g, neonMat(0xffd18a, 1.05, 'window'), 0, 1.45, 0.52, 4.4, 1.5, 0);
  box(g, neonMat(0x26e6ff, 1.7, 'belt'), 0, 0.82, 0.6, 4.4, 0.1, 0.24);
  for (let k = 0; k < 8; k++) {
    const px = -1.89 + k * 0.54;
    cyl(g, matRice(), px, 0.92, 0.66, 0.13, 0.06);
    cyl(g, k % 3 === 0 ? neonMat(0xffc24d, 1.1, 'egg') : k % 3 === 1 ? matSalmon() : matTuna(), px, 0.97, 0.66, 0.085, 0.05);
  }
  addSign(g, '回転寿司', 0x35e8ff, false, 0, 2.68, 0.56, 3.8, 0.9, 0);
  addGlow(rec, g, 0x35e8ff, 0, 2.68, 0.7, 4.6, 0.3);
  for (const lx of [-2.32, 2.32]) {
    sph(g, neonMat(0xfff0c8, 2.2, 'lantern'), lx, 2.5, 0.55, 0.16);
    addGlow(rec, g, 0xfff0c8, lx, 2.5, 0.6, 1.1, 0.4);
  }
  addStreak(g, 0x35e8ff, 0, 1.6, -0.22, 0, 1, 11, 3.0, 0.2);
  const spill = new THREE.Mesh(getSpillGeometry(), spillMaterial(0x35e8ff));
  spill.position.set(0, 1.1, 0.85);
  spill.rotation.x = 0.05;
  g.add(spill);
  addMarker(rec, g, 0x35e8ff);
}

function buildKonbini(rec, g, rng) {
  box(g, matShopBody(), 0, 1.6, -0.35, 6.0, 3.2, 1.7);
  box(g, matDark(), 0, 0.12, -0.35, 6.2, 0.24, 1.9);
  plane(g, neonMat(0xd8fff0, 1.1, 'konbini'), 0, 1.15, 0.52, 5.2, 1.4, 0);
  const stripes = [0x2fe08a, 0xf2f2ff, 0x2fb8ff];
  for (let k = 0; k < 3; k++) box(g, neonMat(stripes[k], 1.5, 'stripe'), -1.9 + k * 1.9, 2.02, 0.6, 1.85, 0.16, 0.1);
  addSign(g, 'コンビニ 24時間', 0x39ff88, false, 0, 2.66, 0.56, 4.8, 1.2, 0);
  addGlow(rec, g, 0x39ff88, 0, 2.66, 0.7, 5.2, 0.28);
  addStreak(g, 0xbfffe0, 0, 1.6, -0.22, 0, 1, 11, 4.0, 0.16);
  const spill = new THREE.Mesh(getSpillGeometry(), spillMaterial(0x39ff88));
  spill.position.set(0, 1.35, 0.8);
  spill.scale.set(1.25, 1, 1.05);
  spill.rotation.x = 0.04;
  g.add(spill);
  addMarker(rec, g, 0x39ff88);
}

function buildVending(rec, g, rng) {
  const colors = [0x00c8ff, 0xff2a6d, 0xffb000];
  for (let k = 0; k < 2; k++) {
    const vx = -0.55 + k * 1.1;
    const theme = Math.floor(rng() * 3);
    box(g, matDark(), vx, 1.0, -0.1, 0.95, 1.95, 0.72);
    const vm = mat(`vend:${theme}`, () =>
      new THREE.MeshBasicMaterial({
        map: vendingTexture(theme),
        color: new THREE.Color(1.5, 1.5, 1.5),
        fog: true,
      })
    );
    plane(g, vm, vx, 1.05, 0.27, 0.86, 1.72, 0);
    addGlow(rec, g, colors[theme], vx, 1.1, 0.4, 2.4, 0.38);
  }
  addStreak(g, 0x66c8ff, 0, 1.1, -0.22, 0, 1, 8, 2.4, 0.16);
  addMarker(rec, g, 0x4da6ff);
}

function buildTorii(rec, g, rng) {
  for (const sx of [-1.6, 1.6]) {
    box(g, matTorii(), sx, 2.1, 0, 0.34, 4.2, 0.34);
    box(g, matDark(), sx, 0.15, 0, 0.55, 0.3, 0.55);
  }
  box(g, matTorii(), 0, 4.15, 0, 4.5, 0.32, 0.48);
  box(g, matDark(), 0, 4.38, 0, 4.9, 0.16, 0.7);
  box(g, matTorii(), 0, 3.4, 0, 3.7, 0.24, 0.34);
  addSign(g, '神社', 0xffd166, false, 0, 3.78, 0.2, 1.1, 0.42, 0);
  addGlow(rec, g, 0xff3b30, 0, 4.1, 0, 6.5, 0.22);
  addStreak(g, 0xff3b30, 0, 1.0, -0.22, 0, 1, 9, 3.2, 0.18);
  addMarker(rec, g, 0xff3b30);
}

function buildBillboard(rec, g, rng) {
  box(g, matDark(), 0, 0.75, -0.1, 0.45, 1.5, 0.45);
  box(g, matDark(), 0, 1.6, -0.1, 3.6, 0.18, 0.3);
  box(g, matDark(), 0, 4.35, -0.15, 4.6, 5.6, 0.16);
  const idx = Math.floor(rng() * 6);
  const bm = new THREE.MeshBasicMaterial({
    map: billboardTexture(idx),
    color: new THREE.Color(1.05, 1.05, 1.05),
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    fog: true,
  });
  plane(g, bm, 0, 4.35, 0.02, 4.4, 5.5, 0);
  rec.anim.push((t) => {
    bm.opacity = 0.86 + 0.14 * Math.sin(t * 6 + idx * 2) - (Math.sin(t * 37 + idx) > 0.95 ? 0.35 : 0);
  });
  addGlow(rec, g, 0xff2a8a, 0, 4.4, 0.3, 8.5, 0.18);
  addStreak(g, 0xff2a8a, 0, 1.4, -0.22, 0, 1, 12, 4.2, 0.18);
  addMarker(rec, g, 0xff2a8a);
}

const PROP_BUILDERS = {
  ramen: buildRamen,
  sushi: buildSushi,
  konbini: buildKonbini,
  vending: buildVending,
  torii: buildTorii,
  billboard: buildBillboard,
};

/* ---------------- buildings ---------------- */

function addSkybridges(rec, g, rng, parts) {
  for (let a = 0; a < parts.length; a++) {
    for (let b = a + 1; b < parts.length; b++) {
      const p = parts[a];
      const q = parts[b];
      if (p.h < 14 || q.h < 14 || rng() > 0.6) continue;
      const y = 0.25 + Math.min(p.h, q.h) * (0.45 + rng() * 0.25);
      const zOverlap = Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0);
      const xOverlap = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0);
      if (zOverlap > 2) {
        const gap = Math.max(q.x0 - p.x1, p.x0 - q.x1);
        if (gap > 0.2 && gap < 9) {
          const midX = gap === q.x0 - p.x1 ? (p.x1 + q.x0) / 2 : (q.x1 + p.x0) / 2;
          const midZ = (Math.max(p.z0, q.z0) + Math.min(p.z1, q.z1)) / 2;
          box(g, BUILDING_MATS[(p.matIdx + 2) % BUILDING_MATS.length], midX, y, midZ, gap + 2.2, 2.4, 2.6);
          box(g, neonMat(NEON[Math.floor(rng() * NEON.length)], 1.7, 'band'), midX, y + 1.25, midZ, gap + 2.3, 0.14, 2.7);
        }
      } else if (xOverlap > 2) {
        const gap = Math.max(q.z0 - p.z1, p.z0 - q.z1);
        if (gap > 0.2 && gap < 9) {
          const midZ = gap === q.z0 - p.z1 ? (p.z1 + q.z0) / 2 : (q.z1 + p.z0) / 2;
          const midX = (Math.max(p.x0, q.x0) + Math.min(p.x1, q.x1)) / 2;
          box(g, BUILDING_MATS[(p.matIdx + 2) % BUILDING_MATS.length], midX, y, midZ, 2.6, 2.4, gap + 2.2);
          box(g, neonMat(NEON[Math.floor(rng() * NEON.length)], 1.7, 'band'), midX, y + 1.25, midZ, 2.7, 0.14, gap + 2.3);
        }
      }
    }
  }
}

function prismGeometry(points, height) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = nor.getX(i);
    const ny = nor.getY(i);
    const nz = nor.getZ(i);
    if (Math.abs(ny) > 0.5) uv.setXY(i, x * 0.03, z * 0.03);
    else if (Math.abs(nx) > Math.abs(nz)) uv.setXY(i, z * 0.03, y * 0.012);
    else uv.setXY(i, x * 0.03, y * 0.012);
  }
  uv.needsUpdate = true;
  return geo;
}

function addPrism(rec, g, material, px, pz, baseY, height, points) {
  const geo = prismGeometry(points, height);
  rec.geos.push(geo);
  const m = new THREE.Mesh(geo, material);
  m.position.set(px, baseY, pz);
  g.add(m);
  return m;
}

function addPrismBand(rec, g, material, px, pz, y, height, points, scale = 1.02) {
  const geo = prismGeometry(points.map(([x, z]) => [x * scale, z * scale]), height);
  rec.geos.push(geo);
  const m = new THREE.Mesh(geo, material);
  m.position.set(px, y, pz);
  g.add(m);
  return m;
}

function decorateTower(rec, g, rng, x, z, w, d, h, baseY, rect) {
  const bands = 1 + Math.floor(rng() * 2);
  for (let k = 0; k < bands; k++) {
    const bc = NEON[Math.floor(rng() * NEON.length)];
    const by = baseY + h * (0.3 + rng() * 0.55);
    box(g, neonMat(bc, 1.7, 'band'), x, by, z, w + 0.14, 0.16, d + 0.14);
  }
  if (rng() < 0.55) {
    const ec = NEON[Math.floor(rng() * NEON.length)];
    const cs = rng() < 0.5 ? -1 : 1;
    box(g, neonMat(ec, 1.9, 'edge'), x + cs * (w / 2 - 0.04), baseY + h / 2, z + (rng() < 0.5 ? -1 : 1) * (d / 2 + 0.02), 0.11, h * 0.94, 0.11);
  }
  if (h > 45 && rng() < 0.75) {
    const cc = NEON[Math.floor(rng() * NEON.length)];
    box(g, neonMat(cc, 1.9, 'crown'), x, baseY + h - 0.45, z, w * 0.86, 0.22, d * 0.86);
  }
  if (h > 34) {
    if (rng() < 0.72) {
      const ax = x + (rng() - 0.5) * w * 0.4;
      const az = z + (rng() - 0.5) * d * 0.4;
      box(g, matDark(), ax, baseY + h + 2.2, az, 0.14, 4.4, 0.14);
      sph(g, neonMat(0xff2040, 3, 'beacon'), ax, baseY + h + 4.5, az, 0.14);
      addGlow(rec, g, 0xff2040, ax, baseY + h + 4.5, az, 2.2, 0.5);
    }
    if (rng() < 0.5) {
      const tx = x + (rng() - 0.5) * w * 0.5;
      const tz = z + (rng() - 0.5) * d * 0.5;
      cyl(g, matDark(), tx, baseY + h + 1.3, tz, Math.min(1.4, w * 0.16), 2.0);
    }
  } else if (rng() < 0.65) {
    box(g, matDark(), x + (rng() - 0.5) * w * 0.3, baseY + h + 0.6, z + (rng() - 0.5) * d * 0.3, Math.min(2.6, w * 0.32), 0.8, Math.min(2.6, d * 0.32));
  }
  const ledgeCount = h > 24 ? 2 + (h > 55 ? 1 : 0) : 1;
  for (let k = 0; k < ledgeCount; k++) {
    box(g, matDark(), x, baseY + h * (0.16 + k * 0.26 + rng() * 0.07), z, w + 0.42, 0.2, d + 0.42);
  }
  box(g, matDark(), x, baseY + h + 0.2, z, w + 0.34, 0.32, d + 0.34);
  if (rng() < 0.65) {
    const cs = rng() < 0.5 ? -1 : 1;
    box(g, matDark(), x + cs * (w / 2 + 0.07), baseY + h * 0.5, z + (rng() - 0.5) * d * 0.5, 0.14, h * 0.86, 0.14);
  }
  if (h < 40 && rng() < 0.7) {
    box(g, matDark(), x + (rng() - 0.5) * w * 0.3, baseY + h + 0.95, z + (rng() - 0.5) * d * 0.3, Math.min(1.6, w * 0.22), 0.9, Math.min(1.3, d * 0.22));
  }
}

function addRoundDetails(rec, g, rng, px, pz, r, h, baseY, style) {
  const bandC = NEON[Math.floor(rng() * NEON.length)];
  const isHex = style === 'hex';
  const isOct = style === 'oct';
  const bandGeo = isHex ? geoHex : isOct ? geoOct : geoBand;
  const bs = isHex || isOct ? r * 2.3 : r * 1.06;
  const bm = new THREE.Mesh(bandGeo, neonBandMat(bandC, 1.8));
  bm.position.set(px, baseY + h * (0.55 + rng() * 0.25), pz);
  bm.scale.set(bs, 0.22, bs);
  g.add(bm);
  if (h > 42 && rng() < 0.7) {
    const second = new THREE.Mesh(bandGeo, neonBandMat(NEON[Math.floor(rng() * NEON.length)], 1.8));
    second.position.set(px, baseY + h * 0.32, pz);
    second.scale.set(bs, 0.18, bs);
    g.add(second);
  }
  if (h > 38 && rng() < 0.75) {
    box(g, matDark(), px, baseY + h + 2.0, pz, 0.14, 4.0, 0.14);
    sph(g, neonMat(0xff2040, 3, 'beacon'), px, baseY + h + 4.1, pz, 0.14);
    addGlow(rec, g, 0xff2040, px, baseY + h + 4.1, pz, 2.2, 0.5);
  }
}

function buildPart(rec, g, rng, cx, cz, rect, opts) {
  const { x0, x1, z0, z1 } = rect;
  const w = x1 - x0;
  const d = z1 - z0;
  const px = (x0 + x1) / 2;
  const pz = (z0 + z1) / 2;
  const baseY = 0.25;
  const low = !!opts.lowRise;
  const hRoll = rng();
  const H = low ? 6 + rng() * 10 : hRoll < 0.34 ? 10 + rng() * 16 : hRoll < 0.72 ? 24 + rng() * 26 : 50 + rng() * 56;
  const matA = BUILDING_MATS[Math.floor(rng() * BUILDING_MATS.length)];
  const matIdx = BUILDING_MATS.indexOf(matA);
  const matB = BUILDING_MATS[(matIdx + 3 + Math.floor(rng() * 5)) % BUILDING_MATS.length];

  let style = 'box';
  if (low) {
    const sr = rng();
    style = sr < 0.22 ? 'L' : sr < 0.4 ? 'chamfer' : sr < 0.54 ? 'podium' : 'box';
  } else if (opts.allowRound !== false) {
    const sr = rng();
    style = sr < 0.12 ? 'box' : sr < 0.24 ? 'tiered' : sr < 0.33 ? 'twist' : sr < 0.41 ? 'hex' : sr < 0.49 ? 'cyl' : sr < 0.57 ? 'oct' : sr < 0.65 ? 'spire' : sr < 0.73 ? 'chamfer' : sr < 0.81 ? 'wedge' : sr < 0.92 ? 'podium' : sr < 0.96 ? 'courtyard' : 'L';
  } else {
    const sr = rng();
    style = sr < 0.3 ? 'tiered' : sr < 0.6 ? 'L' : sr < 0.8 ? 'chamfer' : 'box';
  }

  if (style === 'cyl' || style === 'hex' || style === 'oct') {
    const r = Math.min(w, d) * (style === 'hex' ? 0.5 : style === 'oct' ? 0.49 : 0.47);
    if (!circleFits(px, pz, r + 0.2, rec._cuts)) return null;
    if (style === 'cyl') {
      const tiers = H > 42 ? 2 : 1;
      let curR = r;
      let curY = baseY;
      let remaining = H;
      for (let t = 0; t < tiers; t++) {
        const th = t === tiers - 1 ? remaining : remaining * 0.62;
        const m = new THREE.Mesh(geoRound, [matA, matDark(), matDark()]);
        m.position.set(px, curY + th / 2, pz);
        m.scale.set(curR * 2, th, curR * 2);
        g.add(m);
        curY += th;
        remaining -= th;
        curR *= 0.78;
      }
      addRoundDetails(rec, g, rng, px, pz, r, H, baseY, 'cyl');
    } else {
      const geo = style === 'oct' ? geoOct : geoHex;
      const m = new THREE.Mesh(geo, [matA, matDark(), matDark()]);
      m.position.set(px, baseY + H / 2, pz);
      m.scale.set(r * 2, H, r * 2);
      if (style === 'hex') m.rotation.y = Math.PI / 6;
      g.add(m);
      addRoundDetails(rec, g, rng, px, pz, r * 0.92, H, baseY, style);
    }
    rec.obstacles.push({ x: cx + px, z: cz + pz, r: r + 0.05, round: true });
    return { x0, x1, z0, z1, h: H, px, pz, round: r, matIdx };
  }

  if (style === 'spire') {
    const r = Math.min(w, d) * 0.34;
    if (!circleFits(px, pz, r + 0.2, rec._cuts)) return null;
    const HH = H * 1.15 + 10;
    const heights = [HH * 0.52, HH * 0.28, HH * 0.2];
    let curR = r;
    let curY = baseY;
    for (let t = 0; t < 3; t++) {
      const m = new THREE.Mesh(geoOct, [t === 0 ? matA : matB, matDark(), matDark()]);
      m.position.set(px, curY + heights[t] / 2, pz);
      m.scale.set(curR * 2, heights[t], curR * 2);
      g.add(m);
      const bandC = NEON[Math.floor(rng() * NEON.length)];
      const bm = new THREE.Mesh(geoOct, neonBandMat(bandC, 1.9));
      bm.position.set(px, curY + heights[t] - 0.1, pz);
      bm.scale.set(curR * 2.14, 0.2, curR * 2.14);
      g.add(bm);
      curY += heights[t];
      curR *= 0.66;
    }
    box(g, matDark(), px, curY + 5, pz, 0.18, 10, 0.18);
    sph(g, neonMat(0xff2040, 3, 'beacon'), px, curY + 10.2, pz, 0.18);
    addGlow(rec, g, 0xff2040, px, curY + 10.2, pz, 3, 0.5);
    rec.obstacles.push({ x: cx + px, z: cz + pz, r: r + 0.05, round: true });
    return { x0, x1, z0, z1, h: HH, px, pz, round: r, matIdx };
  }

  if (style === 'twist' && H > 20) {
    const tiers = 4 + Math.floor(rng() * 2);
    const twist = (rng() < 0.5 ? 1 : -1) * (0.12 + rng() * 0.08);
    const w0 = w * 0.86;
    const d0 = d * 0.86;
    const th = H / tiers;
    for (let t = 0; t < tiers; t++) {
      const shrink = 1 - t * 0.045;
      const bw = w0 * shrink;
      const bd = d0 * shrink;
      const m = box(g, t % 2 === 0 ? matA : matB, px, baseY + th * (t + 0.5), pz, bw, th - 0.05, bd);
      m.rotation.y = twist * t;
      if (t < tiers - 1) {
        const ring = box(g, neonMat(NEON[Math.floor(rng() * NEON.length)], 1.8, 'band'), px, baseY + th * (t + 1), pz, bw + 0.2, 0.16, bd + 0.2);
        ring.rotation.y = twist * (t + 0.5);
      }
    }
    const topW = w0 * (1 - (tiers - 1) * 0.045);
    box(g, matDark(), px, baseY + H + 0.2, pz, topW * 0.9, 0.35, topW * 0.9).rotation.y = twist * (tiers - 1);
    if (rng() < 0.7) {
      box(g, matDark(), px, baseY + H + 2.2, pz, 0.14, 4.0, 0.14);
      sph(g, neonMat(0xff2040, 3, 'beacon'), px, baseY + H + 4.3, pz, 0.14);
      addGlow(rec, g, 0xff2040, px, baseY + H + 4.3, pz, 2.2, 0.5);
    }
    rec.obstacles.push({ x0: cx + px - w0 / 2, x1: cx + px + w0 / 2, z0: cz + pz - d0 / 2, z1: cz + pz + d0 / 2 });
    return { x0: px - w0 / 2, x1: px + w0 / 2, z0: pz - d0 / 2, z1: pz + d0 / 2, h: H, px, pz, round: null, matIdx };
  }

  if ((style === 'chamfer' || style === 'wedge') && w > 6 && d > 6) {
    const hw = w / 2 - 0.35;
    const hd = d / 2 - 0.35;
    let pts;
    if (style === 'chamfer') {
      const c = Math.min(hw, hd) * (0.28 + rng() * 0.18);
      pts = [
        [-hw + c, -hd], [hw - c, -hd], [hw, -hd + c], [hw, hd - c],
        [hw - c, hd], [-hw + c, hd], [-hw, hd - c], [-hw, -hd + c],
      ];
    } else {
      const taper = 0.45 + rng() * 0.25;
      const skew = (rng() - 0.5) * hw * 0.4;
      pts = [[-hw, -hd], [hw, -hd], [hw * taper + skew, hd], [-hw * taper + skew, hd]];
    }
    addPrism(rec, g, matA, px, pz, baseY, H, pts);
    const bands = 1 + Math.floor(rng() * 2);
    for (let k = 0; k < bands; k++) {
      const bc = NEON[Math.floor(rng() * NEON.length)];
      const by = baseY + H * (0.3 + rng() * 0.5);
      addPrismBand(rec, g, neonBandMat(bc, 1.8), px, pz, by, 0.18, pts, 1.025);
    }
    addPrismBand(rec, g, matDark(), px, pz, baseY + H, 0.32, pts, 1.03);
    if (style === 'wedge') {
      const top = new THREE.Mesh(new THREE.ConeGeometry(Math.min(hw, hd) * 0.9, 3 + rng() * 4, 4), matDark());
      top.rotation.y = Math.PI / 4;
      top.position.set(px + (rng() - 0.5) * hw * 0.3, baseY + H + 1.8, pz);
      g.add(top);
    }
    if (H > 30 && rng() < 0.6) {
      box(g, matDark(), px, baseY + H + 2.0, pz, 0.14, 4.0, 0.14);
      sph(g, neonMat(0xff2040, 3, 'beacon'), px, baseY + H + 4.1, pz, 0.14);
      addGlow(rec, g, 0xff2040, px, baseY + H + 4.1, pz, 2.2, 0.5);
    }
    const bw = style === 'chamfer' ? w - 0.6 : w * 0.78;
    rec.obstacles.push({ x0: cx + px - bw / 2, x1: cx + px + bw / 2, z0: cz + pz - (d - 0.7) / 2, z1: cz + pz + (d - 0.7) / 2 });
    return { x0: px - bw / 2, x1: px + bw / 2, z0: pz - (d - 0.7) / 2, z1: pz + (d - 0.7) / 2, h: H, px, pz, round: null, matIdx };
  }

  if (style === 'podium' && w > 9 && d > 9) {
    const ph = 4.5 + rng() * 3.5;
    const pw = w - 0.7;
    const pd = d - 0.7;
    box(g, matB, px, baseY + ph / 2, pz, pw, ph, pd);
    box(g, neonMat(NEON[Math.floor(rng() * NEON.length)], 1.8, 'band'), px, baseY + ph + 0.08, pz, pw + 0.16, 0.16, pd + 0.16);
    const nt = rng() < 0.32 ? 2 : 1;
    const tH = H + 4;
    for (let t = 0; t < nt; t++) {
      const tw = nt === 1 ? pw * (0.52 + rng() * 0.18) : pw * 0.36;
      const td = nt === 1 ? pd * (0.5 + rng() * 0.2) : pd * (0.48 + rng() * 0.16);
      const ox = nt === 1 ? (rng() - 0.5) * (pw - tw) * 0.5 : (t === 0 ? -1 : 1) * pw * 0.29;
      const oz = (rng() - 0.5) * Math.max(0, pd - td) * 0.45;
      const m = t === 0 ? matA : matB;
      box(g, m, px + ox, baseY + ph + tH / 2, pz + oz, tw, tH, td);
      if (rng() < 0.5) {
        box(g, m, px + ox, baseY + ph + tH * 0.78, pz + oz, tw * 0.72, tH * 0.44, td * 0.72);
      }
      box(g, neonMat(NEON[Math.floor(rng() * NEON.length)], 1.8, 'band'), px + ox, baseY + ph + tH * 0.58, pz + oz, tw + 0.14, 0.16, td + 0.14);
      box(g, matDark(), px + ox, baseY + ph + tH + 0.2, pz + oz, tw + 0.3, 0.32, td + 0.3);
      if (rng() < 0.7) {
        box(g, matDark(), px + ox, baseY + ph + tH + 2.2, pz + oz, 0.14, 4.2, 0.14);
        sph(g, neonMat(0xff2040, 3, 'beacon'), px + ox, baseY + ph + tH + 4.3, pz + oz, 0.14);
        addGlow(rec, g, 0xff2040, px + ox, baseY + ph + tH + 4.3, pz + oz, 2.2, 0.5);
      }
    }
    rec.obstacles.push({ x0: cx + px - pw / 2, x1: cx + px + pw / 2, z0: cz + pz - pd / 2, z1: cz + pz + pd / 2 });
    return { x0: px - pw / 2, x1: px + pw / 2, z0: pz - pd / 2, z1: pz + pd / 2, h: H + ph, px, pz, round: null, matIdx };
  }

  if (style === 'courtyard' && w > 12 && d > 12) {
    const t = Math.max(3.6, Math.min(5.6, Math.min(w, d) * 0.2));
    const hw = w / 2 - 0.4;
    const hd = d / 2 - 0.4;
    box(g, matA, px, baseY + H / 2, pz - hd + t / 2, hw * 2, H, t);
    box(g, matB, px, baseY + H / 2, pz + hd - t / 2, hw * 2, H, t);
    box(g, matB, px - hw + t / 2, baseY + H / 2, pz, t, H, (hd - t) * 2);
    box(g, matA, px + hw - t / 2, baseY + H / 2, pz, t, H, (hd - t) * 2);
    const bc = NEON[Math.floor(rng() * NEON.length)];
    const by = baseY + H * (0.45 + rng() * 0.25);
    box(g, neonMat(bc, 1.8, 'band'), px, by, pz - hd + t / 2, hw * 2 + 0.16, 0.16, t + 0.16);
    box(g, neonMat(bc, 1.8, 'band'), px, by, pz + hd - t / 2, hw * 2 + 0.16, 0.16, t + 0.16);
    box(g, neonMat(bc, 1.8, 'band'), px - hw + t / 2, by, pz, t + 0.16, 0.16, (hd - t) * 2 + 0.16);
    box(g, neonMat(bc, 1.8, 'band'), px + hw - t / 2, by, pz, t + 0.16, 0.16, (hd - t) * 2 + 0.16);
    for (let k = 0; k < 4; k++) {
      const ax = px + (rng() - 0.5) * hw;
      const az = pz + (rng() - 0.5) * hd;
      box(g, matDark(), ax, baseY + H + 2.0, az, 0.14, 4.0, 0.14);
      sph(g, neonMat(0xff2040, 3, 'beacon'), ax, baseY + H + 4.1, az, 0.14);
      addGlow(rec, g, 0xff2040, ax, baseY + H + 4.1, az, 2.0, 0.45);
    }
    addGlow(rec, g, bc, px, baseY + 4, pz, Math.min(w, d) * 1.1, 0.2);
    rec.obstacles.push({ x0: cx + px - hw, x1: cx + px + hw, z0: cz + pz - hd, z1: cz + pz + hd });
    return { x0: px - hw, x1: px + hw, z0: pz - hd, z1: pz + hd, h: H, px, pz, round: null, matIdx };
  }

  if (style === 'tiered' && H > 18) {
    const tiers = 2 + Math.floor(rng() * 2);
    let curW = (w - 0.7) * 0.92;
    let curD = (d - 0.7) * 0.92;
    let curX = px;
    let curZ = pz;
    let curY = baseY;
    let remaining = H;
    const baseW = curW;
    const baseD = curD;
    for (let t = 0; t < tiers; t++) {
      const frac = t === tiers - 1 ? remaining : remaining * (0.4 + rng() * 0.2);
      box(g, matA, curX, curY + frac / 2, curZ, curW, frac, curD);
      if (t < tiers - 1) {
        box(g, neonMat(NEON[Math.floor(rng() * NEON.length)], 1.8, 'band'), curX, curY + frac + 0.1, curZ, curW + 0.14, 0.16, curD + 0.14);
        curW *= 0.78;
        curD *= 0.78;
        curX += (rng() - 0.5) * Math.min(2.2, baseW - curW);
        curZ += (rng() - 0.5) * Math.min(2.2, baseD - curD);
      }
      curY += frac;
      remaining -= frac;
    }
    const topW = curW / 0.78;
    const topD = curD / 0.78;
    if (rng() < 0.7) {
      const ax = curX + (rng() - 0.5) * topW * 0.4;
      const az = curZ + (rng() - 0.5) * topD * 0.4;
      box(g, matDark(), ax, baseY + H + 2.0, az, 0.14, 4.0, 0.14);
      sph(g, neonMat(0xff2040, 3, 'beacon'), ax, baseY + H + 4.1, az, 0.14);
      addGlow(rec, g, 0xff2040, ax, baseY + H + 4.1, az, 2.2, 0.5);
    }
    const bw = baseW;
    const bd = baseD;
    box(g, neonMat(NEON[Math.floor(rng() * NEON.length)], 1.7, 'band'), px, baseY + H * (0.3 + rng() * 0.4), pz, bw + 0.14, 0.16, bd + 0.14);
    rec.obstacles.push({ x0: cx + px - bw / 2, x1: cx + px + bw / 2, z0: cz + pz - bd / 2, z1: cz + pz + bd / 2 });
    return { x0: px - bw / 2, x1: px + bw / 2, z0: pz - bd / 2, z1: pz + bd / 2, h: H, px, pz, round: null, matIdx };
  }

  if (style === 'L' && w > 10 && d > 10) {
    const t1 = 0.42 + rng() * 0.12;
    const t2 = 0.42 + rng() * 0.12;
    const matB = BUILDING_MATS[(matIdx + 1 + Math.floor(rng() * 3)) % BUILDING_MATS.length];
    const h1 = H;
    const h2 = H * (0.55 + rng() * 0.35);
    if (rng() < 0.5) {
      const w1 = w * t1;
      const d2 = d * t2;
      box(g, matA, x0 + w1 / 2, baseY + h1 / 2, pz, w1, h1, d);
      box(g, matB, x1 - (w - w1) / 2, baseY + h2 / 2, z1 - d2 / 2, w - w1, h2, d2);
      rec.obstacles.push({ x0: cx + x0, x1: cx + x0 + w1, z0: cz + z0, z1: cz + z1 });
      rec.obstacles.push({ x0: cx + x0 + w1, x1: cx + x1, z0: cz + z1 - d2, z1: cz + z1 });
      decorateTower(rec, g, rng, x0 + w1 / 2, pz, w1, d, h1, baseY);
      decorateTower(rec, g, rng, x1 - (w - w1) / 2, z1 - d2 / 2, w - w1, d2, h2, baseY);
    } else {
      const d1 = d * t1;
      const w2 = w * t2;
      box(g, matA, px, baseY + h1 / 2, z0 + d1 / 2, w, h1, d1);
      box(g, matB, x1 - w2 / 2, baseY + h2 / 2, z1 - (d - d1) / 2, w2, h2, d - d1);
      rec.obstacles.push({ x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z0 + d1 });
      rec.obstacles.push({ x0: cx + x1 - w2, x1: cx + x1, z0: cz + z0 + d1, z1: cz + z1 });
      decorateTower(rec, g, rng, px, z0 + d1 / 2, w, d1, h1, baseY);
      decorateTower(rec, g, rng, x1 - w2 / 2, z1 - (d - d1) / 2, w2, d - d1, h2, baseY);
    }
    return { x0, x1, z0, z1, h: H, px, pz, round: null, matIdx };
  }

  const inset = 0.35;
  const bw = w - inset * 2;
  const bd = d - inset * 2;
  box(g, matA, px, baseY + H / 2, pz, bw, H, bd);
  rec.obstacles.push({ x0: cx + px - bw / 2, x1: cx + px + bw / 2, z0: cz + pz - bd / 2, z1: cz + pz + bd / 2 });
  decorateTower(rec, g, rng, px, pz, bw, bd, H, baseY);
  return { x0: px - bw / 2, x1: px + bw / 2, z0: pz - bd / 2, z1: pz + bd / 2, h: H, px, pz, round: null, matIdx };
}

function addStorefronts(rec, g, rng, parts) {
  for (const p of parts) {
    if (rng() > 0.72) continue;
    const dists = [BLOCK_HALF - p.z1, BLOCK_HALF + p.z0, BLOCK_HALF - p.x1, BLOCK_HALF + p.x0];
    const s2 = ARMS[dists.indexOf(Math.min(...dists))];
    const sc = STOREFRONT_PALETTE[Math.floor(rng() * STOREFRONT_PALETTE.length)];
    const span = s2.nx !== 0 ? p.z1 - p.z0 : p.x1 - p.x0;
    if (span < 5) continue;
    const fw = span * 0.72;
    const fh = 1.7 + rng() * 1.2;
    let fx;
    let fz;
    if (p.round) {
      fx = p.px + s2.nx * (p.round * 0.96);
      fz = p.pz + s2.nz * (p.round * 0.96);
    } else if (s2.nx !== 0) {
      fx = s2.nx > 0 ? p.x1 + 0.09 : p.x0 - 0.09;
      fz = (p.z0 + p.z1) / 2;
    } else {
      fz = s2.nz > 0 ? p.z1 + 0.09 : p.z0 - 0.09;
      fx = (p.x0 + p.x1) / 2;
    }
    plane(g, storefrontMat(sc), fx, 0.25 + fh / 2 + 0.3, fz, fw, fh, s2.ry);
    addGlow(rec, g, sc, fx + s2.nx * 0.4, 0.25 + fh / 2 + 0.3, fz + s2.nz * 0.4, fw * 1.1, 0.16);
  }
}

function addBlockSigns(rec, g, rng, parts, count, withGlow) {
  for (let s = 0; s < count; s++) {
    const side = ARMS[Math.floor(rng() * 4)];
    let best = parts[0];
    let bestVal = -Infinity;
    for (const p of parts) {
      const v = side.nx !== 0 ? (side.nx > 0 ? p.x1 : -p.x0) : side.nz > 0 ? p.z1 : -p.z0;
      if (v > bestVal) {
        bestVal = v;
        best = p;
      }
    }
    const word = SIGN_WORDS[Math.floor(rng() * SIGN_WORDS.length)];
    const color = NEON[Math.floor(rng() * NEON.length)];
    const vertical = rng() < 0.7;
    const sw = vertical ? 1.7 : Math.min(6.5, Math.max(2.6, word.length * 1.2 + 0.7));
    const sh = vertical ? sw / 0.357 : sw / 3.2;
    let px;
    let pz;
    if (best.round) {
      px = best.px + side.nx * (best.round * 0.98 + 0.1);
      pz = best.pz + side.nz * (best.round * 0.98 + 0.1);
    } else {
      const tangentHalf = (side.nx !== 0 ? best.z1 - best.z0 : best.x1 - best.x0) / 2;
      const maxOff = Math.max(0, tangentHalf - sw / 2 - 0.2);
      const off = (rng() * 2 - 1) * maxOff;
      if (side.nx !== 0) {
        px = side.nx > 0 ? best.x1 + 0.1 : best.x0 - 0.1;
        pz = (best.z0 + best.z1) / 2 + off;
      } else {
        pz = side.nz > 0 ? best.z1 + 0.1 : best.z0 - 0.1;
        px = (best.x0 + best.x1) / 2 + off;
      }
    }
    const yMax = 0.25 + best.h - sh / 2 - 0.6;
    const yMin = Math.min(yMax, 2.6 + sh / 2);
    let y = yMax > yMin ? yMin + Math.pow(rng(), 1.8) * (yMax - yMin) : Math.max(sh / 2 + 2, yMax);
    y = Math.max(y, sh / 2 + 1.6);
    addSign(g, word, color, vertical, px, y, pz, sw, sh, side.ry);
    if (withGlow) addGlow(rec, g, color, px + side.nx * 0.35, y, pz + side.nz * 0.35, Math.max(sw, sh) * 1.5, 0.25);
    if (rng() < 0.8) {
      const bword = SIGN_WORDS[Math.floor(rng() * SIGN_WORDS.length)];
      const bcol = NEON[Math.floor(rng() * NEON.length)];
      const bh = 3.2 + rng() * 1.6;
      const by = Math.min(0.25 + best.h - bh / 2 - 0.8, 4 + rng() * 12);
      const bY = Math.max(by, bh / 2 + 1.8);
      let bx2;
      let bz2;
      if (best.round) {
        bx2 = best.px + side.nx * (best.round * 0.98 + 0.55);
        bz2 = best.pz + side.nz * (best.round * 0.98 + 0.55);
      } else {
        const tangentHalf = (side.nx !== 0 ? best.z1 - best.z0 : best.x1 - best.x0) / 2;
        const off2 = (tangentHalf - 0.95) * (rng() < 0.5 ? 1 : -1);
        if (side.nx !== 0) {
          bx2 = side.nx > 0 ? best.x1 + 0.75 : best.x0 - 0.75;
          bz2 = (best.z0 + best.z1) / 2 + off2;
        } else {
          bz2 = side.nz > 0 ? best.z1 + 0.75 : best.z0 - 0.75;
          bx2 = (best.x0 + best.x1) / 2 + off2;
        }
      }
      addSign(g, bword, bcol, true, bx2, bY, bz2, 1.25, bh, side.ry + Math.PI / 2);
      if (withGlow) addGlow(rec, g, bcol, bx2, bY, bz2, bh * 0.9, 0.2);
    }
  }
}

function addTallBillboard(rec, g, rng, parts) {
  const tall = parts.filter((p) => p.h > 26).sort((a, b) => b.h - a.h)[0];
  if (!tall || rng() > 0.95) return;
  const dists = [BLOCK_HALF - tall.z1, BLOCK_HALF + tall.z0, BLOCK_HALF - tall.x1, BLOCK_HALF + tall.x0];
  const side = ARMS[dists.indexOf(Math.min(...dists))];
  const bw = 6.2;
  const bh = 7.75;
  let bx;
  let bz;
  if (tall.round) {
    bx = tall.px + side.nx * (tall.round * 0.98);
    bz = tall.pz + side.nz * (tall.round * 0.98);
  } else if (side.nx !== 0) {
    bx = side.nx > 0 ? tall.x1 + 0.12 : tall.x0 - 0.12;
    bz = (tall.z0 + tall.z1) / 2;
  } else {
    bz = side.nz > 0 ? tall.z1 + 0.12 : tall.z0 - 0.12;
    bx = (tall.x0 + tall.x1) / 2;
  }
  const y = Math.min(0.25 + tall.h - bh / 2 - 1, 10 + rng() * 12 + bh / 2);
  const idx = Math.floor(rng() * 6);
  const bm = new THREE.MeshBasicMaterial({
    map: billboardTexture(idx),
    color: new THREE.Color(1.05, 1.05, 1.05),
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    fog: true,
  });
  plane(g, bm, bx, y, bz, bw, bh, side.ry);
  rec.anim.push((t) => {
    bm.opacity = 0.86 + 0.14 * Math.sin(t * 7 + idx) - (Math.sin(t * 43 + idx * 3) > 0.96 ? 0.4 : 0);
  });
  addGlow(rec, g, 0xff2a8a, bx + side.nx * 0.5, y, bz + side.nz * 0.5, 10, 0.18);
}

/* ---------------- block specials ---------------- */

const KIOSK_DEFS = [
  { kind: 'ramen', word: 'ラーメン', color: 0xff6a3a, accent: 0xffd23f },
  { kind: 'sushi', word: '寿司', color: 0x35e8ff, accent: 0xff8ab8 },
  { kind: 'takoyaki', word: 'たこ焼', color: 0xffb000, accent: 0xffe066 },
  { kind: 'izakaya', word: '居酒屋', color: 0xff3b5c, accent: 0xffb000 },
  { kind: 'tech', word: '電脳', color: 0x9a6bff, accent: 0x00f0ff },
  { kind: 'konbini', word: 'コンビニ', color: 0x39ff88, accent: 0xd8fff0 },
];

const matKioskGlass = () =>
  mat('kioskglass', () =>
    new THREE.MeshStandardMaterial({
      color: 0x9fe8ff,
      metalness: 0.9,
      roughness: 0.06,
      transparent: true,
      opacity: 0.22,
      envMapIntensity: 1.6,
      depthWrite: false,
    })
  );

function buildKiosk(rec, pg, rng, defIdx) {
  const def = KIOSK_DEFS[defIdx % KIOSK_DEFS.length];
  const dark = matDark();
  const body = matShopBody();
  const accent = def.accent;

  box(pg, matSidewalk(), 0, 0.02, 0, 5.7, 0.04, 3.25);
  box(pg, dark, 0, 0.1, 0, 5.4, 0.18, 3.0);
  box(pg, body, 0, 1.45, -1.18, 5.1, 2.55, 0.22);
  box(pg, body, -2.5, 1.45, -0.25, 0.16, 2.55, 2.0);
  box(pg, body, 2.5, 1.45, -0.25, 0.16, 2.55, 2.0);
  plane(pg, interiorMat(defIdx), 0, 1.55, -1.05, 4.7, 1.95, 0);

  box(pg, dark, 0, 0.35, -0.42, 4.7, 0.5, 1.25);
  box(pg, matWood(), 0, 0.62, 0.52, 4.85, 1.02, 0.7);
  box(pg, dark, 0, 1.16, 0.52, 5.05, 0.08, 0.88);
  box(pg, neonMat(def.color, 2.0, 'kioskline'), 0, 0.13, 0.92, 4.9, 0.06, 0.06);
  box(pg, matKioskGlass(), 0, 1.56, 0.86, 4.4, 0.5, 0.035);

  box(pg, matRoof(), 0, 2.86, -0.05, 5.7, 0.16, 3.35);
  box(pg, neonMat(accent, 2.3, 'kioskedge'), 0, 2.76, 1.66, 5.4, 0.09, 0.12);
  for (const sx of [-2.62, 2.62]) {
    for (const sz of [-1.5, 1.56]) box(pg, dark, sx, 1.42, sz, 0.12, 2.7, 0.12);
  }
  const awn = box(pg, matAwning(def.color), 0, 2.52, 2.05, 5.35, 0.06, 0.95);
  awn.rotation.x = 0.32;

  addSign(pg, def.word, def.color, false, 0, 3.4, 0.85, 4.3, 1.34, 0);
  addGlow(rec, pg, def.color, 0, 3.4, 1.0, 5.5, 0.24);
  addSign(pg, def.word, accent, true, -2.78, 2.05, 0.4, 1.0, 2.8, 0);

  for (const lx of [-1.85, -0.62, 0.62, 1.85]) {
    sph(pg, neonMat(accent, 2.3, 'lantern'), lx, 2.52, 1.62, 0.14);
    addGlow(rec, pg, accent, lx, 2.5, 1.68, 1.2, 0.45);
  }
  for (const sx of [-1.35, 0, 1.35]) cyl(pg, dark, sx, 0.28, 1.38, 0.17, 0.56);

  cyl(pg, dark, -1.7, 1.32, 0.42, 0.24, 0.28);
  cyl(pg, matRice(), -1.25, 1.24, 0.5, 0.14, 0.1);
  cyl(pg, matRice(), -1.05, 1.24, 0.32, 0.14, 0.1);
  box(pg, dark, 1.7, 1.3, 0.42, 0.42, 0.24, 0.34);
  box(pg, neonMat(accent, 1.8, 'reg'), 1.7, 1.32, 0.6, 0.3, 0.12, 0.03);
  for (const bx of [0.5, 0.72, 0.94]) {
    cyl(pg, neonMat(bx < 0.7 ? 0xff4d5a : bx < 0.85 ? 0x39ff88 : 0xffd23f, 1.2, 'bottle'), bx, 1.29, 0.34, 0.06, 0.2);
  }
  box(pg, matCrate(0x6a4a2a), 2.95, 0.55, 0.4, 0.6, 0.55, 0.6);
  box(pg, matCrate(0x4a3a5a), 2.95, 1.08, 0.38, 0.5, 0.46, 0.5);

  addGlow(rec, pg, def.color, 0, 1.9, 0.25, 4.6, 0.16);
  addGlow(rec, pg, accent, 0, 2.6, 1.35, 3.8, 0.16);

  const spill = new THREE.Mesh(getSpillGeometry(), spillMaterial(def.color));
  spill.position.set(0, 1.1, 0.95);
  spill.rotation.x = 0.055;
  pg.add(spill);
}

function addKiosks(rec, g, rng, cx, cz, cuts, count, avoid = []) {
  const used = [];
  const variants = [0, 1, 2, 3, 4, 5].sort(() => rng() - 0.5);
  for (let k = 0; k < count; k++) {
    let placed = false;
    let px = 0;
    let pz = 0;
    let faceX = 0;
    let faceZ = 1;
    let ry = 0;
    for (let tries = 0; tries < 28 && !placed; tries++) {
      const sideIdx = Math.floor(rng() * 4);
      const t = (rng() * 2 - 1) * 11.5;
      const pos = sidePos(sideIdx, LOT_HALF - 1.85, t);
      const s = ARMS[sideIdx];
      const nx = -s.nx;
      const nz = -s.nz;
      placed = true;
      for (const c of cuts) if (Math.hypot(pos.x - c.x, pos.z - c.z) < BUILDING_CUT + 1.5) placed = false;
      for (const u of used) if (Math.hypot(pos.x - u.x, pos.z - u.z) < 8.5) placed = false;
      for (const a of avoid) if (Math.hypot(pos.x - a[0], pos.z - a[1]) < a[2]) placed = false;
      if (placed) {
        px = pos.x;
        pz = pos.z;
        faceX = nx;
        faceZ = nz;
        ry = Math.atan2(nx, nz);
      }
    }
    if (!placed) continue;
    used.push({ x: px, z: pz });
    const pg = new THREE.Group();
    pg.position.set(px, 0.25, pz);
    pg.rotation.y = ry;
    g.add(pg);
    const defIdx = variants[k % variants.length];
    buildKiosk(rec, pg, rng, defIdx);
    mergeStaticChildren(pg, rec.geos);
    const ocx = cx + px - faceX * 0.1;
    const ocz = cz + pz - faceZ * 0.1;
    const hx = Math.abs(faceX) > 0.5 ? 1.55 : 2.8;
    const hz = Math.abs(faceZ) > 0.5 ? 1.55 : 2.8;
    rec.obstacles.push({ x0: ocx - hx, x1: ocx + hx, z0: ocz - hz, z1: ocz + hz });
    rec.storeSpots.push({
      key: `${rec.i},${rec.j},k${k}`,
      type: KIOSK_DEFS[defIdx].kind,
      color: KIOSK_DEFS[defIdx].color,
      vendorX: cx + px - faceX * 0.12,
      vendorY: 0.87,
      vendorZ: cz + pz - faceZ * 0.12,
      frontX: cx + px + faceX * 2.15,
      frontZ: cz + pz + faceZ * 2.15,
      faceX,
      faceZ,
    });
  }
}

function buildPark(rec, g, rng, cuts) {
  const size = LOT_HALF * 2;
  box(g, matPark(), 0, 0.265, 0, size, 0.04, size);
  const paths = rng() < 0.5;
  if (paths) {
    box(g, matSidewalk(), 0, 0.29, 0, size, 0.02, 3.2);
    box(g, matSidewalk(), 0, 0.29, 0, 3.2, 0.02, size);
  }
  const cxw = (rec.i + 0.5) * TILE;
  const czw = (rec.j + 0.5) * TILE;
  addKiosks(rec, g, rng, cxw, czw, cuts, 2, [[0, -LOT_HALF + 3.6, 6.5]]);
  const treeColors = [0x18ff9c, 0xff4fd8, 0x2fd8ff, 0xffd23f];
  const n = 8 + Math.floor(rng() * 4);
  let treeIdx = 0;
  for (let t = 0; t < n; t++) {
    let px = 0;
    let pz = 0;
    let ok = false;
    for (let tries = 0; tries < 10 && !ok; tries++) {
      px = (rng() * 2 - 1) * (LOT_HALF - 2);
      pz = (rng() * 2 - 1) * (LOT_HALF - 2);
      ok = Math.abs(px) > 2.4 && Math.abs(pz) > 2.4;
      if (ok) for (const c of cuts) if (Math.hypot(px - c.x, pz - c.z) < BUILDING_CUT) ok = false;
      if (ok) for (const sp of rec.storeSpots) if (Math.hypot(px - (sp.vendorX - cxw), pz - (sp.vendorZ - czw)) < 5.8) ok = false;
    }
    if (!ok) continue;
    const th = 2.0 + rng() * 1.3;
    const tGroup = new THREE.Group();
    tGroup.position.set(px, 0, pz);
    g.add(tGroup);
    const col = treeColors[Math.floor(rng() * treeColors.length)];
    const key = `${rec.i},${rec.j},tree${treeIdx++}`;
    if (rec._destroyed.has(key)) {
      tGroup.visible = false;
      continue;
    }
    box(tGroup, matTreeTrunk(), 0, 0.27 + th / 2, 0, 0.32, th, 0.32);
    box(tGroup, neonMat(col, 2.0, 'treering'), 0, 0.27 + th * 0.32, 0, 0.42, 0.07, 0.42);
    box(tGroup, neonMat(col, 2.0, 'treering'), 0, 0.27 + th * 0.68, 0, 0.42, 0.07, 0.42);
    const hm = holoTreeMat(col);
    const cs = 1.5 + rng() * 0.7;
    const c1 = new THREE.Mesh(geoIcosa, hm);
    c1.position.set(0, 0.27 + th + cs * 0.62, 0);
    c1.scale.set(cs, cs * 0.86, cs);
    c1.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    tGroup.add(c1);
    const c2 = new THREE.Mesh(geoIcosa, hm);
    c2.position.set((rng() - 0.5) * cs * 0.8, 0.27 + th + cs * 1.05, (rng() - 0.5) * cs * 0.8);
    const cs2 = cs * (0.48 + rng() * 0.2);
    c2.scale.set(cs2, cs2 * 0.82, cs2);
    c2.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    tGroup.add(c2);
    mergeStaticChildren(tGroup, rec.geos);
    addGlow(rec, g, col, px, 0.27 + th + cs * 0.8, pz, cs * 3.2, 0.36);
    rec.breakables.push({
      key,
      obj: tGroup,
      x: cxw + px,
      y: 2.0,
      z: czw + pz,
      r: 0.6,
      colors: [col, 0x1a1420, 0x2a5a4a, 0x3a2a1a],
      count: 9,
      alive: true,
    });
  }
  const tg = new THREE.Group();
  tg.position.set(0, 0.27, -LOT_HALF + 3.6);
  tg.scale.setScalar(0.85);
  g.add(tg);
  buildTorii(rec, tg, rng);
  mergeStaticChildren(tg, rec.geos);
  for (const sx of [-1, 1]) {
    const key = `${rec.i},${rec.j},ptorii${sx}`;
    if (rec._destroyed.has(`${rec.i},${rec.j},ptorii-1`) || rec._destroyed.has(`${rec.i},${rec.j},ptorii1`)) {
      tg.visible = false;
      break;
    }
    rec.breakables.push({
      key,
      obj: tg,
      x: cxw + sx * 1.38,
      y: 2.0,
      z: czw - LOT_HALF + 3.6,
      r: 0.55,
      colors: [0xd82f2a, 0xffd166, 0x0a0d15, 0xff3b30],
      count: 12,
      alive: true,
    });
  }
  rec.markers.push({ x: 0, z: 0, color: 0x39ff88 });
}

function buildPlaza(rec, g, rng, cuts) {
  const cxw = (rec.i + 0.5) * TILE;
  const czw = (rec.j + 0.5) * TILE;
  const ringCol = NEON[Math.floor(rng() * NEON.length)];
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.9, 32), neonMat(ringCol, 1.5, 'plazaring'));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.275, 0);
  g.add(ring);
  addGlow(rec, g, ringCol, 0, 0.5, 0, 9, 0.2);

  const base = new THREE.Group();
  base.position.set(0, 0.25, 0);
  g.add(base);
  box(base, matDark(), 0, 0.8, -0.15, 1.6, 1.6, 1.2);
  box(base, matDark(), 0, 3.0, -0.2, 0.3, 3.2, 0.3);
  box(base, matDark(), 0, 4.6, -0.25, 5.6, 6.8, 0.2);
  const idx = Math.floor(rng() * 6);
  const bm = new THREE.MeshBasicMaterial({
    map: billboardTexture(idx),
    color: new THREE.Color(1.05, 1.05, 1.05),
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    fog: true,
  });
  plane(base, bm, 0, 4.6, -0.13, 5.3, 6.5, 0);
  plane(base, bm, 0, 4.6, -0.37, 5.3, 6.5, Math.PI);
  rec.anim.push((t) => {
    bm.opacity = 0.86 + 0.14 * Math.sin(t * 6 + idx * 2) - (Math.sin(t * 37 + idx) > 0.95 ? 0.35 : 0);
  });
  addGlow(rec, g, 0xff2a8a, 0, 4.9, 0, 10, 0.2);
  rec.obstacles.push({ x0: cxw - 3.0, x1: cxw + 3.0, z0: czw - 0.8, z1: czw + 0.8 });
  addStreak(g, 0xff2a8a, 0, 0.9, -0.22, 0, 1, 12, 4.5, 0.17);
  addKiosks(rec, g, rng, cxw, czw, cuts, 3);
  rec.markers.push({ x: 0, z: 0, color: 0xff2a8a });
}

function addPropsRow(rec, g, rng, cuts, count) {
  const used = [];
  const pickProp = () => {
    const r = rng();
    if (r < 0.21) return 'ramen';
    if (r < 0.42) return 'sushi';
    if (r < 0.54) return 'konbini';
    if (r < 0.69) return 'vending';
    if (r < 0.79) return 'torii';
    return 'billboard';
  };
  const cxw = (rec.i + 0.5) * TILE;
  const czw = (rec.j + 0.5) * TILE;
  for (let p = 0; p < count; p++) {
    let sideIdx = 0;
    let t = 0;
    let tries = 0;
    let ok = false;
    let pos = null;
    while (!ok && tries++ < 44) {
      sideIdx = Math.floor(rng() * 4);
      t = (rng() * 2 - 1) * 16.5;
      pos = sidePos(sideIdx, BLOCK_HALF - 2.0, t);
      ok = true;
      for (const u of used) {
        if (u.side === sideIdx && Math.abs(u.t - t) < 8.5) {
          ok = false;
          break;
        }
      }
      if (ok) {
        for (const c of cuts) {
          if (Math.hypot(pos.x - c.x, pos.z - c.z) < 16.2) {
            ok = false;
            break;
          }
        }
      }
    }
    if (!ok || !pos) continue;
    used.push({ side: sideIdx, t });
    const type = pickProp();
    const pg = new THREE.Group();
    pg.position.set(pos.x, 0.25, pos.z);
    pg.rotation.y = ARMS[sideIdx].ry;
    g.add(pg);
    PROP_BUILDERS[type](rec, pg, rng);
    mergeStaticChildren(pg, rec.geos);
    if (type === 'torii') continue;
    const dims = OBSTACLE_DIMS[type];
    if (dims) {
      const alongX = ARMS[sideIdx].nx !== 0;
      const hx = (alongX ? dims[1] : dims[0]) / 2;
      const hz = (alongX ? dims[0] : dims[1]) / 2;
      const key = `${rec.i},${rec.j},p${p}`;
      if (rec._destroyed.has(key)) {
        pg.visible = false;
        continue;
      }
      if (type === 'ramen' || type === 'sushi' || type === 'konbini') {
        const faceX = ARMS[sideIdx].nx;
        const faceZ = ARMS[sideIdx].nz;
        rec.storeSpots.push({
          key,
          type,
          color: type === 'ramen' ? 0xff6a3a : type === 'sushi' ? 0x35e8ff : 0x39ff88,
          vendorX: cxw + pos.x - faceX * 0.55,
          vendorY: 0.75,
          vendorZ: czw + pos.z - faceZ * 0.55,
          frontX: cxw + pos.x + faceX * 2.1,
          frontZ: czw + pos.z + faceZ * 2.1,
          faceX,
          faceZ,
          breakKey: key,
        });
      }
      const info = BREAK_INFO[type];
      rec.breakables.push({
        key,
        obj: pg,
        x: cxw + pos.x,
        y: info.y,
        z: czw + pos.z,
        r: Math.max(hx, hz),
        rect: { x0: cxw + pos.x - hx, x1: cxw + pos.x + hx, z0: czw + pos.z - hz, z1: czw + pos.z + hz },
        colors: info.colors,
        count: info.count,
        alive: true,
      });
    }
  }
}

function addLamps(rec, g, rng) {
  const lampSides = [0, 1, 2, 3].sort(() => rng() - 0.5).slice(0, 1);
  const cxw = (rec.i + 0.5) * TILE;
  const czw = (rec.j + 0.5) * TILE;
  let idx = 0;
  for (const sIdx of lampSides) {
    const s = ARMS[sIdx];
    const t = (rng() * 2 - 1) * 14;
    const pos = sidePos(sIdx, BLOCK_HALF - 0.5, t);
    const lg = new THREE.Group();
    lg.position.set(pos.x, 0, pos.z);
    lg.rotation.y = s.ry;
    g.add(lg);
    const lampColor = rng() < 0.5 ? 0x7fe9ff : 0xffc46b;
    if (pbr.lampTemplate) {
      lg.add(pbr.lampTemplate.clone(true));
    } else {
      box(lg, matDark(), 0, 2.85, 0, 0.12, 5.2, 0.12);
      box(lg, matDark(), 0, 5.4, 0.85, 0.1, 0.1, 1.8);
      box(lg, neonMat(lampColor, 2.8, 'lamp'), 0, 5.3, 1.65, 1.1, 0.09, 0.3);
    }
    const cone = new THREE.Mesh(getConeGeometry(), lightConeMaterial(lampColor));
    cone.position.set(0, 2.55, 1.65);
    cone.renderOrder = 3;
    lg.add(cone);
    addGlow(rec, lg, lampColor, 0, 5.2, 1.65, 3.4, 0.42);
    addStreak(lg, lampColor, 0, 1.7, 0.04, 0, 1, 9, 2.6, 0.2);
    const key = `${rec.i},${rec.j},lamp${idx++}`;
    if (rec._destroyed.has(key)) {
      lg.visible = false;
      continue;
    }
    rec.breakables.push({
      key,
      obj: lg,
      x: cxw + pos.x,
      y: 2.8,
      z: czw + pos.z,
      r: 0.5,
      colors: [lampColor, 0x0a0d15, 0x2a2a3a],
      count: 6,
      alive: true,
    });
  }
}

function addSmallBreakables(rec, g, rng, cuts) {
  const cxw = (rec.i + 0.5) * TILE;
  const czw = (rec.j + 0.5) * TILE;
  const crateCols = [0x6a4a2a, 0x4a3a5a, 0x8a5a2a, 0x2a5a4a, 0x7a3a4a];
  for (let k = 0; k < 1; k++) {
    let sideIdx = 0;
    let t = 0;
    let pos = null;
    let ok = false;
    for (let tries = 0; tries < 20 && !ok; tries++) {
      sideIdx = Math.floor(rng() * 4);
      t = (rng() * 2 - 1) * 16;
      pos = sidePos(sideIdx, BLOCK_HALF - 1.3, t);
      ok = true;
      for (const c of cuts) {
        if (Math.hypot(pos.x - c.x, pos.z - c.z) < 15.5) {
          ok = false;
          break;
        }
      }
    }
    if (!ok || !pos) continue;
    const sg = new THREE.Group();
    sg.position.set(pos.x, 0.25, pos.z);
    sg.rotation.y = ARMS[sideIdx].ry;
    g.add(sg);
    const key = `${rec.i},${rec.j},s${k}`;
    if (rec._destroyed.has(key)) {
      sg.visible = false;
      continue;
    }
    if (rng() < 0.55) {
      const c = crateCols[Math.floor(rng() * crateCols.length)];
      const c2 = crateCols[Math.floor(rng() * crateCols.length)];
      box(sg, matCrate(c), 0, 0.36, 0, 0.9, 0.72, 0.9);
      box(sg, matCrate(c2), 0.08, 1.0, 0.05, 0.7, 0.58, 0.7);
      box(sg, neonMat(0xffb000, 1.6, 'cratetape'), 0, 0.74, 0, 0.92, 0.04, 0.2);
      rec.breakables.push({
        key,
        obj: sg,
        x: cxw + pos.x,
        y: 0.8,
        z: czw + pos.z,
        r: 0.72,
        colors: [c, c2, 0xffb000, 0x2a1a10],
        count: 8,
        alive: true,
      });
    } else {
      const col = NEON[Math.floor(rng() * NEON.length)];
      const word = SIGN_WORDS[Math.floor(rng() * SIGN_WORDS.length)];
      box(sg, matDark(), -0.35, 0.55, 0, 0.08, 1.1, 0.6);
      box(sg, matDark(), 0.35, 0.55, 0, 0.08, 1.1, 0.6);
      addSign(sg, word, col, false, 0, 1.18, 0.01, 1.35, 0.45, 0);
      box(sg, neonMat(col, 1.5, 'signpost'), 0, 0.3, 0, 0.9, 0.06, 0.5);
      rec.breakables.push({
        key,
        obj: sg,
        x: cxw + pos.x,
        y: 0.9,
        z: czw + pos.z,
        r: 0.55,
        colors: [col, 0x0a0d15, 0x2a2a3a],
        count: 6,
        alive: true,
      });
    }
  }
}

function addSkybridgeOverRoad(rec, g, rng, i, j) {
  if (rng() > 0.36) return;
  const cands = [];
  if (edgeOpen(i, j, 2) && nodeInfo(i, j).type !== 'roundabout' && nodeInfo(i + 1, j).type !== 'roundabout') cands.push('south');
  if (edgeOpen(i, j, 0) && nodeInfo(i, j).type !== 'roundabout' && nodeInfo(i, j + 1).type !== 'roundabout') cands.push('west');
  if (!cands.length) return;
  const pick = cands[Math.floor(rng() * cands.length)];
  const matB = BUILDING_MATS[Math.floor(rng() * BUILDING_MATS.length)];
  const y = 5.9 + rng() * 2.2;
  const off = (rng() * 2 - 1) * 10;
  const w = 3.0;
  const hgt = 2.4;
  const span = 15.8;
  const col = NEON[Math.floor(rng() * NEON.length)];
  if (pick === 'south') {
    box(g, matB, off, y, -30, w, hgt, span);
    box(g, neonMat(col, 1.8, 'skybridge'), off, y + hgt / 2 + 0.08, -30, w + 0.1, 0.12, span + 0.1);
    box(g, matDark(), off, y - hgt / 2 - 0.1, -30, w + 0.25, 0.18, span + 0.25);
    addGlow(rec, g, col, off, y, -30, 6, 0.22);
  } else {
    box(g, matB, -30, y, off, span, hgt, w);
    box(g, neonMat(col, 1.8, 'skybridge'), -30, y + hgt / 2 + 0.08, off, span + 0.1, 0.12, w + 0.1);
    box(g, matDark(), -30, y - hgt / 2 - 0.1, off, span + 0.25, 0.18, w + 0.25);
    addGlow(rec, g, col, -30, y, off, 6, 0.22);
  }
}

function addCurbTrim(rec, g, rng, i, j) {
  const c = NEON[Math.floor(rng() * NEON.length)];
  const nm = neonMat(c, 1.5, 'curb');
  const t = 0.09;
  const y = 0.265;
  const off = BLOCK_HALF - 0.05;
  const q = cornerQ(-0.05);
  const rounded = {};
  for (const [sx, sz] of CORNER_ORDER) {
    const ni = i + (sx > 0 ? 1 : 0);
    const nj = j + (sz > 0 ? 1 : 0);
    rounded[`${sx},${sz}`] = nodeInfo(ni, nj).type === 'roundabout';
  }
  const lim = (sx, sz) => (rounded[`${sx},${sz}`] ? q : off);
  for (const sz of [-1, 1]) {
    const xNeg = -lim(-1, sz);
    const xPos = lim(1, sz);
    const len = xPos - xNeg;
    if (len > 1.5) box(g, nm, (xPos + xNeg) / 2, y, sz * off, len, 0.07, t);
  }
  for (const sx of [-1, 1]) {
    const zNeg = -lim(sx, -1);
    const zPos = lim(sx, 1);
    const len = zPos - zNeg;
    if (len > 1.5) box(g, nm, sx * off, y, (zPos + zNeg) / 2, t, 0.07, len);
  }
}

/* ---------------- city ---------------- */

function addHoloPanels(rec, g, rng, parts) {
  const count = 1 + (rng() < 0.45 ? 1 : 0);
  for (let k = 0; k < count; k++) {
    const p = parts[Math.floor(rng() * parts.length)];
    if (!p) continue;
    const dists = [BLOCK_HALF - p.z1, BLOCK_HALF + p.z0, BLOCK_HALF - p.x1, BLOCK_HALF + p.x0];
    const side = ARMS[dists.indexOf(Math.min(...dists))];
    const bw = 4.2 + rng() * 1.6;
    const bh = bw * 1.25;
    let bx;
    let bz;
    if (p.round) {
      bx = p.px + side.nx * (p.round * 0.98 + 0.05);
      bz = p.pz + side.nz * (p.round * 0.98 + 0.05);
    } else if (side.nx !== 0) {
      bx = side.nx > 0 ? p.x1 + 0.14 : p.x0 - 0.14;
      bz = (p.z0 + p.z1) / 2 + (rng() - 0.5) * Math.max(0, p.z1 - p.z0 - bw - 1);
    } else {
      bz = side.nz > 0 ? p.z1 + 0.14 : p.z0 - 0.14;
      bx = (p.x0 + p.x1) / 2 + (rng() - 0.5) * Math.max(0, p.x1 - p.x0 - bw - 1);
    }
    const yMax = 0.25 + p.h - bh / 2 - 1.2;
    const y = Math.min(yMax, 7 + rng() * 9 + bh / 2);
    if (y < bh / 2 + 3) continue;
    const idx = Math.floor(rng() * 6);
    const bm = new THREE.MeshBasicMaterial({
      map: billboardTexture(idx),
      color: new THREE.Color(1.15, 1.15, 1.15),
      transparent: true,
      opacity: 0.93,
      side: THREE.DoubleSide,
      fog: true,
    });
    plane(g, bm, bx, y, bz, bw, bh, side.ry);
    const ph = rng() * 10;
    rec.anim.push((t) => {
      bm.opacity = 0.86 + 0.1 * Math.sin(t * 5 + ph) - (Math.sin(t * 31 + ph * 3) > 0.96 ? 0.3 : 0);
    });
    addGlow(rec, g, idx % 2 ? 0x00e8ff : 0xff2a8a, bx + side.nx * 0.4, y, bz + side.nz * 0.4, Math.max(bw, bh) * 1.4, 0.2);
  }
}

function addCables(rec, g, rng, i, j) {
  if (rng() > 0.62) return;
  const south = edgeOpen(i, j, 2) && nodeInfo(i, j).type !== 'roundabout' && nodeInfo(i + 1, j).type !== 'roundabout';
  const west = edgeOpen(i, j, 0) && nodeInfo(i, j).type !== 'roundabout' && nodeInfo(i, j + 1).type !== 'roundabout';
  if (!south && !west) return;
  const useSouth = south && (!west || rng() < 0.5);
  const nCables = 1 + (rng() < 0.35 ? 1 : 0);
  for (let c = 0; c < nCables; c++) {
    const off = (rng() * 2 - 1) * 11;
    const y = 6.6 + rng() * 2.2;
    const col = NEON[Math.floor(rng() * NEON.length)];
    if (useSouth) {
      box(g, matDark(), off, y, -30, 0.06, 0.06, 16.4);
      for (let k = -2; k <= 2; k++) {
        const lz = -30 + k * 3.2;
        const dz = 0.35 + Math.abs(k) * 0.12;
        box(g, matDark(), off, y - dz, lz, 0.03, dz * 2, 0.03);
        if (k % 2 === 0) {
          sph(g, neonMat(col, 2.2, 'lantern'), off, y - dz * 2 - 0.16, lz, 0.16);
          addGlow(rec, g, col, off, y - dz * 2 - 0.16, lz, 1.7, 0.5);
        }
      }
    } else {
      box(g, matDark(), -30, y, off, 16.4, 0.06, 0.06);
      for (let k = -2; k <= 2; k++) {
        const lx = -30 + k * 3.2;
        const dz = 0.35 + Math.abs(k) * 0.12;
        box(g, matDark(), lx, y - dz, off, 0.03, dz * 2, 0.03);
        if (k % 2 === 0) {
          sph(g, neonMat(col, 2.2, 'lantern'), lx, y - dz * 2 - 0.16, off, 0.16);
          addGlow(rec, g, col, lx, y - dz * 2 - 0.16, off, 1.7, 0.5);
        }
      }
    }
  }
}

function addParkedBikes(rec, g, rng, cuts) {
  if (rng() > 0.55) return;
  let ok = false;
  let pos = null;
  let sideIdx = 0;
  for (let tries = 0; tries < 12 && !ok; tries++) {
    sideIdx = Math.floor(rng() * 4);
    const t = (rng() * 2 - 1) * 15;
    pos = sidePos(sideIdx, BLOCK_HALF - 1.2, t);
    ok = true;
    for (const c of cuts) if (Math.hypot(pos.x - c.x, pos.z - c.z) < 15.5) ok = false;
  }
  if (!ok || !pos) return;
  const pg = new THREE.Group();
  pg.position.set(pos.x, 0.25, pos.z);
  pg.rotation.y = ARMS[sideIdx].ry + (rng() < 0.5 ? 0 : Math.PI);
  g.add(pg);
  const accent = NEON[Math.floor(rng() * NEON.length)];
  box(pg, matDark(), 0, 0.62, 0, 0.55, 0.28, 1.55);
  box(pg, matShopBody(), 0, 0.78, -0.35, 0.48, 0.14, 0.62);
  box(pg, matDark(), 0, 0.88, 0.55, 0.42, 0.24, 0.34);
  box(pg, neonMat(accent, 2.2, 'bike'), 0, 0.5, 0.82, 0.5, 0.12, 0.08);
  box(pg, neonMat(accent, 2.0, 'bike'), 0, 0.34, 0.58, 0.42, 0.07, 0.42);
  box(pg, neonMat(accent, 2.0, 'bike'), 0, 0.34, -0.58, 0.42, 0.07, 0.42);
  box(pg, matDark(), 0, 1.0, 0.72, 0.6, 0.06, 0.08);
  mergeStaticChildren(pg, rec.geos);
  addGlow(rec, pg, accent, 0, 0.4, 0, 2.2, 0.35);
}

function addNeonArch(rec, g, rng, i, j) {
  const south = edgeOpen(i, j, 2) && nodeInfo(i, j).type !== 'roundabout' && nodeInfo(i + 1, j).type !== 'roundabout';
  const west = edgeOpen(i, j, 0) && nodeInfo(i, j).type !== 'roundabout' && nodeInfo(i, j + 1).type !== 'roundabout';
  if (!south && !west) return;
  const useSouth = south && (!west || rng() < 0.5);
  const off = (rng() * 2 - 1) * 9;
  const col = NEON[Math.floor(rng() * NEON.length)];
  const col2 = NEON[Math.floor(rng() * NEON.length)];
  const word = SIGN_WORDS[Math.floor(rng() * SIGN_WORDS.length)];
  const nm = neonMat(col, 2.2, 'arch');
  if (useSouth) {
    for (const sz of [-22.4, -37.6]) {
      box(g, matDark(), off, 2.9, sz, 0.3, 5.6, 0.3);
      box(g, nm, off + 0.18, 2.9, sz, 0.06, 5.2, 0.1);
    }
    box(g, matDark(), off, 5.75, -30, 0.34, 0.4, 15.6);
    box(g, nm, off, 5.5, -30, 0.12, 0.08, 14.2);
    addSign(g, word, col2, false, off, 6.15, -30, 3.4, 1.06, Math.PI / 2);
    addGlow(rec, g, col, off, 5.6, -30, 6, 0.28);
  } else {
    for (const sx of [-22.4, -37.6]) {
      box(g, matDark(), sx, 2.9, off, 0.3, 5.6, 0.3);
      box(g, nm, sx, 2.9, off + 0.18, 0.1, 5.2, 0.06);
    }
    box(g, matDark(), -30, 5.75, off, 15.6, 0.4, 0.34);
    box(g, nm, -30, 5.5, off, 14.2, 0.08, 0.12);
    addSign(g, word, col2, false, -30, 6.15, off, 3.4, 1.06, 0);
    addGlow(rec, g, col, -30, 5.6, off, 6, 0.28);
  }
}

function addBuildingBeams(rec, g, rng, parts) {
  let roofCount = 0;
  let upCount = 0;
  for (const p of parts) {
    if (p.h > 30 && roofCount < 2 && rng() < 0.5) {
      const col = NEON[Math.floor(rng() * NEON.length)];
      const halfW = p.round ? p.round : Math.max(2, (p.x1 - p.x0) * 0.4);
      const halfD = p.round ? p.round : Math.max(2, (p.z1 - p.z0) * 0.4);
      const ox = (rng() - 0.5) * halfW;
      const oz = (rng() - 0.5) * halfD;
      const beam = new THREE.Mesh(getRoofBeamGeometry(), roofBeamMaterial(col));
      beam.position.set(p.px + ox, 0.25 + p.h + 0.15, p.pz + oz);
      beam.rotation.set((rng() - 0.5) * 0.26, rng() * 6.28, (rng() - 0.5) * 0.26);
      beam.scale.set(0.9 + rng() * 0.3, 0.75 + rng() * 0.6, 0.9 + rng() * 0.3);
      g.add(beam);
      addGlow(rec, g, col, p.px + ox, 0.25 + p.h + 0.6, p.pz + oz, 5.5, 0.42);
      roofCount++;
    }
    if (p.h > 15 && upCount < 3 && rng() < 0.65) {
      const col = NEON[Math.floor(rng() * NEON.length)];
      const side = ARMS[Math.floor(rng() * 4)];
      const hx = p.round ? p.round * 0.98 : (p.x1 - p.x0) / 2;
      const hz = p.round ? p.round * 0.98 : (p.z1 - p.z0) / 2;
      let bx;
      let bz;
      if (side.nx !== 0) {
        bx = p.px + side.nx * (hx + 0.6);
        bz = p.pz + (rng() - 0.5) * Math.max(0, p.round ? p.round * 1.2 : p.z1 - p.z0 - 1.5);
      } else {
        bz = p.pz + side.nz * (hz + 0.6);
        bx = p.px + (rng() - 0.5) * Math.max(0, p.round ? p.round * 1.2 : p.x1 - p.x0 - 1.5);
      }
      const beam = new THREE.Mesh(getUplightGeometry(), uplightMaterial(col));
      beam.position.set(bx, 0.25, bz);
      beam.rotation.set((rng() - 0.5) * 0.08, 0, (rng() - 0.5) * 0.08);
      beam.scale.set(1, Math.min(2.4, p.h / 18), 1);
      g.add(beam);
      addGlow(rec, g, col, bx, 0.75, bz, 3.2, 0.35);
      upCount++;
    }
  }
}

function splitLot(rng, targetCount) {
  const rects = [{ x0: -LOT_HALF, x1: LOT_HALF, z0: -LOT_HALF, z1: LOT_HALF }];
  while (rects.length < targetCount) {
    rects.sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0));
    const r = rects.shift();
    const w = r.x1 - r.x0;
    const d = r.z1 - r.z0;
    if (w >= d) {
      const cut = r.x0 + w * (0.36 + rng() * 0.28);
      rects.push(
        { x0: r.x0, x1: cut - 0.45, z0: r.z0, z1: r.z1 },
        { x0: cut + 0.45, x1: r.x1, z0: r.z0, z1: r.z1 }
      );
    } else {
      const cut = r.z0 + d * (0.36 + rng() * 0.28);
      rects.push(
        { x0: r.x0, x1: r.x1, z0: r.z0, z1: cut - 0.45 },
        { x0: r.x0, x1: r.x1, z0: cut + 0.45, z1: r.z1 }
      );
    }
  }
  return rects;
}

export class City {
  constructor(scene) {
    this.scene = scene;
    this.blocks = new Map();
    this.nodes = new Map();
    this.destroyed = new Set();
    this.debris = null;
    this._dummy = new THREE.Object3D();
  }

  freezeStatic(group) {
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (o.isMesh || o.isGroup || o.isPoints) o.matrixAutoUpdate = false;
    });
  }

  applyShadows(group) {
    group.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const opaque = mats.every((m) => m && !m.transparent && m !== waterMaterial);
      if (!opaque) return;
      o.receiveShadow = true;
      if (!o.isInstancedMesh && mats.some((m) => m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) o.castShadow = true;
    });
  }

  update(pos, budget = 2) {
    const ci = Math.floor(pos.x / TILE);
    const cj = Math.floor(pos.z / TILE);
    if (budget === Infinity || ci !== this._ci || cj !== this._cj) {
      this._ci = ci;
      this._cj = cj;
      const needed = new Set();
      const pending = [];
      for (let di = -STREAM_RADIUS; di <= STREAM_RADIUS; di++) {
        for (let dj = -STREAM_RADIUS; dj <= STREAM_RADIUS; dj++) {
          const i = ci + di;
          const j = cj + dj;
          const key = `${i},${j}`;
          needed.add(key);
          const wantDetail = isRiverCol(i) || Math.max(Math.abs(di), Math.abs(dj)) <= DETAIL_RADIUS;
          const existing = this.blocks.get(key);
          if (existing && existing.detailed !== wantDetail) {
            this.scene.remove(existing.group);
            if (existing.geos) for (const gg of existing.geos) gg.dispose();
            this.blocks.delete(key);
          }
          if (!this.blocks.has(key)) {
            const dx = (i + 0.5) * TILE - pos.x;
            const dz = (j + 0.5) * TILE - pos.z;
            pending.push({ i, j, key, wantDetail, d2: dx * dx + dz * dz });
          }
        }
      }
      for (const [key, rec] of this.blocks) {
        if (!needed.has(key)) {
          this.scene.remove(rec.group);
          if (rec.geos) for (const gg of rec.geos) gg.dispose();
          this.blocks.delete(key);
        }
      }
      pending.sort((a, b) => a.d2 - b.d2);
      this._pending = pending;

      const neededNodes = new Set();
      for (let ni = ci - STREAM_RADIUS; ni <= ci + STREAM_RADIUS + 1; ni++) {
        for (let nj = cj - STREAM_RADIUS; nj <= cj + STREAM_RADIUS + 1; nj++) {
          const info = nodeInfo(ni, nj);
          if (info.type === 'four' && (Math.abs(ni - ci) > DETAIL_RADIUS || Math.abs(nj - cj) > DETAIL_RADIUS)) continue;
          const key = `n${ni},${nj}`;
          neededNodes.add(key);
          if (!this.nodes.has(key)) {
            const rec = this.buildNode(ni, nj, info);
            if (rec) {
              mergeStaticChildren(rec.group, rec.geos);
              this.applyShadows(rec.group);
              this.nodes.set(key, rec);
              this.scene.add(rec.group);
              this.freezeStatic(rec.group);
            }
          }
        }
      }
      for (const [key, rec] of this.nodes) {
        if (!neededNodes.has(key)) {
          this.scene.remove(rec.group);
          if (rec.geos) for (const gg of rec.geos) gg.dispose();
          this.nodes.delete(key);
        }
      }
    }

    const pend = this._pending;
    if (!pend || pend.length === 0) return;
    const count = Math.min(pend.length, budget);
    for (let k = 0; k < count; k++) {
      const p = pend.shift();
      const rec = this.buildBlock(p.i, p.j, p.wantDetail);
      mergeStaticChildren(rec.group, rec.geos);
      this.applyShadows(rec.group);
      this.blocks.set(p.key, rec);
      this.scene.add(rec.group);
      this.freezeStatic(rec.group);
    }
  }

  animate(t) {
    for (const rec of this.blocks.values()) {
      for (const fn of rec.anim) fn(t);
    }
    for (const rec of this.nodes.values()) {
      for (const fn of rec.anim) fn(t);
    }
  }

  markers() {
    const out = [];
    for (const rec of this.blocks.values()) {
      if (!rec.markers.length) continue;
      const cx = (rec.i + 0.5) * TILE;
      const cz = (rec.j + 0.5) * TILE;
      for (const mk of rec.markers) out.push({ x: cx + mk.x, z: cz + mk.z, color: mk.color });
    }
    return out;
  }

  collide(car, radius = 1.1) {
    const pos = car.pos;
    const testList = (list) => {
      for (const o of list) {
        if (o.round) {
          const dx = pos.x - o.x;
          const dz = pos.z - o.z;
          const rr = o.r + radius;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const nz = dz / d;
            pos.x = o.x + nx * rr;
            pos.z = o.z + nz * rr;
            const vn = car.vx * nx + car.vz * nz;
            if (vn < 0) {
              car.vx -= vn * nx * 1.25;
              car.vz -= vn * nz * 1.25;
              car.vx *= 0.7;
              car.vz *= 0.7;
            }
          }
          continue;
        }
        const x0 = o.x0 - radius;
        const x1 = o.x1 + radius;
        const z0 = o.z0 - radius;
        const z1 = o.z1 + radius;
        if (pos.x <= x0 || pos.x >= x1 || pos.z <= z0 || pos.z >= z1) continue;
        const dl = pos.x - x0;
        const dr = x1 - pos.x;
        const ds = pos.z - z0;
        const dn = z1 - pos.z;
        const m = Math.min(dl, dr, ds, dn);
        if (m === dl) {
          pos.x = x0;
          if (car.vx > 0) {
            car.vx *= -0.25;
            car.vz *= 0.85;
          }
        } else if (m === dr) {
          pos.x = x1;
          if (car.vx < 0) {
            car.vx *= -0.25;
            car.vz *= 0.85;
          }
        } else if (m === ds) {
          pos.z = z0;
          if (car.vz > 0) {
            car.vz *= -0.25;
            car.vx *= 0.85;
          }
        } else {
          pos.z = z1;
          if (car.vz < 0) {
            car.vz *= -0.25;
            car.vx *= 0.85;
          }
        }
      }
    };
    const ci = Math.floor(pos.x / TILE);
    const cj = Math.floor(pos.z / TILE);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const rec = this.blocks.get(`${ci + di},${cj + dj}`);
        if (rec && rec.obstacles.length) testList(rec.obstacles);
      }
    }
    const ni0 = Math.floor((pos.x - 30) / TILE);
    const ni1 = Math.floor((pos.x + 30) / TILE);
    const nj0 = Math.floor((pos.z - 30) / TILE);
    const nj1 = Math.floor((pos.z + 30) / TILE);
    for (let ni = ni0; ni <= ni1; ni++) {
      for (let nj = nj0; nj <= nj1; nj++) {
        const rec = this.nodes.get(`n${ni},${nj}`);
        if (rec && rec.obstacles.length) testList(rec.obstacles);
      }
    }
  }

  storeSpotsNear(pos, range) {
    const out = [];
    const ci = Math.floor(pos.x / TILE);
    const cj = Math.floor(pos.z / TILE);
    const r2 = range * range;
    for (let di = -2; di <= 2; di++) {
      for (let dj = -2; dj <= 2; dj++) {
        const rec = this.blocks.get(`${ci + di},${cj + dj}`);
        if (!rec || !rec.storeSpots || !rec.storeSpots.length) continue;
        for (const sp of rec.storeSpots) {
          if (sp.breakKey && this.destroyed.has(sp.breakKey)) continue;
          const dx = sp.frontX - pos.x;
          const dz = sp.frontZ - pos.z;
          if (dx * dx + dz * dz <= r2) out.push(sp);
        }
      }
    }
    return out;
  }

  collideBreakables(car) {
    const pos = car.pos;
    const radius = 1.1;
    const ci = Math.floor(pos.x / TILE);
    const cj = Math.floor(pos.z / TILE);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const rec = this.blocks.get(`${ci + di},${cj + dj}`);
        if (!rec || !rec.breakables) continue;
        for (const b of rec.breakables) {
          if (!b.alive) continue;
          let hit = false;
          let nx = 0;
          let nz = 0;
          let pen = 0;
          if (b.rect) {
            const x0 = b.rect.x0 - radius;
            const x1 = b.rect.x1 + radius;
            const z0 = b.rect.z0 - radius;
            const z1 = b.rect.z1 + radius;
            if (pos.x > x0 && pos.x < x1 && pos.z > z0 && pos.z < z1) {
              const dl = pos.x - x0;
              const dr = x1 - pos.x;
              const ds = pos.z - z0;
              const dn = z1 - pos.z;
              const m = Math.min(dl, dr, ds, dn);
              if (m === dl) {
                nx = -1;
                pen = dl;
              } else if (m === dr) {
                nx = 1;
                pen = dr;
              } else if (m === ds) {
                nz = -1;
                pen = ds;
              } else {
                nz = 1;
                pen = dn;
              }
              hit = true;
            }
          } else {
            const dx = pos.x - b.x;
            const dz = pos.z - b.z;
            const rr = b.r + radius;
            const d2 = dx * dx + dz * dz;
            if (d2 < rr * rr && d2 > 1e-6) {
              const d = Math.sqrt(d2);
              nx = dx / d;
              nz = dz / d;
              pen = rr - d;
              hit = true;
            }
          }
          if (!hit) continue;
          const vn = car.vx * nx + car.vz * nz;
          const speed = Math.hypot(car.vx, car.vz);
          if (speed > 7.5 || -vn > 3.2) {
            b.alive = false;
            b.obj.visible = false;
            this.destroyed.add(b.key);
            const ux = speed > 0.01 ? car.vx / speed : nx;
            const uz = speed > 0.01 ? car.vz / speed : nz;
            if (this.debris) this.debris.burst(b.x, b.y, b.z, b.colors, b.count, ux, uz, Math.min(14, 3 + speed * 0.45));
            car.vx *= 0.88;
            car.vz *= 0.88;
          } else {
            pos.x += nx * pen;
            pos.z += nz * pen;
            if (vn < 0) {
              car.vx -= vn * nx * 1.15;
              car.vz -= vn * nz * 1.15;
              car.vx *= 0.75;
              car.vz *= 0.75;
            }
          }
        }
      }
    }
  }

  addCrosswalks(g, ni, nj, info) {
    const stripes = [];
    const dist = info.type === 'roundabout' ? ROUNDABOUT_RING + 4.6 : ROAD_HALF + 2.6;
    for (let a = 0; a < 4; a++) {
      if (!edgeOpen(ni, nj, a)) continue;
      const arm = ARMS[a];
      const ax = arm.nx * dist;
      const az = arm.nz * dist;
      for (let k = -4; k <= 4; k++) {
        const lat = k * 1.35;
        const lx = ax + arm.nz * lat;
        const lz = az - arm.nx * lat;
        if (arm.nx !== 0) stripes.push([lx, lz, 2.8, 0.62]);
        else stripes.push([lx, lz, 0.62, 2.8]);
      }
    }
    if (!stripes.length) return;
    const mesh = new THREE.InstancedMesh(geoBox, matCross(), stripes.length);
    stripes.forEach((sp, idx) => {
      this._dummy.position.set(sp[0], 0.042, sp[1]);
      this._dummy.scale.set(sp[2], 0.016, sp[3]);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.updateMatrix();
      mesh.setMatrixAt(idx, this._dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    g.add(mesh);
  }

  buildBridge(rec, g, rng, cx, cz, localZ) {
    const bw = NEON[Math.floor(rng() * NEON.length)];
    box(g, pbr.deck || matDark(), 0, 0.03, localZ, 62, 0.08, 14.4);
    for (const sz of [-1, 1]) {
      box(g, matDark(), 0, 0.62, localZ + sz * 7.3, 60, 0.95, 0.26);
      box(g, neonMat(bw, 2.0, 'bridgerail'), 0, 1.14, localZ + sz * 7.3, 60, 0.09, 0.14);
      for (let k = -2; k <= 2; k++) box(g, matDark(), k * 12, 0.85, localZ + sz * 7.3, 0.32, 1.5, 0.36);
      rec.obstacles.push({
        x0: cx - 31,
        x1: cx + 31,
        z0: cz + localZ + sz * 7.3 - 0.35,
        z1: cz + localZ + sz * 7.3 + 0.35,
      });
      for (let k = -2; k <= 2; k++) addGlow(rec, g, bw, k * 12, 1.15, localZ + sz * 7.3, 2.4, 0.28);
    }
    for (const gx of [-15, 15]) {
      const c2 = NEON[Math.floor(rng() * NEON.length)];
      for (const sz of [-1, 1]) {
        box(g, matDark(), gx, 3.1, localZ + sz * 6.9, 0.34, 6.2, 0.34);
        box(g, neonMat(c2, 1.8, 'bridgepost'), gx + 0.19, 3.1, localZ + sz * 6.9, 0.05, 5.8, 0.1);
      }
      box(g, matDark(), gx, 6.15, localZ, 0.34, 0.42, 14.1);
      box(g, neonMat(c2, 2.0, 'bridgebeam'), gx, 5.9, localZ, 0.14, 0.08, 12.4);
      addGlow(rec, g, c2, gx, 5.9, localZ, 5, 0.28);
    }
    let bl = 0;
    for (const [lx, sz] of [[-16, -1], [16, 1]]) {
      {
        const lz = localZ + sz * 6.5;
        const lg = new THREE.Group();
        lg.position.set(lx, 0, lz);
        g.add(lg);
        const lc = rng() < 0.5 ? 0x7fe9ff : 0xffc46b;
        box(lg, matDark(), 0, 2.1, 0, 0.11, 4.2, 0.11);
        box(lg, neonMat(lc, 2.6, 'lamp'), 0, 4.2, 0, 0.75, 0.08, 0.22);
        const bcone = new THREE.Mesh(getConeGeometry(), lightConeMaterial(lc));
        bcone.position.set(0, 1.4, 0);
        bcone.scale.set(0.75, 0.72, 0.75);
        bcone.renderOrder = 3;
        lg.add(bcone);
        addGlow(rec, lg, lc, 0, 4.15, 0, 2.8, 0.42);
        const key = `${rec.i},${rec.j},bl${bl++}`;
        if (rec._destroyed.has(key)) {
          lg.visible = false;
          continue;
        }
        rec.breakables.push({
          key,
          obj: lg,
          x: cx + lx,
          y: 2.1,
          z: cz + lz,
          r: 0.4,
          colors: [lc, 0x0a0d15, 0x2a2a3a],
          count: 5,
          alive: true,
        });
      }
    }
  }

  buildRiverCell(i, j) {
    const rng = mulberry32(hash2(i * 3 + 11, j * 5 + 7));
    const rec = {
      i,
      j,
      key: `${i},${j}`,
      detailed: true,
      water: true,
      group: new THREE.Group(),
      anim: [],
      markers: [],
      obstacles: [],
      glows: [],
      breakables: [],
      storeSpots: [],
      geos: [],
      _destroyed: this.destroyed,
    };
    const g = rec.group;
    const cx = (i + 0.5) * TILE;
    const cz = (j + 0.5) * TILE;
    g.position.set(cx, 0, cz);

    const water = new THREE.Mesh(geoPlane, matWater());
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.014, 0);
    water.scale.set(46, 60, 1);
    g.add(water);

    const p1 = WASH_PAIRS[Math.floor(rng() * WASH_PAIRS.length)];
    addWash(g, p1[0], p1[1], (rng() - 0.5) * 8, 0, 0, 1, 46, 34, 0.16);
    const p2 = WASH_PAIRS[Math.floor(rng() * WASH_PAIRS.length)];
    addWash(g, p2[0], p2[1], (rng() - 0.5) * 10, 0, 1, 0, 40, 26, 0.1);

    const trimC = NEON[Math.floor(rng() * NEON.length)];
    const trimM = neonMat(trimC, 1.8, 'quay');
    for (const sx of [-1, 1]) {
      box(g, matDark(), sx * 23.2, 0.22, 0, 0.5, 0.44, 46);
      box(g, trimM, sx * 23.0, 0.47, 0, 0.14, 0.07, 46);
      for (let k = -2; k <= 2; k++) addGlow(rec, g, trimC, sx * 23, 0.6, k * 10, 4.5, 0.2);
      rec.obstacles.push({ x0: cx + sx * 23.1 - 0.45, x1: cx + sx * 23.1 + 0.45, z0: cz - 23, z1: cz + 23 });
    }
    for (let k = 0; k < 3; k++) {
      const bc = NEON[Math.floor(rng() * NEON.length)];
      const bx = (rng() - 0.5) * 30;
      const bz = 4 + (rng() - 0.5) * 34;
      sph(g, neonMat(bc, 2.2, 'buoy'), bx, 0.28, bz, 0.16);
      box(g, matDark(), bx, 0.12, bz, 0.55, 0.14, 0.55);
      addGlow(rec, g, bc, bx, 0.5, bz, 2.6, 0.4);
    }

    this.buildBridge(rec, g, rng, cx, cz, -TILE / 2);

    const dashes = [];
    for (let x = -TILE / 2 + ROAD_HALF + 2; x <= TILE / 2 - ROAD_HALF - 2 - 2.6 + 0.1; x += 6) {
      dashes.push({ x: x + 1.3, y: 0.075, z: -TILE / 2, w: 2.6, d: 0.16 });
    }
    for (let z = -TILE / 2 + ROAD_HALF + 2; z <= TILE / 2 - ROAD_HALF - 2 - 2.6 + 0.1; z += 6) {
      dashes.push({ x: -TILE / 2, y: 0.045, z: z + 1.3, w: 0.16, d: 2.6 });
    }
    const dashMesh = new THREE.InstancedMesh(geoBox, matDash(), dashes.length);
    dashes.forEach((dd, idx) => {
      this._dummy.position.set(dd.x, dd.y, dd.z);
      this._dummy.scale.set(dd.w, 0.02, dd.d);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.updateMatrix();
      dashMesh.setMatrixAt(idx, this._dummy.matrix);
    });
    dashMesh.instanceMatrix.needsUpdate = true;
    g.add(dashMesh);

    finalizeGlows(rec, g);
    return rec;
  }

  addRoadMarkings(g, i, j) {
    const dashes = [];
    const dashLen = 2.6;
    const gap = 3.4;
    // south road along x at local z=-30 (nodes (i,j) -> (i+1,j))
    if (edgeOpen(i, j, 2)) {
      const leftRound = nodeInfo(i, j).type === 'roundabout';
      const rightRound = nodeInfo(i + 1, j).type === 'roundabout';
      const xStart = leftRound ? -TILE / 2 + 15 : -TILE / 2 + ROAD_HALF + 2;
      const xEnd = rightRound ? TILE / 2 - 15 : TILE / 2 - ROAD_HALF - 2;
      for (let x = xStart; x <= xEnd - dashLen; x += gap + dashLen) {
        dashes.push({ x: x + dashLen / 2, z: -TILE / 2, w: dashLen, d: 0.16 });
      }
    }
    // west road along z at local x=-30 (nodes (i,j) -> (i,j+1))
    if (edgeOpen(i, j, 0)) {
      const botRound = nodeInfo(i, j).type === 'roundabout';
      const topRound = nodeInfo(i, j + 1).type === 'roundabout';
      const zStart = botRound ? -TILE / 2 + 15 : -TILE / 2 + ROAD_HALF + 2;
      const zEnd = topRound ? TILE / 2 - 15 : TILE / 2 - ROAD_HALF - 2;
      for (let z = zStart; z <= zEnd - dashLen; z += gap + dashLen) {
        dashes.push({ x: -TILE / 2, z: z + dashLen / 2, w: 0.16, d: dashLen });
      }
    }
    if (!dashes.length) return;
    const dashMesh = new THREE.InstancedMesh(geoBox, matDash(), dashes.length);
    dashes.forEach((dd, idx) => {
      this._dummy.position.set(dd.x, 0.035, dd.z);
      this._dummy.scale.set(dd.w, 0.02, dd.d);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.updateMatrix();
      dashMesh.setMatrixAt(idx, this._dummy.matrix);
    });
    dashMesh.instanceMatrix.needsUpdate = true;
    g.add(dashMesh);
  }

  addGradientWash(rec, g, rng, i, j) {
    const pairs = 1 + (rng() < 0.35 ? 1 : 0);
    for (let k = 0; k < pairs; k++) {
      const pair = WASH_PAIRS[Math.floor(rng() * WASH_PAIRS.length)];
      const opacity = +(0.13 + rng() * 0.09).toFixed(2);
      if (rng() < 0.5) {
        if (!edgeOpen(i, j, 2)) continue;
        if (nodeInfo(i, j).type === 'roundabout' || nodeInfo(i + 1, j).type === 'roundabout') continue;
        const len = 24 + rng() * 16;
        const off = (rng() * 2 - 1) * 8;
        addWash(g, pair[0], pair[1], off, -TILE / 2, 1, 0, len, 11, opacity);
      } else {
        if (!edgeOpen(i, j, 0)) continue;
        if (nodeInfo(i, j).type === 'roundabout' || nodeInfo(i, j + 1).type === 'roundabout') continue;
        const len = 24 + rng() * 16;
        const off = (rng() * 2 - 1) * 8;
        addWash(g, pair[0], pair[1], -TILE / 2, off, 0, 1, len, 11, opacity);
      }
    }
  }

  buildNode(ni, nj, info) {
    const rng = mulberry32(hash2(ni * 13 + 5, nj * 17 + 3));
    const rec = { key: `n${ni},${nj}`, group: new THREE.Group(), anim: [], obstacles: [], glows: [], geos: [] };
    const g = rec.group;
    const wx = ni * TILE;
    const wz = nj * TILE;
    g.position.set(wx, 0, wz);
    this.addCrosswalks(g, ni, nj, info);

    if (info.type === 'four') {
      return rec;
    }

    if (info.type === 'roundabout') {
      const island = new THREE.Mesh(geoRound, matSidewalk());
      island.position.set(0, 0.15, 0);
      island.scale.set(12.8, 0.3, 12.8);
      g.add(island);
      const ringColor = NEON[Math.floor(rng() * NEON.length)];
      const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.75, 40), neonMat(ringColor, 1.8, 'rbring'));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.315;
      g.add(ring);
      const ring2 = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.65, 32), neonMat(NEON[Math.floor(rng() * NEON.length)], 1.5, 'rbring'));
      ring2.rotation.x = -Math.PI / 2;
      ring2.position.y = 0.318;
      g.add(ring2);
      addGlow(rec, g, ringColor, 0, 0.6, 0, 15, 0.22);

      const idx = Math.floor(rng() * 6);
      const bm = new THREE.MeshBasicMaterial({
        map: billboardTexture(idx),
        color: new THREE.Color(1.05, 1.05, 1.05),
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        fog: true,
      });
      const ry = rng() * Math.PI;
      box(g, matDark(), 0, 0.9, 0, 1.3, 1.2, 1.3);
      box(g, matDark(), 0, 3.2, 0, 0.32, 3.6, 0.32);
      box(g, matDark(), 0, 5.4, 0, 5.2, 6.4, 0.24, ry);
      plane(g, bm, Math.sin(ry) * 0.14, 5.4, Math.cos(ry) * 0.14, 4.9, 6.0, ry);
      plane(g, bm, -Math.sin(ry) * 0.14, 5.4, -Math.cos(ry) * 0.14, 4.9, 6.0, ry + Math.PI);
      rec.anim.push((t) => {
        bm.opacity = 0.86 + 0.14 * Math.sin(t * 6 + idx * 2) - (Math.sin(t * 37 + idx) > 0.95 ? 0.35 : 0);
      });
      addGlow(rec, g, 0xff2a8a, 0, 5.6, 0, 11, 0.2);
      for (let k = 0; k < 4; k++) {
        const ang = (Math.PI / 2) * k + Math.PI / 4;
        const lx = Math.cos(ang) * 4.1;
        const lz = Math.sin(ang) * 4.1;
        const lc = NEON[Math.floor(rng() * NEON.length)];
        sph(g, neonMat(lc, 2.2, 'rbl'), lx, 1.2, lz, 0.22);
        box(g, matDark(), lx, 0.65, lz, 0.18, 0.7, 0.18);
        addGlow(rec, g, lc, lx, 1.25, lz, 2.2, 0.4);
      }
      rec.obstacles.push({ x: wx, z: wz, r: 6.5, round: true });
      finalizeGlows(rec, g);
      return rec;
    }

    if (info.type === 't') {
      const arm = ARMS[info.blocked];
      const armGroup = new THREE.Group();
      armGroup.rotation.y = arm.ry;
      g.add(armGroup);
      const depth = 15 + rng() * 5;
      const h = 12 + rng() * 20;
      const zc = 7 + depth / 2;
      const matA = BUILDING_MATS[Math.floor(rng() * BUILDING_MATS.length)];
      box(armGroup, matSidewalk(), 0, 0.125, zc, 14.6, 0.25, depth + 0.5);
      box(armGroup, matA, 0, 0.25 + h / 2, zc + 0.2, 13.6, h, depth - 0.4);
      box(armGroup, matDark(), 0, 0.25 + h + 0.25, zc + 0.2, 8, 0.5, depth * 0.55);
      const sc = STOREFRONT_PALETTE[Math.floor(rng() * STOREFRONT_PALETTE.length)];
      plane(armGroup, storefrontMat(sc), 0, 1.65, 7.0, 10.4, 2.2, Math.PI);
      const word = SIGN_WORDS[Math.floor(rng() * SIGN_WORDS.length)];
      const signColor = NEON[Math.floor(rng() * NEON.length)];
      addSign(armGroup, word, signColor, true, -4.4, 6.6, 6.98, 1.9, 5.3, Math.PI);
      addGlow(rec, armGroup, signColor, -4.4, 6.6, 6.7, 6, 0.3);
      const word2 = SIGN_WORDS[Math.floor(rng() * SIGN_WORDS.length)];
      const signColor2 = NEON[Math.floor(rng() * NEON.length)];
      addSign(armGroup, word2, signColor2, false, 1.4, 4.6, 6.96, 4.6, 1.44, Math.PI);
      addGlow(rec, armGroup, signColor2, 1.4, 4.6, 6.7, 5, 0.26);
      box(armGroup, neonMat(signColor2, 1.8, 'band'), 0, 2.95, 7.02, 13.7, 0.16, 0.1);
      const hx = 7.3;
      const hz = depth / 2 + 0.6;
      const alongX = arm.nx !== 0;
      const ox = arm.nx * (7 + depth / 2);
      const oz = arm.nz * (7 + depth / 2);
      rec.obstacles.push({
        x0: wx + ox - (alongX ? hz : hx),
        x1: wx + ox + (alongX ? hz : hx),
        z0: wz + oz - (alongX ? hx : hz),
        z1: wz + oz + (alongX ? hx : hz),
      });
      mergeStaticChildren(armGroup, rec.geos);
      finalizeGlows(rec, g);
      return rec;
    }
    finalizeGlows(rec, g);
    return rec;
  }

  buildBlock(i, j, detailed) {
    if (isRiverCol(i)) return this.buildRiverCell(i, j);
    const rng = mulberry32(hash2(i, j));
    const rec = {
      i,
      j,
      key: `${i},${j}`,
      detailed,
      group: new THREE.Group(),
      anim: [],
      markers: [],
      obstacles: [],
      glows: [],
      breakables: [],
      storeSpots: [],
      geos: [],
      _destroyed: this.destroyed,
    };
    const g = rec.group;
    const cx = (i + 0.5) * TILE;
    const cz = (j + 0.5) * TILE;
    g.position.set(cx, 0, cz);
    const cuts = blockRoundCuts(i, j);
    rec._cuts = cuts;

    if (!cuts.length) {
      box(g, matSidewalk(), 0, 0.125, 0, BLOCK_HALF * 2, 0.25, BLOCK_HALF * 2);
    } else {
      const outline = blockOutline(i, j, 0, 6);
      const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], -p[1])));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      g.add(new THREE.Mesh(geo, matSidewalk()));
    }

    this.addRoadMarkings(g, i, j);

    if (!detailed) {
      const rects = splitLot(rng, 1 + Math.floor(rng() * 3));
      const parts = [];
      for (const r of rects) {
        const fitted = fitRect(r.x0 + 0.5, r.x1 - 0.5, r.z0 + 0.5, r.z1 - 0.5, cuts);
        if (!fitted) continue;
        const w = fitted.x1 - fitted.x0;
        const d = fitted.z1 - fitted.z0;
        const hr = rng();
        const h = hr < 0.4 ? 10 + rng() * 16 : hr < 0.78 ? 24 + rng() * 28 : 52 + rng() * 50;
        const px = (fitted.x0 + fitted.x1) / 2;
        const pz = (fitted.z0 + fitted.z1) / 2;
        box(g, BUILDING_MATS[Math.floor(rng() * BUILDING_MATS.length)], px, 0.25 + h / 2, pz, w, h, d);
        parts.push({ x0: fitted.x0, x1: fitted.x1, z0: fitted.z0, z1: fitted.z1, h, px, pz, round: null, matIdx: 0 });
      }
      if (parts.length) addBlockSigns(rec, g, rng, parts, 1 + Math.floor(rng() * 2), false);
      finalizeGlows(rec, g);
      return rec;
    }

    if (rng() < 0.62) addCurbTrim(rec, g, rng, i, j);

    const tr = rng();
    const type = tr < 0.52 ? 'tower' : tr < 0.7 ? 'market' : tr < 0.84 ? 'park' : 'plaza';
    rec.type = type;

    if (type === 'park') {
      buildPark(rec, g, rng, cuts);
    } else if (type === 'plaza') {
      buildPlaza(rec, g, rng, cuts);
    } else {
      const market = type === 'market';
      const targetCount = market ? 4 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 3);
      const rects = splitLot(rng, targetCount);
      const parts = [];
      for (const r of rects) {
        const fitted = fitRect(r.x0 + 0.5, r.x1 - 0.5, r.z0 + 0.5, r.z1 - 0.5, cuts);
        if (!fitted) continue;
        const part = buildPart(rec, g, rng, cx, cz, fitted, { lowRise: market, allowRound: !market });
        if (part) parts.push(part);
      }
      if (parts.length) {
        addStorefronts(rec, g, rng, parts);
        addBlockSigns(rec, g, rng, parts, market ? 6 + Math.floor(rng() * 2) : 4 + Math.floor(rng() * 2), true);
        addTallBillboard(rec, g, rng, parts);
        addSkybridges(rec, g, rng, parts);
        addHoloPanels(rec, g, rng, parts);
        addBuildingBeams(rec, g, rng, parts);
      }
    }

    const propCount = type === 'market' ? 3 + Math.floor(rng() * 2) : type === 'tower' ? 2 + Math.floor(rng() * 2) : type === 'park' ? 1 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 2);
    addPropsRow(rec, g, rng, cuts, propCount);
    addLamps(rec, g, rng);
    if (rng() < 0.85) addSmallBreakables(rec, g, rng, cuts);
    addSkybridgeOverRoad(rec, g, rng, i, j);
    addCables(rec, g, rng, i, j);
    addParkedBikes(rec, g, rng, cuts);
    if (rng() < 0.24) addNeonArch(rec, g, rng, i, j);

    if (nodeInfo(i + 1, j + 1).type === 'four') {
      const sg = new THREE.Group();
      sg.position.set(BLOCK_HALF - 0.6, 0, BLOCK_HALF - 0.6);
      sg.rotation.y = Math.PI / 4;
      g.add(sg);
      box(sg, matDark(), 0, 2.7, 0, 0.13, 4.8, 0.13);
      box(sg, matDark(), 0, 4.6, 0, 0.4, 1.15, 0.4);
      const redDot = sph(sg, matSignalRed(), 0, 4.97, 0.21, 0.11);
      sph(sg, matSignalAmber(), 0, 4.6, 0.21, 0.1);
      const greenDot = sph(sg, matSignalOff(), 0, 4.23, 0.21, 0.11);
      const phase = rng();
      let lastGreen = null;
      rec.anim.push((t) => {
        const green = Math.floor(t / 4 + phase * 2) % 2 === 0;
        if (green === lastGreen) return;
        lastGreen = green;
        redDot.material = green ? matSignalOff() : matSignalRed();
        greenDot.material = green ? matSignalGreen() : matSignalOff();
      });
      const skey = `${i},${j},sig`;
      if (this.destroyed.has(skey)) {
        sg.visible = false;
      } else {
        rec.breakables.push({
          key: skey,
          obj: sg,
          x: cx + BLOCK_HALF - 0.6,
          y: 3.2,
          z: cz + BLOCK_HALF - 0.6,
          r: 0.55,
          colors: [0xff2040, 0x22ff88, 0x0a0d15, 0xffd23f],
          count: 8,
          alive: true,
        });
      }
    }

    this.addGradientWash(rec, g, rng, i, j);
    finalizeGlows(rec, g);
    return rec;
  }
}
