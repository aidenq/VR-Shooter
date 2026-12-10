// 3분 서바이벌의 HUD 조각과 레벨 업 카드 그리기 (12/9 저녁).
// HUD는 큰 판 하나 대신 조각 여러 개를 시야 가장자리에 흩어 둔다 (생명·시간·처치·레이더·레벨·강화·알림).
// 조각마다 자기 캔버스가 있어서 바뀐 것만 다시 그린다 (Quest에서 큰 텍스처를 매번 올리지 않게).
import { FONT, SERIF, rr } from './art.js';

const INK = 'rgba(8,5,14,0.92)';

// 글자 테두리 (판 없이 장면 위에 떠도 읽히게)
export function outlined(c, text, x, y, size, fill, { weight = 900, font = FONT, lw = 0.16, glow = null } = {}) {
  c.font = `${weight} ${size}px ${font}`;
  c.lineJoin = 'round';
  c.lineWidth = size * lw;
  c.strokeStyle = INK;
  c.strokeText(text, x, y);
  if (glow) { c.shadowColor = glow; c.shadowBlur = size * 0.35; }
  c.fillStyle = fill;
  c.fillText(text, x, y);
  c.shadowBlur = 0; c.shadowColor = 'transparent';
}
function goldGrad(c, y, size) {
  const g = c.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  g.addColorStop(0, '#fff8dc'); g.addColorStop(0.5, '#ffd36a'); g.addColorStop(1, '#d08a28');
  return g;
}

// ---------------- 강화 아이콘 ----------------
export const UP_COLOR = {
  power: '#ff6a4a', spread: '#ffc84a', pierce: '#5fd0ff', auto: '#ffe36a',
  orbit: '#6ff0ff', owl: '#e0a868', boom: '#ff9a3a', heal: '#ff5a7a',
};
export function drawUpIcon(c, k, cx, cy, s) {
  const col = UP_COLOR[k] || '#fff';
  c.save(); c.translate(cx, cy); c.scale(s / 2, s / 2);
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.shadowColor = col; c.shadowBlur = 18;
  c.fillStyle = col; c.strokeStyle = col;
  const ink = (lw = 0.07) => { c.shadowBlur = 0; c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); };
  if (k === 'power') { // 번개
    c.beginPath(); c.moveTo(0.18, -0.95); c.lineTo(-0.5, 0.12); c.lineTo(-0.02, 0.12); c.lineTo(-0.22, 0.95); c.lineTo(0.52, -0.18); c.lineTo(0.05, -0.18); c.closePath();
    c.fill(); ink();
  } else if (k === 'spread') { // 부채꼴로 퍼지는 세 발
    for (const a of [-0.5, 0, 0.5]) {
      c.save(); c.rotate(a);
      c.beginPath(); c.moveTo(0, 0.8); c.lineTo(0, -0.35); c.lineWidth = 0.1; c.strokeStyle = col; c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1;
      c.beginPath(); c.ellipse(0, -0.6, 0.14, 0.26, 0, 0, Math.PI * 2); c.fill(); ink(0.05);
      c.shadowBlur = 18; c.restore();
    }
  } else if (k === 'pierce') { // 고리 둘을 뚫는 화살
    for (const x of [-0.25, 0.3]) { c.beginPath(); c.ellipse(x, 0, 0.16, 0.42, 0, 0, Math.PI * 2); c.lineWidth = 0.12; c.strokeStyle = col; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1; }
    c.beginPath(); c.moveTo(-0.95, 0); c.lineTo(0.55, 0); c.lineWidth = 0.13; c.strokeStyle = '#ffffff'; c.stroke();
    c.beginPath(); c.moveTo(0.95, 0); c.lineTo(0.5, -0.3); c.lineTo(0.5, 0.3); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); ink(0.05);
  } else if (k === 'auto') { // 줄지은 총알 셋
    [-0.55, 0, 0.55].forEach((x, i) => {
      c.globalAlpha = 0.45 + i * 0.27;
      c.beginPath(); rr(c, x - 0.17, -0.55, 0.34, 1.1, 0.17); c.fill(); ink(0.05); c.shadowBlur = 18;
    });
    c.globalAlpha = 1;
  } else if (k === 'orbit') { // 가운데 나, 둘레를 도는 룬
    c.beginPath(); c.arc(0, 0, 0.62, 0, Math.PI * 2); c.lineWidth = 0.07; c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1;
    c.beginPath(); c.arc(0, 0, 0.2, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
    c.fillStyle = col;
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 - 0.5; c.beginPath(); c.arc(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.2, 0, Math.PI * 2); c.fill(); ink(0.05); c.shadowBlur = 18; }
  } else if (k === 'owl') { // 부엉이 얼굴
    c.beginPath(); c.moveTo(-0.7, -0.75); c.lineTo(-0.35, -0.45); c.lineTo(0.35, -0.45); c.lineTo(0.7, -0.75); c.lineTo(0.72, 0.4);
    c.quadraticCurveTo(0.6, 0.9, 0, 0.9); c.quadraticCurveTo(-0.6, 0.9, -0.72, 0.4); c.closePath(); c.fill(); ink();
    for (const sx of [-1, 1]) {
      c.beginPath(); c.arc(sx * 0.3, -0.05, 0.27, 0, Math.PI * 2); c.fillStyle = '#fff6e0'; c.fill(); ink(0.05);
      c.beginPath(); c.arc(sx * 0.3, -0.05, 0.12, 0, Math.PI * 2); c.fillStyle = '#1a0f08'; c.fill();
    }
    c.beginPath(); c.moveTo(-0.1, 0.22); c.lineTo(0.1, 0.22); c.lineTo(0, 0.42); c.closePath(); c.fillStyle = '#ffb040'; c.fill();
  } else if (k === 'boom') { // 터지는 별
    c.beginPath();
    for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.45 : 0.95, a = i / 16 * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill(); ink();
    c.beginPath(); c.arc(0, 0, 0.28, 0, Math.PI * 2); c.fillStyle = '#fff4c0'; c.fill();
  } else if (k === 'heal') { // 하트와 +
    c.beginPath(); c.moveTo(0, 0.85); c.bezierCurveTo(-1.25, -0.05, -0.7, -1.15, 0, -0.45); c.bezierCurveTo(0.7, -1.15, 1.25, -0.05, 0, 0.85); c.closePath(); c.fill(); ink();
    c.fillStyle = '#ffffff'; c.fillRect(-0.08, -0.32, 0.16, 0.6); c.fillRect(-0.3, -0.1, 0.6, 0.16);
  }
  c.restore();
}

// ---------------- HUD 조각 ----------------
function heart(c, x, y, r, full, flash) {
  c.save(); c.translate(x, y); c.scale(r / 10, r / 10);
  c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-14, -1, -8, -13, 0, -5); c.bezierCurveTo(8, -13, 14, -1, 0, 9); c.closePath();
  if (full) {
    const g = c.createLinearGradient(0, -12, 0, 9); g.addColorStop(0, '#ff8a96'); g.addColorStop(1, '#d41c38');
    c.shadowColor = 'rgba(255,60,90,0.8)'; c.shadowBlur = 10;
    c.fillStyle = g; c.fill(); c.shadowBlur = 0;
    c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.ellipse(-4, -4.5, 2.6, 1.8, -0.6, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill();
  } else {
    c.fillStyle = flash ? 'rgba(255,80,80,0.55)' : 'rgba(20,12,24,0.55)'; c.fill();
    c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke();
  }
  c.restore();
}
export function drawHearts(c, W, H, n, max, flash) {
  c.clearRect(0, 0, W, H);
  const gap = (W - 40) / max;
  for (let i = 0; i < max; i++) heart(c, 20 + gap * (i + 0.5), H / 2 + 2, gap * 0.4, i < n, flash && i === n);
}
export function drawTimer(c, W, H, sec, warn) {
  c.clearRect(0, 0, W, H);
  c.save();
  rr(c, 10, 10, W - 20, H - 20, (H - 20) / 2);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(40,28,60,0.82)'); g.addColorStop(1, 'rgba(10,6,16,0.82)');
  c.fillStyle = g; c.fill();
  c.lineWidth = 5; c.strokeStyle = warn ? '#ff6a5a' : 'rgba(255,214,120,0.85)'; c.stroke();
  c.restore();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const t = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  outlined(c, t, W / 2, H / 2 + 4, H * 0.58, warn ? '#ff8b7b' : goldGrad(c, H / 2, H * 0.58), { font: SERIF, lw: 0.1 });
}
function skull(c, cx, cy, s) {
  c.save(); c.translate(cx, cy); c.scale(s / 2, s / 2);
  c.shadowColor = 'rgba(255,230,180,0.6)'; c.shadowBlur = 12;
  c.beginPath(); c.arc(0, -0.15, 0.72, Math.PI * 0.85, Math.PI * 0.15); c.lineTo(0.42, 0.55); c.lineTo(-0.42, 0.55); c.closePath();
  c.fillStyle = '#f6ecd6'; c.fill(); c.shadowBlur = 0; c.lineWidth = 0.09; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK;
  for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * 0.3, -0.12, 0.18, 0.22, 0, 0, Math.PI * 2); c.fill(); }
  c.beginPath(); c.moveTo(0, 0.12); c.lineTo(0.09, 0.3); c.lineTo(-0.09, 0.3); c.closePath(); c.fill();
  for (const x of [-0.2, 0, 0.2]) c.fillRect(x - 0.025, 0.4, 0.05, 0.15);
  c.restore();
}
function star(c, cx, cy, s) {
  c.save(); c.translate(cx, cy); c.scale(s / 2, s / 2);
  c.shadowColor = 'rgba(255,210,90,0.8)'; c.shadowBlur = 14;
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 0.95; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath();
  const g = c.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#fff3b0'); g.addColorStop(1, '#f0a020');
  c.fillStyle = g; c.fill(); c.shadowBlur = 0; c.lineWidth = 0.09; c.strokeStyle = INK; c.stroke();
  c.restore();
}
// 점수 (별 + 숫자)
export function drawScore(c, W, H, n) {
  c.clearRect(0, 0, W, H);
  c.textBaseline = 'middle';
  star(c, H * 0.48, H / 2, H * 0.74);
  c.textAlign = 'left';
  outlined(c, n.toLocaleString('en-US'), H * 0.95, H / 2 + 4, H * 0.62, goldGrad(c, H / 2, H * 0.62), { font: SERIF, lw: 0.12 });
}
export function drawKills(c, W, H, n) {
  c.clearRect(0, 0, W, H);
  c.textBaseline = 'middle';
  skull(c, H * 0.48, H / 2, H * 0.7);
  c.textAlign = 'left';
  outlined(c, String(n), H * 0.95, H / 2 + 4, H * 0.62, goldGrad(c, H / 2, H * 0.62), { font: SERIF, lw: 0.12 });
}
// dots: { x, y } (−1–1, 위가 보는 쪽), color, near
export function drawRadar(c, W, H, dots, sweep) {
  c.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2, R = W / 2 - 10;
  c.save();
  const g = c.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
  g.addColorStop(0, 'rgba(30,60,50,0.55)'); g.addColorStop(1, 'rgba(8,16,14,0.78)');
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  c.lineWidth = 5; c.strokeStyle = 'rgba(140,255,200,0.75)'; c.stroke();
  c.lineWidth = 2; c.strokeStyle = 'rgba(140,255,200,0.25)';
  for (const f of [0.33, 0.66]) { c.beginPath(); c.arc(cx, cy, R * f, 0, Math.PI * 2); c.stroke(); }
  c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
  c.beginPath(); c.arc(cx, cy, R * 0.3, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = 'rgba(255,90,90,0.7)'; c.stroke(); // 3 m
  // 보는 쪽 (부채꼴)
  c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); c.closePath();
  c.fillStyle = 'rgba(255,240,190,0.12)'; c.fill();
  // 도는 빛줄기
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip();
  for (let i = 0; i < 10; i++) {
    c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, sweep - (i + 1) * 0.06, sweep - i * 0.06); c.closePath();
    c.fillStyle = `rgba(140,255,200,${0.16 * (1 - i / 10)})`; c.fill();
  }
  c.restore();
  for (const d of dots) {
    const x = cx + d.x * R, y = cy - d.y * R;
    c.beginPath(); c.arc(x, y, d.near ? 13 : 9, 0, Math.PI * 2);
    c.shadowColor = d.near ? '#ff3030' : d.color; c.shadowBlur = d.near ? 18 : 8;
    c.fillStyle = d.near ? '#ff4848' : d.color; c.fill();
    c.shadowBlur = 0; c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  }
  c.beginPath(); c.moveTo(cx, cy - 16); c.lineTo(cx + 12, cy + 11); c.lineTo(cx, cy + 5); c.lineTo(cx - 12, cy + 11); c.closePath();
  c.fillStyle = '#fff2c4'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  c.restore();
}
export function drawLevel(c, W, H, lv, k) {
  c.clearRect(0, 0, W, H);
  const r = H / 2 - 8, bx = r + 10, by = H / 2;
  // 경험치 막대
  const x0 = bx + r * 0.6, x1 = W - 14, bh = H * 0.3, y0 = by - bh / 2;
  c.save();
  rr(c, x0, y0, x1 - x0, bh, bh / 2); c.fillStyle = 'rgba(10,6,18,0.78)'; c.fill();
  c.lineWidth = 3; c.strokeStyle = 'rgba(200,170,255,0.6)'; c.stroke();
  if (k > 0) {
    rr(c, x0 + 4, y0 + 4, Math.max(bh - 8, (x1 - x0 - 8) * k), bh - 8, (bh - 8) / 2);
    const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#46c8ff'); g.addColorStop(0.6, '#8a7bff'); g.addColorStop(1, '#e06bff');
    c.shadowColor = '#8a7bff'; c.shadowBlur = 16; c.fillStyle = g; c.fill(); c.shadowBlur = 0;
    rr(c, x0 + 8, y0 + 7, Math.max(0, (x1 - x0 - 16) * k), (bh - 8) * 0.3, 6); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill();
  }
  c.restore();
  // 레벨 배지
  c.save();
  c.beginPath();
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2; c.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); }
  c.closePath();
  const g = c.createLinearGradient(0, by - r, 0, by + r); g.addColorStop(0, '#4a3470'); g.addColorStop(1, '#1a1028');
  c.fillStyle = g; c.fill(); c.lineWidth = 5; c.strokeStyle = '#ffd36a'; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  outlined(c, 'LV', bx, by - r * 0.42, r * 0.36, '#e8d6a8', { weight: 700, lw: 0.1 });
  outlined(c, String(lv), bx, by + r * 0.16, r * 0.9, goldGrad(c, by, r), { font: SERIF, lw: 0.1 });
  c.restore();
}
// ups: [{ k, l }]
export function drawUps(c, W, H, ups) {
  c.clearRect(0, 0, W, H);
  const n = 4, s = W / n;
  ups.slice(0, 8).forEach((u, i) => {
    const x = (i % n) * s + s / 2, y = Math.floor(i / n) * s + s / 2;
    c.save();
    c.beginPath(); c.arc(x, y, s * 0.44, 0, Math.PI * 2); c.fillStyle = 'rgba(12,8,20,0.72)'; c.fill();
    c.lineWidth = 4; c.strokeStyle = UP_COLOR[u.k]; c.stroke();
    c.restore();
    drawUpIcon(c, u.k, x, y - 3, s * 0.48);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    outlined(c, String(u.l), x + s * 0.3, y + s * 0.3, s * 0.3, '#ffffff', { lw: 0.22 });
  });
}
export function drawNotice(c, W, H, text, color) {
  c.clearRect(0, 0, W, H);
  if (!text) return;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  let size = H * 0.62;
  c.font = `900 ${size}px ${FONT}`;
  const w = c.measureText(text).width;
  if (w > W - 40) size *= (W - 40) / w;
  outlined(c, text, W / 2, H / 2 + 4, size, color, { glow: color });
}

// ---------------- 레벨 업 카드 ----------------
// u = { k, name, sub, level (지금), max, isNew }
export function drawCard(c, W, H, u) {
  const col = UP_COLOR[u.k] || '#ffd36a';
  c.clearRect(0, 0, W, H);
  const p = 14, R = 34;
  c.save();
  rr(c, p, p, W - 2 * p, H - 2 * p, R);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2c2140'); g.addColorStop(1, '#0e0a16');
  c.fillStyle = g; c.fill();
  c.save(); c.clip();
  const rg = c.createRadialGradient(W / 2, H * 0.3, 10, W / 2, H * 0.3, W * 0.75);
  rg.addColorStop(0, col + '66'); rg.addColorStop(1, col + '00');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
  // 빛살
  c.translate(W / 2, H * 0.3); c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-22, -H); c.lineTo(22, -H); c.closePath(); c.fill(); }
  c.restore();
  rr(c, p, p, W - 2 * p, H - 2 * p, R); c.lineWidth = 8; c.strokeStyle = col; c.stroke();
  rr(c, p + 14, p + 14, W - 2 * p - 28, H - 2 * p - 28, R - 12); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.22)'; c.stroke();
  c.restore();
  // 아이콘
  const iy = H * 0.3;
  c.beginPath(); c.arc(W / 2, iy, W * 0.24, 0, Math.PI * 2); c.fillStyle = 'rgba(6,4,10,0.6)'; c.fill();
  c.lineWidth = 4; c.strokeStyle = col + 'aa'; c.stroke();
  drawUpIcon(c, u.k, W / 2, iy, W * 0.3);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (u.isNew) {
    c.save(); c.translate(W - p - 70, p + 60); c.rotate(0.35);
    rr(c, -62, -24, 124, 48, 12); c.fillStyle = '#ff4a6a'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff0f0'; c.stroke();
    outlined(c, 'NEW', 0, 3, 34, '#ffffff', { lw: 0.1 });
    c.restore();
  }
  // 이름
  outlined(c, u.name, W / 2, H * 0.57, 70, '#fff6e0', { font: SERIF, lw: 0.12 });
  // 단계 칸
  if (u.max < 50) {
    const n = u.max, gap = 34, x0 = W / 2 - (n - 1) * gap / 2, y = H * 0.67;
    for (let i = 0; i < n; i++) {
      c.save(); c.translate(x0 + i * gap, y); c.rotate(Math.PI / 4);
      const on = i < u.level, next = i === u.level;
      c.fillStyle = on ? col : next ? '#ffffff' : 'rgba(255,255,255,0.15)';
      if (next) { c.shadowColor = col; c.shadowBlur = 14; }
      c.fillRect(-9, -9, 18, 18); c.restore();
    }
  }
  // 설명 (짧은 한 줄)
  c.fillStyle = '#e8dcc0'; c.font = `500 36px ${FONT}`;
  let size = 36;
  while (c.measureText(u.sub).width > W - 80 && size > 24) { size -= 2; c.font = `500 ${size}px ${FONT}`; }
  c.fillText(u.sub, W / 2, H * 0.8);
}
export function drawBanner(c, W, H, lv) {
  c.clearRect(0, 0, W, H);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  outlined(c, 'LEVEL UP!', W / 2, H * 0.42, H * 0.55, goldGrad(c, H * 0.42, H * 0.55), { font: SERIF, lw: 0.1, glow: 'rgba(255,200,90,0.8)' });
  outlined(c, `Lv ${lv}`, W / 2, H * 0.84, H * 0.24, '#e8d6a8', { weight: 700, lw: 0.14 });
}
