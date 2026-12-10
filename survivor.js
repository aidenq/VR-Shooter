// ============================================================
// 서바이벌 (부스 놀이, 12/9, 처음 이름은 3분 서바이벌). 실험·부스 체험과 따로 도는 모드이고 기록을 남기지 않는다.
// 제자리에 서서 360° 사방에서 다가오는 몬스터를 돌아보며 쏜다. 몬스터가 1 m 안까지 오면 생명이 하나 준다.
// 생명 10개를 다 잃거나 정한 시간(메뉴의 분, 기본 2분)이 지나면 끝나고, 점수(몬스터마다 10–30점)로 순위를 매긴다. 처치하면 경험치가 쌓이고, 레벨이 오르면
// 강화 카드 셋 중 하나를 쏴서 고른다 (고르는 동안 시간이 멈춘다).
// 퀘스트 창(HUD)은 실험 결과에서 눈이 가장 편했던 초점 거리(B, S.focal 1.4 m)에 두고 머리를 따라온다.
// 일시정지 메뉴에서 실험의 A·B·C 거리로 바꿔 볼 수 있다 (관람객이 연구 결과를 직접 느껴 보게, 12/10). 다음 사람이면 B로 돌아간다.
// ============================================================
import * as THREE from 'three';
import {
  DEG, TX, canvasTex,
  makeMonster, makeBurst, makeFloatText, makeBullet, makeOwl,
} from './art.js';
import { GL } from './models.js';
import {
  drawHearts, drawTimer, drawScore, drawRadar, drawLevel, drawUps, drawNotice, drawCard, drawBanner,
} from './survivorHud.js';

export const SV_BASE = 180; // 난이도 곡선을 만든 기준 길이 (초). 플레이 시간이 다르면 등장 시각·무리 시각을 비율로 줄이거나 늘린다
// 플레이 시간 (초) → "2분", "1분 30초"
export const durText = (sec) => `${Math.floor(sec / 60) ? `${Math.floor(sec / 60)}분` : ''}${sec % 60 ? ` ${sec % 60}초` : ''}`.trim();
export const SV_HEARTS = 10;
const REACH = 1.0;       // 이 수평 거리(m)까지 오면 생명이 준다
const SPAWN_R = [8, 9.5]; // 나타나는 거리 (m)
const MAX_ALIVE = 40;
const BULLET_SPEED = 75;  // main.js와 같게 (보이기만 함)
const BEST_KEY = 'hudsurv.best'; // 부스 최고 기록 (실험 기록 hudexp.* 와 섞이지 않게 따로)

// 몬스터 종류: from = 몇 초부터 나오는지, w = 나오는 비율, xp = 처치 경험치 (점수는 xp × 10)
const KINDS = {
  slime: { word: '슬라임', hp: 1, speed: 0.85, xp: 1, scale: 0.32, fly: 0, color: 0x2fd16f, anim: 'Walk', from: 0, w: 1 },
  demon: { word: '박쥐', hp: 1, speed: 1.45, xp: 1, scale: 0.27, fly: 1.55, color: 0xff4545, anim: 'Flying_Idle', from: 25, w: 0.7 },
  ghost: { word: '유령', hp: 2, speed: 1.0, xp: 2, scale: 0.3, fly: 1.15, color: 0x8f7bff, anim: 'Fast_Flying', from: 55, w: 0.55 },
  mushroom: { word: '버섯', hp: 4, speed: 0.6, xp: 3, scale: 0.42, fly: 0, color: 0xffb21f, anim: 'Walk', from: 85, w: 0.4 },
};
const KIND_KEYS = Object.keys(KINDS);
const POOL_PER_KIND = 12;

// 강화 카드. l = 지금 단계 (0이면 아직 없음)
const AUTO_RATE = [0, 4, 6, 8];       // 연사: 초당 발 수
const OWL_CD = [0, 1.6, 1.2, 0.85];   // 부엉 사격: 쏘는 간격 (초). 12/10 조금 느리게
const ORBS = [0, 2, 3, 4, 5];         // 수호 룬 개수
const BOOM_R = [0, 1.4, 2.1];         // 폭발탄 반지름 (m)
const UPGRADES = [
  { k: 'power', name: '위력', max: 3, sub: (l) => `한 발 피해 ${l + 1} → ${l + 2}` },
  { k: 'spread', name: '산탄', max: 2, sub: (l) => `총알 ${1 + 2 * l}발 → ${3 + 2 * l}발` },
  { k: 'pierce', name: '관통', max: 3, sub: (l) => `${l + 1}마리 → ${l + 2}마리 뚫기` },
  { k: 'auto', name: '연사', max: 3, sub: (l) => (l ? `초당 ${AUTO_RATE[l]} → ${AUTO_RATE[l + 1]}발` : '누르고 있으면 연사') },
  { k: 'orbit', name: '수호 룬', max: 4, sub: (l) => (l ? `룬 ${ORBS[l]} → ${ORBS[l + 1]}개` : '내 주위를 도는 룬') },
  { k: 'owl', name: '부엉 사격', max: 3, sub: (l) => (l ? '부엉이가 더 빨리' : '부엉이가 같이 쏜다') },
  { k: 'boom', name: '폭발탄', max: 2, sub: (l) => (l ? '폭발이 더 크게' : '처치하면 주변 폭발') },
  { k: 'heal', name: '회복', max: 99, sub: () => '생명 +3', when: (st) => st.hearts < SV_HEARTS },
];
const xpNeed = (lv) => 6 + 5 * (lv - 1); // lv → lv+1에 필요한 경험치 (조준 봇이 3분에 Lv 16이어서 12/9 늘림, 12/10 몬스터가 늘어 한 번 더)
// 난이도 (12/10, 사용자: "강화 잘 고르면 되게 쉽다". 조준 봇이 좋은 강화로 2분 동안 생명을 하나도 안 잃었다)
// k = 판 진행 비율 (0–1)
const spawnGap = (k) => 0.95 - 0.68 * Math.pow(Math.min(1, k), 0.9); // 나오는 간격 0.95초 → 0.27초 (처음부터 바쁘게, 뒤는 너무 가파르지 않게)
const extraHp = (k) => (k > 0.5 ? 1 : 0) + (k > 0.85 ? 1 : 0);     // 뒤로 갈수록 몬스터가 튼튼해진다
const speedUp = (k) => 1 + 0.5 * k;                                  // 빠르기 1배 → 1.5배

const V = () => new THREE.Vector3();
const wrapAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ctx: main.js가 넘겨주는 장면·소리·패널 도구
export function createSurvivor(ctx) {
  const { scene, camera, panel } = ctx;

  // HUD 거리 조건 (실험과 같은 A·B·C 값)
  const HUD_CONDS = { A: '가까이', B: '초점 거리', C: '표적 거리' };
  let hudCond = 'B';
  const hudDist = () => { const S = ctx.S(); return hudCond === 'A' ? S.near : hudCond === 'C' ? S.target : S.focal; };
  const hudLabel = (c = hudCond) => { const S = ctx.S(); return `${c} ${HUD_CONDS[c]} ${c === 'A' ? S.near : c === 'C' ? S.target : S.focal} m`; };
  function setHudCond(c) {
    hudCond = c;
    layoutHud();
    if (st && st.cards) layoutCards();
    if (st) notice(`HUD 거리 ${hudLabel()}`, '#9fd8ff', 2.2);
  }
  const nextHudCond = () => ({ A: 'B', B: 'C', C: 'A' })[hudCond];
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // ---------------- 몬스터 묶음 (미리 만들어 두고 다시 쓴다: 쏘는 중에 모델을 만들면 끊겨서) ----------------
  const pool = { slime: [], demon: [], ghost: [], mushroom: [] };
  const kindFit = {}; // 종류별 바닥에서 가운데까지 높이, 맞히는 공 반지름 (모델 크기로 잰다)
  let prepared = false;
  function buildOne(kind) {
    const K = KINDS[kind];
    const m = makeMonster(kind, K.color);
    // 이동 동작으로 바꾼다 (걷기·빠르게 날기). 없으면 원래 동작 그대로
    const gl = GL[kind];
    if (m.mixer && gl) {
      const clip = gl.animations.find((a) => a.name === K.anim);
      if (clip) { m.mixer.stopAllAction(); const a = m.mixer.clipAction(clip); a.play(); a.time = Math.random() * clip.duration; m.mixer.update(0); }
    }
    const g = new THREE.Group();
    const inner = new THREE.Group(); // 맞았을 때 찌그러지는 것은 여기에
    inner.add(m.root);
    g.add(inner);
    g.scale.setScalar(K.scale);
    if (!kindFit[kind]) {
      const b = new THREE.Box3().setFromObject(m.root);
      kindFit[kind] = { up: Math.max(0.5, -b.min.y) * K.scale, r: Math.max(0.8, (b.max.x - b.min.x) / 2) * K.scale * 1.15 };
    }
    return { g, inner, mixer: m.mixer, body: m.body, kind };
  }
  function prepare() {
    hudCond = 'B'; // 다음 사람은 다시 초점 거리부터
    if (prepared) return;
    prepared = true;
    const tmp = new THREE.Group();
    tmp.position.set(0, -60, 0);
    for (const k of KIND_KEYS) for (let i = 0; i < POOL_PER_KIND; i++) { const e = buildOne(k); pool[k].push(e); tmp.add(e.g); }
    scene.add(tmp);
    try { ctx.renderer.compile(scene, camera); } catch { /* 무시 */ }
    scene.remove(tmp);
    for (const k of KIND_KEYS) for (const e of pool[k]) tmp.remove(e.g);
  }

  // ---------------- HUD: 머리에 붙어 따라오는 조각들 (12/9 저녁, 사용자 의견) ----------------
  // 모두 초점 거리(메뉴 B 값)에 있고, 시야 가장자리에 흩어 둔다. az는 오른쪽 +, el은 위 + (°), w는 가로 시각각 (°).
  const hud = new THREE.Group();
  hud.visible = false;
  scene.add(hud);
  const widgets = {};
  function widget(name, cw, ch, az, el, w) {
    const { ctx: c, tex } = canvasTex(cw, ch);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, ch / cw),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    mesh.renderOrder = 999;
    hud.add(mesh);
    widgets[name] = { c, tex, mesh, cw, ch, az, el, w, key: null };
  }
  widget('hearts', 640, 96, -16, 13, 15);
  widget('timer', 320, 128, 0, 15.5, 7);
  widget('score', 448, 128, 16, 13, 9.5);
  widget('radar', 400, 400, -19, -12, 11);
  widget('level', 800, 140, 0, -17, 16);
  widget('ups', 480, 240, 19, -12, 10);
  widget('notice', 1200, 150, 0, 7, 26);
  const _zf = new THREE.Vector3(0, 0, 1);
  function layoutHud() {
    const d = hudDist();
    for (const w of Object.values(widgets)) {
      const dir = new THREE.Vector3(Math.sin(w.az * DEG) * Math.cos(w.el * DEG), Math.sin(w.el * DEG), -Math.cos(w.az * DEG) * Math.cos(w.el * DEG));
      w.mesh.position.copy(dir).multiplyScalar(d);
      w.mesh.quaternion.setFromUnitVectors(_zf, dir.negate()); // 눈을 향하게
      w.mesh.scale.setScalar(2 * d * Math.tan(w.w * DEG / 2));
    }
  }
  function widgetsOn(on) { for (const w of Object.values(widgets)) w.mesh.visible = on; }
  // 그릴 내용(key)이 바뀐 조각만 다시 그린다
  function paint(name, key, fn) {
    const w = widgets[name];
    if (w.key === key) return;
    w.key = key;
    fn(w.c, w.cw, w.ch);
    w.tex.needsUpdate = true;
  }

  // ---------------- 레벨 업 카드: 눈앞 초점 거리에 세 장, 쏘면 고른다 ----------------
  const cardsRoot = new THREE.Group();
  cardsRoot.visible = false;
  scene.add(cardsRoot);
  const CW = 512, CH = 720, CARD_DEG = 14, CARD_GAP = 16;
  const cardMeshes = [0, 1, 2].map((i) => {
    const { ctx: c, tex } = canvasTex(CW, CH);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, CH / CW),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    mesh.renderOrder = 1001;
    mesh.userData = { c, tex, idx: i };
    const holder = new THREE.Group(); // 원호로 둘러선 자리
    holder.add(mesh);
    cardsRoot.add(holder);
    return mesh;
  });
  // 고르는 동안 주변을 어둡게 (카드만 또렷하게)
  const dim = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x05030a, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
  dim.renderOrder = 1000;
  cardsRoot.add(dim);
  const banner = (() => {
    const { ctx: c, tex } = canvasTex(1024, 260);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 260 / 1024),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    mesh.renderOrder = 1001;
    cardsRoot.add(mesh);
    return { c, tex, mesh };
  })();
  function layoutCards() {
    const d = hudDist(), w = 2 * d * Math.tan(CARD_DEG * DEG / 2);
    cardMeshes.forEach((m, i) => {
      const a = (i - 1) * CARD_GAP * DEG;
      m.parent.position.set(Math.sin(a) * d, -0.05, -Math.cos(a) * d);
      m.parent.rotation.set(0, -a, 0);
      m.scale.setScalar(w);
    });
    banner.mesh.position.set(0, -0.05 + w * CH / CW / 2 + 0.09, -d);
    banner.mesh.scale.setScalar(w * 1.7);
  }

  // 아픔 표시: 눈앞을 잠깐 붉게
  const hurtMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff1020, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
  hurtMesh.renderOrder = 1990; hurtMesh.visible = false;
  scene.add(hurtMesh);

  // 수호 룬 (최대 5개)
  const orbs = [];
  for (let i = 0; i < ORBS[ORBS.length - 1]; i++) {
    const s = new THREE.Group();
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, color: 0x6ff0ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.scale.setScalar(0.42);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.dot, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.scale.setScalar(0.14);
    s.add(glow, core);
    s.visible = false;
    root.add(s);
    orbs.push(s);
  }
  // 부엉이 동료
  const buddy = makeOwl();
  buddy.root.scale.setScalar(0.9);
  buddy.root.visible = false;
  root.add(buddy.root);

  // ---------------- 상태 ----------------
  let st = null;
  const enemies = [];
  function fresh() {
    const dur = ctx.svSeconds();
    return {
      t: 0, hearts: SV_HEARTS, kills: 0, score: 0, xp: 0, lv: 1, pendingLv: 0, up: {}, spawnAt: 0.6,
      dur, f: dur / SV_BASE, // 이번 판 길이 (초)와 기준 대비 비율
      swarms: [40, 85, 130, 165].map((x) => x * dur / SV_BASE), swarmN: [8, 11, 14, 18], notice: null, lastNow: 0,
      radarAt: 0, cards: null, hurtT: -1e9, lastAuto: 0, owlAt: 0, orbAng: 0,
      over: false, killsByKind: { slime: 0, demon: 0, ghost: 0, mushroom: 0 },
    };
  }
  const lvOf = (k) => (st && st.up[k]) || 0;

  function head() {
    const p = camera.getWorldPosition(V());
    const e = new THREE.Euler().setFromQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()), 'YXZ');
    return { pos: p, yaw: e.y };
  }

  // ---------------- 나타나기 ----------------
  function pickKind() {
    const tt = st.t / st.f; // 기준 길이(3분)로 환산한 시각: 2분 판이면 등장 순서가 그만큼 빨리 온다
    const ok = KIND_KEYS.filter((k) => tt >= KINDS[k].from);
    const ws = ok.map((k) => KINDS[k].w * (k === 'slime' ? Math.max(0.35, 1 - tt / 240) : Math.min(1, (tt - KINDS[k].from) / 40 + 0.3)));
    let r = Math.random() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ok.length; i++) { r -= ws[i]; if (r <= 0) return ok[i]; }
    return ok[0];
  }
  function spawn(kind, az) {
    if (enemies.length >= MAX_ALIVE) return null;
    const e = pool[kind].pop() || buildOne(kind); // 묶음이 다 쓰이면 새로 (드묾)
    const K = KINDS[kind], fit = kindFit[kind];
    const h = head();
    const d = SPAWN_R[0] + Math.random() * (SPAWN_R[1] - SPAWN_R[0]);
    const baseY = K.fly ? K.fly + (Math.random() - 0.5) * 0.3 : fit.up;
    e.g.position.set(h.pos.x - Math.sin(az) * d, baseY, h.pos.z - Math.cos(az) * d);
    e.inner.scale.setScalar(0.001);
    const kk = st.t / st.dur, hp = K.hp + extraHp(kk);
    Object.assign(e, {
      hp, maxHp: hp, baseY, born: st.t, dying: false, phase: Math.random() * Math.PI * 2,
      speed: K.speed * speedUp(kk) * (0.9 + Math.random() * 0.2),
      squashT: -1e9, orbHitAt: -1e9, push: V(), r: fit.r, warned: false,
    });
    e.g.lookAt(h.pos.x, baseY, h.pos.z);
    root.add(e.g);
    enemies.push(e);
    ctx.addFxObj(makeBurst(e.g.position.clone(), 0x9a6bff, 0.12, performance.now()));
    return e;
  }
  function spawnTick() {
    if (st.t < st.spawnAt) return;
    const k = st.t / st.dur;
    st.spawnAt = st.t + spawnGap(k) * (0.75 + Math.random() * 0.5);
    const az = Math.random() * Math.PI * 2;
    spawn(pickKind(), az);
    if (k > 0.55 && Math.random() < 0.3) spawn(pickKind(), az + (Math.random() - 0.5) * 0.6); // 후반엔 가끔 둘씩
  }
  // 무리: 한 방향(60°)에서 여러 마리가 한꺼번에
  function swarmTick() {
    if (!st.swarms.length || st.t < st.swarms[0]) return;
    st.swarms.shift();
    const n = st.swarmN.shift();
    const h = head();
    const center = h.yaw + (Math.PI * 0.6 + Math.random() * Math.PI * 0.8) * (Math.random() < 0.5 ? 1 : -1); // 보지 않는 쪽
    const kind = st.t > 100 ? 'demon' : 'slime';
    for (let i = 0; i < n; i++) spawn(i % 3 === 2 && st.t > 60 ? 'ghost' : kind, center + (i / (n - 1) - 0.5) * 60 * DEG);
    const rel = wrapAng(center - h.yaw) / DEG; // +는 왼쪽
    const where = Math.abs(rel) > 135 ? '뒤쪽' : rel > 0 ? '왼쪽' : '오른쪽';
    notice(`무리가 몰려온다! ${where}`, '#ff9a7a', 2.6);
    ctx.sfx.sweep('sawtooth', 110, 220, 0.6, 0.06);
    ctx.sfx.sweep('sawtooth', 165, 330, 0.6, 0.04, 0.05);
  }
  function notice(text, color, sec) { st.notice = { text, color, until: st.t + sec }; }

  // ---------------- 맞히기 ----------------
  const _ray = new THREE.Ray(), _sph = new THREE.Sphere(), _hit = V();
  // 레이에 걸리는 살아 있는 몬스터를 가까운 순서로
  function rayHits(origin, dir) {
    _ray.set(origin, dir);
    const out = [];
    for (const e of enemies) {
      if (e.dying) continue;
      _sph.set(e.g.position, e.r);
      if (_ray.intersectSphere(_sph, _hit)) out.push({ e, dist: _hit.distanceTo(origin), point: _hit.clone() });
    }
    return out.sort((a, b) => a.dist - b.dist);
  }
  function cast(rc) {
    // 레벨 업 카드
    if (st && st.cards && ctx.phase() === 'levelup') {
      const c = rc.intersectObjects(cardMeshes, false)[0];
      if (c) return { kind: 'card', idx: c.object.userData.idx, dist: c.distance, point: c.point };
    }
    const h = rayHits(rc.ray.origin, rc.ray.direction)[0];
    return h ? { kind: 'enemy', dist: h.dist, point: h.point, obj: h.e } : null;
  }
  function damage(e, dmg, now, dir, delayMs = 0) {
    if (e.dying) return;
    e.hp -= dmg;
    if (e.hp <= 0) {
      e.dying = true; // 바로 다른 총알이 노리지 않게
      ctx.after(delayMs, () => kill(e, performance.now()));
    } else {
      ctx.after(delayMs, () => {
        if (!st || !enemies.includes(e)) return;
        e.squashT = st.t;
        if (dir) e.push.addScaledVector(new THREE.Vector3(dir.x, 0, dir.z).normalize(), 0.55); // 뒤로 밀림
        ctx.sfx.toneAt(e.g.position, 'triangle', 520, 300, 0.07, 0.12);
      });
    }
  }
  function remove(e) {
    const i = enemies.indexOf(e);
    if (i >= 0) enemies.splice(i, 1);
    root.remove(e.g);
    pool[e.kind].push(e);
  }
  function kill(e, now) {
    if (!enemies.includes(e) || !st) return;
    const K = KINDS[e.kind], pos = e.g.position.clone();
    remove(e);
    if (st.over) return;
    st.kills++; st.killsByKind[e.kind]++;
    st.score += K.xp * 10;
    st.xp += K.xp;
    while (st.xp >= xpNeed(st.lv + st.pendingLv)) { st.xp -= xpNeed(st.lv + st.pendingLv); st.pendingLv++; }
    ctx.addFxObj(makeBurst(pos, K.color, 0.16, now));
    ctx.addFxObj(makeFloatText(`+${K.xp * 10}`, pos.clone().setY(pos.y + 0.35), 0.16, now));
    ctx.sfx.hitSfx(e.kind);
    // 폭발탄: 주변에 피해 1
    const br = BOOM_R[lvOf('boom')];
    if (br) {
      ctx.addFxObj(makeBurst(pos, 0xffa040, br * 0.18, now));
      ctx.sfx.noiseAt(pos, 'lowpass', 1400, 120, 0.35, 0.35);
      for (const o of [...enemies]) if (!o.dying && o.g.position.distanceTo(pos) < br) damage(o, 1, now, o.g.position.clone().sub(pos), 60);
    }
  }

  // 방아쇠: 가운데 한 발 + 산탄. 가운데 총알의 소리·반동·탄환은 main.js의 fireGun이 그린다.
  function shoot(rc, ctrl, res) {
    if (!st || st.over) return;
    const now = performance.now();
    st.lastAuto = now;
    const origin = rc.ray.origin.clone(), dir0 = rc.ray.direction.clone();
    ctx.fireGun(rc, ctrl, res);
    const from = ctrl ? origin.clone().addScaledVector(dir0, 0.24) : new THREE.Vector3(0.12, -0.14, -0.35).applyMatrix4(camera.matrixWorld);
    const dirs = [dir0];
    const n = lvOf('spread');
    for (let i = 1; i <= n; i++) for (const s of [-1, 1]) dirs.push(dir0.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), s * i * 6 * DEG));
    const dmg = 1 + lvOf('power'), through = 1 + lvOf('pierce');
    dirs.forEach((d, i) => {
      const hits = rayHits(origin, d).slice(0, through);
      if (i > 0) { // 산탄 총알은 여기서 그린다
        const end = hits.length ? hits[0].point : origin.clone().addScaledVector(d, 30);
        ctx.addFxObj(makeBullet(from, end, ctx.gunColor(), now, BULLET_SPEED));
      }
      for (const h of hits) damage(h.e, dmg, now, d, h.dist / BULLET_SPEED * 1000);
    });
  }

  // ---------------- 진행 ----------------
  function intro() {
    ctx.setPhase('intro');
    root.visible = true;
    hud.visible = false;
    ctx.owlSay('사방에서 몬스터가 몰려와! 돌아보며 다 쓸어 버려!', 4200);
    const best = todayBest(ctx.svSeconds())[0];
    panel.show({
      kicker: '부스 놀이 · 기록 안 남김',
      title: `${durText(ctx.svSeconds())} 서바이벌`,
      lines: [
        '사방에서 몬스터가 다가온다. 돌아보며 쏴라!',
        `몬스터 ${SV_HEARTS}마리가 닿으면 끝 · ${durText(ctx.svSeconds())} 버티면 생존`,
        '레벨이 오르면 강화 카드를 하나 쏴서 고른다',
        '몬스터마다 10–30점 · 튼튼한 몬스터일수록 높은 점수',
        `퀘스트 창은 눈이 가장 편했던 초점 거리 ${ctx.S().focal} m에 (일시정지에서 거리를 바꿔 볼 수 있다)`,
      ],
      buttons: [{ label: '시작', onClick: start }],
      footerL: best ? `오늘 최고 기록: ${ptsOf(best).toLocaleString('en-US')}점` : '',
      footerR: `일시정지: ${ctx.pauseKey()}`,
    });
  }
  function start() {
    clear();
    ctx.hush();
    panel.hide();
    st = fresh();
    root.visible = true;
    layoutHud();
    for (const w of Object.values(widgets)) w.key = null;
    hud.visible = true;
    st.lastNow = performance.now();
    ctx.setPhase('play');
    ctx.sfx.chime([523, 784, 1047], 0.09, 0.08, 0.3);
    notice(`${durText(st.dur)} 버텨라!`, '#ffd27a', 2);
  }
  function update(now) {
    if (!st) return;
    const dt = Math.min(0.05, Math.max(0, (now - st.lastNow) / 1000));
    st.lastNow = now;
    if (st.over) return;
    st.t += dt;
    if (st.t >= st.dur) { end(true); return; }
    spawnTick();
    swarmTick();
    const h = head();
    // 움직이기 (닿으면 목록에서 빠지므로 복사본으로 돈다)
    for (const e of [...enemies]) {
      const K = KINDS[e.kind];
      if (e.mixer) e.mixer.update(dt * (e.dying ? 0 : 1));
      else if (e.body) e.body.position.y = Math.sin(now / 280 + e.phase) * 0.05;
      const grow = Math.min(1, (st.t - e.born) / 0.45);
      const sq = Math.max(0, 1 - (st.t - e.squashT) / 0.18);
      e.inner.scale.set(grow * (1 + 0.25 * sq), grow * (1 - 0.3 * sq), grow * (1 + 0.25 * sq));
      if (e.dying) continue;
      const p = e.g.position;
      const to = new THREE.Vector3(h.pos.x - p.x, 0, h.pos.z - p.z);
      const dist = to.length();
      if (dist < REACH) { hurt(e, now); continue; }
      to.divideScalar(dist);
      const side = new THREE.Vector3(-to.z, 0, to.x);
      const weave = K.fly ? Math.sin(st.t * 2.2 + e.phase) * 0.5 : 0; // 나는 것은 좌우로 흔들며
      p.addScaledVector(to, e.speed * dt).addScaledVector(side, weave * dt);
      p.addScaledVector(e.push, Math.min(1, dt * 8));
      e.push.multiplyScalar(Math.max(0, 1 - dt * 8));
      p.y = e.baseY + (K.fly ? Math.sin(st.t * 3 + e.phase) * 0.12 : 0);
      e.g.lookAt(h.pos.x, p.y, h.pos.z);
      // 3 m 안에 처음 들어오면 그쪽에서 으르렁 (뒤에서 오는 것을 소리로 알게)
      if (dist < 3 && !e.warned) {
        e.warned = true;
        ctx.sfx.toneAt(p, 'sawtooth', 140, 90, 0.25, 0.08);
      }
    }
    // 서로 겹치지 않게
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.dying) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.dying) continue;
        const dx = b.g.position.x - a.g.position.x, dz = b.g.position.z - a.g.position.z;
        const min = (a.r + b.r) * 0.8, d2 = dx * dx + dz * dz;
        if (d2 > 1e-6 && d2 < min * min && Math.abs(a.baseY - b.baseY) < 0.6) {
          const d = Math.sqrt(d2), k = (min - d) / d * 0.5;
          a.g.position.x -= dx * k; a.g.position.z -= dz * k;
          b.g.position.x += dx * k; b.g.position.z += dz * k;
        }
      }
    }
    updateOrbs(h, now, dt);
    updateBuddy(h, now, dt);
    autoFire(now);
    if (st.pendingLv && !st.over) { openLevelUp(); return; }
  }
  function hurt(e, now) {
    const pos = e.g.position.clone();
    remove(e);
    st.hearts--;
    st.hurtT = now;
    ctx.addFxObj(makeBurst(pos, 0xff3040, 0.14, now));
    ctx.sfx.toneAt(pos, 'sine', 160, 45, 0.3, 0.5);
    ctx.sfx.noiseAt(pos, 'lowpass', 900, 150, 0.25, 0.4);
    ctx.sfx.haptic(null, 1, 160);
    if (st.hearts <= 0) end(false);
  }
  function autoFire(now) {
    const rate = AUTO_RATE[lvOf('auto')];
    if (!rate || now - st.lastAuto < 1000 / rate) return;
    if (ctx.fireHeld()) st.lastAuto = now; // 누르고 있는 컨트롤러(마우스)마다 한 발
  }
  function updateOrbs(h, now, dt) {
    const n = ORBS[lvOf('orbit')];
    st.orbAng += dt * 2.4;
    orbs.forEach((o, i) => {
      o.visible = i < n;
      if (!o.visible) return;
      const a = st.orbAng + i / n * Math.PI * 2;
      o.position.set(h.pos.x + Math.sin(a) * 1.55, 1.0 + Math.sin(now / 300 + i) * 0.08, h.pos.z + Math.cos(a) * 1.55);
      o.children[0].material.opacity = 0.7 + 0.3 * Math.sin(now / 90 + i);
      for (const e of enemies) {
        if (e.dying || st.t - e.orbHitAt < 0.9) continue; // 같은 몬스터는 0.9초에 한 번만
        const dx = e.g.position.x - o.position.x, dz = e.g.position.z - o.position.z;
        if (dx * dx + dz * dz < (0.35 + e.r) ** 2) {
          e.orbHitAt = st.t;
          ctx.addFxObj(makeBurst(o.position.clone(), 0x6ff0ff, 0.06, now));
          damage(e, 1, now, null); // 밀어내지 않는다: 밀면 룬이 끝없는 방패가 되어 아무것도 못 닿았다 (12/10)
        }
      }
    });
  }
  function updateBuddy(h, now, dt) {
    const l = lvOf('owl');
    buddy.root.visible = l > 0;
    if (!l) return;
    // 오른쪽 어깨 위
    const yaw = h.yaw;
    const want = new THREE.Vector3(h.pos.x + Math.cos(yaw) * 0.5 - Math.sin(yaw) * 0.15, h.pos.y + 0.25 + Math.sin(now / 400) * 0.04,
      h.pos.z - Math.sin(yaw) * 0.5 - Math.cos(yaw) * 0.15);
    buddy.root.position.lerp(want, Math.min(1, dt * 6));
    const flap = 0.3 + 0.4 * Math.abs(Math.sin(now * 0.02));
    buddy.wings[0].rotation.z = -flap; buddy.wings[1].rotation.z = flap;
    if (st.t < st.owlAt) { buddy.root.rotation.set(0, yaw, 0); return; }
    // 가장 가까운 몬스터를 쏜다
    let best = null, bd = 9;
    for (const e of enemies) {
      if (e.dying) continue;
      const d = e.g.position.distanceTo(buddy.root.position);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return;
    st.owlAt = st.t + OWL_CD[l];
    const from = buddy.root.position.clone();
    buddy.root.lookAt(best.g.position);
    ctx.addFxObj(makeBullet(from, best.g.position.clone(), 0xffd36a, now, BULLET_SPEED));
    ctx.sfx.beep(1600, 0.05, 'triangle', 0.04);
    damage(best, 1, now, best.g.position.clone().sub(from), bd / BULLET_SPEED * 1000);
  }

  // ---------------- 레벨 업: 카드 셋 중 하나를 쏴서 고른다 ----------------
  function cardsFor() {
    const ok = UPGRADES.filter((u) => lvOf(u.k) < u.max && (!u.when || u.when(st)));
    const pick = [];
    const heal = ok.find((u) => u.k === 'heal');
    const rest = ok.filter((u) => u.k !== 'heal').sort(() => Math.random() - 0.5);
    // 생명이 반 넘게 줄었으면 회복을 꼭 넣는다
    if (heal && st.hearts <= SV_HEARTS / 2) pick.push(heal);
    while (pick.length < 3 && rest.length) pick.push(rest.shift());
    if (pick.length < 3 && heal && !pick.includes(heal)) pick.push(heal);
    return pick;
  }
  function openLevelUp() {
    st.pendingLv--;
    st.lv++;
    ctx.setPhase('levelup');
    ctx.sfx.chime([784, 988, 1175, 1568], 0.07, 0.09, 0.35);
    ctx.sfx.haptic(null, 0.6, 100);
    const ups = cardsFor();
    // 지금 보는 쪽 눈높이에 세운다
    const h = head();
    cardsRoot.position.copy(h.pos);
    cardsRoot.rotation.set(0, h.yaw, 0);
    layoutCards();
    cardMeshes.forEach((m, i) => {
      const u = ups[i];
      m.parent.visible = !!u;
      if (!u) return;
      const l = lvOf(u.k);
      drawCard(m.userData.c, CW, CH, { k: u.k, name: u.name, sub: u.sub(l), level: l, max: u.max, isNew: u.k !== 'heal' && l === 0 });
      m.userData.tex.needsUpdate = true;
    });
    drawBanner(banner.c, 1024, 260, st.lv);
    banner.tex.needsUpdate = true;
    const now = performance.now();
    // 마구 쏘다가 카드가 잘못 골리지 않게, 나타나는 동안(0.55초)은 잠가 둔다
    st.cards = { ups, t0: now, unlockAt: now + 550, hover: -1, picked: -1, pickT: 0 };
  }
  // 카드를 쐈을 때
  function pick(i) {
    const C = st && st.cards;
    if (!C || C.picked >= 0 || !C.ups[i]) return;
    if (performance.now() < C.unlockAt) return;
    const u = C.ups[i];
    C.picked = i; C.pickT = performance.now();
    if (u.k === 'heal') st.hearts = Math.min(SV_HEARTS, st.hearts + 3);
    else st.up[u.k] = lvOf(u.k) + 1;
    ctx.sfx.chime([1047, 1319, 1568, 2093], 0.05, 0.09, 0.3);
    ctx.sfx.haptic(null, 0.8, 90);
    const m = cardMeshes[i];
    ctx.addFxObj(makeBurst(m.getWorldPosition(V()), parseInt((u.k === 'heal' ? 'ff5a7a' : 'ffd36a'), 16), 0.1, performance.now()));
  }
  function hideCards() {
    cardsRoot.visible = false;
    if (st) st.cards = null;
  }
  // 고른 카드가 커지고 나머지가 사라진 뒤 (0.38초) 다시 시작
  function finishPick() {
    const u = st.cards.ups[st.cards.picked];
    hideCards();
    notice(`${u.name}${u.k === 'heal' ? '!' : ` ${lvOf(u.k)}`}`, '#9dffb0', 1.4);
    st.lastNow = performance.now();
    if (st.pendingLv) { openLevelUp(); return; }
    ctx.setPhase('play');
  }
  const easeBack = (k) => { const c1 = 1.7; return 1 + (c1 + 1) * (k - 1) ** 3 + c1 * (k - 1) ** 2; };
  function animateCards(now) {
    const C = st && st.cards;
    cardsRoot.visible = !!C && ctx.phase() === 'levelup';
    if (!cardsRoot.visible) return;
    const pk = C.picked >= 0 ? Math.min(1, (now - C.pickT) / 380) : 0;
    cardMeshes.forEach((m, i) => {
      const k = Math.min(1, Math.max(0, (now - C.t0 - i * 90) / 320));
      let s = k > 0 ? easeBack(k) : 0.001;
      let op = 1;
      if (C.picked < 0 && C.hover === i && now >= C.unlockAt) s *= 1.08 + 0.02 * Math.sin(now / 120);
      if (C.picked === i) s *= 1.08 + 0.25 * pk;
      else if (C.picked >= 0) { op = 1 - pk; s *= 1 - 0.3 * pk; }
      if (now < C.unlockAt) op *= 0.75;
      m.scale.setScalar(Math.max(0.001, s) * 2 * hudDist() * Math.tan(CARD_DEG * DEG / 2));
      m.material.opacity = op;
    });
    const kb = Math.min(1, (now - C.t0) / 300);
    banner.mesh.material.opacity = kb * (1 - pk);
    dim.material.opacity = 0.55 * kb * (1 - pk);
    if (pk >= 1) finishPick();
  }
  function setHover(i) { if (st && st.cards) st.cards.hover = i; }

  // ---------------- 끝 ----------------
  const ptsOf = (r) => (r.score != null ? r.score : r.kills * 10); // 점수가 없던 옛 기록은 처치 × 10
  const byScore = (a, b) => ptsOf(b) - ptsOf(a) || b.t - a.t;
  function loadBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY) || '[]'); } catch { return []; }
  }
  // 오늘, 같은 플레이 시간으로 한 기록만 (많이 잡은 순)
  function todayBest(dur) {
    const today = new Date().toDateString();
    return loadBest().filter((r) => r.day === today && (r.dur || SV_BASE) === dur).sort(byScore);
  }
  function saveBest(rec) {
    const list = todayBest(rec.dur);
    list.push(rec);
    list.sort(byScore);
    const others = loadBest().filter((r) => !list.includes(r) && !(r.day === rec.day && (r.dur || SV_BASE) === rec.dur));
    try { localStorage.setItem(BEST_KEY, JSON.stringify([...list.slice(0, 20), ...others.slice(0, 40)])); } catch { /* 저장 불가 */ }
    return { rank: list.indexOf(rec) + 1, best: list[0], n: list.length };
  }
  function end(survived) {
    st.over = true;
    const now = performance.now();
    // 남은 몬스터는 터뜨려 치운다
    enemies.slice(0, 24).forEach((e, i) => ctx.after(i * 40, () => { if (enemies.includes(e)) { ctx.addFxObj(makeBurst(e.g.position.clone(), KINDS[e.kind].color, 0.12, performance.now())); remove(e); } }));
    ctx.after(24 * 40 + 50, () => { for (const e of [...enemies]) remove(e); });
    for (const o of orbs) o.visible = false;
    buddy.root.visible = false;
    hud.visible = false;
    hideCards();
    ctx.setPhase('svdone');
    if (survived) ctx.sfx.chime([659, 880, 1175, 1568], 0.12, 0.1, 0.4);
    else { ctx.sfx.sweep('sawtooth', 400, 80, 0.9, 0.08); ctx.sfx.haptic(null, 1, 300); }
    const rec = { score: st.score, kills: st.kills, t: Math.round(Math.min(st.t, st.dur)), dur: st.dur, lv: st.lv, survived, day: new Date().toDateString() };
    const { rank, best, n } = saveBest(rec);
    const sec = rec.t, mmss = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    ctx.after(survived ? 300 : 900, () => {
      if (ctx.phase() !== 'svdone') return;
      panel.show({
        followHead: true,
        glow: survived && rank === 1,
        kicker: survived ? `${durText(st.dur)} 생존 성공!` : `쓰러졌다… ${mmss} 버팀`,
        title: `${rec.score.toLocaleString('en-US')}점`,
        lines: [rank === 1 && n > 1 ? '오늘 최고 기록!' : `오늘 ${n}명 중 ${rank}위`],
        stats: [
          { label: '처치', value: `${rec.kills}마리` },
          { label: '버틴 시간', value: mmss },
          { label: '오늘 최고', value: `${ptsOf(best).toLocaleString('en-US')}점` },
        ],
        statsH: 92,
        buttons: [
          { label: '다시 하기', onClick: start },
          { label: '다음 사람', onClick: () => { clear(); ctx.nextPerson(); } },
          { label: ctx.exitLabel(), onClick: () => { clear(); ctx.exit(); } },
        ],
      });
    });
  }

  // ---------------- 그리기 ----------------
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  function drawHUD(h, now) {
    const flash = now - st.hurtT < 450;
    paint('hearts', `${st.hearts}|${flash}`, (c, W, H) => drawHearts(c, W, H, st.hearts, SV_HEARTS, flash));
    const left = Math.max(0, Math.ceil(st.dur - st.t));
    paint('timer', left, (c, W, H) => drawTimer(c, W, H, left, left <= 10));
    paint('score', st.score, (c, W, H) => drawScore(c, W, H, st.score));
    const need = xpNeed(st.lv), k = Math.min(1, st.xp / need);
    paint('level', `${st.lv}|${k.toFixed(3)}`, (c, W, H) => drawLevel(c, W, H, st.lv, k));
    const ups = UPGRADES.filter((u) => u.k !== 'heal' && lvOf(u.k)).map((u) => ({ k: u.k, l: lvOf(u.k) }));
    paint('ups', JSON.stringify(ups), (c, W, H) => drawUps(c, W, H, ups));
    const nt = st.notice && st.t < st.notice.until ? st.notice : null;
    paint('notice', nt ? nt.text + nt.color : '', (c, W, H) => drawNotice(c, W, H, nt && nt.text, nt && nt.color));
    // 알림은 사라질 때 흐려진다
    widgets.notice.mesh.material.opacity = nt ? Math.min(1, (nt.until - st.t) / 0.4) : 0;
    // 레이더: 위 = 보는 쪽, 바깥 원 10 m, 붉은 원 3 m. 15번/초
    if (now - st.radarAt > 66) {
      st.radarAt = now;
      const M = 10;
      const fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw), rx = Math.cos(h.yaw), rz = -Math.sin(h.yaw);
      const dots = [];
      for (const e of enemies) {
        if (e.dying) continue;
        const dx = e.g.position.x - h.pos.x, dz = e.g.position.z - h.pos.z;
        const f = dx * fx + dz * fz, r = dx * rx + dz * rz, d = Math.hypot(f, r);
        const s = Math.min(1, d / M) / Math.max(d, 1e-6);
        dots.push({ x: r * s, y: f * s, color: hex(KINDS[e.kind].color), near: d < 3 });
      }
      const w = widgets.radar;
      drawRadar(w.c, w.cw, w.ch, dots, now / 600);
      w.tex.needsUpdate = true;
    }
  }
  // 매 프레임 (play가 아닐 때도): HUD를 머리에 붙이기(조금 부드럽게)·그리기, 카드, 아픔 표시
  let lastFrame = 0;
  const _q = new THREE.Quaternion();
  function frame(now) {
    const dt = Math.min(0.1, (now - (lastFrame || now)) / 1000);
    lastFrame = now;
    const h = head();
    if (hud.visible && st) widgetsOn(!(st.cards && ctx.phase() === 'levelup')); // 카드를 고르는 동안은 HUD를 숨긴다
    if (hud.visible && st) {
      hud.position.copy(h.pos);
      camera.getWorldQuaternion(_q);
      hud.quaternion.slerp(_q, 1 - Math.exp(-dt * 22)); // 머리를 거의 바로 따라온다 (떨림만 걸러 냄)
      drawHUD(h, now);
    }
    animateCards(now);
    const k = st ? (now - st.hurtT) / 350 : 1;
    hurtMesh.material.opacity = k < 1 ? 0.45 * (1 - k) : 0;
    hurtMesh.visible = hurtMesh.material.opacity > 0.01;
    hurtMesh.position.copy(h.pos);
  }
  function clear() {
    for (const e of [...enemies]) remove(e);
    for (const o of orbs) o.visible = false;
    buddy.root.visible = false;
    hud.visible = false;
    cardsRoot.visible = false;
    hurtMesh.visible = false;
    st = null;
  }
  function hide() { clear(); root.visible = false; }

  return {
    prepare, intro, start, update, frame, cast, shoot, clear, hide, pick, setHover,
    hudCond: () => hudCond, hudLabel, nextHudCond, setHudCond,
    state: () => st, enemies, KINDS,
    // 테스트용
    dbg: {
      spawn: (kind = 'slime', azDeg = 0) => spawn(kind, azDeg * DEG),
      setTime: (t) => { if (st) st.t = t; },
      giveXp: (n) => { if (st) { st.xp += n; while (st.xp >= xpNeed(st.lv + st.pendingLv)) { st.xp -= xpNeed(st.lv + st.pendingLv); st.pendingLv++; } } },
      up: (k, l) => { if (st) st.up[k] = l; },
      hearts: (n) => { if (st) st.hearts = n; },
      best: loadBest,
      widgets,
      cards: () => st && st.cards && { ...st.cards, ups: st.cards.ups.map((u) => u.k) },
    },
  };
}
