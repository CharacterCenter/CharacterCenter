/**
 * 3D 素描人偶：关节模型定义 + Three.js 场景封装
 * 关节角度以「度」为单位保存在外部，人偶按层级驱动。
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** 旋转轴说明：X 前后摆动 / Y 水平旋转 / Z 左右开合 */
export const AXES = [
  { k: 'x', label: 'X', hint: '前后' },
  { k: 'y', label: 'Y', hint: '水平' },
  { k: 'z', label: 'Z', hint: '左右' }
];

export const JOINT_LABELS = {
  hips: '胯部',
  spine: '腰部',
  chest: '胸部',
  neck: '颈部',
  head: '头部',
  shoulderL: '左肩',
  elbowL: '左肘',
  wristL: '左手腕',
  shoulderR: '右肩',
  elbowR: '右肘',
  wristR: '右手腕',
  thighL: '左大腿',
  kneeL: '左膝',
  ankleL: '左踝',
  thighR: '右大腿',
  kneeR: '右膝',
  ankleR: '右踝'
};

export const POSE_GROUPS = [
  { key: 'torso', label: '躯干', joints: ['hips', 'spine', 'chest', 'neck', 'head'] },
  { key: 'armL', label: '左臂', joints: ['shoulderL', 'elbowL', 'wristL'] },
  { key: 'armR', label: '右臂', joints: ['shoulderR', 'elbowR', 'wristR'] },
  { key: 'legL', label: '左腿', joints: ['thighL', 'kneeL', 'ankleL'] },
  { key: 'legR', label: '右腿', joints: ['thighR', 'kneeR', 'ankleR'] }
];

export const DEFAULT_CAMERA = { yaw: 0, pitch: 5, dist: 4.25 };

export function defaultJoints() {
  const out = {};
  for (const key of Object.keys(JOINT_LABELS)) out[key] = { x: 0, y: 0, z: 0 };
  // 默认自然站姿：双臂略微外展
  out.shoulderL.z = 18;
  out.shoulderR.z = -18;
  return out;
}

const CAMERA_TARGET = new THREE.Vector3(0, 0.96, 0);

function backdropTexture() {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2c3745');
  grad.addColorStop(0.5, '#1c222c');
  grad.addColorStop(1, '#12151b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function floorGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(150, 190, 240, 0.34)');
  grad.addColorStop(0.45, 'rgba(110, 150, 200, 0.14)');
  grad.addColorStop(1, 'rgba(110, 150, 200, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PoseRig {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ onCamera?: (c:{yaw:number,pitch:number,dist:number})=>void }} opts
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.onCamera = typeof opts.onCamera === 'function' ? opts.onCamera : () => {};
    this.jointGroups = {};
    this.cameraState = { ...DEFAULT_CAMERA };
    this.needsRender = true;
    this.disposed = false;
    this.drag = null;

    this._initRenderer();
    this._initScene();
    this._buildMannequin();
    this._bindEvents();
    this.applyCamera(this.cameraState, false);
    this._tick();
  }

  /* ------------------------------ 初始化 ------------------------------ */
  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  _initScene() {
    const scene = new THREE.Scene();
    scene.background = backdropTexture();
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.camera = camera;

    // 主光：左前上方暖光
    const key = new THREE.DirectionalLight(0xfff1df, 2.5);
    key.position.set(2.0, 3.6, 3.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    key.shadow.camera.left = -1.8;
    key.shadow.camera.right = 1.8;
    key.shadow.camera.top = 2.8;
    key.shadow.camera.bottom = -1.0;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.target.position.set(0, 1.0, 0);
    scene.add(key);
    scene.add(key.target);
    this.keyLight = key;

    // 轮廓光：右后方冷光
    const rim = new THREE.DirectionalLight(0x74a9ff, 1.5);
    rim.position.set(-2.4, 2.4, -2.8);
    scene.add(rim);

    // 正面补光
    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(-1.6, 1.2, 2.6);
    scene.add(fill);

    // 环境光
    const hemi = new THREE.HemisphereLight(0xc6dcff, 0x2c2824, 0.85);
    scene.add(hemi);

    // 地面阴影承接面
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.ShadowMaterial({ opacity: 0.34 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    scene.add(ground);
    this.ground = ground;

    // 脚下柔光
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: floorGlowTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.002;
    scene.add(glow);
  }

  _buildMannequin() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd2cbbb, roughness: 0.6, metalness: 0.03 });
    const jointMat = new THREE.MeshStandardMaterial({ color: 0x938c7d, roughness: 0.52, metalness: 0.08 });
    const faceMat = new THREE.MeshStandardMaterial({ color: 0x746d5f, roughness: 0.72, metalness: 0.02 });

    const cast = (mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };
    const sphere = (mat, r, pos) => {
      const m = cast(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat));
      if (pos) m.position.set(pos[0], pos[1], pos[2]);
      return m;
    };
    const capsule = (mat, r, len, y) => {
      const m = cast(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 20), mat));
      m.position.y = y;
      return m;
    };
    const rbox = (mat, w, h, d, radius, pos) => {
      const m = cast(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, radius), mat));
      if (pos) m.position.set(pos[0], pos[1], pos[2]);
      return m;
    };
    const makeJoint = (key, parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      this.jointGroups[key] = g;
      return g;
    };

    const root = new THREE.Group();
    this.scene.add(root);
    this.root = root;

    /* ---------- 躯干 ---------- */
    const hips = makeJoint('hips', root, 0, 0.955, 0);
    hips.add(rbox(bodyMat, 0.335, 0.205, 0.215, 0.075, [0, -0.005, 0]));

    const spine = makeJoint('spine', hips, 0, 0.1, 0);
    spine.add(rbox(bodyMat, 0.25, 0.18, 0.17, 0.06, [0, 0.075, 0]));

    const chest = makeJoint('chest', spine, 0, 0.17, 0);
    chest.add(rbox(bodyMat, 0.355, 0.255, 0.2, 0.08, [0, 0.085, 0]));

    const neck = makeJoint('neck', chest, 0, 0.265, 0);
    neck.add(capsule(bodyMat, 0.043, 0.05, 0.03));

    const head = makeJoint('head', neck, 0, 0.095, 0);
    const rx = 0.102 * 0.94;
    const ry = 0.102 * 1.17;
    const rz = 0.102 * 1.02;
    const headMesh = cast(new THREE.Mesh(new THREE.SphereGeometry(0.102, 36, 28), bodyMat));
    headMesh.scale.set(0.94, 1.17, 1.02);
    headMesh.position.y = 0.088;
    head.add(headMesh);

    // 面部参考线（素描人偶的中线 / 眼线）
    const eyeY = 0.088 + 0.012;
    const eyeR = rx * Math.sqrt(1 - Math.pow(0.012 / ry, 2)) * 1.004;
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(eyeR, 0.003, 8, 56), faceMat);
    eyeRing.rotation.x = Math.PI / 2;
    eyeRing.scale.set(1, 1, rz / rx);
    eyeRing.position.y = eyeY;
    head.add(eyeRing);

    const midRing = new THREE.Mesh(new THREE.TorusGeometry(ry * 1.004, 0.003, 8, 56), faceMat);
    midRing.rotation.y = Math.PI / 2;
    midRing.scale.set(1, 1, rz / ry);
    midRing.position.y = 0.088;
    head.add(midRing);

    /* ---------- 手臂 ---------- */
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1;
      const shoulder = makeJoint('shoulder' + side, chest, s * 0.2, 0.185, 0);
      shoulder.add(sphere(jointMat, 0.06));
      shoulder.add(capsule(bodyMat, 0.047, 0.235, -0.14));

      const elbow = makeJoint('elbow' + side, shoulder, 0, -0.27, 0);
      elbow.add(sphere(jointMat, 0.05));
      elbow.add(capsule(bodyMat, 0.041, 0.205, -0.115));

      const wrist = makeJoint('wrist' + side, elbow, 0, -0.24, 0);
      wrist.add(sphere(jointMat, 0.037));
      wrist.add(rbox(bodyMat, 0.072, 0.13, 0.05, 0.022, [0, -0.075, 0]));
      const thumb = rbox(bodyMat, 0.026, 0.064, 0.028, 0.012, [0, -0.032, 0.036]);
      thumb.rotation.x = -0.45;
      wrist.add(thumb);
    }

    /* ---------- 腿 ---------- */
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1;
      const thigh = makeJoint('thigh' + side, hips, s * 0.095, -0.055, 0);
      thigh.add(sphere(jointMat, 0.074));
      thigh.add(capsule(bodyMat, 0.066, 0.31, -0.215));

      const knee = makeJoint('knee' + side, thigh, 0, -0.42, 0);
      knee.add(sphere(jointMat, 0.061));
      knee.add(capsule(bodyMat, 0.054, 0.29, -0.195));

      const ankle = makeJoint('ankle' + side, knee, 0, -0.4, 0);
      ankle.add(sphere(jointMat, 0.043));
      ankle.add(rbox(bodyMat, 0.094, 0.068, 0.235, 0.032, [0, -0.037, 0.062]));
    }

    // 默认姿态
    const defs = defaultJoints();
    for (const key of Object.keys(defs)) this.setJoint(key, defs[key]);
  }

  /* ------------------------------ 交互 ------------------------------ */
  _bindEvents() {
    const c = this.canvas;
    this._onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      try {
        c.setPointerCapture(e.pointerId);
      } catch (err) { /* 忽略 */ }
      c.style.cursor = 'grabbing';
    };
    this._onPointerMove = (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.applyCamera(
        {
          yaw: this.cameraState.yaw - dx * 0.38,
          pitch: this.cameraState.pitch + dy * 0.3,
          dist: this.cameraState.dist
        },
        true
      );
    };
    this._onPointerUp = (e) => {
      if (!this.drag) return;
      try {
        c.releasePointerCapture(e.pointerId);
      } catch (err) { /* 忽略 */ }
      this.drag = null;
      c.style.cursor = 'grab';
    };
    this._onWheel = (e) => {
      e.preventDefault();
      const d = this.cameraState.dist + (e.deltaY > 0 ? 0.18 : -0.18);
      this.applyCamera({ ...this.cameraState, dist: d }, true);
    };
    c.addEventListener('pointerdown', this._onPointerDown);
    c.addEventListener('pointermove', this._onPointerMove);
    c.addEventListener('pointerup', this._onPointerUp);
    c.addEventListener('pointercancel', this._onPointerUp);
    c.addEventListener('wheel', this._onWheel, { passive: false });
    c.style.cursor = 'grab';
    c.style.touchAction = 'none';

    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(c.parentElement || c);
    this.resize();
  }

  resize() {
    if (this.disposed) return;
    const host = this.canvas.parentElement || this.canvas;
    const w = Math.max(1, Math.round(host.clientWidth));
    const h = Math.max(1, Math.round(host.clientHeight));
    if (w === this._w && h === this._h) return;
    this._w = w;
    this._h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  /* ------------------------------ 更新 ------------------------------ */
  setJoint(key, deg) {
    const g = this.jointGroups[key];
    if (!g) return;
    const d = deg || {};
    g.rotation.set(
      THREE.MathUtils.degToRad(Number(d.x) || 0),
      THREE.MathUtils.degToRad(Number(d.y) || 0),
      THREE.MathUtils.degToRad(Number(d.z) || 0)
    );
    this.requestRender();
  }

  /** 应用镜头参数；notify 为 true 时回调外部同步控制器 */
  applyCamera(next, notify = false) {
    const s = this.cameraState;
    const yaw = clamp(normalizeDeg(Number(next.yaw) || 0), -180, 180);
    const pitch = clamp(Number.isFinite(Number(next.pitch)) ? Number(next.pitch) : s.pitch, -38, 78);
    const dist = clamp(Number.isFinite(Number(next.dist)) ? Number(next.dist) : s.dist, 2.2, 7.2);
    this.cameraState = { yaw, pitch, dist };
    const a = THREE.MathUtils.degToRad(yaw);
    const p = THREE.MathUtils.degToRad(pitch);
    this.camera.position.set(
      CAMERA_TARGET.x + dist * Math.cos(p) * Math.sin(a),
      CAMERA_TARGET.y + dist * Math.sin(p),
      CAMERA_TARGET.z + dist * Math.cos(p) * Math.cos(a)
    );
    this.camera.lookAt(CAMERA_TARGET);
    this.requestRender();
    if (notify) this.onCamera({ ...this.cameraState });
  }

  setCamera(next) {
    this.applyCamera(next, false);
  }

  /** 导出当前视图为 PNG dataURL（固定 4:5 竖图，用于动作库卡片与生成参考图） */
  snapshot(w = 800, h = 1000) {
    if (this.disposed) return '';
    const oldW = this._w || 1;
    const oldH = this._h || 1;
    const oldPR = this.renderer.getPixelRatio();
    const oldAspect = this.camera.aspect;
    const oldPos = this.camera.position.clone();
    const oldQuat = this.camera.quaternion.clone();

    // 自动取景：按当前姿势的包围球重新算镜头，保证大幅动作（跳跃、抬腿、张开双臂）在 4:5 预览里也完整入画，
    // 不会被屏幕比例更宽的交互窗口「看着完整、保存却裁掉四肢」。
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.root);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const center = sphere.center.clone();
    const radius = Math.max(sphere.radius, 0.5) * 1.06;

    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (w / h));
    const dist = Math.max(radius / Math.sin(vFov / 2), radius / Math.sin(hFov / 2));
    const yaw = THREE.MathUtils.degToRad(this.cameraState.yaw);
    const pitch = THREE.MathUtils.degToRad(this.cameraState.pitch);
    this.camera.position.set(
      center.x + dist * Math.cos(pitch) * Math.sin(yaw),
      center.y + dist * Math.sin(pitch),
      center.z + dist * Math.cos(pitch) * Math.cos(yaw)
    );
    this.camera.lookAt(center);
    this.camera.updateMatrixWorld(true);

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');

    this.renderer.setPixelRatio(oldPR);
    this.renderer.setSize(oldW, oldH, false);
    this.camera.aspect = oldAspect;
    this.camera.position.copy(oldPos);
    this.camera.quaternion.copy(oldQuat);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    this.requestRender();
    return url;
  }

  requestRender() {
    this.needsRender = true;
  }

  _tick() {
    if (this.disposed) return;
    if (this.needsRender) {
      this.needsRender = false;
      this.renderer.render(this.scene, this.camera);
    }
    this.raf = requestAnimationFrame(() => this._tick());
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    const c = this.canvas;
    c.removeEventListener('pointerdown', this._onPointerDown);
    c.removeEventListener('pointermove', this._onPointerMove);
    c.removeEventListener('pointerup', this._onPointerUp);
    c.removeEventListener('pointercancel', this._onPointerUp);
    c.removeEventListener('wheel', this._onWheel);
    if (this._ro) this._ro.disconnect();

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          for (const k of Object.keys(m)) {
            const v = m[k];
            if (v && v.isTexture) v.dispose();
          }
          m.dispose();
        }
      }
    });
    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch (e) { /* 忽略 */ }
  }
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function normalizeDeg(v) {
  let x = v % 360;
  if (x > 180) x -= 360;
  if (x < -180) x += 360;
  return x;
}
