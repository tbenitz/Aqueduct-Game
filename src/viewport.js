import * as T from '../vendor/three.module.min.js'
import { World } from './world.js'
import { Vehicle } from './vehicle.js'
import { Session, build } from './session.js'
import { Effects, workshop, dispose } from './effects.js'
import { clamp } from './catalog.js'
const { sin, cos, min, max, abs, PI } = Math,
  V = T.Vector3
function above(world, pt) {
  pt.y = max(pt.y, world.height(pt.x, pt.z) + 0.31)
  return pt
}
export class Viewport {
  constructor(canvas, prefs) {
    this.prefs = prefs
    this.canvas = canvas
    let r = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    }))
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.08
    r.shadowMap.type = T.PCFSoftShadowMap
    this.camera = new T.PerspectiveCamera(57, 1, 0.043, 1450)
    this.other = new T.PerspectiveCamera(56, 1, 0.04, 800)
    this.adjust = 1
    this.samples = 0
    this.duration = 0
    this.cameraIndex = 0
    this.transparent = false
    this.orbit = 0
    this.pitch = 0.24
    this.zoom = 1
    this.age = 0
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  resize() {
    let w = window.innerWidth,
      h = window.innerHeight
    let q = this.prefs.quality
    this.scale =
      min(
        window.devicePixelRatio,
        [0.75, 1, 1.3, 1.7][q],
        Math.sqrt([630000, 1090000, 1800000, 3050000][q] / w / h),
      ) * this.adjust
    this.renderer.setPixelRatio(this.scale)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  destroy() {
    this.view?.forEach((v) => v.dispose())
    this.view = null
    this.fx?.dispose()
    this.fx = null
    if (this.garage) {
      dispose(this.garage)
      this.garage = null
    }
  }
  setup(opts, type = 'drive', config) {
    this.destroy()
    const quality = this.prefs.quality,
      { region, seed, mode, trial } = opts,
      weather = type === 'shop' ? 'sunny' : opts.weather
    let key = JSON.stringify({ quality, region, seed, mode, trial, weather })
    if (key !== this.key) {
      this.world?.dispose()
      this.scene = new T.Scene()
      this.world = new World(this.scene, { region, seed, mode, trial, weather, quality })
      this.key = key
      this.adjust = 1
      this.resize()
    }
    this.renderer.shadowMap.enabled = quality > 0
    const g = (this.session = new Session(
      this.world,
      opts,
      config || build(opts, this.prefs.fluid),
      type === 'home' || type === 'shop',
    ))
    this.type = type
    this.lights = weather === 'night' || weather === 'blizzard'
    const p = g.p
    if (!g.preview || this.prevType !== type) {
      this.orbit = 0
      this.pitch = 0.24
      this.zoom = 1
      this.transparent = false
    }
    this.prevType = type
    if (type === 'home') p.reset(0, 0, 2.12)
    if (type === 'shop') {
      p.reset(0, 0, 0)
      this.garage = workshop(this.scene)
      this.garage.position.y = p.y
    }
    this.world.group.visible = type !== 'shop'
    for (let v of g.cars)
      if (g.preview) {
        for (let j = 0; j < 18; j++) v.step(1 / 120, { gas: 0, steer: 0, brake: true, boost: false })
      }
    this.view = g.cars.map((v, i) => new Vehicle(this.scene, v, i > 0))
    this.fx = new Effects(this.scene, g, quality)
    this.snap()
    this.draw(0)
    return g
  }
  snap() {
    this.first = true
    this.yaw = this.session.p.yaw
  }
  change(index) {
    this.cameraIndex = index
    this.snap()
    this.orbit = 0
    this.pitch = 0.24
    this.zoom = 1
  }
  rotate(dx, dy) {
    this.orbit -= dx * 0.008
    this.pitch = clamp(this.pitch + dy * 0.005, -0.04, 1.46)
  }
  compose(dt) {
    const s = this.session,
      p = s.p,
      v = this.view[0],
      spec = p.config.spec,
      cam = this.camera,
      w = this.world,
      ci = this.cameraIndex
    let center = new V(p.x, p.y + spec.height * 0.52, p.z),
      target = center.clone(),
      point = new V(),
      fov = 55
    const tank = v.tank.getWorldPosition(new V()),
      anchor = p.trailers.at(-1) || p
    const total = spec.length + p.trailers.reduce((sum, b) => sum + b.spec.length + 0.65, 0)
    const length = spec.length,
      h = spec.height,
      width = spec.width
    const ratio = min(1.84, cam.aspect)
    const dYaw = p.yaw - this.yaw
    this.yaw += Math.atan2(sin(dYaw), cos(dYaw)) * (this.first ? 1 : 1 - Math.exp(-dt * 7.6))
    const relative = (pos, x, y, z, yaw = this.yaw) =>
      new V(pos.x + x * cos(yaw) + z * sin(yaw), pos.y + y, pos.z - x * sin(yaw) + z * cos(yaw))
    if (s.preview) {
      const shop = this.type === 'shop'
      fov = shop ? 43 : 34
      let yaw = (shop ? -0.94 : 0) + this.orbit
      if (!shop) yaw += sin(this.age * 0.135) * 0.045
      if (p.trailers.length) {
        target.x += (anchor.x - p.x) / 2
        target.z += (anchor.z - p.z) / 2
      }
      const portrait = cam.aspect < 0.77,
        framing = portrait ? 0.8 : shop ? 0.52 : 0.555
      const distance =
        max(
          h * (shop ? 2.35 : 3.45),
          (total * 0.93 + width * 0.29) / (2 * Math.tan((fov * PI) / 360) * framing * ratio),
        ) * this.zoom
      let elev = this.pitch + (shop ? 0.06 : -0.172)
      point = relative(target, 0, distance * sin(elev), distance * cos(elev), yaw)
      point.y = max(point.y, p.y + 0.2)
      target.y -= shop ? 0 : h * 0.015
      let dx = portrait ? 0 : shop ? 0.16 : 0.17
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        Math.round(-innerWidth * dx),
        Math.round(-innerHeight * (portrait ? -0.095 : shop ? -0.025 : 0.03)),
        innerWidth,
        innerHeight,
      )
    } else {
      if (cam.view?.enabled) cam.clearViewOffset()
      if (this.type === 'replay')
        cam.setViewOffset(
          innerWidth,
          innerHeight,
          0,
          Math.round(0.115 * innerHeight),
          innerWidth,
          innerHeight,
        )
      switch (ci) {
        case 1: {
          point = v.root.localToWorld(v.cockpit.clone())
          target = relative(point, 0, Math.sin(p.pitch) * 15 - 0.48, -15, p.yaw + this.orbit)
          fov = 78
          break
        }
        case 2:
        case 6: {
          const b = p.containers[0],
            radius = max(0.92, b.w, b.l)
          const yaw = (p.trailers[0] || p).yaw + this.orbit
          point = relative(
            tank,
            ci === 6 ? radius * 1.56 : 0.22 * radius,
            radius * (ci === 6 ? 0.5 : 0.96),
            radius * (ci === 6 ? 0.64 : 1.18),
            yaw,
          )
          target.copy(tank)
          fov = 61
          break
        }
        case 3:
          point = relative(p, width * 0.78, 0.46, length * 0.58, p.yaw)
          target = relative(p, width * 0.43, 0.53, -2.8, p.yaw)
          fov = 72
          break
        case 4:
          point = relative(center, length * 1.87, 1.03, -0.6)
          target = relative(center, 0, 0, -0.6)
          fov = 44
          break
        case 5:
          point = relative(center, 0, 26 + total, 11)
          target = relative(center, 0, 0, -5)
          break
        case 7: {
          const radius = max(length * 2, 5) * this.zoom
          point = relative(
            center,
            0,
            sin(this.pitch) * radius,
            cos(this.pitch) * radius,
            this.orbit + this.yaw,
          )
          break
        }
        default: {
          let back = max(5.4, length * 1.58) + total - length + abs(p.speed) * 0.05
          let yaw = this.yaw + this.orbit
          target = relative(center, 0, 0.42, -max(1.1, length * 0.28), this.yaw)
          if (p.trailers.length) {
            target.lerp(new V(anchor.x, anchor.y + h * 0.47, anchor.z), 0.49)
            back = total * 0.87
          }
          point = relative(p, 0, h * 0.86 + back * (0.215 + this.pitch - 0.24), back, yaw)
          if (p.trailers.length) point = relative(target, total * 0.355, total * 0.48, total * 0.745, yaw)
          if (s.link) {
            const c = s.link.point,
              backer = s.anchor()
            target.set((backer.x + c.x) / 2, p.y + 0.65, (backer.z + c.z) / 2)
            point = relative(
              target,
              0,
              h + 2,
              max(6, Math.hypot(c.x - backer.x, c.z - backer.z) * 0.72),
              p.yaw + 0.17,
            )
          }
          fov = 57 + min(abs(p.speed) * 0.25, 9)
        }
      }
      if (ci !== 1) above(w, point)
    }
    const direct = this.first || s.preview || [1, 2, 3, 6, 7].includes(ci)
    cam.position.lerp(point, direct ? 1 : 1 - Math.exp(-dt * 12))
    if (!s.preview && ci !== 1) above(w, cam.position)
    if (!this.aim) this.aim = new V()
    this.aim.lerp(target, direct ? 1 : 1 - Math.exp(-dt * 17))
    cam.lookAt(this.aim)
    if (ci === 1 && !s.preview) cam.rotateZ(p.roll * 0.65)
    cam.fov = fov
    cam.updateProjectionMatrix()
    this.first = false
  }
  draw(dt, pip = false) {
    let s = this.session,
      p = s.p,
      r = this.renderer
    this.age += dt
    this.world.update(p.x, p.z, this.type === 'replay' ? s.t : this.age, dt)
    this.view.forEach((v, i) => {
      let b = s.cars[i]
      v.update(
        dt,
        this.transparent || (!s.preview && this.cameraIndex === 6),
        this.lights,
        b.braking,
        i ? 0 : s.flow,
        i === 0 && !s.preview && this.cameraIndex === 1,
      )
    })
    this.fx.update(dt, this.view[0])
    this.compose(dt)
    r.setViewport(0, 0, innerWidth, innerHeight)
    r.render(this.scene, this.camera)
    if (pip && !s.preview) {
      let width = min(284, innerWidth * 0.25),
        h = width * 0.62,
        other = this.other,
        c = this.view[0].tank.getWorldPosition(new V()),
        t = p.containers[0],
        yaw = (p.trailers[0] || p).yaw
      const a = max(0.9, t.w, t.l)
      other.position.set(
        c.x + a * (sin(yaw) * 1.19 + cos(yaw) * 0.52),
        c.y + a * 0.85,
        c.z + a * (cos(yaw) * 1.19 - sin(yaw) * 0.52),
      )
      other.aspect = width / h
      other.updateProjectionMatrix()
      other.lookAt(c)
      r.setScissorTest(true)
      r.setScissor(innerWidth - width - 23, innerHeight - h - 99, width, h)
      r.setViewport(innerWidth - width - 23, innerHeight - h - 99, width, h)
      r.shadowMap.autoUpdate = false
      r.render(this.scene, other)
      r.shadowMap.autoUpdate = true
      r.setScissorTest(false)
      r.setViewport(0, 0, innerWidth, innerHeight)
    }
  }
  adapt(dt) {
    if (!this.prefs.adaptive || dt > 2) return
    this.duration += dt
    this.samples++
    if (this.duration > 2) {
      const fps = this.samples / this.duration
      this.duration = this.samples = 0
      let x = clamp(this.adjust + (fps < 26 ? -0.08 : fps > 48 ? 0.04 : 0), 0.62, 1)
      if (x !== this.adjust) {
        this.adjust = x
        this.resize()
      }
    }
  }
}
