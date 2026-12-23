import * as THREE from 'three';

let atlas = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const JP_FONT = '"Yu Gothic UI","Yu Gothic","Hiragino Sans","Hiragino Kaku Gothic ProN","Meiryo","MS Gothic","Noto Sans JP",sans-serif';

export function getSignAtlas(words) {
  if (atlas) return atlas;
  const entries = [];
  for (const w of words) {
    entries.push({ w, vertical: true });
    entries.push({ w, vertical: false });
  }
  const cols = 12;
  const rows = Math.max(1, Math.ceil(entries.length / cols));
  const tile = 384;
  const width = cols * tile;
  const height = rows * tile;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  const map = new Map();

  entries.forEach((entry, idx) => {
    const cx = (idx % cols) * tile;
    const cy = Math.floor(idx / cols) * tile;
    const S = tile / 256;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(S, S);
    const pad = 10;
    ctx.fillStyle = 'rgba(6,5,16,0.94)';
    roundRect(ctx, pad, pad, 256 - pad * 2, 256 - pad * 2, 16);
    ctx.fill();
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 7;
    roundRect(ctx, pad + 6, pad + 6, 256 - pad * 2 - 12, 256 - pad * 2 - 12, 12);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    roundRect(ctx, pad + 16, pad + 16, 256 - pad * 2 - 32, 256 - pad * 2 - 32, 8);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineJoin = 'round';
    const inner = 256 - 64;
    if (entry.vertical) {
      const chars = [...entry.w];
      const step = Math.min(64, inner / chars.length);
      const fontPx = Math.min(58, step * 0.9);
      ctx.font = `900 ${fontPx}px ${JP_FONT}`;
      ctx.lineWidth = 3;
      const sy = 128 - ((chars.length - 1) * step) / 2;
      chars.forEach((ch, i) => {
        ctx.strokeText(ch, 128, sy + i * step);
        ctx.fillText(ch, 128, sy + i * step);
      });
    } else {
      let fontPx = 62;
      ctx.font = `900 ${fontPx}px ${JP_FONT}`;
      const m = ctx.measureText(entry.w).width;
      if (m > inner) {
        fontPx = Math.floor((fontPx * inner) / m);
        ctx.font = `900 ${fontPx}px ${JP_FONT}`;
      }
      ctx.lineWidth = 3;
      ctx.strokeText(entry.w, 128, 130);
      ctx.fillText(entry.w, 128, 130);
    }
    ctx.restore();
    const u0 = cx / width;
    const u1 = (cx + tile) / width;
    const v1 = 1 - cy / height;
    const v0 = 1 - (cy + tile) / height;
    map.set(`${entry.w}|${entry.vertical}`, [u0, v0, u1, v1]);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  atlas = { texture, cols, rows, map };
  return atlas;
}
