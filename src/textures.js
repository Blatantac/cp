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
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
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
  });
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
    ];
    const t = themes[index % themes.length];

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, t.a);
    g.addColorStop(1, '#03020a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    if (index % 4 === 0) {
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
    } else if (index % 4 === 1) {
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
    } else if (index % 4 === 2) {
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
    } else {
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
  });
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
  }, { repeat: [1, 1] });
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
  }, { repeat: [1, 1] });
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
  }, { repeat: [1, 1] });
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
  });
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
  });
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
