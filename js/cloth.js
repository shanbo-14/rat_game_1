// 布料：桌上的方巾和地上的衣服。鼠鑽到底下時，布會照著身體的形狀鼓起來、拉出放射狀皺褶
import * as THREE from '../vendor/three.module.min.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 多邊形內外判斷
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
// 把點貼到最近的邊上（讓衣服的輪廓平順，不是鋸齒）
const toEdge = (poly, x, y) => {
  let best = 1e9, bx = x, by = y;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [cx, cy] = poly[i], dx = cx - ax, dy = cy - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
    if (d < best) { best = d; bx = px; by = py; }
  }
  return [bx, by, best];
};

export class Drape {
  // poly: 布的輪廓（自己的平面座標）, at: {x, z, rot, scale}, height(x, z, u, v): 沒有東西頂著時的高度
  constructor(poly, at, height, material, step = .11, { thick = 0, warp = 0, seed = 0 } = {}) {
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = at.scale || 1, nx = Math.max(4, Math.ceil((x1 - x0) * s / step)), ny = Math.max(4, Math.ceil((y1 - y0) * s / step)), c = Math.cos(at.rot || 0), sn = Math.sin(at.rot || 0);
    const id = new Int32Array((nx + 1) * (ny + 1)).fill(-1), pos = [], uv = [], idx = [], base = [];
    const vert = (i, j) => {
      const k = j * (nx + 1) + i; if (id[k] >= 0) return id[k];
      let u = x0 + (x1 - x0) * i / nx, v = y0 + (y1 - y0) * j / ny;
      const [ex, ey, d] = toEdge(poly, u, v); if (!inside(poly, u, v) || d < step / s * .45) { u = ex; v = ey; }
      let x = at.x + (u * c + v * sn) * s, z = at.z + (u * sn - v * c) * s;
      if (warp) { const px = x, pz = z; x += (Math.sin(pz * 2.3 + seed) + Math.sin(pz * 5.3 + seed * 3) * .35) * warp; z += (Math.sin(px * 1.9 + seed * 2) + Math.sin(px * 4.7 + seed) * .35) * warp; }   // 不讓衣服像剪紙一樣平整對稱
      const y = height(x, z, u, v);
      pos.push(x, y, z); base.push(y); uv.push((u - x0) / (x1 - x0), (v - y0) / (y1 - y0)); return id[k] = base.length - 1;
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = x0 + (x1 - x0) * (i + .5) / nx, v = y0 + (y1 - y0) * (j + .5) / ny, corners = [[0, 0], [1, 0], [0, 1], [1, 1]].filter(([p, q]) => inside(poly, x0 + (x1 - x0) * (i + p) / nx, y0 + (y1 - y0) * (j + q) / ny)).length;
      if (!inside(poly, u, v) && corners < 2) continue;
      const a = vert(i, j), b = vert(i + 1, j), d = vert(i, j + 1), e = vert(i + 1, j + 1); idx.push(a, b, d, d, b, e);
    }
    this.n = base.length; this.thick = thick; this.rim = [];
    if (thick) {   // 沿著外緣垂一圈，讓布有厚度
      const edge = new Map();
      for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) { const a = idx[i + e], b = idx[i + (e + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a; edge.has(key) ? edge.delete(key) : edge.set(key, [a, b]); }
      const copy = (a, drop) => { const k = pos.length / 3; pos.push(pos[a * 3], pos[a * 3 + 1] - drop, pos[a * 3 + 2]); uv.push(uv[a * 2], uv[a * 2 + 1]); this.rim.push([a, k, drop]); return k; };
      for (const [a, b] of edge.values()) { const at0 = copy(a, 0), bt = copy(b, 0), ab = copy(a, thick), bb = copy(b, thick); idx.push(at0, ab, bt, bt, ab, bb); }
    }
    this.base = Float32Array.from(base); this.x = at.x; this.z = at.z; this.reach = Math.hypot(x1 - x0, y1 - y0) * s / 2 + Math.hypot((x0 + x1) / 2, (y0 + y1) / 2) * s;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, material); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.up = false;
  }
  // 把現成的網格（例如被子）也變成可以被頂起來的布
  static wrap(mesh, x, z, reach) {
    const d = Object.create(Drape.prototype), P = mesh.geometry.attributes.position, base = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) base[i] = P.getY(i);
    return Object.assign(d, { g: mesh.geometry, mesh, base, n: P.count, rim: [], x, z, reach, up: false });
  }
  // lump: null 或 {x, z, y（鼠的腳底）, yaw, sz, lift（這一層比下面高多少）}
  update(dt, lump) {
    const near = lump && Math.hypot(lump.x - this.x, lump.z - this.z) < this.reach + 1.8 * lump.sz;
    if (!near && !this.up) return;
    const P = this.g.attributes.position.array, k = Math.min(1, dt * 14), back = Math.min(1, dt * 5); let moved = false, up = false;
    const sz = lump?.sz || 1, fx = Math.sin(lump?.yaw || 0), fz = Math.cos(lump?.yaw || 0), a = .98 * sz, b = .76 * sz, H = 1.14 * sz;
    for (let i = 0; i < this.base.length; i++) {
      const x = P[i * 3], z = P[i * 3 + 2], base = this.base[i]; let want = base;
      if (near) {
        const dx = x - lump.x, dz = z - lump.z, u = (dx * fx + dz * fz - .08 * sz) / a, v = (dx * fz - dz * fx) / b, d = Math.hypot(u, v);
        if (d < 1.75) {
          let h = d < 1 ? H * Math.sqrt(1 - .42 * d * d) : H * .76 * Math.pow((1.75 - d) / .75, 2);
          h += Math.sin(Math.atan2(v, u) * 9 + 1) * .055 * smooth(.75, 1.15, d) * (1.75 - d) + Math.sin(u * 7) * Math.sin(v * 9) * .018;
          want = Math.max(base, lump.y + h + lump.lift * Math.min(1, h * 3));
        }
      }
      let y = P[i * 3 + 1]; y += (want - y) * (want > y ? k : back);
      if (Math.abs(y - base) < .002) y = base; else up = true;
      if (y !== P[i * 3 + 1]) { P[i * 3 + 1] = y; moved = true; }
    }
    this.up = up;
    if (moved) for (const [a, k, drop] of this.rim) P[k * 3 + 1] = P[a * 3 + 1] - drop;
    if (moved) { this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); }
  }
}

// ---- 布料花紋 ----
function cloth(draw, poly, o = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), rnd = Math.random;
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = u => (u - x0) / (x1 - x0) * 512, Y = v => 512 - (v - y0) / (y1 - y0) * 512;
  draw(g, X, Y);
  // 織紋顆粒
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; g.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
  // 沿著衣邊的車縫線
  const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length;
  g.strokeStyle = o.stitch || 'rgba(0,0,0,.28)'; g.lineWidth = 2.5; g.setLineDash([9, 6]); g.beginPath();
  poly.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](X(u + (cx - u) * .045), Y(v + (cy - v) * .045))); g.closePath(); g.stroke(); g.setLineDash([]);
  g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 7; g.beginPath(); poly.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](X(u), Y(v))); g.closePath(); g.stroke();
  // 摺痕：顏色上淡淡的明暗，再用凹凸貼圖讓燈光照得出起伏
  const b = document.createElement('canvas'); b.width = b.height = 256; const h = b.getContext('2d'); h.fillStyle = '#808080'; h.fillRect(0, 0, 256, 256); h.lineCap = g.lineCap = 'round';
  for (let i = 0, n = o.creases ?? 16; i < n; i++) {
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3, len = 70 + rnd() * 190, bend = (rnd() - .5) * 90, ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, mx = (x + ex) / 2 - Math.sin(a) * bend, my = (y + ey) / 2 + Math.cos(a) * bend, ox = -Math.sin(a) * 10, oy = Math.cos(a) * 10;
    const path = (cx, k, sx, sy, color, w) => { cx.strokeStyle = color; cx.lineWidth = w * k; cx.beginPath(); cx.moveTo((x + sx) * k, (y + sy) * k); cx.quadraticCurveTo((mx + sx) * k, (my + sy) * k, (ex + sx) * k, (ey + sy) * k); cx.stroke(); };
    for (const [w, al] of [[30, .025], [19, .035], [10, .045]]) { path(g, 1, 0, 0, `rgba(30,18,8,${al})`, w); path(g, 1, ox * 1.6, oy * 1.6, `rgba(255,250,235,${al})`, w); path(h, .5, 0, 0, `rgba(0,0,0,${al * 2.6})`, w); path(h, .5, ox * 1.6, oy * 1.6, `rgba(255,255,255,${al * 2.6})`, w); }
  }
  for (let i = 0; i < 6000; i++) { h.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.3)'; h.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: new THREE.CanvasTexture(b), bumpScale: o.bump ?? 3, roughness: 1, envMapIntensity: .35, side: THREE.DoubleSide });
}
const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); };
const line = (g, c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };

const TEE = [[-1, -1.25], [1, -1.25], [1, .45], [1.6, .12], [1.95, .68], [1.05, 1.2], [.42, 1.25], [.22, 1.02], [-.22, 1.02], [-.42, 1.25], [-1.05, 1.2], [-1.95, .68], [-1.6, .12], [-1, .45]];
const SWEATER = [[-.95, -1.15], [.95, -1.15], [.95, .35], [1.3, -1], [1.85, -.95], [1.55, .9], [1, 1.2], [.36, 1.28], [0, 1.08], [-.36, 1.28], [-1, 1.2], [-1.55, .9], [-1.85, -.95], [-1.3, -1], [-.95, .35]];
const JEANS = [[-.72, 1.55], [.72, 1.55], [.98, -1.65], [.32, -1.68], [.04, .38], [-.04, .38], [-.32, -1.68], [-.98, -1.65]];
const SOCK = [[-.28, 1], [.28, 1], [.3, -.1], [.82, -.5], [.86, -.82], [.6, -1.02], [-.08, -.78], [-.3, -.42]];
const TOWEL = [[-1.2, -.8], [1.2, -.8], [1.2, .8], [-1.2, .8]];

export const GARMENTS = {
  tee: (body, stripe) => [TEE, cloth((g, X, Y) => { fill(g, body); if (stripe) { g.fillStyle = stripe; for (let y = 20; y < 512; y += 54) g.fillRect(0, y, 512, 19); } line(g, 'rgba(0,0,0,.3)', 16, [[X(-.42), Y(1.22)], [X(-.22), Y(.98)], [X(.22), Y(.98)], [X(.42), Y(1.22)]]); for (const s of [-1, 1]) line(g, 'rgba(0,0,0,.22)', 3, [[X(s), Y(1.15)], [X(s), Y(.45)]]); }, TEE)],
  sweater: body => [SWEATER, cloth((g, X, Y) => {
    fill(g, body); g.lineCap = 'round';
    for (let x = 0; x < 512; x += 13) for (let y = -10; y < 512; y += 9) { line(g, 'rgba(255,255,255,.13)', 4.5, [[x + 3, y], [x + 6, y + 8]]); line(g, 'rgba(255,255,255,.09)', 4.5, [[x + 11, y], [x + 8, y + 8]]); line(g, 'rgba(0,0,0,.2)', 2.5, [[x, y], [x, y + 9]]); }
    for (const cx of [170, 342]) for (let y = -30; y < 512; y += 44) { line(g, 'rgba(0,0,0,.3)', 17, [[cx - 14, y], [cx + 14, y + 40]]); line(g, 'rgba(255,255,255,.17)', 11, [[cx - 14, y - 2], [cx + 14, y + 38]]); line(g, 'rgba(0,0,0,.22)', 13, [[cx + 14, y + 4], [cx + 3, y + 19]]); }   // 麻花
    for (const [a, b, c, d] of [[-.95, -1.15, .95, -.96], [1.3, -1, 1.85, -.78], [-1.85, -1, -1.3, -.78]]) for (let u = a; u < c; u += .07) line(g, 'rgba(0,0,0,.35)', 4, [[X(u), Y(b)], [X(u), Y(d)]]);
    line(g, 'rgba(0,0,0,.35)', 22, [[X(-.36), Y(1.25)], [X(0), Y(1.02)], [X(.36), Y(1.25)]]);
  }, SWEATER)],
  jeans: () => [JEANS, cloth((g, X, Y) => {
    fill(g, '#4a6485'); for (let i = -512; i < 512; i += 7) line(g, 'rgba(190,205,225,.17)', 2.4, [[i, 0], [i + 512, 512]]);
    const gold = '#c89a55'; line(g, 'rgba(0,0,0,.3)', 5, [[X(-.72), Y(1.3)], [X(.72), Y(1.3)]]); line(g, gold, 3, [[X(-.72), Y(1.33)], [X(.72), Y(1.33)]]); line(g, gold, 3, [[X(0), Y(1.3)], [X(0), Y(.5)]]);
    for (const s of [-1, 1]) { line(g, gold, 3.5, [[X(s * .7), Y(.9)], [X(s * .45), Y(.95)], [X(s * .28), Y(1.3)]]); line(g, 'rgba(220,230,245,.22)', 26, [[X(s * .42), Y(.3)], [X(s * .62), Y(-1.2)]]); line(g, gold, 3, [[X(s * .98), Y(-1.45)], [X(s * .32), Y(-1.48)]]); }
    g.fillStyle = '#b9a06a'; g.beginPath(); g.arc(X(.02), Y(1.43), 11, 0, 7); g.fill();
  }, JEANS, { stitch: 'rgba(212,166,90,.8)' })],
  sock: (body, trim) => [SOCK, cloth((g, X, Y) => { fill(g, body); g.fillStyle = trim; g.fillRect(X(-.4), Y(1.02), 512, Y(.68) - Y(1.02)); for (let u = -.28; u < .3; u += .07) line(g, 'rgba(0,0,0,.3)', 5, [[X(u), Y(1)], [X(u), Y(.7)]]); g.beginPath(); g.arc(X(-.22), Y(-.5), 90, 0, 7); g.fill(); g.beginPath(); g.arc(X(.85), Y(-.78), 100, 0, 7); g.fill(); }, SOCK)],
  towel: body => [TOWEL, cloth((g) => { fill(g, body); for (let i = 0; i < 5200; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.13)'; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 2.6, 0, 7); g.fill(); } for (const x of [40, 70, 430, 460]) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, 0, 14, 512); } }, TOWEL)],
  napkin: () => { const P = [[-2.5, -1.8], [2.5, -1.8], [2.5, 1.8], [-2.5, 1.8]]; return [P, cloth((g) => { fill(g, '#efe6da'); g.fillStyle = 'rgba(164,92,74,.4)'; for (let x = 24; x < 512; x += 74) g.fillRect(x, 0, 36, 512); for (let y = 24; y < 512; y += 102) g.fillRect(0, y, 512, 50); for (let i = 0; i < 512; i += 5) { g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(i, 0, 2, 512); g.fillRect(0, i, 512, 2); } }, P, { creases: 7, bump: 2 })]; },
};

// 皺褶：幾道不同方向的摺痕疊起來
export const folds = (x, z, seed = 0) => {
  const r = (a, f, p) => Math.pow(1 - Math.abs(Math.sin((x * Math.cos(a) + z * Math.sin(a)) * f + p + Math.sin(x * .9 - z * 1.3) * 1.4)), 2.5);
  return r(.4 + seed, 2.3, seed * 3) * .14 + r(2.1 + seed, 3.7, 1 + seed) * .08 + r(1.2 - seed, 7, 2) * .025;
};
