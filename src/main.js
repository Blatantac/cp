import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { City, glowUniforms, TILE, nodeInfo, edgeOpen } from './city.js';
import { PlayerCar } from './car.js';
import { Traffic } from './traffic.js';
import { Rain } from './rain.js';
import { GameAudio } from './audio.js';
import { asphaltColorTexture, asphaltRoughnessTexture } from './textures.js';
import { SettingsMenu, HUD, loadSettings, saveSettings } from './ui.js';
import { Debris } from './debris.js';

const settings = loadSettings();

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_COLOR = 0x1a0e33;
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, settings.fog);

const camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.1, 900);

function buildEnvironment() {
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
    [0xff2a6d, -30, 3, 0, 2, 3, 26],
    [0x00f0ff, 28, 4, -6, 2, 3, 24],
    [0xffe066, 0, 3, -34, 24, 2.4, 2],
    [0x39ff88, 0, 4, 32, 20, 2.4, 2],
    [0xb14cff, -18, 6, 18, 2, 4, 14],
    [0xff5e3a, 16, 6, -18, 2, 4, 12],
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
scene.environment = buildEnvironment();

scene.add(new THREE.HemisphereLight(0x6a5cff, 0x100818, 0.5));
const moon = new THREE.DirectionalLight(0x8fb8ff, 0.45);
moon.position.set(30, 60, -20);
scene.add(moon);

const groundColorTex = asphaltColorTexture();
const groundRoughTex = asphaltRoughnessTexture();
const groundMat = new THREE.MeshStandardMaterial({
  map: groundColorTex,
  roughnessMap: groundRoughTex,
  metalness: 0.75,
  roughness: 0.5,
  envMapIntensity: 1.3,
});
const GROUND_TILE = 100;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = 0;
scene.add(ground);

const city = new City(scene);
const debris = new Debris(scene);
city.debris = debris;
const car = new PlayerCar(scene);
const traffic = new Traffic(scene);
const rain = new Rain(scene);
const audio = new GameAudio();
const hud = new HUD();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), settings.bloom, 0.55, 0.85);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

function applyResolution() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * settings.resolution;
  renderer.setPixelRatio(Math.min(Math.max(dpr, 0.5), 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
}

function applySetting(key) {
  scene.fog.density = settings.fog;
  bloomPass.strength = settings.bloomOn ? settings.bloom : 0;
  bloomPass.enabled = settings.bloomOn && settings.bloom > 0.001;
  audio.setVolumes(settings.musicOn ? settings.music : 0, settings.sfx);
  if (key === 'resolution' || key === 'init') applyResolution();
}

const menu = new SettingsMenu(settings, applySetting);

const keys = new Set();
let loadingEl = document.getElementById('loading');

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
traffic.init(car.pos);
city.update(car.pos, Infinity);
applySetting('init');

const clock = new THREE.Clock();
let elapsed = 0;
let fpsAcc = 0;
let fpsFrames = 0;
const fpsEl = document.getElementById('fps');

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
  const groundU = car.pos.x / GROUND_TILE;
  const groundV = -car.pos.z / GROUND_TILE;
  groundColorTex.offset.set(groundU, groundV);
  groundRoughTex.offset.set(groundU, groundV);
  car.updateCamera(dt, camera, settings.fov);
  rain.update(elapsed, camera.position, settings.rain);
  glowUniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  glowUniforms.uFogDensity.value = settings.fog;
  hud.update(car, city, traffic);
  composer.render();

  if (loadingEl) {
    loadingEl.remove();
    loadingEl = null;
  }
}

window.__neon = { car, city, traffic, settings, renderer, scene, camera };
frame();
