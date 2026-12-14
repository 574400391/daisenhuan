import * as T from 'three'
import { V, up, Batch, random, mix } from './models.js'
const rand = random(7828),
  sea = 4.94
export const orient = (n) => new T.Quaternion().setFromUnitVectors(up, n)
export const place = (n, h) => n.clone().multiplyScalar(h)
function grid() {
  const p = new T.IcosahedronGeometry(1, 8).attributes.position,
    map = new Map()
  for (let i = 0; i < p.count; i += 3) {
    let vs = [0, 1, 2].map((j) =>
      V()
        .fromBufferAttribute(p, i + j)
        .normalize(),
    )
    let center = V().add(vs[0]).add(vs[1]).add(vs[2]).normalize()
    for (let n of vs) {
      let k = n
        .toArray()
        .map((v) => Math.round(v * 10000))
        .join()
      if (!map.has(k)) map.set(k, { id: map.size, n, corners: [] })
      map.get(k).corners.push(center)
    }
  }
  let cells = [...map.values()]
  for (let t of cells) {
    let ax = V()
        .crossVectors(t.n, Math.abs(t.n.y) > 0.95 ? V(1, 0, 0) : up)
        .normalize(),
      ay = V().crossVectors(t.n, ax)
    let angle = (v) => Math.atan2(v.dot(ay), v.dot(ax))
    t.corners.sort((a, b) => angle(a) - angle(b))
  }
  return cells
}
function height({ x, y, z }) {
  const s = Math.sin,
    c = Math.cos
  let f =
    0.32 * s(6 * x + 3 * y + z) +
    0.28 * c(8 * y + 3 * z - 2 * x) +
    0.23 * s(9 * z - 5 * x + 4 * y) +
    0.14 * c(16 * x - 9 * y + 5 * z) +
    0.1 * c(17 * y + 8 * z)
  if (z > 0) {
    let d = (x1, y1, rx, ry) => ((x - x1) / rx) ** 2 + ((y - y1) / ry) ** 2
    f = Math.max(
      f * 0.85 - 0.12,
      Math.min(0.55, 1.1 - d(0, 0.14, 0.62, 0.48)) + 0.14 * s(15 * x + 6 * y),
      0.75 - d(0.44, -0.39, 0.47, 0.32),
      0.77 - d(-0.55, -0.52, 0.32, 0.24),
      0.9 - d(-0.54, 0.5, 0.44, 0.36),
    )
    f = Math.min(
      f,
      -0.56 + d(-0.51, -0.19, 0.39, 0.205),
      -0.5 + d(0.63, 0.35, 0.36, 0.26),
      -0.53 + d(-0.12, -0.65, 0.32, 0.44),
    )
  }
  return f
}
export const tiles = grid()
export const nearest = (n, allowed = () => true) =>
  tiles
    .filter(allowed)
    .reduce((a, t) => (!a || t.n.dot(n) > a.n.dot(n) ? t : a), null)
const front = (x, y) => nearest(V(x, y, Math.sqrt(1 - x * x - y * y)))
for (let t of tiles) {
  const f = height(t.n) + rand() * 0.15 - 0.053
  t.water = f < 0
  t.beach = f < 0.135 && !t.water
  t.r = t.water ? sea : 5 + Math.floor(Math.max(0, f) * 6) * 0.052
  t.kind = t.water ? 'water' : t.beach ? 'sand' : 'land'
  t.f = f
}
export const base = front(0, 0.225)
export const winds = [front(-0.28, 0.33), front(-0.43, 0.28)]
const reserved = [base, ...winds]
for (let t of reserved) {
  t.kind = 'land'
  t.water = false
  t.r = 5.155
  t.start = true
}
for (let t of tiles) {
  if (t.water || t.start || t.beach || t.n.distanceTo(base.n) < 0.27) continue
  let { x, y, z } = t.n
  let cliff =
    ((x + 0.51) ** 2 + (y - 0.53) ** 2 < 0.035 && z > 0) ||
    ((x - 0.62) ** 2 + (y + 0.4) ** 2 < 0.02 && z > 0) ||
    (t.f > 0.53 && z < 0.4)
  if (cliff && rand() > 0.22) t.kind = 'mountain'
  else if (rand() < 0.46 + 0.21 * Math.cos(15 * x + 8 * y)) t.kind = 'forest'
}
for (let [x, y, kind] of [
  [-0.39, 0.025, 'iron'],
  [0.368, 0.122, 'copper'],
  [-0.57, -0.46, 'copper'],
  [0.3, -0.34, 'iron'],
  [0.54, -0.24, 'copper'],
  [0.06, 0.59, 'iron'],
  [-0.71, 0.31, 'iron'],
  [-0.17, -0.12, 'copper'],
  [0.02, -0.84, 'iron'],
]) {
  let t = front(x, y)
  t.kind = kind
  t.r = 5.15
  t.water = false
}
for (let t of tiles)
  if (!t.water && !t.start && t.n.z < 0.57 && rand() < 0.124)
    t.kind = rand() < 0.52 ? 'iron' : 'copper'
export function terrain() {
  const b = new Batch()
  for (let { n, corners, r, water, kind, f } of tiles) {
    let k = rand(),
      col = water
        ? mix(
            0x1567ad,
            0x28d4cd,
            Math.max(0, Math.min(1, 1 + f * 2.7)) * 0.76 + k * 0.2,
          )
        : kind === 'sand'
          ? mix(0xe6bb72, 0xffe3a2, k)
          : kind === 'mountain'
            ? mix(0x626d75, 0x91a0a3, k)
            : mix(0x369a74, 0xa1d462, k * 0.63 + f * 0.32)
    if (kind === 'forest') col = mix(col, 0x167562, 0.43)
    if (kind === 'iron' || kind === 'copper') col = mix(col, 0x8c7666, 0.45)
    const center = place(n, r)
    for (let i = 0; i < corners.length; i++) {
      let v = corners[i],
        w = corners[(i + 1) % corners.length],
        a = place(v, r),
        d = place(w, r)
      let inner = (p) =>
        p
          .clone()
          .lerp(center, water ? 0 : 0.038)
          .addScaledVector(n, water ? 0 : 0.012)
      let aa = inner(a),
        dd = inner(d)
      b.tri(
        center,
        aa,
        dd,
        mix(col, 0xffffff, rand() * (water ? 0.019 : 0.009)),
      )
      if (!water) {
        let side = mix(col, 0x645339, 0.35)
        b.tri(aa, a, d, side)
        b.tri(aa, d, dd, side)
        for (let [h, low, c] of [
          [r, r - 0.055, mix(col, 0x584929, 0.42)],
          [r - 0.055, sea - 0.1, mix(0x88624d, 0xbf966b, k)],
        ]) {
          let l = place(v, low),
            m = place(w, low)
          b.tri(place(v, h), l, m, c)
          b.tri(place(v, h), m, place(w, h), c)
        }
      }
    }
    if (water && rand() < 0.36) {
      b.at(center, orient(n))
      for (let i = 0; i < 2; i++)
        b.box(
          mix(col, 0xb3ffff, 0.46),
          rand() * 0.18 - 0.08,
          0.004,
          rand() * 0.22 - 0.1,
          0.06 + rand() * 0.1,
          0.01,
          0.019,
        )
    }
  }
  let mesh = b.mesh()
  mesh.castShadow = false
  return mesh
}
export function details(buildings) {
  const b = new Batch()
  for (let { n, r, id, kind, water } of tiles) {
    if (water || buildings[id]) continue
    const rnd = random(id * 47267 + 344),
      pick = (a) => a[Math.floor(rnd() * a.length)]
    b.at(place(n, r), orient(n))
    if (kind === 'forest') {
      for (let i = 0; i < 3 + Math.floor(rnd() * 3); i++) {
        let a = i * 2.4,
          x = i ? 0.217 * Math.cos(a) : 0,
          z = i ? 0.217 * Math.sin(a) : 0,
          h = 0.23 + rnd() * 0.36
        b.cyl(0x673f28, x, 0.076, z, 0.027, 0.17, 5)
        let col = pick([0x116456, 0x167951, 0x27894f, 0x10624f, 0x36874b])
        b.cyl(col, x, h * 0.47, z, h * 0.292, h * 0.58, 6, 0.06)
        b.cyl(
          mix(col, 0xace759, 0.19),
          x,
          h * 0.74,
          z,
          h * 0.213,
          h * 0.56,
          6,
          0,
        )
      }
    } else if (kind === 'mountain') {
      for (let i = 0; i < 4; i++) {
        let x = i ? 0.19 * Math.cos(i * 2.3) : 0,
          z = i ? 0.2 * Math.sin(i * 2.3) : 0,
          h = (i ? 0.32 : 0.55) + rnd() * 0.37
        b.cyl(
          pick([0x637281, 0x7d8790, 0x98a2a3]),
          x,
          h * 0.46,
          z,
          i ? 0.206 : 0.347,
          h,
          5,
          0.05,
        )
        if (h > 0.54)
          b.cyl(0xe7f7ff, x, h * 0.828, z, i ? 0.084 : 0.14, h * 0.4, 5, 0)
      }
    } else if (kind === 'iron' || kind === 'copper') {
      let iron = kind === 'iron'
      for (let i = 0; i < 9; i++) {
        let x = 0.208 * Math.cos(i * 2.4),
          z = 0.208 * Math.sin(i * 2.4)
        b.rock(
          pick([0x544a43, 0x485764, 0x807365]),
          x,
          0.045,
          z,
          0.127,
          0.117 * rnd(),
          0.143,
        )
      }
      for (let i = 0; i < 7; i++) {
        let a = i * 2.4,
          x = i ? 0.158 * Math.cos(a) : 0,
          z = i ? 0.158 * Math.sin(a) : 0,
          h = (i ? 0.2 : 0.43) + rnd() * 0.18
        let c = iron
          ? pick([0x00aeef, 0x21cbff, 0x0578cf])
          : pick([0xff7020, 0xff8e19, 0xef440a])
        let q = i ? -0.43 * Math.cos(a) : 0.06,
          p = i ? 0.43 * Math.sin(a) : 0
        b.cyl(c, x, h * 0.39, z, 0.096, h * 0.77, 5, 0.86, p, 0, q)
        b.cyl(
          iron ? 0x7efaff : 0xffca48,
          x - q * h * 0.38,
          h * 0.88,
          z + p * h * 0.38,
          0.085,
          h * 0.26,
          5,
          0,
          p,
          0,
          q,
        )
      }
    } else if (rnd() < 0.28) {
      for (let i = 0; i < 3; i++)
        b.rock(
          pick([0x8b9897, 0x737977, 0xb9b598]),
          rnd() * 0.4 - 0.2,
          0.017,
          rnd() * 0.34 - 0.17,
          0.054 + rnd() * 0.087,
          rnd() * 0.12,
          0.09,
        )
    }
  }
  return b.mesh()
}
