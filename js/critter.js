// 七種小動物：外型參數、毛色花紋、毛髮著色器與動作骨架。全部由程式產生，沒有外部模型。
import * as THREE from '../vendor/three.module.min.js';
import { foodMesh, shellMesh, kernelMesh, SHELLED } from './food.js';
import { SKIN } from './skin.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// 平滑的假雜訊，讓花紋邊緣像真的毛
const wob = (p, f = 9, s = 0) =>
  (Math.sin(p.x * f + s) * Math.cos(p.y * f * 1.3 + s * 2) + Math.sin(p.z * f * 1.7 + p.x * f * .7 + s) * .6 + Math.sin(p.y * f * 2.9 + p.z * f * 2.3) * .35) / 2;

const C = hex => new THREE.Color(hex);
const lay = (c, hex, t) => c.lerp(C(hex), Math.min(1, Math.max(0, t)));

// ---- 物種資料 ----
// 座標：面向 +z，腳底 y=0。sz 是整體大小；pouch 是頰囊（或嘴巴）容量。
const BASE = {
  body: { r: [.40, .37, .50], c: [0, .40, -.14] },
  head: { r: [.29, .27, .29], c: [0, .47, .40] },
  muzzle: { r: [.145, .115, .14], c: [0, .39, .63] },
  cheek: { r: .165, c: [.145, .385, .49] },
  haunch: { r: .22, c: [.24, .26, -.28] },
  eye: { r: .045, d: [.70, .20, .66] },
  ear: { r: .115, h: 1.1, d: [.62, .80, -.12], out: .5, back: .15, color: '#8c7a70', inner: '#d9a49a' },
  paw: '#e6aaa2', nose: '#d98d8a', fur: .075, tail: null, whisker: .34,
};
export const SPECIES = {
  syrian: {
    name: '黃金鼠', en: 'Golden hamster', sz: 1.12, pouch: 20, hasPouch: true, speed: 1, sand: true, voice: 1,
    note: '照著你照片裡那隻做的：毛色直接取自照片，體型和五官位置照照片對齊。',
    // 以下外型數字是拿照片輪廓、眼睛、鼻子、耳朵位置反推出來的
    body: { r: [.483, .43, .535], c: [0, .416, -.11] },
    head: { r: [.359, .326, .228], c: [0, .559, .362] },
    muzzle: { r: [.175, .135, .12], c: [0, .381, .586] },
    cheek: { r: .181, c: [.151, .411, .412] },
    ear: { r: .128, h: 1.06, d: [.817, .679, -.009], out: .378, ry: .362, back: .05, color: '#836f5c', inner: '#5a4434' },
    eye: { r: .047, d: [.62, .272, .719], lid: '#3b302a' }, fur: .131, nose: '#a07874', paw: '#c2aaa6', whisker: .36,
    // 照片是從哪個角度拍的（投影用）
    photo: { yaw: .605, pitch: .35, roll: -.043, s: 262.95, tx: 187.55, ty: 263.11 },
    paint(p, c) {
      c.set('#948981');
      lay(c, '#857669', smooth(.62, .80, p.y) * .7 + wob(p, 13) * .25);
      lay(c, '#aaa19b', smooth(.52, .36, p.y) * .8);
      const rump = smooth(.24, .0, p.z + wob(p, 7, 2) * .09 + (p.y - .5) * .12);
      lay(c, '#e9e7e6', rump);
      lay(c, '#d9d5d2', smooth(.30, .17, p.y + wob(p, 10) * .04));
      lay(c, '#f3eeeb', smooth(.44, .58, p.z - Math.abs(p.x) * .3) * smooth(.54, .43, p.y));
      lay(c, '#ebe5e1', smooth(.45, .33, p.y) * smooth(.2, .44, p.z) * .9);
      lay(c, '#cdb8b3', smooth(.14, .05, Math.hypot(p.x, p.y - .49, p.z - .66)) * .7);
    },
    len: p => 1 + smooth(.1, -.35, p.z) * .6 - smooth(.35, .6, p.z) * .25,
  },
  djungarian: {
    name: '三線鼠', en: 'Djungarian hamster', sz: .86, pouch: 14, hasPouch: true, speed: 1.05, sand: true, voice: 1.25,
    note: '照你給的照片做的：灰褐色的背、深色背線、白肚子和白色小手。',
    body: { r: [.40, .37, .45], c: [0, .40, -.12] },
    ear: { r: .105, h: 1.1, d: [.62, .80, -.08], out: .5, back: .15, color: '#4d443f', inner: '#a88a82' },
    eye: { r: .05, d: [.70, .22, .66] }, fur: .085, tail: 'stub', paw: '#f0d9d2',
    paint(p, c) {
      c.set('#6f6258'); lay(c, '#94857a', .2 + wob(p, 17) * .5); lay(c, '#463b33', Math.max(0, wob(p, 26, 4)) * .55);
      const arch = .29 + .07 * Math.cos((p.z + .05) * 13);
      lay(c, '#b59c80', smooth(.07, 0, Math.abs(p.y - arch - .06)) * .55);
      lay(c, '#e9e4dd', smooth(arch + .03, arch - .03, p.y + wob(p, 14) * .025));
      lay(c, '#ece7e0', smooth(.56, .66, p.z) * smooth(.52, .42, p.y));
      lay(c, '#d8d0c8', smooth(.10, .05, Math.hypot(Math.abs(p.x) - .21, p.y - .49, p.z - .46)) * .7);
      lay(c, '#2a231f', smooth(.062, .02, Math.abs(p.x) + wob(p, 22) * .01) * smooth(.48, .60, p.y) * smooth(.66, .50, p.z));
    },
  },
  winterwhite: {
    name: '銀狐倉鼠', en: 'Winter white', sz: .88, pouch: 14, hasPouch: true, speed: 1, sand: true, voice: 1.2,
    note: '照你給的照片做的：圓滾滾的雪白身體，頭和背上有淡淡的銀灰色。',
    body: { r: [.43, .40, .46], c: [0, .42, -.12] },
    ear: { r: .1, h: 1.1, d: [.64, .78, -.08], out: .5, back: .15, color: '#a99c99', inner: '#e0b4ad' },
    eye: { r: .048, d: [.70, .20, .66] }, fur: .095, tail: 'stub', paw: '#f3d6d0', nose: '#e39a9c',
    paint(p, c) {
      c.set('#f4f2f0');
      const speck = Math.max(0, wob(p, 27, 1));
      lay(c, '#a7a2a3', smooth(.58, .76, p.y) * (.18 + speck * .9));
      lay(c, '#6f696a', smooth(.075, .015, Math.abs(p.x) + wob(p, 20) * .02) * smooth(.54, .66, p.y) * smooth(.62, .46, p.z) * .75);
      lay(c, '#8d8788', smooth(.09, .04, Math.hypot(Math.abs(p.x) - .08, p.y - .69, p.z - .44)) * (.25 + speck));
      lay(c, '#f7f5f3', smooth(.50, .40, p.y));
    },
  },
  robo: {
    name: '老公公倉鼠', en: 'Roborovski', sz: .70, pouch: 10, hasPouch: true, speed: 1.4, sand: true, voice: 1.5,
    note: '照你給的照片做的：沙黃色的背、白眉毛、白臉頰，最小也跑最快。',
    body: { r: [.39, .37, .40], c: [0, .39, -.08] },
    head: { r: [.30, .275, .28], c: [0, .46, .36] },
    muzzle: { r: [.14, .115, .13], c: [0, .39, .575] },
    cheek: { r: .172, c: [.145, .38, .45] },
    ear: { r: .12, h: 1.12, d: [.62, .80, -.08], out: .55, back: .1, color: '#b9a99a', inner: '#e6bfb4' },
    eye: { r: .054, d: [.70, .18, .66] }, fur: .085, paw: '#f3d8cd', nose: '#e59a9a',
    paint(p, c) {
      c.set('#c29b72'); lay(c, '#d9bb92', .2 + wob(p, 15) * .5); lay(c, '#6f5640', Math.max(0, wob(p, 28, 3)) * .8 * smooth(.45, .65, p.y));
      lay(c, '#f8f4ee', smooth(.40, .30, p.y + wob(p, 11) * .03));
      lay(c, '#f8f4ee', smooth(.48, .56, p.z) * smooth(.53, .45, p.y));
      lay(c, '#f8f4ee', smooth(.12, .07, Math.hypot(Math.abs(p.x) - .24, p.y - .43, p.z - .48)));
      lay(c, '#fffdf8', smooth(.095, .05, Math.hypot(Math.abs(p.x) - .13, (p.y - .61) * 1.35, (p.z - .53) * .8)));
    },
  },
  gerbil: {
    name: '沙鼠', en: 'Gerbil', sz: .98, pouch: 2, hasPouch: false, speed: 1.3, sand: true, voice: 1.1,
    note: '照你給的照片做的：淺金沙色、奶白肚子、大黑眼和粉紅色的粗尾巴。',
    body: { r: [.39, .37, .46], c: [0, .41, -.13] },
    head: { r: [.28, .255, .29], c: [0, .50, .39] },
    muzzle: { r: [.13, .105, .135], c: [0, .425, .625] },
    cheek: { r: .15, c: [.13, .41, .49] },
    haunch: { r: .23, c: [.21, .27, -.27] },
    ear: { r: .095, h: 1.05, d: [.74, .68, -.14], out: .75, back: .1, color: '#c9a58a', inner: '#dfaea0' },
    eye: { r: .058, d: [.70, .24, .66] }, fur: .09, tail: 'fat', paw: '#eeb6ae', nose: '#dd8f8e', dig: 1.7, whisker: .4,
    paint(p, c) {
      c.set('#c9a470'); lay(c, '#e2c696', .2 + wob(p, 15) * .5); lay(c, '#8a6c45', Math.max(0, wob(p, 30, 2)) * .65);
      lay(c, '#f7f1e6', smooth(.40, .30, p.y + wob(p, 12) * .03));
      lay(c, '#f7f0e4', smooth(.56, .66, p.z) * smooth(.52, .43, p.y));
      lay(c, '#f3e7cf', smooth(.11, .06, Math.hypot(Math.abs(p.x) - .17, p.y - .555, p.z - .56)) * .75);
      lay(c, '#f4ecdc', smooth(.10, .05, Math.hypot(Math.abs(p.x) - .25, p.y - .63, p.z - .29)));
    },
  },
  guinea: {
    name: '天竺鼠', en: 'Guinea pig', sz: 1.40, pouch: 1, hasPouch: false, speed: .78, sand: false, voice: .62,
    note: '照你給的照片做的：橘、黑、白三色，臉中間一道白，身體圓滾滾。',
    body: { r: [.42, .40, .59], c: [0, .41, -.12] },
    head: { r: [.29, .28, .32], c: [0, .48, .45] },
    muzzle: { r: [.19, .17, .17], c: [0, .41, .69] },
    cheek: { r: .18, c: [.13, .38, .55] },
    haunch: { r: .25, c: [.21, .27, -.38] },
    ear: { r: .13, h: .85, d: [.88, .46, -.14], out: 1.6, back: .25, color: '#4a342c', inner: '#a8746a' },
    eye: { r: .05, d: [.80, .28, .52] }, fur: .1, paw: '#c99a8e', nose: '#d29089', whisker: .3,
    paint(p, c) {
      c.set('#f4eee4');
      const w = wob(p, 6, 1) * .06, side = p.x + w * .4 > 0;
      const blaze = .05 + smooth(.55, .82, p.z) * .09;
      if (Math.abs(p.x) + w * .6 > blaze) lay(c, side ? '#b96a28' : '#2b211d', smooth(.14, .22, p.z + w) * smooth(.86, .76, p.z + w) * smooth(.32, .40, p.y + w));
      lay(c, side ? '#2b211d' : '#b96a28', smooth(-.18, -.26, p.z + w * 1.8) * smooth(.24, .34, p.y + w));
      lay(c, '#c98a45', smooth(.2, .7, wob(p, 19, 5)) * .25 * smooth(-.2, -.3, p.z));
      lay(c, '#f7f1e8', smooth(.64, .76, p.z) * smooth(.44, .36, p.y));
    },
  },
  rat: {
    name: '花枝鼠', en: 'Fancy rat', sz: 1.24, pouch: 2, hasPouch: false, speed: 1.12, sand: false, voice: .85,
    note: '照你給的照片做的：灰色帽子、臉中間一道白、大粉紅耳朵和長尾巴。',
    body: { r: [.335, .34, .56], c: [0, .38, -.17] },
    head: { r: [.235, .225, .33], c: [0, .47, .44] },
    muzzle: { r: [.11, .105, .185], c: [0, .405, .73] },
    cheek: { r: .125, c: [.095, .39, .57] },
    haunch: { r: .235, c: [.19, .26, -.34] },
    ear: { r: .15, h: 1.1, d: [.72, .68, -.20], out: .75, back: .05, color: '#c29a97', inner: '#e3aca6' },
    eye: { r: .048, d: [.80, .30, .52] }, fur: .05, tail: 'long', paw: '#eeb4ac', nose: '#e58f93', whisker: .46,
    paint(p, c) {
      c.set('#f4f0ea');
      const w = wob(p, 7, 3) * .05;
      const hood = smooth(.04, .14, p.z + w - (.44 - p.y) * .7) * smooth(.28, .36, p.y);
      const saddle = smooth(.13, .08, Math.abs(p.x) + w * .7) * smooth(.48, .58, p.y) * smooth(-.68, -.52, p.z);
      const blaze = smooth(.035, .075, Math.abs(p.x) - smooth(.5, .8, p.z) * .07 + w * .3);
      const g = Math.max(hood, saddle) * blaze * smooth(.86, .76, p.z);
      lay(c, '#77706c', g); lay(c, '#4f4945', g * Math.max(0, wob(p, 25, 2)) * .8);
    },
  },
};
export const ORDER = ['syrian', 'djungarian', 'winterwhite', 'robo', 'gerbil', 'guinea', 'rat'];
for (const k of ORDER) SPECIES[k] = { ...BASE, ...SPECIES[k], key: k };

// ---- 照片貼圖：把照片從拍攝角度投影回身上；另一側鏡射，拍不到的地方由周圍的毛色延伸 ----
let skin = null;
export function loadSkin() {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const tex = new THREE.Texture(im); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
      skin = { data: x.getImageData(0, 0, c.width, c.height).data, W: c.width, H: c.height / 2, tex }; res();
    };
    im.onerror = () => res(); im.src = SKIN;   // 讀不到就退回手繪花紋
  });
}
const camCache = {};
const camOf = s => camCache[s.key] ||= new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(s.photo.pitch, s.photo.yaw, s.photo.roll, 'ZXY'));
const _q = V(), _nq = V();
// 回傳這一點能用照片的比例（0~1），顏色寫進 out；half = 1 取下半張原圖
function photoAt(s, p, n, out, half = 0) {
  const M = camOf(s), c = s.photo, { data, W, H } = skin;
  _nq.set(p.x > 0 ? -n.x : n.x, n.y, n.z).applyMatrix4(M); _q.set(-Math.abs(p.x), p.y, p.z).applyMatrix4(M);
  const u = Math.min(W - 2, Math.max(0, c.s * _q.x + c.tx)), v = Math.min(H - 2, Math.max(0, c.ty - c.s * _q.y)) + half * H, x = u | 0, y = v | 0, fx = u - x, fy = v - y;
  const at = k => mix(mix(data[(y * W + x) * 4 + k], data[(y * W + x + 1) * 4 + k], fx), mix(data[((y + 1) * W + x) * 4 + k], data[((y + 1) * W + x + 1) * 4 + k], fx), fy) / 255;
  out.setRGB(at(0), at(1), at(2), THREE.SRGBColorSpace);
  return smooth(-.42, -.02, _nq.z);   // 輪廓邊緣也用照片（銀白的屁股就在邊上）
}
// 照片裡的顏色本來就帶光影，遊戲燈光只留一點明暗，不染色
const BAKE = `float bk = dot(outgoingLight, vec3(.3, .59, .11)) / max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .002);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * clamp(.9 + .12 * bk, .9, 1.12), uBake);
        #include <opaque_fragment>`;
function baked(m) {
  m.toneMapped = false;
  m.onBeforeCompile = sh => { sh.uniforms.uBake = { value: 1 }; sh.fragmentShader = 'uniform float uBake;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', BAKE); };
  return m;
}

// 趴下、蜷起來：uPose = (身體高度, 往兩側攤開, 頭放低多少, 屁股拉長)。頭部整顆平移，五官不變形
const POSE = `uniform vec4 uPose, uCurl; uniform vec2 uAxis; uniform vec3 uPivot; float gBend;
        vec2 bendYZ(vec2 p, vec2 c, float a) { vec2 d = p - c; float sn = sin(a), cs = cos(a); return c + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs); }
        vec3 poseIt(vec3 q) {
          float hd = smoothstep(uPivot.z - .32, uPivot.z + .1, q.z), face = smoothstep(uPivot.z - .14, uPivot.z + .18, q.z), low = 1. - smoothstep(.04, .42, q.y);
          // 身體往兩側攤成軟墊，越貼地的毛攤得越開；臉只微微變寬
          vec3 r = vec3(q.x * (1. + uPose.y * mix(1. + .35 * low, .2, face)), mix(q.y * uPose.x, q.y - uPose.z * smoothstep(0., .26, q.y), hd), q.z + min(q.z, 0.) * uPose.w);
          float bm = (q.z + .22) / .3, bg = uCurl.w * exp(-bm * bm); r.x *= 1. + .2 * bg; r.y = .42 + (r.y - .42) * (1. + .15 * bg);   // 站起來：下半身圓滾滾
          r.z += uCurl.z * smoothstep(uAxis.y - .25, uAxis.y + .08, r.z);            // 伸懶腰：前半身往前滑
          float m = (r.z - uAxis.y + .3) / .24; r.y *= 1. + uCurl.y * exp(-m * m);   // 背拱起來
          float tk = -uCurl.x * .6 * (1. - smoothstep(uAxis.y - .7, uAxis.y - .22, r.z));
          r.yz = bendYZ(r.yz, vec2(uAxis.x, uAxis.y - .35), tk);                      // 屁股往下收
          float th = uCurl.x * smoothstep(uAxis.y - .3, uAxis.y + .1, r.z);
          r.yz = bendYZ(r.yz, uAxis, th);                                             // 頭和胸口往肚子捲
          gBend = th + tk; if (uCurl.x > .001 && uCurl.w < .01) r.y = max(r.y, .012);
          return r;
        }`;

// ---- 身體外殼：平滑聯集的橢球，從中心往外找表面 ----
const ell = (p, c, r) => {
  const x = p.x - c[0], y = p.y - c[1], z = p.z - c[2];
  const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  const k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 < 1e-6 ? -r[0] : k0 * (k0 - 1) / k1;
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function sdf(s, p) {
  const q = V(Math.abs(p.x), p.y, p.z);
  let d = ell(p, s.body.c, s.body.r);
  d = smin(d, ell(p, s.head.c, s.head.r), .20);
  d = smin(d, ell(q, s.haunch.c, [s.haunch.r, s.haunch.r, s.haunch.r * 1.15]), .10);
  d = smin(d, ell(q, s.cheek.c, [s.cheek.r, s.cheek.r * .92, s.cheek.r]), .09);
  d = smin(d, ell(q, [.15, .17, s.head.c[2] - .17], [.09, .155, .12]), .08);
  d = smin(d, ell(p, [0, s.body.c[1] - .16, s.head.c[2] - .20], [s.body.r[0] * .72, s.body.r[1] * .60, .27]), .12); // 胸口 // 前腿
  return smin(d, ell(p, s.muzzle.c, s.muzzle.r), .09);
}
function hit(s, o, d) {
  let hi = 1.3, lo = 1.3;
  const p = V();
  for (; lo > 0; lo -= .03) { if (sdf(s, p.copy(d).multiplyScalar(lo).add(o)) < 0) break; hi = lo; }
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (sdf(s, p.copy(d).multiplyScalar(m).add(o)) < 0) lo = m; else hi = m; }
  return p.copy(d).multiplyScalar(hi).add(o).clone();
}
function grad(s, p) {
  const e = .004, q = V();
  const f = (x, y, z) => sdf(s, q.set(p.x + x, p.y + y, p.z + z));
  return V(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)).normalize();
}

const geoCache = {};
let blobTex;
function bodyGeometry(s) {
  if (geoCache[s.key]) return geoCache[s.key];
  const U = 72, W = 56, o = V(0, .42, .1), pos = [], nor = [], col = [], fur = [], chk = [], idx = [];
  const d = V(), c = new THREE.Color();
  const eye = hit(s, V(...s.head.c), V(...s.eye.d).normalize());
  for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
    const th = j / W * Math.PI, ph = i / U * Math.PI * 2;
    d.set(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th));
    const p = hit(s, o, d), n = grad(s, p);
    s.paint(p, c);
    if (!(s.photo && skin)) c.multiplyScalar(mix(.66, 1, smooth(.02, .36, p.y)) * (1 - .16 * smooth(.14, .02, Math.abs(p.y - (s.head.c[1] - .2))) * smooth(.2, .5, p.z)));
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b);
    // 鼻子、眼睛周圍毛短，屁股毛長
    let l = s.fur * (s.len ? s.len(p) : 1);
    const mz = s.muzzle.c[2];
    l *= mix(1, .30, smooth(mz - .16, mz + .06, p.z));
    l *= mix(1, .55, smooth(s.head.c[2] - .15, s.head.c[2] + .1, p.z));
    l *= smooth(s.eye.r * .7, s.eye.r * 2.6, Math.hypot(Math.abs(p.x) - eye.x, p.y - eye.y, p.z - eye.z)) * .9 + .1;
    if (p.y < .12) l *= .7;
    if (s.photo) { const e = hit(s, V(...s.head.c), V(...s.ear.d).normalize()); l *= .85 + .15 * smooth(.05, .19, Math.hypot(Math.abs(p.x) - e.x, p.y - e.y - .02, p.z - e.z)); }
    fur.push(l);
    const q = Math.hypot(Math.abs(p.x) - s.cheek.c[0] - .1, p.y - s.cheek.c[1], (p.z - s.cheek.c[2] + .06) * .8);
    chk.push(smooth(.27, .02, q));
    if (j < W && i < U) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  if (s.photo && skin) {
    photoColors(s, pos, nor, col, U, W);
    const cream = new THREE.Color('#e2d6c8');   // 下巴和肚子朝下的毛照片拍到的是陰影，站起來會露出來，改回奶油白
    for (let i = 0; i < pos.length; i += 3) {
      const k = smooth(.12, -.55, nor[i + 1]) * smooth(-.5, -.15, pos[i + 2]) * smooth(.54, .34, pos[i + 1]) * .92;
      if (k > 0) { col[i] = mix(col[i], cream.r, k); col[i + 1] = mix(col[i + 1], cream.g, k); col[i + 2] = mix(col[i + 2], cream.b, k); }
    }
  }
  const g = new THREE.BufferGeometry();
  const at = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  at('position', pos, 3); at('normal', nor, 3); at('color', col, 3); at('aFur', fur, 1); at('aCheek', chk, 1);
  g.setIndex(idx);
  return geoCache[s.key] = g;
}

function photoColors(s, pos, nor, col, U, W) {
  const n = pos.length / 3, p = V(), m = V(), c = new THREE.Color(), seen = new Float32Array(n), shot = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    p.fromArray(pos, i * 3); m.fromArray(nor, i * 3); seen[i] = photoAt(s, p, m, c); c.toArray(shot, i * 3);
    if (seen[i] > .6) c.toArray(col, i * 3);
  }
  // 沒拍到的面：從旁邊拍到的毛色慢慢暈過去
  for (let it = 0; it < 300; it++) for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
    const a = j * (U + 1) + i; if (seen[a] > .6) continue;
    const l = j * (U + 1) + (i + U - 1) % U, r = j * (U + 1) + (i + 1) % U, up = Math.max(0, j - 1) * (U + 1) + i, dn = Math.min(W, j + 1) * (U + 1) + i;
    for (let k = 0; k < 3; k++) col[a * 3 + k] = (col[l * 3 + k] + col[r * 3 + k] + col[up * 3 + k] + col[dn * 3 + k]) / 4;
  }
  for (let i = 0; i < n * 3; i++) col[i] = mix(col[i], shot[i], seen[i / 3 | 0]);
}

// ---- 毛髮：一根根小圓錐的高度圖，一層層往外疊 ----
let furTex;
function furTexture() {
  if (furTex) return furTex;
  const N = 256, data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { data[i * 4 + 1] = 128; data[i * 4 + 3] = 255; }
  for (let k = 0; k < 8000; k++) {
    const x = Math.random() * N, y = Math.random() * N, r = 1.5 + Math.random() * 1.4, h = .45 + Math.random() * .55, tone = Math.random() * 255;
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const px = Math.floor(x) + a, py = Math.floor(y) + b, dist = Math.hypot(px + .5 - x, py + .5 - y);
      if (dist > r) continue;
      const i = (((py + N) % N) * N + (px + N) % N) * 4, v = Math.min(255, h * (1.12 - .85 * dist / r) * 255);
      if (v > data[i]) { data[i] = v; data[i + 1] = tone; }
    }
  }
  furTex = new THREE.DataTexture(data, N, N);
  furTex.wrapS = furTex.wrapT = THREE.RepeatWrapping;
  furTex.magFilter = THREE.LinearFilter; furTex.minFilter = THREE.LinearMipmapLinearFilter;
  furTex.generateMipmaps = true; furTex.needsUpdate = true;
  return furTex;
}
function furMaterial(u, s) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, envMapIntensity: .6, alphaToCoverage: true });
  const use = !!(s.photo && skin), c = s.photo || {}; m.toneMapped = !use;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, { uBake: { value: use ? 1 : 0 }, uPhoto: { value: use ? skin.tex : null }, uCam: { value: new THREE.Matrix3().setFromMatrix4(use ? camOf(s) : new THREE.Matrix4()) }, uFit: { value: V(c.s || 0, c.tx || 0, c.ty || 0) }, uSize: { value: new THREE.Vector2(use ? skin.W : 1, use ? skin.H : 1) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aLayer, aFur, aCheek; ${POSE} uniform mat3 uHead; uniform vec2 uNeck; uniform float uPuff, uSway;
        varying vec3 vRest, vRestN; varying float vLay;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float hw = smoothstep(uNeck.x, uNeck.y, position.z);
        mat3 hm = mat3(1.) * (1. - hw) + uHead * hw;
        vRestN = objectNormal; objectNormal = normalize(hm * objectNormal);
        poseIt(uPivot + hm * (position - uPivot)); objectNormal.yz = bendYZ(objectNormal.yz, vec2(0.), gBend);`)
      .replace('#include <begin_vertex>', `
        vRest = position; vLay = aLayer;
        vec3 transformed = position + aCheek * uPuff * vec3(sign(position.x) * .15, -.035, -.02);
        transformed = poseIt(uPivot + hm * (transformed - uPivot));
        vec3 comb = hm * vec3(sin(position.y * 9. + uSway) * .12, -.30, -.75); comb.yz = bendYZ(comb.yz, vec2(0.), gBend);
        transformed += (objectNormal + comb * aLayer) * aFur * aLayer * .42;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uFur, uPhoto; uniform float uBake; uniform mat3 uCam; uniform vec3 uFit; uniform vec2 uSize; varying vec3 vRest, vRestN; varying float vLay;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vRestN);
        vec2 fuv = (an.x > an.y && an.x > an.z) ? vRest.yz : (an.y > an.z ? vRest.xz : vRest.xy);
        vec4 fr = texture2D(uFur, fuv * 1.75);
        if (vLay > 0.) { float cv = clamp((fr.r - vLay) / max(fwidth(fr.r) * .9, .04) + .5, 0., 1.); if (cv < .05) discard; diffuseColor.a = cv; }
        if (uBake > 0.) {
          vec3 q = uCam * vec3(-abs(vRest.x), vRest.y, vRest.z), nq = uCam * normalize(vec3(vRest.x > 0. ? -vRestN.x : vRestN.x, vRestN.y, vRestN.z));
          vec2 px = vec2(uFit.x * q.x + uFit.y, uFit.z - uFit.x * q.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uPhoto, vec2(px.x / uSize.x, 1. - clamp(px.y, 0., uSize.y - 1.) / (uSize.y * 2.))).rgb, smoothstep(-.42, -.02, nq.z));
        }
        diffuseColor.rgb *= mix(mix(.76, 1.04, vLay) * (.92 + .16 * fr.g), mix(.95, 1.02, vLay) * (.985 + .03 * fr.g), uBake);`)
      .replace('#include <opaque_fragment>', `
        float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.);
        outgoingLight += diffuseColor.rgb * rim * .08;
        ${BAKE}`);
  };
  return m;
}

// ---- 一根一根的毛：依面積撒在體表，順著「鼻子 → 尾巴」的方向倒伏 ----
const hairCache = {};
function hairGeometry(s, base, count) {
  const id = s.key + count; if (hairCache[id]) return hairCache[id];
  const A = n => base.attributes[n].array, P = A('position'), N = A('normal'), C = A('color'), F = A('aFur'), K = A('aCheek'), I = base.index.array;
  const tri = I.length / 3, cum = new Float32Array(tri), a = V(), b = V(), c = V(); let area = 0;
  for (let t = 0; t < tri; t++) { a.fromArray(P, I[t * 3] * 3); b.fromArray(P, I[t * 3 + 1] * 3); c.fromArray(P, I[t * 3 + 2] * 3); area += b.sub(a).cross(c.sub(a)).length() / 2; cum[t] = area; }
  const root = new Float32Array(count * 3), nrm = new Float32Array(count * 3), flow = new Float32Array(count * 3), col = new Float32Array(count * 3), prm = new Float32Array(count * 4);
  const nose = V(0, s.muzzle.c[1], s.muzzle.c[2] + s.muzzle.r[2]), p = V(), n = V(), d = V(), jit = V(), tc = new THREE.Color(), pc = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const x = Math.random() * area; let lo = 0, hi = tri - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const i0 = I[lo * 3], i1 = I[lo * 3 + 1], i2 = I[lo * 3 + 2], w = 1 - u - v, at = (Q, sz, q) => Q[i0 * sz + q] * w + Q[i1 * sz + q] * u + Q[i2 * sz + q] * v;
    p.set(at(P, 3, 0), at(P, 3, 1), at(P, 3, 2)); n.set(at(N, 3, 0), at(N, 3, 1), at(N, 3, 2)).normalize();
    d.copy(p).sub(nose).normalize(); d.y -= .35 + .5 * smooth(.45, .2, p.y); d.z -= .35;
    d.add(jit.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.32));
    d.x += wob(p, 17, 1) * .45; d.y += wob(p, 19, 3) * .45; d.z += wob(p, 23, 5) * .45;   // 毛一撮一撮地倒
    d.addScaledVector(n, -d.dot(n)).normalize();
    p.toArray(root, k * 3); n.toArray(nrm, k * 3); d.toArray(flow, k * 3);
    const use = s.photo && skin, pick = Math.random(), tone = use ? (pick < .05 ? 1.12 : pick < .1 ? .88 : .95 + Math.random() * .1) : .84 + Math.random() * .34;
    const len = at(F, 1, 0) * (use ? .6 + Math.random() * .55 : .8 + Math.random() * .8) * (1 + wob(p, 31, 7) * .35) + .012;
    tc.setRGB(at(C, 3, 0), at(C, 3, 1), at(C, 3, 2)); if (use) { const w = photoAt(s, jit.copy(p).addScaledVector(d, len * .7), n, pc); tc.lerp(pc, w); }
    for (let q = 0; q < 3; q++) col[k * 3 + q] = Math.min(1, (q ? q > 1 ? tc.b : tc.g : tc.r) * tone);
    prm[k * 4] = len; prm[k * 4 + 1] = at(K, 1, 0); prm[k * 4 + 2] = Math.random(); prm[k * 4 + 3] = .14 + Math.random() * .34;
  }
  const g = new THREE.InstancedBufferGeometry(), SEG = 3, tv = [], ix = [];
  for (let q = 0; q <= SEG; q++) { tv.push(q / SEG, -1, 0, q / SEG, 1, 0); if (q < SEG) { const o = q * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(tv.map((_, q) => q % 3 === 2 ? 1 : 0), 3)); g.setIndex(ix);
  for (const [nm, arr, sz] of [['iRoot', root, 3], ['iNrm', nrm, 3], ['iFlow', flow, 3], ['iCol', col, 3], ['iPrm', prm, 4]]) g.setAttribute(nm, new THREE.InstancedBufferAttribute(arr, sz));
  g.instanceCount = count;
  return hairCache[id] = g;
}
function hairMaterial(u, width, s) {
  const use = !!(s.photo && skin), m = new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0, envMapIntensity: .55, side: THREE.DoubleSide, alphaToCoverage: use });
  m.toneMapped = !use;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, { uWidth: { value: width }, uBake: { value: use ? 1 : 0 } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 iRoot, iNrm, iFlow, iCol; attribute vec4 iPrm; ${POSE}
        uniform mat3 uHead; uniform vec2 uNeck; uniform float uPuff, uSway, uWidth, uBake; varying vec3 vHair; varying float vT;`)
      .replace('#include <beginnormal_vertex>', `
        float hw = smoothstep(uNeck.x, uNeck.y, iRoot.z);
        mat3 hm = mat3(1.) * (1. - hw) + uHead * hw;
        vec3 sn = normalize(hm * iNrm), fl = normalize(hm * iFlow);
        vec3 objectNormal = normalize(sn + fl * .25);`)
      .replace('#include <begin_vertex>', `
        float t = position.x, L = iPrm.x, lift = iPrm.w;
        vec3 root = iRoot + iPrm.y * uPuff * vec3(sign(iRoot.x) * .15, -.035, -.02);
        root = poseIt(uPivot + hm * (root - uPivot));
        sn.yz = bendYZ(sn.yz, vec2(0.), gBend); fl.yz = bendYZ(fl.yz, vec2(0.), gBend); root -= sn * .006;
        float sway = sin(uSway + iPrm.z * 6.283) * .05;
        vec3 side0 = normalize(cross(sn, fl));
        vec3 pos = root + L * (fl * t * 1.1 + sn * (lift * 2. * t - lift * 1.1 * t * t) + side0 * sway * t * t);
        vec3 dir = fl * 1.1 + sn * (lift * 2. - lift * 2.2 * t);
        vec3 camO = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
        #ifdef USE_INSTANCING
        camO = (inverse(modelMatrix * instanceMatrix) * vec4(cameraPosition, 1.)).xyz;
        #endif
        vec3 side = normalize(cross(dir, camO - pos));
        vec3 transformed = pos + side * position.y * uWidth * (1. - t * .85);
        vT = t; vHair = iCol * mix(mix(.66, 1.16, t), mix(.9, 1.1, t), uBake);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uBake; varying vec3 vHair; varying float vT;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= vHair; diffuseColor.a = 1. - smoothstep(.3, 1., vT) * .42 * uBake;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal *= faceDirection;`)
      .replace('#include <opaque_fragment>', `
        float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.);
        outgoingLight += diffuseColor.rgb * rim * .28;
        ${BAKE}`);
  };
  return m;
}

function earGeometry(r, h, petal, back) {
  const R = 7, S = 20, pos = [], uv = [], idx = [], lo = petal ? -r * .8 : -r * h * .25, hi = petal ? r * h * 1.95 : r * h * 1.75, W = petal ? r * .92 : r;
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const t = i / R, a = j / S * Math.PI * 2, co = Math.cos(a), si = Math.sin(a), up = Math.max(0, si), dn = Math.max(0, -si), mid = petal ? r * .95 : (lo + hi) / 2;
    const x = co * t * W * (petal ? 1 - .14 * dn * dn * dn - .16 * up * up * up : 1), y = mid + si * t * (si > 0 ? hi - mid : mid - lo);
    let z = (t * t - 1) * r * .42 + t * t * co * co * r * .12 + up * t * t * r * .1 + dn * t * r * .25;
    if (petal) { const root = smooth(r * .7, -r * .5, y); z += root * (x / W) * (x / W) * r * .75; }   // 根部兩側往前捲
    if (back) z -= r * .26 * (1 - t * t * t * t);                                                        // 背面鼓出去，邊緣和正面收在一起
    pos.push(x, y, z); uv.push(x / (2 * W) + .5, (y - lo) / (hi - lo));
    if (i < R && j < S) { const p = i * (S + 1) + j, q = p + S + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// 耳朵貼圖：膚色底、根部耳道的陰影、順著耳尖長的細短毛
function earTexture(skinColor, strand, fur) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = skinColor; x.fillRect(0, 0, 256, 256);
  const shade = (cx, cy, R, a) => { const g = x.createRadialGradient(cx, cy, 4, cx, cy, R); g.addColorStop(0, `rgba(30,14,10,${a})`); g.addColorStop(1, 'rgba(30,14,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); };
  shade(118, 205, 105, .55); shade(70, 150, 90, .22);
  for (let i = 0; i < 700; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(255,225,215,.10)' : 'rgba(60,30,25,.10)'; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 0, 7); x.fill(); }
  x.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const px = Math.random() * 256, py = Math.random() * 270, dark = Math.random() < .22, a = -Math.PI / 2 + (px - 128) / 128 * .55 + (Math.random() - .5) * .5, L = 6 + Math.random() * 11;
    x.globalAlpha = dark ? .28 : .2 + Math.random() * .5 * (py < 190 ? 1 : .45); x.strokeStyle = dark ? '#3a241d' : strand; x.lineWidth = .8 + Math.random() * .9;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke();
  }
  // 下緣和頭上的毛同色，再往上長出幾撮，看起來是從頭皮長出來的
  x.globalAlpha = 1; const g = x.createLinearGradient(0, 256, 0, 96); g.addColorStop(0, fur); g.addColorStop(.42, fur); g.addColorStop(1, fur + '00'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = fur;
  for (let i = 0; i < 700; i++) {
    const px = Math.random() * 256, py = 150 + Math.random() * 90, a = -Math.PI / 2 + (px - 128) / 128 * .4 + (Math.random() - .5) * .5, L = 14 + Math.random() * 30;
    x.globalAlpha = .45 + Math.random() * .5; x.lineWidth = 1 + Math.random() * 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const _qb = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0);
const sph = new THREE.SphereGeometry(1, 20, 14), sphLo = new THREE.SphereGeometry(1, 10, 8);

function pawMesh(color, size, len, toes) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, roughness: .55 }), claw = new THREE.MeshStandardMaterial({ color: '#efe3da', roughness: .4 });
  const add = (mat, sx, sy, sz, x, y, z, ry) => { const o = new THREE.Mesh(sphLo, mat); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  add(m, size * .52, size * .32, size * len * .8, 0, size * .36, -size * .1, 0);   // 窄窄的掌心
  const spread = toes > 4 ? .34 : .38, front = size * (len * .5);
  for (let i = 0; i < toes; i++) {
    const a = (i - (toes - 1) / 2) * spread, L = size * (Math.abs(i - (toes - 1) / 2) < 1 ? 1.15 : .9), x = Math.sin(a), z = Math.cos(a);
    const at = d => [x * size * .3 + x * d, front + z * d];
    let [px, pz] = at(L * .5); add(m, size * .13, size * .13, L * .56, px, size * .24, pz, a);
    [px, pz] = at(L * 1.0); add(m, size * .15, size * .14, size * .17, px, size * .21, pz, a);   // 指腹
    [px, pz] = at(L * 1.19); add(claw, size * .045, size * .045, size * .16, px, size * .2, pz, a);
  }
  g.traverse(o => { o.castShadow = o.isMesh; });
  return g;
}

// ---- 手臂和後腿：從身體裡伸到掌心，蓋滿毛；兩端位置每一格更新 ----
const LIMB = `uniform vec3 uA, uB, uBow; uniform vec2 uRad; uniform float uBake; vec3 lPos, lN, lD;
        void limb(float s, float a, float cap) {
          vec3 ax = uB - uA; float L = max(length(ax), 1e-4); lD = ax / L;
          vec3 U = normalize(cross(lD, abs(lD.y) > .95 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), W = cross(U, lD), n = U * cos(a) + W * sin(a);
          lN = n * cos(cap) + lD * sin(cap);
          lPos = uA + lD * (s * L) + uBow * sin(clamp(s, 0., 1.) * 3.14159) + lN * mix(uRad.x, uRad.y, smoothstep(0., .85, s));
        }`;
const limbGeo = {};
function limbCore() {
  if (limbGeo.core) return limbGeo.core;
  const pos = [], idx = [], SEG = 12, rings = [[0, 0], [.2, 0], [.4, 0], [.6, 0], [.8, 0], [1, 0], [1, .5], [1, 1], [1, 1.45]];
  for (const [s, cap] of rings) for (let j = 0; j <= SEG; j++) pos.push(s, j / SEG * Math.PI * 2, cap);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return limbGeo.core = g;
}
function limbHair(n) {
  if (limbGeo[n]) return limbGeo[n];
  const g = new THREE.InstancedBufferGeometry(), SEG = 3, tv = [], ix = [], a = new Float32Array(n * 4), tone = new Float32Array(n);
  for (let q = 0; q <= SEG; q++) { tv.push(q / SEG, -1, 0, q / SEG, 1, 0); if (q < SEG) { const o = q * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  for (let i = 0; i < n; i++) { const s = Math.random() * 1.02; a.set([s, Math.random() * Math.PI * 2, mix(.085, .024, smooth(0, .9, s)) * (.6 + Math.random() * .7), .12 + Math.random() * .35], i * 4); tone[i] = .88 + Math.random() * .24; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(tv.map((_, q) => q % 3 === 2 ? 1 : 0), 3)); g.setIndex(ix);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iTone', new THREE.InstancedBufferAttribute(tone, 1)); g.instanceCount = n; return limbGeo[n] = g;
}
function limbMaterial(u, hair) {
  const m = new THREE.MeshStandardMaterial({ roughness: hair ? .62 : .95, metalness: 0, envMapIntensity: .55, side: THREE.DoubleSide });
  m.toneMapped = !u.uBake.value;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        ${LIMB} uniform float uWidth; ${hair ? 'attribute vec4 iA; attribute float iTone;' : ''} varying float vS, vT, vTone;`)
      .replace('#include <beginnormal_vertex>', hair ? `limb(iA.x, iA.y, 0.); vec3 objectNormal = normalize(lN + lD * .25);` : `limb(position.x, position.y, position.z); vec3 objectNormal = lN;`)
      .replace('#include <begin_vertex>', hair ? `
        float t = position.x, L = iA.z, lift = iA.w;
        vec3 pos = lPos - lN * .006 + L * (lD * t * 1.1 + lN * (lift * 2. * t - lift * 1.1 * t * t)), dir = lD * 1.1 + lN * (lift * 2. - lift * 2.2 * t);
        vec3 camO = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
        vec3 transformed = pos + normalize(cross(dir, camO - pos)) * position.y * uWidth * (1. - t * .85);
        vS = iA.x; vT = t; vTone = iTone;` : `vec3 transformed = lPos; vS = position.x; vT = .4; vTone = 1.;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uColA, uColB; uniform float uBake; varying float vS, vT, vTone;`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = mix(uColA, uColB, smoothstep(.25, 1., vS)) * vTone * mix(mix(.7, 1.14, vT), mix(.91, 1.09, vT), uBake);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        ${hair ? 'normal *= faceDirection;' : ''}`)
      .replace('#include <opaque_fragment>', BAKE);
  };
  m.customProgramCacheKey = () => 'limb' + hair;
  return m;
}

export class Critter {
  constructor(key, layers = 24, strands = 50000) {
    const s = this.s = SPECIES[key]; this.key = key;
    const piv = V(0, s.head.c[1] - .06, s.head.c[2] - .22);
    this.u = {
      uHead: { value: new THREE.Matrix3() }, uPivot: { value: piv }, uNeck: { value: new THREE.Vector2(piv.z - .2, piv.z + .2) }, uPose: { value: new THREE.Vector4(1, 0, 0, 0) }, uCurl: { value: new THREE.Vector4() }, uAxis: { value: new THREE.Vector2(s.head.c[1] * .57, piv.z - .09) },
      uPuff: { value: 0 }, uSway: { value: 0 }, uFur: { value: furTexture() },
    };
    // root > pitch(後腳為軸) > roll(身體中心為軸) > squash
    this.root = new THREE.Group(); this.root.scale.setScalar(s.sz);
    this.pitch = new THREE.Group(); this.pitch.position.set(0, .06, -.26); this.root.add(this.pitch);
    this.roll = new THREE.Group(); this.roll.position.set(0, .34, .26); this.pitch.add(this.roll);
    this.sq = new THREE.Group(); this.sq.position.set(0, -.40, 0); this.roll.add(this.sq);

    const base = bodyGeometry(s), g = new THREE.InstancedBufferGeometry();
    for (const n in base.attributes) g.setAttribute(n, base.attributes[n]);
    g.setIndex(base.index); g.instanceCount = layers;
    g.setAttribute('aLayer', new THREE.InstancedBufferAttribute(Float32Array.from({ length: layers }, (_, i) => i / layers), 1));
    this.fur = new THREE.Mesh(g, furMaterial(this.u, s)); this.fur.frustumCulled = false; this.fur.receiveShadow = true; this.sq.add(this.fur);
    this.hair = new THREE.Mesh(hairGeometry(s, base, strands), hairMaterial(this.u, .0022 * Math.sqrt(90000 / strands), s)); this.hair.frustumCulled = false; this.sq.add(this.hair);

    const shadow = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.casters = [s.body, s.head].map(e => { const m = new THREE.Mesh(sph, shadow); m.scale.set(...e.r); m.position.set(...e.c); m.castShadow = true; this.sq.add(m); return m; });
    // 點擊判定用
    this.hitbox = new THREE.Mesh(sphLo, new THREE.MeshBasicMaterial({ visible: false }));
    this.hitbox.scale.set(.5, .5, .85); this.hitbox.position.set(0, .4, .1); this.sq.add(this.hitbox);

    if (!blobTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(45,28,14,.55)'); gr.addColorStop(1, 'rgba(45,28,14,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); blobTex = new THREE.CanvasTexture(cv); }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.set(0, .06, -.05); this.root.add(blob); this.blob = blob;

    // 頭上的東西
    this.head = new THREE.Group(); this.head.position.copy(piv); this.sq.add(this.head);
    const hc = V(...s.head.c), put = (o, p) => { o.position.copy(p).sub(piv); this.head.add(o); return o; };
    const eyeM = new THREE.MeshPhysicalMaterial({ color: '#120804', roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.4 });
    const use = !!(s.photo && skin), tint = m => use ? baked(m) : m;
    const rimM = tint(new THREE.MeshStandardMaterial({ color: s.eye.lid || '#4a2f27', roughness: .6 }));
    const glint = new THREE.MeshBasicMaterial({ color: '#fff' });
    const R = s.eye.r * .97;
    const capUp = new THREE.SphereGeometry(R, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), capDn = new THREE.SphereGeometry(R, 28, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const rimG = new THREE.TorusGeometry(R, s.eye.r * .095, 6, 28, Math.PI).rotateX(Math.PI / 2);
    this.eyes = [];
    for (const sd of [-1, 1]) {
      const ed = V(s.eye.d[0] * sd, s.eye.d[1], s.eye.d[2]).normalize(), ep = hit(s, hc, ed);
      const en = grad(s, ep), e = put(new THREE.Group(), ep.clone().addScaledVector(en, -s.eye.r * .28));
      const ball = new THREE.Mesh(sph, eyeM); ball.scale.setScalar(s.eye.r * .9); e.add(ball);
      const gl = new THREE.Mesh(sphLo, glint); gl.scale.setScalar(s.eye.r * .13);
      gl.position.set(sd * s.eye.r * .32, s.eye.r * .34, s.eye.r * .78); e.add(gl);
      const up = V(0, 1, 0).addScaledVector(en, -en.y).normalize(), frame = new THREE.Group();
      frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(up, en), up, en)); e.add(frame);
      const lid = (geo, shift) => {   // 眼皮顏色取自眼睛上方／下方的毛色
        const q = hit(s, hc, V().copy(ep).addScaledVector(up, s.eye.r * shift).sub(hc).normalize()), n = grad(s, q), c = new THREE.Color();
        if (use) { const c2 = new THREE.Color(), w = photoAt(s, q, n, c), w2 = photoAt(s, V(-q.x, q.y, q.z), V(-n.x, n.y, n.z), c2); if (w2 > w) c.copy(c2); }
        else s.paint(q, c);
        c.multiplyScalar(.9);
        const m = new THREE.Mesh(geo, tint(new THREE.MeshStandardMaterial({ color: c, roughness: .9 })));
        m.add(new THREE.Mesh(rimG, rimM));
        const hairs = [], sign = shift > 0 ? 1 : -1;   // 眼皮上的細毛，讓它融進臉毛裡
        for (let i = 0; i < 220; i++) {
          const t = Math.random() * Math.PI * 2, el = Math.random() * 1.2 + .12, b = V(Math.cos(el) * Math.cos(t), sign * Math.sin(el), Math.cos(el) * Math.sin(t)).multiplyScalar(R);
          hairs.push(b, b.clone().multiplyScalar(1.1).add(V(b.x * .5, sign * R * .12, -R * .4)));
        }
        m.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hairs), tint(new THREE.LineBasicMaterial({ color: c.clone().multiplyScalar(1.12), transparent: true, opacity: .7 }))));
        frame.add(m); return m;
      };
      e.userData = { up: lid(capUp, 1.7), dn: lid(capDn, -1.7), gl, at: e.position.clone(), en };
      e.userData.up.scale.setScalar(1.025);
      this.eyes.push(e);
    }
    const petal = s.key !== 'rat' && s.key !== 'guinea', eg = earGeometry(s.ear.r, s.ear.h, petal), egB = earGeometry(s.ear.r, s.ear.h, petal, true);
    const lighten = (col, t) => '#' + new THREE.Color(col).lerp(new THREE.Color('#fff3e6'), t).getHexString();
    // 耳根周圍的毛色（和頭接在一起的部分用這個顏色）
    const root = (() => {
      const q = hit(s, hc, V(s.ear.d[0], s.ear.d[1] - .12, s.ear.d[2] + .06).normalize()), n = grad(s, q), c = new THREE.Color();
      if (use) { const c2 = new THREE.Color(), w = photoAt(s, q, n, c), w2 = photoAt(s, V(-q.x, q.y, q.z), V(-n.x, n.y, n.z), c2); if (w2 > w) c.copy(c2); }
      else s.paint(q, c);
      return '#' + c.getHexString();
    })();
    const inner = use ? '#84695f' : s.ear.inner, back = use ? '#877565' : s.ear.color, hairCol = lighten(back, .4);
    const inM = tint(new THREE.MeshStandardMaterial({ map: earTexture(inner, lighten(inner, .6), root), roughness: .85 }));
    const outM = tint(new THREE.MeshStandardMaterial({ map: earTexture(back, hairCol, root), roughness: 1, side: THREE.BackSide }));
    // 耳緣的細毛，和蓋住耳根的長毛
    const fuzz = [], rootHair = [], ep3 = eg.attributes.position, at = q => V().fromBufferAttribute(ep3, q), mid = at(0);
    for (let i = 0; i < 520; i++) {
      const edge = i < 380, ring = edge ? 7 : 2 + (Math.random() * 5 | 0), j = Math.random() * 20 | 0, w = Math.random();
      const b = at(ring * 21 + j).lerp(at(ring * 21 + j + 1), w), out = b.clone().sub(mid).normalize();
      if (b.y < s.ear.r * .1) continue;
      out.add(V((Math.random() - .5) * .5, .55, edge ? (Math.random() - .5) * .5 : .5)).normalize();
      fuzz.push(b, b.clone().addScaledVector(out, s.ear.r * (.05 + Math.random() * (edge ? .09 : .08))));
    }
    for (let i = 0; i < 420; i++) {
      const j = 10 + (Math.random() * 10 | 0), ring = 3 + (Math.random() * 5 | 0), b = at(ring * 21 + j).lerp(at(ring * 21 + j + 1), Math.random());
      if (b.y > s.ear.r * .55) continue;
      if (Math.random() < .5) b.z -= s.ear.r * .2;
      rootHair.push(b, b.clone().add(V(b.x * .5 + (Math.random() - .5) * s.ear.r * .3, s.ear.r * (.25 + Math.random() * .5), (Math.random() - .35) * s.ear.r * .5)));
    }
    const lines = (pts, color, opacity) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), tint(new THREE.LineBasicMaterial({ color, transparent: true, opacity })));
    const fzA = lines(fuzz, hairCol, .3), fzB = lines(rootHair, root, .75);
    this.ears = [];
    for (const sd of [-1, 1]) {
      const p = hit(s, hc, V(s.ear.d[0] * sd, s.ear.d[1], s.ear.d[2]).normalize());
      p.addScaledVector(grad(s, p), -.02);   // 根部埋進頭裡
      const e = put(new THREE.Group(), p);
      e.add(new THREE.Mesh(eg, inM), new THREE.Mesh(egB, outM), fzA.clone(), fzB.clone()); e.children[1].castShadow = true;
      e.rotation.order = 'YZX'; e.userData = { sd, ry: sd * .45, rz: -sd * s.ear.out, rx: -s.ear.back };
      if (s.ear.ry) e.userData.ry = sd * s.ear.ry;
      e.rotation.set(e.userData.rx, e.userData.ry, e.userData.rz);
      this.ears.push(e);
    }
    const mc = V(...s.muzzle.c), np = hit(s, mc, V(0, .32, .95).normalize());
    const noseM = tint(new THREE.MeshStandardMaterial({ color: s.nose, roughness: .45 }));
    this.nose = put(new THREE.Mesh(sph, noseM), np.add(V(0, 0, .002))); this.nose.scale.set(.036, .027, .019);
    const wp = [];
    for (const sd of [-1, 1]) for (let i = 0; i < 14; i++) {
      const b = hit(s, mc, V(sd * (.55 + (i % 4) * .08), .1 - (i % 5) * .08, .7).normalize()).sub(piv);
      const L = s.whisker * (.7 + (i * 7 % 10) / 14), a = (i % 7 - 3) * .14, m1 = b.clone().add(V(sd * L * .55, a * L + .02, -.02 + (i % 2) * .05)), e = b.clone().add(V(sd * L, a * L * 1.6 - .05, -.12 + (i % 2) * .06));
      wp.push(b, m1, m1, e);
    }
    this.whisk = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wp), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: use ? .24 : .42 }));
    this.head.add(this.whisk);

    // 手腳
    const fz = s.head.c[2] - .12, hz = s.haunch.c[2] + .06;
    this.front = [-1, 1].map(sd => { const p = pawMesh(use ? '#bc948c' : s.paw, use ? .046 : .042, 1.1, 4); p.userData = { x: sd * (use ? .11 : .14), y: 0, z: fz + (use ? .07 : .12) }; this.sq.add(p); return p; });
    this.hind = [-1, 1].map(sd => { const p = pawMesh(use ? '#bc948c' : s.paw, .046, s.tail === 'tuft' || s.tail === 'long' ? 2 : 1.5, s.key === 'guinea' ? 3 : 5); p.userData = { x: sd * (s.haunch.c[0] - .01), y: 0, z: hz }; this.root.add(p); return p; });
    this.buildLimbs(s, strands, use);
    // 手上拿的食物
    this.held = new THREE.Group(); this.held.visible = false; this.sq.add(this.held); this.foods = {};
    this.tongue = new THREE.Mesh(sph, new THREE.MeshStandardMaterial({ color: '#d9808a', roughness: .35 })); this.tongue.scale.set(.026, .013, .05); this.tongue.visible = false; this.head.add(this.tongue);

    this.buildTail();
    this.p = { belly: 0, stand: 0, dig: 0, kick: 0, bend: 0, arch: 0, reach: 0, stretch: 0, kY: 1, wide: 0, drop: 0, long: 0, sploot: 0, curl: 0, pitch: 0, roll: 0, hp: 0, hy: 0, hr: 0, sy: 1, sx: 1, lift: 0, gait: 0, amp: 0, paws: 0, blink: 0, puff: 0, ear: 0 };
    this.t = Math.random() * 10; this.squish = 0; this.squishV = 0; this.nextBlink = 2; this.lookT = 0; this.lookY = 0; this.lookP = 0;
  }

  // 耳朵正面的顏色取自照片裡靠鏡頭那一隻，另一隻左右對調

  buildLimbs(s, strands, use) {
    const hc = V(0, .3, s.head.c[2] - .18);
    const colorAt = sd => {
      const q = hit(s, hc, V(sd * .6, -.45, .66).normalize()), n = grad(s, q), c = new THREE.Color();
      if (use) { const c2 = new THREE.Color(), w = photoAt(s, q, n, c), w2 = photoAt(s, V(-q.x, q.y, q.z), V(-n.x, n.y, n.z), c2); if (w2 > w) c.copy(c2); }
      else { s.paint(q, c); c.multiplyScalar(.9); }
      return c;
    };
    const hairN = Math.max(420, Math.round(strands / 40)), width = .0022 * Math.sqrt(90000 / strands), sd0 = [colorAt(-1), colorAt(1)];
    const make = (parent, side, r0, r1) => {
      const col = sd0[side < 0 ? 0 : 1].clone(); if (parent === this.sq) col.lerp(new THREE.Color('#e6dbce'), .42);   // 前臂毛色比胸口淡
      const u = {
        uA: { value: V() }, uB: { value: V() }, uBow: { value: V() }, uRad: { value: new THREE.Vector2(r0, r1) }, uBake: { value: use ? 1 : 0 }, uWidth: { value: width },
        uColA: { value: col.clone() }, uColB: { value: col.clone().lerp(new THREE.Color(use ? '#f0e4da' : s.paw), parent === this.sq ? .45 : .32) },
      };
      const core = new THREE.Mesh(limbCore(), limbMaterial(u, false)), hair = new THREE.Mesh(limbHair(hairN), limbMaterial(u, true));
      core.frustumCulled = hair.frustumCulled = false; parent.add(core, hair);
      return { u, core, hair, side };
    };
    this.standHand = [-1, 1].map(sd => { const q = hit(s, hc, V(sd * .2, -.66, 1).normalize()); return q.addScaledVector(grad(s, q), .1); });
    this.arms = [-1, 1].map(sd => make(this.sq, sd, .066, .02));
    this.legs = [-1, 1].map(sd => make(this.root, sd, .085, .022));
  }
  // 和著色器裡的 poseIt 相同，用來找肩膀、大腿根在目前姿勢下的位置
  posed(v) {
    const p = this.p, piv = this.u.uPivot.value, ax = this.u.uAxis.value, ss = (a, b, x) => smooth(a, b, x);
    const hd = ss(piv.z - .32, piv.z + .1, v.z), face = ss(piv.z - .14, piv.z + .18, v.z), low = 1 - ss(.04, .42, v.y);
    let x = v.x * (1 + p.wide * mix(1 + .35 * low, .2, face)), y = mix(v.y * p.kY, v.y - p.drop * ss(0, .26, v.y), hd), z = v.z + Math.min(v.z, 0) * p.long;
    const bm = (v.z + .22) / .3, bg = p.belly * Math.exp(-bm * bm); x *= 1 + .2 * bg; y = .42 + (y - .42) * (1 + .15 * bg);
    z += p.reach * ss(ax.y - .25, ax.y + .08, z);
    const m = (z - ax.y + .3) / .24; y *= 1 + p.arch * Math.exp(-m * m);
    const bend = (cy, cz, a) => { const dy = y - cy, dz = z - cz, c = Math.cos(a), sn = Math.sin(a); y = cy + dy * c - dz * sn; z = cz + dy * sn + dz * c; };
    bend(ax.x, ax.y - .35, -p.bend * .6 * (1 - ss(ax.y - .7, ax.y - .22, z)));
    bend(ax.x, ax.y, p.bend * ss(ax.y - .3, ax.y + .1, z));
    if (p.bend > .001 && p.belly < .01) y = Math.max(y, .012);
    return v.set(x, y, z);
  }
  // 把點推到頭的外面（v 在身體座標裡），手才不會插進臉頰或下巴
  headClear(v, margin) {
    const s = this.s, piv = this.u.uPivot.value, p = this.p.pitch;
    this.head.updateMatrix(); _inv.copy(this.head.matrix).invert();
    _down.set(0, -.8 * Math.cos(p) + .6 * Math.sin(p), .8 * Math.sin(p) + .6 * Math.cos(p)).normalize();   // 世界裡的「往下、往前」
    for (let k = 0; k < 24; k++) {
      _c.copy(v).applyMatrix4(_inv).add(piv);
      let d = Math.min(ell(_c, s.head.c, s.head.r), ell(_c, s.muzzle.c, s.muzzle.r)); _c.x = Math.abs(_c.x);
      d = Math.min(d, ell(_c, s.cheek.c, [s.cheek.r, s.cheek.r * .92, s.cheek.r]));
      if (d >= margin) break;
      v.addScaledVector(_down, Math.min(.03, margin - d + .004));
    }
    return v;
  }
  placeLimbs() {
    const s = this.s, wrist = (paw, out, size) => out.set(0, size * .4, -size * .6).multiply(paw.scale).applyQuaternion(paw.quaternion).add(paw.position);
    this.arms.forEach((l, i) => {
      const paw = this.front[i];
      const up = this.p.stand;
      this.posed(l.u.uA.value.set(l.side * mix(.12, .29, up), mix(.21, .2, up), s.head.c[2] - mix(.13, .2, up))); wrist(paw, l.u.uB.value, .046);
      const bow = l.u.uBow.value.set(l.side * .045, -.03, -.055).multiplyScalar(up);
      if (up > .05) for (const t of [.55, .8]) {   // 前臂中段也不能穿過下巴
        _mid.lerpVectors(l.u.uA.value, l.u.uB.value, t).addScaledVector(bow, Math.sin(t * Math.PI)); _was.copy(_mid);
        bow.addScaledVector(this.headClear(_mid, .085).sub(_was), up / Math.sin(t * Math.PI));
      }
      const fat = Math.max(up, this.p.kick); l.u.uRad.value.set(mix(.066, .09, fat), mix(.02, .034, fat));
      l.core.visible = l.hair.visible = paw.visible;
    });
    for (const o of [this.pitch, this.roll, this.sq]) o.updateMatrix();
    this.legs.forEach((l, i) => {
      const paw = this.hind[i];
      this.posed(l.u.uA.value.set(l.side * s.haunch.c[0] * .72, .19, s.haunch.c[2] + .02)).applyMatrix4(this.sq.matrix).applyMatrix4(this.roll.matrix).applyMatrix4(this.pitch.matrix);
      wrist(paw, l.u.uB.value, .046);
      l.core.visible = l.hair.visible = paw.visible;
    });
  }
  buildTail() {
    const s = this.s; this.tail = [];
    if (!s.tail) return;
    const long = s.tail === 'long', tuft = s.tail === 'tuft', fat = s.tail === 'fat', n = s.tail === 'stub' ? 1 : fat ? 6 : 12;
    const L = long ? .085 : tuft ? .066 : fat ? .075 : .06;
    const mats = [new THREE.MeshStandardMaterial({ color: long ? '#dca79c' : fat ? '#e5a9a0' : tuft ? '#b58a55' : s.paw, roughness: .75 }), new THREE.MeshStandardMaterial({ color: '#3b2b1f', roughness: 1 })];
    let par = this.sq;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      if (i) g.position.z = -L; else g.position.set(0, .20, s.body.c[2] - s.body.r[2] + .05);
      const r0 = (long ? .042 : tuft ? .030 : fat ? .068 : .04) * (1 - i / n * (long ? .75 : fat ? .45 : .15)), end = tuft && i > n - 5;
      const m = new THREE.Mesh(sphLo, mats[end ? 1 : 0]); m.position.z = -L / 2; m.castShadow = true;
      m.scale.set(r0 * (end ? 1.9 : 1), r0 * (end ? 1.9 : 1), L * .85); g.add(m); par.add(g); par = g; this.tail.push(g);
    }
  }

  poke() { this.squishV = -5.5; }

  // 手上的食物：瓜子先啃尖端、把殼掰開、再一口一口吃仁；其他的直接越吃越小
  holdFood(f) {
    this.held.visible = !!f; if (!f) return;
    const { kind, k } = f, set = this.foods[kind] ??= (() => {
      const g = new THREE.Group(), whole = foodMesh(kind); g.add(whole); this.held.add(g);
      if (!SHELLED[kind]) return { g, whole };
      const top = shellMesh(kind, true), bot = shellMesh(kind, false), kernel = kernelMesh(kind); g.add(top, bot, kernel); return { g, whole, top, bot, kernel };
    })();
    for (const key in this.foods) this.foods[key].g.visible = key === kind;
    if (!SHELLED[kind]) { const bite = Math.floor(k * 6) / 6, sc = Math.max(0, 1 - bite * .9); set.whole.visible = k < .97; set.whole.scale.set(sc * .95 + .05, sc * .95 + .05, sc); set.whole.position.z = -(1 - sc) * .09; return; }
    const open = smooth(.42, .56, k);
    set.whole.visible = k < .42; set.whole.rotation.z = Math.sin(this.t * 7) * .5; set.whole.position.z = Math.sin(this.t * 23) * .006;
    set.top.visible = set.bot.visible = k >= .42 && k < .56; set.top.position.set(open * .09, open * .05, 0); set.bot.position.set(-open * .09, -open * .03, 0); set.top.rotation.z = -open * 1.3; set.bot.rotation.z = open * 1.3;
    const bite = Math.floor(Math.max(0, k - .56) / .44 * 5) / 5, sc = Math.max(.05, 1 - bite);
    set.kernel.visible = k >= .42 && k < .97; set.kernel.scale.set(.4 + .6 * sc, .4 + .6 * sc, sc); set.kernel.position.z = -(1 - sc) * .1;
  }

  // a: {act, speed(0..1.5), moving, puff(0..1), look}
  update(dt, a) {
    const p = this.p, s = this.s; this.t += dt; const t = this.t;
    const T = { belly: 0, stand: 0, dig: 0, kick: 0, bend: 0, arch: 0, reach: 0, stretch: 0, kY: 1, wide: 0, drop: 0, long: 0, sploot: 0, curl: 0, pitch: 0, roll: 0, hp: 0, hy: 0, hr: 0, sy: 1, sx: 1, lift: 0, paws: 0, blink: 0, ear: 0 };
    const chin = s.muzzle.c[1] - s.muzzle.r[1];
    let kRoll = 10; const act = a.act;
    this.lookT -= dt;
    if (this.lookT < 0) { this.lookT = .8 + Math.random() * 2.6; this.lookY = (Math.random() - .5) * .9; this.lookP = (Math.random() - .6) * .35; }
    if (!a.moving) { T.hy = this.lookY * .8; T.hp = this.lookP; }
    if (act === 'eat') { T.pitch = -.62; T.hp = .42 + Math.sin(t * 26) * .035; T.hy = 0; T.paws = 1; }
    else if (act === 'drink') { const u = a.aim || 0; T.pitch = -.22 - u * .8; T.hp = -.42 - u * .2 + Math.sin(t * 18) * .025; T.hy = 0; T.lift = Math.max(0, u - .7) * .35; }
    else if (act === 'stash') { T.hp = .35 + Math.sin(t * 20) * .12; T.hy = 0; }
    else if (act === 'empty') { T.pitch = -.12; T.hp = .30 + Math.sin(t * 14) * .10; T.paws = .9; T.hy = 0; }
    else if (act === 'dig') { T.pitch = .16; T.hp = .30; T.hy = Math.sin(t * 9) * .12; T.lift = .02; }
    else if (act === 'stand') { T.pitch = -1.12; T.bend = .66; T.hp = -.16 + this.lookP * .5; T.hy = this.lookY * .8; T.belly = 1; T.long = -.14; T.lift = .05; T.stand = 1; T.ear = -.1; }
    else if (act === 'climb') { T.pitch = -1.05; T.hp = .25; T.paws = .4; }
    else if (act === 'groom') { T.pitch = -.80; T.hp = .55 + Math.sin(t * 13) * .16; T.hy = Math.sin(t * 4) * .3; T.paws = 1; T.blink = .8; }
    else if (act === 'flat') { T.kY = .68; T.wide = .36; T.drop = chin * .72; T.long = .08; T.sploot = 1; T.hp = -.06; T.hy = this.lookY * .18; T.hr = 0; T.ear = .15; T.blink = .4; }
    else if (act === 'sleep') { T.bend = .47; T.arch = .16; T.kY = 1.02; T.wide = .1; T.drop = -.01; T.long = -.06; T.curl = 1; T.hp = .06; T.hr = .3; T.hy = .45; T.roll = .1; T.blink = 1; T.ear = .6; }
    else if (act === 'ride') { T.kY = .8; T.wide = .16; T.drop = chin * .5; T.sploot = .85; T.ear = .9; T.hp = .05; T.hy = Math.sin(t * 9) * .12; T.hr = 0; T.blink = 0; }
    else if (act === 'stretch') {   // 起床伸懶腰：先抬頭，身體拉長、前腳往前伸、屁股往後，再收回來
      const k = a.phase || 0, e = smooth(.1, .4, k) * (1 - smooth(.72, .96, k));
      T.stretch = e; T.long = .52 * e; T.reach = .27 * e; T.kY = 1 - .2 * e; T.arch = .07 * e; T.drop = chin * .26 * e; T.hp = -.2 * e; T.wide = -.05 * e; T.hy = 0; T.blink = k < .8 ? 1 : .35; T.ear = .15 + .25 * e;
    }
    else if (act === 'roll') {   // 沙浴：扒沙 → 側躺扭動 → 翻到另一邊 → 起身抖沙
      const k = a.phase || 0, sd = a.side || 1;
      T.hy = 0;
      if (k < .2) { T.pitch = .08; T.hp = .4; T.hy = Math.sin(t * 9) * .12; T.drop = chin * .2; T.lift = -.04; T.dig = 1; T.blink = .35; }
      else if (k < .84) {
        const w = Math.sin(t * 6.5);
        const back = k > .38 && k < .56;   // 中段整隻翻到背上，肚子朝天踢腿
        T.roll = (k < .6 ? sd : -sd) * (back ? 2.75 : 1.65) + w * (back ? .3 : .42); T.lift = (back ? -.1 : -.15) + Math.abs(w) * .05; T.bend = .34 + Math.sin(t * 6.5 + 1) * .2; T.wide = .05; T.belly = .45;
        T.hp = .06; T.hy = Math.sin(t * 6.5 + .7) * .28; T.blink = 1; T.ear = .7; T.kick = 1; kRoll = 7;
      } else { T.lift = -.02; T.blink = k < .93 ? 1 : .3; T.ear = .5; }
    }
    else if (act === 'held') { T.pitch = -.5; T.hp = .3; T.sy = 1.08; T.sx = .94; T.paws = .2; }
    else if (act === 'fall') { T.pitch = .2; T.hp = -.3; T.ear = -.3; }
    const shaking = act === 'shake' || (act === 'roll' && a.phase >= .84);
    if (shaking) T.roll = Math.sin(t * 46) * .16;
    for (const k of ['pitch', 'hp', 'hy', 'hr', 'sy', 'sx', 'lift', 'paws', 'ear']) p[k] = damp(p[k], T[k], 11, dt);
    for (const k of ['belly', 'stand', 'bend', 'arch', 'reach', 'stretch', 'kY', 'wide', 'drop', 'long', 'sploot', 'curl']) p[k] = damp(p[k], T[k], 7, dt);
    for (const k of ['dig', 'kick']) p[k] = damp(p[k], T[k], 14, dt);
    this.u.uPose.value.set(p.kY, p.wide, p.drop, p.long + Math.sin(t * 38) * .012 * p.stretch);   // 伸到底時抖一下
    this.u.uCurl.value.set(p.bend, p.arch, p.reach, p.belly);
    p.roll = shaking ? T.roll : damp(p.roll, T.roll, kRoll, dt);
    p.puff = damp(p.puff, a.puff || 0, 8, dt); this.u.uPuff.value = p.puff;
    // 眨眼
    this.nextBlink -= dt; if (this.nextBlink < -.11) this.nextBlink = 1.5 + Math.random() * 4;
    const bl = Math.max(T.blink, this.nextBlink < 0 ? 1 : 0); p.blink = damp(p.blink, bl, 30, dt);
    for (const e of this.eyes) { const d = e.userData, c = Math.min(1, p.blink); d.up.rotation.x = -mix(1.0, -.24, c); d.dn.rotation.x = mix(1.1, .20, c); d.gl.visible = c < .3; e.position.copy(d.at).addScaledVector(d.en, -this.s.eye.r * .28 * c); }
    // 步態
    const sp = a.speed || 0; p.amp = damp(p.amp, a.moving ? Math.min(1, .45 + sp * .4) : 0, 12, dt);
    p.gait += dt * (6 + sp * 13) * (a.moving ? 1 : 0) / Math.sqrt(s.sz);
    const G = p.gait, A = p.amp, run = smooth(.8, 1.4, sp), digA = act === 'dig' ? 1 : 0;
    // 果凍彈簧
    this.squishV += (-this.squish * 260 - this.squishV * 12) * dt; this.squish += this.squishV * dt;
    const br = Math.sin(t * (act === 'sleep' ? 2.2 : 6.5)) * (act === 'sleep' ? .025 : .010), q = Math.max(-.35, Math.min(.3, this.squish));
    this.sq.scale.set(p.sx * (1 - q * .6 + br * .6), p.sy * (1 + q + br) + Math.sin(G * 2) * .02 * A, p.sx * (1 - q * .4));
    this.pitch.rotation.x = p.pitch + Math.sin(G * (run ? 1 : 2)) * mix(.015, .09, run) * A;
    this.pitch.position.y = .06 + p.lift + Math.abs(Math.sin(G)) * mix(.012, .05, run) * A;
    this.roll.rotation.z = p.roll + Math.sin(G) * .035 * A * (1 - run);
    this.sq.rotation.y = Math.sin(G) * .05 * A;
    const piv = this.u.uPivot.value, ax = this.u.uAxis.value, cs = Math.cos(p.bend), sn = Math.sin(p.bend), dy = piv.y - p.drop - ax.x, dz = piv.z + p.reach - ax.y;
    this.head.position.set(0, ax.x + dy * cs - dz * sn, ax.y + dy * sn + dz * cs); this.head.scale.x = 1 + p.wide * .2;
    const [cb, ch] = this.casters; cb.scale.set(s.body.r[0] * (1 + p.wide + p.belly * .15), s.body.r[1] * p.kY, s.body.r[2]); cb.position.y = s.body.c[1] * p.kY * (1 + p.arch * .5); ch.position.y = this.head.position.y + s.head.c[1] - piv.y; ch.position.z = this.head.position.z + s.head.c[2] - piv.z;
    this.blob.scale.set(1 + p.wide * 1.2, 1 + Math.max(0, p.long), 1);
    if (this.tail.length) this.tail[0].position.set(0, .20 * p.kY, (s.body.c[2] - s.body.r[2] + .05) * (1 + p.long));
    this.head.rotation.set(p.hp - p.pitch * .28 + Math.sin(G * 2 + 1) * .03 * A, p.hy, p.hr, 'YXZ');
    this.u.uHead.value.setFromMatrix4(_m.makeRotationFromEuler(this.head.rotation));
    if (p.bend > .001) this.head.quaternion.premultiply(_qb.setFromAxisAngle(_x, p.bend));   // 整顆頭跟著脊椎一起捲
    this.u.uSway.value = t * 1.6 + G;
    // 鼻子抽動、耳朵
    const sniff = act === 'sleep' ? 0 : Math.sin(t * 34) * (Math.sin(t * 1.3) > -.2 ? 1 : 0);
    const nk = this.s.photo ? .86 : 1; this.nose.scale.set(.036 * nk * (1 + sniff * .05), .027 * nk * (1 + sniff * .13), .019 * nk); this.whisk.rotation.x = sniff * .02;
    for (const e of this.ears) { const d = e.userData; e.rotation.z = d.rz * (1 + p.ear * .7 * (1 - p.curl * .7)) + Math.sin(t * 40 + d.sd) * .02 * A; e.rotation.x = d.rx - p.ear * .5 - p.curl * .12; e.scale.y = 1 - p.curl * .12; }
    // 腳掌
    this.front.forEach((f, i) => {
      const d = f.userData, ph = run > .5 ? G + i * .5 : G + i * Math.PI, dg = digA * Math.sin(t * 24 + i * Math.PI), gr = act === 'groom' ? Math.sin(t * 13 + i * .6) * .06 : 0;
      const w = p.paws;
      _h.set(act === 'eat' ? Math.sign(d.x) * .082 : d.x * .40, s.muzzle.c[1] - .125 + gr + (act === 'eat' ? Math.sin(t * 13 + i * 2) * .008 : 0), s.muzzle.c[2] + (act === 'eat' ? .14 : .07)).sub(this.u.uPivot.value).applyEuler(this.head.rotation).add(this.u.uPivot.value);
      const hx = _h.x, hy = _h.y, hz = _h.z;
      f.position.set(mix(d.x, hx, w), mix(Math.max(0, Math.sin(ph)) * .07 * A + digA * (.08 + dg * .06), hy, w), mix(d.z + Math.cos(ph) * .13 * A + dg * .12 + digA * .08, hz, w));
      f.rotation.x = mix(0, .9, w); f.scale.y = 1 / Math.max(.5, p.sy);
      const side = d.x < 0 ? -1 : 1, mz = s.muzzle.c[2];
      f.position.lerp(_h.set(side * s.head.r[0] * .62, .07, mz - .02), p.sploot); f.rotation.y = side * .5 * p.sploot;    // 趴平：小手從臉兩側露出來
      f.position.lerp(_h.set(side * .1, .01, mz - .2), p.curl);                        // 睡覺：收在下巴底下
      if (p.stand > .01) {   // 站著：兩隻小手收在下巴下面的胸前，跟著身體的彎曲走
        this.posed(_h.copy(this.standHand[i])); _h.y += Math.sin(t * 2.3 + i) * .006; this.headClear(_h, .12); f.position.lerp(_h, p.stand);
        f.rotation.x = mix(f.rotation.x, 2.35, p.stand); f.rotation.y = mix(f.rotation.y, -side * .25, p.stand);
      }
      if (p.dig > .02) { const q = t * 27 + i * Math.PI; f.position.lerp(_h.set(side * .1, Math.max(0, Math.sin(q)) * .07, mz - .08 + Math.cos(q) * .11), p.dig); }
      f.position.y += (Math.sin(t * 14 + i * 2.4) * .06 - .15) * p.kick; f.position.x += side * .07 * p.kick; f.position.z += Math.cos(t * 14 + i * 2.4) * .05 * p.kick;
      f.position.lerp(_h.set(side * s.head.r[0] * .44, .07, mz + p.reach + .05), p.stretch); f.rotation.y *= 1 - p.stretch;   // 伸懶腰：前腳伸出去
    });
    this.hind.forEach((f, i) => {
      const d = f.userData, ph = run > .5 ? G + 2.4 + i * .5 : G + Math.PI + i * Math.PI, up = Math.min(1, Math.abs(p.roll) * .7);
      f.position.set(d.x * p.sx, Math.max(0, Math.sin(ph)) * .06 * A, d.z + Math.cos(ph) * .13 * A);
      const side = d.x < 0 ? -1 : 1;
      f.position.lerp(_h.set(side * (s.body.r[0] * 1.22 + .03), .005, s.body.c[2] - s.body.r[2] * .72), p.sploot); f.rotation.y = side * 2.25 * p.sploot;   // 後腳往後攤開
      f.position.lerp(_h.set(side * s.body.r[0] * .62, .02, s.body.c[2] - s.body.r[2] * (1 + p.long * .55)), p.stretch); f.rotation.y = mix(f.rotation.y, side * 2.7, p.stretch);
      f.position.lerp(_h.set(side * .2, .005, d.z + .07), p.stand); f.rotation.y = mix(f.rotation.y, side * .2, p.stand);
      const turned = smooth(.12, .7, Math.abs(p.roll));   // 身體側躺時，腳要跟著身體一起轉過去
      if (turned > 0) {
        for (const o of [this.pitch, this.roll, this.sq]) o.updateMatrix();
        _h.set(d.x * 1.12, .04 + (Math.sin(t * 13 + i * 3) * .08 - .13) * p.kick, d.z + .03 + Math.cos(t * 13 + i * 3) * .08 * p.kick).applyMatrix4(this.sq.matrix).applyMatrix4(this.roll.matrix).applyMatrix4(this.pitch.matrix);
        f.position.lerp(_h, turned);
      }
      f.rotation.z = p.roll * turned;
    });
    this.placeLimbs();
    this.holdFood(act === 'eat' ? a.food || { kind: 'sun', k: 0 } : null);
    this.held.position.set(0, s.muzzle.c[1] - .075, s.muzzle.c[2] + .175).sub(this.u.uPivot.value).applyEuler(this.head.rotation).add(this.u.uPivot.value); this.held.quaternion.copy(this.head.quaternion); this.held.rotateY(1.15); this.held.rotateX(-.2);
    this.tongue.visible = act === 'drink'; this.tongue.position.set(0, s.muzzle.c[1] - .065, s.muzzle.c[2] + s.muzzle.r[2] - .03 + Math.max(0, Math.sin(t * 20)) * .045).sub(this.u.uPivot.value);
    // 尾巴
    this.tail.forEach((g, i) => {
      const n = this.tail.length; if (n < 2) return;
      g.rotation.y = Math.sin(t * (a.moving ? 7 : 1.6) - i * .45) * (.05 + .05 * A) + (act === 'sleep' ? .22 : 0);
      const drop = (s.tail === 'tuft' ? .05 : 0);
      g.rotation.x = i === 0 ? -.35 - p.pitch : i < 4 ? .10 - drop * .3 : -.012 - drop * .8 * (i > 6 ? 1 : 0);
    });
  }
  // 身體、頭和手腳在世界裡的形狀，給沙面用
  blobs(bathing) {
    const out = [{ m: this.casters[0].matrixWorld, push: bathing ? .1 : .035 }, { m: this.casters[1].matrixWorld, push: bathing ? .06 : 0 }];
    this.pads ??= [...this.front, ...this.hind].map(() => new THREE.Matrix4());
    [...this.front, ...this.hind].forEach((f, i) => { f.updateWorldMatrix(true, false); const e = f.matrixWorld.elements; out.push({ m: this.pads[i].makeScale(.07 * this.s.sz, .05, .07 * this.s.sz).setPosition(e[12], e[13] + .02, e[14]), push: .02 }); });
    return out;
  }
  // 嘴巴的世界座標
  mouth(v = V()) { return this.head.localToWorld(v.set(0, this.s.muzzle.c[1] - .02, this.s.muzzle.c[2] + .12).sub(this.u.uPivot.value)); }
  dispose() { this.tongue.material.dispose(); this.root.removeFromParent(); this.fur.material.dispose(); this.hair.material.dispose(); for (const l of [...this.arms, ...this.legs]) { l.core.material.dispose(); l.hair.material.dispose(); } }
}
const _m = new THREE.Matrix4(), _h = new THREE.Vector3(), _inv = new THREE.Matrix4(), _down = new THREE.Vector3(), _c = new THREE.Vector3(), _mid = new THREE.Vector3(), _was = new THREE.Vector3();
