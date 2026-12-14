import * as T from 'three'
export const V = (...v) => new T.Vector3(...v),
  up = V(0, 1, 0)
export function random(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t)
const geo = new Map()
function primitive(name, make) {
  if (!geo.has(name)) {
    let g = make()
    geo.set(name, g.index ? g.toNonIndexed() : g)
  }
  return geo.get(name)
}
const mat = new T.MeshLambertMaterial({
  vertexColors: true,
  flatShading: true,
  side: T.DoubleSide,
})
export class Batch {
  p = []
  c = []
  matrix = new T.Matrix4()
  at(pos = V(), q = new T.Quaternion(), scale = 1) {
    this.matrix.compose(pos, q, V(scale, scale, scale))
    return this
  }
  tri(a, b, c, col) {
    let { r, g, b: blue } = new T.Color(col)
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    this.c.push(r, g, blue, r, g, blue, r, g, blue)
  }
  add(g, col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const t = new T.Matrix4()
      .compose(
        V(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')),
        V(w, h, d),
      )
      .premultiply(this.matrix)
    const p = g.attributes.position,
      v = V(),
      c = new T.Color(col)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(t)
      this.p.push(v.x, v.y, v.z)
      this.c.push(c.r, c.g, c.b)
    }
  }
  box(c, ...a) {
    this.add(
      primitive('box', () => new T.BoxGeometry()),
      c,
      ...a,
    )
  }
  rock(c, ...a) {
    this.add(
      primitive('rock', () => new T.DodecahedronGeometry(1)),
      c,
      ...a,
    )
  }
  cyl(c, x, y, z, r, h, n = 8, top = 1, ...rot) {
    this.add(
      primitive(n + ':' + top, () => new T.CylinderGeometry(top, 1, 1, n)),
      c,
      x,
      y,
      z,
      r,
      h,
      r,
      ...rot,
    )
  }
  mesh(material = mat) {
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.computeVertexNormals()
    let mesh = new T.Mesh(g, material)
    mesh.receiveShadow = mesh.castShadow = true
    return mesh
  }
}
const white = 0xf5f6ed,
  steel = 0x788fa7,
  dark = 0x243448,
  black = 0x111e30,
  orange = 0xff7921,
  cyan = 0x52ffff,
  blue = 0x2782da
export function model(type, level = 1) {
  const b = new Batch(),
    box = b.box.bind(b),
    c = b.cyl.bind(b)
  const stack = (color, y, r, h, top = 1, n = 12) =>
    c(color, 0, y, 0, r, h, n, top)
  function panel(x, y, z, s = 1) {
    box(dark, x, y, z, 0.35 * s, 0.038, 0.22 * s)
    for (let j = -1; j <= 1; j++)
      for (let k of [-1, 1])
        box(
          j === 1 ? 0x3061bb : 0x224d99,
          x + j * 0.108 * s,
          y + 0.022,
          z + k * 0.052 * s,
          0.1 * s,
          0.01,
          0.093 * s,
        )
  }
  if (type === 'remove') {
    box(steel, 0, 0.19, 0, 0.08, 0.48, 0.08, 0, 0, -0.62)
    box(orange, 0.12, 0.36, 0, 0.36, 0.16, 0.17, 0, 0, -0.62)
    box(dark, 0.26, 0.26, 0, 0.07, 0.17, 0.18, 0, 0, -0.62)
    return b.mesh()
  }
  stack(black, 0.025, 0.327, 0.115, 0.98, 8)
  stack(steel, 0.086, 0.31, 0.04, 0.94, 8)
  stack(dark, 0.107, 0.268, 0.02, 1, 8)
  for (let i = 0; i < 8; i++) {
    let a = (i * Math.PI) / 4
    box(
      i % 2 ? cyan : orange,
      0.285 * Math.sin(a),
      0.108,
      0.285 * Math.cos(a),
      0.085,
      0.028,
      0.032,
      0,
      a,
    )
  }
  if (type === 'hub') {
    stack(white, 0.16, 0.295, 0.12, 0.92)
    stack(black, 0.24, 0.25, 0.055)
    stack(cyan, 0.26, 0.255, 0.022)
    stack(white, 0.31, 0.28, 0.09, 0.91)
    stack(steel, 0.39, 0.19, 0.1, 0.75)
    stack(dark, 0.49, 0.13, 0.2)
    stack(cyan, 0.59, 0.125, 0.1)
    stack(white, 0.66, 0.165, 0.045, 0.8)
    stack(orange, 0.71, 0.117, 0.07, 0.76)
    stack(dark, 0.79, 0.07, 0.11, 0.55)
    stack(cyan, 0.88, 0.02, 0.16)
    for (let i = 0; i < 4; i++) {
      let a = (i * Math.PI) / 2 + 0.4,
        x = Math.sin(a),
        z = Math.cos(a)
      box(white, x * 0.31, 0.195, z * 0.31, 0.145, 0.22, 0.21, 0, a)
      box(orange, x * 0.35, 0.29, z * 0.35, 0.14, 0.06, 0.125, 0, a)
      box(black, x * 0.422, 0.18, z * 0.422, 0.11, 0.095, 0.01, 0, a)
      box(cyan, x * 0.43, 0.2, z * 0.43, 0.08, 0.02, 0.012, 0, a)
      box(white, x * 0.135, 0.48, z * 0.135, 0.073, 0.31, 0.066, -0.18, a)
    }
    for (let i of [-1, 1]) {
      box(steel, i * 0.44, 0.19, 0, 0.45, 0.056, 0.075)
      panel(i * 0.56, 0.24, 0, 1.18)
      panel(i * 0.56, 0.24, 0.27, 1.18)
    }
  } else if (type === 'wind') {
    stack(white, 0.16, 0.16, 0.13, 0.52)
    stack(orange, 0.24, 0.079, 0.055)
    stack(white, 0.53, 0.06, 0.56, 0.59)
    box(white, 0, 0.815, 0, 0.13, 0.12, 0.22)
    box(orange, 0, 0.82, -0.1, 0.128, 0.116, 0.05)
  } else if (type === 'tide') {
    stack(white, 0.162, 0.29, 0.095, 0.83)
    stack(0x972efa, 0.222, 0.242, 0.05)
    stack(dark, 0.265, 0.26, 0.05)
    stack(0xb080ff, 0.41, 0.112, 0.3, 0.74)
    stack(white, 0.572, 0.132, 0.073, 0.72)
    stack(cyan, 0.643, 0.06, 0.085)
    for (let j = 0; j < 6; j++) {
      let a = (j * Math.PI) / 3,
        x = Math.sin(a),
        z = Math.cos(a)
      box(steel, x * 0.188, 0.385, z * 0.188, 0.071, 0.252, 0.08, -0.21, a)
      box(0xd9aaff, x * 0.2, 0.39, z * 0.2, 0.073, 0.1, 0.089, -0.21, a)
      box(white, x * 0.29, 0.073, z * 0.29, 0.132, 0.145, 0.15, 0, a)
    }
  } else if (type === 'port') {
    stack(steel, 0.17, 0.265, 0.12, 0.9)
    stack(cyan, 0.241, 0.233, 0.036)
    stack(black, 0.273, 0.218, 0.04)
    for (let j of [-1, 1]) {
      box(white, j * 0.215, 0.346, 0, 0.099, 0.36, 0.36)
      box(dark, j * 0.22, 0.52, 0, 0.116, 0.055, 0.382)
      box(orange, j * 0.217, 0.564, 0.086, 0.105, 0.054, 0.186)
      box(cyan, j * 0.217, 0.569, -0.096, 0.1, 0.045, 0.136)
      box(orange, j * 0.076, 0.42, 0, 0.065, 0.233, 0.096, 0, 0, j * 0.24)
    }
    stack(white, 0.484, 0.076, 0.34, 1)
    stack(blue, 0.725, 0.076, 0.153, 0)
    stack(dark, 0.615, 0.078, 0.054)
  } else if (type === 'mine') {
    stack(steel, 0.18, 0.225, 0.13)
    stack(orange, 0.29, 0.206, 0.129, 0.82)
    stack(black, 0.36, 0.151, 0.06)
    stack(cyan, 0.393, 0.115, 0.015)
    stack(dark, 0.43, 0.08, 0.074)
    for (let i = 0; i < 3; i++) {
      let a = i * 2.094,
        x = Math.sin(a),
        z = Math.cos(a)
      box(black, x * 0.196, 0.32, z * 0.196, 0.098, 0.45, 0.08, -0.32, a)
      box(orange, x * 0.15, 0.427, z * 0.15, 0.118, 0.25, 0.094, -0.36, a)
      box(white, x * 0.09, 0.548, z * 0.09, 0.105, 0.082, 0.18, 0, a)
      box(orange, x * 0.25, 0.147, z * 0.25, 0.136, 0.107, 0.139, 0, a)
    }
    stack(dark, 0.563, 0.083, 0.078)
    stack(orange, 0.608, 0.065, 0.02)
  } else if (type === 'forge') {
    stack(steel, 0.21, 0.24, 0.19)
    stack(orange, 0.306, 0.22, 0.12, 0.89)
    stack(black, 0.385, 0.205, 0.05)
    stack(0xffb528, 0.43, 0.16, 0.08)
    stack(dark, 0.485, 0.212, 0.055, 0.86)
    stack(0xff4611, 0.515, 0.13, 0.018)
    stack(0xffde66, 0.525, 0.078, 0.02)
    for (let i of [-1, 1]) {
      c(dark, i * 0.166, 0.34, -0.114, 0.079, 0.41)
      c(white, i * 0.166, 0.53, -0.114, 0.075, 0.166)
      c(orange, i * 0.166, 0.627, -0.114, 0.074, 0.05)
      c(dark, i * 0.166, 0.673, -0.114, 0.086, 0.048)
      box(dark, i * 0.126, 0.25, 0.184, 0.094, 0.26, 0.104)
      box(0xffb434, i * 0.126, 0.274, 0.24, 0.044, 0.124, 0.018)
    }
  } else if (type === 'fab') {
    stack(white, 0.184, 0.272, 0.15, 0.92, 8)
    stack(blue, 0.284, 0.225, 0.07)
    stack(black, 0.33, 0.219, 0.047)
    stack(cyan, 0.358, 0.187, 0.019)
    box(blue, 0, 0.5, 0, 0.166, 0.166, 0.166, 0.79, 0.3, 0.61)
    box(cyan, 0, 0.506, 0, 0.157, 0.179, 0.178, 0.79, 0.3, 0.61)
    for (let i = 0; i < 4; i++) {
      let a = i * 1.57
      box(
        white,
        Math.sin(a) * 0.215,
        0.398,
        Math.cos(a) * 0.215,
        0.086,
        0.273,
        0.086,
        0,
        a,
      )
      box(
        blue,
        Math.sin(a) * 0.215,
        0.552,
        Math.cos(a) * 0.215,
        0.085,
        0.05,
        0.085,
        0,
        a,
      )
    }
  } else if (type === 'launch') {
    stack(steel, 0.18, 0.229, 0.15, 0.73)
    stack(black, 0.257, 0.175, 0.042)
    stack(orange, 0.32, 0.094, 0.09)
    stack(white, 0.53, 0.098, 0.36)
    stack(orange, 0.786, 0.098, 0.154, 0)
    stack(black, 0.673, 0.1, 0.046)
    for (let i of [-1, 1]) {
      c(orange, i * 0.112, 0.384, 0, 0.05, 0.285)
      c(white, i * 0.112, 0.572, 0, 0.05, 0.09, 8, 0)
      box(steel, i * 0.179, 0.381, -0.118, 0.05, 0.56, 0.057)
      for (let k = 0; k < 3; k++)
        box(orange, i * 0.179, 0.23 + k * 0.155, -0.118, 0.069, 0.051, 0.072)
    }
  }
  if (level > 1) stack(level === 3 ? 0xffbf31 : cyan, 0.077, 0.332, 0.035, 1, 8)
  return b.mesh()
}
export function rotor() {
  let b = new Batch()
  for (let i = 0; i < 3; i++) {
    let a = (i * Math.PI * 2) / 3
    for (let [r, w, l, c] of [
      [0.15, 0.049, 0.27, white],
      [0.312, 0.034, 0.063, orange],
    ]) {
      b.box(c, -r * Math.sin(a), r * Math.cos(a), 0, w, l, 0.024, 0, 0.26, a)
    }
  }
  b.cyl(dark, 0, 0, 0, 0.064, 0.1, 10, 1, Math.PI / 2)
  b.rock(orange, 0, 0, 0.046, 0.052, 0.054, 0.054)
  let m = b.mesh()
  m.position.set(0, 0.82, 0.15)
  return m
}
export function illuminate(scene) {
  scene.add(new T.HemisphereLight(0xe1f3ff, 0x9bb5ef, 1.68))
  let sun = new T.DirectionalLight(0xfff2d7, 2.36)
  sun.position.set(-7, 9, 6)
  scene.add(sun)
  let rim = new T.DirectionalLight(0x569aff, 1.55)
  rim.position.set(5, 1, -4)
  scene.add(rim)
  return sun
}
