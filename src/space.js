import * as T from 'three'
import { V, Batch, random } from './models.js'
export function space(canvas) {
  let rand = random(77),
    mobile = matchMedia('(pointer: coarse)').matches,
    w = mobile ? 960 : 1800,
    h = mobile ? 900 : 1100
  canvas.width = w
  canvas.height = h
  let c = canvas.getContext('2d'),
    pixels = c.createImageData(w, h)
  let noise = Float32Array.from({ length: 65536 }, rand)
  function sample(x, y) {
    let i = Math.floor(x),
      j = Math.floor(y)
    x -= i
    y -= j
    x = x * x * (3 - 2 * x)
    y = y * y * (3 - 2 * y)
    let k = (i + j * 256 + 32768) & 65535
    return (
      (noise[k] * (1 - x) + noise[(k + 1) & 65535] * x) * (1 - y) +
      (noise[(k + 256) & 65535] * (1 - x) + noise[(k + 257) & 65535] * x) * y
    )
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let u = x / w,
        v = y / h,
        a = 0,
        s = 3
      for (let i = 0; i < 7; i++, s *= 2)
        a += (sample(u * s * 1.6, v * s) - 0.5) * Math.pow(0.58, i)
      let band = Math.exp(-Math.abs(v - 0.84 + u * 0.68 + a * 0.23) * 7)
      let cloud = band * Math.max(0.01, a + 0.36) + 0.16 * Math.max(0, a + 0.15)
      let l = 1.1 - Math.hypot(u - 0.5, v - 0.42) * 1.31,
        k = (y * w + x) * 4,
        d = pixels.data
      d[k] = 2 + 6 * l + cloud * (14 + 29 * u)
      d[k + 1] = 6 + 14 * l + cloud * (63 - 38 * u)
      d[k + 2] = 16 + 31 * l + cloud * 92
      d[k + 3] = 255
    }
  c.putImageData(pixels, 0, 0)
  for (let i = 0; i < 4200; i++) {
    let x = rand() * w,
      y = rand() * h,
      s = rand() ** 6 * 1.28 + 0.32
    c.fillStyle = rand() > 0.2 ? '#c8e7ff' : '#ffe6be'
    c.globalAlpha = rand() * 0.8 + 0.16
    c.beginPath()
    c.arc(x, y, s * 0.7, 0, Math.PI * 2)
    c.fill()
    if (s > 1.56) {
      let g = c.createRadialGradient(x, y, 0, x, y, 10)
      g.addColorStop(0, '#a9eaffaa')
      g.addColorStop(1, '#268aff00')
      c.fillStyle = g
      c.fillRect(x - 10, y - 10, 20, 20)
      c.fillStyle = '#e6fbff88'
      c.fillRect(x - 4, y - 0.3, 8, 0.6)
      c.fillRect(x - 0.3, y - 4, 0.6, 8)
    }
  }
  c.globalAlpha = 1
}
export function glow(color, size, opacity = 1) {
  let c = document.createElement('canvas')
  c.width = c.height = 256
  let ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (let [t, a] of [
    [0, 1],
    [0.15, 0.67],
    [0.45, 0.21],
    [0.78, 0.048],
    [1, 0],
  ])
    g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  let m = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(c),
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  m.scale.setScalar(size)
  return m
}
export function orbit(scene) {
  let atmosphere = new T.Mesh(
    new T.SphereGeometry(5.94, 80, 60),
    new T.ShaderMaterial({
      vertexShader:
        'varying vec3 v;void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 v;void main(){float d=length(v.xy);float a=exp(-max(0.,d-5.02)*4.6)*smoothstep(4.3,5.12,d);gl_FragColor=vec4(.17,.73,1.,a*.68);}',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.BackSide,
    }),
  )
  scene.add(atmosphere)
  let rim = new T.Mesh(
    new T.SphereGeometry(5.32, 84, 60),
    new T.ShaderMaterial({
      vertexShader:
        'varying vec3 v;void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 v;void main(){float a=smoothstep(4.46,5.24,length(v.xy));gl_FragColor=vec4(.12,.59,1.,a*.49);}',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(rim)
  let track = new T.Group()
  scene.add(track)
  track.rotation.order = 'ZXY'
  track.rotation.z = 0.339
  track.rotation.x = 1.18
  for (let i of [0, 1]) {
    let r = i ? 8.62 : 8.3
    let l = new T.LineLoop(
      new T.BufferGeometry().setFromPoints(
        Array.from({ length: 400 }, (_, j) =>
          V(
            Math.cos((j * Math.PI) / 200) * r,
            Math.sin((j * Math.PI) / 200) * r,
            0,
          ),
        ),
      ),
      i
        ? new T.LineDashedMaterial({
            dashSize: 0.085,
            gapSize: 0.11,
            color: 0x9bcaff,
            transparent: true,
            opacity: 0.33,
          })
        : new T.LineBasicMaterial({
            color: 0x8edfff,
            transparent: true,
            opacity: 0.49,
          }),
    )
    l.computeLineDistances()
    track.add(l)
  }
  let b = new Batch()
  b.box(0xe5efff, 0, 0, 0, 0.275, 0.235, 0.224)
  b.box(0xff9125, 0, 0, 0.12, 0.23, 0.25, 0.067)
  b.box(0x92beeb, 0, 0, 0, 1, 0.05, 0.05)
  for (let j of [-1, 1])
    for (let k = 0; k < 3; k++)
      b.box(
        k === 1 ? 0x225fb9 : 0x5091db,
        j * (0.29 + k * 0.146),
        0,
        0,
        0.133,
        0.31,
        0.05,
      )
  b.cyl(0xe1f4ff, 0, 0.182, 0, 0.064, 0.116, 10, 2.6)
  let sat = b.mesh(),
    sat2 = sat.clone()
  sat.add(glow(0x23eaff, 0.65).translateZ(0.18))
  sat2.scale.setScalar(0.58)
  track.add(sat, sat2)
  let moon = new T.Mesh(
    new T.IcosahedronGeometry(0.67, 3),
    new T.MeshStandardMaterial({
      flatShading: true,
      color: 0x8585bc,
      roughness: 1,
    }),
  )
  moon.position.set(6.7, 4.93, -9)
  let halo = glow(0x879fff, 3.4, 0.39)
  halo.position.copy(moon.position)
  halo.position.z -= 1
  scene.add(moon, halo)
  let star = glow(0x279fff, 12, 0.28)
  star.position.set(-4, 2, -9)
  scene.add(star)
  return (t) => {
    for (let [m, a, r] of [
      [sat, 3.32 + t * 0.023, 8.3],
      [sat2, 0.52 + t * 0.026, 8.62],
    ]) {
      m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0)
      m.rotation.set(-1.07, 0.33, a)
    }
  }
}
export function dyson() {
  let root = new T.Group()
  let star = new T.Mesh(
    new T.IcosahedronGeometry(2.18, 4),
    new T.ShaderMaterial({
      vertexShader:
        'varying vec3 v;varying vec3 n;void main(){v=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
  varying vec3 v;
  varying vec3 n;
  float hash(vec3 p) {
   p=fract(p*.1031);
   p+=dot(p,p.zyx+31.32);
   return fract((p.x+p.y)*p.z);
  }
  float noise(vec3 v){
   vec3 i=floor(v),f=fract(v);
   f=f*f*(3.-2.*f);
   vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
   return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
    mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
  }
  void main(){
   vec3 p=v*3.;
   p+=1.4*vec3(noise(p),noise(p+7.1),noise(p+5.5));
   float a=0.;
   for(int i=0;i<5;i++){a+=noise(p)*.2;p=p*2.14+8.;}
   float r=1.-clamp(n.z,0.,1.);
   vec3 c=mix(vec3(1.,.23,.018),vec3(1.,.97,.49),smoothstep(.24,.72,a));
   gl_FragColor=vec4(c+vec3(.2,.39,.48)*r*r,1.);
  }`,
    }),
  )
  root.add(star, glow(0xff8622, 16, 1), glow(0xffaa42, 10, 0.8))
  let sails = []
  for (let i = 0; i < 3; i++) {
    let g = new T.Group()
    g.rotation.set(1.12, 0, i * 1.047 - 0.45, 'ZXY')
    root.add(g)
    g.add(
      new T.Mesh(
        new T.TorusGeometry(4 + i * 0.49, 0.016, 6, 128),
        new T.MeshBasicMaterial({
          color: 0x96ddff,
          transparent: true,
          opacity: 0.53,
        }),
      ),
    )
    for (let j = 0; j < 12; j++) {
      let b = new Batch()
      for (let k = -1; k <= 1; k++) {
        b.box(0x194a94, k * 0.39, 0, 0, 0.36, 0.85, 0.06)
        b.box(0x45dbff, k * 0.39, 0.42, 0, 0.36, 0.027, 0.08)
        b.box(0x45dbff, k * 0.39, -0.42, 0, 0.36, 0.027, 0.08)
      }
      b.box(0xffcc61, 0, 0, 0, 1.25, 0.057, 0.11)
      let a = (j * Math.PI) / 6,
        r = 4 + i * 0.49,
        m = b.mesh()
      m.position.set(r * Math.cos(a), r * Math.sin(a), 0)
      m.rotation.set(1.57, 0, 0)
      m.rotateOnWorldAxis(V(0, 0, 1), a + 1.57)
      g.add(m)
      sails.push(m)
    }
  }
  const tracks = root.children.slice(3)
  const gate = new T.Group(),
    parts = []
  root.add(gate)
  for (let i = 0; i < 6; i++) {
    const section = new T.Group()
    section.rotation.z = (i * Math.PI) / 3
    for (let [r, w, color] of [
      [5.56, 0.11, 0x386895],
      [5.42, 0.03, 0x59faff],
      [5.74, 0.036, 0xc6ebff],
    ]) {
      const arc = new T.Mesh(
        new T.TorusGeometry(r, w, 8, 42, 1.01),
        new T.MeshBasicMaterial({ color }),
      )
      section.add(arc)
    }
    const b = new Batch()
    for (let j = 0; j < 12; j++) {
      let a = (j * Math.PI) / 36
      b.box(
        j % 3 ? 0x7897b5 : 0xf29c38,
        5.58 * Math.cos(a),
        5.58 * Math.sin(a),
        0,
        j % 3 ? 0.21 : 0.54,
        0.153,
        0.33,
        0,
        0,
        a,
      )
    }
    const light = glow(0x2dfaff, 1.8)
    light.position.set(5.58, 0, 0.2)
    section.add(light, b.mesh())
    gate.add(section)
    parts.push(section)
  }
  const rays = new T.Group()
  const rng = random(493)
  for (let i = 0; i < 160; i++) {
    let a = rng() * Math.PI * 2,
      r = rng() * 9 + 0.4
    const ray = new T.Mesh(
      new T.BoxGeometry(0.022, r * 0.41, 0.03),
      new T.MeshBasicMaterial({ color: i % 2 ? 0x78ffff : 0xffffff }),
    )
    ray.rotation.z = a
    ray.position.set(-r * Math.sin(a), r * Math.cos(a), 7)
    rays.add(ray)
  }
  const flash = glow(0x62edff, 30)
  flash.position.z = 9
  root.add(rays, flash)
  return {
    root,
    update(t, count, segments, charge, jump) {
      gate.rotation.z = t * (0.026 + charge * 0.00065)
      parts.forEach((part, i) => {
        part.visible = i < segments
      })
      rays.visible = flash.visible = jump < 2.7
      if (rays.visible) {
        const strength = Math.sin((Math.PI * jump) / 2.7)
        rays.scale.setScalar(0.05 + jump * jump * 0.8)
        flash.material.opacity = strength ** 4 * 2.2
        gate.rotation.z += jump * jump
      }
      star.rotation.y = t * 0.032
      sails.forEach((m, i) => (m.visible = i < count))
      tracks.forEach((g, i) => {
        g.rotation.set(1.12, 0, i * 1.047 - 0.45, 'ZXY')
        g.rotateZ(t * (0.055 + i * 0.022))
      })
    },
  }
}
