'use strict';
/**
 * CharacterCenter - 动作库姿态文字描述
 *
 * 动作库只保存关节角度与一张 3D 人偶预览图。复杂动作（扭转躯干、四肢交叉、抬起腿部等）
 * 在单张预览图里容易出现遮挡 / 朝向歧义，模型只靠「照着这张图的姿势画」很难还原准确。
 * 这里用与 src/lib/mannequin.js 完全一致的骨架层级做正向运动学，把关节角度换算成
 * 简短的英文姿态描述，写进提示词，作为图像参考之外的第二条约束通道。
 *
 * 约定：
 *   - 关节角按 three.js 默认 Euler 顺序 XYZ 应用（R = Rx·Ry·Rz），与 src/lib/mannequin.js 的
 *     jointGroups[key].rotation.set(x, y, z) 一致。
 *   - 描述统一换算到「角色朝向归一化坐标系」：x = 角色左侧，y = 上，z = 角色正面，
 *     并把胯部朝向的偏航（转身）约掉，只描述身体姿态本身。
 */

const DEG = Math.PI / 180;

/** 与 src/lib/mannequin.js _buildMannequin 保持一致（父节点在前） */
const JOINTS = [
  { key: 'hips', parent: null, pos: [0, 0.955, 0] },
  { key: 'spine', parent: 'hips', pos: [0, 0.1, 0] },
  { key: 'chest', parent: 'spine', pos: [0, 0.17, 0] },
  { key: 'neck', parent: 'chest', pos: [0, 0.265, 0] },
  { key: 'head', parent: 'neck', pos: [0, 0.095, 0] },
  { key: 'shoulderL', parent: 'chest', pos: [0.2, 0.185, 0] },
  { key: 'elbowL', parent: 'shoulderL', pos: [0, -0.27, 0] },
  { key: 'wristL', parent: 'elbowL', pos: [0, -0.24, 0] },
  { key: 'shoulderR', parent: 'chest', pos: [-0.2, 0.185, 0] },
  { key: 'elbowR', parent: 'shoulderR', pos: [0, -0.27, 0] },
  { key: 'wristR', parent: 'elbowR', pos: [0, -0.24, 0] },
  { key: 'thighL', parent: 'hips', pos: [0.095, -0.055, 0] },
  { key: 'kneeL', parent: 'thighL', pos: [0, -0.42, 0] },
  { key: 'ankleL', parent: 'kneeL', pos: [0, -0.4, 0] },
  { key: 'thighR', parent: 'hips', pos: [-0.095, -0.055, 0] },
  { key: 'kneeR', parent: 'thighR', pos: [0, -0.42, 0] },
  { key: 'ankleR', parent: 'kneeR', pos: [0, -0.4, 0] }
];

function eulerMatrix(deg) {
  const x = (Number(deg && deg.x) || 0) * DEG;
  const y = (Number(deg && deg.y) || 0) * DEG;
  const z = (Number(deg && deg.z) || 0) * DEG;
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  return [
    cy * cz, -cy * sz, sy,
    cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy,
    sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy
  ];
}

function mul(a, b) {
  const r = new Array(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    }
  }
  return r;
}

function rot(R, v) {
  return [
    R[0] * v[0] + R[1] * v[1] + R[2] * v[2],
    R[3] * v[0] + R[4] * v[1] + R[5] * v[2],
    R[6] * v[0] + R[7] * v[1] + R[8] * v[2]
  ];
}

function transpose(R) {
  return [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const len = (v) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);

function angleDeg(a, b) {
  const la = len(a);
  const lb = len(b);
  if (!la || !lb) return 0;
  const d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb);
  return Math.acos(Math.max(-1, Math.min(1, d))) / DEG;
}

/** 正向运动学：返回每个关节的世界旋转矩阵与位置 */
function forward(joints) {
  const world = {};
  for (const j of JOINTS) {
    const Rj = eulerMatrix(joints && joints[j.key]);
    if (!j.parent) {
      world[j.key] = { R: Rj, p: j.pos.slice() };
    } else {
      const par = world[j.parent];
      const off = rot(par.R, j.pos);
      world[j.key] = { R: mul(par.R, Rj), p: add(par.p, off) };
    }
  }
  return world;
}

const r5 = (n) => {
  const v = Math.round(n / 5) * 5;
  return v === 0 ? 0 : v;
};

function clampDeg(n) {
  return Math.max(-180, Math.min(180, n));
}

/**
 * 由关节角度生成英文姿态描述。
 * @param {object} joints  { hips:{x,y,z}, shoulderL:{...}, ... }
 * @returns {string} 形如 "torso leaning forward ~25°, twisted ~30° to the left; ..."（失败或异常返回 ''）
 */
function describe(joints) {
  if (!joints || typeof joints !== 'object') return '';
  try {
    const world = forward(joints);
    const face = rot(world.hips.R, [0, 0, 1]);
    const yaw = Math.atan2(face[0], face[2]);
    // 约掉胯部偏航：只保留身体姿态（前倾 / 扭转 / 四肢相对位置）
    const Rf = eulerMatrix({ x: 0, y: -yaw / DEG, z: 0 });

    const P = (key) => rot(Rf, sub(world[key].p, world.hips.p));
    const Ppt = (key, localVec) => add(P(key), rot(Rf, rot(world[key].R, localVec)));
    const Pdir = (key, localVec) => rot(Rf, rot(world[key].R, localVec));

    const chest = P('chest');
    const headC = Ppt('head', [0, 0.09, 0]);
    const chestC = Ppt('chest', [0, 0.085, 0]);
    const shL = P('shoulderL');
    const shR = P('shoulderR');
    const wrL = P('wristL');
    const wrR = P('wristR');
    const elL = P('elbowL');
    const elR = P('elbowR');

    const bits = [];

    /* ---------------- 躯干 ---------------- */
    const leanFwd = clampDeg(Math.atan2(chest[2], chest[1]) / DEG);
    const leanSide = clampDeg(Math.atan2(chest[0], chest[1]) / DEG);
    const torso = [];
    const fFwd = r5(leanFwd);
    const fSide = r5(leanSide);
    if (Math.abs(fFwd) >= 10) {
      torso.push(`leaning ${fFwd > 0 ? 'forward' : 'back'} ~${Math.abs(fFwd)}°`);
    }
    if (Math.abs(fSide) >= 10) {
      torso.push(`tilted sideways to the ${fSide > 0 ? 'left' : 'right'} ~${Math.abs(fSide)}°`);
    }
    const shVec = sub(shL, shR); // 未扭转时指向角色左侧 (+x)
    const twist = clampDeg(Math.atan2(-shVec[2], shVec[0]) / DEG);
    const fTwist = r5(twist);
    if (Math.abs(fTwist) >= 15) {
      torso.push(`twisted ~${Math.abs(fTwist)}° to the ${fTwist > 0 ? 'left' : 'right'}`);
    }
    if (torso.length) bits.push(`torso ${torso.join(' and ')}`);

    /* ---------------- 头部 ---------------- */
    const hDir = Pdir('head', [0, 0, 1]);
    const hyaw = clampDeg(Math.atan2(hDir[0], hDir[2]) / DEG);
    const hpitch = clampDeg(Math.asin(Math.max(-1, Math.min(1, hDir[1]))) / DEG);
    const fh = [];
    const y5 = r5(hyaw);
    const p5 = r5(hpitch);
    if (Math.abs(y5) >= 15) fh.push(`turned ~${Math.abs(y5)}° to the ${y5 > 0 ? 'left' : 'right'}`);
    if (Math.abs(p5) >= 12) fh.push(`tilted ${p5 > 0 ? 'up' : 'down'} ~${Math.abs(p5)}°`);
    if (fh.length) bits.push(`head ${fh.join(' and ')}`);

    /* ---------------- 手臂 ---------------- */
    const armDev = { left: false, right: false };
    const armPhrase = (side, sh, el, wr) => {
      const bend = clampDeg(180 - angleDeg(sub(sh, el), sub(wr, el)));
      const b5 = r5(bend);
      let elbow;
      if (b5 < 10) elbow = 'elbow straight';
      else if (b5 < 60) elbow = `elbow bent ~${Math.abs(b5)}°`;
      else if (b5 < 105) elbow = `elbow bent ~${Math.abs(b5)}°`;
      else elbow = `elbow folded ~${Math.abs(b5)}°`;

      // 手的高低
      let height;
      if (wr[1] > headC[1] + 0.02) height = 'hand raised above the head';
      else if (wr[1] > sh[1] + 0.04) height = 'hand raised to shoulder height';
      else if (wr[1] > chestC[1] - 0.14) height = 'hand at chest level';
      else if (wr[1] > -0.12) height = 'hand at hip level';
      else height = 'hand hanging below the hip';

      // 手相对肩的横向 / 前后
      const sgn = side === 'left' ? 1 : -1; // 角色左侧为 +x
      const outward = (wr[0] - sh[0]) * sgn;
      const across = wr[0] * sgn < -0.02; // 越过身体中线到另一侧
      const dz = wr[2] - chestC[2];
      const place = [];
      if (across) place.push('crossed to the opposite side of the body');
      else if (outward > 0.22) place.push('out to the side');
      if (dz > 0.12) place.push('in front of the body');
      else if (dz < -0.12) place.push('behind the body');
      const tail = place.length ? ` ${place.join(', ')}` : '';
      if (b5 >= 10 || height !== 'hand at hip level' || place.length) armDev[side] = true;
      return `${side} arm: ${height}${tail}, ${elbow}`;
    };
    bits.push(armPhrase('left', shL, elL, wrL));
    bits.push(armPhrase('right', shR, elR, wrR));

    /* ---------------- 腿 ---------------- */
    const kL = P('kneeL');
    const aL = P('ankleL');
    const kR = P('kneeR');
    const aR = P('ankleR');
    const tL = P('thighL');
    const tR = P('thighR');
    const lowest = aL[1] <= aR[1] ? 'left' : 'right';
    const legDev = { left: false, right: false };

    const legPhrase = (side, hip, kn, an) => {
      const th = sub(kn, hip);
      const fwd = clampDeg(Math.atan2(th[2], -th[1]) / DEG);
      const sgn = side === 'left' ? 1 : -1;
      const out = clampDeg(Math.atan2(th[0] * sgn, -th[1]) / DEG);
      const bend = clampDeg(180 - angleDeg(sub(hip, kn), sub(an, kn)));
      const b5 = r5(bend);
      const parts = [];
      const f5 = r5(fwd);
      const o5 = r5(out);
      if (Math.abs(f5) >= 15) parts.push(`thigh swung ${f5 > 0 ? 'forward' : 'back'} ~${Math.abs(f5)}°`);
      else if (Math.abs(o5) >= 15) parts.push(`thigh raised out to the side ~${Math.abs(o5)}°`);
      else parts.push('thigh straight down');
      if (b5 < 10) parts.push('leg straight');
      else parts.push(`knee bent ~${Math.abs(b5)}°`);
      if (side === lowest && Math.abs(f5) < 25 && Math.abs(o5) < 25) parts.push('foot planted as support');
      if (Math.abs(f5) >= 15 || Math.abs(o5) >= 15 || b5 >= 10) legDev[side] = true;
      return `${side} leg: ${parts.join(', ')}`;
    };
    bits.push(legPhrase('left', tL, kL, aL));
    bits.push(legPhrase('right', tR, kR, aR));

    // 完全中立站姿：给一句直白描述，避免提示词里缺少动作锚点
    const neutral =
      !torso.length && !fh.length && !armDev.left && !armDev.right && !legDev.left && !legDev.right;
    let text = neutral ? 'standing upright, arms hanging down at the sides, legs straight' : bits.join('; ');
    // 在分句边界截断，避免切出半个单词
    if (text.length > 360) {
      const cut = text.slice(0, 360);
      const i = cut.lastIndexOf(';');
      text = i > 100 ? cut.slice(0, i) : cut;
    }
    return text;
  } catch (e) {
    return '';
  }
}

module.exports = { describe, _forward: forward, _JOINTS: JOINTS };
