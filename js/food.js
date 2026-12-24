// 食物的造型：地上的、碗裡的、捧在手上的都用同一套
import * as THREE from '../vendor/three.module.min.js';

export const SHELLED = { sun: true, pump: true };   // 要先剝殼才吃得到
export const FOOD_NAME = { sun: '葵瓜子', pump: '南瓜子', corn: '玉米粒', crumb: '餅乾屑' };

const cache = {};
const once = (k, f) => cache[k] ??= f();
const noise = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// 沿著 z 軸的果實形狀。u: 0 = 圓的那頭, 1 = 尖的那頭；a0~a1 是繞一圈的範圍（剝開的半片殼用）
function podGeometry(len, hw, hh, profile, paint, a0 = 0, a1 = Math.PI * 2) {
  const U = 28, V = 48, pos = [], col = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const u = i / U, a = a0 + (a1 - a0) * j / V, r = profile(u);
    pos.push(Math.cos(a) * hw * r, Math.sin(a) * hh * r, (u - .5) * len); paint(c, u, a); col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const drop = u => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, .82))), .62) * (1.12 - .5 * u);   // 水滴形
const flat = u => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, .9))), .55) * (1.08 - .3 * u);
const kernelShape = u => Math.pow(Math.max(0, Math.sin(Math.PI * u)), .6) * (1.05 - .35 * u);

const sunPaint = (c, u, a) => {   // 黑底白條紋
  const s = Math.abs(Math.sin(a * 3 + Math.sin(u * 7) * .12)), stripe = s < .24 && u > .08 && u < .93;
  c.set(stripe ? '#cfc6b8' : '#2b2624').multiplyScalar(.85 + noise(u, a, 1) * .3);
};
const pumpPaint = (c, u, a) => { const rim = Math.pow(Math.abs(Math.cos(a)), 10); c.set('#e9ddb8').lerp(new THREE.Color('#c9b279'), rim * .9).multiplyScalar(.93 + noise(u * 3, a, 2) * .12); };
const sunKernelPaint = (c, u, a) => c.set('#cdbf9f').lerp(new THREE.Color('#9d9178'), u > .8 ? (u - .8) * 4 : 0).multiplyScalar(.9 + noise(u * 5, a * 2, 3) * .18);
const pumpKernelPaint = (c, u, a) => c.set('#7d8b46').lerp(new THREE.Color('#a9ad6a'), Math.abs(Math.sin(a)) * .35).multiplyScalar(.9 + noise(u * 4, a, 4) * .2);

const mat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, ...o });
const SHAPE = {   // 長、半寬、半厚、外形、花色
  sun: { len: .3, hw: .074, hh: .047, shape: drop, paint: sunPaint, rough: .42 },
  pump: { len: .27, hw: .083, hh: .032, shape: flat, paint: pumpPaint, rough: .7 },
};

function cornGeometry() {   // 玉米粒：上寬下尖的楔形，頂端飽滿、根部米白
  const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sq = v => Math.sign(v) * Math.pow(Math.abs(v), .72), w = .6 + .4 * (z + 1) / 2;
    const dent = z > .7 ? -.09 * Math.max(0, 1 - (x * x + y * y) * 5) : 0;
    p.setXYZ(i, sq(x) * .092 * w, sq(y) * .058 * w, (sq(z) + dent) * .095);
    c.set('#eaa726').lerp(new THREE.Color('#f4e4b4'), Math.max(0, -z - .45) * 1.8).multiplyScalar(.9 + Math.max(0, z) * .18); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function crumbGeometry() {   // 餅乾屑：不規則的塊，帶巧克力點
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = .78 + noise(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4)) * .4;
    p.setXYZ(i, x * n * .105, y * n * .075, z * n * .095);
    c.set(noise(Math.round(x * 3), Math.round(y * 3), Math.round(z * 3)) > .84 ? '#4a2b1b' : '#c78f52').multiplyScalar(.85 + noise(x * 9, y * 9, z * 9) * .3); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

// 一顆完整的食物（長軸是 z）
export function foodMesh(kind) {
  const [g, m] = once(kind, () => kind === 'corn' ? [cornGeometry(), mat({ roughness: .3 })] : kind === 'crumb' ? [crumbGeometry(), mat({ roughness: .95 })]
    : (s => [podGeometry(s.len, s.hw, s.hh, s.shape, s.paint), mat({ roughness: s.rough })])(SHAPE[kind]));
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
}
// 剝開的半片殼（top = true 是上半片），裡面是淺色的
export function shellMesh(kind, top) {
  const [g, m] = once(kind + (top ? 'T' : 'B'), () => (s => [podGeometry(s.len, s.hw, s.hh, s.shape, s.paint, top ? 0 : Math.PI, top ? Math.PI : Math.PI * 2), mat({ roughness: s.rough })])(SHAPE[kind]));
  const o = new THREE.Group(), outer = new THREE.Mesh(g, m), inner = new THREE.Mesh(g, once('inner', () => new THREE.MeshStandardMaterial({ color: '#d9ccb0', roughness: .8, side: THREE.DoubleSide })));
  inner.scale.set(.9, .82, .96); o.add(outer, inner); outer.castShadow = true; return o;
}
export function kernelMesh(kind) {
  const [g, m] = once(kind + 'K', () => [podGeometry(SHAPE[kind].len * .82, SHAPE[kind].hw * .7, SHAPE[kind].hh * .68, kernelShape, kind === 'sun' ? sunKernelPaint : pumpKernelPaint), mat({ roughness: .5 })]);
  const o = new THREE.Mesh(g, m); o.castShadow = true; return o;
}
