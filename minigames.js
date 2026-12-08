// 부스 체험용 놀이 (12/8): 검 "박자 베기" = 교관이 박자에 맞춰 던지는 열매를 고리에 닿을 때 벤다.
// 부스 체험 모드의 무기 고르는 공간에서 검을 고르면 시작한다. 실험(본 세션)에서는 검이 잠겨 있고, 기록도 남기지 않는다.
// 좌표: group은 세션을 시작할 때 잡은 눈 위치·정면에 놓인다 (group 안에서 y = 0이 눈높이, −Z가 정면).
import * as THREE from 'three';
import { TX, FONT, SERIF, canvasTex, goldText, makeOwl, makeBubble, makeDisplayWeapon, makeBurst, makeFloatText } from './art.js';

const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, -1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
// 점 p와 선분 ab 사이 거리
function distSeg(p, a, b) {
  _a.subVectors(b, a);
  const l2 = _a.lengthSq();
  const t = l2 ? Math.max(0, Math.min(1, _b.subVectors(p, a).dot(_a) / l2)) : 0;
  return _c.copy(a).addScaledVector(_a, t).distanceTo(p);
}
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const additive = (o = {}) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...o });

// 손에 드는 검. VR에서는 컨트롤러의 쥐는 자리(grip space)에 붙인다: 원점이 손바닥 가운데, −Z가 주먹 쥔 손의
// 엄지 쪽으로 손잡이를 따라 나가는 방향, X가 손바닥에 수직이다. 그래서 칼날은 주먹 위로 뻗고(−Z),
// 칼의 넓은 면은 손바닥과 나란하다(두께 방향 = X). 손바닥 가운데가 날밑 바로 아래(PALM)에 오게 쥔다.
// (12/8 처음 판은 조준선 방향(target ray)에 붙여서 검이 앞으로 누워 있었다)
const SWORD_TOTAL = 1.07; // 검 전체 길이 (m)
const HILT = 0.28 * SWORD_TOTAL; // 손잡이 끝 → 날밑 아래 (KayKit 검 모델의 비율, 손잡이 + 둥근 끝)
const PALM = 0.06; // 손바닥 가운데 → 날밑 아래: 검지가 날밑에 닿을 듯 말 듯
export const SWORD_LEN = SWORD_TOTAL - HILT + PALM; // 손바닥 → 칼끝 (m), 약 0.83
export function makeHeldSword() {
  const holder = new THREE.Group(), pivot = new THREE.Group();
  const m = makeDisplayWeapon('sword'); // 세워진 모델, 가장 긴 변 0.74 m, 가운데가 원점, 넓은 면이 +Z를 봄
  const len = SWORD_TOTAL;
  const s = len / 0.74;
  m.scale.set(s * 0.62, s, s * 0.8); // 길이만 늘이고 폭은 좁게 (전시용 검은 폭이 넓다)
  m.rotation.x = -Math.PI / 2; // 칼끝 → −Z (이때 폭은 X, 두께는 Y)
  m.position.z = len / 2 - SWORD_LEN; // 칼끝이 손바닥에서 −Z로 SWORD_LEN, 손잡이 끝은 주먹 아래로 나온다
  pivot.rotation.z = Math.PI / 2; // 폭 → Y, 두께 → X (넓은 면이 손바닥과 나란하게)
  pivot.add(m);
  holder.add(pivot);
  holder.visible = false;
  return holder;
}

// 점수판 (공중에 뜬 글자): 제목 + 두 줄
function makeBoard() {
  const W = 1024, H = 256;
  const { ctx, tex } = canvasTex(W, H);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  let key = '';
  const draw = (title, l1, l2) => {
    const k = title + '|' + l1 + '|' + l2;
    if (k === key) return;
    key = k;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(16,12,24,0.55)';
    ctx.beginPath(); ctx.roundRect(8, 8, W - 16, H - 16, 40); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(230,195,106,0.7)'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    goldText(ctx, title, W / 2, 70, 66, SERIF, 900);
    ctx.font = `800 50px ${FONT}`; ctx.fillStyle = '#fff6e0'; ctx.fillText(l1, W / 2, 148);
    ctx.font = `600 38px ${FONT}`; ctx.fillStyle = '#e6d3a8'; ctx.fillText(l2, W / 2, 208);
    tex.needsUpdate = true;
  };
  return { mesh, draw };
}

// ============================================================
// ctx: main.js가 넘겨주는 것
//   scene, camera, game, panel, haptic, addFxObj, musicStart, musicStop, pauseKey(), beep, sweep, chime,
//   audio() → { actx, noise: (type, f0, f1, dur, vol, pan, delay, q) => void, tone: (type, f0, f1, dur, vol, pan, delay) => void } 또는 null,
//   floorY(), deskRay() → Raycaster | null (브라우저 마우스), backToArmory()
//   (컨트롤러는 M.attach(controller, grip)으로 하나씩 붙인다)
// ============================================================
export function makeMiniGames(ctx) {
  const group = new THREE.Group();
  group.visible = false;
  ctx.scene.add(group);
  const M = { group, active: () => M.on, on: false, state: 'off', debugAuto: false };

  // 손에 드는 검: 컨트롤러마다 쥐는 자리(grip)에 하나, 브라우저는 화면 오른쪽 아래에서 마우스 쪽으로
  const held = new Map(); // controller(조준선·버튼) → { sword, grip }
  M.attach = (c, grip) => { const sword = makeHeldSword(); grip.add(sword); held.set(c, { sword, grip }); };
  const desk = makeHeldSword();
  ctx.scene.add(desk);
  M.showHeld = (c, on) => { const h = held.get(c); if (h) h.sword.visible = on; };

  // 검술 교관 부엉이: 정면 4 m 그루터기 위
  const owlG = new THREE.Group();
  const owl = makeOwl();
  owl.root.scale.setScalar(2.6);
  const owlSword = makeDisplayWeapon('sword');
  owlSword.scale.setScalar(0.55); owlSword.position.set(0.34, 0.05, 0.08); owlSword.rotation.z = -0.5;
  owl.body.add(owlSword);
  const bubble = makeBubble();
  bubble.mesh.scale.setScalar(2.4); bubble.mesh.position.set(0, 1.62, 0); // 안내판(1.5 m 앞) 위로 보이게 높이 띄운다
  bubble.mesh.visible = false;
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1, 14), new THREE.MeshLambertMaterial({ color: 0x6b4a2c }));
  owlG.add(owl.root, bubble.mesh, stump);
  owlG.position.set(0, -0.42, -4.0);
  group.add(owlG);
  let owlTalkUntil = 0, owlThrowT = -1e9;
  function owlSay(text, ms = 3200) { bubble.draw('검술 교관 부엉', text); bubble.mesh.visible = true; owlTalkUntil = performance.now() + ms; }
  function placeStump() {
    const fy = ctx.floorY() + 0.42; // 그루터기: 바닥에서 부엉이 발밑까지 (owlG 좌표)
    const top = -0.33;
    stump.scale.y = Math.max(0.1, top - fy); stump.position.y = (top + fy) / 2;
  }
  function updateOwl(now) {
    const talking = now < owlTalkUntil;
    if (!talking && bubble.mesh.visible) bubble.mesh.visible = false;
    owl.body.position.y = Math.sin(now * 0.0025) * 0.02 + (talking ? Math.abs(Math.sin(now * 0.018)) * 0.012 : 0);
    owl.body.rotation.z = Math.sin(now * 0.0017) * 0.06;
    const th = Math.max(0, 1 - (now - owlThrowT) / 260); // 던질 때 날개를 크게
    const flap = th > 0 ? 0.4 + 1.1 * Math.sin(th * Math.PI) : talking ? 0.25 + 0.35 * Math.abs(Math.sin(now * 0.012)) : 0.1 + 0.08 * Math.sin(now * 0.004);
    owl.wings[0].rotation.z = -flap; owl.wings[1].rotation.z = flap;
  }

  const board = makeBoard();
  board.mesh.position.set(0, 0.85, -3.6);
  group.add(board.mesh);

  // 안내판·결과판
  function setPhase(p) { ctx.game.phase = p; }
  M.start = () => {
    M.stop();
    M.on = true;
    group.visible = true;
    placeStump();
    M.showIntro();
  };
  M.showIntro = () => {
    clearRound();
    setPhase('miniIntro');
    board.mesh.visible = false;
    owlSay('박자에 맞춰 던질 테니, 고리에 닿을 때 베어라!', 4000);
    ctx.panel.show({
      kicker: '검술 훈련', title: '박자 베기',
      lines: [
        '교관이 박자에 맞춰 열매를 던진다.',
        '열매가 빛나는 고리에 닿을 때 검을 휘둘러라!',
        '박자가 정확할수록 점수가 높다. 양손 모두 검!',
        `그만하기·다른 무기: ${ctx.pauseKey()}`,
      ],
      buttons: [{ label: '시작', onClick: startRound }],
    });
  };
  function startRound() {
    ctx.panel.hide();
    bubble.mesh.visible = false; owlTalkUntil = 0;
    setPhase('mini');
    swordStart();
  }
  function showResult(title, lines, owlLine) {
    setPhase('miniDone');
    owlSay(owlLine, 4000);
    ctx.panel.show({
      kicker: '검술 훈련', title, lines,
      buttons: [{ label: '다시 하기', onClick: () => M.showIntro() }, { label: '무기 바꾸기', onClick: () => ctx.backToArmory() }],
      footerL: '체험 모드는 기록을 남기지 않습니다',
    });
  }
  function clearRound() {
    for (const f of fruits) { group.remove(f.mesh, f.ring); f.ring.material.dispose(); }
    fruits.length = 0;
    for (const h of halves) group.remove(h.obj);
    halves.length = 0;
    M.state = 'off';
  }
  // 일시정지·나가기: 하던 판을 접는다 (계속하면 안내판부터). 판 동안 멈췄던 배경 음악을 다시 튼다
  M.abort = () => { if (M.on) { clearRound(); ctx.musicStart(); } };
  M.stop = () => {
    if (!M.on) return;
    M.abort();
    ctx.panel.hide();
    group.visible = false; bubble.mesh.visible = false;
    for (const h of held.values()) h.sword.visible = false;
    desk.visible = false;
    M.on = false;
  };

  // ============================================================
  // 박자 베기
  // BPM 100, 교관이 던진 열매는 2박 뒤 플레이어 앞 고리(약 1.1 m)에 닿는다. 닿는 순간과 벤 순간의 차이로 점수를 매긴다.
  // ============================================================
  const BPM = 100, BEAT = 60 / BPM, FLIGHT = 2 * BEAT, GRAV = 4; // 열매는 조금 둥실 날아온다 (중력 4 m/s²)
  const FR = 0.085; // 열매 반지름
  // 고리 가운데 (눈높이 아래 0.2 m, 앞 1.1 m). 앞 1.1 m는 주먹 위로 선 검의 칼날 가운데가 팔을 뻗어 휘두를 때 지나는 거리.
  // (처음엔 앞 0.68 m: 검이 앞으로 누워 있던 판에 맞춘 거리라, 검을 세우고 나니 열매가 고리에 오기 전에 베게 돼 '좋아'만 나왔다)
  const ARRIVE = new THREE.Vector3(0, -0.2, -1.1);
  const FRUITS = [
    { name: '사과', skin: 0xe8423a, flesh: 0xfff1c9, juice: 0xff6a5a },
    { name: '오렌지', skin: 0xff9a1f, flesh: 0xffc35c, juice: 0xffb347 },
    { name: '자두', skin: 0x8e4bd6, flesh: 0xe0c2ff, juice: 0xc77dff },
    { name: '풋사과', skin: 0x7bd23a, flesh: 0xf4ffd0, juice: 0xb8f26a },
  ];
  const GOLD = { name: '황금 열매', skin: 0xffd84a, flesh: 0xfff3b0, juice: 0xffe680, gold: true };
  const G = {
    fruit: new THREE.SphereGeometry(FR, 18, 14),
    stem: new THREE.CylinderGeometry(0.006, 0.008, 0.04, 6),
    leaf: new THREE.SphereGeometry(0.03, 8, 6),
    hemi: new THREE.SphereGeometry(FR, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), // 위쪽 반구 (잘린 면은 y = 0)
    cap: new THREE.CircleGeometry(FR * 0.97, 20).rotateX(Math.PI / 2),      // 잘린 면 (아래 −Y를 봄)
    ring: new THREE.RingGeometry(FR * 1.25, FR * 1.45, 40),
  };
  const matCache = new Map();
  const mat = (hex, o = {}) => {
    const k = hex + JSON.stringify(o);
    if (!matCache.has(k)) matCache.set(k, o.shiny ? new THREE.MeshPhongMaterial({ color: hex, shininess: 90, emissive: 0x4a3000 }) : new THREE.MeshLambertMaterial({ color: hex, side: o.side || THREE.FrontSide }));
    return matCache.get(k);
  };
  const stemMat = new THREE.MeshLambertMaterial({ color: 0x5a3a1c }), leafMat = new THREE.MeshLambertMaterial({ color: 0x3f9a3a });
  function makeFruitMesh(F) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(G.fruit, mat(F.skin, { shiny: !!F.gold })));
    const stem = new THREE.Mesh(G.stem, stemMat); stem.position.y = FR + 0.012; g.add(stem);
    const leaf = new THREE.Mesh(G.leaf, leafMat); leaf.scale.set(1, 0.3, 0.55); leaf.position.set(0.022, FR + 0.02, 0); leaf.rotation.z = -0.5; g.add(leaf);
    if (F.gold) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: TX.dot, color: 0xffe07a, opacity: 0.7 })));
      glow.scale.setScalar(FR * 5); g.add(glow);
    }
    return g;
  }
  const fruits = [], halves = [];
  const sw = { t0: 0, a0: 0, sched: 0, endBeat: 0, score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, ok: 0, miss: 0, total: 0, prev: new Map() };
  const PENTA = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
  const CHORDS = [57, 53, 48, 55]; // A F C G (베이스, 박마다)

  // 열매 배치: 1부 2박마다 하나 → 2부 매 박 → 3부 양쪽 두 개 + 사이 박에 하나 → 마지막 황금 열매
  function makePattern() {
    const out = [];
    const xs = [-0.26, 0, 0.26], ys = [-0.1, 0.06];
    let lastX = 9;
    const note = (beat, x) => {
      if (x === undefined) { do { x = pick(xs); } while (x === lastX); lastX = x; }
      return { beat, x, y: pick(ys), F: pick(FRUITS) };
    };
    let b = 4 + 2; // 4박 세고 나서 던지기 시작 (닿는 박)
    for (let i = 0; i < 8; i++) { out.push(note(b)); b += 2; }
    for (let i = 0; i < 12; i++) { out.push(note(b)); b += 1; }
    b += 1;
    for (let i = 0; i < 6; i++) { out.push(note(b, -0.24), note(b, 0.24), note(b + 1)); b += 2; }
    b += 1;
    out.push({ beat: b, x: 0, y: 0, F: GOLD });
    return out;
  }
  let pattern = [];
  function swordStart() {
    ctx.musicStop();
    pattern = makePattern();
    const now = performance.now(), au = ctx.audio();
    Object.assign(sw, { t0: now + 600, a0: au ? au.actx.currentTime + 0.6 : 0, sched: 0, score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, ok: 0, miss: 0, total: pattern.length });
    sw.endBeat = pattern[pattern.length - 1].beat + 3;
    sw.prev.clear();
    fruits.length = 0;
    M.state = 'sword';
    board.mesh.visible = true;
  }
  const beatMs = (b) => sw.t0 + b * BEAT * 1000;
  // 박자 소리: 미리 0.25초 앞까지 오디오 시계로 예약한다 (킥 매 박, 스네어 2·4박, 하이햇 반 박, 베이스)
  function scheduleBeats() {
    const au = ctx.audio();
    if (!au) return;
    const t = au.actx.currentTime;
    while (sw.sched <= sw.endBeat && sw.a0 + sw.sched * BEAT < t + 0.25) {
      const b = sw.sched, at = sw.a0 + b * BEAT, d = Math.max(0, at - t);
      if (b < 4) { // 세기: 딱 딱 딱 딱
        au.tone('square', b === 3 ? 1760 : 1320, b === 3 ? 1760 : 1320, 0.05, 0.05, 0, d);
      } else {
        au.tone('sine', 150, 45, 0.16, 0.45, 0, d);                         // 킥
        if (b % 2 === 1) au.noise('bandpass', 1800, 900, 0.12, 0.22, 0, d, 0.8); // 스네어
        au.noise('highpass', 8000, 7000, 0.035, 0.05, 0, d + BEAT / 2);      // 하이햇 (엇박)
        const root = CHORDS[Math.floor((b - 4) / 4) % 4];
        au.tone('triangle', mtof(root - 12), mtof(root - 12), BEAT * 0.9, 0.12, 0, d);
      }
      sw.sched++;
    }
  }
  function throwFruit(n, now) {
    const side = n.x < 0 ? -1 : n.x > 0 ? 1 : (Math.random() < 0.5 ? -1 : 1);
    const S = owlG.position.clone().add(new THREE.Vector3(side * 0.3, 0.08, 0.2));
    const P = ARRIVE.clone().add(new THREE.Vector3(n.x, n.y, 0));
    const g = new THREE.Vector3(0, -GRAV, 0);
    const Vel = P.clone().sub(S).addScaledVector(g, -0.5 * FLIGHT * FLIGHT).divideScalar(FLIGHT);
    const mesh = makeFruitMesh(n.F);
    mesh.position.copy(S);
    group.add(mesh);
    const ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial(additive({ color: n.F.juice, opacity: 0, side: THREE.DoubleSide })));
    ring.position.copy(P); ring.visible = false;
    group.add(ring);
    fruits.push({ n, F: n.F, S, P, Vel, g, mesh, ring, tThrow: now, tArrive: beatMs(n.beat), spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, 0), state: 'fly' });
    owlThrowT = now;
    ctx.sweep('sine', 420, 760, 0.12, 0.03);
  }
  const fruitPos = (f, now, out) => {
    const tau = (now - f.tThrow) / 1000;
    return out.copy(f.S).addScaledVector(f.Vel, tau).addScaledVector(f.g, 0.5 * tau * tau);
  };
  // 칼날: 손바닥(쥐는 자리)에서 칼날 방향으로 0.1 m ~ 칼끝 (group 좌표). 손에 든 검 모델과 같은 자리
  const blades = []; // { key, base, tip, ctrl }
  function readBlades() {
    blades.length = 0;
    if (ctx.game.mode === 'vr') {
      for (const [c, h] of held) {
        if (!c.visible || !h.grip.visible) continue; // 손 추적이거나 쥐는 자리를 못 잡은 프레임
        const m = h.grip.matrixWorld;
        const o = new THREE.Vector3().setFromMatrixPosition(m);
        const d = FWD.clone().transformDirection(m);
        blades.push({ key: c, ctrl: c, base: group.worldToLocal(o.clone().addScaledVector(d, 0.1)), tip: group.worldToLocal(o.addScaledVector(d, SWORD_LEN)) });
      }
    } else if (desk.visible) {
      const b0 = desk.position.clone(), d = FWD.clone().applyQuaternion(desk.quaternion);
      blades.push({ key: 'desk', ctrl: null, base: group.worldToLocal(b0.clone().addScaledVector(d, 0.1)), tip: group.worldToLocal(b0.addScaledVector(d, SWORD_LEN)) });
    }
  }
  const _sb = new THREE.Vector3(), _st = new THREE.Vector3();
  function swordUpdate(now, dt) {
    scheduleBeats();
    // 던지기: 닿는 박보다 2박 앞
    for (const n of pattern) {
      if (!n.thrown && now >= beatMs(n.beat) - FLIGHT * 1000) { n.thrown = true; throwFruit(n, now); }
    }
    readBlades();
    for (const f of fruits) {
      if (f.state !== 'fly') continue;
      fruitPos(f, now, f.mesh.position);
      f.mesh.rotation.x += f.spin.x * dt; f.mesh.rotation.y += f.spin.y * dt;
      // 고리: 마지막 한 박 동안 줄어들며 나타난다
      const left = (f.tArrive - now) / (BEAT * 1000);
      f.ring.visible = left < 1 && left > -0.25;
      if (f.ring.visible) {
        f.ring.scale.setScalar(1 + 1.6 * Math.max(0, left));
        f.ring.material.opacity = left > 0 ? 0.25 + 0.6 * (1 - left) : 0.85;
      }
      // 베기: 칼날이 지난 프레임에서 지금까지 쓸고 간 자리에 열매가 있고, 칼끝이 충분히 빠를 때
      if (now > f.tArrive - 700) {
        for (const bl of blades) {
          const pv = sw.prev.get(bl.key);
          if (!pv) continue;
          const speed = bl.tip.distanceTo(pv.tip) / Math.max(dt, 1e-3);
          if (speed < 1.0 && !M.debugAuto) continue;
          let hit = false;
          for (let s = 0; s <= 4 && !hit; s++) {
            _sb.lerpVectors(pv.base, bl.base, s / 4); _st.lerpVectors(pv.tip, bl.tip, s / 4);
            if (distSeg(f.mesh.position, _sb, _st) < FR + 0.035) hit = true;
          }
          if (hit) { slice(f, now, bl, pv); break; }
        }
        if (M.debugAuto && f.state === 'fly' && now >= f.tArrive) slice(f, now, null, null);
      }
      // 놓침: 닿는 박을 0.26초 넘겼는데 못 벰
      if (f.state === 'fly' && now > f.tArrive + 260) {
        f.state = 'missed'; f.ring.visible = false;
        sw.miss++; sw.combo = 0;
        ctx.beep(180, 0.12, 'triangle', 0.05);
      }
    }
    for (const bl of blades) sw.prev.set(bl.key, { base: bl.base.clone(), tip: bl.tip.clone() });
    // 놓친 열매는 계속 날아가다 사라진다
    for (let i = fruits.length - 1; i >= 0; i--) {
      const f = fruits[i];
      if (f.state === 'missed') {
        fruitPos(f, now, f.mesh.position);
        if (now > f.tArrive + 1400) { group.remove(f.mesh, f.ring); f.ring.material.dispose(); fruits.splice(i, 1); }
      } else if (f.state === 'sliced') { group.remove(f.mesh, f.ring); f.ring.material.dispose(); fruits.splice(i, 1); }
    }
    updateHalves(now, dt);
    const accTxt = `완벽 ${sw.perfect} · 좋아 ${sw.good} · 베기 ${sw.ok} · 놓침 ${sw.miss}`;
    board.draw('박자 베기', `점수 ${sw.score.toLocaleString()}  ·  콤보 ${sw.combo}`, accTxt);
    if (now > beatMs(sw.endBeat) && !fruits.some((f) => f.state === 'fly')) swordEnd();
  }
  function slice(f, now, bl, pv) {
    f.state = 'sliced';
    const err = Math.abs(now - f.tArrive);
    const [label, pts] = err <= 90 ? ['완벽!', 300] : err <= 180 ? ['좋아!', 200] : ['베기', 100];
    if (pts === 300) sw.perfect++; else if (pts === 200) sw.good++; else sw.ok++;
    sw.combo++; sw.maxCombo = Math.max(sw.maxCombo, sw.combo);
    const gain = Math.round(pts * (f.F.gold ? 3 : 1) * (1 + Math.min(sw.combo, 20) * 0.05));
    sw.score += gain;
    // 잘린 면: 칼날 방향과 휘두른 방향에 수직
    const bladeDir = bl ? bl.tip.clone().sub(bl.base).normalize() : new THREE.Vector3(1, 0, 0);
    const swing = bl && pv ? bl.tip.clone().sub(pv.tip) : new THREE.Vector3(0, -1, 0);
    const n = bladeDir.clone().cross(swing);
    if (n.lengthSq() < 1e-8) n.set(1, 0, 0);
    n.normalize();
    const sv = swing.lengthSq() > 1e-8 ? swing.clone().normalize() : new THREE.Vector3(0, -1, 0);
    const tau = (now - f.tThrow) / 1000;
    const vel = f.Vel.clone().addScaledVector(f.g, tau).multiplyScalar(0.25).addScaledVector(sv, 0.7);
    for (const sgn of [1, -1]) {
      const h = new THREE.Group();
      h.add(new THREE.Mesh(G.hemi, mat(f.F.skin, { shiny: !!f.F.gold })), new THREE.Mesh(G.cap, mat(f.F.flesh, { side: THREE.DoubleSide })));
      h.position.copy(f.mesh.position);
      h.quaternion.setFromUnitVectors(UP, n.clone().multiplyScalar(sgn));
      group.add(h);
      halves.push({ obj: h, v: vel.clone().addScaledVector(n, sgn * 0.9), w: new THREE.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4), t0: now });
    }
    const wp = group.localToWorld(f.mesh.position.clone());
    ctx.addFxObj(makeBurst(wp, f.F.juice, 0.07, now));
    ctx.addFxObj(makeFloatText(`${label} +${gain}`, wp.clone().setY(wp.y + 0.1), 0.06, now));
    // 소리: 휙 + 콤보가 쌓일수록 올라가는 음
    const au = ctx.audio();
    if (au) {
      au.noise('bandpass', 2600, 800, 0.14, 0.25, 0, 0, 1.2);
      const m = PENTA[(sw.combo - 1) % PENTA.length];
      ctx.beep(mtof(m + 12), 0.25, 'triangle', pts === 300 ? 0.09 : 0.06);
      if (f.F.gold) ctx.chime([1047, 1319, 1568, 2093], 0.06, 0.08, 0.4);
    }
    if (bl && bl.ctrl) ctx.haptic(bl.ctrl, pts === 300 ? 0.9 : 0.6, 45);
  }
  function updateHalves(now, dt) {
    for (let i = halves.length - 1; i >= 0; i--) {
      const h = halves[i], age = (now - h.t0) / 1000;
      h.v.y -= 9.8 * dt;
      h.obj.position.addScaledVector(h.v, dt);
      h.obj.rotation.x += h.w.x * dt; h.obj.rotation.y += h.w.y * dt; h.obj.rotation.z += h.w.z * dt;
      if (age > 0.7) h.obj.scale.setScalar(Math.max(0.001, 1 - (age - 0.7) / 0.35));
      if (age > 1.05) { group.remove(h.obj); halves.splice(i, 1); }
    }
  }
  function swordEnd() {
    M.state = 'off';
    board.mesh.visible = false;
    ctx.musicStart();
    const hitN = sw.perfect + sw.good + sw.ok, acc = sw.total ? hitN / sw.total : 0;
    const grade = acc >= 0.9 && sw.perfect >= sw.total * 0.5 ? 'S' : acc >= 0.8 ? 'A' : acc >= 0.6 ? 'B' : 'C';
    ctx.chime([784, 1047, 1319], 0.08, 0.1, 0.4);
    showResult(`박자 베기 ${grade}등급`, [
      `점수 ${sw.score.toLocaleString()} · 최대 콤보 ${sw.maxCombo}`,
      `완벽 ${sw.perfect} · 좋아 ${sw.good} · 베기 ${sw.ok} · 놓침 ${sw.miss} (열매 ${sw.total}개)`,
    ], grade === 'S' ? '완벽한 검술이야! 박자가 몸에 배었군!' : grade === 'A' ? '좋은 박자감이야! 조금만 더!' : '괜찮아, 다시 한 번 해 볼까?');
  }
  // 검을 휘두르는 중에는 조준선을 감춘다 (main.js updateRays에서 씀)
  M.hideRay = () => M.state === 'sword';

  // 브라우저: 화면 오른쪽 아래에서 마우스가 가리키는 쪽으로 검을 든다.
  // 칼날이 열매가 닿는 깊이(고리)에서 마우스가 가리키는 점을 지나게 한다 → 커서를 열매 위로 휙 지나가게 하면 벤다
  function updateDesk() {
    const show = ctx.game.mode === 'desktop' && ['miniIntro', 'mini', 'miniDone', 'paused'].includes(ctx.game.phase);
    desk.visible = show;
    if (!show) return;
    const rc = ctx.deskRay();
    if (!rc) return;
    const base = new THREE.Vector3(0.17, -0.22, -0.42).applyMatrix4(ctx.camera.matrixWorld);
    const aim = rc.ray.origin.clone().addScaledVector(rc.ray.direction, ARRIVE.length());
    const dir = aim.sub(base).normalize();
    // 손이 날밑 바로 아래를 쥐어 손잡이가 길게 뒤로 나오니, 화면에 너무 크게 보이지 않게 손을 0.12 m 앞으로
    desk.position.copy(base).addScaledVector(dir, 0.12);
    desk.quaternion.setFromUnitVectors(FWD, dir);
  }

  let last = 0;
  M.update = (now) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!M.on) return;
    updateDesk();
    updateOwl(now);
    if (M.state === 'sword') swordUpdate(now, dt);
    else updateHalves(now, dt);
  };

  // 테스트용 (?debug)
  M.dbg = {
    state: () => ({ on: M.on, state: M.state, phase: ctx.game.phase, ...sw, prev: undefined, fruits: fruits.length }),
    // 날아오는 열매: 닿는 시각과 고리 자리(세계 좌표)
    fruits: () => fruits.filter((f) => f.state === 'fly').map((f) => ({ tArrive: f.tArrive, P: group.localToWorld(f.P.clone()) })),
    endNow: () => { if (M.state === 'sword') { for (const n of pattern) n.thrown = true; sw.endBeat = -99; fruits.forEach((f) => { if (f.state === 'fly') f.state = 'missed'; }); } },
  };
  return M;
}
