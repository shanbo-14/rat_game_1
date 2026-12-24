// 場景：餐桌上的壓克力籠。墊材是可以挖的高度圖，其餘道具都是程式建模。
import * as THREE from '../vendor/three.module.min.js';
import { foodMesh, shellMesh } from './food.js';
import { ROUTES, TUBE_R, DOME } from './tubes.js';
import { SandPatch } from './sand.js';
import { Drape, GARMENTS, folds } from './cloth.js';
import { mug, cookiePlate, apple, book } from './table.js';
export const B = .9;                       // 墊材平均高度
export const CAGE = { x: 7, z: 4.5 };
export const TABLE = { x: 13, back: -7, front: 11 };
export const PILE = { y: -6.6, z: 15.2, rx: 6.5, rz: 3 };
export const DOOR = { a: 3.55, b: 5.25, end: 8.2 };
export const WHEEL = { x: 4.5, y: B + 1.98, z: -3.1, r: 1.9 };
export const HOUSE = { x: -5, z: -1.6, w: 3, d: 2.7, h: 1.42 };
export const LOG = { x: .9, z: -2.1, len: 2.9, r: 1.16 };
export const SAND = { x: -3.4, z: 2.5, r: 1.35 };
export const BOWL = { x: 1.1, z: 2.3, r: .62 };
export const SPOUT = { x: -1.75, y: B + .70, z: -3.55 };
export const DECK = B + 1.55;                 // 二樓平台高度
export const RAMP = { x0: -3.5, x1: -1.2, z: -1.7, w: .95 };
export const rampY = x => B + (DECK - B) * Math.min(1, Math.max(0, (RAMP.x1 - x) / (RAMP.x1 - RAMP.x0)));
export const NAPKIN = { x: -3.2, z: 8.2, rot: .2 };
export const BOOK = { x: -9.8, z: 3.2 };
export const ROPE = { x: 2.4, w: 1.5, bz: 13.25 };   // 從桌邊垂到地板的毛巾

const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, envMapIntensity: .5, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sh; return o; };
const box = (w, h, d, m, x, y, z, sh) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, sh);
const cyl = (r, h, m, x, y, z, n = 28) => mesh(new THREE.CylinderGeometry(r, r, h, n), m, x, y, z);

function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
}
const wood = (base, dark, rx, ry, n = 90) => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.strokeStyle = dark; g.globalAlpha = rnd(.04, .22); g.lineWidth = rnd(.5, 3); g.beginPath();
    const y = rnd(h), a = rnd(2, 9), f = rnd(.004, .012), p = rnd(6);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke();
  } g.globalAlpha = 1;
}, rx, ry);

export class World {
  constructor(scene, lite) {
    this.scene = scene; this.solids = []; this.husks = []; this.items = []; this.fx = []; this.lite = lite;
    this.lights(); this.room(); this.cage(); this.bedding(); this.wheel(); this.bottle(); this.tubes(); this.house(); this.log(); this.deco(); this.dishes(); this.table(); this.pile(); this.towel(); this.makeHand(); this.makeFx();
    this.restock();
  }
  add(o) { this.scene.add(o); return o; }
  // 實心物：box 或圓柱。climb = 可以抓著爬上去；top(x,z) = 曲面頂
  solid(o) { this.solids.push(o); return o; }
  boxS(x0, x1, z0, z1, y0, y1, o = {}) { return this.solid({ x0, x1, z0, z1, y0, y1, ...o }); }

  lights() {
    this.hemi = this.add(new THREE.HemisphereLight('#fff3e2', '#8d7258', .9));
    const l = this.lamp = this.add(new THREE.SpotLight('#ffdca8', 300, 60, .75, .7, 1.7));
    l.position.set(-7.5, 13, 9); l.target.position.set(0, 0, 0); this.add(l.target);
    l.castShadow = true; l.shadow.mapSize.setScalar(this.lite ? 1024 : 2048); l.shadow.camera.near = 4; l.shadow.camera.far = 40; l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 4;
    const m = this.moon = this.add(new THREE.DirectionalLight('#dfeaff', .8)); m.position.set(8, 7, -9);
    this.ceil = this.add(new THREE.PointLight('#fff1d8', 0, 80, 1.1)); this.ceil.position.set(3, 15, 6);
  }
  room() {
    this.scene.background = new THREE.Color('#e9dccb'); this.scene.fog = new THREE.Fog('#e9dccb', 34, 85);
    const wall = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#efe4d5'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '180,160,135'},.12)`; g.fillRect(rnd(w), rnd(h), 2, 2); } }, 10, 5);
    const wm = this.wallM = std('#fff', { map: wall, roughness: 1 });
    this.add(mesh(new THREE.PlaneGeometry(90, 44), wm, 0, 8, -15, false));
    for (const [x, z, a] of [[-30, 0, 1], [30, 0, -1], [0, 40, 2]]) this.add(mesh(new THREE.PlaneGeometry(90, 44), wm, x, 8, z, false)).rotation.y = a * Math.PI / 2;
    this.add(mesh(new THREE.PlaneGeometry(90, 70), std('#fff', { map: wood('#c9a67f', '#7a5534', 8, 8), roughness: .6 }), 0, -7, 10, false)).rotation.x = -Math.PI / 2;
    // 窗外的光和白窗框
    const win = canvasTex(256, 256, (g, w, h) => {
      const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#dcebf0'); a.addColorStop(1, '#fdf1d8'); g.fillStyle = a; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${120 + rnd(60) | 0},${160 + rnd(50) | 0},110,.22)`; g.beginPath(); g.arc(rnd(w), h - rnd(90), rnd(12, 34), 0, 7); g.fill(); }
    });
    this.winMat = new THREE.MeshBasicMaterial({ map: win, fog: false }); this.add(mesh(new THREE.PlaneGeometry(12, 11), this.winMat, -13, 9, -14.9, false));
    const fr = std('#fbf7f0'); for (const [w, h, x, y] of [[12.6, .4, -13, 14.6], [12.6, .6, -13, 3.4], [.4, 11.4, -19.2, 9], [.4, 11.4, -6.8, 9], [.22, 11, -13, 9]]) this.add(box(w, h, .4, fr, x, y, -14.8, false));
    // 層板與盆栽
    const oak = std('#fff', { map: wood('#d5b48c', '#8a6440', 2, 1, 50) }), leaf = std('#6f8f55', { roughness: .8 }), pot = std('#f4eee4', { roughness: .4 }), lg = new THREE.SphereGeometry(1, 10, 7);
    const plant = (x, y, z, k) => {
      this.add(mesh(new THREE.CylinderGeometry(.75 * k, .55 * k, 1.3 * k, 24), pot, x, y + .65 * k, z));
      for (let i = 0; i < 46; i++) { const a = rnd(6.3), rr = rnd(1.1) * k, l = this.add(mesh(lg, leaf, x + Math.cos(a) * rr, y + 1.4 * k + rnd(1.7) * k, z + Math.sin(a) * rr * .7, false)); l.scale.set(.42 * k, .07 * k, .24 * k); l.rotation.set(rnd(-.8, .8), rnd(6.3), rnd(-.8, .8)); }
    };
    this.add(box(14, .35, 2.4, oak, 12, 8.6, -13.6)); plant(8, 8.75, -13.6, 1.2); plant(16, 8.75, -13.6, .9);
    plant(22, -7, -9, 3.4); plant(-24, -7, -3, 3);
    for (const [x, c] of [[11, '#c9a27a'], [12, '#e7d9c4'], [13, '#a9b8a2']]) this.add(box(.7, 2.4, 1.7, std(c), x, 9.98, -13.6));
  }
  cage() {
    const { x: X, z: Z } = CAGE, H = 5;
    const glass = new THREE.MeshPhysicalMaterial({ color: '#f4fafb', transparent: true, opacity: .09, roughness: .03, metalness: 0, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide });
    const edge = new THREE.MeshStandardMaterial({ color: '#fdffff', transparent: true, opacity: .55, roughness: .06, envMapIntensity: 1.8, depthWrite: false });
    const white = std('#f5f1ea', { roughness: .28, envMapIntensity: .9 });
    const timber = std('#fff', { map: wood('#dfbe90', '#96703f', 1, 1, 40) });
    const pane = (w, h, x, y, z, ry = 0) => { const p = box(w, h, .05, glass, x, y, z, false); p.rotation.y = ry; p.renderOrder = 5; this.add(p); };
    const y0 = .95, gh = H - y0;
    pane(2 * X, gh, 0, y0 + gh / 2, -Z); pane(2 * Z, gh, -X, y0 + gh / 2, 0, Math.PI / 2); pane(2 * Z, gh, X, y0 + gh / 2, 0, Math.PI / 2);
    pane(DOOR.a + X, gh, (DOOR.a - X) / 2, y0 + gh / 2, Z); pane(X - DOOR.b, gh, (X + DOOR.b) / 2, y0 + gh / 2, Z); pane(DOOR.b - DOOR.a, H - 2.6, (DOOR.a + DOOR.b) / 2, 3.8, Z);
    // 上緣與四角的壓克力厚邊
    for (const z of [-Z, Z]) this.add(box(2 * X + .2, .18, .18, edge, 0, H, z, false));
    for (const x of [-X, X]) { this.add(box(.18, .18, 2 * Z, edge, x, H, 0, false)); for (const z of [-Z, Z]) this.add(box(.22, gh, .22, edge, x, y0 + gh / 2, z, false)); }
    // 後牆與側牆上的通風直條
    for (let i = -20; i <= 20; i++) if (i % 7) this.add(box(.07, 1.1, .08, edge, i * .32, 3.95, -Z, false));
    // 白色底盤（圓角外框）
    const tray = (w, d, x, z) => this.add(mesh(new THREE.BoxGeometry(w, 1.15, d), white, x, .5, z));
    tray(2 * X + .5, .24, 0, -Z - .06); tray(.24, 2 * Z + .1, -X - .13, 0); tray(.24, 2 * Z + .1, X + .13, 0);
    tray(DOOR.a + X + .25, .24, (DOOR.a - X) / 2 - .12, Z + .06); tray(X - DOOR.b + .25, .24, (X + DOOR.b) / 2 + .12, Z + .06);
    for (const x of [-X - .13, X + .13]) for (const z of [-Z - .06, Z + .06]) this.add(cyl(.2, 1.15, white, x, .5, z, 20));
    // 扣具
    for (const x of [-4.2, 0]) this.add(box(.75, .55, .2, white, x, 1.12, Z + .14));
    for (const z of [-2, 2]) for (const x of [-X - .2, X + .2]) this.add(box(.2, .55, .75, white, x, 1.12, z));
    // 掀開的上蓋
    const lid = this.add(new THREE.Group()); lid.position.set(0, H + .08, -Z); lid.rotation.x = -1.95;
    const lp = box(2 * X, .06, 2 * Z, glass, 0, 0, Z, false); lp.renderOrder = 5; lid.add(lp);
    for (const z of [0, 2 * Z]) lid.add(box(2 * X + .2, .2, .2, edge, 0, 0, z, false));
    for (const x of [-X, X]) lid.add(box(.2, .2, 2 * Z, edge, x, 0, Z, false));
    for (let i = 0; i < 3; i++) lid.add(box(2 * X - 1.4, .09, .09, edge, 0, .05, 2.2 + i * 2.2, false));
    // 外接的透明圓球艙
    const pod = this.add(new THREE.Group()); pod.position.set(X + 1.35, 2.35, -.8);
    const ball = mesh(new THREE.SphereGeometry(1.15, 40, 28), glass, 0, 0, 0, false); ball.renderOrder = 5; pod.add(ball);
    const t1 = mesh(new THREE.TorusGeometry(1.15, .09, 10, 48), white, 0, 0, 0); t1.rotation.x = Math.PI / 2; pod.add(t1);
    const neck = mesh(new THREE.CylinderGeometry(.62, .62, .55, 32, 1, true), std('#f5f1ea', { side: THREE.DoubleSide, roughness: .3 }), -1.1, 0, 0); neck.rotation.z = Math.PI / 2; pod.add(neck);
    pod.add(cyl(.34, .18, white, 0, 1.17, 0));
    // 小門與斜坡
    const D = (DOOR.a + DOOR.b) / 2, dw = DOOR.b - DOOR.a;
    for (const x of [DOOR.a - .08, DOOR.b + .08]) this.add(box(.16, 1.9, .18, white, x, 1.75, Z)); this.add(box(dw + .32, .16, .2, white, D, 2.68, Z));
    const dr = this.add(new THREE.Group()); dr.position.set(DOOR.b + .1, 1.75, Z + .08); dr.rotation.y = -2.15; dr.add(box(dw, 1.7, .05, glass, -dw / 2, 0, 0, false), mesh(new THREE.SphereGeometry(.09, 12, 8), white, -dw + .2, 0, .08));
    for (const y of [-.85, .85]) dr.add(box(dw, .08, .08, edge, -dw / 2, y, 0, false));
    const L = DOOR.end - Z, ramp = this.add(box(dw - .1, .08, Math.hypot(L, B), timber, D, B / 2 - .02, Z + L / 2)); ramp.rotation.x = Math.atan2(B, L);
    for (let i = 1; i < 9; i++) { const t = i / 9; this.add(box(dw - .2, .07, .08, std('#a87f52'), D, B * (1 - t) + .05, Z + L * t)); }
    const w = .1;
    this.boxS(-X, X, -Z - w, -Z + w, -1, 9); this.boxS(-X - w, -X + w, -Z, Z, -1, 9); this.boxS(X - w, X + w, -Z, Z, -1, 9);
    this.boxS(-X, DOOR.a, Z - w, Z + w, -1, 9); this.boxS(DOOR.b, X, Z - w, Z + w, -1, 9);
  }

  // ---- 墊材 ----
  bedding() {
    const nx = this.nx = 113, nz = this.nz = 73, X = CAGE.x, Z = CAGE.z;
    this.H = new Float32Array(nx * nz); this.mound = { x: 0, z: 0, a: 0 }; this.dirtyBox = null;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = -X + i * .125, z = -Z + j * .125;
      let h = B + Math.sin(x * 1.1 + 1) * Math.cos(z * 1.3) * .10 + Math.sin(x * 2.7 + z * 2.1) * .04 + .05;
      const k = this.firm(x, z); h = h * (1 - k) + B * k; this.H[j * nx + i] = h;
    }
    const tex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a58e72'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${rnd() < .6 ? '222,206,182' : '104,86,66'},${rnd(.15, .5)})`; g.beginPath(); g.ellipse(rnd(w), rnd(h), rnd(3, 11), rnd(2, 5), rnd(3), 0, 7); g.fill(); } }, 5, 3.2);
    const g = new THREE.PlaneGeometry(2 * X, 2 * Z, nx - 1, nz - 1); g.rotateX(-Math.PI / 2); this.bedG = g;
    const m = this.add(mesh(g, std('#fff', { map: tex, roughness: 1 }))); m.castShadow = false;
    // 紙屑
    const n = this.nf = this.lite ? 4500 : 11000, fg = new THREE.PlaneGeometry(.23, .075, 6, 2), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin((fp.getX(i) / .23 + .5) * Math.PI * 1.7) * .055); fg.computeVertexNormals();
    this.fl = this.add(new THREE.InstancedMesh(fg, std('#fff', { map: canvasTex(128, 48, (g, a, b) => { g.fillStyle = '#ece6dc'; g.fillRect(0, 0, a, b); for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(120,100,78,${rnd(.12, .5)})`; g.lineWidth = rnd(.5, 2); const y = rnd(b); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + rnd(-5, 5), 80, y + rnd(-5, 5), a, y + rnd(-6, 6)); g.stroke(); } }), side: THREE.DoubleSide, roughness: .8 }), n)); this.fl.castShadow = false; this.fl.receiveShadow = true; this.fl.frustumCulled = false;
    this.flk = []; const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let x, z; do { x = rnd(-X + .1, X - .1); z = rnd(-Z + .1, Z - .1); } while (Math.hypot(x - SAND.x, z - SAND.z) < SAND.r + .1 || Math.hypot(x - BOWL.x, z - BOWL.z) < BOWL.r + .1 || (this.firm(x, z) > .9 && Math.random() < .9));
      this.flk.push({ x, z, o: rnd(-.01, .07), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.57 + rnd(-.7, .7), rnd(-.7, .7), rnd(6.3), 'YXZ')), s: rnd(.6, 1.25) });
      this.fl.setColorAt(i, c.set(['#d9d0c2', '#bbae9b', '#e8e1d5', '#9d8c76'][i % 4]));
    }
    this.refresh(-X, X, -Z, Z);
  }
  // 道具底下的墊材不能挖
  firm(x, z) {
    const f = (d, r) => Math.min(1, Math.max(0, (r + .3 - d) / .3));
    const bx = (cx, cz, w, d) => f(Math.max(Math.abs(x - cx) - w, Math.abs(z - cz) - d), 0);
    return Math.max(f(Math.hypot(x - SAND.x, z - SAND.z), SAND.r), f(Math.hypot(x - BOWL.x, z - BOWL.z), BOWL.r), bx(HOUSE.x, HOUSE.z, HOUSE.w / 2, HOUSE.d / 2),
      bx(WHEEL.x, WHEEL.z, 1.3, .8), bx(LOG.x, LOG.z, LOG.len / 2, LOG.r), bx(4.4, 4.3, .9, .4), bx((RAMP.x0 + RAMP.x1) / 2, RAMP.z, (RAMP.x1 - RAMP.x0) / 2, RAMP.w / 2), f(Math.hypot(x + 6, z - 3.4), .7), f(Math.max(Math.abs(x) - 0, 0) > 6.8 ? 0 : 9, .1));
  }
  h(x, z) {
    const u = Math.min(this.nx - 1.001, Math.max(0, (x + CAGE.x) / .125)), v = Math.min(this.nz - 1.001, Math.max(0, (z + CAGE.z) / .125));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.H, n = this.nx, k = j * n + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b;
  }
  disp(x, z, h) { const m = this.mound; if (m.a < .005) return h; const d = ((x - m.x) ** 2 + (z - m.z) ** 2); return h + m.a * Math.exp(-d * 1.9); }
  refresh(x0, x1, z0, z1) {
    const P = this.bedG.attributes.position, N = this.bedG.attributes.normal, n = this.nx, cl = (v, m) => Math.min(m - 1, Math.max(0, v));
    const i0 = cl(Math.floor((x0 + CAGE.x) / .125), n), i1 = cl(Math.ceil((x1 + CAGE.x) / .125), n), j0 = cl(Math.floor((z0 + CAGE.z) / .125), this.nz), j1 = cl(Math.ceil((z1 + CAGE.z) / .125), this.nz);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * n + i; P.setY(k, this.disp(-CAGE.x + i * .125, -CAGE.z + j * .125, this.H[k])); }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const y = (a, b) => P.getY(cl(b, this.nz) * n + cl(a, n)), dx = y(i + 1, j) - y(i - 1, j), dz = y(i, j + 1) - y(i, j - 1), l = Math.hypot(dx, .25, dz); N.setXYZ(j * n + i, -dx / l, .25 / l, -dz / l);
    }
    P.needsUpdate = N.needsUpdate = true;
    const M = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3();
    this.flk.forEach((f, i) => { if (f.x < x0 || f.x > x1 || f.z < z0 || f.z > z1) return; M.compose(p.set(f.x, this.disp(f.x, f.z, this.h(f.x, f.z)) + f.o, f.z), f.q, s.setScalar(f.s)); this.fl.setMatrixAt(i, M); });
    this.fl.instanceMatrix.needsUpdate = true;
  }
  // 往前挖，土往後丟
  dig(x, z, yaw, amt) {
    const bx = x - Math.sin(yaw) * 1.1, bz = z - Math.cos(yaw) * 1.1, n = this.nx;
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < n; i++) {
      const X = -CAGE.x + i * .125, Z = -CAGE.z + j * .125, a = (X - x) ** 2 + (Z - z) ** 2, b = (X - bx) ** 2 + (Z - bz) ** 2; if (a > 2 && b > 2) continue;
      const k = j * n + i, fm = 1 - this.firm(X, Z);
      this.H[k] = Math.min(1.75, Math.max(.12, this.H[k] + fm * amt * (-Math.exp(-a * 6) + .62 * Math.exp(-b * 4.2) * (this.H[k] < 1.5 ? 1 : 0))));
    }
    // 太陡會滑下來
    const i0 = Math.max(1, ((x + CAGE.x - 1.8) / .125) | 0), i1 = Math.min(n - 2, ((x + CAGE.x + 1.8) / .125) | 0), j0 = Math.max(1, ((z + CAGE.z - 1.8) / .125) | 0), j1 = Math.min(this.nz - 2, ((z + CAGE.z + 1.8) / .125) | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const q of [1, -1, n, -n]) { const k = j * n + i, d = this.H[k] - this.H[k + q]; if (d > .16) { const m = (d - .16) * .22; this.H[k] -= m; this.H[k + q] += m; } }
    this.refresh(x - 2, x + 2, z - 2, z + 2);
  }
  setMound(x, z, a) {
    const m = this.mound; if (a < .005 && m.a < .005) return;
    const ox = m.x, oz = m.z; m.x = x; m.z = z; m.a = a; const R = 1.7;
    this.refresh(Math.min(x, ox) - R, Math.max(x, ox) + R, Math.min(z, oz) - R, Math.max(z, oz) + R);
  }

  wheel() {
    const W = WHEEL, g = this.wheelG = this.add(new THREE.Group()); g.position.set(W.x, W.y, W.z);
    // 青綠框、米色底板的靜音滾輪：內圈有止滑紋，底板上的圓點讓轉動看得出來
    const teal = std('#1e6f6b', { roughness: .32, envMapIntensity: 1 }), cream = std('#d9d0c0', { roughness: .55 }), orange = std('#d98a1f', { roughness: .4 });
    const ridge = canvasTex(512, 64, (c, a, b) => { c.fillStyle = '#a79b98'; c.fillRect(0, 0, a, b); for (let x = 0; x < a; x += 8) { c.fillStyle = '#8b7f82'; c.fillRect(x, 0, 3, b); c.fillStyle = '#c3b8b0'; c.fillRect(x + 3, 0, 1, b); } }, 3, 1);
    const drum = mesh(new THREE.CylinderGeometry(W.r, W.r, 1.3, 72, 1, true), std('#fff', { map: ridge, roughness: .6, side: THREE.DoubleSide }), 0, 0, 0, false); drum.rotation.x = Math.PI / 2; drum.receiveShadow = true; g.add(drum);
    const back = mesh(new THREE.CircleGeometry(W.r, 72), cream, 0, 0, -.65, false); back.receiveShadow = true; g.add(back);
    for (const z of [-.65, .65]) g.add(mesh(new THREE.TorusGeometry(W.r, .11, 16, 90), teal, 0, 0, z, false));
    g.add(mesh(new THREE.TorusGeometry(W.r * .52, .075, 14, 72), teal, 0, 0, -.6, false));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(mesh(new THREE.CircleGeometry(i ? .1 : .19, 24), i ? teal : orange, Math.cos(a) * W.r * .76, Math.sin(a) * W.r * .76, -.638, false)); }
    // 支架
    const white = std('#e9e4da', { roughness: .3 }), hub = cyl(.24, .3, white, W.x, W.y, W.z - .75); hub.rotation.x = Math.PI / 2; this.add(hub);
    for (const s of [-1, 1]) { const leg = this.add(box(.16, 2.3, .14, white, W.x + s * .55, B + .95, W.z - .85)); leg.rotation.z = s * .5; }
    this.add(box(2.6, .1, .3, white, W.x, B + .04, W.z - .85));
    this.counter(W.x, W.y, W.z - .56);
    this.wheelS = this.boxS(W.x - 1.25, W.x + 1.25, -4.5, W.z + .62, 0, B + 4, { wheel: true });
  }
  // 記圈器：裝在輪子中央（不跟著轉），液晶顯示圈數和時速
  counter(x, y, z) {
    const teal = std('#1e6f6b', { roughness: .3 }), cv = document.createElement('canvas'); cv.width = 384; cv.height = 276; this.lcdC = cv;
    const tex = this.lcdT = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const g = this.add(new THREE.Group()); g.position.set(x, y, z);
    const sh = new THREE.Shape(), w = .66, h = .48, r = .1; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
    g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelSize: .025, bevelThickness: .025 }), teal, 0, 0, -.06, false));
    g.add(box(1.16, .82, .03, std('#e6e1d6', { roughness: .4 }), 0, 0, .06, false));
    g.add(mesh(new THREE.PlaneGeometry(1.08, .776), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, .08, false));
    this.lcdV = ''; this.setCounter(0, 0);
  }
  setCounter(laps, kmh) {
    const key = `${laps}|${kmh.toFixed(1)}`; if (key === this.lcdV) return; this.lcdV = key;
    const c = this.lcdC.getContext('2d'); c.fillStyle = '#aebd98'; c.fillRect(0, 0, 384, 276);
    // 七段顯示器
    const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
    const digit = (x, y, w, h, t, ch) => {
      const P = { a: [x + t * .6, y, w - t * 1.2, t], g: [x + t * .6, y + h / 2 - t / 2, w - t * 1.2, t], d: [x + t * .6, y + h - t, w - t * 1.2, t], f: [x, y + t * .6, t, h / 2 - t * .9], b: [x + w - t, y + t * .6, t, h / 2 - t * .9], e: [x, y + h / 2 + t * .3, t, h / 2 - t * .9], c: [x + w - t, y + h / 2 + t * .3, t, h / 2 - t * .9] };
      for (const k in P) { c.fillStyle = ch !== ' ' && SEG[+ch].includes(k) ? '#1c231a' : 'rgba(28,35,26,.09)'; c.fillRect(...P[k]); }
    };
    const n = String(Math.min(9999, laps)).padStart(4, ' '); for (let i = 0; i < 4; i++) digit(22 + i * 68, 30, 56, 116, 14, n[i]);
    c.fillStyle = '#1c231a'; c.font = 'bold 56px sans-serif'; c.textBaseline = 'alphabetic'; c.fillText('圈', 306, 142);
    const [i0, d0] = kmh.toFixed(1).split('.'), sp = i0.padStart(2, ' '); digit(96, 182, 34, 66, 9, sp[0]); digit(138, 182, 34, 66, 9, sp[1]); c.fillStyle = '#1c231a'; c.fillRect(180, 240, 9, 9); digit(197, 182, 34, 66, 9, d0);
    c.font = 'bold 34px sans-serif'; c.fillText('km/h', 250, 248);
    this.lcdT.needsUpdate = true;
  }
  bottle() {
    // 透明水瓶配白色瓶蓋與掛架
    const g = this.add(new THREE.Group()), white = std('#f7f4ee', { roughness: .25, envMapIntensity: 1 }); g.position.set(SPOUT.x, B + 2.25, -3.95);
    const clear = new THREE.MeshPhysicalMaterial({ color: '#f2fbfc', transparent: true, opacity: .22, roughness: .02, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false });
    const body = mesh(new THREE.CylinderGeometry(.55, .55, 1.6, 36), clear, 0, .45, 0, false); body.renderOrder = 4; g.add(body);
    g.add(cyl(.6, .3, white, 0, 1.38, 0), cyl(.4, .16, white, 0, 1.6, 0), cyl(.58, .34, white, 0, -.48, 0), cyl(.34, .24, white, 0, -.74, 0));
    for (const y of [-.05, .95]) { const t = mesh(new THREE.TorusGeometry(.57, .045, 8, 40), white, 0, y, 0); t.rotation.x = Math.PI / 2; g.add(t); }
    g.add(box(.5, 1.8, .14, white, 0, .45, -.62));
    this.water = mesh(new THREE.CylinderGeometry(.5, .5, 1.0, 32), new THREE.MeshStandardMaterial({ color: '#a9d6e6', transparent: true, opacity: .38, roughness: .03, depthWrite: false }), 0, .2, 0, false); g.add(this.water);
    const steel = new THREE.MeshStandardMaterial({ color: '#e4e8ea', roughness: .12, metalness: .85, envMapIntensity: 2 });
    const a = new THREE.Vector3(SPOUT.x, B + 1.45, -3.85), b = new THREE.Vector3(SPOUT.x, SPOUT.y, SPOUT.z), t = this.add(cyl(.085, a.distanceTo(b), steel, ...a.clone().lerp(b, .5).toArray(), 16)); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
    this.add(mesh(new THREE.SphereGeometry(.07, 12, 8), steel, SPOUT.x, SPOUT.y, SPOUT.z));
    this.bub = [0, 1, 2].map(() => { const m = mesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: .8, roughness: 0 }), 0, -9, 0, false); g.add(m); return m; });
  }
  tubes() {
    const clear = new THREE.MeshPhysicalMaterial({ color: '#bfe4e8', transparent: true, opacity: .38, roughness: .05, clearcoat: 1, envMapIntensity: 2, depthWrite: false, side: THREE.DoubleSide });
    const teal = std('#1f7a78', { roughness: .3, envMapIntensity: 1 }), V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const route of ROUTES) {
      const c = route.curve, m = mesh(new THREE.TubeGeometry(c, 120, TUBE_R, 28, false), clear, 0, 0, 0, false); m.renderOrder = 4; this.add(m);
      const n = Math.max(3, Math.round(route.len / 2));
      for (let i = 0; i <= n; i++) { const t = i / n, q = this.add(mesh(new THREE.TorusGeometry(TUBE_R + .02, i && i < n ? .06 : .095, 12, 36), teal, ...c.getPointAt(t).toArray())); q.quaternion.setFromUnitVectors(V(0, 0, 1), c.getTangentAt(t)); }
    }
    // 貼地的管身不能從旁邊穿過去
    this.boxS(-6.9, -5.66, .1, 1.2, 0, B + 1.15); this.boxS(.35, 1.45, -4.5, -3.3, 0, B + 1.15); this.boxS(-5.9, -4.6, -2.15, -1.05, DECK - .1, DECK + 1.2);
    const tray = std('#e8e6e2', { roughness: .25, side: THREE.DoubleSide });
    this.add(mesh(new THREE.LatheGeometry([[0, .05], [1.25, .05], [1.35, .42], [1.48, .42], [1.4, 0]].map(a => new THREE.Vector2(...a)), 48), tray, -9.2, 0, 1.3));
    
    const dome = mesh(new THREE.SphereGeometry(1.4, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), clear, -9.2, .4, 1.3, false); dome.renderOrder = 4; this.add(dome);
    for (const a of [0, Math.PI / 2]) { const t = this.add(mesh(new THREE.TorusGeometry(1.41, .07, 10, 48, Math.PI), teal, -9.2, .4, 1.3)); t.rotation.y = a; }
    this.solid({ x: -9.2, z: 1.3, r: 1.48, y0: 0, y1: 9, dome: true });
  }

  house() {
    // 二樓木平台：底下是可以鑽進去的房間，上面是咖啡色屋頂的小木屋
    const h = HOUSE, t = .13, m = std('#fff', { map: wood('#e3c497', '#9a7244', 1, 1, 45), transparent: true }), r = this.roofM = std('#fff', { map: wood('#d9b684', '#8d6539', 1.6, .5, 55), transparent: true }), x = h.x, z = h.z, w = h.w / 2, d = h.d / 2, y = B + h.h / 2; this.frontM = m.clone();
    const dark = std('#fff', { map: wood('#8a5a38', '#45291a', 1, 1, 60) });
    this.add(box(h.w, h.h, t, m, x, y, z - d)); this.add(box(t, h.h, h.d, m, x - w, y, z)); this.add(box(t, h.h, h.d, m, x + w, y, z));
    const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, h.h); s.lineTo(w, h.h); s.lineTo(w, 0); s.lineTo(.72, 0); s.lineTo(.72, .55); s.absarc(0, .55, .72, 0, Math.PI, false); s.lineTo(-.72, 0);
    this.add(mesh(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, curveSegments: 18 }), this.frontM, x, B, z + d - t));
    this.roof = this.add(new THREE.Group());
    for (let i = 0; i < 7; i++) this.roof.add(box(h.w + .3, .13, (h.d + .2) / 7 - .025, r, x, DECK - .065, z - d - .1 + (i + .5) * (h.d + .2) / 7));
    // 圍欄
    const post = (px, pz) => this.add(cyl(.065, .5, dark, px, DECK + .25, pz, 10));
    for (let i = 0; i <= 8; i++) post(x - w + i * h.w / 8, z + d);
    for (let i = 1; i <= 6; i++) post(x - w, z + d - i * h.d / 6);
    this.add(box(h.w + .1, .08, .09, dark, x, DECK + .42, z + d)); this.add(box(.09, .08, h.d, dark, x - w, DECK + .42, z));
    // 上層小木屋
    const hx = x - .65, hz = z - .75, hw = 1.35, hh = .8, hd = .9;
    this.add(box(hw, hh, hd, std('#fff', { map: wood('#efd9b4', '#b08a5c', 1, 1, 30) }), hx, DECK + hh / 2, hz));
    const tri = new THREE.Shape(); tri.moveTo(-hw / 2, 0); tri.lineTo(hw / 2, 0); tri.lineTo(0, .55);
    this.add(mesh(new THREE.ExtrudeGeometry(tri, { depth: hd, bevelEnabled: false }), m.clone(), hx, DECK + hh, hz - hd / 2));
    const sl = Math.hypot(hw / 2, .55) + .18, ang = Math.atan2(.55, hw / 2);
    for (const k of [-1, 1]) { const p = this.add(box(sl, .12, hd + .25, dark, hx + k * hw * .27, DECK + hh + .3, hz)); p.rotation.z = -k * ang; }
    this.add(box(.38, .52, .05, dark, hx - .28, DECK + .26, hz + hd / 2));
    this.add(box(.4, .34, .05, std('#fdfaf2'), hx + .3, DECK + .46, hz + hd / 2)); this.add(box(.4, .04, .07, dark, hx + .3, DECK + .46, hz + hd / 2)); this.add(box(.04, .34, .07, dark, hx + .3, DECK + .46, hz + hd / 2));
    // 白瓷小碗
    this.add(cyl(.26, .2, std('#f7f4ee', { roughness: .2 }), x + .85, DECK + .1, z - .85));
    // 爬梯
    const L = RAMP.x1 - RAMP.x0, len = Math.hypot(L, DECK - B), rg = this.add(new THREE.Group()); rg.position.set((RAMP.x0 + RAMP.x1) / 2, (B + DECK) / 2 - .06, RAMP.z); rg.rotation.z = -Math.atan2(DECK - B, L);
    rg.add(box(len, .09, RAMP.w, r, 0, 0, 0));
    for (let i = 1; i < 10; i++) rg.add(box(.09, .07, RAMP.w, dark, -len / 2 + i * len / 10, .07, 0));
    for (const k of [-1, 1]) rg.add(box(len, .18, .08, r, 0, .03, k * RAMP.w / 2));
    const top = DECK, c = { climb: true, climbTo: top, house: true }, wy = B + h.h - .4;
    this.boxS(x - w, x + w, z - d - .07, z - d + .07, 0, wy, c); this.boxS(x - w - .07, x - w + .07, z - d, z + d, 0, wy, c); this.boxS(x + w - .07, x + w + .07, z - d, z + d, 0, wy, c);
    this.boxS(x - w, x - .72, z + d - .14, z + d, 0, wy, c); this.boxS(x + .72, x + w, z + d - .14, z + d, 0, wy, c);
    this.boxS(x - w - .15, x + w + .15, z - d - .1, z + d + .1, B + h.h, top, { roof: true });
    this.boxS(hx - hw / 2, hx + hw / 2, hz - hd / 2, hz + hd / 2, top, top + 1.3);
  }
  inHouse(p) { return Math.abs(p.x - HOUSE.x) < HOUSE.w / 2 && Math.abs(p.z - HOUSE.z) < HOUSE.d / 2 && p.y < B + 1; }
  inLog(p) { return Math.abs(p.x - LOG.x) < LOG.len / 2 && Math.abs(p.z - LOG.z) < LOG.r && p.y < B + .8; }
  log() {
    const L = LOG, bark = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d9b483'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = ['#b98d58', '#ebcc9d', '#c79e69', '#a87c4a'][i % 4]; g.globalAlpha = rnd(.15, .5); g.fillRect(rnd(w), rnd(h), rnd(10, 60), rnd(1, 6)); } g.globalAlpha = 1; }, 1.5, 2);
    const arc = (r0, r1) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI, false); s.absarc(0, 0, r0, Math.PI, 0, true); return new THREE.ExtrudeGeometry(s, { depth: L.len, bevelEnabled: false, curveSegments: 26 }); };
    const mk = (g, m) => { const o = mesh(g, m, L.x - L.len / 2, B - .05, L.z); o.rotation.y = Math.PI / 2; this.add(o); return o; };
    this.logM = std('#fff', { map: bark, bumpMap: bark, bumpScale: 2, roughness: 1, transparent: true }); this.logM.map.repeat.set(.5, .5);
    const ring = std('#dcbf98', { roughness: .9, transparent: true }); this.ringM = ring;
    mk(arc(1.02, L.r), [ring, this.logM]); mk(arc(1.005, 1.03), std('#c49a6d', { transparent: true }));
    const c = { climb: true, climbTo: B + L.r - .05, log: true }, x0 = L.x - L.len / 2, x1 = L.x + L.len / 2;
    this.boxS(x0, x1, L.z - L.r, L.z - 1.0, 0, B + .85, c); this.boxS(x0, x1, L.z + 1.0, L.z + L.r, 0, B + .85, c);
    this.boxS(x0, x1, L.z - L.r, L.z + L.r, B + .9, B + L.r - .05, { roof: true, top: (x, z) => B - .05 + Math.sqrt(Math.max(.02, L.r ** 2 - (z - L.z) ** 2)) });
  }
  deco() {
    // 木製圓圈玩具
    const m = std('#fff', { map: wood('#e0bd8c', '#96703f', 2, 1, 40) }), g = this.add(new THREE.Group()); g.position.set(-6, B + .62, 3.4); g.rotation.y = 1.15;
    for (const z of [-.35, .35]) g.add(mesh(new THREE.TorusGeometry(.62, .11, 14, 44), m, 0, 0, z));
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, c = cyl(.055, .7, m, Math.cos(a) * .62, Math.sin(a) * .62, 0, 10); c.rotation.x = Math.PI / 2; g.add(c); }
    this.solid({ x: -6, z: 3.4, r: .7, y0: 0, y1: B + 1.25 });
  }
  dishes() {
    const cer = std('#efe7dc', { roughness: .3, side: THREE.DoubleSide }), prof = (r, h, t) => new THREE.LatheGeometry([[0, .03], [r - t, .03], [r - t * .4, h], [r, h], [r + .03, 0]].map(a => new THREE.Vector2(...a)), 40);
    this.add(mesh(prof(SAND.r, .26, .1), cer, SAND.x, B - .02, SAND.z));
    this.sands = [new SandPatch(SAND.x, SAND.z, SAND.r - .09, B + .17, B + .035), new SandPatch(DOME.x, DOME.z, 1.26, DOME.floor + .09, DOME.floor - .03)]; for (const p of this.sands) this.add(p.mesh);
    this.add(mesh(prof(BOWL.r, .3, .1), std('#f7f4ee', { roughness: .18, side: THREE.DoubleSide }), BOWL.x, B - .02, BOWL.z));
    this.solid({ x: BOWL.x, z: BOWL.z, r: BOWL.r, y0: 0, y1: B + .28 });
  }
  table() {
    const T = TABLE, w = 2 * T.x, d = T.front - T.back, m = std('#fff', { map: wood('#d2ae84', '#8a6440', 2, 3, 110), roughness: .5 });
    const t = this.add(box(w, .5, d, m, 0, -.26, (T.front + T.back) / 2)); t.castShadow = false;
    for (const x of [-1, 1]) for (const z of [T.back + 1, T.front - 1]) this.add(box(.9, 7, .9, m, x * (T.x - 1), -3.8, z));
    const cup = mug(); cup.position.set(9.6, 0, -2); this.add(cup); this.steam = cup.userData.update; this.solid({ x: 9.6, z: -2, r: .97, y0: 0, y1: 9 });
    const pl = cookiePlate(); pl.position.set(9.3, 0, 5.2); this.add(pl); this.solid({ x: 9.3, z: 5.2, r: 1.45, y0: -1, y1: .16 });
    // 攤開倒蓋的書，可以躲
    const bk = book(); bk.position.set(BOOK.x, 0, BOOK.z); this.add(bk); for (const s of [-1, 1]) this.boxS(BOOK.x + s * 1.35 - .3, BOOK.x + s * 1.35 + .3, BOOK.z - 1.7, BOOK.z + 1.7, 0, 9);
    const ap = apple(); ap.position.set(-9.6, .9, -3.6); ap.scale.setScalar(.96); ap.rotation.y = .6; this.add(ap); this.solid({ x: -9.6, z: -3.6, r: .95, y0: 0, y1: 9 });
    // 格紋方巾：可以從邊邊鑽到底下
    const [poly, mat] = GARMENTS.napkin();
    this.napkin = new Drape(poly, { x: NAPKIN.x, z: NAPKIN.z, rot: NAPKIN.rot }, (x, z) => .05 + folds(x * .8, z * .8, .3) * .22, mat, .11, { thick: .035, warp: .03 }); this.add(this.napkin.mesh);
  }
  pileH(x, z) { const d = Math.hypot(x / PILE.rx, (z - PILE.z) / PILE.rz); return PILE.y + .25 + 1.5 * Math.max(0, 1 - d * d) + Math.sin(x * 1.7) * Math.cos(z * 1.9) * .18; }
  // 衣服堆的表面高度：鼠踩在衣服上面，上層衣服也靠它疊在下層之上
  topAt(x, z) { const G = this.grid, i = Math.round((x - G.x0) / G.c), j = Math.round((z - G.z0) / G.c); let t = -1e9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < G.nx && v < G.nz) t = Math.max(t, G.h[v * G.nx + u]); } return t; }
  pileTop(x, z) { const base = this.pileH(x, z) + .04; let s = 0; for (const [a, b] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]]) s += Math.max(this.pileH(x + a, z + b) + .04, this.topAt(x + a, z + b)) - this.pileH(x + a, z + b); return base - .04 + s / 5; }
  pile() {
    const G = this.grid = { c: .1, x0: -PILE.rx - 1.5, z0: PILE.z - PILE.rz - 1.5, nx: Math.ceil((PILE.rx + 1.5) * 20), nz: Math.ceil((PILE.rz + 1.5) * 20) }; G.h = new Float32Array(G.nx * G.nz).fill(-1e9);
    // 底下墊的是一床被子，上面攤著幾件衣物
    const W = 2 * PILE.rx + 1, D = 2 * PILE.rz + 1, g = new THREE.PlaneGeometry(W, D, 150, 76); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i) + PILE.z, edge = Math.min(1, Math.max(0, (1.15 - Math.hypot(x / (PILE.rx + .5), (z - PILE.z) / (PILE.rz + .5))) * 5));
      const U = (x / W + .5) * 6 * 256, V = (p.getZ(i) / D + .5) * 3 * 256, puff = Math.pow(Math.abs(Math.sin(Math.PI * (U + V) / 64) * Math.sin(Math.PI * (U - V) / 64)), .4);   // 和格紋車縫線對齊的鼓面
      p.setY(i, this.pileH(x, z) - .1 + folds(x, z, 1.7) * .4 * edge + puff * .08 * edge); p.setZ(i, z);
    }
    g.computeVertexNormals();
    const quilt = canvasTex(256, 256, (c) => { c.fillStyle = '#c9bfb2'; c.fillRect(0, 0, 256, 256); c.strokeStyle = 'rgba(110,96,84,.35)'; c.lineWidth = 3; for (let i = -256; i < 512; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 256, 256); c.moveTo(i + 256, 0); c.lineTo(i, 256); c.stroke(); } for (let i = 0; i < 2500; i++) { c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.07)'; c.fillRect(rnd(256), rnd(256), 2, 2); } }, 6, 3);
    const bed = this.add(mesh(g, std('#fff', { map: quilt, roughness: 1 }), 0, 0, 0)); bed.frustumCulled = false;
    this.quilt = Drape.wrap(bed, 0, PILE.z, 9);
    this.clothes = [];
    for (const [kind, args, x, z, rot, scale, layer] of [
      ['tee', ['#e9e4da'], -.9, 16.7, 2.7, .95, 0], ['jeans', [], -3.6, 15.5, 1.05, 1.3, 1], ['tee', ['#eee7df', '#b4534a'], 3.6, 15.4, -.35, 1.2, 1], ['sweater', ['#8a9a72'], .1, 15.2, .35, 1.4, 2],
      ['towel', ['#d8b06a'], -1.7, 13.8, .2, 1.05, 3], ['tee', ['#4f5b78'], 1.9, 13.9, 1.9, .8, 3], ['sock', ['#ebe6dd', '#b4534a'], -4.7, 14, .7, .85, 4], ['sock', ['#ebe6dd', '#b4534a'], 2.3, 16.7, 2.4, .85, 4], ['sock', ['#56506e', '#c9b8a0'], 4.9, 14.6, -1.2, .8, 4],
      ['sweater', ['#7c4a52'], -3.1, 17, -2.2, .9, 0], ['tee', ['#9db3bd'], 4.3, 16.4, 1.3, .85, 0], ['towel', ['#e4ddd0'], 1.6, 16.5, -.7, .9, 1], ['tee', ['#c98f7a'], -2.6, 14.9, -2.6, .75, 2],
    ].sort((a, b) => a[6] - b[6])) {
      const [poly, mat] = GARMENTS[kind](...args), seed = layer * 1.3 + x;
      const d = new Drape(poly, { x, z, rot, scale }, (X, Z) => { const bunch = kind === 'sock' ? 0 : .34 * Math.exp(-((X - x - Math.sin(seed * 5) * .7) ** 2 + (Z - z - Math.cos(seed * 3) * .5) ** 2) * 2.2); return Math.max(this.pileH(X, Z) + .11 + folds(X, Z, seed) * (kind === 'sock' ? .5 : 1.3) + bunch, this.topAt(X, Z) + .045); }, mat, kind === 'sock' ? .08 : .12, { thick: kind === 'sweater' || kind === 'towel' ? .11 : kind === 'jeans' ? .09 : .065, warp: kind === 'sock' ? .04 : .13, seed });
      d.layer = layer; this.add(d.mesh); this.clothes.push(d);
      const P = d.g.attributes.position;
      for (let i = 0; i < d.n; i++) { const a = Math.round((P.getX(i) - G.x0) / G.c), b = Math.round((P.getZ(i) - G.z0) / G.c); if (a >= 0 && b >= 0 && a < G.nx && b < G.nz) G.h[b * G.nx + a] = Math.max(G.h[b * G.nx + a], P.getY(i)); }
    }
  }
  // 鼠鑽到布底下時讓布鼓起來；lump 是 null 表示沒有
  drape(dt, table, pile) { this.napkin.update(dt, table); this.quilt.update(dt, pile && { ...pile, lift: -.07 }); for (const c of this.clothes) c.update(dt, pile && { ...pile, lift: c.layer * .02 }); }
  underNapkin(x, z) { const c = Math.cos(NAPKIN.rot), s = Math.sin(NAPKIN.rot), dx = x - NAPKIN.x, dz = z - NAPKIN.z, u = dx * c + dz * s, v = dx * s - dz * c; return Math.abs(u) < 2.35 && Math.abs(v) < 1.65; }

  // 掉到地板後自己爬回餐桌的路
  towel() {
    const { x, w, bz } = ROPE, pts = [[this.pileTop(x, bz) + .03, bz], [-4.5, 12.45], [-2.7, 11.8], [-1.1, 11.42], [-.3, 11.24], [.03, 11.1], [.07, 10.9], [.06, 10.2]];
    this.rope = new THREE.CatmullRomCurve3(pts.map(([y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
    const tex = canvasTex(256, 512, (g, W, H) => {
      g.fillStyle = '#e7b23e'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fbf3e2'; for (let y = 20; y < H; y += 64) { g.fillRect(0, y, W, 16); g.fillRect(0, y + 24, W, 5); }
      for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.22)' : 'rgba(110,70,10,.2)'; g.fillRect(rnd(W), rnd(H), 2, 3); }
    });
    const nx = 16, ny = 130, tail = 14, g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, v = new THREE.Vector3(), t = new THREE.Vector3();
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i, px = i / nx - .5;
      if (j < tail) { const z = bz + (tail - j) * .07; p.setXYZ(k, x + px * w, this.topAt(x + px * w, z) > -1e8 ? this.topAt(x + px * w, z) + .05 : this.pileH(x + px * w, z) + .11, z); continue; }   // 下擺攤在衣服堆上
      const u = (j - tail) / (ny - tail); this.rope.getPointAt(u, v); this.rope.getTangentAt(u, t);
      const f = Math.sin(px * 17 + u * 3) * .035 * Math.min(1, (1 - u) * 4);
      p.setXYZ(k, x + px * w * (1 + Math.sin(u * 9) * .025), v.y - t.z * f, v.z + t.y * f);
    }
    g.computeVertexNormals(); this.add(mesh(g, std('#fff', { map: tex, roughness: 1, side: THREE.DoubleSide }), 0, 0, 0));
  }

  // ---- 食物 ----
  dropSeed(x, y, z, kind) {
    kind = kind || (Math.random() < .62 ? 'sun' : Math.random() < .5 ? 'corn' : 'pump');
    if (this.items.length > 90) this.scene.remove(this.items.shift().m);
    const m = this.add(foodMesh(kind)); m.position.set(x, y, z); m.rotation.set(rnd(-.25, .25), rnd(6.3), rnd(-.25, .25), 'YXZ');
    const it = { m, kind, vy: 0, vx: 0, vz: 0, rest: false }; this.items.push(it); return it;
  }
  takeSeed(it) { this.scene.remove(it.m); this.items.splice(this.items.indexOf(it), 1); }
  // 新的一晚：沒囤起來的食物收掉，重新隨機撒在碗裡、籠子裡和餐桌上
  restock() {
    for (let i = this.items.length; i--;) if (!this.items[i].home) this.takeSeed(this.items[i]);
    for (let i = 0; i < 24; i++) this.dropSeed(BOWL.x + rnd(-.35, .35), B + .4 + i * .02, BOWL.z + rnd(-.35, .35));   // 至少夠塞滿黃金鼠的頰囊
    for (let i = 0; i < 6; i++) this.dropSeed(rnd(-2, 6), B + 1, rnd(.2, 4));
    const spots = [[8, 5.4], [9.6, 6.8], [-8, 7], [-10.4, 1.5], [0, 9], [2, 7.5], [5, 9], [-5.6, 9.6], [7.2, 8.2], [10.6, 1.8], [-10.8, 6], [4, 6.8], [-1, 6.2], [10.4, -4.6]];
    for (const [x, z] of spots.sort(() => Math.random() - .5).slice(0, 6)) this.dropSeed(x + rnd(-.3, .3), .5, z + rnd(-.3, .3), 'crumb');
  }
  // 剝開的瓜子殼：掉到地上，過一陣子不見
  husk(kind, p, vx, vz, top) {
    const m = shellMesh(kind, top); m.position.copy(p); m.rotation.set(rnd(-.4, .4), rnd(6.3), top ? Math.PI + rnd(-.5, .5) : rnd(-.5, .5)); this.scene.add(m);
    this.husks.push({ m, vx, vz, vy: rnd(.3, .9), t: 0 }); while (this.husks.length > 24) this.scene.remove(this.husks.shift().m);
  }
  fallHusks(dt) {
    this.husks = this.husks.filter(k => {
      const p = k.m.position; k.t += dt; if (k.vy !== null) { k.vy -= 14 * dt; p.x += k.vx * dt; p.z += k.vz * dt; p.y += k.vy * dt; const g = this.ground(p.x, p.z, p.y) + .06; if (p.y <= g && k.vy < 0) { p.y = g; k.vy = null; } }
      if (k.t < 30) return true; this.scene.remove(k.m); return false;
    });
  }
  // 地面高度：y 是目前高度，只認得腳底下的東西
  ground(x, z, y) {
    if (y < 1.6 && Math.hypot(x - DOME.x, z - DOME.z) < DOME.r - .1) return DOME.floor;
    let g;
    if (Math.abs(x) <= CAGE.x && Math.abs(z) <= CAGE.z) { g = this.h(x, z); if (Math.hypot(x - SAND.x, z - SAND.z) < SAND.r) g = B + .12; if (x > RAMP.x0 && x < RAMP.x1 && Math.abs(z - RAMP.z) < RAMP.w / 2) { const q = rampY(x); if (q <= y + .4 && q > g) g = q; } }
    else if (y < -1.5) g = Math.hypot(x / (PILE.rx + .5), (z - PILE.z) / (PILE.rz + .5)) < 1 ? this.pileH(x, z) : PILE.y - .3;
    else if (z > CAGE.z && z < DOOR.end && x > DOOR.a - .1 && x < DOOR.b + .1) { const r = B * (DOOR.end - z) / (DOOR.end - CAGE.z); g = r <= y + .4 ? r : 0; }
    else g = Math.abs(x) < TABLE.x && z > TABLE.back && z < TABLE.front ? 0 : PILE.y;
    for (const s of this.solids) { if (s.y1 > 8) continue; const t = s.top ? s.top(x, z) : s.y1; if (t > y + .28 || t < g) continue; if (s.r ? Math.hypot(x - s.x, z - s.z) < s.r : x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) g = t; }
    return g;
  }

  // ---- 人類的手 ----
  makeHand() {
    const g = this.hand = this.add(new THREE.Group()), sk = std('#e2b193', { roughness: .65 }), cap = (r, l, x, y, z, rx = 0, rz = 0) => { const m = mesh(new THREE.CapsuleGeometry(r, l, 6, 14), sk, x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
    const palm = mesh(new THREE.SphereGeometry(1, 24, 16), sk, 0, 1.6, -.3); palm.scale.set(1.15, .55, 1.15); g.add(palm);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .52; cap(.25, .9, x, 1.25, .85, .9); cap(.22, .7, x * .95, .55, 1.25, .15); }
    cap(.28, .9, -1.15, 1.05, .1, .3, -.35); cap(.24, .5, -1.2, .35, .45, .1, .1);
    const arm = cap(.62, 4, 0, 3.4, -2.6, -.75); arm.scale.x = 1.1; const sl = mesh(new THREE.CylinderGeometry(1.05, 1.3, 4.5, 24), std('#6f7fa0', { roughness: 1 }), 0, 5.2, -4.4); sl.rotation.x = -.75; g.add(sl);
    g.position.set(0, 30, 0); g.visible = false;
  }

  // ---- 粒子 ----
  makeFx() {
    const T = (d) => canvasTex(64, 64, d);
    this.fxT = {
      heart: T(g => { g.fillStyle = '#e8767a'; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(4, 34, 8, 10, 22, 12); g.bezierCurveTo(29, 13, 32, 20, 32, 22); g.bezierCurveTo(32, 20, 35, 13, 42, 12); g.bezierCurveTo(56, 10, 60, 34, 32, 54); g.fill(); }),
      z: T(g => { g.fillStyle = '#fff'; g.font = '900 46px sans-serif'; g.fillText('z', 18, 46); }),
      grain: T(g => { g.fillStyle = '#cbb088'; for (const [x, y, r] of [[22, 26, 9], [42, 38, 7], [34, 14, 5], [18, 46, 5], [46, 18, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }),
      dust: T(g => { const a = g.createRadialGradient(32, 32, 2, 32, 32, 30); a.addColorStop(0, 'rgba(228,208,172,.9)'); a.addColorStop(1, 'rgba(228,208,172,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); }),
      flake: T(g => { g.fillStyle = '#e4bd87'; g.beginPath(); g.ellipse(32, 32, 26, 13, .5, 0, 7); g.fill(); }),
      drop: T(g => { g.fillStyle = 'rgba(190,226,240,.95)'; g.beginPath(); g.arc(32, 32, 14, 0, 7); g.fill(); }),
    };
    for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.visible = false; this.add(s); this.fx.push({ s, t: 0, l: 1 }); } this.fxi = 0;
  }
  puff(kind, p, n = 1, o = {}) {
    for (let i = 0; i < n; i++) {
      const f = this.fx[this.fxi++ % this.fx.length], sp = o.sp ?? 1; f.s.material.map = this.fxT[kind]; f.s.material.needsUpdate = true; f.s.visible = true; f.t = 0; f.l = (o.life ?? 1) * rnd(.7, 1.2); f.sz = (o.size ?? .3) * rnd(.7, 1.2); f.g = o.g ?? 0;
      f.s.position.set(p.x + rnd(-.2, .2), p.y + rnd(-.05, .15), p.z + rnd(-.2, .2)); f.s.material.rotation = kind === 'flake' ? rnd(6) : 0; f.v = new THREE.Vector3(rnd(-1, 1) * sp + (o.vx || 0), (o.up ?? 1) * rnd(.7, 1.3), rnd(-1, 1) * sp + (o.vz || 0));
    }
  }
  update(dt, t) {
    this.steam?.(t);
    for (const f of this.fx) { if (!f.s.visible) continue; f.t += dt; if (f.t > f.l) { f.s.visible = false; continue; } f.v.y -= f.g * dt; f.s.position.addScaledVector(f.v, dt); const k = f.t / f.l; f.s.scale.setScalar(f.sz * (.6 + .6 * k)); f.s.material.opacity = Math.min(1, (1 - k) * 2); }
    this.fallHusks(dt);
    for (const it of this.items) {
      if (it.rest) { if (this.lastDig) it.m.position.y = this.restY(it); continue; }
      const p = it.m.position; it.vy -= 14 * dt; p.x += it.vx * dt; p.z += it.vz * dt; p.y += it.vy * dt; const g = this.restY(it); if (p.y <= g) { p.y = g; if (it.vy < -2) { it.vy *= -.3; it.vx *= .5; it.vz *= .5; } else it.rest = true; }
    } this.lastDig = false;
  }
  restY(it) { const p = it.m.position; if (Math.hypot(p.x - BOWL.x, p.z - BOWL.z) < BOWL.r) return B + .08 + (it.k ??= rnd(.14)); return this.ground(p.x, p.z, p.y) + .05; }
}
