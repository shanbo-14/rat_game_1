// 桌上的東西：馬克杯、餅乾盤、蘋果、倒蓋的書
import * as THREE from '../vendor/three.module.min.js';

const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = t => t * t * (3 - 2 * t), a = f(u), b = f(v); return hash(i, j) * (1 - a) * (1 - b) + hash(i + 1, j) * a * (1 - b) + hash(i, j + 1) * (1 - a) * b + hash(i + 1, j + 1) * a * b; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, envMapIntensity: .5, ...o });
const glaze = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: .35, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .8, side: THREE.DoubleSide, ...o });
const speckle = (g, w, h, n, colors, r = 1.6) => { for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.beginPath(); g.arc(rnd(w), rnd(h), rnd(.4, r), 0, 7); g.fill(); } };
const v2 = a => a.map(p => new THREE.Vector2(...p));

// ---- 馬克杯（手拉坯的厚杯緣、流釉、茶包、熱氣） ----
export function mug() {
  const group = new THREE.Group(), prof = [[0, .07], [.6, .07], [.68, 0], [.8, 0], [.85, .08], [.88, .2], [.91, .6], [.93, 1.3], [.95, 1.98], [.945, 2.08], [.905, 2.13], [.86, 2.09], [.845, 1.95], [.82, 1.2], [.79, .4], [.7, .25], [0, .22]], N = prof.length - 1;
  const body = tex(512, 512, (g, w, h) => {
    const Y = i => h * (1 - i / N);                                       // 輪廓第 i 點在貼圖上的高度
    g.fillStyle = '#b9603f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#efe4d2'; g.fillRect(0, 0, w, Y(9));                   // 內側是米白釉
    g.fillStyle = '#b08464'; g.fillRect(0, Y(4), w, h - Y(4));            // 底足露出陶土
    for (let x = 0; x < w; x += 4) { const d = 8 + vnoise(x * .03, 3) * 22; g.fillStyle = '#efe4d2'; g.fillRect(x, Y(9), 4, d); }   // 杯口往下流的釉
    for (const [px, py, s] of [[90, 7, 1], [160, 6.3, .8], [350, 6.8, .9]]) { g.fillStyle = 'rgba(246,235,216,.85)'; const y = Y(py); g.beginPath(); g.ellipse(px, y, 15 * s, 8 * s, 0, 0, 7); g.fill(); for (const [dx, dy] of [[-17, -13], [-6, -19], [7, -19], [18, -13]]) { g.beginPath(); g.ellipse(px + dx * s, y + dy * s, 5 * s, 4 * s, 0, 0, 7); g.fill(); } }   // 手繪腳印
    speckle(g, w, h, 1400, ['rgba(60,28,14,.5)', 'rgba(255,240,220,.3)']);
  });
  const m = glaze(body); group.add(mesh(new THREE.LatheGeometry(v2(prof), 56, Math.PI * .5), m));
  const h = new THREE.CubicBezierCurve3(new THREE.Vector3(.9, 1.72, 0), new THREE.Vector3(1.72, 1.82, 0), new THREE.Vector3(1.66, .48, 0), new THREE.Vector3(.86, .55, 0));
  const handle = mesh(new THREE.TubeGeometry(h, 28, .11, 14), glaze(null, { color: '#b9603f' })); handle.scale.z = 1.45; group.add(handle);
  const tea = tex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, '#4a200c'); r.addColorStop(.8, '#6e3412'); r.addColorStop(1, '#b0702f'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  const t = mesh(new THREE.CircleGeometry(.835, 40), new THREE.MeshPhysicalMaterial({ map: tea, roughness: .04, clearcoat: 1, envMapIntensity: 1.2 }), 0, 1.72, 0); t.rotation.x = -Math.PI / 2; group.add(t);
  // 茶包：棉線掛過杯緣，紙標垂在外面
  const line = new THREE.CatmullRomCurve3([[-.3, 1.7, .25], [-.68, 2.02, .55], [-.74, 2.17, .6], [-.83, 2.05, .66], [-.86, 1.55, .7], [-.88, 1.2, .72]].map(p => new THREE.Vector3(...p)));
  group.add(mesh(new THREE.TubeGeometry(line, 30, .012, 5), std('#f2ede0')));
  const tag = mesh(new THREE.BoxGeometry(.34, .42, .02), std('#ffffff', { map: tex(128, 160, (g) => { g.fillStyle = '#5d7d4e'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#f4efe0'; g.fillRect(10, 10, 108, 140); g.fillStyle = '#5d7d4e'; g.font = '700 34px serif'; g.textAlign = 'center'; g.fillText('麥茶', 64, 80); g.fillRect(34, 100, 60, 4); }) }), -.9, .98, .73); tag.rotation.y = -.9; group.add(tag);
  // 熱氣
  const puff = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const steam = Array.from({ length: 9 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 })); s.userData.k = i / 9; group.add(s); return s; });
  group.userData.update = (T) => { for (const s of steam) { const k = (s.userData.k + T * .16) % 1; s.position.set(Math.sin(k * 7 + s.userData.k * 9) * .28 * k, 1.8 + k * 1.8, Math.cos(k * 5 + s.userData.k * 4) * .22 * k); s.scale.set(.35 + k * .7, .55 + k * 1.1, 1); s.material.opacity = .2 * Math.sin(Math.PI * k); } };
  return group;
}

// ---- 手工巧克力豆餅乾 ----
function cookie(r, bite = null, seed = 0) {
  const R = 26, S = 80, pos = [], col = [], idx = [], c = new THREE.Color(), edgeC = new THREE.Color('#9a5a24'), midC = new THREE.Color('#dda65f'), inC = new THREE.Color('#ecc88a');
  const radius = a => { let k = r * (1 + (vnoise(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2) - .5) * .17); if (bite !== null) { const d = Math.atan2(Math.sin(a - bite), Math.cos(a - bite)); if (Math.abs(d) < .9) k *= 1 - .42 * Math.sqrt(1 - (d / .9) ** 2) + Math.abs(Math.sin(d * 9)) * .07; } return k; };
  const top = (x, z, q) => r * (.3 * (1 - q ** 6 * .62) + (vnoise(x * 9 + seed, z * 9) - .5) * .085 + (vnoise(x * 23, z * 23 + seed) - .5) * .035);
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) {
    const a = j / S * Math.PI * 2, t = i / R, under = t > .82, q = under ? 1 - (t - .82) / .18 : t / .82, rr = radius(a) * q, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const y = under ? (q > .9 ? top(x, z, 1) * (q - .9) / .1 : 0) : top(x, z, q);
    pos.push(x, y, z);
    const crack = 1 - smooth(0, .07, Math.abs(vnoise(x * 6.5 + 9, z * 6.5 + seed) - .5));
    c.copy(midC).lerp(edgeC, under ? .85 : smooth(.55, 1, q)); if (bite !== null && !under && radius(a) < r * .86 && q > .8) c.copy(inC);
    c.multiplyScalar(.86 + vnoise(x * 31, z * 31) * .26 - crack * .22); col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const group = new THREE.Group(); group.add(mesh(g, std('#fff', { vertexColors: true, roughness: .92, side: THREE.DoubleSide })));
  const choc = std('#4c2814', { roughness: .38 });
  for (let n = 0, placed = 0; n < 60 && placed < 11; n++) {
    const a = rnd(6.28), q = Math.sqrt(rnd(.72)), rr = radius(a) * q, x = Math.cos(a) * rr, z = Math.sin(a) * rr; placed++;
    const cg = new THREE.IcosahedronGeometry(r * rnd(.085, .15), 3), p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = .72 + vnoise(p.getX(i) * 28 + seed + p.getY(i) * 17, p.getZ(i) * 28 + n) * .56; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    cg.computeVertexNormals(); const chip = mesh(cg, choc, x, top(x, z, q) - r * .015, z); chip.scale.y = .55; chip.rotation.y = rnd(6); group.add(chip);
  }
  return group;
}
export function cookiePlate() {
  const group = new THREE.Group(), prof = [[0, .06], [.9, .0], [1.08, 0], [1.3, .06], [1.55, .2], [1.59, .235], [1.54, .25], [1.28, .13], [1.05, .075], [.6, .068], [0, .066]], N = prof.length - 1;
  const t = tex(512, 512, (g, w, h) => { g.fillStyle = '#f1efe8'; g.fillRect(0, 0, w, h); const Y = i => h * (1 - i / N); g.fillStyle = '#38598a'; g.fillRect(0, Y(6.45), w, Y(5.6) - Y(6.45)); g.fillRect(0, Y(7.35), w, 6); for (let x = 8; x < w; x += 32) { g.beginPath(); g.arc(x, Y(6.85), 5, 0, 7); g.fill(); } speckle(g, w, h, 500, ['rgba(80,60,40,.35)']); });
  group.add(mesh(new THREE.LatheGeometry(v2(prof), 64), glaze(t)));
  for (const [x, y, z, r, bite, ry, rz] of [[-.45, .07, -.2, .66, null, 0, 0], [.5, .075, .42, .62, .5, 1.2, 0], [.3, .25, -.35, .57, null, 2.4, .17]]) { const c = cookie(r, bite, x * 7 + 3); c.position.set(x, y, z); c.rotation.set(0, ry, rz); group.add(c); }
  const crumb = std('#c9914f', { roughness: 1 }); for (let i = 0; i < 26; i++) { const a = rnd(6.28), q = rnd(.35, 1.2), m = mesh(new THREE.IcosahedronGeometry(rnd(.015, .045), 0), crumb, Math.cos(a) * q, .085, Math.sin(a) * q); m.rotation.set(rnd(3), rnd(3), rnd(3)); group.add(m); }
  return group;
}

// ---- 蘋果 ----
export function apple() {
  const group = new THREE.Group(), curve = new THREE.SplineCurve(v2([[0, -.76], [.22, -.86], [.5, -.92], [.76, -.76], [.95, -.36], [1.02, .1], [.96, .5], [.76, .82], [.48, .94], [.22, .87], [.07, .76], [0, .73]]));
  const g = new THREE.LatheGeometry(curve.getPoints(150), 200), p = g.attributes.position, col = [], c = new THREE.Color(), red = new THREE.Color('#a8101c'), deep = new THREE.Color('#6d0712'), gold = new THREE.Color('#d9a441');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(x, z), lobe = 1 + Math.cos(a * 5) * .022 * smooth(.3, -.9, y) + Math.sin(a * 2 + 1) * .018;
    x *= lobe; z *= lobe; p.setXYZ(i, x, y * (1 + Math.sin(a + 2) * .02), z);
    const ca = Math.cos(a), sa = Math.sin(a), streak = vnoise(ca * 9 + sa * 3 + 20, y * 1.6) * .6 + vnoise(ca * 23 + 40, sa * 23 + y * 4) * .4, blush = vnoise(ca * 1.6 + 5, sa * 1.6 + y * 1.2);
    c.copy(red).lerp(deep, smooth(.45, .8, streak)).lerp(gold, smooth(.5, .82, blush) * (.35 + .65 * (1 - streak)) + smooth(.72, .92, y) * .45);
    if (hash(Math.round(x * 90), Math.round(y * 90 + z * 57)) > .972) c.lerp(new THREE.Color('#f3dc9a'), .5);   // 皮孔
    if (Math.abs(y) > .7 && Math.hypot(x, z) < .2) c.lerp(new THREE.Color('#7a6a2c'), .6);                      // 果蒂窪
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  group.add(mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .32, clearcoat: .7, clearcoatRoughness: .2, envMapIntensity: .8 })));
  const stem = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .72, 0), new THREE.Vector3(.01, 1.05, 0), new THREE.Vector3(.17, 1.3, .03));
  group.add(mesh(new THREE.TubeGeometry(stem, 14, .042, 8), std('#5a3d22', { roughness: .9 })));
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(.18, .26, .55, .24, .78, 0); shape.bezierCurveTo(.55, -.22, .2, -.26, 0, 0);
  const lg = new THREE.ShapeGeometry(shape, 16), lp = lg.attributes.position, uv = lg.attributes.uv;
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i); uv.setXY(i, x / .8, y / .5 + .5); lp.setXYZ(i, x, x * x * -.22 + Math.abs(y) * .28, -y); }
  lg.computeVertexNormals();
  const leaf = tex(256, 160, (g, w, h) => { g.fillStyle = '#4e7a2b'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(200,220,130,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); for (let x = 20; x < w - 30; x += 30) for (const s of [-1, 1]) { g.moveTo(x, h / 2); g.quadraticCurveTo(x + 22, h / 2 + s * 16, x + 42, h / 2 + s * 48); } g.stroke(); speckle(g, w, h, 500, ['rgba(20,50,10,.3)', 'rgba(190,220,120,.2)']); });
  const l = mesh(lg, std('#fff', { map: leaf, roughness: .6, side: THREE.DoubleSide }), .05, .98, .01); l.rotation.set(.25, .9, .42); group.add(l);
  return group;
}

// ---- 倒蓋在桌上的書（帳篷形，鼠可以躲在下面） ----
export function book() {
  const group = new THREE.Group(), CLOTH = '#3f6069';
  const weave = (g, w, h) => { g.fillStyle = CLOTH; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.1)'; g.fillRect(rnd(w), rnd(h), i % 3 ? 4 : 1, i % 3 ? 1 : 4); } };
  const front = s => tex(340, 490, (g, w, h) => {
    weave(g, w, h); g.translate(w / 2, h / 2); g.rotate(-s * Math.PI / 2); g.textAlign = 'center';   // 字要朝著看得到它的那一側
    const gold = '#e3c27a'; g.strokeStyle = gold; g.lineWidth = 3; g.strokeRect(-h / 2 + 24, -w / 2 + 24, h - 48, w - 48); g.fillStyle = gold;
    if (s > 0) { g.font = '700 62px serif'; g.fillText('倉鼠的夜晚', 0, 14); g.font = '26px serif'; g.fillText('一本被啃過的小說', 0, 66); g.beginPath(); g.arc(0, -86, 30, 0, 7); g.fill(); g.fillStyle = CLOTH; g.beginPath(); g.arc(14, -94, 27, 0, 7); g.fill(); }
    else { g.font = '26px serif'; ['熄燈以後，籠子的門沒有扣好。', '牠探出頭，聞了聞桌上的餅乾。', '整個房間，今晚都是牠的。'].forEach((t, i) => g.fillText(t, 0, -40 + i * 46)); for (let x = 90; x < 190; x += 7) g.fillRect(x, 80, x % 21 ? 2 : 5, 44); }
  });
  const inside = tex(340, 490, (g, w, h) => { g.fillStyle = '#f1e9d8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,32,24,.6)'; for (let x = 40; x < w - 30; x += 19) for (let y = 40; y < h - 50; y += 9) if (rnd() > .06) g.fillRect(x, y, rnd(5, 9), 7); });
  const edges = tex(256, 128, (g, w, h) => { g.fillStyle = '#eee4cf'; g.fillRect(0, 0, w, h); for (let y = 2; y < h; y += rnd(3, 7)) { g.fillStyle = `rgba(120,100,70,${rnd(.18, .5)})`; g.fillRect(rnd(-20, 0), y, w + 20, rnd(1, 2)); } });
  const cloth = std('#fff', { map: tex(256, 256, weave) }), edge = std('#fff', { map: edges }), paper = std('#fff', { map: inside });
  for (const s of [-1, 1]) {
    const cover = mesh(new THREE.BoxGeometry(2.35, .08, 3.4), [cloth, cloth, std('#fff', { map: front(s), roughness: .7 }), cloth, cloth, cloth], s * .83, .85, 0); cover.rotation.z = -s * .79; group.add(cover);
    const pages = mesh(new THREE.BoxGeometry(2.17, .17, 3.22), [edge, edge, paper, paper, edge, edge], s * .745, .765, 0); pages.rotation.z = -s * .79; group.add(pages);
    for (let i = 0; i < 2; i++) {   // 下垂翹起的書頁
      const g = new THREE.PlaneGeometry(2.05, 3.1, 14, 1), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const u = (p.getX(k) * s + 1.025) / 2.05, y = p.getY(k), d = .12 + u * u * (.2 + i * .22), x0 = u * 2.05 * .7 + .06, y0 = 1.62 - u * 2.05 * .71; p.setXYZ(k, s * (x0 - d * .71), Math.max(.03 + i * .02, y0 - d * .7), y); }
      g.computeVertexNormals(); const leaf = mesh(g, std('#fff', { map: inside, side: THREE.DoubleSide })); group.add(leaf);
    }
  }
  const spine = mesh(new THREE.CylinderGeometry(.13, .13, 3.4, 16, 1, false), cloth, 0, 1.64, 0); spine.rotation.x = Math.PI / 2; group.add(spine);
  const rib = new THREE.CatmullRomCurve3([[0, 1.55, 1.55], [.02, 1.3, 1.73], [.06, .6, 1.8], [.1, .06, 1.86], [.35, .02, 2.2], [.3, .02, 2.55]].map(a => new THREE.Vector3(...a)));
  const rg = new THREE.PlaneGeometry(1, 1, 1, 48), rp = rg.attributes.position, pt = new THREE.Vector3();
  for (let j = 0; j <= 48; j++) { rib.getPointAt(j / 48, pt); for (let i = 0; i < 2; i++) rp.setXYZ(j * 2 + i, pt.x + (i - .5) * (j > 45 && i ? .1 : .17), pt.y + .012, pt.z + (i ? .02 : 0)); }
  rg.computeVertexNormals(); group.add(mesh(rg, std('#a8333a', { roughness: .45, side: THREE.DoubleSide })));
  return group;
}
