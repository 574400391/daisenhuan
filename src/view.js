import { handheld, measure, watchSize, targetZoom } from './viewport.js'
import * as T from 'three'
import { V, Batch, model, rotor, illuminate, up } from './models.js'
import {
  tiles,
  base,
  place,
  orient,
  nearest,
  terrain,
  details,
} from './planet.js'
import { space, glow, orbit, dyson } from './space.js'
export function view() {
  const canvas = document.querySelector('#screen')
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new T.Scene(),
    world = new T.Group(),
    system = new T.Group(),
    camera = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 90)
  camera.position.z = 27
  scene.add(system)
  system.add(world)
  let sphere = dyson()
  scene.add(sphere.root)
  sphere.root.visible = false
  let sun = illuminate(scene)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.castShadow = true
  const shadowSize = handheld.matches ? 1024 : 2048
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(sun.shadow.camera, {
    left: -7,
    right: 7,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 27,
  })
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.013
  space(document.querySelector('#space'))
  let updateOrbit = orbit(system),
    decor,
    facilities,
    windmills = [],
    drones = [],
    shapes = [],
    targets = [],
    timer = 0,
    zoom = 1,
    auto = null
  world.add(terrain())
  const marker = new T.Mesh(
    new T.RingGeometry(0.33, 0.366, 6),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  marker.rotation.x = -Math.PI / 2
  const cursor = new T.Group(),
    highlights = new T.Group()
  cursor.add(marker)
  world.add(cursor, highlights)
  cursor.visible = false
  let guide = glow(0x44faff, 0.65, 0.95)
  world.add(guide)
  guide.position.copy(place(base.n, base.r + 1.68))
  const trail = new T.Group()
  for (let i = 0; i < 17; i++) {
    let flare = glow(
      i < 3 ? 0xfff4b0 : 0x38dfff,
      0.68 * (1 - i / 19),
      0.87 - i * 0.043,
    )
    trail.add(flare)
  }
  system.add(trail)
  let launchTime = -10,
    source = V()
  function launch(id) {
    let t = tiles[id]
    if (!t) return
    source.copy(place(t.n, t.r + 0.84)).applyQuaternion(world.quaternion)
    launchTime = timer
  }
  let icons = {}
  function icon(type) {
    if (icons[type]) return icons[type]
    const s = new T.Scene(),
      cam = new T.OrthographicCamera(-0.53, 0.53, 0.54, -0.52, 0.1, 20)
    illuminate(s)
    let m = model(type)
    if (type === 'wind') {
      m.add(rotor())
      m.scale.setScalar(0.78)
    } else m.scale.setScalar(1.19)
    s.add(m)
    cam.position.set(2.4, 2.36, 4)
    cam.lookAt(0, type === 'wind' ? 0.44 : 0.4, 0)
    renderer.setSize(128, 128, false)
    renderer.render(s, cam)
    return (icons[type] = canvas.toDataURL())
  }
  let unit, screenWidth, screenHeight
  const offset = V()
  function updateCamera() {
    camera.position.set(offset.x / zoom, offset.y / zoom, 27)
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function resize() {
    const layout = measure(canvas)
    if (!layout.w || !layout.h) return
    const { w, h, x, y, ratio } = layout
    unit = layout.unit
    screenWidth = w
    screenHeight = h
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    offset.set((w / 2 - x) / unit, (y - h / 2) / unit, 0)
    Object.assign(camera, {
      left: -w / unit / 2,
      right: w / unit / 2,
      top: h / unit / 2,
      bottom: -h / unit / 2,
      zoom,
    })
    updateCamera()
  }
  function rebuild(buildings) {
    for (let m of [decor, facilities])
      if (m) {
        world.remove(m)
        m.traverse((o) => {
          if (o.isMesh || o.isLine) o.geometry.dispose()
          if (o.isSprite) o.material.map.dispose()
          if (o.isSprite || o.isLine) o.material.dispose()
        })
      }
    decor = details(buildings)
    facilities = new T.Group()
    world.add(decor, facilities)
    windmills = []
    drones = []
    shapes = []
    for (let [id, { type, level, paused }] of Object.entries(buildings)) {
      let t = tiles[id],
        m = model(type, level)
      m.position.copy(place(t.n, t.r + 0.01))
      m.quaternion.copy(orient(t.n))
      if (type === 'hub') m.scale.setScalar(1.72)
      if (type === 'wind') {
        let r = rotor()
        windmills.push(r)
        m.add(r)
        m.rotateY(Math.PI)
      }
      if (type === 'hub' || type === 'forge' || type === 'fab') {
        const lamp = glow(type === 'forge' ? 0xff6413 : 0x28edff, 0.83, 0.76)
        lamp.position.y = type === 'hub' ? 0.64 : 0.57
        m.add(lamp)
      }
      if (paused) {
        let badge = new Batch()
        for (let x of [-0.07, 0.07])
          badge.box(0xff3646, x, 0.72, 0, 0.082, 0.07, 0.32)
        m.add(badge.mesh())
      }
      m.userData.id = t.id
      shapes.push(m)
      facilities.add(m)
      if (type === 'hub' || type === 'wind' || paused) continue
      let curve = (p) =>
        place(
          t.n.clone().lerp(base.n, p).normalize(),
          T.MathUtils.lerp(t.r + 0.56, base.r + 0.82, p) +
            Math.sin(p * Math.PI) * 0.48,
        )
      let line = new T.Line(
        new T.BufferGeometry().setFromPoints(
          Array.from({ length: 41 }, (_, i) => curve(i / 40)),
        ),
        new T.LineDashedMaterial({
          color: 0xb9f8ff,
          dashSize: 0.059,
          gapSize: 0.077,
          transparent: true,
          opacity: 0.64,
        }),
      )
      line.computeLineDistances()
      facilities.add(line)
      let b = new Batch()
      b.box(0xe4efff, 0, 0, 0, 0.142, 0.084, 0.104)
      b.box(0xff8923, 0, 0.036, 0, 0.091, 0.042, 0.09)
      for (let i of [-1, 1])
        b.box(0x203047, 0, 0, i * 0.066, 0.178, 0.08, 0.043)
      let drone = b.mesh()
      drone.add(glow(0x48ffff, 0.32))
      facilities.add(drone)
      drones.push({ drone, curve, id: t.id })
    }
  }
  function highlight(test) {
    highlights.children.forEach((m) => m.material.dispose())
    highlights.clear()
    targets = []
    for (let t of tiles)
      if (test(t)) {
        let p = new T.Mesh(
          marker.geometry,
          new T.MeshBasicMaterial({
            color: 0x80ffef,
            transparent: true,
            side: T.DoubleSide,
            depthWrite: false,
          }),
        )
        p.position.copy(place(t.n, t.r + 0.068))
        p.quaternion.copy(orient(t.n))
        p.rotateX(-Math.PI / 2)
        highlights.add(p)
        targets.push(p)
      }
  }
  function select(tile, color) {
    cursor.visible = !!tile
    if (!tile) return
    cursor.position.copy(place(tile.n, tile.r + 0.09))
    cursor.quaternion.copy(orient(tile.n))
    marker.material.color.set(color)
  }
  const ray = new T.Raycaster()
  function pick(x, y, building = true) {
    ray.setFromCamera(
      { x: (x / screenWidth) * 2 - 1, y: 1 - (y / screenHeight) * 2 },
      camera,
    )
    let group = sphere.root.visible ? sphere.root : world
    let pt = ray.ray.intersectSphere(new T.Sphere(V(), 5.11), V())
    if (building) {
      let hit = ray.intersectObjects(shapes, false)[0]
      if (hit && hit.point.z > 0) return tiles[hit.object.userData.id]
    }
    return pt
      ? nearest(
          pt.normalize().applyQuaternion(group.quaternion.clone().invert()),
        )
      : null
  }
  function turn(x, y) {
    auto = null
    let g = sphere.root.visible ? sphere.root : world
    g.rotateOnWorldAxis(up, x / (unit * zoom * 4.6))
    g.rotateOnWorldAxis(V(1, 0, 0), y / (unit * zoom * 4.6))
  }
  function focus(tile) {
    auto = tile
      ? new T.Quaternion().setFromUnitVectors(
          tile.n,
          V(0, 0.06, 0.9982).normalize(),
        )
      : new T.Quaternion()
    magnify(targetZoom(tile, unit), true)
  }
  function magnify(x, absolute = false) {
    zoom = Math.min(2.85, Math.max(0.65, absolute ? x : zoom * x))
    updateCamera()
  }
  let jumpTime = -10
  function warp() {
    jumpTime = timer
  }
  function render(dt, elapsed, num, gate, charge) {
    timer += dt
    let g = sphere.root.visible ? sphere.root : world
    if (auto) {
      g.quaternion.slerp(auto, 1 - Math.exp(-dt * 8))
      if (g.quaternion.angleTo(auto) < 0.001) auto = null
    }
    if (sphere.root.visible)
      sphere.update(timer, num, gate, charge, timer - jumpTime)
    else {
      updateOrbit(timer)
      trail.visible = timer - launchTime < 1.86
      if (trail.visible) {
        trail.children.forEach((flare, i) => {
          let p = (timer - launchTime - i * 0.019) / 1.5
          flare.visible = p > 0 && p < 1
          if (flare.visible) {
            flare.position
              .copy(source)
              .lerp(V(7.6, 3.5, 2.5), p)
              .add(V(-1, 1.4, 3.3).multiplyScalar(Math.sin(p * Math.PI)))
          }
        })
      }
      for (let r of windmills) r.rotation.z = -elapsed * 1.04 + 0.2
      for (let { curve, drone, id } of drones)
        drone.position.copy(curve(0.5 + 0.5 * Math.sin(elapsed * 0.84 + id)))
      const forward = V(0, 0, 1).applyQuaternion(
        world.quaternion.clone().invert(),
      )
      for (let m of targets) {
        m.visible = m.position.dot(forward) > 1.7
        if (!m.visible) continue
        m.material.opacity = 0.75 + 0.22 * Math.sin(timer * 4)
        m.scale.setScalar(1 + 0.06 * Math.cos(timer * 4))
      }
    }
    renderer.render(scene, camera)
  }
  function switchView(isStar) {
    system.visible = !isStar
    sphere.root.visible = isStar
    magnify(1, true)
    auto = null
  }
  watchSize(resize)
  return {
    launch,
    warp,
    rebuild,
    resize,
    icon,
    render,
    pick,
    turn,
    focus,
    magnify,
    select,
    highlight,
    switchView,
  }
}
