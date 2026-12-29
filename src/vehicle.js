// Vehicle assembly. Rigid sections own a single paint batch, plus independent
// wheel transforms, glazing, lenses, moving controls and liquid surfaces.
import * as T from '../vendor/three.module.min.js'
import { Batch, makePaint, decalMaterial, V } from './coachwork.js'
import { TankView } from './tank.js'
import { chassis, wheels } from './chassis.js'
import { cab } from './cab.js'

function footprint(parent, spec) {
  const plane = new T.PlaneGeometry(spec.width * 1.49, spec.length * 1.31)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const d = Math.pow(Math.pow((i - 31.5) / 32, 4) + Math.pow((j - 31.5) / 32, 4), 0.25)
      ctx.fillStyle = 'rgba(9,15,24,' + Math.max(0, Math.min(1, (1 - d) * 2.06)) + ')'
      ctx.fillRect(i, j, 1, 1)
    }
  const map = new T.CanvasTexture(canvas)
  const shadow = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      opacity: 0.67,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  parent.add(shadow)
  return shadow
}
export class Vehicle {
  constructor(scene, physics, lowDetail = false) {
    this.physics = physics
    this.time = 0
    this.parts = []
    this.tanks = []
    this.fluids = []
    this.paint = makePaint()
    this.loss = physics.spilled + physics.leaked
    this.markings = lowDetail ? null : decalMaterial(physics.config.vehicle, physics.spec)
    this.stop = new T.MeshStandardMaterial({ color: 0xf42613, emissive: 0xff1607, roughness: 0.31 })
    this.head = new T.MeshStandardMaterial({ color: 0xe3f1f6, emissive: 0xffefce, roughness: 0.13 })
    for (const sim of physics.bodies) {
      const group = new T.Group(),
        body = new Batch(),
        marks = new Batch(),
        head = new Batch(),
        tail = new Batch()
      const spec = sim.spec,
        c = physics.config,
        main = physics === sim
      scene.add(group)
      const shadow = footprint(scene, spec)
      const axle = wheels(group, body, sim, this.paint, c, lowDetail)
      const { outlet, pump } = chassis(group, body, marks, tail, sim, this.paint, c, lowDetail)
      this.outlet = outlet
      if (main) {
        this.root = group
        this.cab = cab(group, body, marks, head, tail, sim, this.paint, c, lowDetail)
        this.cockpit = this.cab.cockpit
        if (!lowDetail) {
          const beam = (this.beam = new T.SpotLight(0xffefcc, 0, 60, 0.525, 0.65, 1.6))
          beam.position.set(0, spec.height * 0.55, -spec.length * 0.54)
          beam.target.position.set(0, 0, -spec.length * 0.54 - 8)
          group.add(beam, beam.target)
        }
      }
      for (const tank of sim.tanks) {
        const view = new TankView(group, tank, body, marks, c, lowDetail)
        this.fluids.push(view)
        this.tanks.push(view.center)
      }
      body.mesh(group, this.paint, !lowDetail)
      if (marks.p.length) marks.mesh(group, this.markings, false)
      if (head.p.length) head.mesh(group, this.head, false)
      if (tail.p.length) tail.mesh(group, this.stop, false)
      this.parts.push({ group, axle, sim, shadow, pump })
    }
    this.tank = this.tanks[0]
    this.update(0, false, false, false)
  }
  update(dt = 0, transparent = false, lights = false, braking = false, flow = 0, cockpit = false) {
    const physics = this.physics
    this.time += dt
    const lost = physics.spilled + physics.leaked,
      rain = /rain|thunderstorm/.test(physics.config.weather)
    const wet = this.paint.userData.wet
    wet.value = Math.min(
      1,
      Math.max(
        rain ? 0.56 : 0,
        physics.surface === 'water' ? 1 : 0,
        wet.value - dt * 0.044 + Math.max(0, lost - this.loss) * 0.45,
      ),
    )
    this.loss = lost
    const night = physics.config.weather === 'night'
    this.stop.emissiveIntensity = braking || physics.braking ? 4.1 : lights ? 1.03 : 0.34
    this.head.emissiveIntensity = lights ? 3.4 : 0.12
    if (this.beam) this.beam.intensity = lights ? 336 : 0
    this.cab.update(physics.steer, cockpit)
    for (const { group, sim, axle, shadow, pump } of this.parts) {
      group.position.set(sim.x, sim.y, sim.z)
      group.rotation.set(sim.pitch, sim.yaw, sim.roll, 'YXZ')
      axle(sim.wheelSpin, sim.steerLeft, sim.steerRight)
      const ground = physics.world.height(sim.x, sim.z)
      shadow.position.set(sim.x, ground + 0.054, sim.z)
      shadow.rotation.set(-Math.PI * 0.5 + (sim.grade || 0), sim.yaw, 0, 'YXZ')
      shadow.rotateY(-(sim.bank || 0))
      shadow.material.opacity = 0.64 / (1 + Math.max(0, sim.y - ground) * 1.2)
      pump(this.time, flow)
    }
    for (const view of this.fluids)
      view.update(this.time, transparent, night, physics.damage, view.tank.activity || 0, flow)
  }
  dispose() {
    const materials = new Set([this.head, this.stop, this.markings, this.paint])
    for (const { group, shadow } of this.parts) {
      for (const obj of [group, shadow]) {
        obj.removeFromParent()
        obj.traverse((o) => {
          o.geometry?.dispose()
          if (o.isInstancedMesh) o.dispose()
          if (o.material) materials.add(o.material)
        })
      }
    }
    for (const m of materials)
      if (m) {
        m.map?.dispose()
        m.dispose()
      }
    for (const t of this.fluids) t.dispose()
  }
}
