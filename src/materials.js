import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const pbr = {
  road: null,
  pavement: null,
  darkMetal: null,
  hdrTexture: null,
  lampTemplate: null,
  lampHeight: 5.2,
  metal: null,
  metalBlue: null,
  metalPlain: null,
  panelA: null,
  panelB: null,
  fabric: null,
  deck: null,
};

function loadTex(loader, url, srgb, aniso) {
  return new Promise((resolve) => {
    loader.load(
      url,
      (t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = aniso;
        resolve(t);
      },
      undefined,
      () => {
        console.warn('[assets] texture failed:', url);
        resolve(null);
      }
    );
  });
}

function setRepeat(set, rx, ry, maps = ['diff', 'nor', 'rough', 'ao', 'metal']) {
  if (!set) return;
  for (const m of maps) {
    const t = set[m];
    if (t) t.repeat.set(rx, ry);
  }
}

async function loadSet(tl, base, aniso, maps) {
  const out = {};
  const entries = await Promise.all(
    maps.map((m) => loadTex(tl, `${base}_${m === 'nor' ? 'nor_gl' : m}.jpg`, m === 'diff', aniso))
  );
  maps.forEach((m, i) => {
    out[m] = entries[i];
  });
  return out;
}

export async function loadPBR(renderer, manager) {
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const tl = new THREE.TextureLoader(manager);

  const [road, pavement, metal, metalBlue, metalPlain, panelA, panelB, fabric] = await Promise.all([
    loadSet(tl, './assets/textures/road/road_damaged', aniso, ['diff', 'nor', 'rough', 'ao']),
    loadSet(tl, './assets/textures/pavement/pavement_02', aniso, ['diff', 'nor', 'rough', 'ao']),
    loadSet(tl, './assets/textures/metal/metal_plate_02', aniso, ['diff', 'nor', 'rough', 'ao', 'metal']),
    loadSet(tl, './assets/textures/metal_blue/blue_metal_plate', aniso, ['diff', 'nor', 'rough', 'ao']),
    loadSet(tl, './assets/textures/metal_plain/metal_plate', aniso, ['diff', 'nor', 'rough', 'metal']),
    loadSet(tl, './assets/textures/panel_a/factory_wall', aniso, ['diff', 'nor', 'rough', 'ao']),
    loadSet(tl, './assets/textures/panel_b/painted_metal_shutter', aniso, ['diff', 'nor', 'rough', 'ao']),
    loadSet(tl, './assets/textures/fabric/denim_fabric', aniso, ['diff', 'nor', 'rough']),
  ]);

  pbr.metal = metal;
  pbr.metalBlue = metalBlue;
  pbr.metalPlain = metalPlain;
  pbr.panelA = panelA;
  pbr.panelB = panelB;
  pbr.fabric = fabric;

  pbr.road = {
    ...road,
    material: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x4e5062),
      map: road.diff,
      normalMap: road.nor,
      roughnessMap: road.rough,
      aoMap: road.ao,
      aoMapIntensity: 0.9,
      roughness: 0.55,
      metalness: 0.55,
      clearcoat: 0.28,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.12,
    }),
  };
  if (road.nor) pbr.road.material.normalScale.set(0.55, 0.55);

  if (road.diff) {
    const cloneMap = (t) => {
      if (!t) return null;
      const c = t.clone();
      c.needsUpdate = true;
      return c;
    };
    const d = cloneMap(road.diff);
    const n = cloneMap(road.nor);
    const r = cloneMap(road.rough);
    for (const t of [d, n, r]) if (t) t.repeat.set(8, 2);
    pbr.deck = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x5b5e6d),
      map: d,
      normalMap: n,
      roughnessMap: r,
      roughness: 0.6,
      metalness: 0.5,
      envMapIntensity: 1.1,
    });
    if (n) pbr.deck.normalScale.set(0.6, 0.6);
  }

  setRepeat(pavement, 9, 9);
  pbr.pavement = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x8d90a2),
    map: pavement.diff,
    normalMap: pavement.nor,
    roughnessMap: pavement.rough,
    aoMap: pavement.ao,
    aoMapIntensity: 0.8,
    roughness: 0.72,
    metalness: 0.35,
    envMapIntensity: 1.35,
  });
  if (pavement.nor) pbr.pavement.normalScale.set(0.9, 0.9);

  setRepeat(metal, 3, 3);
  pbr.darkMetal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x3f4658),
    map: metal.diff,
    normalMap: metal.nor,
    roughnessMap: metal.rough,
    aoMap: metal.ao,
    metalnessMap: metal.metal,
    aoMapIntensity: 0.8,
    roughness: 0.62,
    metalness: 1.0,
    envMapIntensity: 2.0,
  });
  if (metal.nor) pbr.darkMetal.normalScale.set(0.85, 0.85);

  setRepeat(metalBlue, 3, 3);
  setRepeat(metalPlain, 3, 3);
  setRepeat(panelA, 3, 4);
  setRepeat(panelB, 2.5, 4);
  setRepeat(fabric, 2, 2);

  try {
    const hdr = await new RGBELoader(manager).loadAsync('./assets/hdri/shanghai_bund_1k.hdr');
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    pbr.hdrTexture = hdr;
  } catch (err) {
    console.warn('[assets] HDRI failed, using procedural environment fallback', err);
    pbr.hdrTexture = null;
  }

  try {
    const gltf = await new GLTFLoader(manager).loadAsync('./assets/models/street_lamp_01/street_lamp_01.gltf');
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const geos = [];
    let firstMat = null;
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (!firstMat) firstMat = o.material;
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
      }
      g.applyMatrix4(o.matrixWorld);
      geos.push(g);
    });
    let merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (geos.length > 1) for (const g of geos) g.dispose();
    if (!merged) throw new Error('lamp merge failed');
    merged.computeBoundingBox();
    const box = merged.boundingBox;
    const size = new THREE.Vector3();
    box.getSize(size);
    const height = Math.max(0.001, size.y);
    const scale = pbr.lampHeight / height;
    const center = new THREE.Vector3();
    box.getCenter(center);
    merged.translate(-center.x, -box.min.y, -center.z);
    merged.scale(scale, scale, scale);
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, firstMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const wrapper = new THREE.Group();
    wrapper.add(mesh);
    pbr.lampTemplate = wrapper;
  } catch (err) {
    console.warn('[assets] street lamp model failed, using primitive lamps', err);
    pbr.lampTemplate = null;
  }
}

export function buildEnvironmentTexture(renderer) {
  if (pbr.hdrTexture) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromEquirectangular(pbr.hdrTexture);
    pmrem.dispose();
    pbr.hdrTexture.dispose();
    pbr.hdrTexture = null;
    return rt.texture;
  }
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060313);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const panels = [
    [0x00f0ff, -22, 9, -12, 16, 14, 2],
    [0xff2a6d, 22, 7, 8, 12, 12, 2],
    [0xffb000, 0, 16, -30, 22, 5, 2],
    [0xb14cff, 10, 6, 26, 18, 11, 2],
    [0x39ff88, -25, 5, 14, 8, 9, 2],
    [0xff5e3a, 0, 20, 30, 26, 4, 2],
  ];
  for (const [c, x, y, z, w, h, d] of panels) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.8) }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    envScene.add(m);
  }
  const floor = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x05040c }));
  floor.position.y = -0.5;
  floor.scale.set(200, 1, 200);
  envScene.add(floor);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.04, 0.1, 300);
  pmrem.dispose();
  return rt.texture;
}
