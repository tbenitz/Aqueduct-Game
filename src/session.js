import { Physics, vehicles, makeConfig } from './physics.js'
import { clamp, colors, fmt, modes, regions, nameFor, powers, presets, routeLength } from './catalog.js'
const { sin, cos, abs, hypot, max, min, atan2 } = Math
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
export const depotNames = [
  'Waterworks',
  'Mountain Spring',
  'Emergency Tank',
  'Lake Intake',
  'Irrigation Pump',
  'Municipal Supply',
  'River Intake',
  'Rain Collector',
  'Water Tower',
  'Reservoir',
]
export function build(s, fluid = 1) {
  const { vehicle: i, mode: m } = s,
    free = m === 8 || m === 10
  const c = makeConfig(i, {
    paint: colors[0],
    valve: 'center',
    legs: false,
    pump: 1,
    hose: i === 14 ? 29 : 17,
    repair: false,
    tray: false,
    ...presets[s.preset],
    ...(free ? s.physics : {}),
    ...s.builds[i],
    weather: s.weather,
    fluid,
  })
  if ([7, 3].includes(m)) Object.assign(c, { shape: 'open', lid: false, guard: false, fill: 0.9 })
  if (!free) c.fill = 0.85
  if (m === 0 && s.wins < 1) {
    c.pump = 1
    c.baffle = 'none'
    c.lid = false
    c.shape = 'open'
    c.guard = false
    c.engine = presets[s.preset].engine || 1
    c.active = false
  }
  return c
}
export const powerMods = [
  { damping: 4 },
  { active: true },
  { friction: 1.6 },
  { guard: true },
  {},
  {},
  { engine: 2.3 },
  { lock: true },
  { gravityCargo: 0.3 },
  { shield: true },
  {},
  {},
  {},
  {},
  {},
]
export class Session {
  constructor(world, s, c, preview = false) {
    this.world = world
    this.options = s
    this.m = s.mode
    this.config = { ...c }
    this.p = new Physics(world, c)
    this.cars = [this.p]
    this.ai = []
    this.preview = preview
    this.distance = routeLength(s)
    this.leg = 1
    this.stations = new Map()
    const arena = this.m === 7,
      racing = this.m === 1 || this.m === 4
    this.p.reset(
      preview ? 0 : arena ? -16 : racing ? -2 : 0,
      preview ? 0 : arena ? 16 : 0,
      preview ? 0 : arena ? -Math.PI / 4 : 0,
    )
    this.t =
      this.delivered =
      this.flow =
      this.elapsed =
      this.cooldown =
      this.stunts =
      this.penalty =
      this.recoveries =
      this.tray =
      this.lastSpill =
      this.repaired =
      this.peak =
      this.peakRoll =
      this.peakSlosh =
      this.reclaimed =
      this.drained =
        0
    this.initial = this.loaded = this.p.water
    this.required =
      this.m === 4
        ? this.initial * 1.8
        : this.initial * [0.55, 0.1, 0.7, 0.25, 0, 0.65, 0.45, 0, 0, 0.2, 0][this.m]
    this.limit = this.m === 7 ? 75 : this.m === 5 ? 150 : this.m === 0 ? 55 + this.distance * 0.126 : 0
    this.hasPower = s.power && [1, 3, 4, 7, 9, 10].includes(this.m)
    this.pick = 0
    this.active = -1
    this.itemTime = 0
    this.snapshots = []
    this.nextSnap = 0
    this.strikes = 0
    this.stuck = 0
    this.braking = -1
    this.balancing = null
    this.moved = 0
    this.blocks = []
    this.onMessage = () => {}
    this.sound = () => {}
    if (preview) return
    if (racing || arena)
      for (let i = 0; i < (this.m === 4 ? 2 : 3); i++) {
        let v = new Physics(world, makeConfig(c.vehicle, { ...c, paint: colors[[2, 4, 3][i]] }))
        v.reset(
          arena ? [18, -16, 18][i] : i === 1 ? -2 : 2,
          arena ? [17, -18, -18][i] : i === 0 ? 0 : max(10, c.spec.length + 4) + 10 * c.spec.trailers,
          arena ? [0.8, -2.3, 2.3][i] : 0,
        )
        this.cars.push(v)
        this.ai.push({
          v,
          i,
          name: ['Pace', 'Reed', 'Skye'][i],
          leg: 1,
          stuck: 0,
          score: 0,
          delivered: 0,
          service: 0,
        })
      }
    if (this.m === 2 || (this.m === 8 && s.trial === 1))
      for (let i = 0; i < (this.m === 2 ? 9 : 7); i++) {
        const a = world.road(this.m === 2 ? 45 + i * 44 : 25 + i * 19)
        this.blocks.push({ ...a, base: a.x, phase: i, cone: this.m === 8 })
      }
  }
  get destination() {
    return [4, 5, 9, 10].includes(this.m) ? this.leg * 220 : this.distance
  }
  station(s) {
    if (!this.stations.has(s)) {
      let a = this.world.road(s),
        n = Math.round(s / 220),
        source =
          s <= 0 ||
          ([4, 9, 10].includes(this.m)
            ? n % 2 === 0
            : this.m === 6
              ? n === 5
              : this.m === 5
                ? false
                : s !== this.distance)
      let pool = this.m === 4 || this.options.region === 11
      let cap = source
        ? max(this.p.capacity * 5, 800)
        : this.m === 4
          ? this.required
          : this.m === 5
            ? this.initial * 0.55
            : this.p.capacity * 1.2
      const side = source ? -1 : 1
      const point = { x: a.x + side * 6.5 * cos(a.yaw), z: a.z - side * 6.5 * sin(a.yaw) }
      this.stations.set(s, {
        ...a,
        s,
        n,
        source,
        name: source ? depotNames[abs(n) % depotNames.length] : nameFor(n, this.m, this.options.region),
        capacity: cap,
        volume: source ? cap : 0,
        side,
        point,
        pool: !source && pool,
      })
    }
    return this.stations.get(s)
  }
  get target() {
    return this.station(this.destination)
  }
  available(n) {
    const s = n * 220
    if (this.m === 7 || this.m === 8 || n < 0) return false
    if (this.m === 6) return n === 0 || n === 5 || n === 10
    if (this.m === 2) return n === 2
    if (this.m === 1) return n === 3
    if ([4, 9, 10].includes(this.m)) return n <= this.leg + 1 || this.m === 10
    return n === 0 || (this.m === 5 ? n <= 3 : n <= this.distance / 220)
  }
  nearest() {
    const n = Math.round(-this.p.z / 220)
    if (!this.available(n)) return
    let a = this.station(n * 220)
    if (!a.source && a.s !== this.destination && this.m !== 10) return
    if ([4, 9].includes(this.m) && a.s > this.destination) return
    if (dist(a.point, this.anchor()) <= this.p.config.hose && dist(a, this.p) < this.p.config.hose + 22)
      return a
  }
  anchor() {
    const a = this.p.trailers.at(-1) || this.p
    const d = (a.spec?.length || this.config.spec.length) * 0.5,
      x = this.config.valve === 'left' ? -0.5 : this.config.valve === 'right' ? 0.5 : 0
    return { x: a.x + d * sin(a.yaw) + x * cos(a.yaw), z: a.z + d * cos(a.yaw) - x * sin(a.yaw) }
  }
  // Transfer between real compartments. This changes the mass distribution
  // without adding to the load or the delivered-water counter.
  balance(from, to) {
    if (this.link) return this.onMessage('Disconnect the hose first')
    if (abs(this.p.speed) > 1) return this.onMessage('Stop before switching tanks')
    const a = this.p.containers[from],
      b = this.p.containers[to]
    if (!a || !b || a === b) return this.onMessage('Select two different compartments')
    if (a.volume < 0.001 || b.capacity - b.volume < 0.001)
      return this.onMessage('Source empty or receiving tank full')
    this.balancing = { from, to }
    this.sound('valve')
  }
  connect() {
    if (this.balancing) {
      this.balancing = null
      this.flow = 0
      return
    }
    if (this.link) {
      this.pumping = false
      this.link = null
      this.flow = 0
      this.sound('valve')
      return
    }
    const a = this.nearest()
    if (!a) return this.onMessage('Move the rear outlet closer to the pump')
    if (abs(this.p.speed) > 1.25) return this.onMessage('Brake to a stop to couple the hose')
    this.link = a
    this.sound('valve')
  }
  pump() {
    if (!this.link) return this.onMessage('Connect a hose first')
    if (this.link.source && this.p.capacity - this.p.water < 0.01) {
      if (this.link.s === this.destination && [4, 9, 10].includes(this.m)) return this.advance()
      return this.onMessage('Tank full · Disconnect to drive')
    }
    if (!this.link.source && this.p.water < 0.01) return this.onMessage('Tank empty · Refill at a blue pump')
    this.pumping = !this.pumping
    this.sound('valve')
  }
  add(l) {
    const a = this.p.transfer(l)
    this.loaded += a
    return a
  }
  recover(free = false, refill = false) {
    const v = this.p,
      s = clamp(-v.z, 0, this.destination || 0)
    let a = this.world.road(s)
    if (refill) {
      a = this.station(
        this.m === 6 && s > 1100
          ? 1100
          : [4, 9, 10].includes(this.m)
            ? 440 * Math.floor((this.leg - 1) / 2)
            : 0,
      )
    }
    if (this.link || this.balancing) this.connect()
    v.reset(a.x, a.z, a.yaw)
    if (!free) {
      this.penalty += this.options.preset === 'Relaxed' ? 3 : 8
      this.recoveries++
    }
    if (refill && a.source) a.volume -= this.add(min(a.volume, max(0, v.capacity * 0.85 - v.water)))
    this.stuck = 0
    this.onMessage(refill ? 'Returned to supply depot' : 'Vehicle recovered')
  }
  recycle(limit) {
    const q = this.p.transfer(min(limit, this.tray))
    this.reclaimed += q
    this.tray -= q
  }
  repair() {
    if (this.p.damage <= 0) return this.onMessage('No damage to repair')
    this.p.damage = 0
    this.penalty += this.config.repair ? 0 : 6
    this.repaired++
    this.onMessage('Fittings sealed')
  }
  use() {
    if (!this.hasPower) return this.repair()
    if (this.cooldown > 0) return this.onMessage('Equipment recharging')
    const i = (this.active = this.pick)
    this.itemTime = 14
    this.cooldown = 24
    Object.assign(this.p.config, powerMods[i])
    if (i === 4) this.add(this.p.capacity * 0.18)
    if (i === 10) this.p.damage = 0
    if (i === 12) this.recycle(this.p.capacity * 0.2)
    if (i === 13) this.recover(true)
    this.onMessage(powers[i] + ' activated')
  }
  transfer(dt) {
    const a = this.link,
      p = this.p,
      c = p.config
    this.flow = 0
    if (this.balancing) {
      const { from, to } = this.balancing,
        src = p.containers[from],
        dst = p.containers[to]
      let q = min(
        src.volume,
        dst.capacity - dst.volume,
        dt * max(9, p.capacity / 14) * c.pump * (this.fast ? 5 : 1),
      )
      src.volume -= q
      dst.volume += q
      this.flow = q / dt
      this.moved += q
      src.integrate()
      dst.integrate()
      if (q < 1e-6) {
        this.balancing = null
        this.sound('valve')
      }
      return
    }
    if (!a) return
    const d = dist(this.anchor(), a.point)
    if (d > c.hose + 0.8) {
      this.connect()
      this.onMessage('Hose disconnected')
      return
    }
    if (!this.pumping) return
    let rate =
      (max(28, p.capacity / 6) *
        c.pump *
        (this.active === 5 ? 3 : 1) *
        (this.fast ? 5 : 1) *
        (1 - p.damage * 0.56)) /
      (1 + 0.018 * d)
    let portion = min(dt * rate, a.source ? a.volume : a.capacity - a.volume)
    const moved = a.source ? this.add(portion) : p.transfer(-portion)
    this.flow = moved / dt
    a.volume -= moved
    if (!a.source) this.delivered -= moved
    if (
      this.m === 5 &&
      !a.source &&
      a.volume >= this.required / 3 &&
      this.leg < 3 &&
      p.water > 0.01 &&
      !this.manualPortion
    ) {
      this.advance()
      return
    }
    if (this.m === 4 && this.delivered >= this.required - 0.01) {
      this.connect()
      this.finish(true)
      return
    }
    if (
      abs(moved) < 0.00001 ||
      (!a.source && (p.water < 0.01 || a.volume >= a.capacity - 0.001)) ||
      (a.source && p.capacity - p.water < 0.01)
    ) {
      this.connect()
      if ([9, 4].includes(this.m)) {
        if (this.destination === a.s) this.advance()
      } else if (this.m === 10) {
        if (this.destination === a.s) this.advance()
        this.onMessage('Transfer complete')
      } else if (!a.source) {
        if (this.m === 5 && this.leg < 3) {
          if (a.volume >= this.required / 3 - 0.01) this.advance()
          else this.onMessage('More water required here · Return to supply')
        } else
          this.finish(
            this.delivered >= this.required - 0.01,
            this.delivered < this.required - 0.01 ? 'Too little water delivered' : '',
          )
      } else this.onMessage('Tank filled · Hose released')
    }
  }
  advance() {
    if (this.link) this.connect()
    this.leg++
    this.onMessage('Next stop · ' + this.target.name)
    this.sound('chime')
  }
  driveBot(b, dt) {
    const { i, v } = b
    if (b.done) return
    let point,
      pace,
      stop = false,
      s = -v.z
    const arena = this.m === 7,
      speed = abs(v.speed),
      station = this.m === 4 ? b.leg * 220 : this.distance
    // A long rig needs to pull beyond the station to line up its rear outlet.
    const outlet = v.bodies.at(-1),
      rear = outlet.spec.length * 0.5
    const goal =
      station +
      (v.trailers.length ? v.spec.length * 0.5 + v.trailers.length * (outlet.spec.length + 0.65) : 0)
    if (arena) {
      const enemy = this.cars[(1 + i + Math.floor(this.t / 6)) % 4],
        target = enemy === v ? this.p : enemy
      const lead = clamp(dist(v, target) / 38, 0, 0.92)
      point =
        hypot(v.x, v.z) > 42
          ? { x: 0, z: 0 }
          : { x: target.x + lead * target.vx, z: target.z + lead * target.vz }
      pace = [14, 10, 11][i] * (1 - 0.34 * v.risk)
    } else {
      // Pace attacks the bends, Reed nurses the load, Skye takes the trail
      // unless poor ground makes the extra grade and rolling losses prohibitive.
      const rem = goal - s,
        look = clamp(5.7 + speed * 0.66, 7, 20)
      const shortcut = i === 2 && ![5, 9].includes(this.options.region)
      const path = (k) => (shortcut ? this.world.shortcut(k) : this.world.road(k))
      const here = path(s),
        ahead = path(min(goal, s + look * 1.8))
      point = path(min(s + look, goal))
      let lane = [2.55, -2.55, 0][i],
        blocked = false
      for (const car of this.cars) {
        const gap = v.z - car.z
        if (car === v || gap < 0.01 || gap > max(16, 1.55 * speed) || speed < car.speed - 0.5) continue
        const otherLane = car.x - path(-car.z).x,
          clearance = (car.spec.width + v.spec.width) * 0.68 + 0.28
        if (abs(otherLane - lane) < clearance) {
          // Stay inside the shoulder when passing slower drivers.
          const dir = otherLane > 0 ? -1 : 1
          lane = clamp(otherLane + dir * clearance, -4.35, 4.35)
          if (gap < 9 && abs(v.x - car.x) < clearance * 0.87) blocked = true
        }
      }
      b.lane = (b.lane ?? lane) + clamp(lane - (b.lane ?? lane), -dt * 4, dt * 4)
      point = { ...point, x: point.x + b.lane * clamp(rem / 7, 0.55, 1) }
      const bend = max(abs(ahead.yaw - here.yaw), abs(point.yaw - here.yaw)),
        grade = abs(ahead.y - here.y) / max(1, look * 1.8)
      const friction = clamp(Math.sqrt(v.mu), 0.54, 1)
      const corner = Math.sqrt(
        (max(0.8, v.mu * 9.81 * [0.65, 0.35, 0.52][i]) * look * 1.58) / max(0.006, bend),
      )
      const cruise =
        min([18.8, 14.5, 16][i] * friction, corner) * clamp(1 - grade * [0.32, 0.7, 0.48][i], 0.62, 1)
      const target =
        cruise * clamp(1 - v.slosh * [0.07, 0.24, 0.15][i] - v.risk * [0.18, 0.32, 0.24][i], 0.55, 1)
      b.pace = (b.pace ?? target) + (target - (b.pace ?? target)) * min(1, dt * [2.6, 1.1, 1.9][i])
      pace = b.pace
      if (blocked) pace *= 0.69
      if (rem < 60) pace = min(pace, Math.sqrt(max(0, rem - 1) * min(v.mu * 10, [8, 5, 6][i])))
      if (rem < 5 && dist(v, this.world.road(goal)) < 10) {
        stop = true
        if (speed < 1) {
          b.service += dt
          const loaded = b.leg % 2 === 0
          const port = { x: outlet.x + sin(outlet.yaw) * rear, z: outlet.z + cos(outlet.yaw) * rear }
          const depot = this.world.road(station),
            d = dist(port, { x: depot.x + (loaded ? -6.5 : 6.5), z: depot.z })
          const rate = (max(28, v.capacity / 6) * v.config.pump * (1 - v.damage * 0.56)) / (1 + 0.018 * d)
          const qty = v.transfer((loaded ? 1 : -1) * dt * rate)
          if (!loaded) b.delivered -= qty
          if (
            abs(qty) < 0.00001 ||
            (!loaded && v.water < 0.01) ||
            (loaded && v.capacity - v.water < 0.01) ||
            (this.m === 4 && b.delivered >= this.required)
          ) {
            if (this.m === 1 || b.delivered >= this.required) {
              b.done = this.t
              b.score = this.t + 80 * (1 - clamp(b.delivered / this.initial))
              if (this.m === 4) this.finish(false, b.name + ' filled the pool first')
            } else {
              b.service = 0
              b.leg++
            }
          }
        }
      } else if (rem < 0) {
        point = this.world.road(goal)
        pace = 3
      }
    }
    const a = atan2(point.x - v.x, v.z - point.z) + v.yaw,
      err = atan2(sin(a), cos(a))
    const lowGrip = !arena && v.mu < 0.66 && goal - s > 9
    const climbing = lowGrip && (v.grade > 0.03 || v.resistance > 0.07) && speed < max(5, pace * 0.8)
    const targetGas = stop
      ? 0
      : climbing
        ? 1
        : clamp(
            (pace * clamp(1 - abs(err) * 0.48, 0.27, 1) - v.speed) * 0.48,
            -1,
            arena ? 1 : [1, 0.57, 0.83][i],
          )
    const rate = (arena ? 8 : [4.7, 1.55, 2.5][i]) * dt
    b.gas = stop ? 0 : (b.gas || 0) + clamp(targetGas - (b.gas || 0), -rate, rate)
    v.step(dt, {
      gas: b.gas,
      steer: clamp(err * (arena ? 1.85 : 1.72), -1, 1),
      brake: stop,
      boost: lowGrip && b.gas > 0 && (climbing || speed < 3),
    })
    b.stuck = !stop && (speed < 0.6 || (!arena && (-v.z < s - 0.002 || s > goal + 7))) ? b.stuck + dt : 0
    if (b.stuck > 3 || v.bodies.some((body) => abs(body.roll) > 1.8)) {
      let p = arena
        ? { x: cos(i * 2) * 36, z: sin(i * 2) * 36, yaw: i * 2 }
        : this.world.road(min(s - 4, goal - 12))
      v.reset(p.x, p.z, p.yaw)
      b.stuck = 0
      b.gas = 0
      b.pace = undefined
    }
  }
  contacts(dt) {
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i],
        r = a.config.spec.width * 0.64
      if (this.m === 7) {
        let d = hypot(a.x, a.z)
        if (d > 50 - r) {
          let x = a.x / d,
            z = a.z / d,
            k = max(0, a.vx * x + a.vz * z) * 1.6
          a.x = x * (50 - r)
          a.z = z * (50 - r)
          a.vx -= k * x
          a.vz -= k * z
          if (k > 2) a.impact(k)
        }
      }
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j],
          d = dist(a, b) || 0.001,
          over = r + b.config.spec.width * 0.64 - d
        if (over <= 0 || abs(a.y - b.y) > 3 || this.ai[j - 1].done) continue
        const x = (a.x - b.x) / d,
          z = (a.z - b.z) / d,
          k = max(0, (b.vx - a.vx) * x + (b.vz - a.vz) * z) * 0.78
        a.x += x * over * 0.5
        a.z += z * over * 0.5
        b.x -= x * over * 0.5
        b.z -= z * over * 0.5
        a.vx += x * k
        a.vz += z * k
        b.vx -= x * k
        b.vz -= z * k
        if (k > 1) {
          if (i === 0) this.sound('hit')
          for (const v of [a, b]) {
            v.damage = clamp(v.damage + k * (this.m === 7 ? 0.002 : 0.009) * v.config.damage)
            v.impact?.(k)
          }
        }
      }
    }
    for (const a of this.blocks) {
      a.x = a.base + (a.cone ? 0 : 4 * sin(this.t * 1.15 + a.phase))
      if (!a.hit && dist(a, this.p) < this.p.config.spec.width * 0.5 + (a.cone ? 0.27 : 1.1)) {
        a.hit = true
        this.strikes++
        this.sound('hit')
        this.penalty += 3
        this.p.vx *= 0.55
        this.p.vz *= 0.55
        if (!a.cone) this.p.damage = clamp(this.p.damage + 0.12 * this.p.config.damage)
      }
    }
  }
  step(dt, input) {
    if (this.result || this.preview) return
    let p = this.p,
      m = this.m
    this.t += dt
    this.elapsed = this.t + this.penalty
    this.cooldown = max(0, this.cooldown - dt)
    if (this.active >= 0 && (this.itemTime -= dt) <= 0) {
      Object.assign(p.config, this.config)
      this.active = -1
    }

    if (this.link || this.balancing) input = { gas: 0, steer: 0, boost: false, brake: true }
    if (m === 8 && this.options.trial === 0 && this.braking === -1 && -p.z >= 100) this.braking = p.z
    if (this.braking !== -1) input = { gas: 0, steer: 0, boost: false, brake: true }
    const air = p.air
    const beforeRain = p.rain
    p.step(dt, input)
    this.loaded += p.rain - beforeRain
    this.tray += max(0, p.spilled - this.lastSpill)
    this.lastSpill = p.spilled
    if (this.config.tray && this.tray > 0 && p.slosh < 0.1 && this.reclaimed < p.capacity * 0.045)
      this.recycle(p.capacity * 0.045 - this.reclaimed)
    this.transfer(dt)
    if (this.result) return
    for (let b of this.ai) this.driveBot(b, dt)
    this.contacts(dt)
    this.peak = max(this.peak, abs(p.speed))
    this.peakRoll = max(this.peakRoll, abs(p.roll))
    this.peakSlosh = max(this.peakSlosh, p.slosh)
    if (m === 3) {
      if (air > 0.12 && p.air === 0) this.stunts += air * 350 * (abs(p.roll) < 0.25 ? 2 : 1)
      if (abs(p.roll) > 0.25 && abs(p.speed) > 5 && abs(p.roll) < 1.3) this.stunts += 120 * dt
      if (abs(p.vx * cos(p.yaw) - p.vz * sin(p.yaw)) > 1.5) this.stunts += 65 * dt
    }
    if (p.bodies.some((b) => abs(b.roll) > 1.55 || abs(b.pitch) > 1.55)) this.stuck += dt
    else this.stuck = 0
    if (this.stuck > 2.5 && this.config.assist > 0.3) this.recover()
    if (m === 7 && this.t >= 75) this.finish(this.ai.every((b) => p.water >= b.v.water))
    if (m === 5 && this.elapsed > this.limit) this.finish(false, 'Rescue deadline passed')
    if (m === 8 && ((this.braking !== -1 && abs(p.speed) < 0.15) || -p.z >= this.distance)) this.finish(true)
    if ([1, 2, 3].includes(m) && !this.link && this.p.water + this.delivered < 0.01)
      this.finish(false, 'The tank ran dry')
    if (!this.result && this.t >= this.nextSnap) {
      this.record()
      this.nextSnap = this.t + 0.098
    }
  }
  record() {
    let p = this.p,
      station = this.link || this.nearest()
    this.snapshots.push({
      leg: this.leg,
      station: station?.s,
      level: station?.volume,
      hits: this.blocks.reduce((mask, b) => (b.hit ? mask | (1 << b.phase) : mask), 0),
      t: this.t,
      w: p.water,
      s: p.speed,
      a: p.az,
      v: this.cars.map((v) => v.snapshot()),
      f: this.flow,
      l: this.link?.s,
      d: this.delivered,
    })
    if (this.snapshots.length > 3600) this.snapshots.splice(0, 600)
  }
  film() {
    return {
      options: { ...this.options, history: [], designs: [] },
      config: this.config,
      frames: this.snapshots,
    }
  }
  finish(ok, reason = '') {
    if (this.result) return
    const p = this.p,
      s = this.options,
      m = this.m
    const water = m === 7 || m === 8 ? p.water : this.delivered,
      retention = clamp((water + ([4, 9, 10].includes(m) ? p.water : 0)) / max(0.001, this.loaded))
    const time = this.t + this.penalty
    // Count a later arrival when its retained water beats the player's
    // adjusted finish time. Run the remaining field with the same solver.
    if (m === 1 && ok) {
      const finishTime = this.t,
        cutoff = time + 80 * (1 - retention)
      const saved = this.ai.map((b) => b.v.snapshot())
      for (const b of this.ai) b.v.onSpill = null
      while (this.t < cutoff && this.ai.some((b) => !b.done)) {
        this.t += 1 / 120
        for (const b of this.ai) if (!b.done) this.driveBot(b, 1 / 120)
      }
      this.t = finishTime
      this.ai.forEach((b, i) => b.v.restore(saved[i]))
    }
    const rank =
      m === 1 && !ok
        ? this.cars.length
        : 1 +
          this.ai.filter((b) =>
            m === 7
              ? b.v.water > p.water
              : m === 4
                ? b.done
                : b.done && b.score < time + 80 * (1 - retention),
          ).length
    const score = max(
      0,
      Math.round(
        (600 * retention +
          water * 0.14 +
          max(0, 60 + this.distance * 0.19 - time) * 4 +
          this.stunts +
          100 * (1 - p.damage) -
          this.recoveries * 24 -
          this.strikes * 40 -
          p.energy / 1e6) *
          (1 + s.region * 0.07) *
          (m === 2 ? retention ** 3 : 1) *
          (m === 0 && time > this.limit ? max(0.35, 1 - (time - this.limit) * 0.01) : 1) *
          (this.active === 14 ? 2 : 1),
      ),
    )
    this.result = {
      ok,
      reason,
      opponents: this.ai.map((b) => ({
        name: b.name,
        water: b.delivered,
        adjusted: b.done ? b.score : null,
      })),
      mode: m,
      trial: s.trial,
      region: s.region,
      seed: s.seed,
      vehicle: s.vehicle,
      name: vehicles[s.vehicle].name,
      score,
      credits: m === 0 && ok ? Math.round(score * 0.58) : 0,
      rank,
      time,
      water,
      retention,
      drained: this.drained,
      reclaimed: this.reclaimed,
      spilled: p.spilled - this.reclaimed,
      leaked: p.leaked,
      loaded: this.loaded,
      peak: this.peak,
      roll: this.peakRoll,
      slosh: this.peakSlosh,
      energy: p.energy,
      braking: this.braking === -1 ? null : abs(p.z - this.braking),
      capacity: p.capacity,
      shape: this.config.shape,
      baffle: this.config.baffle,
      strikes: this.strikes,
    }
    this.record()
  }
}
