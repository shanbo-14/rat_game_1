// 可以鑽的透明管道：路線資料（畫管子和走管子共用）
import * as THREE from '../vendor/three.module.min.js';

export const TUBE_R = .62;
export const DOME = { x: -9.2, z: 1.3, r: 1.4, floor: .22 };

const B = .9, DECK = B + 1.55, V = (x, y, z) => new THREE.Vector3(x, y, z);
const FLOOR = B + .6;   // 貼地入口的管中心高度

export const ROUTES = [
  {   // 左側：籠內地面 → 穿過左側牆 → 桌上的圓頂沙盆
    name: '沙盆管道', pts: [V(-6.25, FLOOR, 1.5), V(-6.27, FLOOR + .08, .75), V(-6.5, 2.3, .4), V(-6.95, 3.35, .25), V(-7.75, 3.6, .3), V(-8.9, 2.8, .4), V(-9.22, 1.55, .35), V(-9.2, .92, .7), V(-9.2, .84, 1.15)],
    ends: [{ label: '籠子', floor: B }, { label: '圓頂沙盆', floor: DOME.floor, dome: true }],
  },
  {   // 空中步道：二樓平台 → 繞過後上方 → 木隧道後面
    name: '空中步道', pts: [V(-4.15, DECK + .6, -1.6), V(-4.85, DECK + .72, -1.62), V(-5.35, 4.45, -2.25), V(-5.1, 5.35, -3.4), V(-3.6, 5.7, -3.85), V(-2.0, 5.7, -3.9), V(-.6, 5.15, -3.9), V(.25, 3.3, -3.9), V(.85, 1.8, -3.88), V(1.75, FLOOR, -3.82)],
    ends: [{ label: '二樓平台', floor: DECK }, { label: '隧道後面', floor: B }],
  },
];

for (const r of ROUTES) {
  r.curve = new THREE.CatmullRomCurve3(r.pts, false, 'centripetal'); r.curve.arcLengthDivisions = 400; r.len = r.curve.getLength();
  r.ends.forEach((e, i) => {   // 出入口：管口位置、往管外的水平方向
    const t = r.curve.getTangentAt(i).multiplyScalar(i ? 1 : -1); t.y = 0; e.out = t.normalize(); e.p = r.curve.getPointAt(i).clone(); e.u = i;
  });
}
