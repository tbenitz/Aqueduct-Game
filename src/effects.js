import * as T from '../vendor/three.module.min.js'
import { clamp } from './catalog.js'
const V = T.Vector3,
  pi = Math.PI
const metal = 0x66727b,
  white = 0xe9eef1,
  black = 0x1c2a33,
  orange = 0xff661b
function mesh(g, geo, color, x, y, z) {
  const m = new T.Mesh(
    geo,
    color.isMaterial
      ? color
      : new T.MeshStandardMaterial({ color, roughness: 0.57, metalness: color === metal ? 0.7 : 0.12 }),
  )
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = true
  g.add(m)
  return m
}
function box(g, x, y, z, w, h, l, c) {
  return mesh(g, new T.BoxGeometry(w, h, l), c, x, y, z)
}
function cyl(g, x, y, z, r, h, c, n = 24) {
  return mesh(g, new T.CylinderGeometry(r, r, h, n), c, x, y, z)
}
function line(g, a, b, r, c) {
  const d = b.clone().sub(a),
    m = cyl(g, 0, 0, 0, r, d.length(), c, 10)
  m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize())
  m.position.lerpVectors(a, b, 0.5)
  return m
}
function label(g, x, y, z, w, h, text, bg = '#152731', fg = 'white') {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const pen = c.getContext('2d')
  pen.fillStyle = bg
  pen.fillRect(0, 0, 512, 128)
  pen.fillStyle = fg
  pen.textAlign = 'center'
  pen.font = 'bold 78px Narrow, sans-serif'
  pen.fillText(text, 256, 92, 482)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return mesh(g, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, side: T.DoubleSide }), x, y, z)
}
// Bake immobile hard-surface pieces to one draw per group.
function bake(g) {
  const p = [],
    n = [],
    colors = []
  for (const m of g.children.slice()) {
    if (
      !m.isMesh ||
      m.material.map ||
      m.material.transparent ||
      m.userData.keep ||
      !m.material.isMeshStandardMaterial
    )
      continue
    m.updateMatrix()
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
    geo.applyMatrix4(m.matrix)
    const a = geo.attributes
    p.push(...a.position.array)
    n.push(...a.normal.array)
    for (let i = 0; i < a.position.count; i++) colors.push(...m.material.color.toArray())
    g.remove(m)
    geo.dispose()
    m.geometry.dispose()
    m.material.dispose()
  }
  if (!p.length) return
  let geo = new T.BufferGeometry()
  for (let [k, v] of Object.entries({ position: p, normal: n, color: colors }))
    geo.setAttribute(k, new T.Float32BufferAttribute(v, 3))
  mesh(g, geo, new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.28, roughness: 0.56 }), 0, 0, 0)
}
export function dispose(g) {
  g.removeFromParent()
  g.traverse((m) => {
    m.geometry?.dispose()
    if (m.material) {
      m.material.map?.dispose()
      m.material.dispose()
    }
  })
}
function makeStation(scene, a) {
  let g = new T.Group(),
    side = a.side,
    accent = a.source ? 0x00bad4 : 0xb8ee25,
    x = 6.5 * side
  scene.add(g)
  g.position.set(a.x, a.y, a.z)
  g.rotation.y = a.yaw
  box(g, x + side * 2, -0.17, 0, 5.5, 0.44, 7, 0x858581)
  box(g, x, 0.67, 0, 0.79, 1.32, 0.71, black)
  box(g, x, 1, 0, 0.84, 0.84, 0.73, accent)
  box(g, x, 1.47, 0, 0.94, 0.1, 0.83, metal)
  box(g, x, 1.13, 0.37, 0.66, 0.38, 0.05, black)
  label(g, x, 1.13, 0.401, 0.54, 0.18, 'P • 01')
  const socket = cyl(g, x, 0.66, 0.42, 0.16, 0.34, metal)
  socket.rotation.x = pi / 2
  cyl(g, x, 0.66, 0.61, 0.128, 0.07, black).rotation.x = pi / 2
  const connection = new V(x, 0.66, 0.65)
  for (let j of [-1, 1]) {
    cyl(g, x - 0.25 * side, 0.47, j * 1.15, 0.085, 0.94, orange)
    for (let y of [0.32, 0.65]) cyl(g, x - 0.25 * side, y, j * 1.15, 0.089, 0.14, white)
  }
  for (let z of [-0.85, 0.85]) cyl(g, x + 0.57 * side, 1.64, z, 0.064, 3.3, metal)
  let sign = box(g, x + 0.55 * side, 3.15, 0, 0.13, 0.78, 2.75, black)
  let plaque = label(
    g,
    x + 0.47 * side,
    3.15,
    0,
    2.68,
    0.69,
    a.source ? 'REFILL' : 'DELIVER',
    a.source ? '#007d9c' : '#bdf631',
    a.source ? 'white' : '#13232d',
  )
  plaque.rotation.y = (-pi / 2) * side
  label(g, x, 2.43, 0.03, 2.8, 0.65, a.name.toUpperCase())
  box(g, x, 2.046, 0, 2.86, 0.083, 0.095, accent)
  let t = x + side * 2.45,
    liquid
  let water = new T.MeshStandardMaterial({
    color: 0x08c3e0,
    transparent: true,
    opacity: 0.89,
    roughness: 0.14,
    metalness: 0.18,
    emissive: 0x033a4c,
  })
  if (a.pool) {
    for (let i of [-1, 1]) {
      box(g, t + i * 1.59, 0.55, 0, 0.18, 1.08, 5.7, white)
      box(g, t, 0.55, i * 2.76, 3.24, 1.08, 0.18, white)
    }
    liquid = box(g, t, 0.5, 0, 3, 0.94, 5.38, water)
  } else {
    const h = a.source ? 3.8 : 3
    cyl(g, t, 0.16, 0, 1.55, 0.29, black)
    cyl(g, t, h + 0.38, 0, 1.45, 0.14, metal)
    cyl(g, t, h + 0.53, 0, 0.42, 0.17, black)
    liquid = cyl(g, t, 1, 0, 1.307, h, water)
    cyl(
      g,
      t,
      h / 2 + 0.3,
      0,
      1.352,
      h,
      new T.MeshStandardMaterial({
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        color: 0xadc4cb,
        metalness: 0.55,
        roughness: 0.23,
      }),
    )
    for (let i = 0; i <= 6; i++) cyl(g, t, (i * h) / 6 + 0.3, 0, 1.4, 0.065, i === 3 ? accent : metal)
    for (let i = 0; i < 8; i++)
      box(
        g,
        t + 1.38 * Math.cos((i * pi) / 4),
        h * 0.5 + 0.3,
        1.38 * Math.sin((i * pi) / 4),
        0.07,
        h,
        0.07,
        metal,
      )
    for (let i of [-1, 1]) cyl(g, t + i * 0.25, h * 0.5 + 0.54, 1.47, 0.036, h + 0.6, white)
    for (let i = 0.5; i < h + 0.8; i += 0.31) box(g, t, i, 1.47, 0.55, 0.044, 0.058, metal)
    box(g, t - side * 1.394, 1.9, 0, 0.05, 2.65, 0.31, black)
    for (let i = 0; i < 10; i++)
      box(g, t - side * 1.43, 0.72 + i * 0.259, 0, 0.04, 0.036, i % 2 ? 0.12 : 0.22, white)
  }
  line(g, new V(x, 0.5, 0), new V(t, 0.5, 0), 0.125, metal)
  for (let y of [0.55, 0.89]) cyl(g, x + side * 0.77, y, 0, 0.14, 0.11, metal)
  cyl(g, x + side * 0.77, 1, 0, 0.065, 1, metal)
  let valve = mesh(g, new T.TorusGeometry(0.21, 0.039, 8, 20), 0xed4835, x + side * 0.77, 1.52, 0)
  valve.rotation.x = pi / 2
  valve.userData.keep = true
  const handle = box(g, x + side * 0.77, 1.52, 0, 0.45, 0.045, 0.04, orange)
  handle.userData.keep = true
  const arc = mesh(
    g,
    new T.RingGeometry(4.86, 5, 64),
    new T.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.7,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    0,
    0.09,
    0,
  )
  arc.rotation.x = -pi / 2
  bake(g)
  g.updateMatrixWorld()
  g.localToWorld(connection)
  let jet, foam
  if (!a.source) {
    const lip = a.pool ? 1.56 : 3.8
    const spout = t - 0.77 * side
    cyl(g, spout, lip * 0.5, -0.75, 0.081, lip, metal)
    line(g, new V(spout, lip, -0.75), new V(t, lip, -0.75), 0.08, metal)
    jet = cyl(
      g,
      t,
      0,
      -0.75,
      0.069,
      1,
      new T.MeshBasicMaterial({ color: 0x7feaff, transparent: true, opacity: 0.8 }),
    )
    foam = mesh(
      g,
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({ color: 0xd2f7ff, transparent: true, opacity: 0.82 }),
      t,
      0,
      -0.75,
    )
  }
  const height = a.pool ? 0.94 : a.source ? 3.8 : 3
  return {
    g,
    connection,
    update(dt, flow) {
      let level = clamp(a.volume / a.capacity, 0.001, 1)
      liquid.scale.y = level
      liquid.position.y = (a.pool ? 0.14 : 0.3) + level * height * 0.5
      if (flow) handle.rotation.y += dt * 3
      if (jet) {
        jet.visible = foam.visible = !!flow
        const lip = a.pool ? 1.56 : 3.8,
          top = (a.pool ? 0.14 : 0.3) + height * level
        jet.position.y = (lip + top) * 0.5
        jet.scale.y = Math.max(0.01, lip - top)
        foam.position.y = top
        foam.scale.set(0.21 + 0.04 * Math.sin(handle.rotation.y * 7), 0.075, 0.24)
        foam.rotation.y += dt * 5
      }
    },
  }
}
export function workshop(scene) {
  let g = new T.Group()
  scene.add(g)
  const panel = 0x354652
  box(g, 0, -0.14, 3, 32, 0.27, 40, 0x515962)
  for (let i = -7; i <= 7; i++) box(g, i * 2, 0.002, 3, 0.023, 0.004, 39, 0x2b3034)
  for (let j = -7; j <= 8; j++) box(g, 0, 0.003, j * 2, 32, 0.004, 0.017, 0x353b40)
  for (let i of [-1, 1]) {
    box(g, 15 * i, 5, 3, 0.3, 11, 40, panel)
    box(g, 0, 5, 3 + i * 20, 30, 11, 0.3, panel)
    box(g, 2.5 * i, 0.01, 3, 0.13, 0.02, 39, 0xf1ab38)
    box(g, 3 * i, 2, 0, 0.45, 4, 0.65, 0x137da1)
    box(g, 3 * i, 4.07, 0, 0.56, 0.17, 0.74, metal)
    box(g, 2 * i, 0.13, 0, 2, 0.18, 0.46, black)
    for (let z = -13; z < 23; z += 5) {
      box(g, 14.4 * i, 5, z, 0.5, 11, 0.48, metal)
      box(g, i * 7, 10, z, 15, 0.6, 0.6, metal)
      box(g, i * 5, 9.61, z, 5, 0.05, 0.4, new T.MeshBasicMaterial({ color: 0xffffff }))
      box(g, i * 14.65, 2, z, 1.2, 3.8, 3.95, 0x28323a)
      for (let y = 0.43; y <= 3.9; y += 0.56) box(g, i * 13.98, y, z, 0.06, 0.05, 3.95, metal)
      for (let y = 0.55; y < 3; y += 0.72)
        for (let j = 0; j < 4; j++)
          box(g, i * 13.77, y, z - 1.3 + 0.85 * j, 0.44, 0.24, 0.63, [orange, black, 0xd0c4ab][j % 3])
    }
    for (let j = 0; j < 4; j++) {
      cyl(g, i * (6 + j * 1.8), 1.4, -13, 0.78, 2.8, j % 2 ? metal : 0x278796)
      cyl(g, i * (6 + j * 1.8), 2.8, -13, 0.88, 0.12, white)
    }
  }
  box(g, 0, 10.5, 3, 33, 0.3, 41, 0x263441)
  box(g, 0, 3, -16.7, 11, 6, 0.22, 0x656d73)
  for (let i = 0; i < 19; i++) box(g, 0, i * 0.3, -16.55, 11, 0.03, 0.09, metal)
  label(g, 0, 7.2, -16.45, 9, 1.76, 'AQUEDUCT   /   01', '#14212b', '#c7fa3f')
  for (let i = -1; i < 2; i++)
    for (let j = 0; j < 5; j++) {
      box(g, i * 9, 5 + j * 0.9, -16.3, 6, 0.12, 0.05, new T.MeshBasicMaterial({ color: 0xdceffa }))
    }
  for (let i = 0; i < 6; i++) {
    box(g, -5, 0.5, -2 - i * 0.96, 1, 0.89, 0.84, orange)
    box(g, -5, 0.97, -2 - i * 0.96, 1.1, 0.079, 0.9, metal)
    cyl(g, -5, 1.35, -2 - i * 0.96, 0.17, 0.75, black)
  }
  const l = new T.HemisphereLight(0xf6fbff, 0xffd7b4, 1.72)
  g.add(l)
  for (let x of [-4, 4]) {
    let key = new T.PointLight(0xe6f7ff, 115, 21)
    key.position.set(x, 6, -1)
    g.add(key)
  }
  bake(g)
  return g
}
export class Effects {
  constructor(scene, session, quality) {
    this.scene = scene
    this.session = session
    this.stations = new Map()
    this.g = new T.Group()
    scene.add(this.g)
    this.count = [115, 260, 420, 680][quality]
    this.drops = []
    this.pools = []
    this.lastSpray = -1
    this.cursor = this.wetCursor = 0
    const m = new T.MeshStandardMaterial({
      color: 0x81eaff,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.84,
    })
    this.particles = new T.InstancedMesh(new T.IcosahedronGeometry(1), m, this.count)
    this.wet = new T.InstancedMesh(
      new T.CircleGeometry(1, 14).rotateX(-pi / 2),
      new T.MeshStandardMaterial({
        color: 0x1a4149,
        transparent: true,
        opacity: 0.57,
        roughness: 0.075,
        metalness: 0.58,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      68,
    )
    for (const mesh of [this.particles, this.wet]) {
      mesh.frustumCulled = false
      mesh.count = 0
      this.g.add(mesh)
    }
    this.tmp = new T.Object3D()
    const game = this.session
    for (let p of game.cars) p.onSpill = (d) => this.splash(d, p === game.p ? 1 : 0.35)
    if (game.m === 7) {
      for (let j = 0; j < 96; j++) {
        let a = (j * pi) / 48
        let b = box(
          this.g,
          Math.cos(a) * 50,
          0.55 + game.world.height(0, 0),
          Math.sin(a) * 50,
          3.39,
          1.1,
          0.57,
          j % 2 ? white : orange,
        )
        b.rotation.y = -a - pi / 2
      }
      bake(this.g)
    }
    for (let b of game.blocks) {
      const m = new T.Group()
      this.g.add(m)
      b.mesh = m
      if (b.cone) {
        mesh(m, new T.ConeGeometry(0.32, 1.2, 10), orange, 0, 0.63, 0)
        cyl(m, 0, 0.58, 0, 0.19, 0.13, white)
        box(m, 0, 0.04, 0, 0.69, 0.08, 0.69, black)
      } else {
        box(m, 0, 0.54, 0, 2.25, 1, 0.64, orange)
        for (let i = -2; i <= 2; i++) box(m, i * 0.42, 0.56, 0.34, 0.2, 0.9, 0.04, white).rotation.z = -0.3
      }
      bake(m)
    }
  }
  splash(d, f = 1) {
    const n = Math.min(29, Math.floor(d.liters * 24 * f + Math.random()))
    for (let j = 0; j < n; j++) {
      let v = new V(
        d.vx + (Math.random() - 0.5) * 2,
        d.vy + Math.random() * 1.6,
        d.vz + (Math.random() - 0.5) * 2,
      )
      const sheet = j === 0 && d.liters > 0.085 && !d.leak
      this.drops[this.cursor++ % this.count] = {
        p: new V(d.x, d.y, d.z),
        v,
        r: 0.012 + Math.random() * clamp(d.liters * 0.22, 0.024, 0.081),
        life: 2.5,
        wet: !d.spray,
        sheet,
      }
    }
  }
  update(dt, vehicle) {
    const s = this.session,
      p = s.p,
      w = s.world
    let n = Math.round(-p.z / 220)
    if (!s.preview) {
      for (let i = n - 1; i <= n + 1; i++)
        if (s.available(i) && !this.stations.has(i))
          this.stations.set(i, makeStation(this.scene, s.station(i * 220)))
      for (const [i, st] of this.stations) {
        if (Math.abs(i - n) > 1) {
          dispose(st.g)
          this.stations.delete(i)
          continue
        }
        st.update(dt, s.link?.n === i && s.flow)
      }
      for (const a of s.blocks) {
        a.mesh.position.set(a.x, w.height(a.x, a.z), a.z)
        a.mesh.rotation.x = a.hit ? -1.32 : 0
      }
    }
    if (s.link && this.stations.has(s.link.n) && vehicle) {
      const a = vehicle.outlet.getWorldPosition(new V()),
        b = this.stations.get(s.link.n).connection
      if (!this.tube || this.hoseStart.distanceTo(a) > 0.05) {
        this.disconnect()
        this.hoseStart = a.clone()
        let pts = [a]
        for (let i = 1; i <= 8; i++) {
          let v = a.clone().lerp(b, i / 9)
          v.z += Math.sin((i * pi) / 9) * 1.21
          v.y = w.height(v.x, v.z) + 0.085 + (i === 1 || i === 8 ? 0.2 : 0)
          pts.push(v)
        }
        pts.push(b)
        this.curve = new T.CatmullRomCurve3(pts)
        this.tube = new T.Group()
        this.g.add(this.tube)
        mesh(this.tube, new T.TubeGeometry(this.curve, 44, 0.076, 8, false), 0x053f59, 0, 0, 0)
        this.rings = Array.from({ length: 7 }, () =>
          mesh(
            this.tube,
            new T.SphereGeometry(0.084, 7, 5),
            new T.MeshBasicMaterial({ color: 0x57eaff }),
            0,
            0,
            0,
          ),
        )
      }
      this.rings.forEach((r, i) => {
        r.visible = !!s.flow
        this.curve.getPoint((i / 7 + 1 + (s.flow > 0 ? -1 : 1) * ((s.t * 0.48) % 1)) % 1, r.position)
      })
    } else this.disconnect()
    if (p.surface === 'water' && Math.abs(p.speed) > 2 && dt)
      this.splash({ x: p.x, y: p.y + 0.23, z: p.z, vx: p.vx * 0.5, vy: 1.84, vz: p.vz * 0.5, liters: 0.4 })
    if (Math.abs(p.speed) > 3 && s.t - this.lastSpray > 0.075) {
      const axle = p.spec.length * 0.3
      for (const sign of [-1, 1]) {
        const lateral = sign * p.spec.width * 0.43,
          co = Math.cos(p.yaw),
          si = Math.sin(p.yaw)
        const x = p.x + co * lateral + si * axle,
          z = p.z - si * lateral + co * axle
        if (this.pools.some((a) => a.life > 1 && Math.hypot(a.p.x - x, a.p.z - z) < a.r + 0.24)) {
          this.splash({
            x,
            y: p.y + 0.085,
            z,
            vx: p.vx * 0.18 + sign * co,
            vy: 1.2,
            vz: p.vz * 0.18 - sign * si,
            liters: 0.25,
            spray: true,
          })
          this.lastSpray = s.t
        }
      }
    }
    const o = this.tmp
    let j = 0
    for (let d of this.drops) {
      if (d.life <= 0) continue
      d.life -= dt
      d.v.y -= p.config.gravity * dt
      d.p.addScaledVector(d.v, dt)
      let floor = w.height(d.p.x, d.p.z)
      if (d.p.y < floor + 0.02) {
        if (!d.wet) {
          d.life = 0
          continue
        }
        d.sheet = false
        d.wet = false
        d.p.y = floor + 0.04
        d.v.multiplyScalar(0.34)
        d.v.y = Math.random() * 1.7
        d.life = 0.42
        if (Math.random() < 0.58)
          this.pools[this.wetCursor++ % 68] = { p: d.p.clone(), r: 0.19 + 7 * d.r, life: 17 }
      }
      o.position.copy(d.p)
      o.lookAt(d.p.clone().add(d.v))
      if (d.sheet) o.scale.set(d.r * 2.7, d.r * 0.55, d.r * (3.4 + d.v.length() * 0.23))
      else o.scale.set(d.r, d.r, d.r * (1 + d.v.length() * 0.24))
      o.updateMatrix()
      this.particles.setMatrixAt(j++, o.matrix)
    }
    this.particles.count = j
    this.particles.instanceMatrix.needsUpdate = true
    j = 0
    for (let a of this.pools) {
      if (a.life <= 0) continue
      a.life -= dt
      let { x, y, z } = a.p,
        r = a.r * clamp(a.life * 0.32)
      o.position.set(x, y, z)
      o.rotation.set(
        (w.height(x, z - 0.15) - w.height(x, z + 0.15)) / 0.3,
        0,
        (w.height(x + 0.15, z) - w.height(x - 0.15, z)) / 0.3,
      )
      o.scale.set(r, 1, r * 1.33)
      o.updateMatrix()
      this.wet.setMatrixAt(j++, o.matrix)
    }
    this.wet.count = j
    this.wet.instanceMatrix.needsUpdate = true
  }
  disconnect() {
    if (this.tube) {
      dispose(this.tube)
      this.tube = null
    }
  }
  dispose() {
    for (const st of this.stations.values()) dispose(st.g)
    dispose(this.g)
    this.wet.dispose()
    this.particles.dispose()
  }
}
