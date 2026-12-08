import * as THREE from 'three';
import {
  DEG, initArt, TX, buildWorld, canvasTex, drawQuest, drawPanel,
  makeShield, makeMonster, makeGun, makeMarker, makeHalo, makeBurst, makeFloatText,
  makeDisplayWeapon, dimModel, makePedestal, makeWeaponLabel, makeTitlePlane, makeVoidDust, drawSubtitle,
  makeOwl, makeBubble, makeBullet, makeImpact, drawConcept,
} from './art.js';
import { loadModels } from './models.js';
import { makeShootables } from './props.js';
import { makeMiniGames, makeHeldSword } from './minigames.js';

// 더빙 대사. 음성 파일을 demo/audio/ 에 넣으면 재생되고, 파일이 없으면 글자만 뜬다.
// '안내'는 HUD 자막, '부엉 교관'은 부엉이 옆 말풍선으로 나온다.
// 부엉 교관은 시행 사이(안내판·클리어·설문 화면)에만 말한다. 지령~명중 구간에는 말하지 않는다.
const OWL = '부엉 교관';
const VOICES = {
  toTraining: { file: 'audio/to_training.mp3', speaker: '안내', text: '훈련장으로 이동합니다.' },
  owlHello: { file: 'audio/owl_hello.mp3', speaker: OWL, text: '어서 와, 총잡이! 나는 이 훈련장의 교관 부엉이야.' },
  owlHowTo: { file: 'audio/owl_howto.mp3', speaker: OWL, text: '퀘스트 창의 목표를 보고, 그 적만 정확히 쏘면 돼!' },
  owlStart: { file: 'audio/owl_start.mp3', speaker: OWL, text: '훈련 시작! 몰려오는 웨이브를 하나씩 깨 보자!' },
  owlStartAgain: { file: 'audio/owl_start_again.mp3', speaker: OWL, text: '다시 왔구나, 총잡이! 이번 훈련도 힘내자!' },
  owlPracticeClear: { file: 'audio/owl_practice_clear.mp3', speaker: OWL, text: '좋아, 기본은 익혔군! 이제 진짜 훈련이다.' },
  owlClear3: { file: 'audio/owl_clear3.mp3', speaker: OWL, text: '완벽해! 타고난 총잡이야!' },
  owlClear2: { file: 'audio/owl_clear2.mp3', speaker: OWL, text: '훌륭해! 조금만 더 정확하게!' },
  owlClear1: { file: 'audio/owl_clear1.mp3', speaker: OWL, text: '괜찮아, 다음엔 더 잘할 거야.' },
  owlUpgrade: { file: 'audio/owl_upgrade.mp3', speaker: OWL, text: '네 리볼버가 한층 강해졌어!' },
  owlRest: { file: 'audio/owl_rest.mp3', speaker: OWL, text: '모닥불 앞에서 잠깐 쉬어 가자.' },
  owlAsk: { file: 'audio/owl_ask.mp3', speaker: OWL, text: '마지막으로 몇 가지만 물어볼게.' },
  owlSeeYou: { file: 'audio/owl_see_you.mp3', speaker: OWL, text: '수고했어! 잠깐 쉬고 다음 훈련에서 또 보자!' },
  owlBye: { file: 'audio/owl_bye.mp3', speaker: OWL, text: '튜토리얼 끝! 이제 진짜 모험을 떠나 보자!' },
};
const MUSIC_FILE = 'audio/bgm.mp3'; // 있으면 이 음악을 반복 재생, 없으면 코드로 만든 잔잔한 음악

// 보상: 레벨 기준 경험치, 단계를 깰 때마다 강해지는 리볼버 룬 색
const LEVELS = [0, 500, 1500, 3000, 5000, 7500, 10500, 14000];
const GUN_TIERS = [
  { color: 0x5ff2ff, name: '청록' },
  { color: 0xb36bff, name: '보라' },
  { color: 0xffc84a, name: '황금' },
  { color: 0xff5a7a, name: '진홍' },
];

// ============================================================
// 상수
// ============================================================
const $ = (id) => document.getElementById(id);

const COND = {
  A: { name: 'near', label: '가까이' },
  B: { name: 'focal', label: '초점 거리' },
  C: { name: 'same', label: '표적과 같은 거리' },
};
const COLORS = [
  { k: 'red', hex: 0xff4545, word: '빨간' },
  { k: 'blue', hex: 0x3d8bff, word: '파란' },
  { k: 'green', hex: 0x2fd16f, word: '초록' },
  { k: 'yellow', hex: 0xffd21f, word: '노란' },
];
// 같은 인덱스끼리 짝: 과녁 문양 s ↔ 몬스터 종류 s
const SHAPES = [
  { k: 'circle', word: '원' },
  { k: 'square', word: '네모' },
  { k: 'triangle', word: '세모' },
  { k: 'star', word: '별' },
];
const MONSTERS = [
  { k: 'slime', word: '슬라임' },
  { k: 'demon', word: '악마' },
  { k: 'mushroom', word: '버섯' },
  { k: 'ghost', word: '유령' },
];
// boothOpen: 부스 체험 모드에서만 열리는 놀이 무기 (12/8, 검 "박자 베기", minigames.js). 실험(본 세션)에서는 잠겨 있다.
const WEAPONS = [
  { label: '검', icon: 'sword', locked: true, boothOpen: true },
  { label: '석궁', icon: 'bow', locked: true },
  { label: '지팡이', icon: 'staff', locked: true },
  { label: '총', icon: 'gun', locked: false },
];
// 표적이 나올 수 있는 자리 (정면 기준 방위각, 올려본 각)
const SLOTS = [];
for (const el of [0, 12]) for (const az of [-30, -15, 0, 15, 30]) SLOTS.push({ az, el });

// ============================================================
// 설정
// ============================================================
// 한 번 플레이(세션) = 조건 하나. 세션은 웨이브(목표 stageKills개) sessionWaves개를 하면 끝난다 (12/7부터, 예전에는 시간으로 끝냄).
// 지령은 기본으로 정답 표적의 그림(cmdStyle 'picture', 12/7 저녁). 문장 지령('sentence')은 웨이브마다 규칙 네 가지가
// 같은 수로 섞여 나오므로, 웨이브 수를 고정해야 모든 조건에서 규칙별 시행 수가 같다.
// 참가자는 세 조건을 세 세션으로 나눠 order 순서대로 한다.
const DEFAULTS = {
  pid: 'P1', order: 'ABC', cond: 'auto',
  near: 0.7, focal: 1.4, target: 6,
  sessionWaves: 4, stageKills: 12, practice: true, practiceKills: 8, monsterKills: 3,
  hudAngle: 20, hudDown: 10, nTargets: 4, targetAngle: 5, itiMin: 500, itiMax: 1200, keepCmd: true, hideHud: true, music: true,
  cmdStyle: 'picture', picSize: 2.5, cmdSize: 1.4,
};
// 다음 지령까지의 간격(ms)은 itiMin~itiMax에서 시행마다 무작위로 고른다 (참가자가 지령 시각을 예상하지 못하게).
// itiMin은 명중 효과(0.38초)가 다음 지령 전에 끝나도록 400 ms보다 짧게 두지 않는다.
const ITI_FLOOR = 400;
const FIELDS = [
  ['pid', 'text'], ['order', 'text'], ['cond', 'text'],
  ['near', 'num'], ['focal', 'num'], ['target', 'num'],
  ['sessionWaves', 'num'], ['stageKills', 'num'], ['practice', 'check'], ['practiceKills', 'num'], ['monsterKills', 'num'],
  ['hudAngle', 'num'], ['hudDown', 'num'], ['nTargets', 'num'], ['targetAngle', 'num'],
  ['itiMin', 'num'], ['itiMax', 'num'], ['keepCmd', 'check'], ['hideHud', 'check'], ['music', 'check'],
  ['cmdStyle', 'text'], ['picSize', 'num'], ['cmdSize', 'num'],
];
function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* 저장 불가 */ } }
// 설정 판 번호. 기기에 저장된 설정이 이보다 옛것이면, 기본값이 바뀐 항목은 새 기본값을 쓴다
// (2: 12/7 지령 규칙 네 가지, 기초 훈련 6 → 8개, 세션 = 웨이브 4개 / 3: 12/7 저녁 그림 지령이 기본).
const SETTINGS_VER = 3;
function loadSettings() {
  try {
    const saved = JSON.parse(lsGet('hudexp.settings') || '{}');
    if ((saved.ver || 1) < 2) { delete saved.practiceKills; delete saved.sessionMin; }
    if ((saved.ver || 1) < 3) delete saved.cmdStyle;
    return { ...DEFAULTS, ...saved, ver: SETTINGS_VER };
  } catch { return { ...DEFAULTS, ver: SETTINGS_VER }; }
}
let S = loadSettings();
function fillForm() {
  for (const [k, t] of FIELDS) {
    const el = $('f_' + k);
    if (t === 'check') el.checked = !!S[k]; else el.value = S[k];
  }
}
function readForm() {
  const s = {};
  for (const [k, t] of FIELDS) {
    const el = $('f_' + k);
    if (t === 'check') s[k] = el.checked;
    else if (t === 'num') { const v = parseFloat(el.value); s[k] = Number.isFinite(v) ? v : DEFAULTS[k]; }
    else s[k] = el.value.trim();
  }
  s.nTargets = Math.max(2, Math.min(10, Math.round(s.nTargets)));
  s.ver = SETTINGS_VER;
  s.sessionWaves = Math.max(1, Math.round(s.sessionWaves));
  s.stageKills = Math.max(1, Math.round(s.stageKills));
  s.practiceKills = Math.max(1, Math.round(s.practiceKills));
  s.monsterKills = Math.max(0, Math.round(s.monsterKills));
  s.itiMin = Math.max(ITI_FLOOR, Math.round(s.itiMin));
  s.itiMax = Math.max(s.itiMin, Math.round(s.itiMax));
  if (!['picture', 'sentence', 'short'].includes(s.cmdStyle)) s.cmdStyle = 'picture';
  s.picSize = Math.max(0.8, Math.min(4, s.picSize));
  s.cmdSize = Math.max(0.6, Math.min(3, s.cmdSize));
  if (!s.pid) s.pid = 'P';
  return s;
}

// ============================================================
// 렌더러와 장면
// ============================================================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
$('stage').appendChild(renderer.domElement);
initArt(renderer);

// 외부 3D 모델(몬스터·방패·권총·무기·나무 등, 모두 CC0)을 먼저 불러온다. 못 불러온 것은 코드로 그린 모양을 쓴다.
{
  const st = $('status');
  const failed = await loadModels((n, all) => { st.textContent = `그림 불러오는 중… ${n}/${all}`; });
  if (failed.length) console.warn('코드로 그린 모양으로 대신함:', failed);
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 500);
const DESK_EYE = new THREE.Vector3(0, 1.6, 0);
camera.position.copy(DESK_EYE);
scene.add(camera);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 배경: 세션을 시작할 때 한 번 정면 방향에 맞춰 바닥에 놓는다
const decor = new THREE.Group();
scene.add(decor);
const world = buildWorld(scene, decor);
// 통·상자·깃발 등 쏘면 반응하는 배경 (되살아나는 연출은 시행 중이 아닐 때만)
const shootables = makeShootables(scene, decor, world, (o) => addFxObj(o), () => !(game.phase === 'play' && game.T));

// 표적 영역: 세션을 시작할 때 한 번 머리 위치와 정면 방향에 맞춰 놓는다
const field = new THREE.Group();
scene.add(field);
const markerGroup = new THREE.Group();
const targetGroup = new THREE.Group();
field.add(markerGroup, targetGroup);
{
  const fill = new THREE.DirectionalLight(0xfff1dc, 1.3); // 사용자 뒤에서 표적 앞면을 비춘다
  fill.position.set(0.5, 3, 6);
  fill.target.position.set(0, 0, -6);
  field.add(fill, fill.target);
}

const Z = new THREE.Vector3(0, 0, 1);
function slotDir(az, el) {
  return new THREE.Vector3(
    Math.sin(az * DEG) * Math.cos(el * DEG),
    Math.sin(el * DEG),
    -Math.cos(az * DEG) * Math.cos(el * DEG));
}
function placeOnSphere(obj, az, el, D) {
  const d = slotDir(az, el);
  obj.position.copy(d).multiplyScalar(D);
  obj.quaternion.setFromUnitVectors(Z, d.negate());
}
const targetRadius = () => S.target * Math.tan(S.targetAngle * DEG / 2);

function buildMarkers() {
  markerGroup.clear();
  const r = targetRadius();
  for (const s of SLOTS) {
    const m = makeMarker();
    placeOnSphere(m, s.az, s.el, S.target);
    m.scale.setScalar(r);
    markerGroup.add(m);
  }
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function headPose() {
  camera.getWorldPosition(_p);
  camera.getWorldQuaternion(_q);
  _e.setFromQuaternion(_q, 'YXZ');
  return { pos: _p.clone(), yaw: _e.y };
}
// 공간 기준(정면): 세션을 시작할 때 한 번 머리 위치와 바라보는 방향을 잡고, 그 뒤로는 움직이지 않는다.
// 배경·표적·무기 고르는 공간·HUD·안내판·교관이 모두 이 정면에 고정된다.
// (Quest에서 정면 다시 맞추기(리센터)를 하면 그때만 새로 잡는다)
const anchor = { pos: DESK_EYE.clone(), yaw: 0 };
function anchorAll() {
  const h = headPose();
  anchor.pos.copy(h.pos); anchor.yaw = h.yaw;
  for (const g of [field, armory.group, hud.group, concept.group, mini.group]) { g.position.copy(h.pos); g.rotation.set(0, h.yaw, 0); }
  decor.position.set(h.pos.x, 0, h.pos.z);
  decor.rotation.set(0, h.yaw, 0);
  buildMarkers();
  scene.updateMatrixWorld();
}

// ============================================================
// 무기 고르는 공간: 배경 없이 어둠 속에 무기들이 떠 있고, 가리켜서 쏘면 고른다
// ============================================================
const HIT_GEO = new THREE.CircleGeometry(1, 32);
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const armory = { group: new THREE.Group(), items: [], hits: [], title: null, chosen: null, t0: 0, hover: null };
{
  const g = armory.group;
  g.visible = false;
  scene.add(g);
  g.add(new THREE.HemisphereLight(0xfff4e0, 0x2a1e3a, 1.3));
  const key = new THREE.DirectionalLight(0xfff0d0, 2.2);
  key.position.set(0.6, 2.2, 1.2); key.target.position.set(0, 0, -1.8);
  g.add(key, key.target);
  g.add(makeVoidDust());
  const D = 2.2;
  WEAPONS.forEach((w, i) => {
    const az = -30 + i * 20;
    const slot = new THREE.Group();
    const home = new THREE.Vector3(Math.sin(az * DEG) * D, -0.12, -Math.cos(az * DEG) * D);
    slot.position.copy(home);
    slot.rotation.y = -az * DEG;
    const pivot = new THREE.Group();
    // 잠긴 모습과 열린 모습. 부스에서만 열리는 무기(boothOpen)는 둘 다 만들어 두고 resetArmory에서 고른다
    const look = (locked) => {
      const model = makeDisplayWeapon(w.icon);
      model.scale.setScalar(0.82);
      if (locked) dimModel(model, 0.3);
      const pad = makePedestal(locked); pad.position.y = -0.42;
      const label = makeWeaponLabel(w.label, locked); label.position.y = -0.56;
      pivot.add(model); slot.add(pad, label);
      return { model, pad, label };
    };
    const looks = { [w.locked]: look(w.locked) };
    if (w.boothOpen) looks.false = look(false);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), hitMat);
    slot.add(pivot, hit);
    const { pad, label } = looks[w.locked];
    const it = { ...w, baseLocked: w.locked, looks, slot, pivot, pad, label, hit, home, yaw: -az * DEG, hover: 0, phase: i * 1.3, shakeT: -1e9 };
    hit.userData.weapon = it;
    armory.items.push(it);
    armory.hits.push(hit);
    g.add(slot);
  });
  armory.title = makeTitlePlane();
  armory.title.mesh.position.set(0, 0.58, -2.5);
  g.add(armory.title.mesh);
}
function resetArmory() {
  armory.chosen = null; armory.hover = null;
  for (const it of armory.items) {
    // 부스 체험 모드에서는 검이 열린다 (놀이용)
    it.locked = it.baseLocked && !(game.booth && it.boothOpen);
    for (const [k, v] of Object.entries(it.looks)) { const on = k === String(it.locked); v.model.visible = v.pad.visible = v.label.visible = on; }
    it.pad = it.looks[it.locked].pad; it.label = it.looks[it.locked].label;
    it.slot.position.copy(it.home); it.slot.rotation.y = it.yaw;
    it.pivot.scale.setScalar(1); it.hover = 0; it.shakeT = -1e9;
    it.label.material.opacity = 1; it.label.visible = true; it.pad.visible = true;
  }
}
const ease = (k) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
function updateArmory(now) {
  if (!armory.group.visible) return;
  const ck = armory.chosen ? (now - armory.t0) / 700 : 0;
  for (const it of armory.items) {
    const want = it === armory.hover && !armory.chosen && !it.locked ? 1 : it === armory.hover && !armory.chosen ? 0.35 : 0;
    it.hover += (want - it.hover) * 0.18;
    let s = 1 + 0.15 * it.hover;
    it.pivot.position.y = Math.sin(now * 0.0015 + it.phase) * 0.03;
    it.pivot.rotation.y = Math.sin(now * 0.0008 + it.phase) * 0.45;
    const sk = (now - it.shakeT) / 350;
    it.pivot.rotation.z = sk < 1 ? Math.sin(sk * 22) * 0.18 * (1 - sk) : 0;
    let padOp = it.pad.userData.base + 0.35 * it.hover;
    if (!it.locked) padOp += 0.12 * Math.sin(now * 0.004);
    if (armory.chosen) {
      if (it === armory.chosen) {
        // 고른 무기는 가운데 앞으로 다가오며 한 바퀴 돈다
        it.slot.position.lerpVectors(it.home, new THREE.Vector3(0, 0.06, -1.5), ease(ck));
        it.slot.rotation.y = it.yaw * (1 - ease(ck));
        it.pivot.rotation.y += ease(ck) * Math.PI * 2;
        s *= 1 + 0.2 * ease(ck);
        padOp = 0.9;
      } else {
        s *= Math.max(0.001, 1 - ease(ck * 1.6));
        padOp *= 1 - ease(ck * 1.6);
      }
      it.label.material.opacity = 1 - ease(ck * 2);
    }
    it.pivot.scale.setScalar(s);
    it.pad.material.opacity = Math.max(0, padOp);
  }
}
// 화면 전체를 검게 덮었다가 걷는 막 (장면 전환용)
const fade = (() => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false }));
  mesh.renderOrder = 2000; mesh.visible = false;
  scene.add(mesh);
  return { mesh, from: 0, to: 0, t0: 0, dur: 1 };
})();
function fadeTo(target, ms) {
  fade.from = fade.mesh.material.opacity; fade.to = target; fade.t0 = performance.now(); fade.dur = ms;
}
function updateFade(now) {
  const k = Math.min(1, (now - fade.t0) / fade.dur);
  const o = fade.from + (fade.to - fade.from) * k;
  fade.mesh.material.opacity = o;
  fade.mesh.visible = o > 0.001;
  camera.getWorldPosition(fade.mesh.position);
}

// 프레임에 맞춰 도는 예약 실행
const timers = [];
function after(ms, fn) { timers.push({ at: performance.now() + ms, fn }); }
function runTimers(now) {
  const due = timers.filter((t) => now >= t.at).sort((a, b) => a.at - b.at);
  for (const t of due) { timers.splice(timers.indexOf(t), 1); t.fn(); }
}

// ============================================================
// 표적: 문양 방패 과녁 / 몬스터 (반지름 1 단위 안)
// ============================================================
let colliders = []; // 레이 판정 대상

// 표적 모델은 (종류·문양·색) 조합마다 하나씩 미리 만들어 두고 다시 쓴다.
// 확인 버튼을 누른 순간(조준 시간 측정 시작)에 모델을 새로 만들면 프레임이 끊길 수 있어서다.
// 한 시행의 표적은 조합이 모두 달라서 같은 모델이 동시에 두 번 쓰이지 않는다.
const targetPool = new Map();
function pooledModel(kind, s, c) {
  const key = `${kind}${s}${c}`;
  if (!targetPool.has(key)) {
    targetPool.set(key, kind === 'monster'
      ? makeMonster(MONSTERS[s].k, COLORS[c].hex)
      : { root: makeShield(SHAPES[s].k, COLORS[c].hex), body: null, mixer: null });
  }
  return targetPool.get(key);
}
// 시작할 때 표적 32개를 모두 만들고 셰이더를 미리 컴파일한다
function prewarmTargets() {
  const tmp = new THREE.Group();
  tmp.position.set(0, -50, 0);
  for (const kind of ['symbol', 'monster']) {
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) tmp.add(pooledModel(kind, s, c).root);
  }
  scene.add(tmp);
  renderer.compile(scene, camera);
  scene.remove(tmp);
}

function makeTarget(spec, kind) {
  const g = new THREE.Group();
  const halo = makeHalo();
  halo.position.z = -0.15; halo.visible = false;
  const hit = new THREE.Mesh(HIT_GEO, hitMat); // 판정용 (보이지 않음)
  hit.position.z = 0.2;
  g.add(halo, hit);
  const m = pooledModel(kind, spec.s, spec.c);
  g.add(m.root);
  g.userData.body = m.body;
  g.userData.mixer = m.mixer;
  g.userData.phase = Math.random() * Math.PI * 2;
  g.scale.setScalar(targetRadius());
  placeOnSphere(g, spec.az, spec.el, S.target);
  g.userData.spec = spec;
  g.userData.halo = halo;
  hit.userData.target = g;
  colliders.push(hit);
  targetGroup.add(g);
  return g;
}
function clearTargets() {
  targetGroup.clear();
  colliders = [];
}

const ri = (n) => Math.floor(Math.random() * n);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const cmdOf = (spec, kind) => COLORS[spec.c].word + ' ' + (kind === 'monster' ? MONSTERS : SHAPES)[spec.s].word;

// ============================================================
// 지령 규칙 (12/7). 예전 지령("노란 별")은 단어가 여덟 개(색 4, 모양 4)뿐이고 형식이 늘 같았다.
// 그래서 글자를 읽지 않고, 흐리거나 두 겹으로 보이는 단어 모양만으로도 알아볼 수 있었다
// (눈을 표적 거리에 둔 채, 곧 HUD 거리로 수렴을 바꾸지 않고 흘겨서 읽음).
// 이제 규칙 네 가지를 시행마다 섞고, 지령을 작은 글자(cmdSize°, 기본 1.4°)의 두 줄 문장으로 쓴다.
//   both 색과 모양 · one 하나만(색 또는 모양만) · pos 자리(같은 색 둘 중 왼쪽·오른쪽·위·아래)
//   trap 함정(같은 종류 둘 중 함정 색이 아닌 것, 함정을 쏘면 경험치가 깎임)
// 어느 규칙이든 한 단어만 흘끗 보면 틀리기 쉽게 표적을 짠다 (색만 같은 것, 같은 색 둘, 같은 종류 둘).
// 웨이브마다 네 규칙을 같은 수로 넣고 순서만 섞는다 (makeDeck). 그래서 조건 사이에 규칙 구성이 똑같다.
// 표적을 볼 때 HUD는 A에서 4.6°, B에서 2.0° 어긋나 두 겹으로 보이는데, 작은 글자의 줄에서는 두 겹이 서로 겹쳐 읽을 수 없다.
// 한 줄은 10음절 이하라서 기본 크기에서는 글자를 줄이지 않는다 (가장 긴 줄 약 15°, HUD 안쪽 너비 약 17.6°).
// 핵심 단어는 색·굵기로 강조하지 않는다. 판단(더 왼쪽인지, 함정인지)은 확인 뒤 표적을 보고 하므로
// 조준 구간(aim_ms)에 들어가고, 세 조건에서 같다.
// ============================================================
const RULES = ['both', 'one', 'pos', 'trap'];
const RULE_NAME = { both: '색과 모양', one: '하나만', pos: '자리', trap: '함정' };
const TRAP_PENALTY = 50; // 함정을 쏘면 깎이는 경험치 (오답이라 콤보도 끊김)
const COLOR_NOUN = ['빨간색', '파란색', '초록색', '노란색'];
// 자리 규칙: 같은 색 두 표적 a, b 중 정답 고르기. 위·아래는 두 줄(el 0, 12) 중 어느 줄인지로 정한다.
const DIRS = {
  left: { word: '왼쪽', phrase: '더 왼쪽 것', ok: (a, b) => a.az !== b.az, pick: (a, b) => (a.az < b.az ? a : b) },
  right: { word: '오른쪽', phrase: '더 오른쪽 것', ok: (a, b) => a.az !== b.az, pick: (a, b) => (a.az > b.az ? a : b) },
  up: { word: '위', phrase: '위쪽 줄의 것', ok: (a, b) => a.el !== b.el, pick: (a, b) => (a.el > b.el ? a : b) },
  down: { word: '아래', phrase: '아래쪽 줄의 것', ok: (a, b) => a.el !== b.el, pick: (a, b) => (a.el < b.el ? a : b) },
};
// 문장 틀 (규칙마다 두 개, 핵심 단어 자리가 다름). {C} 색(노란), {Cn} 색 이름(노란색), {T}/{Tn} 함정 색,
// {N} 모양(별) 또는 몬스터(슬라임), {D} 자리. {N이}·{N을}·{N은}은 받침에 맞춰 이/가, 을/를, 은/는.
const TPL = {
  both: {
    symbol: [['{C} 과녁들 가운데', '{N이} 그려진 것을 쏴라!'], ['{N이} 그려진 과녁 중', '{Cn}을 쏴라!']],
    monster: [['{C} 무리 속에서', '{N을} 처치하라!'], ['{N} 떼 가운데', '{C} 녀석을 쏴라!']],
  },
  one_shape: {
    symbol: [['{N이} 그려진 과녁을', '색 상관없이 쏴라!'], ['색은 상관없다.', '{N} 과녁을 쏴라!']],
    monster: [['{N이} 보이면', '색 상관없이 쏴라!'], ['색은 상관없다.', '{N을} 처치하라!']],
  },
  one_color: {
    symbol: [['{C} 과녁을 찾아', '모양 상관없이 쏴라!'], ['모양은 상관없다.', '{C} 과녁을 쏴라!']],
    monster: [['{C} 녀석을 찾아', '종류 상관없이 쏴라!'], ['종류는 상관없다.', '{C} 녀석을 쏴라!']],
  },
  pos: {
    symbol: [['{C} 과녁이 둘이다.', '{D}을 쏴라!'], ['{C} 과녁 둘 중', '{D}을 쏴라!']],
    monster: [['{C} 녀석이 둘이다.', '{D}을 쏴라!'], ['{C} 녀석 둘 중', '{D}을 쏴라!']],
  },
  trap: {
    symbol: [['{T} {N} 과녁은 함정!', '다른 {N} 과녁을 쏴라!'], ['{N} 과녁 중 {Tn}은', '함정이다. 다른 걸 쏴라!']],
    monster: [['{T} {N은} 함정!', '다른 {N을} 쏴라!'], ['{N} 중 {Tn}은', '함정이다. 다른 걸 쏴라!']],
  },
};
const hasBatchim = (w) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 !== 0; };
const JOSA = { 이: ['이', '가'], 을: ['을', '를'], 은: ['은', '는'] };
function fillTpl(t, v) {
  return t.replace(/\{([A-Za-z]+)(이|을|은)?\}/g, (_, k, j) => (j ? v[k] + JOSA[j][hasBatchim(v[k]) ? 0 : 1] : v[k]));
}

// 웨이브 하나의 규칙 순서. 본 세션·체험: 네 규칙을 같은 수로(목표 수가 4의 배수일 때) 넣고 순서만 섞는다.
// 기초 훈련: 규칙을 하나씩 차례로 배운다 (8개면 규칙마다 2개).
function makeDeck(n, practice) {
  const d = Array.from({ length: n }, (_, k) => RULES[practice ? Math.floor(k * RULES.length / n) : k % RULES.length]);
  return practice ? d : shuffle(d);
}

// 한 시행의 표적과 지령. specs[0]이 정답. 표적끼리는 (색, 모양) 조합이 모두 다르다 (미리 만든 모델을 하나씩 쓰므로).
// key는 짧은 요약(기록 열 command), lines는 HUD에 보이는 두 줄 (짧은 형식이면 null), detail은 규칙의 세부(기록 열 rule_detail).
function genTrial(rule, kind, n) {
  const NW = kind === 'monster' ? MONSTERS : SHAPES;
  const c0 = ri(4), s0 = ri(4);
  const items = [{ c: c0, s: s0, correct: true }];
  const used = new Set([c0 + ',' + s0]);
  const add = (c, s, extra = {}) => {
    const k = c + ',' + s;
    if (items.length >= n || used.has(k)) return;
    used.add(k); items.push({ c, s, correct: false, ...extra });
  };
  const fill = (okC, okS) => { // 나머지 표적: 조건에 맞는 조합 중 무작위
    const pool = [];
    for (let c = 0; c < 4; c++) for (let s = 0; s < 4; s++) if (okC(c) && okS(s)) pool.push([c, s]);
    for (const [c, s] of shuffle(pool)) add(c, s);
  };
  const any = () => true;
  const other = (x) => (x + 1 + ri(3)) % 4;
  const v = { C: COLORS[c0].word, Cn: COLOR_NOUN[c0], N: NW[s0].word };
  let detail = '', key, tplKey = rule;
  if (rule === 'one') { // 색이나 모양 하나만 맞으면 된다. 그 색(모양)은 하나뿐
    detail = ri(2) ? 'color' : 'shape';
    tplKey = 'one_' + detail;
    if (detail === 'shape') fill(any, (s) => s !== s0); else fill((c) => c !== c0, any);
    key = detail === 'shape' ? `${NW[s0].word} (색 무관)` : `${COLORS[c0].word} (${kind === 'monster' ? '종류' : '모양'} 무관)`;
  } else if (rule === 'pos') { // 같은 색 둘(모양은 다름), 나머지는 다른 색
    detail = Object.keys(DIRS)[ri(4)];
    add(c0, other(s0));
    fill((c) => c !== c0, any);
    v.D = DIRS[detail].phrase;
    key = `${COLORS[c0].word} · ${DIRS[detail].word}`;
  } else if (rule === 'trap') { // 같은 종류 둘(정답 + 함정 색), 나머지는 다른 종류
    const ct = other(c0);
    detail = COLORS[ct].k;
    add(ct, s0, { trap: true });
    fill(any, (s) => s !== s0);
    v.T = COLORS[ct].word; v.Tn = COLOR_NOUN[ct];
    key = `${NW[s0].word} (${COLORS[ct].word} 함정)`;
  } else { // both: 정답 + 색만 같은 것 + 모양(종류)만 같은 것 + 나머지 무작위
    add(c0, other(s0)); add(other(c0), s0);
    fill(any, any);
    key = cmdOf(items[0], kind);
  }
  let slots = shuffle(SLOTS.slice());
  if (rule === 'pos') { // 같은 색 두 표적(items[0], items[1])을 방향이 갈리는 두 자리에 둔다
    const a = slots[0], b = slots.find((x) => DIRS[detail].ok(a, x));
    const win = DIRS[detail].pick(a, b);
    slots = [win, win === a ? b : a, ...slots.filter((x) => x !== a && x !== b)];
  }
  const specs = items.map((it, i) => ({ ...it, az: slots[i].az, el: slots[i].el }));
  if (S.cmdStyle !== 'sentence') return { specs, key, lines: null, tpl: '', detail };
  const list = TPL[tplKey][kind];
  const vi = ri(list.length);
  return { specs, key, lines: list[vi].map((l) => fillTpl(l, v)), tpl: `${tplKey}-${'ab'[vi]}`, detail };
}
// 지령 글자 크기(px): HUD 캔버스 가로 1024 px = hudAngle°. 시각각으로 정하므로 HUD 거리와 상관없이 같은 크기로 보인다.
const cmdPx = () => Math.round(S.cmdSize * 1024 / S.hudAngle);
const picPx = () => Math.round(S.picSize * 1024 / S.hudAngle);

// ============================================================
// 그림 지령 (12/7 저녁, 기본): HUD에 정답 표적의 그림이 뜬다. 표적은 정답 + 색만 같은 것 + 모양(종류)만 같은 것 + 무작위.
// 그림은 시작할 때 실제 표적 모델 32개(과녁·몬스터 × 모양 4 × 색 4)를 정면에서 찍어 둔다. 크기는 picSize°(기본 2.5°).
// ============================================================
const ICON_PX = 256;
const icons = new Map(); // `${kind}${s}${c}` → 캔버스
// 몬스터는 움직이는 모델이라 찍는 순간의 자세를 정해 둔다 (동작 길이에 대한 비율).
// 악마(박쥐 날개)는 날개를 접은 순간에 찍히면 알아보기 어려워서 날개를 편 순간으로.
const ICON_POSE = { slime: 0, demon: 0, mushroom: 0, ghost: 0 };
// 표적 모델을 정면에서 직교 카메라로 찍는 도구. snap(root, half)는 ICON_PX 크기 캔버스를 돌려준다.
function iconCamera() {
  const N = ICON_PX * 2; // 두 배로 찍어 줄이면서 가장자리를 부드럽게
  const rt = new THREE.WebGLRenderTarget(N, N);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xcfc4ff, 0x3a4a2a, 1.4));
  const key = new THREE.DirectionalLight(0xfff1dc, 1.6); key.position.set(0.6, 1.5, 4);
  const sun = new THREE.DirectionalLight(0xffc896, 1.0); sun.position.set(-3, 4, 2);
  sc.add(key, sun);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  cam.position.set(0, 0, 8);
  // 렌더 타깃에는 선형 색이 담기므로 화면(sRGB)과 같은 색이 되게 바꾼다
  const lut = new Uint8Array(256).map((_, i) => { const v = i / 255; return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); });
  const buf = new Uint8Array(N * N * 4);
  const big = document.createElement('canvas'); big.width = big.height = N;
  const bctx = big.getContext('2d');
  const img = bctx.createImageData(N, N);
  const prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  return {
    snap(root, half) {
      Object.assign(cam, { left: -half, right: half, top: half, bottom: -half });
      cam.updateProjectionMatrix();
      const parent = root.parent;
      sc.add(root);
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(sc, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf);
      sc.remove(root);
      if (parent) parent.add(root);
      for (let y = 0; y < N; y++) { // WebGL은 아래 줄부터 읽힌다
        const src = (N - 1 - y) * N * 4, dst = y * N * 4;
        for (let x = 0; x < N * 4; x += 4) {
          img.data[dst + x] = lut[buf[src + x]];
          img.data[dst + x + 1] = lut[buf[src + x + 1]];
          img.data[dst + x + 2] = lut[buf[src + x + 2]];
          img.data[dst + x + 3] = buf[src + x + 3];
        }
      }
      bctx.putImageData(img, 0, 0);
      const cv = document.createElement('canvas'); cv.width = cv.height = ICON_PX;
      cv.getContext('2d').drawImage(big, 0, 0, ICON_PX, ICON_PX);
      return cv;
    },
    done() {
      renderer.setRenderTarget(null);
      renderer.setClearColor(prevClear, prevAlpha);
      rt.dispose();
    },
  };
}
// 몬스터 모델 m을 동작의 frac 지점 자세로 찍고, 원래 자세로 돌려 둔다
function snapMonster(camr, m, frac) {
  const a = m.action;
  if (!a) return camr.snap(m.root, 1.55);
  const t0 = a.time;
  a.time = frac * a.getClip().duration; m.mixer.update(0);
  const cv = camr.snap(m.root, 1.55);
  a.time = t0; m.mixer.update(0);
  return cv;
}
function buildIcons() {
  const camr = iconCamera();
  try {
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) icons.set(`symbol${s}${c}`, camr.snap(pooledModel('symbol', s, c).root, 1.08));
    for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) {
      icons.set(`monster${s}${c}`, snapMonster(camr, pooledModel('monster', s, c), ICON_POSE[MONSTERS[s].k] || 0));
    }
  } catch (e) {
    console.warn('표적 그림을 만들지 못해 글자 지령을 씁니다:', e);
    icons.clear();
  } finally {
    camr.done();
  }
}

// ============================================================
// HUD (퀘스트 창): 공간 정면에 고정 (머리를 따라다니지 않음).
// 세션을 시작할 때 잡은 눈 위치에서 정면 눈높이보다 hudDown° 아래, 거리 d에 두고, 가로 시각각 hudAngle°로 크기를 맞춘다.
// ============================================================
const hud = (() => {
  const { ctx, tex } = canvasTex(1024, 512);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  mesh.renderOrder = 999;
  const group = new THREE.Group();
  group.add(mesh);
  group.visible = false;
  scene.add(group);
  return { ctx, tex, mesh, group, dist: 1.4, key: '' };
})();

function setHudDistance(d) {
  hud.dist = d;
  const a = S.hudDown * DEG;
  const w = 2 * d * Math.tan(S.hudAngle * DEG / 2);
  hud.mesh.scale.set(w, w, 1);
  hud.mesh.position.set(0, -d * Math.sin(a), -d * Math.cos(a));
  hud.mesh.rotation.set(-a, 0, 0); // 눈을 향하도록 기울임
}
function drawHUD(st) {
  drawQuest(hud.ctx, 1024, 512, st);
  hud.tex.needsUpdate = true;
}
function drawSubtitleHUD(sub) {
  drawSubtitle(hud.ctx, 1024, 512, sub);
  hud.tex.needsUpdate = true;
}

// ============================================================
// 부스 체험 모드: 기록을 남기지 않고, HUD 거리를 썸스틱(브라우저는 ← → 또는 1·2·3)으로 바로 바꿔 본다.
// HUD는 계속 보여서 표적을 볼 때 HUD가 두 겹으로 보이는지 느껴 볼 수 있다.
// 오른쪽 설명판에 지금 거리, 위에서 본 두 눈·HUD·표적, 조건별 거리 단서와 체험자의 왕복 시간을 보여 준다.
// ============================================================
const BOOTH_ORDER = ['A', 'B', 'C'];
const IPD = 0.063; // 계산에 쓰는 눈 사이 거리 (m)
const vergDeg = (d) => 2 * Math.atan(IPD / 2 / d) / DEG; // 거리 d를 볼 때 두 눈이 모이는 각
const concept = (() => {
  const W = 1024, H = 860, w = 0.95, AZ = 54, D = 1.6; // 정면에서 오른쪽 54°, 1.6 m (표적 자리 ±32° 밖)
  const { ctx, tex } = canvasTex(W, H);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * H / W),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  mesh.position.set(Math.sin(AZ * DEG) * D, -0.1, -Math.cos(AZ * DEG) * D);
  mesh.rotation.y = -AZ * DEG; // 눈을 향하게
  mesh.renderOrder = 998;
  const group = new THREE.Group();
  group.add(mesh);
  group.visible = false;
  scene.add(group);
  return { W, H, ctx, tex, mesh, group, key: '' };
})();
function conceptSpec() {
  const dT = S.target, dF = S.focal;
  const row = (title, cap, f, fmt) => {
    const v = Object.fromEntries(BOOTH_ORDER.map((k) => [k, f(k)]));
    const mx = Math.max(1e-9, ...BOOTH_ORDER.map((k) => v[k]).filter(Number.isFinite));
    return {
      title, cap,
      vals: Object.fromEntries(BOOTH_ORDER.map((k) => [k, Number.isFinite(v[k]) ? fmt(v[k]) : '–'])),
      w: Object.fromEntries(BOOTH_ORDER.map((k) => [k, Number.isFinite(v[k]) ? v[k] / mx : 0])),
    };
  };
  const dpt = (x) => `${x.toFixed(2)} D`;
  return {
    cur: game.boothCond,
    conds: BOOTH_ORDER.map((k) => ({ k, label: COND[k].label, d: hudDistOf(k) })),
    focal: dF, target: dT,
    rows: [
      row('수렴 전환', 'HUD ↔ 표적, 눈을 모으는 정도 변화', (k) => Math.abs(1 / hudDistOf(k) - 1 / dT), dpt),
      row('수렴–조절 충돌', 'HUD를 볼 때, 초점 거리와 어긋남', (k) => Math.abs(1 / hudDistOf(k) - 1 / dF), dpt),
      row('양안 시차 (두 겹)', '표적을 볼 때 HUD가 어긋나 보이는 각', (k) => Math.abs(vergDeg(hudDistOf(k)) - vergDeg(dT)), (x) => `${x.toFixed(1)}°`),
      row('내 왕복 시간', '지령 → 명중 중앙값 · 기록 안 됨',
        (k) => median(game.boothRt[k]), (x) => `${Math.round(x).toLocaleString()} ms`),
    ],
    hint: (game.mode === 'vr' ? '썸스틱 ← → 로 거리 바꾸기' : '← → 또는 1·2·3 키로 거리 바꾸기')
      + ` · 계산 기준: 초점 ${dF} m, 눈 사이 ${IPD * 1000} mm`,
  };
}
function drawConceptPanel() {
  const s = conceptSpec();
  const key = JSON.stringify(s);
  if (key === concept.key) return;
  concept.key = key;
  drawConcept(concept.ctx, concept.W, concept.H, s);
  concept.tex.needsUpdate = true;
}
// step: -1 가까이 쪽, +1 먼 쪽 / to: 'A'·'B'·'C'로 바로
function boothSwitch(step, to) {
  if (!game.booth || !['intro', 'play'].includes(game.phase)) return;
  const i = BOOTH_ORDER.indexOf(game.boothCond);
  const j = to ? BOOTH_ORDER.indexOf(to) : Math.max(0, Math.min(BOOTH_ORDER.length - 1, i + step));
  if (j === i) { beep(200, 0.06, 'square', 0.03); return; }
  game.boothCond = BOOTH_ORDER[j];
  const d = hudDistOf(game.boothCond);
  setHudDistance(d);
  if (game.R) { game.R.cond = game.boothCond; game.R.hudDist = d; }
  if (game.T) game.T.mixed = true; // 지령 중간에 바꾼 시행은 왕복 시간에 넣지 않는다
  hud.key = '';
  sweep('sine', j > i ? 520 : 940, j > i ? 940 : 520, 0.12, 0.06);
  haptic(null, 0.25, 30);
}

// ============================================================
// 월드 패널 (안내, 무기 선택, 설문)
// ============================================================
const panel = (() => {
  const W = 1024, H = 640;
  const { ctx, tex } = canvasTex(W, H);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2 * H / W),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  mesh.renderOrder = 1000;
  mesh.visible = false;
  scene.add(mesh);
  const p = { W, H, ctx, tex, mesh, spec: null, rects: [], hover: -1, t0: 0 };

  p.show = (spec) => {
    p.spec = spec; p.hover = -1;
    const b = spec.buttons || [];
    const cards = b.some((x) => x.icon);
    const n = b.length, pad = 48, gap = cards ? 20 : 16;
    const bh = cards ? 250 : b.some((x) => x.sub) ? 130 : 110;
    const y = H - pad - bh - (spec.footerL || spec.footerR ? 44 : 0);
    const bw = Math.min(360, (W - 2 * pad - gap * (n - 1)) / n);
    let x = (W - (bw * n + gap * (n - 1))) / 2;
    p.rects = b.map(() => { const r = { x, y, w: bw, h: bh }; x += bw + gap; return r; });
    p.animT0 = performance.now(); // 별·경험치·카드 애니메이션 시작
    if (spec.anim) spec._k = 0;
    p.draw();
    if (!mesh.visible) p.t0 = performance.now(); // 새로 나타날 때만 살짝 커지며 등장
    mesh.visible = true;
    placePanel(spec.followHead);
  };
  p.hide = () => { mesh.visible = false; p.spec = null; p.rects = []; };
  p.draw = () => { drawPanel(ctx, W, H, p.spec, p.rects, p.hover); tex.needsUpdate = true; };
  p.pick = (uv) => {
    const x = uv.x * W, y = (1 - uv.y) * H;
    return p.rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  };
  p.setHover = (i) => {
    if (p.spec && p.spec.buttons && p.spec.buttons[i] && p.spec.buttons[i].disabled) i = -1;
    if (p.spec && i !== p.hover) { p.hover = i; p.draw(); if (i >= 0) beep(1400, 0.02, 'sine', 0.03); }
  };
  p.click = (i) => {
    const b = p.spec && p.spec.buttons && p.spec.buttons[i];
    if (!b) return;
    if (b.disabled) { beep(180, 0.12, 'square', 0.05); if (b.onLocked) b.onLocked(); return; }
    chime([880, 1320], 0.05, 0.08);
    b.onClick();
  };
  p.animate = (now) => {
    if (!mesh.visible) return;
    const k = Math.min(1, (now - p.t0) / 180), e = 1 - (1 - k) ** 3;
    mesh.scale.setScalar(0.92 + 0.08 * e);
    mesh.material.opacity = e;
    if (p.spec && p.spec.anim && p.spec._k < 1) {
      p.spec._k = Math.min(1, (now - p.animT0) / 1800);
      p.draw();
    }
  };
  return p;
})();

// 안내판은 공간 정면에 둔다. 일시정지 메뉴만 그때 보고 있는 쪽에 띄운다.
function placePanel(followHead = false) {
  const h = followHead ? headPose() : anchor;
  const d = 1.5;
  panel.mesh.position.set(h.pos.x - Math.sin(h.yaw) * d, h.pos.y - 0.05, h.pos.z - Math.cos(h.yaw) * d);
  panel.mesh.rotation.set(0, h.yaw, 0);
  panel.mesh.updateMatrixWorld(true);
}

// ============================================================
// 부엉 교관: 안내판 왼쪽에 떠서 말풍선으로 말한다. 사격하는 동안에는 사라진다.
// ============================================================
const owl = (() => {
  const o = makeOwl(), bubble = makeBubble();
  const group = new THREE.Group();
  o.root.scale.setScalar(1.1);
  bubble.mesh.position.set(0, 0.36, 0);
  bubble.mesh.visible = false;
  group.add(o.root, bubble.mesh);
  group.visible = false;
  scene.add(group);
  return { group, ...o, bubble, talkUntil: 0, shown: false, appearT: 0 };
})();
const OWL_PHASES = ['intro', 'clear', 'survey', 'final', 'done', 'paused'];
function placeOwl() {
  const h = anchor, a = h.yaw + 34 * DEG, d = 1.4;
  owl.group.position.set(h.pos.x - Math.sin(a) * d, h.pos.y - 0.14, h.pos.z - Math.cos(a) * d);
  owl.group.rotation.set(0, a, 0);
  owl.group.updateMatrixWorld(true);
}
function owlSay(speaker, text, ms) {
  owl.bubble.draw(speaker, text);
  owl.bubble.mesh.visible = true;
  owl.talkUntil = performance.now() + ms;
}
function owlQuiet() { owl.bubble.mesh.visible = false; owl.talkUntil = 0; }
function updateOwl(now) {
  const want = game.gunEquipped && game.weapon === 'gun' && OWL_PHASES.includes(game.phase);
  if (want && !owl.shown) {
    owl.shown = true; owl.appearT = now;
    placeOwl();
    owl.group.visible = true;
    addFxObj(makeBurst(owl.group.position.clone(), 0xffe0a0, 0.12, now));
    sweep('sine', 600, 1400, 0.2, 0.05);
  } else if (!want && owl.shown) {
    owl.shown = false;
    owl.group.visible = false;
    owlQuiet();
  }
  if (!owl.group.visible) return;
  owl.root.scale.setScalar(1.1 * Math.max(0.001, ease((now - owl.appearT) / 350)));
  const talking = now < owl.talkUntil;
  if (!talking && owl.bubble.mesh.visible) owl.bubble.mesh.visible = false;
  owl.body.position.y = Math.sin(now * 0.0025) * 0.02 + (talking ? Math.abs(Math.sin(now * 0.018)) * 0.012 : 0);
  owl.body.rotation.z = Math.sin(now * 0.0017) * 0.06;
  const flap = talking ? 0.25 + 0.35 * Math.abs(Math.sin(now * 0.012)) : 0.1 + 0.08 * Math.sin(now * 0.004);
  owl.wings[0].rotation.z = -flap;
  owl.wings[1].rotation.z = flap;
}

// ============================================================
// 소리
// ============================================================
let actx = null, noiseBuf = null;
function initAudio() {
  try {
    actx = actx || new AudioContext(); actx.resume();
    if (!noiseBuf) {
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.3, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch { actx = null; }
}
function beep(freq, dur = 0.08, type = 'sine', vol = 0.12, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function chime(freqs, step = 0.07, vol = 0.1, dur = 0.22) {
  freqs.forEach((f, i) => { beep(f, dur, 'sine', vol, i * step); beep(f * 2, dur * 0.7, 'sine', vol * 0.25, i * step); });
}
// 더빙: 파일을 미리 받아 두고, 재생할 때 글자(HUD 자막 또는 말풍선)도 함께 띄운다
const voiceBuf = {};
let musicBuf;
async function fetchAudio(file) {
  try {
    const r = await fetch(file, { cache: 'no-store' });
    if (r.ok) return await actx.decodeAudioData(await r.arrayBuffer());
  } catch { /* 파일 없음 */ }
  return null;
}
async function loadVoices() {
  if (!actx) return;
  if (musicBuf === undefined) { musicBuf = null; musicBuf = await fetchAudio(MUSIC_FILE); }
  for (const [k, v] of Object.entries(VOICES)) {
    if (k in voiceBuf) continue;
    voiceBuf[k] = null;
    voiceBuf[k] = await fetchAudio(v.file);
  }
}
let voiceSrc = null, voiceToken = 0;
function playVoice(key) {
  const v = VOICES[key], buf = voiceBuf[key];
  let ms = Math.max(1800, v.text.length * 140);
  if (voiceSrc) { try { voiceSrc.stop(); } catch { /* 이미 끝남 */ } voiceSrc = null; }
  if (actx && buf) {
    const src = actx.createBufferSource();
    src.buffer = buf; src.connect(actx.destination); src.start();
    voiceSrc = src;
    ms = buf.duration * 1000 + 300;
  }
  if (v.speaker === OWL) owlSay(v.speaker, v.text, ms);
  else game.subtitle = { speaker: v.speaker, text: v.text, until: performance.now() + ms };
  return ms;
}
// 여러 대사를 차례로. 새로 부르거나 hush() 하면 앞의 순서는 끊긴다.
function say(...keys) {
  const token = ++voiceToken;
  const run = (i) => {
    if (token !== voiceToken || i >= keys.length) return;
    const ms = playVoice(keys[i]);
    after(ms + 200, () => run(i + 1));
  };
  run(0);
}
function hush() {
  voiceToken++;
  if (voiceSrc) { try { voiceSrc.stop(); } catch { /* 이미 끝남 */ } voiceSrc = null; }
  owlQuiet();
}

// 효과음: 표적 종류마다 다른 소리
function sweep(type, f0, f1, dur, vol, delay = 0, vib = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (vib) {
    const l = actx.createOscillator(), lg = actx.createGain();
    l.frequency.value = vib; lg.gain.value = f0 * 0.05;
    l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
}
const HIT_SFX = {
  symbol: () => { beep(2350, 0.28, 'sine', 0.06); beep(3520, 0.2, 'sine', 0.035); sweep('triangle', 900, 300, 0.06, 0.08); },
  slime: () => { sweep('sine', 260, 900, 0.1, 0.14); sweep('sine', 900, 500, 0.12, 0.07, 0.1); },
  demon: () => { sweep('sawtooth', 420, 150, 0.16, 0.05); sweep('square', 1400, 2400, 0.05, 0.025, 0.08); },
  mushroom: () => { sweep('triangle', 700, 240, 0.18, 0.14); },
  ghost: () => { sweep('sine', 900, 260, 0.5, 0.09, 0, 8); },
};

// 배경 음악: 세 단계 모두 같은 음악이 계속 흐른다 (조건마다 다르지 않음)
const music = { on: false, gain: null, next: 0, bar: 0, src: null };
const BAR = 4.8;
const PROG = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function musicStart() {
  if (!actx || music.on || !S.music) return;
  music.on = true;
  const t = actx.currentTime;
  music.gain = actx.createGain();
  music.gain.gain.setValueAtTime(0.0001, t); music.gain.gain.exponentialRampToValueAtTime(0.8, t + 3);
  const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  music.gain.connect(lp).connect(actx.destination);
  if (musicBuf) {
    const s = actx.createBufferSource(), g = actx.createGain();
    s.buffer = musicBuf; s.loop = true; g.gain.value = 0.35;
    s.connect(g).connect(music.gain); s.start(); music.src = s;
  } else { music.next = t + 0.2; music.bar = 0; }
}
function musicStop() {
  if (!music.on) return;
  music.on = false;
  const g = music.gain, src = music.src, t = actx.currentTime;
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  setTimeout(() => { try { if (src) src.stop(); } catch { /* 끝남 */ } g.disconnect(); }, 1500);
  music.src = null;
}
function mnote(t, freq, dur, vol, type = 'sine', attack = 0.02, detune = 0) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(music.gain); o.start(t); o.stop(t + dur + 0.05);
}
function musicTick() {
  if (!music.on || music.src || !actx) return;
  while (music.next < actx.currentTime + 1.2) {
    const t = music.next, ch = PROG[music.bar % PROG.length];
    for (const m of ch) { mnote(t, mtof(m), BAR + 0.6, 0.02, 'triangle', 1.2, -6); mnote(t, mtof(m), BAR + 0.6, 0.02, 'triangle', 1.2, 6); }
    mnote(t, mtof(ch[0] - 24), BAR, 0.05, 'sine', 0.3);
    [0, 1, 2, 1, 2, 3, 2, 1].forEach((a, k) => mnote(t + k * BAR / 8, mtof(a === 3 ? ch[0] + 24 : ch[a] + 12), 0.7, 0.016, 'sine', 0.01));
    if (music.bar % 2) mnote(t + BAR * 0.75, mtof(ch[2] + 24), 1.4, 0.01, 'sine', 0.01);
    music.next += BAR; music.bar++;
  }
}

// 컨트롤러 진동 (지원하지 않으면 조용히 넘어감)
function haptic(ctrl, intensity, ms) {
  for (const c of ctrl ? [ctrl] : controllers) {
    const gp = c.userData.src && c.userData.src.gamepad;
    if (!gp) continue;
    try {
      const h = gp.hapticActuators && gp.hapticActuators[0];
      if (h && h.pulse) h.pulse(intensity, ms);
      else if (gp.vibrationActuator) gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity });
    } catch { /* 진동 없음 */ }
  }
}
function bang() {
  if (!actx || !noiseBuf) return;
  const t = actx.currentTime;
  const src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = 'lowpass';
  f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.22);
  const g = actx.createGain(); g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  src.connect(f).connect(g).connect(actx.destination);
  src.start(t); src.stop(t + 0.28);
  const o = actx.createOscillator(), og = actx.createGain(); // 낮은 쿵
  o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
  og.gain.setValueAtTime(0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.connect(og).connect(actx.destination); o.start(t); o.stop(t + 0.2);
}

// 소품·배경에 탄환이 닿은 소리. 멀수록 작고, 왼쪽·오른쪽은 맞은 방향에서 들린다.
function sfxOut(pan) {
  if (!pan || !actx.createStereoPanner) return actx.destination;
  const p = actx.createStereoPanner(); p.pan.value = pan; p.connect(actx.destination);
  return p;
}
function noiseHit(type, f0, f1, dur, vol, pan, delay = 0, q = 1) {
  const t = actx.currentTime + delay;
  const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = actx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(sfxOut(pan)); src.start(t); src.stop(t + dur + 0.02);
}
function toneHit(type, f0, f1, dur, vol, pan, delay = 0) {
  const t = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxOut(pan)); o.start(t); o.stop(t + dur + 0.02);
}
const IMPACT_SFX = {
  wood: (v, p) => { noiseHit('lowpass', 1400, 300, 0.12, 0.35 * v, p); toneHit('sine', 210, 110, 0.12, 0.25 * v, p); toneHit('triangle', 520, 380, 0.06, 0.06 * v, p); },
  break: (v, p) => {
    noiseHit('lowpass', 2600, 250, 0.38, 0.5 * v, p); toneHit('sine', 170, 55, 0.25, 0.35 * v, p);
    noiseHit('bandpass', 900, 450, 0.14, 0.3 * v, p, 0.08, 2); noiseHit('bandpass', 1300, 600, 0.1, 0.2 * v, p, 0.17, 2);
  },
  woodSoft: (v, p) => { noiseHit('lowpass', 1000, 250, 0.08, 0.2 * v, p); toneHit('sine', 300, 180, 0.07, 0.08 * v, p); },
  metal: (v, p) => {
    toneHit('sine', 1250, 1240, 0.6, 0.08 * v, p); toneHit('sine', 2930, 2900, 0.45, 0.045 * v, p);
    toneHit('sine', 4410, 4400, 0.3, 0.03 * v, p); noiseHit('highpass', 3000, 2500, 0.04, 0.12 * v, p);
  },
  stone: (v, p) => { noiseHit('highpass', 2500, 1800, 0.05, 0.22 * v, p); toneHit('triangle', 900, 600, 0.05, 0.06 * v, p); noiseHit('lowpass', 800, 200, 0.12, 0.12 * v, p); },
  ground: (v, p) => { noiseHit('lowpass', 700, 150, 0.16, 0.25 * v, p); toneHit('sine', 120, 60, 0.1, 0.12 * v, p); },
  leaf: (v, p) => { noiseHit('bandpass', 3500, 2500, 0.28, 0.14 * v, p, 0, 0.7); noiseHit('bandpass', 3000, 2200, 0.22, 0.09 * v, p, 0.07, 0.7); },
  cloth: (v, p) => { noiseHit('bandpass', 900, 500, 0.14, 0.2 * v, p, 0, 0.8); noiseHit('bandpass', 700, 400, 0.1, 0.12 * v, p, 0.12, 0.8); },
};
const _hp = new THREE.Vector3(), _hq = new THREE.Quaternion(), _hr = new THREE.Vector3();
function impactSound(kind, pos) {
  if (!actx || !noiseBuf || !IMPACT_SFX[kind]) return;
  camera.getWorldPosition(_hp);
  const dist = _hp.distanceTo(pos);
  const vol = Math.min(1, Math.max(0.25, 3 / dist));
  _hr.set(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(_hq));
  const pan = Math.max(-0.9, Math.min(0.9, _hr.dot(pos.clone().sub(_hp).normalize())));
  IMPACT_SFX[kind](vol, pan);
}

// ============================================================
// 입력: 컨트롤러 (VR) / 마우스 (브라우저)
// ============================================================
const raycaster = new THREE.Raycaster();
const _o = new THREE.Vector3(), _d = new THREE.Vector3();
const MUZZLE = 0.24; // 컨트롤러 원점에서 총구까지

// 레이가 맞힌 것: 패널 우선 (항상 위에 그려지므로), 다음 표적. 퀘스트 창(HUD)은 레이에 잡히지 않는다 (탄환이 지나간다).
function castScene(rc) {
  if (panel.mesh.visible) {
    const h = rc.intersectObject(panel.mesh, false)[0];
    if (h) return { kind: 'panel', dist: h.distance, point: h.point, uv: h.uv };
  }
  if (armory.group.visible && !armory.chosen) {
    const w = rc.intersectObjects(armory.hits, false)[0];
    if (w) return { kind: 'weapon', dist: w.distance, point: w.point, item: w.object.userData.weapon };
  }
  const t = rc.intersectObjects(colliders, false)[0];
  const p = shootables.cast(rc, false); // 통·상자·깃발 (정면 밖이라 표적과 겹치지 않음)
  if (t && (!p || t.distance <= p.dist)) return { kind: 'target', dist: t.distance, point: t.point, obj: t.object.userData.target };
  if (p) return { kind: 'prop', dist: p.dist, point: p.point };
  return null;
}

// 총구에서 나가는 마법 조준선 (앞으로 갈수록 흐려짐)
const laserGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
laserGeo.setAttribute('color', new THREE.Float32BufferAttribute([1, 0.86, 0.55, 0.3, 0.22, 0.1], 3));
const controllers = [];
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i);
  const line = new THREE.Line(laserGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  line.position.z = -MUZZLE;
  line.scale.z = 10;
  const gun = makeGun();
  c.add(line, gun);
  const reticle = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.reticle, color: 0xffd98a, depthTest: false, transparent: true, fog: false }));
  reticle.renderOrder = 1001;
  reticle.visible = false;
  scene.add(reticle);
  c.userData = { line, reticle, gun, src: null, prevBtn: false, prevPause: false, stickArmed: true };
  c.visible = false;
  c.addEventListener('connected', (e) => { c.userData.src = e.data; c.visible = !e.data.hand; });
  c.addEventListener('disconnected', () => { c.userData.src = null; c.visible = false; reticle.visible = false; });
  c.addEventListener('selectstart', () => { if (c.visible) onShoot(controllerRay(c), c); });
  scene.add(c);
  // 컨트롤러를 쥔 자리(손바닥 가운데, −Z가 손잡이를 따라 엄지 쪽). 부스 놀이의 검은 여기에 붙인다 (총·조준선은 위 c)
  const grip = renderer.xr.getControllerGrip(i);
  scene.add(grip);
  c.userData.grip = grip;
  controllers.push(c);
}
function controllerRay(c) {
  _o.setFromMatrixPosition(c.matrixWorld);
  _d.set(0, 0, -1).transformDirection(c.matrixWorld);
  raycaster.set(_o, _d);
  return raycaster;
}

// A/X(4번) = 확인, B/Y(5번) = 일시정지, 부스 체험 모드에서 썸스틱 좌우 = HUD 거리 바꾸기
function pollButtons() {
  for (const c of controllers) {
    const gp = c.userData.src && c.userData.src.gamepad;
    if (!gp) continue;
    const b = gp.buttons;
    const a = !!(b[4] && b[4].pressed), p = !!(b[5] && b[5].pressed);
    if (a && !c.userData.prevBtn) onConfirm();
    if (p && !c.userData.prevPause) togglePause();
    c.userData.prevBtn = a;
    c.userData.prevPause = p;
    if (game.booth) {
      const ax = gp.axes || [];
      const x = ax.length >= 4 ? ax[2] : (ax[0] || 0); // xr-standard: 2번이 썸스틱 좌우
      if (Math.abs(x) < 0.3) c.userData.stickArmed = true;
      else if (c.userData.stickArmed && Math.abs(x) > 0.7) { c.userData.stickArmed = false; boothSwitch(x > 0 ? 1 : -1); }
    }
  }
}

const WHITE = new THREE.Color(0xffffff);
const gunTierColor = new THREE.Color(GUN_TIERS[0].color);
function updateRays(now) {
  let hover = -1, weapon = null;
  if (game.mode === 'vr') {
    for (const c of controllers) {
      if (!c.visible) continue;
      // 무기를 고르기 전에는 빈손: 총 없이 조준선만 손에서 나간다. 부스 놀이에서는 검을 쥐고(쥐는 자리에서 위로),
      // 안내판·결과판을 가리키는 조준선은 빈손 때처럼 컨트롤러 앞에서 나간다 (휘두르는 동안은 숨김)
      const wpn = game.gunEquipped ? game.weapon : null;
      c.userData.gun.visible = wpn === 'gun';
      mini.showHeld(c, wpn === 'sword');
      const start = wpn === 'gun' ? MUZZLE : 0;
      c.userData.line.position.z = -start;
      let res = castScene(controllerRay(c));
      // 검을 휘두르는 동안에는 조준선을 감춘다
      const hide = mini.hideRay();
      c.userData.line.visible = !hide;
      if (hide) res = null;
      c.userData.line.scale.z = Math.max(0.01, (res ? res.dist : 12) - start);
      if (res && res.kind === 'weapon') weapon = res.item;
      const ret = c.userData.reticle;
      ret.visible = !!res;
      if (res) {
        ret.position.copy(res.point);
        ret.scale.setScalar(Math.max(0.012, res.dist * 0.03));
        ret.material.color.set(res.kind === 'target' || res.kind === 'weapon' ? 0xffffff : res.kind === 'prop' ? 0xffc890 : 0xffd98a);
      }
      if (res && res.kind === 'panel') hover = panel.pick(res.uv);
      // 가리키는 버튼·무기가 바뀌면 살짝 진동
      const hk = !res ? '' : res.kind === 'panel' ? 'p' + panel.pick(res.uv) : res.kind === 'weapon' ? 'w' + res.item.label : '';
      if (hk !== c.userData.hoverKey) { c.userData.hoverKey = hk; if (hk && hk !== 'p-1') haptic(c, 0.12, 12); }
      // 리볼버 룬 보석: 단계를 깰수록 색이 바뀐다
      const gem = c.userData.gun.userData;
      const s = 0.5 + 0.5 * Math.sin(now * 0.004 + controllers.indexOf(c));
      gem.gem.color.copy(gunTierColor).lerp(WHITE, 0.15 + 0.3 * s);
      gem.glow.material.color.copy(gunTierColor);
      gem.glow.material.opacity = 0.35 + 0.35 * s;
      gem.flash.material.color.copy(gunTierColor).lerp(WHITE, 0.55);
    }
  } else if (game.mode === 'desktop' && mouse.inside) {
    raycaster.setFromCamera(mouse.ndc, camera);
    const res = castScene(raycaster);
    if (res && res.kind === 'panel') hover = panel.pick(res.uv);
    if (res && res.kind === 'weapon') weapon = res.item;
    renderer.domElement.style.cursor = res ? 'pointer' : 'crosshair';
  }
  panel.setHover(hover);
  if (weapon !== armory.hover) {
    armory.hover = weapon;
    if (weapon) beep(weapon.locked ? 700 : 1400, 0.03, 'sine', 0.04);
  }
}

// 마우스: 드래그 = 둘러보기, 클릭 = 쏘기
const mouse = { ndc: new THREE.Vector2(), inside: false, down: null, yaw: 0, pitch: 0 };
const cvs = renderer.domElement;
function setNdc(e) {
  mouse.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  mouse.inside = true;
}
cvs.addEventListener('pointerdown', (e) => {
  if (game.mode !== 'desktop') return;
  initAudio();
  // 부스 놀이(검)를 하는 동안에는 드래그로 둘러보지 않는다 (마우스를 움직이면 검을 휘두른다)
  mouse.down = { x: e.clientX, y: e.clientY, drag: false, mini: game.phase === 'mini' };
  cvs.setPointerCapture(e.pointerId);
});
cvs.addEventListener('pointermove', (e) => {
  setNdc(e);
  const d = mouse.down;
  if (!d || game.mode !== 'desktop' || d.mini) return;
  if (!d.drag && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) d.drag = true;
  if (d.drag) {
    mouse.yaw += e.movementX * 0.25 * DEG;
    mouse.pitch = Math.max(-80 * DEG, Math.min(80 * DEG, mouse.pitch + e.movementY * 0.25 * DEG));
  }
});
cvs.addEventListener('pointerup', (e) => {
  const d = mouse.down;
  mouse.down = null;
  if (!d || d.drag || game.mode !== 'desktop') return;
  setNdc(e);
  raycaster.setFromCamera(mouse.ndc, camera);
  if (d.mini) return;
  onShoot(raycaster, null);
});
cvs.addEventListener('pointerleave', () => { mouse.inside = false; });
addEventListener('keydown', (e) => {
  if (game.mode !== 'desktop') return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) onConfirm(); }
  else if (e.code === 'Escape') togglePause();
  else if (game.booth && !e.repeat) {
    if (e.code === 'ArrowLeft') boothSwitch(-1);
    else if (e.code === 'ArrowRight') boothSwitch(1);
    else if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) boothSwitch(0, BOOTH_ORDER[+e.code.slice(-1) - 1]);
  }
});
const HELP_HTML = $('help').innerHTML;
function resetDeskCamera() {
  mouse.yaw = 0; mouse.pitch = 0;
  camera.position.copy(DESK_EYE);
  camera.rotation.set(0, 0, 0, 'YXZ');
}

// 총은 언제나 나간다: 지령이 떠 있는 동안(12/8부터, 소품·땅 등에 맞고 조기 사격으로 센다), 표적을 찾는 중(확인 → 명중),
// 그리고 시행 밖(안내판·휴식·웨이브 사이). 지령 확인은 A/X 버튼(브라우저는 Space)으로만 한다.
const FREE_FIRE = ['intro', 'clear', 'survey', 'final', 'done'];
const canFreeFire = () => game.gunEquipped && (FREE_FIRE.includes(game.phase) || (game.phase === 'play' && !game.T));

function onShoot(rc, ctrl) {
  if (!game.mode) return;
  const res = castScene(rc);
  if (res && res.kind === 'panel') { haptic(ctrl, 0.3, 25); panel.click(panel.pick(res.uv)); return; }
  if (game.phase === 'weapon') {
    if (res && res.kind === 'weapon') chooseWeapon(res.item, ctrl);
    return;
  }
  // 부스 놀이(검): 총이 없다. 방아쇠는 안내판·결과판 버튼에만 쓴다 (위)
  if (mini.active()) return;
  if (game.phase === 'play' && game.T) {
    const T = game.T;
    if (T.state === 'read') {
      // 지령이 떠 있는 동안에도 총은 나간다 (표적은 아직 없어서 소품·땅 등에만 맞는다). 조기 사격으로 센다.
      fireGun(rc, ctrl, res);
      T.early++;
      return;
    }
    const ms = T.state === 'aim' ? fireGun(rc, ctrl, res) : 0;
    shoot(res, ctrl, ms);
    return;
  }
  if (canFreeFire()) fireGun(rc, ctrl, null);
}

// 마법 탄환을 쏜다. 맞는 곳(표적, 아니면 소품·나무·땅)까지 날아가는 시간(ms)을 돌려준다.
// 판정은 방아쇠를 당긴 순간 레이로 끝나고(기록 시각도 이때), 탄환과 맞은 자리 효과만 도착할 때 보인다.
const BULLET_SPEED = 75; // m/s → 6 m 표적까지 약 0.08초
function fireGun(rc, ctrl, res) {
  const now = performance.now();
  bang();
  haptic(ctrl, 0.45, 35);
  if (ctrl) recoil(ctrl.userData.gun, now);
  const dir = rc.ray.direction.clone();
  const from = ctrl ? rc.ray.origin.clone().addScaledVector(dir, MUZZLE)
    : new THREE.Vector3(0.12, -0.14, -0.35).applyMatrix4(camera.matrixWorld); // 브라우저: 화면 오른쪽 아래에서
  const w = shootables.cast(rc, true);
  const tgt = res && res.kind === 'target' ? res : null;
  let end = null, onWorld = null;
  if (tgt && (!w || tgt.dist <= w.dist)) end = tgt.point.clone();
  else if (w) { end = w.point.clone(); onWorld = w; } else end = rc.ray.origin.clone().addScaledVector(dir, 60);
  const ms = from.distanceTo(end) / BULLET_SPEED * 1000;
  addFxObj(makeBullet(from, end, gunTierColor.getHex(), now, BULLET_SPEED));
  if (onWorld) {
    after(ms, () => {
      const snd = shootables.hit(onWorld, dir, performance.now());
      if (snd) impactSound(snd, end);
      if (snd === 'break') haptic(ctrl, 0.5, 60);
    });
  }
  return onWorld || tgt ? ms : 0;
}
function onConfirm() {
  if (game.phase === 'play') confirmCmd();
  else if (panel.mesh.visible && panel.spec && panel.spec.buttons && panel.spec.buttons.length === 1) panel.click(0);
}

// ============================================================
// 게임 진행
// ============================================================
const game = {
  mode: null,      // 'vr' | 'desktop' | null
  // phase: idle | starting | weapon | choosing | intro | play | clear | survey | final | done | paused
  //        부스 놀이(검): miniIntro(안내판) | mini(하는 중) | miniDone(결과판)
  phase: 'idle',
  rounds: [], ri: 0, R: null, T: null, nextTrialAt: 0,
  sessionId: '', fb: null, lastCmd: '', startFrames: 0, xrSession: null, pausedFrom: null,
  gunEquipped: false, weapon: 'gun', // gunEquipped = 무기를 손에 쥐고 훈련장에 있음, weapon = 'gun' | 'sword'(부스 놀이)
  subtitle: null, reanchor: 0, hudNoticeUntil: 0, nextIti: 0,
  booth: false, boothCond: 'A', boothRt: { A: [], B: [], C: [] }, // 부스 체험 모드
};
let log = { trials: [], rounds: [], prefs: null };

function stamp() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
const confirmKey = () => (game.mode === 'vr' ? 'A/X 버튼' : 'Space');
const shootKey = () => (game.mode === 'vr' ? '방아쇠' : '클릭');
const pauseKey = () => (game.mode === 'vr' ? 'B/Y 버튼' : 'Esc');
const hudDistOf = (cond) => (cond === 'A' ? S.near : cond === 'B' ? S.focal : S.target);
const stageName = (r) => (r.practice ? '기초 훈련' : `${r.pos}번째 훈련`);

// 이 기기에 저장된, 이 참가자가 끝까지 마친 세션들 (오래된 것부터)
function doneSessions(pid) {
  return listSaved().filter((x) => x.settings.pid === pid && x.done && x.cond)
    .sort((a, b) => a.sessionId.localeCompare(b.sessionId));
}
// 이번 세션의 조건과 번호: '자동'이면 순서에서 아직 안 한 첫 조건
function planNext(pid, order, cond) {
  const done = doneSessions(pid), doneConds = done.map((x) => x.cond);
  const auto = [...order].find((c) => !doneConds.includes(c)) || null;
  return { cond: cond === 'auto' ? (auto || order[0]) : cond, no: done.length + 1, done, auto };
}

// booth = 부스 체험 모드: 메뉴의 거리 값만 쓰고, 설정·기록을 이 기기에 저장하지 않는다.
// 기초 훈련·설문 없이 웨이브가 끝없이 이어지고, HUD는 계속 보인다 (실험 모드의 숨기기 규칙은 끔).
function startSession(mode, booth = false) {
  game.booth = booth;
  if (booth) {
    S = { ...readForm(), practice: false, hideHud: false, keepCmd: true };
  } else {
    S = readForm();
    lsSet('hudexp.settings', JSON.stringify(S));
  }
  game.mode = mode;
  game.sessionId = stamp();
  log = { trials: [], rounds: [], prefs: null };
  const rounds = [];
  if (booth) {
    game.boothCond = 'A';
    game.boothRt = { A: [], B: [], C: [] };
    concept.key = '';
    game.cond = game.boothCond;
    game.sessionNo = 0;
    rounds.push({ practice: false, booth: true, cond: game.boothCond, pos: 0, goal: S.stageKills, monsters: Math.min(S.monsterKills, S.stageKills) });
  } else {
    const plan = planNext(S.pid, S.order, S.cond);
    game.cond = plan.cond;
    game.sessionNo = plan.no;
    if (S.practice) rounds.push({ practice: true, cond: 'B', pos: 0, goal: S.practiceKills, monsters: Math.min(S.monsterKills, 2) });
    rounds.push({ practice: false, cond: plan.cond, pos: plan.no, goal: S.stageKills, monsters: Math.min(S.monsterKills, S.stageKills) });
  }
  game.rounds = rounds;
  game.pausedFrom = null;
  game.ri = 0;
  game.lastCmd = '';
  game.gunEquipped = false;
  game.weapon = 'gun';
  mini.stop();
  game.subtitle = null;
  timers.length = 0;
  // 보상 상태 (경험치·레벨·별·리볼버 강화)
  Object.assign(game, { exp: 0, stagesCleared: 0, starsTotal: 0, maxStars: 0, totHits: 0, totShots: 0, bestCombo: 0 });
  setGunTier(0);
  // 무기를 고를 때는 배경 없는 어두운 공간
  decor.visible = false;
  markerGroup.visible = false;
  clearTargets();
  resetArmory();
  shootables.reset();
  loadVoices();
  $('menu').hidden = true;
  $('help').hidden = mode !== 'desktop';
  $('help').innerHTML = HELP_HTML + (booth ? ' · <b>← →</b> 또는 <b>1 2 3</b>: HUD 거리 · 설명판은 오른쪽' : '');
  if (mode === 'desktop') resetDeskCamera();
  game.phase = 'starting';
  game.startFrames = 3; // VR 첫 프레임의 머리 위치를 받은 뒤 안내판을 띄운다
}

const weaponHint = () => (game.mode === 'vr' ? '무기를 가리키고 방아쇠를 당기세요' : '무기를 클릭해서 고르세요');
function showWeapons() {
  game.phase = 'weapon';
  panel.hide();
  hud.group.visible = false;
  setHudDistance(S.focal); // 자막이 뜰 HUD 거리
  armory.title.draw('무기를 고르세요', weaponHint());
  armory.group.visible = true;
}
function chooseWeapon(it, ctrl) {
  const now = performance.now();
  if (it.locked) {
    it.shakeT = now;
    beep(180, 0.14, 'square', 0.05);
    haptic(ctrl, 0.5, 120);
    armory.title.draw('무기를 고르세요', game.booth ? '아직 잠긴 무기예요. 다른 무기를 골라 보세요.' : '아직 잠긴 무기예요. 총을 골라 보세요.', true);
    after(2200, () => { if (game.phase === 'weapon') armory.title.draw('무기를 고르세요', weaponHint()); });
    return;
  }
  game.phase = 'choosing';
  armory.chosen = it; armory.t0 = now;
  const TITLES = {
    gun: ['마법 리볼버', '룬이 새겨진 총을 손에 넣었습니다'],
    sword: ['훈련용 검', '교관과 박자 베기 훈련을 합니다'],
  };
  armory.title.draw(...TITLES[it.icon]);
  chime([784, 1047, 1568], 0.08, 0.1, 0.45);
  haptic(ctrl, 1.0, 160);
  // 고른 무기 연출 → 더빙(지금은 자막) → 암전 → 훈련장
  after(800, () => {
    const ms = playVoice('toTraining');
    after(ms, () => {
      fadeTo(1, 500);
      after(560, () => {
        armory.group.visible = false;
        decor.visible = true;
        markerGroup.visible = it.icon !== 'sword'; // 검 놀이에는 표적 자리 표시가 필요 없다
        game.weapon = it.icon;
        game.gunEquipped = true; // 훈련장은 세션을 시작할 때 잡은 정면 그대로 (총을 집으려고 돌아본 방향이 아님)
        fadeTo(0, 700);
        musicStart();
        haptic(null, 0.6, 80); // 손에 무기가 쥐어지는 느낌
        after(350, it.icon === 'gun' ? showIntro : () => mini.start());
      });
    });
  });
}

function showIntro() {
  game.phase = 'intro';
  hud.group.visible = false;
  const r = game.rounds[game.ri];
  if (r.booth) {
    say('owlHello', 'owlHowTo');
    const stick = game.mode === 'vr' ? '썸스틱 ← →' : '← → 또는 1·2·3 키';
    panel.show({
      kicker: 'HUD 거리 체험',
      title: '부스 체험',
      lines: [
        `${S.cmdStyle === 'picture' ? '그림을 보고' : '목표를 읽고'} ${confirmKey()}, 나타난 적 중 목표를 ${shootKey()}!`,
        `${stick}로 퀘스트 창 거리를 바꿔 보세요 (A 가까이 → C 표적과 같은 거리).`,
        '표적을 볼 때 퀘스트 창이 두 겹으로 보이나요? 오른쪽 설명판도 보세요.',
        `끝내기·다음 사람: ${pauseKey()}`,
      ],
      buttons: [{ label: '시작', onClick: startRound }],
    });
    return;
  }
  if (r.practice) say('owlHello', 'owlHowTo');
  else say(game.sessionNo > 1 ? 'owlStartAgain' : 'owlStart');
  const pic = S.cmdStyle === 'picture';
  const lines = r.practice && pic
    ? [
      `HUD의 그림을 보고 ${confirmKey()}, 나타난 적 중 같은 것을 ${shootKey()}!`,
      '색과 모양이 모두 같아야 정답이다.',
      `목표 ${r.goal}개를 맞히면 끝. 마지막엔 몬스터도 나온다.`,
      `일시정지: ${pauseKey()}`,
    ]
    : r.practice
    ? [
      `지령을 끝까지 읽고 ${confirmKey()}, 나타난 적 중 목표를 ${shootKey()}!`,
      S.cmdStyle === 'short' ? '지령은 색과 모양 두 단어.' : '규칙 네 가지: 색과 모양 · 하나만 · 자리 · 함정',
      S.cmdStyle === 'short' ? `목표 ${r.goal}개를 맞히면 끝. 마지막엔 몬스터도 나온다.` : `함정을 쏘면 경험치가 깎인다. 목표 ${r.goal}개를 맞히면 끝.`,
      `일시정지: ${pauseKey()}`,
    ]
    : [
      `웨이브 ${S.sessionWaves}개 · 웨이브마다 목표 ${r.goal}개 (마지막 ${r.monsters}개는 몬스터)`,
      pic ? 'HUD 그림과 색·모양이 같은 적만 쏘세요.' : S.cmdStyle === 'short' ? '지령을 읽고 목표만 쏘세요.' : '네 가지 규칙이 섞여 나온다. 지령을 끝까지 읽을 것!',
      '연속으로 맞히면 콤보 경험치!',
      '정면을 보고, 준비되면 시작을 누르세요.',
    ];
  panel.show({
    kicker: '총잡이 훈련장',
    title: stageName(r),
    lines,
    buttons: [{ label: '시작', onClick: startRound }],
  });
}

function startRound() {
  hush(); // 사격하는 동안에는 교관이 말하지 않는다
  panel.hide();
  const r = game.rounds[game.ri];
  if (r.booth) r.cond = game.boothCond; // 안내판에서 미리 바꿨을 수 있다
  const d = hudDistOf(r.cond);
  setHudDistance(d);
  const now = performance.now();
  // 세션은 웨이브 sessionWaves개 (기초 훈련은 한 번, 체험은 끝없이)
  const waves = r.booth ? Infinity : r.practice ? 1 : S.sessionWaves;
  game.R = { ...r, hudDist: d, startT: now, waves, deck: makeDeck(r.goal, r.practice),
    wave: 1, waveHits: 0, finalWave: !r.practice && waves === 1,
    score: 0, combo: 0, maxCombo: 0, hits: 0, wrongs: 0, misses: 0, n: 0 };
  game.T = null;
  game.fb = null;
  game.hudNoticeUntil = 0;
  scheduleNextTrial(now + 400);
  game.phase = 'play';
  hud.key = '';
}

// 다음 지령이 뜨는 시각을 정한다: from(명중한 탄환이 닿은 때, 웨이브 알림이 끝난 때 등)에서 무작위 간격 뒤.
// 지령 시각이 늘 같으면 참가자가 지령이 뜨기 전에 HUD로 눈을 옮겨 두어, 표적 → HUD 전환이 측정 밖으로 빠진다.
function scheduleNextTrial(from) {
  const iti = S.itiMin + Math.random() * (S.itiMax - S.itiMin);
  game.nextIti = Math.round(iti);
  game.nextTrialAt = from + iti;
}

function newTrial(now) {
  const R = game.R;
  const kind = R.waveHits >= R.goal - R.monsters ? 'monster' : 'symbol';
  // 규칙은 웨이브의 순서표(R.deck)에서 이 웨이브의 몇 번째 명중인지로 고른다. 일시정지로 끊긴 시행은 같은 규칙으로 다시 한다.
  const rule = S.cmdStyle === 'sentence' ? (R.deck && R.deck[R.waveHits]) || 'both' : 'both';
  let t;
  do { t = genTrial(rule, kind, S.nTargets); } while (t.key === game.lastCmd);
  game.lastCmd = t.key;
  const picKey = `${kind}${t.specs[0].s}${t.specs[0].c}`;
  R.n++;
  game.fb = null; // 앞 시행의 "명중!" 같은 표시가 새 지령의 안내를 덮지 않게
  game.T = { n: R.n, kind, rule, detail: t.detail, specs: t.specs, cmd: t.key, lines: t.lines, tpl: t.tpl, state: 'read', cond: R.cond,
    pic: S.cmdStyle === 'picture' && icons.has(picKey) ? picKey : null,
    tCmd: now, tConfirm: 0, tHit: 0, wrong: 0, trap: 0, miss: 0, early: 0, iti: game.nextIti };
}

function confirmCmd() {
  const T = game.T;
  if (!T || T.state !== 'read') return;
  T.tConfirm = performance.now();
  T.state = 'aim';
  for (const s of T.specs) makeTarget(s, T.kind);
  beep(660, 0.05, 'triangle', 0.06);
}

// 판정과 기록은 방아쇠를 당긴 순간에 한다 (명중 시각 = 지금). 명중·오답 효과는 탄환이 닿는 delay ms 뒤에 보인다.
// 다음 지령은 탄환이 닿은 뒤 무작위 간격(itiMin~itiMax, 400 ms 이상) 뒤라서, 명중 효과(0.38초)는 다음 지령 전에 끝난다.
function shoot(res, ctrl, delay = 0) {
  const T = game.T, R = game.R;
  if (!T) return;
  if (T.state === 'read') { T.early++; return; }
  if (T.state !== 'aim') return;
  const now = performance.now();
  if (!res || res.kind !== 'target') { T.miss++; R.misses++; return; }
  const g = res.obj;
  if (g.userData.spec.correct) {
    T.tHit = now; T.state = 'done';
    R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo); R.hits++; R.waveHits++;
    const gain = 100 + 20 * Math.min(R.combo - 1, 10);
    R.score += gain;
    game.fb = { text: `${T.kind === 'monster' ? '처치!' : '명중!'} +${gain} EXP`, color: '#9dffb0', until: now + delay + 700 };
    colliders = []; // 탄환이 날아가는 동안 다른 표적이 맞지 않게
    // HUD는 다음 지령과 함께 다시 나타난다. 명중 표시는 표적 자리의 "+경험치" 글자와 소리, 진동으로만 준다.
    const combo = R.combo;
    after(delay, () => {
      if (g.parent !== targetGroup) return; // 그사이 일시정지 등으로 치워졌으면 효과 없음
      HIT_SFX[T.kind === 'monster' ? MONSTERS[g.userData.spec.s].k : 'symbol']();
      beep(880 * 2 ** (Math.min(combo, 12) / 12), 0.16, 'sine', 0.05, 0.06); // 콤보가 쌓일수록 높아지는 소리
      haptic(ctrl, 0.9, 80);
      popAndClear(g, gain, performance.now());
    });
    logTrial(T, true);
    if (game.booth && !T.mixed) game.boothRt[T.cond].push(T.tHit - T.tCmd);
    game.T = null;
    scheduleNextTrial(now + delay);
  } else {
    T.wrong++; R.wrongs++; R.combo = 0;
    if (g.userData.spec.trap) { // 함정: 오답이면서 경험치도 깎인다 (모든 조건에서 같은 규칙)
      T.trap++; R.score = Math.max(0, R.score - TRAP_PENALTY);
      game.fb = { text: `함정이다! -${TRAP_PENALTY} EXP`, color: '#ff8b7b', until: now + delay + 600 };
    } else game.fb = { text: '목표가 아니에요!', color: '#ff8b7b', until: now + delay + 600 };
    const at = res.point.clone();
    after(delay, () => {
      if (g.parent !== targetGroup) return;
      beep(160, 0.18, 'sawtooth', 0.06);
      haptic(ctrl, 0.6, 150);
      flash(g, performance.now());
      addFxObj(makeImpact(at, camera.getWorldPosition(new THREE.Vector3()).sub(at).normalize(), 'spark', performance.now(), 0.8));
    });
  }
}

// 보상 계산
function levelInfo(e) {
  let lv = 1;
  while (lv < LEVELS.length && e >= LEVELS[lv]) lv++;
  const lo = LEVELS[lv - 1], hi = LEVELS[lv] ?? lo + 4000;
  return { lv, frac: Math.min(1, (e - lo) / (hi - lo)) };
}
// 별: 정확도(맞힌 수 ÷ 쏜 수)와 최대 콤보로만 매긴다 (속도는 보지 않음)
function starsOf(R) {
  const shots = R.hits + R.wrongs + R.misses, acc = shots ? R.hits / shots : 0;
  if (acc >= 0.9 && R.maxCombo >= Math.ceil(R.goal * 0.6)) return 3;
  if (acc >= 0.75) return 2;
  return 1;
}
function setGunTier(t) {
  game.gunTier = t;
  gunTierColor.set(GUN_TIERS[t].color);
}

// 효과
const fx = [];   // 표적 튀기기·반동 같은 짧은 애니메이션
const fxObj = []; // 장면에 잠깐 붙였다가 떼는 입자·글자
function addFxObj(o) { scene.add(o.obj); fxObj.push(o); }
const _w = new THREE.Vector3();
function popAndClear(hit, gain, now) {
  for (const g of [...targetGroup.children]) if (g !== hit) targetGroup.remove(g);
  colliders = [];
  fx.push({ obj: hit, t0: now, dur: 180, base: hit.scale.x, kind: 'pop' });
  // 효과는 다음 지령(400 ms 이상 뒤)보다 먼저 끝나게 짧게 둔다
  const r = targetRadius();
  hit.getWorldPosition(_w);
  const toEye = camera.getWorldPosition(new THREE.Vector3()).sub(_w).normalize().multiplyScalar(r * 0.8);
  addFxObj(makeBurst(_w.clone().add(toEye), COLORS[hit.userData.spec.c].hex, r, now));
  addFxObj(makeFloatText(`+${gain}`, _w.clone().setY(_w.y + r * 0.8), r, now));
}
function flash(g, now) {
  g.userData.halo.visible = true;
  fx.push({ obj: g, t0: now, dur: 280, kind: 'flash' });
}
function recoil(gun, now) {
  if (!gun) return;
  gun.userData.flash.visible = true;
  gun.userData.flash.material.rotation = Math.random() * Math.PI;
  fx.push({ obj: gun, t0: now, dur: 140, kind: 'recoil', drum0: gun.userData.drum.rotation.y });
}
function updateFx(now) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = Math.min(1, (now - f.t0) / f.dur);
    if (f.kind === 'pop') {
      f.obj.scale.setScalar(f.base * (1 + 0.6 * k));
      if (k >= 1) targetGroup.remove(f.obj);
    } else if (f.kind === 'flash') {
      if (k >= 1) f.obj.userData.halo.visible = false;
    } else if (f.kind === 'recoil') {
      f.obj.rotation.x = 0.35 * (1 - k);
      f.obj.userData.drum.rotation.y = f.drum0 + (Math.PI / 3) * k;
      if (k > 0.4) f.obj.userData.flash.visible = false;
    }
    if (k >= 1) fx.splice(i, 1);
  }
  for (let i = fxObj.length - 1; i >= 0; i--) {
    const o = fxObj[i];
    if (now - o.t0 >= o.dur) { scene.remove(o.obj); o.dispose(); fxObj.splice(i, 1); } else o.update(now);
  }
  // 몬스터는 제자리 대기 동작을 한다 (모델이 없을 때는 몸통만 둥실거림)
  const dt = Math.min(0.1, (now - (fxLast || now)) / 1000);
  fxLast = now;
  for (const g of targetGroup.children) {
    const mx = g.userData.mixer, b = g.userData.body;
    if (mx) mx.update(dt);
    else if (b) b.position.y = Math.sin(now / 280 + g.userData.phase) * 0.05;
  }
  shootables.update(now);
}
let fxLast = 0;

// 웨이브를 깼을 때: 정해진 웨이브 수를 다 했으면 세션 끝, 아니면 잠깐 쉬고 다음 웨이브 (규칙 순서표도 새로 섞음).
// 쉬는 동안(지령이 없을 때)만 알림이 뜨므로 지령~명중 측정에는 들어가지 않는다.
function waveCleared(now) {
  const R = game.R;
  if (R.practice || R.wave >= R.waves) { endRound(); return; }
  const done = R.wave;
  R.wave++; R.waveHits = 0;
  R.deck = makeDeck(R.goal, false);
  R.finalWave = R.wave === R.waves;
  const nt = Math.min(done, GUN_TIERS.length - 1);
  const up = nt !== game.gunTier;
  if (up) { setGunTier(nt); haptic(null, 0.7, 120); }
  chime([784, 1047, 1319], 0.07, 0.08, 0.3);
  const msg = `웨이브 ${done} 클리어!` + (up ? ' 리볼버 강화' : '') + (R.finalWave ? ' · 마지막 웨이브' : '');
  game.fb = { text: msg, color: '#ffd27a', until: now + 2000 };
  game.hudNoticeUntil = now + 2000; // 알림이 보이는 동안만 HUD를 띄우고, 다음 지령 전에는 다시 숨긴다
  scheduleNextTrial(now + 2000);
}

function endRound() {
  game.T = null;
  clearTargets();
  hud.group.visible = false;
  chime([523, 659, 784], 0.11, 0.09, 0.3);
  const R = game.R;
  R.wallSec = r1((performance.now() - R.startT) / 1000);
  game.phase = 'clear';
  // 별, 경험치, 리볼버 강화
  const shots = R.hits + R.wrongs + R.misses;
  const acc = shots ? Math.round(R.hits / shots * 100) : 0;
  R.stars = starsOf(R);
  const e0 = game.exp, e1 = game.exp + R.score;
  game.exp = e1;
  if (!R.practice) {
    game.starsTotal += R.stars; game.maxStars += 3;
    game.totHits += R.hits; game.totShots += shots;
    game.bestCombo = Math.max(game.bestCombo, R.maxCombo);
  }
  const upgraded = !R.practice && game.gunTier > 0;
  for (let i = 0; i < R.stars; i++) after(240 + i * 360, () => { chime([1047 * 2 ** (i * 4 / 12)], 0, 0.1, 0.35); haptic(null, 0.35, 40); });
  if (levelInfo(e1).lv > levelInfo(e0).lv) after(1500, () => chime([784, 988, 1175, 1568], 0.08, 0.09, 0.4));
  say(R.practice ? 'owlPracticeClear' : `owlClear${R.stars}`, ...(upgraded ? ['owlUpgrade'] : []));
  panel.show({
    kicker: R.practice ? '기초 훈련 끝' : '훈련 클리어',
    title: `${stageName(R)} 클리어!`,
    stars: R.stars,
    stats: [
      { label: '정확도', value: `${acc}%` },
      { label: '최대 콤보', value: R.maxCombo },
      { label: '경험치', value: `+${R.score}` },
    ],
    statsH: 92,
    xp: { e0, e1, info: levelInfo },
    anim: true,
    footerL: `걸린 시간 ${Math.floor(R.wallSec / 60)}분 ${Math.round(R.wallSec % 60)}초` + (R.practice ? '' : ` · 웨이브 ${R.wave}개`),
    footerR: upgraded ? `리볼버: ${GUN_TIERS[game.gunTier].name} 룬` : '',
    buttons: [{
      label: R.practice ? '다음으로' : '모닥불에서 쉬기',
      onClick: () => {
        if (R.practice) { game.ri++; nextOrFinish(); return; }
        game.phase = 'survey';
        say('owlRest');
        askScale('지금 눈이 얼마나 피로한가요?', (eye) => {
          R.eye = eye;
          askScale('지금 얼마나 어지러운가요?', (dz) => {
            R.dizzy = dz;
            logRound(R);
            game.ri++;
            nextOrFinish();
          });
        });
      },
    }],
  });
}
function askScale(q, cb) {
  panel.show({
    kicker: '휴식',
    title: '모닥불에서 쉬는 중',
    lines: [q],
    buttons: [1, 2, 3, 4, 5, 6, 7].map((v) => ({ label: String(v), onClick: () => cb(v) })),
    footerL: '1 = 전혀 없음', footerR: '7 = 매우 심함',
  });
}
function nextOrFinish() {
  if (game.ri < game.rounds.length) { showIntro(); return; }
  // 이번 세션까지 세 조건을 모두 했으면 (이 기기 기록 기준) 선호 질문, 아니면 바로 카드
  const order = doneSessions(S.pid).map((x) => x.cond).concat(game.cond);
  const seen = [...new Set(order)];
  if (['A', 'B', 'C'].every((c) => seen.includes(c))) askFinals(seen);
  else finish(false);
}
function askFinals(seen) {
  game.phase = 'final';
  const btns = (cb) => seen.map((c, i) => ({ label: `${i + 1}번째 훈련`, onClick: () => cb(c) }));
  say('owlAsk');
  panel.show({
    kicker: '세 번의 훈련을 마치며', title: '마지막 질문 (1/2)', lines: ['어느 훈련에서 눈이 가장 편했나요?'],
    buttons: btns((c1) => {
      panel.show({
        kicker: '세 번의 훈련을 마치며', title: '마지막 질문 (2/2)', lines: ['어느 훈련이 가장 하기 좋았나요?'],
        buttons: btns((c2) => {
          for (const row of log.rounds) { row.pref_comfort = c1; row.pref_play = c2; }
          log.prefs = { comfort: c1, play: c2 };
          saveSession();
          finish(true);
        }),
      });
    }),
  });
}
function finish(allDone) {
  game.phase = 'done';
  saveSession();
  chime([659, 880, 1175, 1568], 0.12, 0.1, 0.35);
  haptic(null, 0.8, 200);
  // 모험가 카드: 이번 훈련의 별과 정확도로 등급과 칭호를 정한다
  const acc = game.totShots ? Math.round(game.totHits / game.totShots * 100) : 0;
  const rank = game.starsTotal >= 3 ? (acc >= 95 ? 'S' : 'A') : game.starsTotal === 2 ? 'B' : 'C';
  const TITLES = { S: '전설의 총잡이', A: '숙련된 총잡이', B: '견습 총잡이', C: '새내기 총잡이' };
  say(allDone ? 'owlBye' : 'owlSeeYou');
  panel.show({
    kicker: `${game.sessionNo}번째 훈련 완료`,
    title: '모험가 카드',
    card: {
      rank, title: TITLES[rank], level: levelInfo(game.exp).lv, exp: game.exp, combo: game.bestCombo,
      acc, stars: game.starsTotal, maxStars: game.maxStars,
    },
    anim: true,
    footerL: '기록이 저장되었습니다',
    buttons: [{ label: game.mode === 'vr' ? 'VR 나가기' : '메뉴로', onClick: abortToMenu }],
  });
}

// 일시정지: 진행 중이던 시행은 paused=1로 기록에서 빼고, 계속하면 새 목표부터 시작한다
function togglePause() {
  if (game.phase === 'paused') { resumeGame(); return; }
  if (!['weapon', 'intro', 'play', 'clear', 'survey', 'final', 'miniIntro', 'mini', 'miniDone'].includes(game.phase)) return;
  const from = { phase: game.phase, spec: panel.mesh.visible ? panel.spec : null };
  if (game.phase === 'play') {
    if (game.T) logTrial(game.T, false, true);
    game.T = null;
    clearTargets();
    hud.group.visible = false;
  }
  if (game.phase === 'mini') mini.abort(); // 하던 놀이는 접고, 계속하면 안내판부터
  from.t = performance.now();
  game.pausedFrom = from;
  game.phase = 'paused';
  panel.show({
    followHead: true, // 일시정지 메뉴만 지금 보고 있는 쪽에 뜬다
    title: '일시정지',
    lines: from.phase === 'play' ? ['계속하면 새 목표부터 시작합니다.'] : from.phase === 'mini' ? ['계속하면 처음부터 다시 합니다.'] : ['계속하면 하던 화면으로 돌아갑니다.'],
    buttons: [
      { label: '계속하기', onClick: resumeGame },
      // 부스 놀이(검) 중이면 무기 고르기로 (정면은 그대로)
      ...(mini.active() ? [{ label: '무기 바꾸기', onClick: backToArmory }] : []),
      // 부스: 다음 사람이 헤드셋을 쓰면 그 사람의 정면으로 다시 잡고 무기 고르기부터
      ...(game.booth ? [{ label: '다음 사람', onClick: () => { hush(); panel.hide(); startSession(game.mode, true); } }] : []),
      { label: game.mode === 'vr' ? 'VR 나가기' : '그만하기', onClick: abortToMenu },
    ],
    footerL: game.booth ? '체험 모드는 기록을 남기지 않습니다' : '지금까지 기록은 저장되어 있습니다',
  });
}
function resumeGame() {
  const from = game.pausedFrom;
  game.pausedFrom = null;
  game.phase = from.phase;
  if (from.phase === 'play') {
    panel.hide();
    game.hudNoticeUntil = 0;
    scheduleNextTrial(performance.now() + 400);
    hud.key = '';
  } else if (from.phase === 'mini') {
    mini.showIntro();
  } else if (from.spec) {
    panel.show(from.spec);
  } else {
    panel.hide(); // 무기 고르는 공간처럼 패널이 없던 화면
  }
}

// 중간에 그만두거나 끝났을 때
function abortToMenu() {
  if (game.mode === 'vr' && game.xrSession) { game.xrSession.end(); return; } // onSessionEnd에서 이어짐
  stopGame();
}
function stopGame() {
  if (game.phase === 'play' && game.T) logTrial(game.T, false);
  if (game.sessionId && (log.trials.length || log.rounds.length)) saveSession();
  game.phase = 'idle'; game.mode = null; game.T = null; game.R = null;
  game.subtitle = null; game.gunEquipped = false; game.booth = false;
  mini.stop(); game.weapon = 'gun';
  concept.group.visible = false;
  hush();
  musicStop();
  timers.length = 0;
  fadeTo(0, 1);
  armory.group.visible = false;
  decor.visible = true;
  markerGroup.visible = true;
  panel.hide();
  hud.group.visible = false;
  clearTargets();
  for (const c of controllers) c.userData.reticle.visible = false;
  resetDeskCamera();
  $('help').hidden = true;
  $('menu').hidden = false;
  renderCvs();
  renderHistory();
  renderNextInfo(true);
}

// ============================================================
// 기록
// ============================================================
const r1 = (x) => Math.round(x * 10) / 10;
function logTrial(T, completed, paused = false) {
  const R = game.R;
  log.trials.push({
    session: game.sessionId, participant: S.pid, order: S.order, session_no: game.sessionNo, mode: game.mode,
    fps: (game.xrSession && game.xrSession.frameRate) || '',
    practice: R.practice ? 1 : 0, cond: R.cond, cond_name: COND[R.cond].name,
    hud_dist_m: R.hudDist, target_dist_m: S.target, wave: R.wave, trial: T.n, target_kind: T.kind, command: T.cmd,
    rule: T.rule, rule_detail: T.detail || '',
    target_az_deg: T.specs[0].az, target_el_deg: T.specs[0].el,
    t_in_round_ms: r1(T.tCmd - R.startT), iti_ms: T.iti ?? '',
    read_ms: T.tConfirm ? r1(T.tConfirm - T.tCmd) : '',
    aim_ms: T.tHit ? r1(T.tHit - T.tConfirm) : '',
    total_ms: T.tHit ? r1(T.tHit - T.tCmd) : '',
    wrong_hits: T.wrong, trap_hits: T.trap, misses: T.miss, early_shots: T.early,
    combo_after: R.combo, score_after: R.score, completed: completed ? 1 : 0,
    paused: paused ? 1 : 0,
    // 12/7 추가: 규칙(rule, rule_detail, trap_hits는 위), 지령 형식(sentence/short), 문장 틀, HUD에 보인 글, 글자 크기(시각각 °)
    cmd_style: T.pic ? 'picture' : T.lines ? 'sentence' : 'short', cmd_tpl: T.tpl || '',
    cmd_text: T.lines ? T.lines.join(' / ') : T.cmd, cmd_size_deg: T.pic ? S.picSize : S.cmdSize,
    // 12/8 추가: 지령 확인 방법. button = A/X 버튼(브라우저는 Space). 12/8 잠깐 배포한 판(871ef5c)은 hud_shot(퀘스트 창을 쏴서 확인).
    // early_shots = 지령이 떠 있는 동안 방아쇠를 당긴 수 (12/8부터는 이때도 총이 나간다)
    confirm_by: 'button',
  });
  saveSession();
}
function logRound(R) {
  log.rounds.push({
    session: game.sessionId, participant: S.pid, order: S.order, session_no: game.sessionNo, mode: game.mode,
    cond: R.cond, cond_name: COND[R.cond].name, hud_dist_m: R.hudDist,
    session_waves: R.practice ? 1 : S.sessionWaves, waves: R.wave, goal_per_wave: R.goal, monsters_per_wave: R.monsters, wall_sec: R.wallSec,
    hits: R.hits, wrong_hits: R.wrongs, misses: R.misses,
    score: R.score, max_combo: R.maxCombo, stars: R.stars, eye_fatigue: R.eye, dizziness: R.dizzy,
    pref_comfort: '', pref_play: '', cmd_style: S.cmdStyle, cmd_size_deg: S.cmdStyle === 'picture' ? S.picSize : S.cmdSize,
  });
  saveSession();
}
function saveSession() {
  if (game.booth) return; // 부스 체험은 기기에 기록을 남기지 않는다 (실험 기록·자동 조건 순서와 섞이지 않게)
  lsSet('hudexp.s.' + game.sessionId, JSON.stringify({
    sessionId: game.sessionId, settings: S, mode: game.mode, cond: game.cond, sessionNo: game.sessionNo,
    done: game.phase === 'done', log,
  }));
}
function listSaved() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('hudexp.s.')) { try { out.push(JSON.parse(localStorage.getItem(k))); } catch { /* 무시 */ } }
    }
  } catch { /* 저장소 사용 불가 */ }
  return out.sort((a, b) => b.sessionId.localeCompare(a.sessionId));
}
function toCSV(rows) {
  if (!rows.length) return '';
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))]; // 예전 버전 기록과 열이 달라도 합칠 수 있게
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// 조건별 요약 (연습 제외, 끝낸 시행만)
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const fmt = (x) => (Number.isFinite(x) ? Math.round(x) : '–');
// 참가자 한 명의 세션들을 합친 조건별 요약
function summaryHTML(pid) {
  const sessions = listSaved().filter((x) => x.settings.pid === pid);
  const trials = sessions.flatMap((x) => x.log.trials).filter((t) => !t.practice && t.completed);
  const rounds = sessions.flatMap((x) => x.log.rounds);
  const prefs = sessions.map((x) => x.log.prefs).find(Boolean);
  const rows = ['A', 'B', 'C'].map((c) => {
    const ts = trials.filter((t) => t.cond === c), rd = rounds.filter((r) => r.cond === c);
    return `<tr><td>${c} ${COND[c].label}</td><td>${ts.length}</td>
      <td>${fmt(median(ts.map((t) => t.total_ms).filter((x) => x !== '' && x != null)))}</td>
      <td>${fmt(median(ts.map((t) => t.read_ms)))}</td><td>${fmt(median(ts.map((t) => t.aim_ms)))}</td>
      <td>${ts.reduce((n, t) => n + t.wrong_hits, 0)}</td>
      <td>${rd.length ? rd.map((r) => r.eye_fatigue).join('/') : '–'}</td>
      <td>${rd.length ? rd.map((r) => r.dizziness).join('/') : '–'}</td></tr>`;
  }).join('');
  const pref = prefs ? `<p class="note">가장 편했던 조건: ${prefs.comfort} · 가장 하기 좋았던 조건: ${prefs.play}</p>` : '';
  return `<p class="note"><b>${pid}</b> · 이 기기에 저장된 세션 ${sessions.length}개를 합친 결과</p>
    <table><thead><tr><th>조건</th><th>시행</th><th>왕복 중앙값(ms)</th><th>읽기 중앙값(ms)</th><th>조준 중앙값(ms)</th><th>오답</th><th>눈 피로</th><th>어지러움</th></tr></thead>
    <tbody>${rows}</tbody></table>${pref}`;
}
function renderCvs() {
  const last = listSaved()[0];
  $('resultsCard').hidden = !last;
  if (last) $('summary').innerHTML = summaryHTML(last.settings.pid);
}
// 참가자별로 묶어서 보여 주고, 참가자 전체 CSV(세션 합침)와 세션별 CSV를 내려받는다
function renderHistory() {
  const list = listSaved();
  const box = $('history');
  if (!list.length) { box.textContent = '아직 없음'; return; }
  const pids = [...new Set(list.map((x) => x.settings.pid))];
  box.innerHTML = pids.map((pid) => {
    const ss = list.filter((x) => x.settings.pid === pid);
    return `<div class="hist-item"><div class="meta"><b>${pid}</b> · 세션 ${ss.length}개 (합친 파일)</div>
      <div class="btns"><button class="small" data-pid="${pid}" data-k="trials">시행 CSV</button>
        <button class="small" data-pid="${pid}" data-k="rounds">세션 CSV</button></div></div>` +
      ss.map((x) => `<div class="hist-item" style="padding-left:14px">
        <div class="meta">${x.sessionNo ? x.sessionNo + '번째' : '예전'} 세션 · 조건 ${x.cond || '여러 개'} · ${x.mode === 'vr' ? 'VR' : '브라우저'} · ${x.sessionId}
          · 시행 ${x.log.trials.length}개 · ${x.done ? '완료' : '중단'}</div>
        <div class="btns"><button class="small" data-id="${x.sessionId}" data-k="trials">시행</button>
          <button class="small" data-id="${x.sessionId}" data-k="rounds">세션</button></div></div>`).join('');
  }).join('');
  box.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const pick = (x) => (b.dataset.k === 'trials' ? x.log.trials : x.log.rounds);
    let rows, name;
    if (b.dataset.pid) {
      const ss = list.filter((x) => x.settings.pid === b.dataset.pid).reverse();
      rows = ss.flatMap(pick);
      const prefs = ss.map((x) => x.log.prefs).find(Boolean);
      if (b.dataset.k === 'rounds' && prefs) rows = rows.map((r) => ({ ...r, pref_comfort: prefs.comfort, pref_play: prefs.play }));
      name = `${b.dataset.pid}_${b.dataset.k}_all.csv`;
    } else {
      const x = list.find((y) => y.sessionId === b.dataset.id);
      rows = pick(x);
      name = `${x.settings.pid}_${x.cond || ''}_${b.dataset.k}_${x.sessionId}.csv`;
    }
    if (!rows.length) { $('status').textContent = '내려받을 기록이 없습니다.'; return; }
    download(name, toCSV(rows));
  };
}
// 메뉴: 이 참가자의 다음 세션 안내. 참가자가 바뀌면 첫 세션에만 기초 훈련을 켠다.
function renderNextInfo(setPractice) {
  const pid = $('f_pid').value.trim() || 'P', order = $('f_order').value, cond = $('f_cond').value;
  const plan = planNext(pid, order, cond);
  const doneTxt = plan.done.length ? plan.done.map((x) => x.cond).join(' → ') : '없음';
  const next = plan.auto ? `${plan.no}번째 세션 = 조건 ${plan.cond} (${COND[plan.cond].label})` : '세 조건을 모두 마쳤습니다';
  $('nextInfo').innerHTML = `이 기기에서 <b>${pid}</b>가 마친 세션: ${doneTxt}. 이번은 <b>${cond === 'auto' ? next : `${plan.no}번째 세션 = 조건 ${cond} (직접 고름)`}</b>.`;
  if (setPractice) $('f_practice').checked = plan.done.length === 0;
}

// ============================================================
// 매 프레임
// ============================================================
function hudState(now) {
  const R = game.R, T = game.T;
  const st = { kills: R.waveHits, goal: R.goal, score: R.score, combo: R.combo,
    // 기초 훈련에서만 위쪽 줄에 지금 규칙 이름을 보여 준다 (본 세션에서는 문장을 읽어야만 규칙을 안다)
    wave: R.booth ? `${R.cond} · ${R.hudDist} m`
      : R.practice ? (T && T.lines ? `규칙 · ${RULE_NAME[T.rule]}` : '')
        : R.finalWave ? '마지막 웨이브' : `웨이브 ${R.wave} / ${R.waves}` };
  const fb = game.fb && now < game.fb.until ? game.fb : null;
  if (T) {
    // 그림 지령이면 그림(st.pic은 다시 그릴지 비교하는 이름, st.picImg는 캔버스), 아니면 글자
    const show = (dim) => {
      if (T.pic) { st.pic = T.pic; st.picImg = icons.get(T.pic); st.picPx = picPx(); }
      else { st.cmd = T.lines || T.cmd; st.cmdPx = cmdPx(); }
      if (dim) st.cmdDim = true;
    };
    if (T.state === 'read') { show(false); st.prompt = game.mode === 'vr' ? 'A/X 버튼으로 확인' : 'Space로 확인'; }
    else {
      if (S.keepCmd) show(true);
      st.prompt = game.mode === 'vr' ? '방아쇠로 쏘세요' : '클릭으로 쏘세요';
      st.promptColor = '#f7dfa6';
    }
  }
  if (fb) { st.prompt = fb.text; st.promptColor = fb.color; }
  return st;
}

// ============================================================
// 부스 놀이 (12/8): 검 "박자 베기". 부스 체험 모드의 무기 고르는 공간에서만 열린다 (minigames.js)
// ============================================================
function backToArmory() { hush(); panel.hide(); startSession(game.mode, true); }
const mini = makeMiniGames({
  scene, camera, game, panel, haptic, addFxObj, musicStart, musicStop, pauseKey, beep, sweep, chime, backToArmory,
  audio: () => (actx && noiseBuf ? { actx, noise: noiseHit, tone: toneHit } : null),
  floorY: () => -anchor.pos.y, // 공간 기준(눈 위치)에서 본 바닥 높이
  deskRay: () => {
    if (game.mode !== 'desktop' || !mouse.inside) return null;
    raycaster.setFromCamera(mouse.ndc, camera);
    return raycaster;
  },
});
for (const c of controllers) mini.attach(c, c.userData.grip);

function loop() {
  const now = performance.now();
  if (renderer.xr.isPresenting && renderer.xr.updateCamera) renderer.xr.updateCamera(camera);
  else if (game.mode !== 'vr') camera.rotation.set(-mouse.pitch, -mouse.yaw, 0, 'YXZ');
  scene.updateMatrixWorld();

  if (game.phase === 'starting' && --game.startFrames <= 0) { anchorAll(); showWeapons(); }
  if (game.reanchor && --game.reanchor <= 0) reanchor();
  if (game.phase === 'play' && !game.T && now >= game.nextTrialAt) {
    if (game.R.waveHits >= game.R.goal) waveCleared(now);
    else newTrial(now);
  }
  runTimers(now);
  const sub = game.subtitle && now < game.subtitle.until ? game.subtitle : null;
  if (game.phase === 'play') {
    const st = hudState(now);
    const key = JSON.stringify(st);
    if (key !== hud.key) { hud.key = key; drawHUD(st); }
    // HUD는 지령을 읽는 동안과 웨이브 사이 알림 때만 보인다. 확인 뒤 표적을 찾는 동안(표적을 볼 때 두 겹으로 보이지 않게)과
    // 명중 뒤 다음 지령까지(지령이 뜨기 전에 HUD 거리에 눈을 맞춰 두지 못하게)는 숨긴다.
    const T = game.T;
    hud.group.visible = !S.hideHud || (T ? T.state === 'read' : now < game.hudNoticeUntil);
  } else if (sub) {
    const key = 'sub|' + sub.speaker + '|' + sub.text;
    if (key !== hud.key) { hud.key = key; drawSubtitleHUD(sub); }
    hud.group.visible = true;
  } else if (hud.key.startsWith('sub|')) {
    hud.key = '';
    hud.group.visible = false;
  }
  if (game.mode === 'vr') pollButtons();
  concept.group.visible = game.booth && game.gunEquipped && game.weapon === 'gun' && ['intro', 'play', 'paused'].includes(game.phase);
  if (concept.group.visible) drawConceptPanel();
  updateRays(now);
  mini.update(now);
  updateFx(now);
  updateArmory(now);
  updateOwl(now);
  musicTick();
  updateFade(now);
  panel.animate(now);
  world.update(now);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(loop);

// ============================================================
// 시작 버튼
// ============================================================
const fontsReady = Promise.race([
  Promise.all([
    document.fonts.load('900 150px "Noto Sans KR"'), document.fonts.load('700 48px "Noto Sans KR"'),
    document.fonts.load('500 36px "Noto Sans KR"'), document.fonts.load('900 58px "Noto Serif KR"'),
  ]),
  new Promise((r) => setTimeout(r, 3000)),
]).catch(() => {});

async function enterVR(booth = false) {
  try {
    await fontsReady;
    initAudio();
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    session.addEventListener('end', onSessionEnd);
    await renderer.xr.setSession(session);
    try { renderer.xr.setFoveation(0); } catch { /* 무시 */ }
    try {
      if (session.updateTargetFrameRate && session.supportedFrameRates) {
        const rates = [...session.supportedFrameRates];
        await session.updateTargetFrameRate(rates.includes(90) ? 90 : Math.max(...rates));
      }
    } catch { /* 기본 주사율 사용 */ }
    game.xrSession = session;
    // Quest에서 정면 다시 맞추기(Meta 버튼 길게)를 하면, 다음 프레임의 머리 방향으로 공간 정면을 새로 잡는다
    try { renderer.xr.getReferenceSpace().addEventListener('reset', () => { game.reanchor = 2; }); } catch { /* 지원 안 함 */ }
    startSession('vr', booth);
  } catch (e) {
    $('status').textContent = 'VR 시작 실패: ' + e.message;
  }
}
function reanchor() {
  game.reanchor = 0;
  if (!game.mode || game.phase === 'starting') return;
  anchorAll();
  if (panel.mesh.visible) placePanel(panel.spec && panel.spec.followHead);
  if (owl.shown) placeOwl();
}
function onSessionEnd() {
  game.xrSession = null;
  stopGame();
}

$('btnVR').onclick = () => enterVR(false);
$('btnDesk').onclick = async () => { await fontsReady; initAudio(); startSession('desktop'); };
$('btnBoothVR').onclick = () => enterVR(true);
$('btnBoothDesk').onclick = async () => { await fontsReady; initAudio(); startSession('desktop', true); };

(async () => {
  fillForm();
  renderNextInfo(false);
  $('f_pid').addEventListener('input', () => renderNextInfo(true));
  $('f_order').addEventListener('change', () => renderNextInfo(false));
  $('f_cond').addEventListener('change', () => renderNextInfo(false));
  renderCvs();
  renderHistory();
  anchorAll();
  prewarmTargets();
  buildIcons();
  $('btnDesk').disabled = false;
  $('btnBoothDesk').disabled = false;
  let ok = false;
  try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { ok = false; }
  $('btnVR').disabled = !ok;
  $('btnBoothVR').disabled = !ok;
  $('status').textContent = ok
    ? 'VR 준비됨. 헤드셋을 쓰고 VR로 시작을 누르세요.'
    : (window.isSecureContext ? '이 브라우저에서는 VR을 쓸 수 없습니다. Quest 브라우저에서 여세요.' : 'VR은 HTTPS 주소에서만 됩니다.');
})();

// 테스트용: 주소에 ?debug 가 있을 때만 정답 자동 사격 도우미를 연다
if (location.search.includes('debug')) {
  window.__dbg = {
    game, log: () => log, tick: () => loop(), click: (i) => panel.click(i), panelTitle: () => panel.spec && panel.spec.title,
    // 그리기 부담: 그리기 호출 수와 삼각형 수 (마지막 프레임)
    load: () => { loop(); const r = renderer.info.render; return { calls: r.calls, tris: r.triangles }; },
    // 손에 쥔 검을 눈앞에 띄운다: 쥐는 자리(손바닥 가운데)를 빨간 점으로, 주먹 자리를 파란 상자로,
    // 칼날이 위로 서게 옆에서 본 모습 (브라우저 확인용)
    swordPreview(on = true, yawDeg = 90) {
      if (window.__sp) { camera.remove(window.__sp); window.__sp = null; }
      if (!on) return;
      const g = new THREE.Group(), h = makeHeldSword();
      h.visible = true; h.rotation.x = Math.PI / 2; // 쥐는 자리의 −Z(칼날)를 위로
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2020, depthTest: false }));
      palm.renderOrder = 999;
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0x3399ff, wireframe: true }));
      g.add(h, palm, fist);
      g.rotation.y = yawDeg * DEG;
      g.position.set(0, -0.35, -1.5);
      camera.add(g); window.__sp = g;
    },
    // 손에 드는 권총을 눈앞에 띄워 모양을 본다 (브라우저 확인용)
    gunPreview(on = true) {
      if (window.__gp) { camera.remove(window.__gp); window.__gp = null; }
      if (!on) return;
      const g = makeGun(); g.position.set(0.12, -0.12, -0.45); g.rotation.y = 0.5;
      camera.add(g); window.__gp = g;
    },
    look: (yawDeg, pitchDeg = 0) => { mouse.yaw = yawDeg * DEG; mouse.pitch = pitchDeg * DEG; },
    // 그 방향을 보고 화면 가운데를 쏜다 (브라우저 확인용)
    fireAt(yawDeg, pitchDeg = 0) {
      mouse.yaw = yawDeg * DEG; mouse.pitch = pitchDeg * DEG; loop();
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const res = castScene(raycaster);
      onShoot(raycaster, null);
      return res && res.kind;
    },
    // 그 방향으로 쏘면 탄환이 무엇에 닿는지 (소품·깃발·기둥·울타리·나무·땅)
    worldAt(yawDeg, pitchDeg = 0) {
      mouse.yaw = yawDeg * DEG; mouse.pitch = pitchDeg * DEG; loop();
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const w = shootables.cast(raycaster, true);
      return w && { type: w.type, dist: +w.dist.toFixed(2) };
    },
    hudWorld: () =>hud.mesh.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(3)),
    hudVisible: () => hud.group.visible,
    // 지금 지령 (핵심 말, HUD 두 줄, 문장 틀)과 HUD 캔버스를 화면에 크게 띄우기
    cmd: () => game.T && { key: game.T.cmd, rule: game.T.rule, detail: game.T.detail, lines: game.T.lines, tpl: game.T.tpl, pic: game.T.pic, px: game.T.pic ? picPx() : cmdPx() },
    icons: () => [...icons.keys()],
    // 몬스터 s번(색 0)을 동작의 0, 0.1, …, 0.9 지점에서 찍어 늘어놓는다 (ICON_POSE 고르기용)
    poseSheet(s = 1, on = true) {
      document.getElementById('iconSheet')?.remove();
      if (!on) return;
      const d = document.createElement('div'); d.id = 'iconSheet';
      Object.assign(d.style, { position: 'fixed', inset: '0', zIndex: 60, background: '#2a2f38', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px', padding: '8px', color: '#fff', font: '14px sans-serif' });
      const camr = iconCamera();
      try {
        for (let i = 0; i < 10; i++) {
          const cv = snapMonster(camr, pooledModel('monster', s, 0), i / 10);
          const w = document.createElement('div'); w.textContent = (i / 10).toFixed(1);
          cv.style.width = '100%'; w.appendChild(cv); d.appendChild(w);
        }
      } finally { camr.done(); }
      document.body.appendChild(d);
    },
    // 표적 그림 32개를 화면에 늘어놓아 본다 (확인용)
    iconSheet(on = true) {
      document.getElementById('iconSheet')?.remove();
      if (!on) return;
      const d = document.createElement('div'); d.id = 'iconSheet';
      Object.assign(d.style, { position: 'fixed', inset: '0', zIndex: 60, background: '#2a2f38', display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '4px', padding: '8px' });
      for (const cv of icons.values()) { const c2 = document.createElement('canvas'); c2.width = c2.height = ICON_PX; c2.getContext('2d').drawImage(cv, 0, 0); c2.style.width = '100%'; d.appendChild(c2); }
      document.body.appendChild(d);
    },
    // 규칙 검사용: 시행 하나를 만들어 보기 (표적·지령), 웨이브 규칙 순서표
    gen: (rule, kind = 'symbol', n = S.nTargets) => genTrial(rule, kind, n),
    deck: (n = S.stageKills, practice = false) => makeDeck(n, practice),
    names: { COLORS: COLORS.map((c) => c.word), SHAPES: SHAPES.map((s) => s.word), MONSTERS: MONSTERS.map((m) => m.word) },
    hudView(on = true) {
      const cv = hud.tex.image;
      if (!on) { cv.remove(); return; }
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: '100vw', height: 'auto', zIndex: 50, background: '#222' });
      document.body.appendChild(cv);
    },
    // 부스 체험 모드: 거리 바꾸기, 설명판 상태와 위치
    booth: (step, to) => boothSwitch(step, to),
    concept: () => ({ visible: concept.group.visible, spec: conceptSpec(),
      pos: concept.mesh.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)) }),
    saved: () => listSaved().length,
    // 설명판 그림을 화면 위에 크게 띄워 본다 (브라우저 확인용)
    conceptView(on = true) {
      const cv = concept.tex.image;
      if (!on) { cv.remove(); return; }
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: '100vw', height: 'auto', zIndex: 50, background: '#222' });
      document.body.appendChild(cv);
    },
    anchor: () => ({ pos: anchor.pos.toArray(), yaw: anchor.yaw / DEG }),
    pickWeapon: (i) => chooseWeapon(armory.items[i]),
    armory: () => armory.items.map((it) => ({ label: it.label, locked: it.locked })),
    // 부스 놀이 (검): 상태·열매·바로 끝내기, 자동 베기(miniObj.debugAuto), 마우스 위치(화면 비율 -1~1)
    mini: mini.dbg, miniObj: mini,
    mouseAt: (x, y) => { mouse.ndc.set(x, y); mouse.inside = true; },
    // 그 세계 좌표를 가리키는 화면 위치 (마우스 ndc)
    ndcOf: (v) => { const p = v.clone().project(camera); return [p.x, p.y]; },
    owl: () => ({ shown: owl.shown, vis: owl.group.visible, bubble: owl.bubble.mesh.visible, talkLeft: owl.talkUntil - performance.now() }),
    // 모든 몬스터(또는 과녁)를 한 번에 늘어놓아 모양을 확인한다
    showcase(kind = 'monster') {
      clearTargets();
      for (let s = 0; s < 4; s++) for (let c = 0; c < 2; c++) {
        const slot = SLOTS[c * 5 + s];
        makeTarget({ c: (s + c * 2) % 4, s, az: slot.az, el: slot.el, correct: false }, kind);
      }
    },
    hitCorrect() {
      const g = targetGroup.children.find((x) => x.userData.spec && x.userData.spec.correct);
      if (g) shoot({ kind: 'target', obj: g });
      return !!g;
    },
  };
}
