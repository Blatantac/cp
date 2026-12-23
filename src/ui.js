import { TILE, ROAD_HALF } from './city.js';

const STORAGE_KEY = 'neon-drift-settings-v4';

export const DEFAULT_SETTINGS = {
  bloomOn: true,
  bloom: 0.6,
  rain: 0.75,
  fog: 0.0055,
  resolution: 1.0,
  fov: 62,
  musicOn: true,
  music: 0.45,
  sfx: 0.6,
  grain: 0.35,
  aberration: 0.3,
};

export function loadSettings() {
  const s = { ...DEFAULT_SETTINGS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const k of Object.keys(s)) {
        if (typeof parsed[k] === typeof s[k] && Number.isFinite(parsed[k]) !== false) s[k] = parsed[k];
      }
    }
  } catch (err) {
    /* ignore corrupt storage */
  }
  return s;
}

export function saveSettings(s) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch (err) {
    /* ignore */
  }
}

const pct = (v) => `${Math.round(v * 100)}%`;

const ROWS = [
  { key: 'bloomOn', label: 'Neon bloom', type: 'bool' },
  { key: 'bloom', label: 'Bloom strength', type: 'range', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'rain', label: 'Rain intensity', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { key: 'fog', label: 'Fog density', type: 'range', min: 0.0015, max: 0.02, step: 0.0005, fmt: (v) => v.toFixed(4) },
  { key: 'resolution', label: 'Render scale', type: 'range', min: 0.5, max: 1.5, step: 0.1, fmt: (v) => `${v.toFixed(1)}x` },
  { key: 'fov', label: 'Camera FOV', type: 'range', min: 50, max: 88, step: 1, fmt: (v) => `${Math.round(v)}°` },
  { key: 'musicOn', label: 'Synthwave radio', type: 'bool' },
  { key: 'music', label: 'Music volume', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { key: 'sfx', label: 'Engine volume', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { key: 'grain', label: 'Film grain', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { key: 'aberration', label: 'Chromatic aberration', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
];

export class SettingsMenu {
  constructor(settings, onChange) {
    this.settings = settings;
    this.onChange = onChange;
    this.el = document.getElementById('menu');
    this.rowsEl = document.getElementById('rows');
    this.selected = 0;
    this.isOpen = false;
    this.rowEls = ROWS.map((row) => {
      const div = document.createElement('div');
      div.className = 'row';
      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = row.label;
      const val = document.createElement('span');
      val.className = 'val';
      div.appendChild(label);
      div.appendChild(val);
      div.addEventListener('mouseenter', () => {
        this.selected = ROWS.indexOf(row);
        this.refresh();
      });
      this.rowsEl.appendChild(div);
      return { div, val };
    });
    this.refresh();
  }

  valueText(row) {
    const v = this.settings[row.key];
    if (row.type === 'bool') return v ? 'ON' : 'OFF';
    if (row.fmt) return row.fmt(v);
    return String(v);
  }

  refresh() {
    ROWS.forEach((row, i) => {
      const el = this.rowEls[i];
      el.val.textContent = this.valueText(row);
      el.div.classList.toggle('selected', i === this.selected);
      el.div.classList.toggle('off', row.type === 'bool' && !this.settings[row.key]);
    });
  }

  toggle(force) {
    const next = force !== undefined ? force : !this.isOpen;
    if (next === this.isOpen) return;
    this.isOpen = next;
    const panel = this.el.firstElementChild;
    const gsap = window.gsap;
    if (this.isOpen) {
      this.el.classList.remove('hidden');
      this.refresh();
      if (gsap && panel) {
        gsap.killTweensOf(panel);
        gsap.fromTo(panel, { opacity: 0, y: 26, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out' });
      }
    } else if (gsap && panel) {
      gsap.killTweensOf(panel);
      gsap.to(panel, {
        opacity: 0,
        y: 14,
        scale: 0.97,
        duration: 0.18,
        ease: 'power2.in',
        onComplete: () => {
          if (!this.isOpen) this.el.classList.add('hidden');
        },
      });
    } else {
      this.el.classList.add('hidden');
    }
  }

  adjust(row, dir) {
    if (row.type === 'bool') {
      this.settings[row.key] = !this.settings[row.key];
    } else {
      const stepped = Math.round((this.settings[row.key] + dir * row.step) / row.step) * row.step;
      const clamped = Math.min(row.max, Math.max(row.min, stepped));
      this.settings[row.key] = +clamped.toFixed(4);
    }
    this.commit(row.key);
  }

  commit(key) {
    saveSettings(this.settings);
    this.refresh();
    this.onChange(key);
  }

  handleKey(e) {
    if (!this.isOpen) return false;
    const row = ROWS[this.selected];
    if (e.code === 'ArrowUp') {
      this.selected = (this.selected + ROWS.length - 1) % ROWS.length;
      this.refresh();
    } else if (e.code === 'ArrowDown') {
      this.selected = (this.selected + 1) % ROWS.length;
      this.refresh();
    } else if (e.code === 'ArrowLeft') {
      this.adjust(row, -1);
    } else if (e.code === 'ArrowRight') {
      this.adjust(row, 1);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      if (row.type === 'bool') this.adjust(row, 1);
    }
    return true;
  }
}

function drawMinimap(ctx, car, markers, traffic) {
  const W = 320;
  const C = 160;
  const R = 150;
  const s = 1.15;
  const px = car.pos.x;
  const pz = car.pos.z;
  ctx.clearRect(0, 0, W, W);
  ctx.save();
  ctx.beginPath();
  ctx.arc(C, C, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(7,6,20,0.82)';
  ctx.fillRect(0, 0, W, W);

  ctx.strokeStyle = '#2a2850';
  ctx.lineWidth = ROAD_HALF * 2 * s;
  ctx.beginPath();
  const gx0 = Math.floor((px - 140) / TILE) * TILE;
  for (let gx = gx0; gx <= px + 140; gx += TILE) {
    const mx = C + (gx - px) * s;
    ctx.moveTo(mx, 0);
    ctx.lineTo(mx, W);
  }
  const gz0 = Math.floor((pz - 140) / TILE) * TILE;
  for (let gz = gz0; gz <= pz + 140; gz += TILE) {
    const my = C + (gz - pz) * s;
    ctx.moveTo(0, my);
    ctx.lineTo(W, my);
  }
  ctx.stroke();

  for (const mk of markers) {
    const dx = mk.x - px;
    const dz = mk.z - pz;
    if (Math.abs(dx) > 132 || Math.abs(dz) > 132) continue;
    ctx.fillStyle = `#${mk.color.toString(16).padStart(6, '0')}`;
    ctx.beginPath();
    ctx.arc(C + dx * s, C + dz * s, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const t of traffic.cars) {
    const dx = t.pos.x - px;
    const dz = t.pos.z - pz;
    if (Math.abs(dx) > 132 || Math.abs(dz) > 132) continue;
    ctx.beginPath();
    ctx.arc(C + dx * s, C + dz * s, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const fx = Math.sin(car.yaw);
  const fz = Math.cos(car.yaw);
  const rx = -fz;
  const rz = fx;
  ctx.fillStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(C + fx * 9, C + fz * 9);
  ctx.lineTo(C - fx * 6 + rx * 5.5, C - fz * 6 + rz * 5.5);
  ctx.lineTo(C - fx * 6 - rx * 5.5, C - fz * 6 - rz * 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();

  ctx.strokeStyle = 'rgba(0,240,255,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(C, C, R, 0, Math.PI * 2);
  ctx.stroke();
}

export class HUD {
  constructor() {
    this.speedEl = document.getElementById('speed');
    this.boostEl = document.getElementById('boostBar');
    this.canvas = document.getElementById('minimap');
    this.ctx = this.canvas.getContext('2d');
    this.mapTimer = -1;
    this.hudTimer = -1;
    this.lastSpeed = -1;
    this.lastBoost = -1;
    this.lastActive = null;
  }

  update(car, city, traffic, time = 0) {
    if (time - this.hudTimer >= 0.05) {
      this.hudTimer = time;
      const sp = Math.round(car.speedKmh);
      if (sp !== this.lastSpeed) {
        this.lastSpeed = sp;
        this.speedEl.textContent = String(sp);
      }
      const bp = Math.round(car.boost * 100);
      if (bp !== this.lastBoost) {
        this.lastBoost = bp;
        this.boostEl.style.width = `${bp}%`;
      }
      if (car.boosting !== this.lastActive) {
        this.lastActive = car.boosting;
        this.boostEl.classList.toggle('active', car.boosting);
      }
    }
    if (time - this.mapTimer >= 0.08) {
      this.mapTimer = time;
      drawMinimap(this.ctx, car, city.markers(), traffic);
    }
  }
}
