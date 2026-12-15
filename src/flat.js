// Software projection for browsers without WebGL 2. Both renderers use
// the same globe, tile IDs, save data and factory simulation.
import { Quaternion, Color } from 'three'
import { V, model, rotor, up } from './models.js'
import { tiles, nearest } from './planet.js'
import { space } from './space.js'
import { measure, watchSize, targetZoom } from './viewport.js'
const tau = 2 * Math.PI

function polygon(ctx, points, color) {
  ctx.beginPath()
  for (const p of points) ctx.lineTo(p.x, -p.y)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

// Bake a small isometric sprite from the same colored triangles as the 3D models.
function sprite(kind) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 100
  const ctx = canvas.getContext('2d')
  const mesh = model(kind)
  if (kind === 'wind') mesh.add(rotor())
  mesh.rotateX(0.47)
  mesh.rotateY(-0.5)
  mesh.updateMatrixWorld(true)
  const triangles = [],
    light = V(-0.6, 0.65, 0.46).normalize()
  mesh.traverse((obj) => {
    const { position, color } = obj.geometry.attributes
    for (let i = 0; i < position.count; i += 3) {
      const pts = [0, 1, 2].map((j) =>
        V()
          .fromBufferAttribute(position, i + j)
          .applyMatrix4(obj.matrixWorld),
      )
      const [a, b, c] = pts
      const normal = V()
        .crossVectors(b.clone().sub(a), c.clone().sub(a))
        .normalize()
      if (normal.z <= 0) continue
      const fill = new Color()
        .fromBufferAttribute(color, i)
        .multiplyScalar(0.56 + 0.75 * Math.max(0, light.dot(normal)))
      triangles.push({ pts, fill: fill.getStyle(), depth: a.z + b.z + c.z })
    }
    obj.geometry.dispose()
  })
  ctx.translate(50, 79)
  const factor = kind === 'wind' ? 71 : kind === 'hub' ? 62 : 88
  ctx.scale(factor, factor)
  for (let { pts, fill } of triangles.sort((a, b) => a.depth - b.depth)) {
    polygon(ctx, pts, fill)
    ctx.strokeStyle = fill
    ctx.lineWidth = 0.005
    ctx.stroke()
  }
  return canvas
}
export function flatView() {
  const canvas = document.querySelector('#screen'),
    ctx = canvas.getContext('2d')
  space(document.querySelector('#space'))
  const rotations = [new Quaternion(), new Quaternion()]
  let layout,
    zoom = 1,
    star = 0,
    auto = null,
    buildings = {},
    marks = new Set(),
    hover = null,
    tint,
    clock = 0,
    launchTile,
    jump = -10,
    flight = -10
  const icons = {}
  const image = (k) => (icons[k] ??= sprite(k))
  const icon = (k) => image(k).toDataURL()
  const scale = () => layout.unit * zoom
  const project = (n) => n.clone().applyQuaternion(rotations[star])
  function resize() {
    const m = measure(canvas)
    if (!m.w || !m.h) return
    layout = m
    canvas.width = Math.round(m.w * m.ratio)
    canvas.height = Math.round(m.h * m.ratio)
  }
  function magnify(value, absolute = false) {
    zoom = Math.min(2.85, Math.max(0.65, absolute ? value : zoom * value))
  }
  function focus(tile) {
    auto = tile
      ? new Quaternion().setFromUnitVectors(
          tile.n,
          V(0, 0.06, 0.9982).normalize(),
        )
      : new Quaternion()
    zoom = targetZoom(tile, layout.unit)
  }
  function turn(dx, dy) {
    auto = null
    rotations[star].premultiply(
      new Quaternion().setFromAxisAngle(up, dx / (4.6 * scale())),
    )
    rotations[star].premultiply(
      new Quaternion().setFromAxisAngle(V(1, 0, 0), dy / (4.6 * scale())),
    )
  }
  function pick(px, py) {
    const x = (px - layout.x) / scale() / 5,
      y = (layout.y - py) / scale() / 5,
      z = 1 - x * x - y * y
    return z < 0
      ? null
      : nearest(
          V(x, y, Math.sqrt(z)).applyQuaternion(rotations[0].clone().invert()),
        )
  }
  function circle(x, y, r, fill) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fillStyle = fill
    ctx.fill()
  }
  function halo(color, r) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    circle(0, 0, r, g)
  }
  const colors = tiles.map(({ kind, f, id }) =>
    new Color(
      {
        water: f < -0.25 ? '#1b7aba' : '#2abcc8',
        forest: '#459673',
        mountain: '#8796a3',
        sand: '#f7cc86',
      }[kind] || '#88c163',
    ).multiplyScalar(0.87 + (id % 5) * 0.046),
  )
  function planet() {
    halo('#16aaff', 6.4)
    circle(0, 0, 5.04, '#65e5ff')
    circle(0, 0, 5, '#14486f')
    const visible = []
    for (const t of tiles) {
      const p = project(t.n).multiplyScalar(5)
      if (p.z < -0.32) continue
      const corners = t.corners.map((v) => project(v).multiplyScalar(5))
      const shade = 0.67 + (0.38 * p.z) / 5 + 0.046 * (p.y - p.x)
      polygon(
        ctx,
        corners,
        colors[t.id].clone().multiplyScalar(shade).getStyle(),
      )
      if (hover === t || marks.has(t)) {
        ctx.strokeStyle = hover === t ? tint : '#a5ffff'
        ctx.lineWidth = 0.05
        ctx.stroke()
      }
      if (p.z > 0.38) visible.push({ t, p })
    }
    for (let { t, p } of visible.sort((a, b) => b.p.y - a.p.y)) {
      ctx.save()
      ctx.translate(p.x, -p.y)
      const b = buildings[t.id]
      if (b) {
        const r = b.type === 'hub' ? 1.2 : 0.78
        circle(0, 0, 0.3, '#172637')
        ctx.drawImage(image(b.type), -r / 2, -r * 0.73, r, r)
        if (b.paused) circle(0.17, -0.28, 0.09, '#ff5342')
      } else if (t.kind === 'iron' || t.kind === 'copper') {
        const blue = t.kind === 'iron'
        circle(0, 0, 0.26, '#3b423f')
        for (let j of [-1, 1, 0]) {
          ctx.save()
          ctx.translate(0.127 * j, 0)
          ctx.rotate(j * 0.45)
          ctx.scale(j ? 0.73 : 1, j ? 0.68 : 1)
          polygon(
            ctx,
            [V(0, 0.4), V(0.12, 0.18), V(0, -0.08), V(-0.12, 0.18)],
            blue ? '#3ce6ff' : '#ffb634',
          )
          polygon(
            ctx,
            [V(0, 0.4), V(0.12, 0.18), V(0, -0.08)],
            blue ? '#167fff' : '#ff651c',
          )
          ctx.restore()
        }
      } else if (t.kind === 'forest' || t.kind === 'mountain') {
        const forest = t.kind === 'forest'
        for (let j of [-1, 1, 0]) {
          ctx.save()
          ctx.translate(j * 0.14, Math.abs(j) * 0.1)
          const r = forest ? 0.15 : 0.22,
            h = forest ? 0.34 : 0.48
          polygon(
            ctx,
            [V(0, h), V(r, -0.05), V(-r, -0.05)],
            forest ? '#135f43' : '#647684',
          )
          polygon(
            ctx,
            [V(0, h), V(0, -0.05), V(-r, -0.05)],
            forest ? '#27864e' : '#c1d4df',
          )
          ctx.restore()
        }
      }
      ctx.restore()
    }
    if (clock - flight < 1.6 && launchTile) {
      const p = project(launchTile.n).multiplyScalar(5),
        t = (clock - flight) / 1.6
      circle(p.x + (7 - p.x) * t, -p.y - (5 - p.y) * t, 0.1, '#ffffdc')
    }
  }
  function dyson(count, gate, charge) {
    halo('#ff7722', 6)
    const sun = ctx.createRadialGradient(-0.7, -0.7, 0, 0, 0, 2.3)
    sun.addColorStop(0, '#fff6a7')
    sun.addColorStop(0.8, '#ff8822')
    sun.addColorStop(1, '#ffd266')
    circle(0, 0, 2.3, sun)
    for (let j = 0; j < 3; j++) {
      let track = new Quaternion()
        .setFromAxisAngle(V(0, 0, 1), j * 1.047 - 0.45)
        .multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), 1.12))
      ctx.beginPath()
      for (let i = 0; i <= 144; i++) {
        let a = (i * tau) / 144 + clock * 0.06,
          r = 4 + j * 0.47
        const p = project(
          V(r * Math.cos(a), r * Math.sin(a), 0).applyQuaternion(track),
        )
        if (p.z < 0 && Math.hypot(p.x, p.y) < 2.3) {
          ctx.moveTo(p.x, -p.y)
          continue
        }
        ctx.lineTo(p.x, -p.y)
        if (i % 12 === 0 && i < 144 && i / 12 + j * 12 < count) {
          ctx.fillStyle = '#2d7ddb'
          ctx.fillRect(p.x - 0.29, -p.y - 0.19, 0.58, 0.38)
          ctx.fillStyle = '#ffe88d'
          ctx.fillRect(p.x - 0.29, -p.y - 0.023, 0.58, 0.046)
        }
      }
      ctx.strokeStyle = '#80d8ff'
      ctx.lineWidth = 0.025
      ctx.stroke()
    }
    for (let j = 0; j < gate; j++) {
      let angle = clock * 0.08 + (j * tau) / 6
      ctx.beginPath()
      ctx.arc(0, 0, 5.55, angle, angle + 1)
      ctx.lineWidth = 0.17
      ctx.strokeStyle = charge >= 100 ? '#a8ffff' : '#4296db'
      ctx.stroke()
    }
    if (clock - jump < 2.7)
      halo('#adffff', Math.sin((Math.PI * (clock - jump)) / 2.7) * 24 + 0.01)
  }
  function render(dt, elapsed, num, gate, charge) {
    clock += dt
    const { ratio, x, y } = layout
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const size = scale() * ratio
    ctx.setTransform(size, 0, 0, size, x * ratio, y * ratio)
    if (auto) rotations[star].slerp(auto, 1 - Math.exp(-dt * 8))
    if (star) dyson(num, gate, charge)
    else planet()
  }
  watchSize(resize)
  return {
    icon,
    render,
    pick,
    turn,
    resize,
    focus,
    magnify,
    rebuild(data) {
      buildings = data
    },
    highlight(test) {
      marks = new Set(tiles.filter(test))
    },
    select(t, color) {
      hover = t
      tint = new Color(color).getStyle()
    },
    switchView(value) {
      star = Number(value)
      auto = null
      zoom = 1
    },
    launch(id) {
      flight = clock
      launchTile = tiles[id]
    },
    warp() {
      jump = clock
    },
  }
}
