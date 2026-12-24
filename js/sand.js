// 會被身體壓出形狀的沙面：壓到的地方凹下去、旁邊堆起來，過一陣子才慢慢抹平
import * as THREE from '../vendor/three.module.min.js';

const RINGS = 42, SEG = 96;
let grain;
function grainTexture() {
  if (grain) return grain;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d6c09b'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16000; i++) { g.fillStyle = ['#bfa47c', '#e8d6b4', '#a98f6b', '#f2e6cc', '#cbb18a'][Math.random() * 5 | 0]; const s = Math.random() < .93 ? 1 : 2; g.fillRect(Math.random() * 256, Math.random() * 256, s, s); }
  grain = new THREE.CanvasTexture(c); grain.colorSpace = THREE.SRGBColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.anisotropy = 4; return grain;
}

const _inv = new THREE.Matrix4(), _o = new THREE.Vector3(), _d = new THREE.Vector3();

export class SandPatch {
  constructor(x, z, r, rest, floor) {
    this.x = x; this.z = z; this.r = r; this.rest = rest; this.floor = floor; this.dirty = false;
    const pos = [x, rest, z], uv = [0, 0], col = [1, 1, 1], idx = [];
    this.base = [rest];
    for (let i = 1; i <= RINGS; i++) for (let j = 0; j < SEG; j++) {
      const a = j / SEG * Math.PI * 2, q = r * i / RINGS, px = Math.cos(a) * q, pz = Math.sin(a) * q;
      // 沙面本來就有一點起伏
      const y = rest + (Math.sin(px * 5.3 + pz * 2.1) * Math.sin(pz * 4.7 - px * 1.9) * .012 + (Math.random() - .5) * .004) * (1 - Math.pow(i / RINGS, 4));
      pos.push(x + px, y, z + pz); uv.push(px * 1.1, pz * 1.1); col.push(1, 1, 1); this.base.push(y);
    }
    const at = (i, j) => 1 + (i - 1) * SEG + (j % SEG);
    for (let j = 0; j < SEG; j++) idx.push(0, at(1, j + 1), at(1, j));
    for (let i = 1; i < RINGS; i++) for (let j = 0; j < SEG; j++) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
    const g = this.g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: grainTexture(), vertexColors: true, roughness: 1, envMapIntensity: .4 })); this.mesh.receiveShadow = true;
  }
  // blobs: [{ m: 把單位球變成身體部位的世界矩陣, push: 壓下去時旁邊堆多高 }]
  update(dt, blobs) {
    const P = this.g.attributes.position.array, C = this.g.attributes.color.array, n = this.base.length;
    const near = blobs.filter(b => { const e = b.m.elements; return Math.hypot(e[12] - this.x, e[14] - this.z) < this.r + 1.2 && e[13] < this.rest + 1.4; });
    if (!near.length && !this.dirty) return;
    const local = near.map(b => { const inv = _inv.copy(b.m).invert().clone(), e = b.m.elements, reach = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); return { inv, x: e[12], z: e[14], reach, push: b.push }; });
    const relax = Math.min(1, dt * .1); let moved = false, off = false;
    for (let i = 0; i < n; i++) {
      const k = i * 3, x = P[k], z = P[k + 2], base = this.base[i]; let y = P[k + 1], bank = 0;
      y += (base - y) * relax;
      for (const b of local) {
        const dx = x - b.x, dz = z - b.z, far = b.reach + .3; if (dx * dx + dz * dz > far * far) continue;
        // 垂直線和橢球的交點：取最低的那個，就是身體底面
        _o.set(x, 0, z).applyMatrix4(b.inv); const e = b.inv.elements; _d.set(e[4], e[5], e[6]);
        const A = _d.lengthSq(), B = _o.dot(_d), C0 = _o.lengthSq(), disc = B * B - A * (C0 - 1.1);
        if (disc > 0) { const bottom = (-B - Math.sqrt(disc)) / A; if (bottom < y + .004 && bottom > this.floor - .5) y = Math.max(this.floor, bottom - .006); else if (b.push) bank = Math.max(bank, b.push * Math.max(0, 1 - Math.abs(bottom - base) / .22)); }
        else if (b.push) { const miss = (C0 - 1.1) - B * B / A; bank = Math.max(bank, b.push * Math.max(0, 1 - miss / 1.1)); }   // 身體旁邊：被擠出來的沙
      }
      // 邊緣貼著盆子不動
      const edge = Math.min(1, (this.r - Math.hypot(x - this.x, z - this.z)) / .12);
      if (bank > 0 && y >= base - .005) y += (base + bank * edge - y) * Math.min(1, dt * 5) * (y < base + bank * edge ? 1 : 0);
      if (Math.abs(y - P[k + 1]) > 1e-5) { P[k + 1] = y; moved = true; const shade = 1 + Math.max(-.22, Math.min(.06, (y - base) * 1.6)); C[k] = C[k + 1] = C[k + 2] = shade; }
      if (Math.abs(y - base) > .002) off = true;
    }
    this.dirty = off;
    if (moved) { this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true; this.g.computeVertexNormals(); }
  }
}
