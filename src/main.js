import * as THREE from 'three';
import { City, glowUniforms, TILE, nodeInfo, edgeOpen, initBuildingMaterials } from './city.js';
import { PlayerCar } from './car.js';
import { Traffic } from './traffic.js';
import { Rain } from './rain.js';
import { GameAudio } from './audio.js';
import { SettingsMenu, HUD, loadSettings, saveSettings } from './ui.js';
import { Debris } from './debris.js';
import { loadPBR, pbr, buildEnvironmentTexture } from './materials.js';
import { createPostFX } from './postfx.js';
import { waterMaterial, updateWater } from './shaders/water.js';
import { skyMaterial, updateSky } from './shaders/sky.js';
import { updateLightCones } from './shaders/lightcone.js';
import { NeonMotes } from './shaders/particles.js';
import { SkyLife } from './skylife.js';
import { GroundMist } from './shaders/mist.js';
import { updateBuildingBeams } from './shaders/buildingbeams.js';

const settings = loadSettings();
let loadingEl = document.getElementById('loading');
const setLoading = (text) => {
  if (loadingEl) loadingEl.textContent = text;
};

const manager = new THREE.LoadingManager();
manager.onProgress = (url, loaded, total) => {
  setLoading(`LOADING ASSETS ${loaded}/${total}`);
};

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

await loadPBR(renderer, manager);
initBuildingMaterials();

const scene = new THREE.Scene();
const FOG_COLOR = 0x1a0e33;
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, settings.fog);

const camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.1, 900);

scene.environment = buildEnvironmentTexture(renderer);

const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 12), skyMaterial);
skyMesh.renderOrder = -10;
skyMesh.frustumCulled = false;
scene.add(skyMesh);

scene.add(new THREE.HemisphereLight(0x6a5cff, 0x100818, 0.36));
const moon = new THREE.DirectionalLight(0x9ab8ff, 1.15);
moon.castShadow = true;
moon.shadow.mapSize.set(1536, 1536);
moon.shadow.camera.left = -58;
moon.shadow.camera.right = 58;
moon.shadow.camera.top = 58;
moon.shadow.camera.bottom = -58;
moon.shadow.camera.near = 1;
moon.shadow.camera.far = 170;
moon.shadow.bias = -0.0005;
moon.shadow.normalBias = 0.04;
scene.add(moon);
scene.add(moon.target);

const GROUND_TILE = 12;
const groundMat = pbr.road ? pbr.road.material : new THREE.MeshStandardMaterial({ color: 0x0a0c16, roughness: 0.6, metalness: 0.5 });
const roadTex = pbr.road;
if (roadTex) {
  for (const t of [roadTex.diff, roadTex.nor, roadTex.rough, roadTex.ao]) {
    if (!t) continue;
    t.repeat.set(1600 / GROUND_TILE, 1600 / GROUND_TILE);
  }
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = 0;
ground.receiveShadow = true;
scene.add(ground);

const city = new City(scene);
const debris = new Debris(scene);
city.debris = debris;
const car = new PlayerCar(scene);
const traffic = new Traffic(scene);
traffic.city = city;
const rain = new Rain(scene);
const motes = new NeonMotes(scene);
const skyLife = new SkyLife(scene);
const mist = new GroundMist(scene);
const audio = new GameAudio();
const hud = new HUD();
const postfx = createPostFX(renderer, scene, camera, settings);
const composer = postfx.composer;

function applyResolution() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * settings.resolution;
  renderer.setPixelRatio(Math.min(Math.max(dpr, 0.5), 2));
  composer.setSize(window.innerWidth, window.innerHeight);
}

function applySetting(key) {
  scene.fog.density = settings.fog;
  postfx.apply(settings);
  audio.setVolumes(settings.musicOn ? settings.music : 0, settings.sfx);
  if (key === 'resolution' || key === 'init') applyResolution();
}

const menu = new SettingsMenu(settings, applySetting);

const keys = new Set();

window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || e.code === 'Escape') {
    e.preventDefault();
    menu.toggle();
    keys.clear();
    return;
  }
  if (menu.isOpen) {
    if (menu.handleKey(e)) e.preventDefault();
    return;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  audio.start();
  audio.setVolumes(settings.musicOn ? settings.music : 0, settings.sfx);
  if (e.code === 'KeyR') car.reset();
  if (e.code === 'KeyM') {
    settings.musicOn = !settings.musicOn;
    saveSettings(settings);
    applySetting('musicOn');
    menu.refresh();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applyResolution();
});

function findStart() {
  for (let r = 0; r < 8; r++) {
    for (let di = -r; di <= r; di++) {
      for (let dj = -r; dj <= r; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        if (nodeInfo(di, dj).type !== 'four') continue;
        let ok = true;
        for (let a = 0; a < 4; a++) {
          if (!edgeOpen(di, dj, a)) {
            ok = false;
            break;
          }
        }
        if (ok) return { x: di * TILE, z: dj * TILE };
      }
    }
  }
  return { x: 0, z: 0 };
}
const start = findStart();
car.pos.set(start.x, 0, start.z);
car.snapCamera();
setLoading('BUILDING CITY...');
traffic.init(car.pos);
skyLife.init(car.pos);
city.update(car.pos, Infinity);
applySetting('init');

const clock = new THREE.Clock();
let elapsed = 0;
let fpsAcc = 0;
let fpsFrames = 0;
const fpsEl = document.getElementById('fps');
let loadingFading = false;

function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  elapsed += dt;
  fpsAcc += Math.min(rawDt, 0.5);
  fpsFrames++;
  if (fpsAcc >= 0.5) {
    if (fpsEl) fpsEl.textContent = `FPS ${Math.round(fpsFrames / fpsAcc)}`;
    fpsAcc = 0;
    fpsFrames = 0;
  }

  const input = {
    forward: keys.has('KeyW') || keys.has('ArrowUp'),
    back: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
    handbrake: keys.has('Space'),
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };

  if (!menu.isOpen) {
    const steps = Math.min(4, Math.max(1, Math.ceil(dt / 0.02)));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      car.update(sdt, input, city);
      traffic.update(sdt, car, elapsed + s * sdt);
      debris.update(sdt);
    }
    audio.update(dt, Math.min(1, Math.abs(car.vf) / 54), input.forward ? 1 : 0);
  } else {
    audio.update(dt, 0, 0);
  }

  city.update(car.pos);
  city.animate(elapsed);
  ground.position.set(car.pos.x, 0, car.pos.z);
  if (roadTex) {
    const gu = car.pos.x / GROUND_TILE;
    const gv = -car.pos.z / GROUND_TILE;
    for (const t of [roadTex.diff, roadTex.nor, roadTex.rough, roadTex.ao]) {
      if (t) t.offset.set(gu, gv);
    }
  }
  moon.position.set(car.pos.x + 34, 62, car.pos.z - 26);
  moon.target.position.set(car.pos.x, 0, car.pos.z);
  skyMesh.position.copy(camera.position);
  car.updateCamera(dt, camera, settings.fov);
  skyMesh.position.copy(camera.position);
  skyLife.update(dt, car.pos, elapsed, camera.position, settings.fog);
  mist.update(elapsed, camera.position, settings.fog);
  rain.update(elapsed, camera.position, settings.rain);
  updateWater(elapsed, camera.position, scene.fog.color, settings.fog);
  updateSky(elapsed);
  updateLightCones(elapsed, camera.position, settings.fog);
  updateBuildingBeams(elapsed, camera.position, settings.fog);
  motes.update(elapsed, camera.position, renderer.getPixelRatio());
  glowUniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  glowUniforms.uFogDensity.value = settings.fog;
  hud.update(car, city, traffic, elapsed);
  composer.render();

  if (loadingEl && !loadingFading) {
    loadingFading = true;
    const el = loadingEl;
    if (window.gsap) {
      window.gsap.to(el, {
        opacity: 0,
        duration: 0.6,
        ease: 'power2.out',
        onComplete: () => {
          el.remove();
          loadingEl = null;
        },
      });
    } else {
      el.remove();
      loadingEl = null;
    }
  }
}

window.__neon = { car, city, traffic, settings, renderer, scene, camera, postfx, pbr, mist, skyLife };
frame();
