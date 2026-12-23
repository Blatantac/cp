import * as THREE from 'three';

const cache = new Map();

function toCss(color) {
  return '#' + color.toString(16).padStart(6, '0');
}

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(key, w, h, draw, opts = {}) {
  if (cache.has(key)) return cache.get(key);
  const scale = opts.scale || 1;
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext('2d');
  if (scale !== 1) ctx.scale(scale, scale);
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  cache.set(key, t);
  return t;
}

export function glowTexture() {
  return canvasTex('glow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.14)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, { scale: 2 });
}

export function streakTexture() {
  return canvasTex('streak', 64, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const fx = Math.sin((Math.PI * x) / (w - 1));
        const fy = Math.pow(1 - y / (h - 1), 2.4);
        const a = Math.pow(fx, 3.4) * fy;
        const i = (y * w + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

const JP_FONT = '"Yu Gothic UI","Yu Gothic","Hiragino Sans","Hiragino Kaku Gothic ProN","Meiryo","MS Gothic","Noto Sans JP",sans-serif';

export function signTexture(text, color, vertical) {
  const css = toCss(color);
  const key = `sign:${text}:${color}:${vertical ? 'v' : 'h'}`;
  const w = vertical ? 160 : 512;
  const h = vertical ? 448 : 160;
  return canvasTex(key, w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(5,4,15,0.92)';
    roundRect(ctx, 5, 5, w - 10, h - 10, 14);
    ctx.fill();

    ctx.shadowColor = css;
    ctx.shadowBlur = 20;
    ctx.strokeStyle = css;
    ctx.lineWidth = 6;
    roundRect(ctx, 10, 10, w - 20, h - 20, 12);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    roundRect(ctx, 17, 17, w - 34, h - 34, 8);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = css;
    ctx.shadowBlur = 26;
    ctx.fillStyle = mix(css, '#ffffff', 0.72);
    ctx.strokeStyle = css;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';

    if (vertical) {
      const chars = [...text];
      const step = Math.min(106, 372 / chars.length);
      const fontPx = Math.min(100, step * 0.92);
      ctx.font = `900 ${fontPx}px ${JP_FONT}`;
      const startY = h / 2 - ((chars.length - 1) * step) / 2;
      chars.forEach((ch, i) => {
        const y = startY + i * step;
        ctx.strokeText(ch, w / 2, y);
        ctx.fillText(ch, w / 2, y);
      });
    } else {
      let fontPx = 104;
      ctx.font = `900 ${fontPx}px ${JP_FONT}`;
      const maxW = w - 64;
      let m = ctx.measureText(text).width;
      if (m > maxW) {
        fontPx = Math.floor((fontPx * maxW) / m);
        ctx.font = `900 ${fontPx}px ${JP_FONT}`;
      }
      ctx.strokeText(text, w / 2, h / 2 + 4);
      ctx.fillText(text, w / 2, h / 2 + 4);
    }
  });
}

export function billboardTexture(index) {
  const key = `billboard:${index}`;
  return canvasTex(key, 512, 640, (ctx, w, h) => {
    const themes = [
      { a: '#2b0b4a', b: '#ff2a8a', c: '#00f0ff', kanji: '電脳少女', sub: 'ELECTRIC DREAM', neon: '#ff5ab8' },
      { a: '#050b30', b: '#ff7a18', c: '#ffe066', kanji: 'ネオ東京', sub: 'NEO TOKYO 2099', neon: '#ff9633' },
      { a: '#04202a', b: '#00d8ff', c: '#aaffee', kanji: 'サイバーソーダ', sub: 'CYBER SODA', neon: '#5ff2ff' },
      { a: '#1a0430', b: '#8a2bff', c: '#39ff88', kanji: '未来通信', sub: 'FUTURE LINK', neon: '#b46bff' },
      { a: '#2a0410', b: '#ff2a4d', c: '#ffd23f', kanji: '機動警察', sub: 'MECHA DIVISION', neon: '#ff5a5a' },
      { a: '#041a24', b: '#00ffc8', c: '#ff2ad0', kanji: '夜光ホテル', sub: 'NOCTURNE HOTEL', neon: '#ff4fd8' },
    ];
    const t = themes[index % themes.length];
    const mi = index % themes.length;

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, t.a);
    g.addColorStop(1, '#03020a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    if (mi === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = '#170a33';
      ctx.beginPath();
      ctx.ellipse(w / 2, 330, 150, 185, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8ac8';
      ctx.beginPath();
      ctx.arc(w / 2, 310, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.a;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 135, 270);
      ctx.quadraticCurveTo(w / 2 - 90, 140, w / 2, 165);
      ctx.quadraticCurveTo(w / 2 + 90, 140, w / 2 + 135, 270);
      ctx.quadraticCurveTo(w / 2 + 80, 230, w / 2 + 55, 255);
      ctx.lineTo(w / 2 - 55, 255);
      ctx.quadraticCurveTo(w / 2 - 80, 230, w / 2 - 135, 270);
      ctx.fill();
      for (const sx of [-44, 44]) {
        ctx.fillStyle = t.c;
        ctx.shadowColor = t.c;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.ellipse(w / 2 + sx, 300, 24, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#06131a';
        ctx.beginPath();
        ctx.ellipse(w / 2 + sx, 302, 10, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(w / 2 + sx - 7, 288, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mi === 1) {
      ctx.fillStyle = t.b;
      ctx.beginPath();
      ctx.arc(w / 2, 330, 150, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.a;
      for (let i = 0; i < 8; i++) {
        const yy = 320 + i * 20;
        ctx.fillRect(0, yy, w, 4 + i * 1.5);
      }
      ctx.strokeStyle = t.c;
      ctx.lineWidth = 3;
      ctx.shadowColor = t.c;
      ctx.shadowBlur = 12;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 18, 470);
        ctx.lineTo(w / 2 + i * 130, 620);
        ctx.stroke();
      }
      for (let i = 0; i < 5; i++) {
        const yy = 480 + i * i * 7 + i * 18;
        ctx.beginPath();
        ctx.moveTo(0, yy);
        ctx.lineTo(w, yy);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else if (mi === 2) {
      const g2 = ctx.createLinearGradient(0, 0, w, 0);
      g2.addColorStop(0, '#00d8ff');
      g2.addColorStop(1, '#0070ff');
      ctx.fillStyle = g2;
      roundRect(ctx, w / 2 - 88, 170, 176, 300, 26);
      ctx.fill();
      ctx.strokeStyle = '#d8ffff';
      ctx.lineWidth = 8;
      roundRect(ctx, w / 2 - 88, 170, 176, 300, 26);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(w / 2 - 50 + ((i * 53) % 110), 230 + i * 28, 7 + (i % 3) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = t.c;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w / 2 + 90, 240);
      ctx.lineTo(w / 2 + 170, 200);
      ctx.lineTo(w / 2 + 150, 330);
      ctx.stroke();
      ctx.fillStyle = t.c;
      ctx.beginPath();
      ctx.arc(w / 2, 130, 52, 0, Math.PI * 2);
      ctx.fill();
    } else if (mi === 3) {
      ctx.strokeStyle = t.neon;
      ctx.shadowColor = t.neon;
      ctx.shadowBlur = 22;
      ctx.lineWidth = 8;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(w / 2, 330, 60 + i * 34, 0.3 + i * 0.2, Math.PI * 1.6);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = t.c;
      ctx.beginPath();
      ctx.moveTo(w / 2, 240);
      ctx.lineTo(w / 2 + 62, 330);
      ctx.lineTo(w / 2, 420);
      ctx.lineTo(w / 2 - 62, 330);
      ctx.closePath();
      ctx.fill();
    } else if (mi === 4) {
      ctx.fillStyle = '#12040a';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 130, 190);
      ctx.lineTo(w / 2 - 90, 250);
      ctx.lineTo(w / 2 - 140, 250);
      ctx.lineTo(w / 2 - 110, 460);
      ctx.lineTo(w / 2 - 50, 460);
      ctx.lineTo(w / 2 - 80, 300);
      ctx.lineTo(w / 2 + 80, 300);
      ctx.lineTo(w / 2 + 50, 460);
      ctx.lineTo(w / 2 + 110, 460);
      ctx.lineTo(w / 2 + 140, 250);
      ctx.lineTo(w / 2 + 90, 250);
      ctx.lineTo(w / 2 + 130, 190);
      ctx.lineTo(w / 2 + 60, 220);
      ctx.lineTo(w / 2, 260);
      ctx.lineTo(w / 2 - 60, 220);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.shadowColor = '#ffd23f';
      ctx.shadowBlur = 18;
      ctx.fillRect(w / 2 - 86, 318, 62, 18);
      ctx.fillRect(w / 2 + 24, 318, 62, 18);
      ctx.fillStyle = '#ff2a4d';
      ctx.fillRect(w / 2 - 26, 388, 52, 58);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,90,90,0.5)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        ctx.strokeRect(w / 2 - 120 + i * 10, 200 + i * 60, 240 - i * 20, 40);
      }
    } else {
      const grd = ctx.createLinearGradient(0, 200, 0, 480);
      grd.addColorStop(0, 'rgba(0,255,200,0.15)');
      grd.addColorStop(1, 'rgba(255,42,208,0.35)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 200, w, 330);
      for (let i = 0; i < 9; i++) {
        const bx = 50 + i * 52 + (i % 3) * 8;
        const bh = 90 + ((i * 73) % 160);
        ctx.fillStyle = i % 2 ? '#06141c' : '#0b0a20';
        ctx.fillRect(bx, 470 - bh, 40, bh);
        ctx.fillStyle = i % 3 === 0 ? t.c : t.neon;
        ctx.globalAlpha = 0.75;
        for (let k = 0; k < 6; k++) ctx.fillRect(bx + 6, 480 - bh + k * (bh / 7), 28, 4);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = t.c;
      ctx.beginPath();
      ctx.arc(w / 2, 190, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#041018';
      ctx.beginPath();
      ctx.ellipse(w / 2 - 26, 184, 12, 22, 0, 0, Math.PI * 2);
      ctx.ellipse(w / 2 + 26, 184, 12, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fontPx = t.kanji.length > 4 ? 66 : 84;
    ctx.font = `900 ${fontPx}px ${JP_FONT}`;
    ctx.shadowColor = t.neon;
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t.kanji, w / 2, 62);
    ctx.shadowBlur = 0;
    ctx.font = `700 26px "Consolas","SF Mono",monospace`;
    ctx.fillStyle = t.c;
    ctx.fillText(t.sub, w / 2, 130);

    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.font = `700 24px "Consolas",monospace`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('24H // 新宿', w / 2, 610);
  }, { scale: 2 });
}

export function windowsTexture(variant) {
  return canvasTex(`windows:${variant}`, 256, 512, (ctx, w, h) => {
    const rng = rngFrom(1337 + variant * 97);
    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, w, h);
    const cols = 10 + (variant % 3) * 2;
    const rows = 26 + (variant % 4) * 3;
    const cw = w / cols;
    const ch = h / rows;
    const lit = ['#ffd58a', '#8fe6ff', '#ff7ab8', '#9dffc8', '#e8e0ff', '#ffb45e', '#ff6b5e', '#5ec8ff'];
    for (let r = 0; r < rows; r++) {
      const floorDark = rng() < 0.18;
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 4;
        const y = r * ch + 4;
        const ww = cw - 8;
        const wh = ch - 8;
        if (!floorDark && rng() < 0.32) {
          const col = lit[Math.floor(rng() * lit.length)];
          ctx.globalAlpha = 0.3 + rng() * 0.6;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, ww, wh);
          if (rng() < 0.25) {
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = '#04060c';
            ctx.fillRect(x, y + wh * 0.5, ww, wh * 0.5);
          }
        } else {
          ctx.globalAlpha = 1;
          ctx.fillStyle = rng() < 0.5 ? '#0a0e18' : '#080b14';
          ctx.fillRect(x, y, ww, wh);
        }
      }
    }
    ctx.globalAlpha = 1;
  }, { repeat: [1, 1], scale: 2 });
}

export function bandTexture(variant) {
  return canvasTex(`bands:${variant}`, 256, 512, (ctx, w, h) => {
    const rng = rngFrom(4242 + variant * 131);
    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, w, h);
    const rows = 26;
    const ch = h / rows;
    const lit = ['#ffd58a', '#8fe6ff', '#ff7ab8', '#9dffc8', '#e8e0ff', '#ffb45e', '#6fd0ff'];
    for (let r = 0; r < rows; r++) {
      if (rng() < 0.38) {
        const col = lit[Math.floor(rng() * lit.length)];
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.3 + rng() * 0.6;
        ctx.fillRect(3, r * ch + 4, w - 6, ch - 8);
        if (rng() < 0.55) {
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = '#04060c';
          const n = 1 + Math.floor(rng() * 3);
          for (let k = 0; k < n; k++) {
            const sx = rng() * w;
            ctx.fillRect(sx, r * ch + 3, 6 + rng() * 22, ch - 6);
          }
        }
      } else if (rng() < 0.5) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#0a0f1a';
        ctx.fillRect(3, r * ch + 5, w - 6, ch - 10);
      }
    }
    ctx.globalAlpha = 1;
  }, { repeat: [1, 1], scale: 2 });
}

export function finTexture(variant) {
  return canvasTex(`fins:${variant}`, 256, 512, (ctx, w, h) => {
    const rng = rngFrom(9090 + variant * 173);
    ctx.fillStyle = '#04060c';
    ctx.fillRect(0, 0, w, h);
    const cols = 12;
    const cw = w / cols;
    const lit = ['#8fe6ff', '#ff7ab8', '#ffd58a', '#9dffc8', '#b79dff'];
    for (let c = 0; c < cols; c++) {
      if (rng() < 0.52) {
        const col = lit[Math.floor(rng() * lit.length)];
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.35 + rng() * 0.55;
        const start = Math.floor(rng() * h * 0.4);
        const len = h * (0.3 + rng() * 0.5);
        ctx.fillRect(c * cw + 5, start, cw - 10, len);
        ctx.fillStyle = '#04060c';
        const lines = 6;
        for (let k = 0; k < lines; k++) {
          ctx.globalAlpha = 0.55;
          ctx.fillRect(c * cw + 2, start + (len * k) / lines, cw - 4, 5);
        }
      }
    }
    ctx.globalAlpha = 1;
  }, { repeat: [1, 1], scale: 2 });
}

export function vendingTexture(theme) {
  const colors = ['#00c8ff', '#ff2a6d', '#ffb000'];
  const css = colors[theme % colors.length];
  return canvasTex(`vending:${theme}`, 128, 256, (ctx, w, h) => {
    const rng = rngFrom(500 + theme * 31);
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css;
    ctx.shadowColor = css;
    ctx.shadowBlur = 14;
    ctx.fillRect(8, 8, w - 16, 28);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(220,240,255,0.9)';
    ctx.fillRect(14, 44, w - 28, 142);
    const cans = ['#ff4d5a', '#ffd23f', '#39ff88', '#4da6ff', '#ff8ad8', '#ffffff', '#ff9633'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.fillStyle = cans[Math.floor(rng() * cans.length)];
        roundRect(ctx, 20 + c * 18, 52 + r * 32, 13, 24, 4);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#141a2a';
    ctx.fillRect(14, 196, w - 28, 26);
    ctx.fillStyle = '#04060c';
    ctx.fillRect(22, 224, w - 44, 18);
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(w - 26, 209, 4, 0, Math.PI * 2);
    ctx.fill();
  }, { scale: 2 });
}

export function asphaltColorTexture() {
  return canvasTex(
    'asphalt:color',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#07080f';
      ctx.fillRect(0, 0, w, h);
      const rng = rngFrom(42);
      for (let i = 0; i < 1800; i++) {
        const v = rng();
        ctx.fillStyle = v < 0.5 ? 'rgba(80,90,130,0.10)' : 'rgba(20,20,40,0.25)';
        ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
      }
      for (let i = 0; i < 8; i++) {
        const g = ctx.createRadialGradient(rng() * w, rng() * h, 0, rng() * w, rng() * h, 40 + rng() * 60);
        g.addColorStop(0, 'rgba(30,30,70,0.18)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    },
    { repeat: [16, 16] }
  );
}

export function asphaltRoughnessTexture() {
  return canvasTex(
    'asphalt:rough',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, w, h);
      const rng = rngFrom(77);
      for (let i = 0; i < 42; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const rx = 24 + rng() * 70;
        const ry = 14 + rng() * 46;
        for (const ox of [-w, 0, w]) {
          for (const oy of [-h, 0, h]) {
            const bx = x + ox;
            const by = y + oy;
            if (bx + rx < 0 || bx - rx > w || by + rx < 0 || by - rx > h) continue;
            const g = ctx.createRadialGradient(bx, by, 0, bx, by, rx);
            g.addColorStop(0, 'rgba(10,10,10,0.92)');
            g.addColorStop(0.7, 'rgba(16,16,16,0.7)');
            g.addColorStop(1, 'rgba(120,120,120,0)');
            ctx.save();
            ctx.translate(bx, by);
            ctx.scale(1, ry / rx);
            ctx.translate(-bx, -by);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(bx, by, rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      for (let i = 0; i < 5000; i++) {
        const v = Math.floor(90 + rng() * 90);
        ctx.fillStyle = `rgba(${v},${v},${v},0.18)`;
        ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 4, 2 + rng() * 4);
      }
    },
    { repeat: [16, 16], srgb: false }
  );
}

export function storefrontTexture(color) {
  const css = toCss(color);
  return canvasTex(`storefront:${color}`, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0a0b14';
    ctx.fillRect(0, 0, w, h);
    const panes = 5;
    const pw = w / panes;
    for (let i = 0; i < panes; i++) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, mix(css, '#ffffff', 0.3));
      g.addColorStop(0.55, css);
      g.addColorStop(1, mix(css, '#120a18', 0.65));
      ctx.fillStyle = g;
      ctx.fillRect(i * pw + 5, 8, pw - 10, h - 30);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(i * pw + 7, 8, 4, h - 30);
      ctx.fillStyle = 'rgba(10,8,24,0.5)';
      for (let r = 0; r < 3; r++) ctx.fillRect(i * pw + 10, 34 + r * 22 + (i % 2) * 5, pw - 20, 4);
    }
    ctx.fillStyle = '#141020';
    ctx.fillRect(0, h - 20, w, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, 0, w, 4);
  }, { scale: 2 });
}

export function gradientWashTexture(colorA, colorB) {
  const key = `wash:${colorA}:${colorB}`;
  const w = 64;
  const h = 256;
  return canvasTex(key, w, h, (ctx) => {
    const a = parseInt(toCss(colorA).slice(1), 16);
    const b = parseInt(toCss(colorB).slice(1), 16);
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const t = y / (h - 1);
      const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
      const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
      const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
      const fy = Math.pow(Math.sin(Math.PI * t), 1.15);
      for (let x = 0; x < w; x++) {
        const fx = Math.pow(Math.sin((Math.PI * x) / (w - 1)), 1.8);
        const i = (y * w + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = bl;
        img.data[i + 3] = Math.round(fx * fy * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}


export function holoTreeTexture() {
  return canvasTex('holoTree', 512, 512, (ctx, w, h) => {
    const rng = rngFrom(20260214);
    ctx.fillStyle = '#020608';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    const leaves = 46;
    for (let i = 0; i < leaves; i++) {
      const ang = (i / leaves) * Math.PI * 2 + rng() * 0.4;
      const rad = 40 + rng() * 170;
      const lx = Math.cos(ang) * rad;
      const ly = Math.sin(ang) * rad;
      const len = 26 + rng() * 46;
      const wd = 10 + rng() * 16;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + 0.6 + rng() * 0.5);
      const g = ctx.createLinearGradient(-len, 0, len, 0);
      const alpha = 0.35 + rng() * 0.6;
      g.addColorStop(0, `rgba(120,255,235,${alpha})`);
      g.addColorStop(0.55, `rgba(255,255,255,${alpha})`);
      g.addColorStop(1, `rgba(255,120,220,${alpha * 0.8})`);
      ctx.fillStyle = g;
      ctx.shadowColor = '#8ffcff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -wd, len, 0);
      ctx.quadraticCurveTo(0, wd, -len, 0);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo((k * len) / 3, 0);
        ctx.lineTo((k * len) / 3 + 6, -wd * 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }
    // circuit traces
    ctx.strokeStyle = 'rgba(140,255,255,0.5)';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = '#6ff';
    ctx.shadowBlur = 8;
    for (let i = 0; i < 26; i++) {
      let x = (rng() - 0.5) * 400;
      let y = (rng() - 0.5) * 400;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let seg = 0; seg < 4; seg++) {
        if (rng() < 0.5) x += (rng() - 0.5) * 90;
        else y += (rng() - 0.5) * 90;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 2);
  }, { scale: 2 });
}


export function shopInteriorTexture(variant) {
  const themes = [
    { bg1: '#2a1206', bg2: '#120603', accent: '#ff7a2a', neon: '#ffd23f', glow: '#ffb04a', word: 'らーめん' },
    { bg1: '#06222a', bg2: '#03101a', accent: '#26e6ff', neon: '#9ffcff', glow: '#7fe8ff', word: '寿司' },
    { bg1: '#2a1a04', bg2: '#140a02', accent: '#ffb000', neon: '#ffe066', glow: '#ffc85a', word: 'たこ焼' },
    { bg1: '#2a0612', bg2: '#14030a', accent: '#ff2a6d', neon: '#ff7ab8', glow: '#ff6a9a', word: '居酒屋' },
    { bg1: '#12062a', bg2: '#080314', accent: '#9a6bff', neon: '#00f0ff', glow: '#b48aff', word: '電脳' },
    { bg1: '#04241a', bg2: '#02120c', accent: '#39ff88', neon: '#9fffc8', glow: '#7affb8', word: 'コンビニ' },
  ];
  const t = themes[variant % themes.length];
  return canvasTex(`interior:${variant}`, 512, 256, (ctx, w, h) => {
    const rng = rngFrom(7000 + variant * 97);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, t.bg1);
    g.addColorStop(0.65, t.bg2);
    g.addColorStop(1, '#050308');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // back wall panels
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 2;
    for (let x = 40; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 190);
      ctx.stroke();
    }
    for (let y = 50; y < 190; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // neon top strip
    ctx.fillStyle = t.accent;
    ctx.shadowColor = t.accent;
    ctx.shadowBlur = 18;
    ctx.fillRect(0, 4, w, 5);
    ctx.shadowBlur = 0;

    // hanging menu boards
    for (let k = 0; k < 4; k++) {
      const mx = 34 + k * 68;
      const mh = 30 + rng() * 14;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(mx, 16, 52, mh);
      ctx.strokeStyle = t.neon;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx, 16, 52, mh);
      ctx.fillStyle = t.neon;
      for (let r = 0; r < 3; r++) ctx.fillRect(mx + 6, 22 + r * 8, 24 + rng() * 16, 2.5);
      ctx.fillRect(mx + 26, 10, 2, 8);
    }

    // shelf rows with products
    const palettes = ['#ff4d5a', '#ffd23f', '#39ff88', '#4da6ff', '#ff8ad8', '#ff9633', '#9a6bff', '#f4f4ff'];
    for (let row = 0; row < 2; row++) {
      const sy = 84 + row * 50;
      ctx.fillStyle = '#0d0b12';
      ctx.fillRect(14, sy + 26, w - 28, 6);
      for (let x = 20; x < w - 26; ) {
        const kind = rng();
        const cw = 8 + rng() * 9;
        const ch = 14 + rng() * 12;
        const col = palettes[Math.floor(rng() * palettes.length)];
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.85;
        if (kind < 0.4) {
          roundRect(ctx, x, sy + 26 - ch, cw, ch, 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(x + 2, sy + 26 - ch + 2, 2, ch - 4);
        } else if (kind < 0.75) {
          ctx.fillRect(x, sy + 26 - ch, cw + 2, ch);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(x + 1, sy + 26 - ch * 0.55, cw, 2.5);
        } else {
          ctx.beginPath();
          ctx.arc(x + cw / 2, sy + 26 - ch / 2, Math.min(cw, ch) / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        x += cw + 3 + rng() * 4;
      }
    }

    // hanging lamps
    for (let k = 0; k < 3; k++) {
      const lx = 120 + k * 140 + rng() * 20;
      const ly = 34 + rng() * 8;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx, 12);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      const rg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
      rg.addColorStop(0, t.glow);
      rg.addColorStop(0.35, t.glow + '88');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(lx - 36, ly - 36, 72, 72);
      ctx.fillStyle = '#fff7e0';
      ctx.beginPath();
      ctx.arc(lx, ly, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // kitchen equipment silhouettes
    ctx.fillStyle = '#08070c';
    ctx.fillRect(30, 168, 90, 34);
    ctx.fillRect(392, 164, 86, 38);
    ctx.fillStyle = t.accent;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(38, 176, 74, 4);
    ctx.fillRect(400, 172, 70, 4);
    ctx.globalAlpha = 1;
    // steam curls
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      const sx = 52 + k * 18;
      ctx.moveTo(sx, 166);
      ctx.bezierCurveTo(sx - 8, 148, sx + 8, 136, sx, 118);
      ctx.stroke();
    }
    // counter front edge
    const cg = ctx.createLinearGradient(0, 186, 0, h);
    cg.addColorStop(0, '#191420');
    cg.addColorStop(1, '#07060b');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 186, w, h - 186);
    ctx.fillStyle = t.accent;
    ctx.shadowColor = t.accent;
    ctx.shadowBlur = 12;
    ctx.fillRect(0, 190, w, 3);
    ctx.shadowBlur = 0;
    // bowls / cups on counter
    for (let k = 0; k < 7; k++) {
      const bx = 26 + k * 70 + rng() * 20;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.ellipse(bx, 204, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.neon;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(bx - 12, 198, 24, 2);
      ctx.globalAlpha = 1;
    }
    // kanji label
    ctx.font = `900 26px ${JP_FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.shadowColor = t.neon;
    ctx.shadowBlur = 12;
    ctx.fillText(t.word, w - 18, 10);
    ctx.shadowBlur = 0;
  }, { scale: 2 });
}
