// 쏘면 반응하는 배경.
// - 통·상자: 한 번 맞으면 나뭇조각으로 부서지고, 얼마 뒤 마법으로 되살아난다.
//   (HP를 늘리면 그만큼 맞을 때까지는 바닥을 축으로 흔들리고 살짝 튄다)
// - 벽에 건 검과 방패: 불꽃이 튀며 흔들린다 (부서지지 않음).
// - 기둥의 깃발: 앞으로 펄럭였다가 돌아온다.
// - 기둥·울타리·나무·땅: 맞은 자리에 돌가루·나뭇조각·나뭇잎·흙먼지가 튄다.
// 모두 표적이 나오는 정면(±55°)에서 먼 옆과 뒤에 있다. 반응은 그림과 소리뿐이고 점수·기록에는 넣지 않는다
// (사격 중에 소품을 맞히면 예전처럼 빗맞음으로 센다). 되살아나는 연출은 시행 사이에만 나온다.
import * as THREE from 'three';
import { makeImpact } from './art.js';

const UP = new THREE.Vector3(0, 1, 0);
const HP = 1;             // 통·상자는 한 번 맞으면 부서진다
const RESPAWN_MS = 7000;  // 부서지고 이만큼 지난 뒤(시행 사이에) 되살아난다
const DEBRIS_MS = 3600;   // 조각이 남아 있는 시간

const CHUNK = new THREE.BoxGeometry(1, 1, 1);
let chunkMats = null;
const _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _v = new THREE.Vector3(), _a = new THREE.Vector3();
const rand = (a, b) => a + Math.random() * (b - a);
const easeOutBack = (k) => { const c = 1.7; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };

// world: buildWorld 가 돌려준 것. addFx: 잠깐 보였다 사라지는 효과를 장면에 붙이는 함수.
// canRespawn(): 지금 되살아나는 연출을 보여도 되는지 (시행 중이면 false)
export function makeShootables(scene, decor, world, addFx, canRespawn = () => true) {
  const props = world.props || [], banners = world.banners || [], statics = world.statics || [];
  for (const p of props) {
    Object.assign(p, { tx: 0, tz: 0, wx: 0, wz: 0, hy: 0, vy: 0, hp: HP, broken: false, respawnAt: 0, appearT: 0,
      baseQ: p.holder.quaternion.clone(), baseY: p.holder.position.y, modelScale: p.model.scale.clone() });
  }
  for (const b of banners) Object.assign(b, { a: 0, va: 0, tw: 0, vt: 0 });
  const debris = [];
  let live = [], all = [];
  const relist = () => {
    live = [...props.filter((p) => !p.broken).map((p) => p.collider), ...banners.map((b) => b.collider)];
    all = [...live, ...statics];
  };
  relist();

  const fx = (kind, pos, normal, now, scale = 1) => addFx(makeImpact(pos.clone(), normal, kind, now, scale));
  // 세계 방향 → 배경(decor) 안의 방향 (배경은 정면 방향에 맞춰 돌려 놓았다)
  const toLocal = (dir) => _v.copy(dir).applyQuaternion(_qi.copy(decor.quaternion).invert());

  // 레이가 맞힌 가장 가까운 것. all=false 면 반응하는 소품만(조준선용), true 면 기둥·울타리·나무·땅까지(총알용)
  function cast(rc, wide) {
    if (!decor.visible) return null;
    const h = rc.intersectObjects(wide ? all : live, false)[0];
    let best = null;
    if (h) {
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : rc.ray.direction.clone().negate();
      if (n.dot(rc.ray.direction) > 0) n.negate();
      best = { dist: h.distance, point: h.point, normal: n, type: h.object.userData.type, ref: h.object.userData.ref };
    }
    if (wide) {
      const o = rc.ray.origin, d = rc.ray.direction;
      if (d.y < -1e-4) {
        const t = (decor.position.y - o.y) / d.y;
        if (t > 0 && t < 150 && (!best || t < best.dist)) best = { dist: t, point: o.clone().addScaledVector(d, t), normal: UP.clone(), type: 'ground' };
      }
    }
    return best;
  }

  // 총알이 닿았을 때. 소리 종류를 돌려준다 (main.js 가 소리를 낸다).
  function hit(h, dir, now) {
    const P = h.point, N = h.normal;
    switch (h.type) {
      case 'prop': {
        const p = h.ref;
        if (p.broken) return null;
        toLocal(dir).setY(0).normalize();
        const imp = p.metal ? 1.0 : 2.4;
        p.wx += _v.x * imp; p.wz += _v.z * imp;
        if (p.metal) { fx('spark', P, N, now); return 'metal'; }
        p.vy += 0.9;
        fx('wood', P, N, now);
        if (--p.hp <= 0) { smash(p, dir, now); return 'break'; }
        return 'wood';
      }
      case 'banner': {
        const b = h.ref;
        b.va -= 2.6; // 사용자 쪽(앞)으로 펄럭
        b.vt += (b.pivot.worldToLocal(P.clone()).x > 0 ? -1 : 1) * 1.8;
        fx('cloth', P, N, now);
        return 'cloth';
      }
      case 'stone': fx('spark', P, N, now, 0.7); fx('dust', P, N, now, 0.6); return 'stone';
      case 'wood': fx('wood', P, N, now, 0.8); return 'woodSoft';
      case 'tree':
        if (P.y > h.ref.canopyY) { fx('leaf', P, N, now, 1.4); return 'leaf'; }
        fx('wood', P, N, now); return 'woodSoft';
      case 'ground': fx('dust', P, N, now); return 'ground';
      default: return null;
    }
  }

  // 부서짐: 통·상자를 감추고 나뭇조각을 흩뿌린다
  function smash(p, dir, now) {
    if (!chunkMats) chunkMats = [0x9a6438, 0x7a4c28, 0xc08a52, 0x5a3a22].map((c) => new THREE.MeshLambertMaterial({ color: c }));
    const iron = p.name.startsWith('barrel') ? new THREE.MeshLambertMaterial({ color: 0x4a4a52 }) : null;
    p.broken = true; p.model.visible = false; p.respawnAt = now + RESPAWN_MS;
    relist();
    const box = new THREE.Box3().setFromObject(p.collider), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const s = Math.min(1.2, Math.max(0.5, Math.min(size.x, size.z)));
    const push = dir.clone().setY(0).normalize();
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(CHUNK, iron && i < 3 ? iron : chunkMats[i % chunkMats.length]);
      m.scale.set(rand(0.05, 0.12) * s, rand(0.025, 0.05) * s, rand(0.14, 0.32) * s);
      m.position.set(c.x + rand(-0.3, 0.3) * size.x, box.min.y + rand(0.1, 0.9) * size.y, c.z + rand(-0.3, 0.3) * size.z);
      m.quaternion.setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)));
      const out = m.position.clone().sub(c).setY(0).normalize().multiplyScalar(rand(1, 2.6));
      const v = out.addScaledVector(push, 1.6).setY(rand(2, 4.2));
      scene.add(m);
      debris.push({ m, v, w: new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)), t0: now, base: m.scale.clone() });
    }
    fx('wood', c, UP, now, 2.2);
    fx('dust', c, UP, now, 1.8);
  }

  let last = 0;
  function update(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    for (const p of props) {
      if (p.broken) {
        if (now >= p.respawnAt && canRespawn()) {
          p.broken = false; p.model.visible = true; p.appearT = now; p.hp = HP;
          p.tx = p.tz = p.wx = p.wz = p.hy = p.vy = 0;
          relist();
          fx('magic', new THREE.Box3().setFromObject(p.collider).getCenter(new THREE.Vector3()), UP, now, 1.6);
        }
        continue;
      }
      if (p.appearT) {
        const k = Math.min(1, (now - p.appearT) / 450);
        p.model.scale.copy(p.modelScale).multiplyScalar(Math.max(0.001, easeOutBack(k)));
        if (k >= 1) p.appearT = 0;
      }
      // 흔들림: 기울기(x,z)를 스프링으로 되돌린다
      p.wx += (-160 * p.tx - 10 * p.wx) * dt; p.wz += (-160 * p.tz - 10 * p.wz) * dt;
      p.tx += p.wx * dt; p.tz += p.wz * dt;
      const ang = Math.min(0.35, Math.hypot(p.tx, p.tz));
      if (ang > 1e-4) {
        _a.set(p.tz, 0, -p.tx).normalize(); // 위 × 기울기 방향 = 넘어지는 축
        p.holder.quaternion.copy(_q.setFromAxisAngle(_a, ang)).multiply(p.baseQ);
      } else p.holder.quaternion.copy(p.baseQ);
      if (p.hy > 0 || p.vy) {
        p.vy -= 9.8 * dt; p.hy += p.vy * dt;
        if (p.hy <= 0) { p.hy = 0; p.vy = p.vy < -0.5 ? -p.vy * 0.25 : 0; }
        p.holder.position.y = p.baseY + p.hy;
      }
    }
    for (const b of banners) {
      b.va += (-28 * b.a - 1.6 * b.va) * dt; b.a += b.va * dt;
      if (b.a > 0.02) { b.a = 0.02; if (b.va > 0) b.va *= -0.35; } // 뒤는 기둥이라 튕겨 나온다
      b.a = Math.max(b.a, -0.9);
      b.vt += (-40 * b.tw - 3 * b.vt) * dt; b.tw += b.vt * dt;
      b.pivot.rotation.set(b.a, b.tw, 0);
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i], m = d.m, age = now - d.t0;
      d.v.y -= 9.8 * dt;
      m.position.addScaledVector(d.v, dt);
      m.rotation.x += d.w.x * dt; m.rotation.y += d.w.y * dt; m.rotation.z += d.w.z * dt;
      const half = m.scale.y / 2;
      if (m.position.y < half) {
        m.position.y = half;
        d.v.y = d.v.y < -0.6 ? -d.v.y * 0.3 : 0;
        d.v.x *= 0.7; d.v.z *= 0.7; d.w.multiplyScalar(0.6);
      }
      if (age > DEBRIS_MS - 800) m.scale.copy(d.base).multiplyScalar(Math.max(0.001, (DEBRIS_MS - age) / 800));
      if (age >= DEBRIS_MS) { scene.remove(m); debris.splice(i, 1); }
    }
  }

  // 새 세션을 시작할 때: 모두 제자리로
  function reset() {
    for (const p of props) {
      Object.assign(p, { tx: 0, tz: 0, wx: 0, wz: 0, hy: 0, vy: 0, hp: HP, broken: false, appearT: 0 });
      p.model.visible = true; p.model.scale.copy(p.modelScale);
      p.holder.quaternion.copy(p.baseQ); p.holder.position.y = p.baseY;
    }
    for (const b of banners) { Object.assign(b, { a: 0, va: 0, tw: 0, vt: 0 }); b.pivot.rotation.set(0, 0, 0); }
    for (const d of debris) scene.remove(d.m);
    debris.length = 0;
    relist();
  }

  return { cast, hit, update, reset };
}
