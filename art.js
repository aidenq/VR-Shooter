// 그림 담당: 하늘·지형·소품, 표적·몬스터·총 모델, 효과, HUD·패널 그리기.
// 실험에 영향을 주지 않도록 표적이 나오는 정면(방위각 ±50° 안팎, 지평선 위)은 비워 둔다.
// 배경은 고정된 씨앗값으로 만들어서 모든 참가자와 모든 스테이지가 똑같은 장면을 본다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GL, cloneSkinned } from './models.js';

export const DEG = Math.PI / 180;
export const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
export const SERIF = '"Noto Serif KR", "Noto Sans KR", serif';
const Z = new THREE.Vector3(0, 0, 1);
const Y = new THREE.Vector3(0, 1, 0);
let ANISO = 1;

export const TX = {};
const G = {};
const MAT = {};

// 고정 씨앗 난수
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dirAzEl(az, el) {
  return new THREE.Vector3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG));
}
const at = (az, dist, y = 0) => new THREE.Vector3(Math.sin(az * DEG) * dist, y, -Math.cos(az * DEG) * dist);

// ============================================================
// 캔버스 도우미
// ============================================================
export function rr(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export function canvasTex(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = ANISO;
  return { canvas, ctx: canvas.getContext('2d'), tex };
}
function makeTex(w, h, draw, repeat = 0) {
  const { ctx, tex } = canvasTex(w, h);
  draw(ctx, w, h);
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat, repeat); }
  tex.needsUpdate = true;
  return tex;
}
function diamond(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fill();
}
export function goldText(c, text, x, y, size, font = SERIF, weight = 900) {
  c.font = `${weight} ${size}px ${font}`;
  const g = c.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  g.addColorStop(0, '#fff6d0'); g.addColorStop(0.5, '#f2c95e'); g.addColorStop(1, '#b07a26');
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
  c.fillStyle = g; c.fillText(text, x, y);
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
}
export function divider(c, cx, y, w) {
  const g = c.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, 'rgba(230,195,106,0)'); g.addColorStop(0.5, 'rgba(230,195,106,0.95)'); g.addColorStop(1, 'rgba(230,195,106,0)');
  c.fillStyle = g; c.fillRect(cx - w / 2, y - 1, w, 2);
  c.fillStyle = '#f6dc90'; diamond(c, cx, y, 8);
  c.fillStyle = '#d9b45a'; diamond(c, cx - 24, y, 4); diamond(c, cx + 24, y, 4);
}
function corner(c, x, y, sx, sy) {
  c.save(); c.translate(x, y); c.scale(sx, sy);
  c.strokeStyle = '#e6c36a'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(12, 62); c.quadraticCurveTo(12, 12, 62, 12); c.stroke();
  c.beginPath(); c.moveTo(24, 42); c.quadraticCurveTo(24, 24, 42, 24); c.stroke();
  c.fillStyle = '#f6dc90'; diamond(c, 12, 12, 7);
  c.restore();
}
// 금색 테두리 창 (HUD와 패널 공통)
export function drawFrame(c, W, H, radius = 36) {
  c.save();
  rr(c, 6, 6, W - 12, H - 12, radius);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(38,30,56,0.95)'); g.addColorStop(1, 'rgba(13,10,19,0.95)');
  c.fillStyle = g; c.fill();
  c.save(); c.clip();
  const rg = c.createRadialGradient(W / 2, -H * 0.15, 10, W / 2, -H * 0.15, W * 0.75);
  rg.addColorStop(0, 'rgba(255,200,120,0.2)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
  c.fillStyle = rg; c.fillRect(0, 0, W, H);
  c.restore();
  rr(c, 6, 6, W - 12, H - 12, radius);
  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f7dc8e'); bg.addColorStop(0.5, '#9c6e26'); bg.addColorStop(1, '#f0cf7a');
  c.lineWidth = 6; c.strokeStyle = bg; c.stroke();
  rr(c, 18, 18, W - 36, H - 36, Math.max(6, radius - 12));
  c.lineWidth = 2; c.strokeStyle = 'rgba(230,195,106,0.4)'; c.stroke();
  for (const [x, y, sx, sy] of [[18, 18, 1, 1], [W - 18, 18, -1, 1], [18, H - 18, 1, -1], [W - 18, H - 18, -1, -1]]) corner(c, x, y, sx, sy);
  c.restore();
}

// 아이콘 (가운데 cx, cy, 크기 s 픽셀)
export function drawIcon(c, kind, cx, cy, s, o = {}) {
  c.save(); c.translate(cx, cy); c.scale(s / 2, s / 2);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const ink = '#1e1714';
  if (kind === 'sword') {
    c.rotate(-Math.PI / 4);
    const bl = c.createLinearGradient(-0.13, 0, 0.13, 0); bl.addColorStop(0, '#f6f9fd'); bl.addColorStop(1, '#8f9bb0');
    c.beginPath(); c.moveTo(0, -0.98); c.lineTo(0.13, -0.78); c.lineTo(0.13, 0.32); c.lineTo(-0.13, 0.32); c.lineTo(-0.13, -0.78); c.closePath();
    c.fillStyle = bl; c.fill(); c.lineWidth = 0.045; c.strokeStyle = ink; c.stroke();
    c.beginPath(); c.moveTo(0, -0.78); c.lineTo(0, 0.26); c.lineWidth = 0.025; c.strokeStyle = 'rgba(60,70,90,0.6)'; c.stroke();
    c.lineWidth = 0.045; c.strokeStyle = ink;
    c.fillStyle = '#e6c36a'; rr(c, -0.46, 0.3, 0.92, 0.14, 0.06); c.fill(); c.stroke();
    c.fillStyle = '#6e3f22'; rr(c, -0.07, 0.44, 0.14, 0.36, 0.03); c.fill(); c.stroke();
    c.fillStyle = '#e6c36a'; c.beginPath(); c.arc(0, 0.87, 0.1, 0, Math.PI * 2); c.fill(); c.stroke();
  } else if (kind === 'bow') {
    c.rotate(-Math.PI / 4);
    c.beginPath(); c.moveTo(-0.08, -0.92); c.quadraticCurveTo(0.85, 0, -0.08, 0.92);
    c.lineWidth = 0.15; c.strokeStyle = '#2e1a0e'; c.stroke(); c.lineWidth = 0.09; c.strokeStyle = '#b07440'; c.stroke();
    c.beginPath(); c.moveTo(-0.08, -0.92); c.lineTo(-0.08, 0.92); c.lineWidth = 0.025; c.strokeStyle = '#efe8d6'; c.stroke();
    c.beginPath(); c.moveTo(-0.78, 0); c.lineTo(0.62, 0); c.lineWidth = 0.055; c.strokeStyle = '#d9c9a6'; c.stroke();
    c.fillStyle = '#cfd5df'; c.beginPath(); c.moveTo(0.94, 0); c.lineTo(0.6, -0.13); c.lineTo(0.6, 0.13); c.closePath(); c.fill();
    c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(-0.8, 0); c.lineTo(-0.58, -0.15); c.lineTo(-0.46, -0.15); c.lineTo(-0.62, 0);
    c.lineTo(-0.46, 0.15); c.lineTo(-0.58, 0.15); c.closePath(); c.fill();
  } else if (kind === 'staff') {
    c.rotate(Math.PI / 7);
    c.fillStyle = '#7a4a26'; rr(c, -0.065, -0.52, 0.13, 1.48, 0.05); c.fill(); c.lineWidth = 0.045; c.strokeStyle = '#2b1a10'; c.stroke();
    const og = c.createRadialGradient(0, -0.72, 0.02, 0, -0.72, 0.38);
    og.addColorStop(0, '#ffffff'); og.addColorStop(0.35, 'rgba(142,244,255,0.9)'); og.addColorStop(1, 'rgba(60,140,255,0)');
    c.fillStyle = og; c.beginPath(); c.arc(0, -0.72, 0.38, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5fd8ff'; c.beginPath(); c.arc(0, -0.72, 0.16, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#e6c36a'; c.lineWidth = 0.065;
    c.beginPath(); c.moveTo(-0.06, -0.5); c.quadraticCurveTo(-0.34, -0.72, -0.12, -0.96); c.stroke();
    c.beginPath(); c.moveTo(0.06, -0.5); c.quadraticCurveTo(0.34, -0.72, 0.12, -0.96); c.stroke();
  } else if (kind === 'gun') {
    c.translate(0.04, 0.02);
    c.lineWidth = 0.045; c.strokeStyle = ink;
    const sg = c.createLinearGradient(0, -0.36, 0, -0.12); sg.addColorStop(0, '#d6dce6'); sg.addColorStop(1, '#5b6270');
    c.fillStyle = sg; rr(c, -0.18, -0.35, 1.06, 0.2, 0.04); c.fill(); c.stroke();
    c.fillStyle = '#e6c36a'; rr(c, 0.76, -0.38, 0.14, 0.26, 0.03); c.fill(); c.stroke();
    c.fillStyle = '#c4923e'; rr(c, -0.52, -0.4, 0.46, 0.42, 0.06); c.fill(); c.stroke();
    c.fillStyle = '#8a6a2e'; rr(c, -0.36, -0.32, 0.32, 0.27, 0.08); c.fill(); c.stroke();
    c.fillStyle = '#6e3f22'; c.beginPath(); c.moveTo(-0.52, -0.02); c.lineTo(-0.2, -0.02);
    c.quadraticCurveTo(-0.28, 0.4, -0.4, 0.8); c.lineTo(-0.8, 0.74); c.quadraticCurveTo(-0.64, 0.36, -0.52, -0.02); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(-0.1, 0.06, 0.14, 0, Math.PI); c.lineWidth = 0.055; c.strokeStyle = '#c4923e'; c.stroke();
    c.fillStyle = '#3a3a44'; c.beginPath(); c.moveTo(-0.5, -0.38); c.lineTo(-0.68, -0.55); c.lineTo(-0.58, -0.6); c.lineTo(-0.42, -0.4); c.closePath(); c.fill();
    const gg = c.createRadialGradient(-0.58, 0.34, 0, -0.58, 0.34, 0.2);
    gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.4, '#5ff2ff'); gg.addColorStop(1, 'rgba(95,242,255,0)');
    c.fillStyle = gg; c.beginPath(); c.arc(-0.58, 0.34, 0.2, 0, Math.PI * 2); c.fill();
  } else if (kind === 'lock') {
    c.lineWidth = 0.14; c.strokeStyle = '#bdb6aa';
    c.beginPath(); c.moveTo(-0.33, 0.05); c.lineTo(-0.33, -0.2); c.arc(0, -0.2, 0.33, Math.PI, 0); c.lineTo(0.33, 0.05); c.stroke();
    const lg = c.createLinearGradient(0, 0, 0, 0.85); lg.addColorStop(0, '#f0cf7a'); lg.addColorStop(1, '#9a6a24');
    c.fillStyle = lg; rr(c, -0.5, -0.02, 1.0, 0.84, 0.12); c.fill(); c.lineWidth = 0.055; c.strokeStyle = '#3a2610'; c.stroke();
    c.fillStyle = '#2a1a0c'; c.beginPath(); c.arc(0, 0.3, 0.1, 0, Math.PI * 2); c.fill(); c.fillRect(-0.04, 0.3, 0.08, 0.26);
  } else if (kind === 'target') {
    for (const [r, col] of [[0.9, '#d9443a'], [0.66, '#f4ead8'], [0.42, '#d9443a'], [0.18, '#f4ead8']]) {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    }
    c.lineWidth = 0.07; c.strokeStyle = '#2a1a10'; c.beginPath(); c.arc(0, 0, 0.9, 0, Math.PI * 2); c.stroke();
  } else if (kind === 'gem') {
    c.beginPath(); c.moveTo(0, -0.9); c.lineTo(0.72, -0.25); c.lineTo(0, 0.95); c.lineTo(-0.72, -0.25); c.closePath();
    const g2 = c.createLinearGradient(-0.7, -0.9, 0.7, 0.9); g2.addColorStop(0, '#d6faff'); g2.addColorStop(0.5, '#5fb8ff'); g2.addColorStop(1, '#6a4cff');
    c.fillStyle = g2; c.fill(); c.lineWidth = 0.07; c.strokeStyle = '#1d1640'; c.stroke();
    c.beginPath(); c.moveTo(-0.72, -0.25); c.lineTo(0.72, -0.25); c.moveTo(-0.3, -0.25); c.lineTo(0, 0.95); c.lineTo(0.3, -0.25);
    c.lineWidth = 0.04; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.stroke();
  } else if (kind === 'flame') {
    const hot = !!o.hot;
    c.beginPath(); c.moveTo(0, -0.95); c.bezierCurveTo(0.55, -0.4, 0.78, 0.1, 0.56, 0.5);
    c.bezierCurveTo(0.4, 0.86, -0.4, 0.86, -0.56, 0.5); c.bezierCurveTo(-0.78, 0.1, -0.3, -0.3, 0, -0.95); c.closePath();
    const fg = c.createLinearGradient(0, -0.95, 0, 0.8);
    fg.addColorStop(0, hot ? '#ffe96b' : '#b98a5a'); fg.addColorStop(1, hot ? '#ff4a1c' : '#6e3a26');
    c.fillStyle = fg; c.fill();
    c.beginPath(); c.moveTo(0, -0.2); c.bezierCurveTo(0.3, 0.1, 0.32, 0.4, 0.2, 0.6);
    c.bezierCurveTo(0.1, 0.75, -0.1, 0.75, -0.2, 0.6); c.bezierCurveTo(-0.32, 0.4, -0.2, 0.1, 0, -0.2); c.closePath();
    c.fillStyle = hot ? '#fff6c0' : '#d9b48a'; c.fill();
  }
  c.restore();
}

// ============================================================
// HUD (퀘스트 창) — 글자 크기·배치는 이전과 같게 유지
// ============================================================
export function drawQuest(c, W, H, st) {
  c.clearRect(0, 0, W, H);
  drawFrame(c, W, H, 40);
  c.save(); rr(c, 32, 32, W - 64, 86, 22); c.fillStyle = 'rgba(0,0,0,0.32)'; c.fill(); c.restore();
  c.textBaseline = 'middle';
  c.font = `700 40px ${FONT}`; c.fillStyle = '#f4e8cc';
  const y = 75;
  drawIcon(c, 'target', 74, y, 46);
  c.textAlign = 'left'; c.fillText(`${st.kills} / ${st.goal}`, 108, y);
  if (st.wave) {
    const kw = c.measureText(`${st.kills} / ${st.goal}`).width;
    c.font = `700 30px ${FONT}`; c.fillStyle = '#e6c36a'; c.fillText(st.wave, 108 + kw + 16, y + 2);
    c.font = `700 40px ${FONT}`; c.fillStyle = '#f4e8cc';
  }
  const exp = `EXP ${st.score}`;
  const ew = c.measureText(exp).width;
  const ex = W / 2 + 70;
  drawIcon(c, 'gem', ex - ew / 2 - 32, y, 40);
  c.textAlign = 'center'; c.fillStyle = '#f4e8cc'; c.fillText(exp, ex, y);
  const cb = `콤보 ${st.combo}`;
  const cw = c.measureText(cb).width;
  c.textAlign = 'right'; c.fillStyle = st.combo >= 3 ? '#ffd27a' : '#f4e8cc'; c.fillText(cb, W - 60, y);
  drawIcon(c, 'flame', W - 60 - cw - 28, y, 42, { hot: st.combo >= 3 });
  if (st.picImg) {
    // 그림 지령: 정답 표적의 그림. 크기 st.picPx는 시각각으로 정한 값 (기본 2.5° = 128 px). 뒤에 어두운 둥근 받침.
    const px = Math.min(st.picPx || 128, 220), cx = W / 2, cy = 240;
    c.save();
    c.globalAlpha = st.cmdDim ? 0.4 : 1;
    c.beginPath(); c.arc(cx, cy, px * 0.62, 0, Math.PI * 2);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();
    c.lineWidth = 3; c.strokeStyle = 'rgba(230,195,106,0.55)'; c.stroke();
    c.drawImage(st.picImg, cx - px / 2, cy - px / 2, px, px);
    c.restore();
  } else if (st.cmd) {
    // 지령: 한 줄(짧은 형식) 또는 두 줄 문장. 글자 크기 st.cmdPx는 시각각으로 정한 값 (예전 짧은 지령은 150 px ≈ 2.9°).
    // 두 줄 문장은 핵심 단어를 강조하지 않고 모두 같은 색·굵기로 쓴다. 넓거나 아래 안내 줄과 겹치면(설정에서 키운 경우만) 줄인다.
    const lines = Array.isArray(st.cmd) ? st.cmd : [st.cmd];
    const two = lines.length > 1;
    let px = st.cmdPx || 150;
    const fit = (p) => { c.font = `${p >= 110 ? 900 : 700} ${p}px ${FONT}`; return Math.max(...lines.map((l) => c.measureText(l).width)); };
    if (two) px = Math.min(px, 92);
    const wMax = W - 120;
    const w0 = fit(px);
    if (w0 > wMax) { px = Math.floor(px * wMax / w0); fit(px); }
    const lh = px * 1.38;
    const cy = two ? 240 : 266;
    c.textAlign = 'center';
    c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = Math.max(4, px * 0.09); c.shadowOffsetY = Math.max(2, px * 0.027);
    c.fillStyle = st.cmdDim ? 'rgba(255,244,220,0.4)' : '#fffaf0';
    lines.forEach((l, i) => c.fillText(l, W / 2, cy + (i - (lines.length - 1) / 2) * lh));
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  }
  if (st.prompt) {
    divider(c, W / 2, 362, 440);
    c.textAlign = 'center'; c.font = `700 50px ${FONT}`;
    c.fillStyle = st.promptColor || '#ffd36b';
    c.fillText(st.prompt, W / 2, 422);
  }
}

// ============================================================
// 부스 체험용 설명판: 지금 HUD 거리, 위에서 본 두 눈·HUD·표적, 조건별 거리 단서와 내 왕복 시간.
// s = { cur, conds: [{ k, label, d }], focal, target, rows: [{ title, cap, vals: { A, B, C }, w: { A, B, C } (0–1) }], hint }
// ============================================================
export function drawConcept(c, W, H, s) {
  const KS = ['A', 'B', 'C'];
  const cur = s.conds.find((x) => x.k === s.cur);
  c.clearRect(0, 0, W, H);
  drawFrame(c, W, H, 36);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `700 28px ${FONT}`; c.fillStyle = '#e6c36a';
  c.fillText('지금 퀘스트 창(HUD) 거리', W / 2, 62);
  goldText(c, `${cur.k} ${cur.label} · ${cur.d} m`, W / 2, 114, 60);

  // 위에서 본 그림: 왼쪽에 두 눈, 오른쪽으로 거리(로그 눈금). 눈 사이는 보이게 넓혀 그렸다.
  const top = 158, bot = 392, cy = 262;
  c.save(); rr(c, 44, top, W - 88, bot - top, 18); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill(); c.restore();
  const xa = 190, xb = W - 96, lo = Math.log(0.5), hi = Math.log(8);
  const X = (d) => xa + (Math.log(Math.max(0.5, Math.min(8, d))) - lo) / (hi - lo) * (xb - xa);
  c.fillStyle = 'rgba(230,195,106,0.35)'; c.fillRect(xa - 20, bot - 37, xb - xa + 40, 2);
  c.font = `500 22px ${FONT}`;
  for (const d of [0.5, 1, 2, 4, 8]) {
    c.fillStyle = 'rgba(230,195,106,0.5)'; c.fillRect(X(d) - 1, bot - 44, 2, 14);
    c.fillStyle = 'rgba(241,230,204,0.6)'; c.fillText(`${d} m`, X(d), bot - 16);
  }
  const ex = 104, ey = [cy - 24, cy + 24];
  const xH = X(cur.d), xT = X(s.target), xF = X(s.focal);
  // 초점 거리: 렌즈 때문에 눈의 초점(조절)은 늘 이 거리에 맞는다
  c.save(); c.setLineDash([10, 9]); c.strokeStyle = 'rgba(110,210,255,0.85)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(xF, top + 42); c.lineTo(xF, bot - 52); c.stroke(); c.restore();
  c.font = `700 24px ${FONT}`; c.fillStyle = '#7fd8ff'; c.fillText(`초점 ${s.focal} m`, xF, top + 22);
  drawIcon(c, 'target', xT, cy, 50);
  c.font = `700 24px ${FONT}`; c.fillStyle = '#f4e8cc'; c.fillText(`표적 ${s.target} m`, xT, top + 22);
  // 시선: 표적으로(흰 점선), HUD로(금색). 두 시선이 만나는 곳까지 눈을 모은다(수렴).
  c.save(); c.setLineDash([6, 8]); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
  for (const y of ey) { c.beginPath(); c.moveTo(ex, y); c.lineTo(xT, cy); c.stroke(); }
  c.restore();
  c.strokeStyle = '#f2c95e'; c.lineWidth = 3.5;
  for (const y of ey) { c.beginPath(); c.moveTo(ex, y); c.lineTo(xH, cy); c.stroke(); }
  c.fillStyle = '#f2c95e'; rr(c, xH - 5, cy - 40, 10, 80, 4); c.fill();
  c.font = `700 24px ${FONT}`; c.fillText(`HUD ${cur.d} m`, xH, cy + 62);
  for (const y of ey) {
    c.beginPath(); c.arc(ex, y, 13, 0, Math.PI * 2); c.fillStyle = '#f4ead8'; c.fill();
    c.beginPath(); c.arc(ex + 5, y, 6, 0, Math.PI * 2); c.fillStyle = '#2a1a10'; c.fill();
  }
  c.font = `500 22px ${FONT}`; c.fillStyle = 'rgba(241,230,204,0.6)'; c.fillText('두 눈', ex, cy + 62);

  // 조건별 표: 지금 조건 열을 강조한다
  const cols = { A: 540, B: 706, C: 872 }, cw = 156, g0 = 410, rh = 78;
  const gb = g0 + 48 + s.rows.length * rh;
  c.save(); rr(c, cols[s.cur] - cw / 2, g0, cw, gb - g0, 16);
  c.fillStyle = 'rgba(230,195,106,0.14)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = 'rgba(242,201,94,0.85)'; c.stroke(); c.restore();
  c.font = `700 26px ${FONT}`;
  for (const k of KS) {
    const cd = s.conds.find((x) => x.k === k);
    c.fillStyle = k === s.cur ? '#ffd27a' : 'rgba(241,230,204,0.7)';
    c.fillText(`${k} · ${cd.d} m`, cols[k], g0 + 26);
  }
  s.rows.forEach((r, i) => {
    const y = g0 + 48 + i * rh + rh / 2;
    c.textAlign = 'left';
    c.font = `700 28px ${FONT}`; c.fillStyle = '#f4e8cc'; c.fillText(r.title, 68, y - 13);
    c.font = `500 22px ${FONT}`; c.fillStyle = 'rgba(241,230,204,0.6)'; c.fillText(r.cap, 68, y + 19);
    c.textAlign = 'center';
    for (const k of KS) {
      const on = k === s.cur;
      c.font = `700 30px ${FONT}`; c.fillStyle = on ? '#fffaf0' : 'rgba(241,230,204,0.62)';
      c.fillText(r.vals[k], cols[k], y - 9);
      c.fillStyle = 'rgba(255,255,255,0.1)'; rr(c, cols[k] - 60, y + 17, 120, 10, 5); c.fill();
      const bw = 120 * Math.max(0, Math.min(1, r.w[k] || 0));
      if (bw > 1) { c.fillStyle = on ? '#f2c95e' : 'rgba(200,180,140,0.55)'; rr(c, cols[k] - 60, y + 17, bw, 10, 5); c.fill(); }
    }
    if (i < s.rows.length - 1) { c.fillStyle = 'rgba(230,195,106,0.18)'; c.fillRect(60, y + rh / 2, W - 120, 1); }
  });
  c.textAlign = 'center'; c.font = `500 22px ${FONT}`; c.fillStyle = 'rgba(241,230,204,0.62)';
  c.fillText(s.hint, W / 2, H - 46);
}

// ============================================================
// 패널 (안내, 무기 선택, 설문)
// ============================================================
export function drawButton(c, r, b, hover) {
  const { x, y, w, h } = r;
  const hot = hover && !b.disabled;
  c.save();
  if (hot) { c.shadowColor = 'rgba(255,200,100,0.85)'; c.shadowBlur = 28; }
  rr(c, x, y, w, h, 18);
  const g = c.createLinearGradient(0, y, 0, y + h);
  if (b.disabled) { g.addColorStop(0, '#26222c'); g.addColorStop(1, '#16131a'); }
  else if (hot) { g.addColorStop(0, '#dcac4e'); g.addColorStop(1, '#7c541c'); }
  else { g.addColorStop(0, '#47395a'); g.addColorStop(1, '#241c30'); }
  c.fillStyle = g; c.fill();
  c.shadowBlur = 0; c.shadowColor = 'transparent';
  c.lineWidth = 3; c.strokeStyle = b.disabled ? '#4a4252' : hot ? '#fff0b8' : '#c9a24f'; c.stroke();
  rr(c, x + 5, y + 5, w - 10, Math.min(h * 0.42, 56), 13); c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const labelColor = b.disabled ? '#77707f' : '#fff8e6';
  if (b.icon) {
    c.globalAlpha = b.disabled ? 0.35 : 1;
    drawIcon(c, b.icon, x + w / 2, y + h * 0.37, Math.min(w, h) * 0.62);
    c.globalAlpha = 1;
    c.font = `900 44px ${SERIF}`; c.fillStyle = labelColor; c.fillText(b.label, x + w / 2, y + h * 0.74);
    if (b.sub) { c.font = `500 24px ${FONT}`; c.fillStyle = b.disabled ? '#77707f' : '#f7dfa6'; c.fillText(b.sub, x + w / 2, y + h * 0.89); }
    if (b.disabled) drawIcon(c, 'lock', x + w - 34, y + 36, 40);
  } else {
    c.font = `700 ${b.label.length > 4 ? 38 : 46}px ${FONT}`; c.fillStyle = labelColor;
    c.fillText(b.label, x + w / 2, y + (b.sub ? h * 0.38 : h / 2 + 2));
    if (b.sub) { c.font = `500 26px ${FONT}`; c.fillStyle = '#f7dfa6'; c.fillText(b.sub, x + w / 2, y + h * 0.74); }
  }
  c.restore();
}
function drawStats(c, W, y, stats, bh = 112) {
  const n = stats.length, bw = 250, gap = 22;
  let x = (W - (n * bw + (n - 1) * gap)) / 2;
  for (const st of stats) {
    rr(c, x, y, bw, bh, 16); c.fillStyle = 'rgba(0,0,0,0.32)'; c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(230,195,106,0.5)'; c.stroke();
    c.textAlign = 'center';
    c.font = `500 26px ${FONT}`; c.fillStyle = '#b8a888'; c.fillText(st.label, x + bw / 2, y + bh * 0.27);
    goldText(c, String(st.value), x + bw / 2, y + bh * 0.68, bh > 105 ? 46 : 42);
    x += bw + gap;
  }
}
// 별 (filled=false면 빈 별)
export function drawStar(c, x, y, r, filled, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    if (i) c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); else c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  c.closePath();
  if (filled) {
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#f5c242'); g.addColorStop(1, '#b0731c');
    c.fillStyle = g; c.shadowColor = 'rgba(255,200,80,0.9)'; c.shadowBlur = 22; c.fill();
    c.shadowBlur = 0; c.shadowColor = 'transparent';
  } else { c.fillStyle = 'rgba(0,0,0,0.38)'; c.fill(); }
  c.lineWidth = 3; c.strokeStyle = filled ? '#fff0b8' : 'rgba(230,195,106,0.45)'; c.stroke();
  c.restore();
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));
// 경험치 막대: e0 → e1 로 차오르고, 레벨이 오르면 "레벨 업!"
function drawXp(c, W, y, xp, k) {
  const kk = clamp01((k - 0.55) / 0.4);
  const e = xp.e0 + (xp.e1 - xp.e0) * kk;
  const now = xp.info(e), start = xp.info(xp.e0);
  const bw = 560, bh = 26, x = (W - bw) / 2 + 30;
  c.textBaseline = 'middle';
  goldText(c, `Lv ${now.lv}`, x - 70, y + bh / 2, 40);
  rr(c, x, y, bw, bh, 13); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
  c.lineWidth = 2; c.strokeStyle = 'rgba(230,195,106,0.55)'; c.stroke();
  if (now.frac > 0.001) {
    c.save(); rr(c, x, y, bw, bh, 13); c.clip();
    const g = c.createLinearGradient(x, 0, x + bw, 0);
    g.addColorStop(0, '#7a4fd8'); g.addColorStop(0.6, '#5fb8ff'); g.addColorStop(1, '#bff4ff');
    c.fillStyle = g; c.fillRect(x, y, bw * now.frac, bh);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x, y, bw * now.frac, bh * 0.4);
    c.restore();
  }
  c.textAlign = 'right'; c.font = `700 26px ${FONT}`; c.fillStyle = '#ece0c6';
  c.fillText(`+${Math.round(e - xp.e0)} EXP`, x + bw, y - 22);
  if (now.lv > start.lv) {
    c.textAlign = 'left';
    c.shadowColor = 'rgba(255,210,120,0.9)'; c.shadowBlur = 18;
    goldText(c, '레벨 업!', x, y - 24, 34);
    c.shadowBlur = 0;
  }
  c.textAlign = 'center';
}
// 모험가 카드 (튜토리얼 마지막 화면)
function drawCard(c, W, card, k) {
  const cx = 250, cy = 300, R = 110;
  const pop = 0.7 + 0.3 * (1 - (1 - clamp01(k / 0.35)) ** 3);
  c.save(); c.translate(cx, cy);
  const g = c.createRadialGradient(0, 0, 10, 0, 0, 230);
  g.addColorStop(0, 'rgba(255,214,120,0.45)'); g.addColorStop(1, 'rgba(255,214,120,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 230, 0, Math.PI * 2); c.fill();
  c.rotate(k * 0.6); c.fillStyle = 'rgba(255,230,160,0.12)';
  for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-22, -220); c.lineTo(22, -220); c.closePath(); c.fill(); }
  c.restore();
  c.save(); c.translate(cx, cy); c.scale(pop, pop);
  const RANKC = { S: ['#fff1b0', '#d9a12c'], A: ['#eaf4ff', '#7d9ac0'], B: ['#f5d0a8', '#a0643a'], C: ['#d8d2e0', '#6a6478'] }[card.rank];
  const eg = c.createLinearGradient(0, -R, 0, R); eg.addColorStop(0, '#3a2c50'); eg.addColorStop(1, '#140e1c');
  c.fillStyle = eg; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
  c.lineWidth = 8; c.strokeStyle = RANKC[1]; c.stroke();
  c.lineWidth = 2; c.strokeStyle = RANKC[0]; c.beginPath(); c.arc(0, 0, R - 14, 0, Math.PI * 2); c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 150px ${SERIF}`;
  const lg = c.createLinearGradient(0, -70, 0, 70); lg.addColorStop(0, RANKC[0]); lg.addColorStop(1, RANKC[1]);
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 12; c.fillStyle = lg; c.fillText(card.rank, 0, 10);
  c.shadowBlur = 0; c.shadowColor = 'transparent';
  c.restore();
  drawStar(c, cx - 46, cy + R + 40, 18, true);
  c.textAlign = 'left'; c.font = `700 32px ${FONT}`; c.fillStyle = '#f4e8cc';
  c.fillText(`${card.stars} / ${card.maxStars}`, cx - 20, cy + R + 41);
  const rows = [['칭호', card.title], ['레벨', `Lv ${card.level}`], ['총 경험치', String(card.exp)], ['최고 콤보', String(card.combo)], ['정확도', `${card.acc}%`]];
  const x0 = 440, x1 = W - 80;
  rows.forEach(([label, value], i) => {
    const y = 200 + i * 47, show = clamp01((k - 0.25 - i * 0.1) / 0.15);
    c.globalAlpha = show;
    c.textAlign = 'left'; c.font = `500 28px ${FONT}`; c.fillStyle = '#b8a888'; c.fillText(label, x0, y);
    c.textAlign = 'right';
    if (i === 0) goldText(c, value, x1, y, 34);
    else { c.font = `800 32px ${FONT}`; c.fillStyle = '#fff6e0'; c.fillText(value, x1, y); }
    if (i < rows.length - 1) { c.fillStyle = 'rgba(230,195,106,0.25)'; c.fillRect(x0, y + 23, x1 - x0, 1); }
    c.globalAlpha = 1;
  });
  c.textAlign = 'center';
}
export function drawPanel(c, W, H, s, rects, hover) {
  c.clearRect(0, 0, W, H);
  drawFrame(c, W, H, 36);
  c.textBaseline = 'middle'; c.textAlign = 'center';
  const ty = s.kicker ? 106 : 96;
  const k = s._k ?? 1; // 등장 애니메이션 진행도 (0~1)
  if (s.glow) {
    const g = c.createRadialGradient(W / 2, ty, 10, W / 2, ty, 380);
    g.addColorStop(0, 'rgba(255,214,120,0.5)'); g.addColorStop(1, 'rgba(255,214,120,0)');
    c.save(); rr(c, 8, 8, W - 16, H - 16, 34); c.clip(); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.translate(W / 2, ty); c.fillStyle = 'rgba(255,230,160,0.12)';
    for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(-30, -520); c.lineTo(30, -520); c.closePath(); c.fill(); }
    c.restore();
  }
  if (s.kicker) { c.font = `700 26px ${FONT}`; c.fillStyle = '#c9a86a'; c.fillText(s.kicker, W / 2, 56); }
  goldText(c, s.title || '', W / 2, ty, 58);
  divider(c, W / 2, ty + 50, 540);
  let y = ty + 100;
  if (s.card) drawCard(c, W, s.card, k);
  if (s.stars !== undefined) {
    for (let i = 0; i < 3; i++) {
      const t0 = 0.12 + i * 0.2, on = i < s.stars && k > t0;
      const pop = on ? 1 + 0.45 * (1 - clamp01((k - t0) / 0.1)) : 1;
      drawStar(c, W / 2 + (i - 1) * 100, y - 2, i === 1 ? 44 : 36, on, pop);
    }
    y += 56;
  }
  c.font = `500 34px ${FONT}`; c.fillStyle = '#ece0c6';
  for (const ln of s.lines || []) { c.fillText(ln, W / 2, y); y += 50; }
  if (s.stats) { drawStats(c, W, y - 14, s.stats, s.statsH || 112); y += (s.statsH || 112) + 34; }
  if (s.xp) drawXp(c, W, y, s.xp, k);
  (s.buttons || []).forEach((b, i) => drawButton(c, rects[i], b, i === hover));
  c.font = `500 28px ${FONT}`; c.fillStyle = '#a99a7e';
  if (s.footerL) { c.textAlign = 'left'; c.fillText(s.footerL, 92, H - 44); }
  if (s.footerR) { c.textAlign = 'right'; c.fillText(s.footerR, W - 92, H - 44); }
}

// ============================================================
// 텍스처
// ============================================================
function drawRune(c, W) {
  const R = rng(99), cx = W / 2, r = W / 2;
  c.translate(cx, cx);
  c.strokeStyle = '#ffe6a8'; c.fillStyle = '#ffe6a8';
  c.shadowColor = '#ffc860'; c.shadowBlur = W * 0.02;
  const circle = (rad, lw) => { c.lineWidth = lw; c.beginPath(); c.arc(0, 0, rad, 0, Math.PI * 2); c.stroke(); };
  circle(r * 0.97, W * 0.009); circle(r * 0.86, W * 0.007); circle(r * 0.81, W * 0.003);
  const n = 28;
  c.lineWidth = W * 0.005;
  for (let i = 0; i < n; i++) {
    c.save(); c.rotate(i / n * Math.PI * 2); c.translate(0, -r * 0.915);
    const s = r * 0.035;
    c.beginPath();
    for (let k = 0; k < 3; k++) {
      const x0 = (R() - 0.5) * 2 * s, y0 = (R() - 0.5) * 2 * s, x1 = (R() - 0.5) * 2 * s, y1 = (R() - 0.5) * 2 * s;
      c.moveTo(x0, y0); c.lineTo(x1, y1);
    }
    c.stroke(); c.restore();
  }
  for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); diamond(c, 0, -r * 0.97, W * 0.018); c.restore(); }
}
function drawWood(c, W) {
  const R = rng(3), n = 5, pw = W / n;
  const base = ['#7b5232', '#6e472a', '#835a37', '#744c2e', '#6a4428'];
  for (let i = 0; i < n; i++) {
    c.fillStyle = base[i]; c.fillRect(i * pw, 0, pw, W);
    c.strokeStyle = 'rgba(40,22,10,0.35)'; c.lineWidth = 1.2;
    for (let k = 0; k < 9; k++) {
      const x0 = i * pw + R() * pw;
      c.beginPath();
      for (let y = 0; y <= W; y += 8) { const x = x0 + Math.sin(y * 0.05 + k) * 2.5; if (y) c.lineTo(x, y); else c.moveTo(x, y); }
      c.stroke();
    }
    if (R() < 0.6) {
      const kx = i * pw + pw * (0.3 + R() * 0.4), ky = R() * W;
      c.strokeStyle = 'rgba(40,22,10,0.5)';
      for (let r = 3; r < 12; r += 3) { c.beginPath(); c.ellipse(kx, ky, r * 0.6, r, 0, 0, Math.PI * 2); c.stroke(); }
    }
    c.fillStyle = 'rgba(20,10,5,0.75)'; c.fillRect(i * pw - 1.5, 0, 3, W);
  }
  const g = c.createRadialGradient(W / 2, W / 2, W * 0.2, W / 2, W / 2, W * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = g; c.fillRect(0, 0, W, W);
}
function drawGrass(c, W) {
  const R = rng(7);
  c.fillStyle = '#3b6230'; c.fillRect(0, 0, W, W);
  for (let i = 0; i < 60; i++) {
    const x = R() * W, y = R() * W, r = 20 + R() * 60, dark = R() < 0.5;
    for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) {
      const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, dark ? 'rgba(28,58,24,0.35)' : 'rgba(115,150,60,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
  const cols = ['#2e5426', '#477a34', '#5a8f3e', '#355f2a', '#6c9e46', '#3f6b2f'];
  c.lineWidth = 1.4;
  for (let i = 0; i < 9000; i++) {
    const x = R() * W, y = R() * W, l = 3 + R() * 6, a = -Math.PI / 2 + (R() - 0.5) * 0.9;
    c.strokeStyle = cols[(R() * cols.length) | 0];
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  for (let i = 0; i < 50; i++) { c.fillStyle = R() < 0.5 ? '#f4e48a' : '#f2f0ea'; c.beginPath(); c.arc(R() * W, R() * W, 1.6, 0, Math.PI * 2); c.fill(); }
}
function drawStone(c, W) {
  const R = rng(11), cx = W / 2;
  c.fillStyle = '#2e2b34'; c.fillRect(0, 0, W, W);
  const rings = [0, 0.2, 0.42, 0.64, 0.84, 1.0];
  for (let j = 0; j < rings.length - 1; j++) {
    const r0 = rings[j] * cx, r1 = rings[j + 1] * cx, segs = j === 0 ? 1 : 6 + j * 5, off = R() * Math.PI;
    for (let s = 0; s < segs; s++) {
      const a0 = off + s / segs * Math.PI * 2, a1 = off + (s + 1) / segs * Math.PI * 2, v = (100 + R() * 45) | 0;
      c.fillStyle = `rgb(${v},${v - 6},${v + 10})`;
      c.beginPath();
      if (j === 0) c.arc(cx, cx, r1 - 3, 0, Math.PI * 2);
      else { c.arc(cx, cx, r1 - 3, a0 + 0.014, a1 - 0.014); c.arc(cx, cx, r0 + 3, a1 - 0.014, a0 + 0.014, true); c.closePath(); }
      c.fill();
    }
  }
  for (let i = 0; i < 4000; i++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.08)'; c.fillRect(R() * W, R() * W, 1.5, 1.5); }
}
function cloudDrawer(seed) {
  return (c, W, H) => {
    const R = rng(seed);
    for (let i = 0; i < 18; i++) {
      const x = W * (0.12 + R() * 0.76), y = H * (0.42 + R() * 0.28), r = H * (0.16 + R() * 0.24);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
  };
}
function drawFlash(c, W) {
  const cx = W / 2;
  const g = c.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(0.25, 'rgba(255,210,110,0.9)'); g.addColorStop(1, 'rgba(255,120,30,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, W);
  c.translate(cx, cx); c.fillStyle = 'rgba(255,232,170,0.9)';
  for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(0, -cx * 0.95); c.lineTo(cx * 0.07, 0); c.lineTo(-cx * 0.07, 0); c.closePath(); c.fill(); }
}
function drawFlame(c, W, H) {
  const g = c.createRadialGradient(W / 2, H * 0.7, 2, W / 2, H * 0.6, H * 0.5);
  g.addColorStop(0, 'rgba(255,250,215,1)'); g.addColorStop(0.3, 'rgba(255,190,80,0.95)');
  g.addColorStop(0.65, 'rgba(255,90,30,0.55)'); g.addColorStop(1, 'rgba(200,40,10,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo(W / 2, 4);
  c.bezierCurveTo(W * 0.98, H * 0.45, W * 0.95, H * 0.96, W / 2, H - 4);
  c.bezierCurveTo(W * 0.05, H * 0.96, W * 0.02, H * 0.45, W / 2, 4); c.fill();
}
function drawHalo(c, W) {
  const cx = W / 2;
  const g = c.createRadialGradient(cx, cx, cx * 0.5, cx, cx, cx);
  g.addColorStop(0, 'rgba(255,60,40,0)'); g.addColorStop(0.55, 'rgba(255,70,50,0.95)'); g.addColorStop(1, 'rgba(255,40,20,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, W);
}
function drawBanner(c, W, H) {
  const shape = () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H); c.lineTo(W / 2, H * 0.84); c.lineTo(0, H); c.closePath(); };
  shape(); c.save(); c.clip();
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7e1a34'); g.addColorStop(1, '#3a0816');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.restore();
  c.save(); c.translate(W / 2, H / 2); c.scale(0.86, 0.93); c.translate(-W / 2, -H / 2);
  shape(); c.lineWidth = 9; c.strokeStyle = '#d9b45a'; c.stroke(); c.restore();
  drawIcon(c, 'gun', W / 2, H * 0.36, W * 0.6);
  c.fillStyle = '#d9b45a';
  for (let i = -1; i <= 1; i++) diamond(c, W / 2 + i * 34, H * 0.6, i ? 8 : 12);
}
function drawMoon(c, W) {
  const cx = W / 2;
  const g = c.createRadialGradient(cx, cx, cx * 0.3, cx, cx, cx);
  g.addColorStop(0, 'rgba(255,245,220,0.45)'); g.addColorStop(1, 'rgba(255,245,220,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, W);
  c.fillStyle = '#fff4d6'; c.beginPath(); c.arc(cx, cx, cx * 0.34, 0, Math.PI * 2); c.fill();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath(); c.arc(cx + cx * 0.17, cx - cx * 0.09, cx * 0.3, 0, Math.PI * 2); c.fill();
  c.globalCompositeOperation = 'source-over';
}
function drawReticle(c, W) {
  const cx = W / 2;
  c.strokeStyle = '#ffffff'; c.lineWidth = W * 0.07;
  c.beginPath(); c.arc(cx, cx, cx * 0.6, 0, Math.PI * 2); c.stroke();
  c.lineWidth = W * 0.06;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * cx * 0.72, cx + Math.sin(a) * cx * 0.72); c.lineTo(cx + Math.cos(a) * cx * 0.95, cx + Math.sin(a) * cx * 0.95); c.stroke();
  }
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(cx, cx, cx * 0.14, 0, Math.PI * 2); c.fill();
}

// ============================================================
// 초기화: 렌더러를 만든 다음 한 번 부른다
// ============================================================
export function initArt(renderer) {
  ANISO = renderer.capabilities.getMaxAnisotropy();
  TX.dot = makeTex(64, 64, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  TX.rune = makeTex(512, 512, drawRune);
  TX.wood = makeTex(256, 256, drawWood);
  TX.grass = makeTex(512, 512, drawGrass, 80);
  TX.stone = makeTex(512, 512, drawStone);
  TX.clouds = [5, 8, 13].map((s) => makeTex(256, 128, cloudDrawer(s)));
  TX.flash = makeTex(128, 128, drawFlash);
  TX.flame = makeTex(64, 128, drawFlame);
  TX.halo = makeTex(256, 256, drawHalo);
  TX.banner = makeTex(256, 512, drawBanner);
  TX.moon = makeTex(128, 128, drawMoon);
  TX.reticle = makeTex(128, 128, drawReticle);
  TX.chip = makeTex(32, 32, (c, w) => { c.fillStyle = '#fff'; c.fillRect(w * 0.18, w * 0.18, w * 0.64, w * 0.64); }); // 나뭇조각·잎 입자
  TX.toon = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
  TX.toon.minFilter = TX.toon.magFilter = THREE.NearestFilter;
  TX.toon.generateMipmaps = false;
  TX.toon.needsUpdate = true;

  MAT.outline = new THREE.MeshBasicMaterial({ color: 0x1a0e14, side: THREE.BackSide });
  MAT.ink = new THREE.MeshBasicMaterial({ color: 0x140c10 });
  MAT.white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  MAT.shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
  MAT.stem = new THREE.MeshToonMaterial({ color: 0xf0e2c4, gradientMap: TX.toon });
  MAT.gill = new THREE.MeshToonMaterial({ color: 0xc9b48e, gradientMap: TX.toon });
  MAT.wood = new THREE.MeshLambertMaterial({ map: TX.wood });
  MAT.iron = new THREE.MeshLambertMaterial({ color: 0x8b90a2 });
  MAT.marker = new THREE.MeshBasicMaterial({ map: TX.rune, color: 0xffd98a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  MAT.halo = new THREE.MeshBasicMaterial({ map: TX.halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

  G.dome = new THREE.SphereGeometry(0.85, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  G.disc = new THREE.CircleGeometry(0.85, 32);
  G.blob = new THREE.SphereGeometry(0.85, 32, 20);
  G.eye = new THREE.SphereGeometry(0.13, 14, 10);
  G.pupil = new THREE.SphereGeometry(0.068, 10, 8);
  G.hl = new THREE.SphereGeometry(0.028, 8, 6);
  G.brow = new THREE.BoxGeometry(0.2, 0.05, 0.04);
  G.batBody = new THREE.SphereGeometry(0.45, 24, 16);
  G.ear = new THREE.ConeGeometry(0.12, 0.32, 8);
  G.fang = new THREE.ConeGeometry(0.035, 0.1, 6);
  G.wingL = wingGeo(-1); G.wingR = wingGeo(1);
  G.stem = new THREE.CylinderGeometry(0.3, 0.36, 0.75, 18);
  G.spot = new THREE.SphereGeometry(0.12, 12, 8);
  G.head = new THREE.SphereGeometry(0.55, 24, 16);
  G.skirt = new THREE.CylinderGeometry(0.55, 0.62, 0.6, 24, 1, true);
  G.tail = new THREE.ConeGeometry(0.22, 0.4, 10);
  G.mouth = new THREE.SphereGeometry(0.1, 12, 8);
  G.board = new THREE.CircleGeometry(1, 48);
  G.rim = new THREE.TorusGeometry(0.95, 0.065, 8, 48);
  G.stud = new THREE.SphereGeometry(0.05, 8, 6);
  G.circle = new THREE.CircleGeometry(0.55, 48);
  G.square = new THREE.PlaneGeometry(0.92, 0.92);
  G.triangle = new THREE.CircleGeometry(0.68, 3, Math.PI / 2);
  G.star = starGeo(0.7, 0.3);
  G.halo = new THREE.PlaneGeometry(2.6, 2.6);
  G.marker = new THREE.PlaneGeometry(2.52, 2.52);
}
function starGeo(R, r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
    if (i) s.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); else s.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s);
}
function wingGeo(sx) {
  const w = new THREE.Shape();
  const pts = [[0, 0.22], [0.62, 0.44], [1.0, 0.34], [0.84, 0.08], [0.98, -0.2], [0.7, -0.12], [0.55, -0.3], [0, -0.14]];
  pts.forEach(([x, y], i) => (i ? w.lineTo(sx * x, y) : w.moveTo(sx * x, y)));
  w.closePath();
  return new THREE.ExtrudeGeometry(w, { depth: 0.05, bevelEnabled: false });
}

// ============================================================
// 표적
// ============================================================
const paintCache = new Map();
const paint = (hex) => { if (!paintCache.has(hex)) paintCache.set(hex, new THREE.MeshBasicMaterial({ color: hex })); return paintCache.get(hex); };
const toonCache = new Map();
const toon = (hex) => { if (!toonCache.has(hex)) toonCache.set(hex, new THREE.MeshToonMaterial({ color: hex, gradientMap: TX.toon })); return toonCache.get(hex); };
const darker = (hex, f) => new THREE.Color(hex).multiplyScalar(f).getHex();
function ol(mesh, t = 0.07) {
  const o = new THREE.Mesh(mesh.geometry, MAT.outline);
  o.scale.setScalar(1 + t);
  mesh.add(o);
  return mesh;
}
function eyes(p, y, z, gap, s = 1) {
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(G.eye, MAT.white); e.scale.setScalar(s); e.position.set(sx * gap, y, z);
    const pu = new THREE.Mesh(G.pupil, MAT.ink); pu.scale.setScalar(s); pu.position.set(sx * gap - sx * 0.012, y - 0.01, z + 0.09 * s);
    const h = new THREE.Mesh(G.hl, MAT.white); h.position.set(sx * gap + 0.03 * s, y + 0.035 * s, z + 0.15 * s);
    p.add(e, pu, h);
  }
}
function brows(p, y, z, gap, ang = 0.38, s = 1) {
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(G.brow, MAT.ink); b.scale.setScalar(s); b.position.set(sx * gap, y, z); b.rotation.z = sx * ang;
    p.add(b);
  }
}

export function makeMarker() { return new THREE.Mesh(G.marker, MAT.marker); }
export function makeHalo() { return new THREE.Mesh(G.halo, MAT.halo); }

// ============================================================
// 불러온 모델(models.js) 다듬기
// ============================================================
const V = () => new THREE.Vector3();
const lambertCache = new Map();
// glTF의 PBR 재질을 Quest에서 가벼운 Lambert 재질로 바꾼다 (같은 재질은 한 번만 만든다)
function lambert(m) {
  if (!lambertCache.has(m.uuid)) {
    lambertCache.set(m.uuid, new THREE.MeshLambertMaterial({
      name: m.name, map: m.map, color: m.color, alphaTest: m.alphaTest, transparent: m.transparent, side: m.side,
    }));
  }
  return lambertCache.get(m.uuid);
}
function cloneLambert(src) {
  const m = src.clone(true);
  m.traverse((o) => { if (o.isMesh) o.material = lambert(o.material); });
  return m;
}
// 부모 없는 묶음 안에서 잰 실제 꼭짓점 범위
function boxOf(holder) { holder.updateMatrixWorld(true); return new THREE.Box3().setFromObject(holder, true); }
// 모델을 묶음에 넣고, 가장 긴 변(axes 중)이 size가 되게 줄인 뒤 가운데를 원점에 둔다
function fitted(model, size, axes = 'xyz') {
  const holder = new THREE.Group();
  holder.add(model);
  const sz = boxOf(holder).getSize(V());
  model.scale.multiplyScalar(size / Math.max(...[...axes].map((a) => sz[a])));
  model.position.sub(boxOf(holder).getCenter(V()));
  return holder;
}

// 문양 방패 과녁 (반지름 1). 방패는 KayKit 나무 방패, 없으면 코드로 만든 판
let shieldTpl = null;
export function makeShield(shapeKey, hex) {
  const g = new THREE.Group();
  let front = 0.03;
  if (GL.shield) {
    if (!shieldTpl) {
      const holder = fitted(cloneLambert(GL.shield.scene), 2, 'xy');
      shieldTpl = { holder, front: boxOf(holder).max.z };
    }
    g.add(shieldTpl.holder.clone(true));
    front = shieldTpl.front;
  } else {
    const board = new THREE.Mesh(G.board, MAT.wood);
    const rim = new THREE.Mesh(G.rim, MAT.iron); rim.position.z = 0.02;
    g.add(board, rim);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 8;
      const s = new THREE.Mesh(G.stud, MAT.iron); s.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.03);
      g.add(s);
    }
  }
  // 문양은 방패 가장 앞(가운데 쇠 장식)보다 조금 앞에 그린다
  const out = new THREE.Mesh(G[shapeKey], MAT.ink); out.scale.setScalar(1.16); out.position.z = front + 0.02;
  const sym = new THREE.Mesh(G[shapeKey], paint(hex)); sym.position.z = front + 0.04;
  g.add(out, sym);
  return g;
}

// 몬스터: Quaternius 몬스터 모델. 몸통 색(body)만 지령 색으로 바꾸고, 제자리 대기 동작을 반복한다.
// size = 가장 긴 변(가로·세로) 길이. 반지름 1 과녁과 겉보기 크기가 비슷하게 맞춤.
const MON = {
  slime: { body: 0x3d5235, anim: 'Idle', size: 2.15 },
  demon: { body: 0x721923, anim: 'Flying_Idle', size: 2.9 },
  mushroom: { body: 0x2a6f8b, anim: 'Idle', size: 2.4 },
  ghost: { body: 0x2a1030, anim: 'Flying_Idle', size: 2.5 },
};
const monMat = new Map(), monFit = {};
// 32×32 색 아틀라스에서 몸통 색 칸만 새 색으로 칠한 텍스처
function recolorAtlas(img, from, to) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  const f = [(from >> 16) & 255, (from >> 8) & 255, from & 255], t = [(to >> 16) & 255, (to >> 8) & 255, to & 255];
  for (let i = 0; i < d.data.length; i += 4) {
    if (Math.abs(d.data[i] - f[0]) + Math.abs(d.data[i + 1] - f[1]) + Math.abs(d.data[i + 2] - f[2]) < 12) {
      d.data[i] = t[0]; d.data[i + 1] = t[1]; d.data[i + 2] = t[2];
    }
  }
  x.putImageData(d, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  return tex;
}
export function makeMonster(kind, hex) {
  const src = GL[kind], spec = MON[kind];
  if (!src || !spec) return makeMonsterShape(kind === 'demon' ? 'bat' : kind, hex);
  const clip = src.animations.find((a) => a.name === spec.anim) || src.animations[0];
  if (!monFit[kind]) { // 동작 첫 자세로 한 번 재서 크기·가운데를 정한다
    const probe = cloneSkinned(src.scene);
    if (clip) { const mx = new THREE.AnimationMixer(probe); mx.clipAction(clip).play(); mx.update(0); }
    const holder = new THREE.Group(); holder.add(probe);
    const b = boxOf(holder), sz = b.getSize(V());
    const s = spec.size / Math.max(sz.x, sz.y);
    monFit[kind] = { s, off: b.getCenter(V()).multiplyScalar(-s) };
  }
  const key = kind + hex;
  if (!monMat.has(key)) {
    let map = null;
    src.scene.traverse((o) => { if (o.isMesh && !map) map = o.material.map; });
    monMat.set(key, new THREE.MeshToonMaterial({ map: recolorAtlas(map.image, spec.body, hex), gradientMap: TX.toon }));
  }
  const model = cloneSkinned(src.scene);
  model.traverse((o) => { if (o.isMesh) { o.material = monMat.get(key); o.frustumCulled = false; } });
  const fit = new THREE.Group();
  fit.scale.setScalar(monFit[kind].s);
  fit.position.copy(monFit[kind].off);
  fit.add(model);
  const root = new THREE.Group();
  root.add(fit);
  let mixer = null, action = null;
  if (clip) {
    mixer = new THREE.AnimationMixer(model);
    action = mixer.clipAction(clip);
    action.play(); action.time = Math.random() * clip.duration; // 몬스터마다 동작이 엇갈리게
    mixer.update(0);
  }
  return { root, body: null, mixer, action };
}

// 예전 코드 몬스터 (모델을 못 불러왔을 때). body만 둥실거린다.
const MON_FIT = { slime: [1.12, 0.03], bat: [1.2, -0.03], mushroom: [1.2, 0.15], ghost: [1.1, 0.05] };
function makeMonsterShape(kind, hex) {
  const body = new THREE.Group();
  const mat = toon(hex), dark = toon(darker(hex, 0.6));
  if (kind === 'slime') {
    const blob = ol(new THREE.Mesh(G.blob, mat)); blob.scale.set(1, 0.8, 0.85); blob.position.y = -0.05;
    body.add(blob);
    const shine = new THREE.Mesh(G.eye, MAT.shine); shine.scale.set(1.4, 0.8, 0.5); shine.position.set(-0.42, 0.3, 0.6);
    body.add(shine);
    eyes(body, 0.02, 0.68, 0.26); brows(body, 0.22, 0.66, 0.26);
  } else if (kind === 'bat') {
    body.add(ol(new THREE.Mesh(G.batBody, mat)));
    for (const sx of [-1, 1]) {
      const wing = ol(new THREE.Mesh(sx < 0 ? G.wingL : G.wingR, dark), 0.05); wing.position.z = -0.1;
      const ear = ol(new THREE.Mesh(G.ear, dark)); ear.position.set(sx * 0.22, 0.48, 0); ear.rotation.z = -sx * 0.25;
      const fang = new THREE.Mesh(G.fang, MAT.white); fang.rotation.x = Math.PI; fang.position.set(sx * 0.08, -0.2, 0.41);
      body.add(wing, ear, fang);
    }
    eyes(body, 0.08, 0.37, 0.15, 0.9); brows(body, 0.25, 0.4, 0.15, 0.38, 0.9);
  } else if (kind === 'mushroom') {
    const stem = ol(new THREE.Mesh(G.stem, MAT.stem)); stem.position.y = -0.5; body.add(stem);
    const cap = ol(new THREE.Mesh(G.dome, mat)); cap.scale.y = 0.8; cap.position.y = -0.15; body.add(cap);
    const under = new THREE.Mesh(G.disc, MAT.gill); under.rotation.x = Math.PI / 2; cap.add(under);
    for (const [a, t] of [[-0.75, 0.9], [0.55, 0.75], [0.05, 0.35], [0.95, 1.15], [-0.35, 1.25], [-1.1, 1.3]]) {
      const n = new THREE.Vector3(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a));
      const spot = new THREE.Mesh(G.spot, MAT.white); spot.scale.set(1, 1, 0.3);
      spot.position.copy(n).multiplyScalar(0.85);
      spot.quaternion.setFromUnitVectors(Z, n);
      cap.add(spot);
    }
    eyes(body, -0.45, 0.34, 0.13, 0.85); brows(body, -0.3, 0.36, 0.13, 0.3, 0.8);
  } else { // ghost
    const head = ol(new THREE.Mesh(G.head, mat)); head.position.y = 0.2; body.add(head);
    const skirt = ol(new THREE.Mesh(G.skirt, mat)); skirt.position.y = -0.1; body.add(skirt);
    for (const x of [-0.4, 0, 0.4]) {
      const tail = ol(new THREE.Mesh(G.tail, mat)); tail.rotation.x = Math.PI; tail.position.set(x, -0.6, 0);
      body.add(tail);
    }
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(G.eye, MAT.ink); e.scale.set(0.8, 1.25, 0.6); e.position.set(sx * 0.2, 0.28, 0.5);
      const h = new THREE.Mesh(G.hl, MAT.white); h.position.set(sx * 0.2 + 0.03, 0.37, 0.58);
      body.add(e, h);
    }
    const mouth = new THREE.Mesh(G.mouth, MAT.ink); mouth.scale.set(1.1, 0.7, 0.5); mouth.position.set(0, 0.02, 0.53);
    body.add(mouth);
  }
  const [sc, dy] = MON_FIT[kind];
  const root = new THREE.Group();
  root.scale.setScalar(sc); root.position.y = dy * sc;
  root.add(body);
  return { root, body };
}

// ============================================================
// 마법 권총 (컨트롤러 레이 방향 -Z로 총열이 향한다)
// Quaternius 해적 권총에 룬 보석을 박았다. 총구 끝은 (0, 0.004, -0.245): 조준선 시작점(MUZZLE)과 맞춤.
// ============================================================
let gunTpl = null;
function gunTemplate() {
  const p = cloneLambert(GL.pistol.scene);
  p.rotation.y = Math.PI / 2; // 모델의 총열(+X)을 앞(-Z)으로
  const holder = new THREE.Group();
  holder.add(p);
  let b = boxOf(holder);
  p.scale.multiplyScalar(0.34 / (b.max.z - b.min.z)); // 길이 34 cm
  b = boxOf(holder);
  // 총구 중심 = 앞쪽 끝 3 cm 안 꼭짓점들의 평균
  const tip = V(), w = V();
  let n = 0;
  holder.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      w.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (w.z < b.min.z + 0.03) { tip.add(w); n++; }
    }
  });
  tip.divideScalar(Math.max(1, n));
  p.position.add(new THREE.Vector3(-tip.x, 0.004 - tip.y, -0.245 - b.min.z));
  b = boxOf(holder);
  return { holder, side: b.max.x, top: b.max.y };
}
export function makeGun() {
  if (!GL.pistol) return makeGunShape();
  if (!gunTpl) gunTpl = gunTemplate();
  const g = new THREE.Group();
  g.add(gunTpl.holder.clone(true));
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x5ff2ff });
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 8), gemMat);
  gem.position.set(gunTpl.side + 0.002, -0.012, -0.02); // 오른쪽 옆면, 방아쇠 위
  g.add(gem);
  const gem2 = gem.clone(); gem2.position.x = -gem.position.x; g.add(gem2); // 왼손으로 들어도 보이게
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, color: 0x5ff2ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.position.copy(gem.position); glow.scale.setScalar(0.05); g.add(glow);
  const glow2 = glow.clone(); glow2.position.copy(gem2.position); g.add(glow2);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.flash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  flash.position.set(0, 0.004, -0.26); flash.scale.setScalar(0.1); flash.visible = false; g.add(flash);
  const drum = new THREE.Group(); // 예전 리볼버의 탄창 자리 (반동 코드가 돌린다)
  g.add(drum);
  // glow 두 개가 같은 재질을 나눠 쓰므로 색·밝기 변경이 양쪽에 함께 적용된다
  glow2.material = glow.material;
  g.userData = { flash, drum, gem: gemMat, glow };
  return g;
}
// 예전 코드 리볼버 (모델을 못 불러왔을 때)
function makeGunShape() {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0x4a4f5c, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x23252c });
  const brass = new THREE.MeshLambertMaterial({ color: 0xc8963e, flatShading: true });
  const wood = new THREE.MeshLambertMaterial({ color: 0x6e3f22, flatShading: true });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x5ff2ff });
  const mesh = (geo, mat, x, y, z, rx = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); g.add(m); return m; };
  mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.19, 10), steel, 0, 0.004, -0.115, Math.PI / 2);
  mesh(new THREE.BoxGeometry(0.008, 0.008, 0.17), brass, 0, 0.021, -0.11);
  mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.016, 12), brass, 0, 0.004, -0.205, Math.PI / 2);
  const drum = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.046, 6), brass, 0, 0, -0.01, Math.PI / 2);
  mesh(new THREE.BoxGeometry(0.03, 0.046, 0.07), steel, 0, -0.002, 0.03);
  mesh(new THREE.BoxGeometry(0.01, 0.026, 0.016), dark, 0, 0.028, 0.062, -0.4);
  mesh(new THREE.BoxGeometry(0.028, 0.11, 0.038), wood, 0, -0.068, 0.068, -0.42);
  mesh(new THREE.SphereGeometry(0.02, 10, 8), brass, 0, -0.122, 0.094);
  mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 16, Math.PI), brass, 0, -0.03, 0.022, 0, Math.PI / 2).rotation.z = Math.PI;
  const gem = mesh(new THREE.SphereGeometry(0.009, 10, 8), gemMat, 0.017, 0.005, 0.03);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, color: 0x5ff2ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.position.copy(gem.position); glow.scale.setScalar(0.045); g.add(glow);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.flash, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  flash.position.set(0, 0.004, -0.25); flash.scale.setScalar(0.1); flash.visible = false; g.add(flash);
  g.userData = { flash, drum, gem: gemMat, glow };
  return g;
}

// ============================================================
// 부엉 교관 (안내 캐릭터)과 말풍선
// ============================================================
export function makeOwl() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const brown = toon(0x8a5a32), dark = toon(0x5a361c), cream = toon(0xf3e2c0), orange = toon(0xf2a33a), red = toon(0xc8323c);
  const gold = new THREE.MeshPhongMaterial({ color: 0xe0b04a, shininess: 80 });
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, outline = 0, parent = body) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    if (outline) ol(m, outline);
    parent.add(m); return m;
  };
  const sph = (r) => new THREE.SphereGeometry(r, 20, 14);
  add(sph(0.11), brown, 0, 0, 0, 1, 1.15, 0.95, 0.06);          // 몸
  add(sph(0.075), cream, 0, -0.035, 0.068, 1, 1.1, 0.55);       // 배
  const wings = [];
  for (const sx of [-1, 1]) {
    add(sph(0.048), cream, sx * 0.043, 0.055, 0.082, 1, 1, 0.45); // 얼굴 원반
    add(sph(0.03), MAT.white, sx * 0.043, 0.057, 0.1);            // 눈
    add(sph(0.02), orange, sx * 0.043, 0.057, 0.12, 1, 1, 0.5);
    add(sph(0.012), MAT.ink, sx * 0.043, 0.057, 0.127);
    add(sph(0.005), MAT.white, sx * 0.043 + 0.008, 0.066, 0.132);
    const tuft = add(new THREE.ConeGeometry(0.022, 0.07, 6), dark, sx * 0.065, 0.135, 0, 1, 1, 1, 0.08);
    tuft.rotation.z = -sx * 0.45;
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.095, 0.035, 0); body.add(pivot);
    add(sph(0.07), dark, sx * 0.012, -0.055, -0.005, 0.35, 1, 0.75, 0.08, pivot);
    wings.push(pivot);
    const foot = add(new THREE.ConeGeometry(0.012, 0.03, 6), orange, sx * 0.035, -0.128, 0.045);
    foot.rotation.x = Math.PI / 2;
  }
  const beak = add(new THREE.ConeGeometry(0.016, 0.042, 8), orange, 0, 0.022, 0.115);
  beak.rotation.x = Math.PI * 0.88;
  const scarf = add(new THREE.TorusGeometry(0.098, 0.017, 8, 24), red, 0, -0.035, 0);
  scarf.rotation.x = Math.PI / 2;
  const tail = add(new THREE.BoxGeometry(0.03, 0.07, 0.012), red, 0.045, -0.08, 0.085);
  tail.rotation.z = 0.35;
  add(new THREE.TorusGeometry(0.034, 0.004, 6, 20), gold, 0.043, 0.057, 0.104); // 외알 안경
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, color: 0xffe6a8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  aura.position.z = -0.06; aura.scale.setScalar(0.55);
  root.add(aura);
  return { root, body, wings, beak };
}
function wrapLines(c, text, maxW) {
  const words = text.split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
// 말풍선: 아래쪽 꼬리가 부엉이를 가리킨다
export function makeBubble() {
  const W = 1024, H = 300;
  const { ctx: c, tex } = canvasTex(W, H);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56 * H / W),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  mesh.renderOrder = 1001;
  const draw = (speaker, text) => {
    c.clearRect(0, 0, W, H);
    const bh = H - 66;
    const shape = () => {
      rr(c, 10, 10, W - 20, bh, 44);
      c.moveTo(W / 2 - 34, bh + 10); c.lineTo(W / 2, H - 8); c.lineTo(W / 2 + 34, bh + 10);
    };
    c.beginPath(); shape();
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(44,34,62,0.96)'); g.addColorStop(1, 'rgba(18,13,26,0.96)');
    c.fillStyle = g; c.fill();
    rr(c, 10, 10, W - 20, bh, 44); c.lineWidth = 5; c.strokeStyle = '#e6c36a'; c.stroke();
    c.textBaseline = 'middle';
    c.textAlign = 'left'; c.font = `700 32px ${FONT}`; c.fillStyle = '#e6c36a'; c.fillText(speaker, 58, 52);
    let size = 54, lines;
    do { c.font = `800 ${size}px ${FONT}`; lines = wrapLines(c, text, W - 120); size -= 4; } while (lines.length > 2 && size > 34);
    c.textAlign = 'center'; c.fillStyle = '#fffaf0';
    const lh = size * 1.3, y0 = 150 - (lines.length - 1) * lh / 2;
    lines.forEach((ln, i) => c.fillText(ln, W / 2, y0 + i * lh));
    tex.needsUpdate = true;
  };
  return { mesh, draw };
}

// ============================================================
// 무기 고르는 공간: 배경 없이 어둠 속에 무기가 떠 있다
// ============================================================
// 가운데를 원점으로 맞춘 전시용 무기 (높이 약 0.6~0.75 m)
export function makeDisplayWeapon(kind) {
  const root = new THREE.Group(), g = new THREE.Group();
  root.add(g);
  // KayKit 검·지팡이·석궁, 해적 권총 (가장 긴 변 길이로 크기를 맞춘다)
  const pick = { sword: ['sword', 0.74], staff: ['staff', 0.9], bow: ['crossbow', 0.66] }[kind];
  if (pick && GL[pick[0]]) {
    let m = cloneLambert(GL[pick[0]].scene);
    if (kind === 'bow') { // 개머리를 위로 세워 활대가 가로로 보이게, 조금 기울임
      m.rotation.x = -Math.PI / 2 + 0.3;
      const tilt = new THREE.Group();
      tilt.add(m); tilt.rotation.set(0, 0.35, 0.6);
      m = tilt;
    }
    g.add(fitted(m, pick[1]));
    return root;
  }
  if (kind === 'gun' && GL.pistol) {
    const gun = makeGun();
    gun.rotation.y = -Math.PI / 2; // 옆모습
    g.add(fitted(gun, 0.92));
    return root;
  }
  const steel = new THREE.MeshPhongMaterial({ color: 0xdfe6ee, shininess: 90, specular: 0x8a8a8a, flatShading: true });
  const gold = new THREE.MeshPhongMaterial({ color: 0xd9a845, shininess: 60, specular: 0x664422 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x7a4a26 });
  const leather = new THREE.MeshLambertMaterial({ color: 0x3a2418 });
  const add = (geo, mat, x, y, z = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m; };
  if (kind === 'sword') {
    const s = new THREE.Shape();
    s.moveTo(-0.032, 0); s.lineTo(0.032, 0); s.lineTo(0.032, 0.46); s.lineTo(0, 0.55); s.lineTo(-0.032, 0.46); s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), steel, 0, 0.03, -0.005);
    add(new THREE.BoxGeometry(0.2, 0.03, 0.04), gold, 0, 0.015);
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 10), leather, 0, -0.065);
    add(new THREE.SphereGeometry(0.026, 12, 8), gold, 0, -0.14);
    add(new THREE.OctahedronGeometry(0.018), new THREE.MeshBasicMaterial({ color: 0xff4a5a }), 0, 0.015, 0.024);
    g.position.y = -0.2;
  } else if (kind === 'bow') {
    const arc = add(new THREE.TorusGeometry(0.32, 0.013, 8, 40, Math.PI * 0.85), wood, 0, 0);
    arc.rotation.z = Math.PI * 0.575;
    add(new THREE.CylinderGeometry(0.0025, 0.0025, 0.62, 6), new THREE.MeshBasicMaterial({ color: 0xf2ecd8 }), -0.075, 0);
    add(new THREE.CylinderGeometry(0.019, 0.019, 0.09, 10), leather, -0.32, 0);
    add(new THREE.CylinderGeometry(0.005, 0.005, 0.52, 6), new THREE.MeshLambertMaterial({ color: 0xd9c9a6 }), -0.3, 0, 0.02, Math.PI / 2);
    add(new THREE.ConeGeometry(0.018, 0.06, 6), steel, -0.585, 0, 0.02, Math.PI / 2);
    for (const sy of [-1, 1]) {
      const f = add(new THREE.PlaneGeometry(0.07, 0.025), new THREE.MeshBasicMaterial({ color: 0xc0392b, side: THREE.DoubleSide }), -0.08, sy * 0.014, 0.02);
      f.rotation.z = sy * 0.3;
    }
    g.position.x = 0.2;
  } else if (kind === 'staff') {
    add(new THREE.CylinderGeometry(0.015, 0.02, 0.8, 10), wood, 0, -0.08);
    add(new THREE.CylinderGeometry(0.026, 0.02, 0.05, 12), gold, 0, 0.33);
    const ring = add(new THREE.TorusGeometry(0.06, 0.008, 6, 24), gold, 0, 0.4);
    ring.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.1, 6), gold);
      c.position.set(Math.cos(a) * 0.055, 0.44, Math.sin(a) * 0.055);
      c.rotation.set(Math.sin(a) * -0.35, 0, Math.cos(a) * 0.35);
      g.add(c);
    }
    add(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: 0x8ff6ff }), 0, 0.4);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, color: 0x5fd8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.position.set(0, 0.4, 0); glow.scale.setScalar(0.32); g.add(glow);
    g.position.y = -0.08;
  } else { // gun: 손에 드는 리볼버를 키워서 옆모습이 보이게
    const gun = makeGun();
    gun.scale.setScalar(2.8);
    gun.rotation.y = -Math.PI / 2;
    g.add(gun);
    g.position.set(-0.3, 0.04, 0);
  }
  return root;
}
// 잠긴 무기는 어둡게
export function dimModel(root, f = 0.42) {
  root.traverse((o) => {
    if (!o.material) return;
    o.material = o.material.clone();
    if (o.material.color) o.material.color.multiplyScalar(f);
    if (o.material.specular) o.material.specular.multiplyScalar(f);
  });
}
// 무기 아래 바닥 마법진
export function makePedestal(locked) {
  const base = locked ? 0.22 : 0.6;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({
    map: TX.rune, color: locked ? 0x8a7aa8 : 0xffd98a, transparent: true, opacity: base,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  m.rotation.x = -Math.PI / 2;
  m.userData.base = base;
  return m;
}
// 무기 이름표
export function makeWeaponLabel(name, locked) {
  const { ctx, tex } = canvasTex(512, 160);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (locked) {
    ctx.font = `900 72px ${SERIF}`; ctx.fillStyle = '#8a8196'; ctx.fillText(name, 256, 58);
    drawIcon(ctx, 'lock', 214, 128, 34);
    ctx.textAlign = 'left'; ctx.font = `500 30px ${FONT}`; ctx.fillStyle = '#8a8196'; ctx.fillText('잠김', 238, 130);
  } else {
    goldText(ctx, name, 256, 58, 76);
    ctx.font = `700 30px ${FONT}`; ctx.fillStyle = '#f7dfa6'; ctx.fillText('선택 가능', 256, 130);
  }
  tex.needsUpdate = true;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13125),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
}
// 공중에 뜬 제목 글자 (테두리 없는 글자만)
export function makeTitlePlane() {
  const { ctx, tex } = canvasTex(1024, 256);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  const draw = (title, sub, warn = false) => {
    ctx.clearRect(0, 0, 1024, 256);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 30px ${FONT}`; ctx.fillStyle = '#c9a86a'; ctx.fillText('모험의 시작', 512, 32);
    goldText(ctx, title, 512, 106, 90);
    divider(ctx, 512, 166, 520);
    ctx.font = `500 40px ${FONT}`; ctx.fillStyle = warn ? '#ff9a8a' : '#ece0c6';
    ctx.fillText(sub, 512, 216);
    tex.needsUpdate = true;
  };
  return { mesh, draw };
}
// 어둠 속에 떠다니는 희미한 빛 먼지
export function makeVoidDust() {
  const R = rng(31), n = 220, p = [];
  for (let i = 0; i < n; i++) {
    const r = 1.4 + R() * 5, th = R() * Math.PI * 2, ph = Math.acos(2 * R() - 1);
    p.push(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.03, map: TX.dot, color: 0xffe0a0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
}
// HUD 자막 (더빙 대사)
export function drawSubtitle(c, W, H, st) {
  c.clearRect(0, 0, W, H);
  drawFrame(c, W, H, 40);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (st.speaker) {
    c.font = `700 38px ${FONT}`; c.fillStyle = '#c9a86a'; c.fillText(st.speaker, W / 2, 96);
    divider(c, W / 2, 140, 380);
  }
  let size = 88;
  c.font = `800 ${size}px ${FONT}`;
  while (size > 48 && c.measureText(st.text).width > W - 140) { size -= 4; c.font = `800 ${size}px ${FONT}`; }
  c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = 12; c.shadowOffsetY = 4;
  c.fillStyle = '#fffaf0'; c.fillText(st.text, W / 2, 290);
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
}

// ============================================================
// 효과
// ============================================================
export function makeBurst(pos, hex, scale, now) {
  const n = 34;
  const p = new Float32Array(n * 3), v = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const c1 = new THREE.Color(hex), c2 = new THREE.Color(0xffe2a0), d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.set([pos.x, pos.y, pos.z], i * 3);
    d.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(scale * (3.5 + Math.random() * 4));
    v.set([d.x, d.y, d.z], i * 3);
    const c = c1.clone().lerp(c2, Math.random() * 0.6);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: scale * 0.5, map: TX.dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const obj = new THREE.Points(geo, mat);
  let last = now;
  return {
    obj, t0: now, dur: 380,
    update(t) {
      const dt = (t - last) / 1000; last = t;
      for (let i = 0; i < n; i++) {
        p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
        v[i * 3 + 1] -= scale * 6 * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = Math.max(0, 1 - (t - this.t0) / this.dur);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
export function makeFloatText(text, pos, scale, now) {
  const { ctx, tex } = canvasTex(256, 96);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  goldText(ctx, text, 128, 50, 64, FONT, 900);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false });
  const obj = new THREE.Sprite(mat);
  obj.renderOrder = 998;
  obj.scale.set(scale * 2.6, scale * 0.98, 1);
  obj.position.copy(pos);
  const y0 = pos.y;
  return {
    obj, t0: now, dur: 380,
    update(t) {
      const k = (t - this.t0) / this.dur;
      obj.position.y = y0 + scale * 1.4 * k;
      mat.opacity = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
    },
    dispose() { tex.dispose(); mat.dispose(); },
  };
}

// 마법 탄환: 총구에서 맞는 곳까지 빛나는 탄두와 꼬리가 날아간다 (리볼버 룬 색).
// 명중 판정은 방아쇠를 당긴 순간에 끝나고, 이것은 보이기만 한다.
let trailGeo = null;
export function makeBullet(from, to, hex, now, speed) {
  if (!trailGeo) {
    // 앞(z=0)은 굵고 밝고, 뒤(z=1)로 갈수록 가늘고 어두워지는 꼬리
    trailGeo = new THREE.CylinderGeometry(0.15, 1, 1, 6, 1, true);
    trailGeo.rotateX(Math.PI / 2); trailGeo.translate(0, 0, 0.5);
    const pos = trailGeo.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const b = 1 - pos.getZ(i); col.set([b, b, b], i * 3); }
    trailGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const dir = to.clone().sub(from), dist = dir.length();
  dir.divideScalar(dist || 1);
  const L = 1.1; // 꼬리 길이 (m)
  const g = new THREE.Group();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
  g.position.copy(from);
  const add = (m) => new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...m }));
  const core = add({ color: 0xffffff }); core.scale.setScalar(0.05);
  const glow = add({ color: hex, opacity: 0.8 }); glow.scale.setScalar(0.17);
  const trailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.35), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const trail = new THREE.Mesh(trailGeo, trailMat);
  trail.scale.set(0.007, 0.007, 0.001);
  g.add(trail, glow, core);
  return {
    obj: g, t0: now, dur: (dist + L) / speed * 1000 + 20,
    update(t) {
      const e = (t - this.t0) / 1000 * speed, s = Math.min(e, dist);
      g.position.copy(from).addScaledVector(dir, s);
      trail.scale.z = Math.max(0.001, s - Math.max(0, e - L));
      core.visible = glow.visible = e < dist;
    },
    dispose() { core.material.dispose(); glow.material.dispose(); trailMat.dispose(); },
  };
}

// 맞은 자리에서 튀는 것: 나뭇조각, 흙먼지, 불꽃, 나뭇잎, 되살아나는 마법 가루
const IMPACT = {
  wood: { n: 16, cols: [0xb07a45, 0x7a4c28, 0xe0bd85], v: [1.2, 3.0], along: 0.8, grav: 9, size: 0.07, dur: 520, tex: 'chip' },
  dust: { n: 12, cols: [0x9a8a68, 0x7d8f58, 0xb3a487], v: [0.3, 0.9], along: 0.9, grav: 0.6, drag: 3, size: 0.2, grow: 1.6, dur: 650, tex: 'dot' },
  spark: { n: 18, cols: [0xffe6a8, 0xffb04a, 0xffffff], v: [2.5, 5.5], along: 0.6, grav: 9, size: 0.05, dur: 320, tex: 'dot', add: true },
  leaf: { n: 14, cols: [0x4f8a3a, 0x3f7a34, 0x6aa84a, 0x9bc35a], v: [0.3, 1.2], along: 0.4, grav: 0.9, drag: 2, size: 0.1, dur: 1600, tex: 'chip', sway: true },
  cloth: { n: 10, cols: [0xffd36a, 0xc9302c, 0xf2e6c8], v: [0.4, 1.2], along: 0.8, grav: 1.5, drag: 2, size: 0.07, dur: 700, tex: 'chip', sway: true },
  magic: { n: 30, cols: [0xffe0a0, 0xfff4d0, 0xc9a2ff], v: [0.5, 1.6], along: 0.3, grav: -0.6, drag: 1.5, size: 0.09, dur: 750, tex: 'dot', add: true },
};
export function makeImpact(pos, normal, kind, now, scale = 1) {
  const K = IMPACT[kind], n = Math.round(K.n * Math.min(2, scale));
  const p = new Float32Array(n * 3), v = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const d = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    p.set([pos.x, pos.y, pos.z], i * 3);
    d.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize()
      .addScaledVector(normal, K.along * 1.5).normalize()
      .multiplyScalar((K.v[0] + Math.random() * (K.v[1] - K.v[0])) * Math.sqrt(scale));
    v.set([d.x, d.y, d.z], i * 3);
    c.set(K.cols[i % K.cols.length]);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const size = K.size * Math.sqrt(scale);
  const mat = new THREE.PointsMaterial({ size, map: TX[K.tex], vertexColors: true, transparent: true, depthWrite: false, fog: false,
    ...(K.add ? { blending: THREE.AdditiveBlending } : { alphaTest: 0.05 }) });
  const obj = new THREE.Points(geo, mat);
  obj.frustumCulled = false;
  let last = now;
  return {
    obj, t0: now, dur: K.dur,
    update(t) {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const k = (t - this.t0) / this.dur, drag = K.drag ? Math.exp(-K.drag * dt) : 1;
      for (let i = 0; i < n; i++) {
        const j = i * 3;
        v[j] *= drag; v[j + 2] *= drag; v[j + 1] = v[j + 1] * drag - K.grav * dt;
        if (K.sway) v[j] += Math.sin(t * 0.006 + i * 1.7) * 0.8 * dt;
        p[j] += v[j] * dt; p[j + 1] = Math.max(0.01, p[j + 1] + v[j + 1] * dt); p[j + 2] += v[j + 2] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      if (K.grow) mat.size = size * (1 + K.grow * k);
      mat.opacity = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ============================================================
// 세계: 노을 하늘, 별, 달, 구름, 산, 숲, 울타리, 횃불 기둥, 반딧불
// ============================================================
const SKY_VS = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FS = `
uniform vec3 sunDir;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec2 hz = normalize(d.xz + vec2(1e-5));
  vec2 sz = normalize(sunDir.xz);
  float warm = pow(clamp(dot(hz, sz) * 0.5 + 0.5, 0.0, 1.0), 2.5);
  vec3 horizon = mix(vec3(0.55, 0.49, 0.71), vec3(1.0, 0.63, 0.40), warm);
  vec3 mid = mix(vec3(0.30, 0.28, 0.52), vec3(0.62, 0.38, 0.52), warm);
  vec3 top = vec3(0.05, 0.06, 0.16);
  vec3 col = mix(horizon, mid, smoothstep(0.0, 0.2, h));
  col = mix(col, top, smoothstep(0.15, 0.8, h));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += vec3(1.0, 0.75, 0.45) * (pow(s, 900.0) * 3.0 + pow(s, 40.0) * 0.35 + pow(s, 6.0) * 0.12);
  col = mix(col, vec3(0.20, 0.17, 0.26), smoothstep(0.0, -0.08, h));
  gl_FragColor = vec4(col, 1.0);
}`;

function ni(g) { return g.index ? g.toNonIndexed() : g; }
function colored(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function place(g, pos, rotY = 0, s = 1) {
  g.applyMatrix4(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromAxisAngle(Y, rotY), new THREE.Vector3(s, s, s)));
  return g;
}
function mergedMesh(list) {
  return new THREE.Mesh(mergeGeometries(list, false), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}
function mat4(pos, rotY, s) {
  return new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromAxisAngle(Y, rotY), new THREE.Vector3(s, s, s));
}
// 같은 모델을 여러 자리에 놓는다. 그리기 호출을 줄이려고 부품마다 InstancedMesh 하나로 그린다.
const _im = new THREE.Matrix4();
function scatter(parent, name, mats) {
  const src = GL[name];
  if (!src || !mats.length) return;
  src.scene.updateMatrixWorld(true);
  src.scene.traverse((o) => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, lambert(o.material), mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, _im.multiplyMatrices(m, o.matrixWorld)));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    parent.add(im);
  });
}

// 총알 판정용 보이지 않는 모양. type: prop(통·상자 등) | banner | stone | wood | tree
const COLL_MAT = new THREE.MeshBasicMaterial();
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 8);
function collider(geo, type, ref = null) {
  const m = new THREE.Mesh(geo, COLL_MAT);
  m.visible = false; // 보이지 않아도 레이 판정은 된다
  m.userData = { type, ref };
  return m;
}

// 돌려주는 것: update(t), 그리고 쏘면 반응하는 것들 (props.js 가 다룬다)
//   props: 통·상자·검과 방패 { holder, model, collider, metal }
//   banners: 기둥의 깃발 { pivot, collider }
//   statics: 맞으면 부스러기만 튀는 것 (기둥, 울타리, 나무)
export function buildWorld(scene, decor) {
  const R = rng(20261127);
  const props = [], banners = [], statics = [];
  const rnd = (a, b) => a + R() * (b - a);
  const SUN = dirAzEl(-118, 5);
  scene.background = new THREE.Color(0x06050b); // 훈련장에서는 하늘이 덮고, 무기 고르는 공간에서는 이 어둠만 보인다
  scene.fog = new THREE.Fog(0x7a6c9c, 45, 170);

  decor.add(new THREE.HemisphereLight(0xcfc4ff, 0x3a4a2a, 1.4));
  const sun = new THREE.DirectionalLight(0xffc896, 1.7);
  sun.position.copy(SUN).multiplyScalar(30);
  decor.add(sun, sun.target);

  // 하늘
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 24),
    new THREE.ShaderMaterial({ uniforms: { sunDir: { value: SUN } }, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  decor.add(sky);

  // 별 (높은 하늘에만)
  {
    const n = 600, p = [], col = [];
    for (let i = 0; i < n; i++) {
      const y = 0.3 + R() * 0.7, a = R() * Math.PI * 2, rxz = Math.sqrt(1 - y * y);
      const b = (0.35 + 0.65 * R()) * Math.min(1, (y - 0.3) / 0.3);
      p.push(Math.cos(a) * rxz * 220, y * 220, Math.sin(a) * rxz * 220);
      col.push(b, b, b * 1.05);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false }));
    stars.renderOrder = -9;
    decor.add(stars);
  }

  // 달 (오른쪽 뒤)
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.moon, transparent: true, depthWrite: false, fog: false }));
  moon.position.copy(dirAzEl(150, 32)).multiplyScalar(200); moon.scale.setScalar(26); moon.renderOrder = -8;
  decor.add(moon);

  // 구름: 정면에는 아주 높이만
  const sunH = new THREE.Vector3(SUN.x, 0, SUN.z).normalize();
  for (let i = 0; i < 18; i++) {
    let az, el;
    if (i < 4) { az = rnd(-45, 45); el = rnd(30, 44); } else { az = rnd(55, 305); el = rnd(7, 24); }
    const warm = Math.max(0, dirAzEl(az, 0).dot(sunH));
    const col = new THREE.Color(0xb8a8e0).lerp(new THREE.Color(0xffb48a), warm);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.clouds[i % 3], color: col, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    s.position.copy(dirAzEl(az, el)).multiplyScalar(180);
    s.scale.set(rnd(50, 85), rnd(18, 28), 1);
    s.renderOrder = -7;
    decor.add(s);
  }

  // 먼 산 (정면은 지평선 아래로 낮게) + 가까운 언덕 (옆·뒤)
  {
    const list = [];
    const cols = [0x3b3556, 0x342f4e, 0x433a60];
    for (let az = 0; az < 360; az += 9) {
      const front = az < 48 || az > 312;
      const d = rnd(125, 150), h = front ? rnd(0.4, 1.0) : rnd(16, 36), r = rnd(12, 22), ry = R() * Math.PI;
      const p = at(az + rnd(-3, 3), d, h / 2 - 0.3);
      list.push(colored(place(ni(new THREE.ConeGeometry(r, h, 7)), p, ry), cols[(az / 9 | 0) % 3]));
      if (!front && h > 26) {
        list.push(colored(place(ni(new THREE.ConeGeometry(r * 0.3, h * 0.3, 7)), p.clone().setY(h - 0.3 - h * 0.15 + 0.05), ry), 0xe6e2f2));
      }
    }
    for (let az = 60; az <= 300; az += 11) {
      const h = rnd(6, 13);
      list.push(colored(place(ni(new THREE.ConeGeometry(rnd(10, 16), h, 6)), at(az + rnd(-4, 4), rnd(75, 95), h / 2 - 0.3), R() * 3), 0x2a3a36));
    }
    decor.add(mergedMesh(list));
  }

  // 땅, 돌 바닥, 바닥 마법진
  const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshLambertMaterial({ map: TX.grass }));
  ground.rotation.x = -Math.PI / 2;
  decor.add(ground);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.MeshLambertMaterial({ map: TX.stone }));
  pad.rotation.x = -Math.PI / 2; pad.position.y = 0.01;
  decor.add(pad);
  const floorRune = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({ map: TX.rune, color: 0xffcf70, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  floorRune.rotation.x = -Math.PI / 2; floorRune.position.y = 0.02;
  decor.add(floorRune);

  // 울타리 (옆과 뒤, 하나로 합쳐 그리기)
  {
    const list = [];
    let prev = null;
    for (let az = 66; az <= 294; az += 7.5) {
      const p = at(az, 8.5);
      list.push(colored(place(ni(new THREE.BoxGeometry(0.14, 1.2, 0.14)), p.clone().setY(0.6)), 0x6a4a2e));
      if (prev) {
        for (const h of [0.5, 0.95]) {
          const mid = prev.clone().add(p).multiplyScalar(0.5).setY(h);
          list.push(colored(place(ni(new THREE.BoxGeometry(0.06, 0.1, prev.distanceTo(p))), mid, Math.atan2(p.x - prev.x, p.z - prev.z)), 0x7a5634));
        }
      }
      prev = p;
    }
    const fence = mergedMesh(list);
    fence.userData = { type: 'wood' };
    decor.add(fence);
    statics.push(fence);
  }

  // 나무·바위·풀·꽃: Quaternius 자연 모델 (옆과 뒤 위주, 정면 ±55° 안에는 낮은 풀만)
  // 방향(45°씩 8칸)마다 따로 묶어서, 보이지 않는 쪽은 그리지 않게 한다 (Quest 부담 줄이기)
  if (GL.Pine_1) {
    const P = {};
    const put = (name, az, d, s, y = 0) => {
      const k = `${name}|${Math.floor(((az % 360) + 360) % 360 / 45)}`;
      (P[k] = P[k] || []).push(mat4(at(az, d, y), R() * Math.PI * 2, s));
    };
    const TREES = ['Pine_1', 'Pine_2', 'Pine_5', 'CommonTree_3', 'CommonTree_5'];
    const treeSize = {};
    for (let i = 0; i < 28; i++) {
      const name = TREES[(R() * TREES.length) | 0], az = rnd(74, 286), d = rnd(12, 40), s = rnd(0.7, 1.1);
      put(name, az, d, s);
      // 총알 판정: 나무 크기의 원기둥. 아래 30%는 줄기(나뭇조각), 위는 잎(나뭇잎이 떨어짐)
      if (!treeSize[name]) { GL[name].scene.updateMatrixWorld(true); treeSize[name] = new THREE.Box3().setFromObject(GL[name].scene).getSize(V()); }
      const sz = treeSize[name], h = sz.y * s, r = 0.28 * Math.min(sz.x, sz.z) * s;
      const c = collider(UNIT_CYL, 'tree', { canopyY: h * 0.3 });
      c.position.copy(at(az, d, h / 2)); c.scale.set(r, h, r);
      decor.add(c);
      statics.push(c);
    }
    for (let i = 0; i < 24; i++) {
      let az = rnd(-180, 180);
      if (Math.abs(az) < 55) az += az < 0 ? -60 : 60;
      put(`Rock_Medium_${1 + (i % 3)}`, az, rnd(3.5, 24), rnd(0.12, 0.36), -0.05);
    }
    const GRASS = ['Grass_Common_Short', 'Grass_Common_Tall', 'Grass_Wispy_Short'];
    for (let i = 0; i < 150; i++) {
      const az = rnd(-180, 180), front = Math.abs(az) < 55;
      put(front ? GRASS[0] : GRASS[i % 3], az, rnd(2.7, 22), front ? rnd(0.16, 0.24) : rnd(0.22, 0.4));
    }
    const DECO = [['Bush_Common_Flowers', 0.4, 0.65], ['Flower_3_Group', 0.25, 0.4], ['Flower_4_Group', 0.22, 0.35], ['Fern_1', 0.45, 0.7], ['Plant_1_Big', 0.25, 0.4]];
    for (let i = 0; i < 32; i++) { const [n, a, b] = DECO[i % DECO.length]; put(n, rnd(62, 298), rnd(3.2, 16), rnd(a, b)); }
    for (const k in P) scatter(decor, k.split('|')[0], P[k]);
  } else {
    const list = [];
    const leaves = [0x2d5a33, 0x25492c, 0x386b3a, 0x2f4f3f];
    for (let i = 0; i < 55; i++) {
      const az = rnd(72, 288), d = rnd(11, 42), h = rnd(3.5, 7.5), p = at(az, d), lc = leaves[i % 4];
      list.push(colored(place(ni(new THREE.CylinderGeometry(0.12 * h / 5, 0.2 * h / 5, h * 0.35, 6)), p.clone().setY(h * 0.175)), 0x5a3d25));
      list.push(colored(place(ni(new THREE.ConeGeometry(h * 0.3, h * 0.55, 7)), p.clone().setY(h * 0.5), R() * 6), lc));
      list.push(colored(place(ni(new THREE.ConeGeometry(h * 0.22, h * 0.45, 7)), p.clone().setY(h * 0.78), R() * 6), lc + 0x060806));
    }
    for (let i = 0; i < 45; i++) {
      let az = rnd(-180, 180);
      if (Math.abs(az) < 50) az += az < 0 ? -55 : 55;
      const s = rnd(0.15, 0.55);
      list.push(colored(place(ni(new THREE.DodecahedronGeometry(1, 0)), at(az, rnd(3.2, 22), s * 0.25), R() * 6, s), [0x77727f, 0x6a6672, 0x85808c][i % 3]));
    }
    const grassCols = [0x3f7a34, 0x4f8a3a, 0x356a2c, 0x5c9a40];
    for (let i = 0; i < 320; i++) {
      const c = at(rnd(-180, 180), rnd(2.7, 26));
      for (let k = 0; k < 5; k++) {
        const h = rnd(0.18, 0.42);
        const g = ni(new THREE.ConeGeometry(0.035, h, 3));
        g.rotateZ(rnd(-0.3, 0.3));
        list.push(colored(place(g, new THREE.Vector3(c.x + rnd(-0.15, 0.15), h / 2, c.z + rnd(-0.15, 0.15)), R() * 6), grassCols[(R() * 4) | 0]));
      }
    }
    decor.add(mergedMesh(list));
  }

  // 훈련장 소품: KayKit 통·상자·검과 방패 (울타리 안쪽, 옆과 뒤). 앞면이 가운데를 보게 놓는다.
  // holder 원점이 소품 바닥 가운데라서, 맞으면 바닥을 축으로 흔들린다 (props.js).
  for (const [name, az, d, s, turn] of [
    ['barrel', 80, 7.3, 0.42, 0.4], ['barrels', 90, 7.7, 0.42, 0], ['crates', -84, 7.4, 0.36, -0.3],
    ['swordShield', -96, 8.15, 0.45, 0], ['barrel', -108, 7.6, 0.38, 1.2], ['crates', 150, 7.6, 0.4, 0.5],
  ]) {
    if (!GL[name]) continue;
    const model = cloneLambert(GL[name].scene);
    const holder = new THREE.Group();
    holder.add(model);
    const b = boxOf(holder);
    const col = collider(new THREE.BoxGeometry(...b.getSize(V()).toArray()), 'prop');
    col.position.copy(b.getCenter(V()));
    holder.add(col);
    holder.position.copy(at(az, d)).setY(name === 'swordShield' ? 0.55 : 0);
    holder.rotation.y = -az * DEG + turn;
    holder.scale.setScalar(s);
    decor.add(holder);
    const p = { name, holder, model, collider: col, metal: name === 'swordShield' };
    col.userData.ref = p;
    props.push(p);
  }

  // 횃불 기둥 + 깃발 (양옆 ±58°). 깃발은 KayKit 방패 문장 깃발, 없으면 그린 깃발
  const flames = [];
  {
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8f8a9c, flatShading: true });
    const ironMat = new THREE.MeshLambertMaterial({ color: 0x3a3840, flatShading: true });
    const bannerMat = new THREE.MeshLambertMaterial({ map: TX.banner, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 });
    let bannerTpl = null;
    if (GL.banner) {
      bannerTpl = fitted(cloneLambert(GL.banner.scene), 1.75, 'y');
      const b = boxOf(bannerTpl);
      bannerTpl.position.set(0, 3.13 - b.max.y, 0.45 - b.min.z); // 가로대 아래에 매달고 기둥 앞으로
    }
    for (const az of [-58, 58]) {
      const g = new THREE.Group();
      g.position.copy(at(az, 5.4)); g.rotation.y = -az * DEG;
      const part = (geo, mat, y, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(0, y, z); g.add(m); return m; };
      part(new THREE.BoxGeometry(1.0, 0.35, 1.0), stoneMat, 0.175);
      part(new THREE.CylinderGeometry(0.3, 0.36, 2.9, 10), stoneMat, 1.8);
      part(new THREE.BoxGeometry(0.85, 0.25, 0.85), stoneMat, 3.37);
      part(new THREE.CylinderGeometry(0.42, 0.22, 0.32, 12), ironMat, 3.65);
      part(new THREE.BoxGeometry(1.1, 0.05, 0.05), ironMat, 3.1, 0.45);
      // 깃발은 가로대에 매단 축(pivot)에 달아서, 맞으면 앞으로 펄럭였다가 돌아온다
      const pivot = new THREE.Group();
      pivot.position.set(0, 3.12, 0.45);
      let flag;
      if (bannerTpl) flag = bannerTpl.clone(true);
      else { flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.7), bannerMat); flag.position.set(0, 2.24, 0.48); }
      flag.position.sub(pivot.position);
      const tmp = new THREE.Group(); tmp.add(flag);
      const fb = boxOf(tmp), fsz = fb.getSize(V());
      pivot.add(flag);
      const fcol = collider(new THREE.BoxGeometry(fsz.x, fsz.y, Math.max(0.08, fsz.z)), 'banner');
      fcol.position.copy(fb.getCenter(V()));
      pivot.add(fcol);
      g.add(pivot);
      const bn = { pivot, collider: fcol };
      fcol.userData.ref = bn;
      banners.push(bn);
      const pcol = collider(UNIT_CYL, 'stone');
      pcol.scale.set(0.4, 3.9, 0.4); pcol.position.y = 1.95;
      g.add(pcol);
      statics.push(pcol);
      for (let k = 0; k < 3; k++) {
        const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.flame, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        f.position.set((k - 1) * 0.12, k === 1 ? 4.12 : 4.0, 0);
        f.userData.base = k === 1 ? 0.9 : 0.62; f.userData.k = flames.length;
        g.add(f); flames.push(f);
      }
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, color: 0xff9a40, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      glow.position.y = 3.95; glow.scale.setScalar(2.2);
      g.add(glow);
      decor.add(g);
    }
  }

  // 반딧불 (옆·뒤)
  const FN = 80, base = new Float32Array(FN * 3), ph = new Float32Array(FN);
  for (let i = 0; i < FN; i++) {
    const p = at(rnd(65, 295), rnd(2.8, 12), rnd(0.3, 2.2));
    base.set([p.x, p.y, p.z], i * 3); ph[i] = R() * 100;
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
  fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(FN * 3), 3));
  const fireflies = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.09, map: TX.dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  fireflies.frustumCulled = false;
  decor.add(fireflies);

  return {
    props, banners, statics,
    update(t) {
      for (const f of flames) {
        const i = f.userData.k, s = f.userData.base * (1 + 0.1 * Math.sin(t * 0.012 + i * 1.7) + 0.05 * Math.sin(t * 0.029 + i));
        f.scale.set(s * 0.6, s, 1);
        f.material.opacity = 0.85 + 0.15 * Math.sin(t * 0.02 + i);
      }
      const pa = fg.attributes.position.array, ca = fg.attributes.color.array;
      for (let i = 0; i < FN; i++) {
        const q = ph[i];
        pa[i * 3] = base[i * 3] + Math.sin(t * 0.0005 + q) * 0.4;
        pa[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.0007 + q * 2) * 0.25;
        pa[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.0004 + q) * 0.4;
        const b = Math.max(0, Math.sin(t * 0.003 + q * 5));
        ca[i * 3] = 0.85 * b; ca[i * 3 + 1] = b; ca[i * 3 + 2] = 0.45 * b;
      }
      fg.attributes.position.needsUpdate = true;
      fg.attributes.color.needsUpdate = true;
      floorRune.rotation.z = t * 0.00005;
    },
  };
}
