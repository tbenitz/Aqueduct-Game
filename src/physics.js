// AQUEDUCT • fixed-step vehicle and free-surface dynamics.
// SI units except tank volume (L), density (kg/L), rpm. Body axes are
// +x right, +y up, +z aft. Positive steer and ax turn right; az is forward.
const { sin, cos, atan, atan2, max, min, abs, hypot, tan, tanh, sqrt, PI, exp, sign } = Math
const clamp = (x, a = 0, b = 1) => max(a, min(b, x))
const point = (x = 0, y = 0, z = 0) => ({ x, y, z })
const roundTank = (s) => s === 'drum' || s === 'barrels' || s === 'tower'
const axlePositions = (l, n, trailer = false) => {
  if (n === 1) return [l * 0.1]
  if (trailer) return Array.from({ length: n }, (_, i) => l * (0.16 + (i - (n - 1) * 0.5) * 0.17))
  if (n === 2) return [-l * 0.32, l * 0.32]
  if (n === 3) return [-l * 0.32, l * 0.13, l * 0.34]
  return [-0.36 * l, -0.17 * l, 0.17 * l, 0.36 * l]
}
function model(
  name,
  kind,
  width,
  length,
  height,
  wheelRadius,
  axles,
  mass,
  capacity,
  power,
  topSpeed,
  trailers = 0,
) {
  return {
    name,
    kind,
    width,
    length,
    height,
    wheelRadius,
    axles,
    mass,
    capacity,
    power,
    topSpeed,
    trailers,
    axleZ: axlePositions(length, axles),
  }
}
// Nominal open tanks, chassis dry mass in kg, installed engine kW, speed in m/s.
export const vehicles = [
  model('Water Bug', 'bug', 1.42, 2.86, 1.8, 0.335, 2, 485, 195, 49, 18),
  model('Splash Runner', 'runner', 1.78, 4.24, 1.84, 0.366, 2, 1040, 550, 173, 34),
  model('Trail Tanker', 'trail', 2.01, 4.88, 2.28, 0.47, 2, 1980, 1320, 235, 29),
  model('Hydro Hauler', 'hauler', 2.34, 6.21, 2.76, 0.49, 2, 3190, 3250, 318, 25),
  model('Aqua Titan', 'titan', 2.61, 8.05, 3.06, 0.561, 3, 5970, 7600, 517, 24),
  model('Reservoir Giant', 'giant', 3.55, 10.1, 3.94, 0.745, 4, 11800, 18000, 945, 21),
  model('Jet Trike', 'trike', 1.28, 2.79, 1.67, 0.285, 2, 302, 148, 39, 24),
  model('Club Caddie', 'cart', 1.45, 2.84, 1.89, 0.262, 2, 411, 235, 38, 20),
  model('Spring Courier', 'van', 1.91, 4.68, 2.21, 0.33, 2, 1285, 935, 183, 31),
  model('Orchard Mule', 'tractor', 2.12, 3.75, 2.96, 0.61, 2, 2690, 2440, 215, 20, 1),
  model('Torrent RS', 'race', 2.08, 4.75, 1.75, 0.401, 2, 1320, 842, 334, 41),
  model('Marsh Skipper', 'amphibious', 2.44, 5.6, 2.39, 0.448, 3, 2570, 2510, 265, 25),
  model('Glacier Cat', 'tracked', 2.64, 5.51, 2.83, 0.4, 2, 3820, 4260, 356, 21),
  model('Atlas Semi', 'artic', 2.49, 5.65, 3.17, 0.568, 3, 5650, 12000, 737, 26, 1),
  model('Continental Express', 'train', 2.66, 6.42, 3.29, 0.59, 3, 7510, 24000, 1170, 23, 2),
]
export const shapes = [
  'open',
  'drum',
  'cylinder',
  'sphere',
  'clear',
  'bag',
  'barrels',
  'low',
  'tower',
  'split',
  'module',
]
export const baffles = ['none', 'single', 'double', 'long', 'perforated', 'cells']
export const defaults = {
  vehicle: 0,
  fill: 0.85,
  fluid: 1,
  shape: 'open',
  baffle: 'none',
  lid: false,
  material: 'clear',
  guard: false,
  protect: false,
  active: false,
  ballast: false,
  legs: false,
  drive: 1,
  brakes: 1,
  track: 1,
  length: 1,
  width: 1,
  height: 1,
  mount: 0,
  raise: 0,
  cells: 3,
  engine: 1,
  friction: 1,
  suspension: 1,
  density: 1,
  gravity: 9.81,
  slosh: 1,
  damping: 1,
  bafflePower: 1,
  damage: 1,
  spill: 1,
  assist: 0.5,
  wind: 0,
  weather: 'sunny',
  lock: false,
  gravityCargo: 1,
  shield: false,
}
export function makeConfig(index = 0, overrides = {}) {
  const c = { ...defaults, vehicle: index, ...overrides }
  c.spec = vehicles[c.vehicle] || vehicles[0]
  return c
}
function trailerSpec(spec) {
  const farm = spec.kind === 'tractor',
    length = farm ? 3.46 : 7.7,
    axles = farm ? 1 : spec.kind === 'train' ? 2 : 3
  const s = model(
    'Tank module',
    'trailer',
    spec.width * 0.98,
    length,
    spec.height,
    farm ? 0.44 : 0.481,
    axles,
    farm ? 920 : 3310,
    spec.capacity / spec.trailers,
    0,
    0,
  )
  s.axleZ = axlePositions(length, axles, true)
  return s
}
function makeTanks(spec, c) {
  if (spec.trailers) return []
  const trailer = spec.kind === 'trailer',
    center = (trailer ? 0 : spec.length * 0.23) + c.mount
  const shape = c.shape,
    cells = clamp(Math.round(c.cells), 2, 5)
  const base = Math.cbrt(spec.capacity / 1000)
  let w = min(spec.width * 0.91, base * 1.69),
    l = min(spec.length * (trailer ? 0.83 : 0.493), base * (trailer ? 2.16 : 1.07))
  let h = spec.capacity / (w * l * 1000)
  let n = 1,
    cols = 1,
    rows = 1,
    scale = 1
  if (shape === 'low') {
    w *= 1.075
    l *= 1.12
    h *= 0.63
  }
  if (shape === 'tower') {
    w *= 0.69
    l = min(l, w)
    h *= 2.45
  }
  if (shape === 'drum') {
    w = min(w, l * 1.2)
    l = min(l, w)
    h *= 1.49
  }
  if (roundTank(shape)) scale = PI / 4
  if (shape === 'cylinder') {
    scale = PI / 4
    h *= 1.38
  }
  if (shape === 'sphere') {
    scale = PI / 6
    w = min(w, base * 1.28)
    l = min(w, l * 1.16)
    h = w
  }
  if (shape === 'bag') {
    h *= 0.91
    scale = 0.86
  }
  if (shape === 'barrels') {
    cols = 2
    rows = trailer ? 4 : l > w * 1.1 ? 3 : 2
    n = rows * cols
    h *= 1.3
  }
  if (shape === 'module') {
    w *= 0.95
    l *= 0.94
    h *= 1.17
  }
  if (shape === 'split' || (c.baffle === 'cells' && ['module', 'open', 'clear', 'low'].includes(shape)))
    rows = n = cells
  w *= c.width
  l *= c.length
  h *= c.height
  const tx = (w / cols) * (cols > 1 ? 0.952 : 1),
    tz = (l / rows) * (rows > 1 ? 0.952 : 1)
  const capacity =
    tx *
    h *
    tz *
    1000 *
    scale *
    (1 - [0, 0.012, 0.024, 0.016, 0.019, 0.03][max(0, baffles.indexOf(c.baffle))])
  const tanks = []
  for (let i = 0; i < n; i++) {
    const x = w * (((i % cols) + 0.5) / cols - 0.5),
      z = center + l * ((Math.floor(i / cols) + 0.5) / rows - 0.5)
    tanks.push(new Tank(x, spec.wheelRadius * 1.92 + c.raise, z, tx, h, tz, capacity, c, n))
  }
  return tanks
}

// First two free-surface modes plus a coupled, shorter-period cross mode.
// Edge amplitudes are fractions of tank height. Quadrature clips the resulting
// water columns to the vessel and integrates their first moments.
const baffleResponse = {
  none: [0, 0],
  single: [0, 0.58],
  double: [0, 1],
  long: [0.84, 0],
  perforated: [0.33, 0.7],
  cells: [0.42, 1],
}
class Tank {
  constructor(x, y, z, w, h, l, capacity, c, n) {
    Object.assign(this, {
      x,
      y,
      z,
      w,
      h,
      l,
      shape: c.shape,
      baffle: c.baffle,
      capacity,
      volume: capacity * clamp(c.fill),
      material: c.material,
    })
    this.lid = c.lid || ['cylinder', 'sphere', 'bag'].includes(c.shape)
    this.round = roundTank(c.shape)
    this.curve = c.shape === 'sphere' || c.shape === 'cylinder'
    this.bx = baffleResponse[c.baffle]?.[0] || 0
    this.bz = (baffleResponse[c.baffle]?.[1] || 0) * (n > 1 ? 0.67 : 1)
    // A closed, curved vessel retains its single outer shell. Internal
    // partitions shorten the longitudinal free span instead of multiplying
    // that shell as on an open modular bed.
    if (c.baffle === 'cells' && n === 1) this.bz *= clamp((c.cells - 1) / 2, 0.5, 2)
    this.com = point()
    this.samples = []
    this.reset()
    this.grid(c.fluid)
    this.integrate()
  }
  get fill() {
    return this.volume / this.capacity
  }
  reset() {
    this.sloshX = this.sloshZ = this.dx = this.dz = this.heave = this.dh = this.cross = this.dc = 0
    this.forceX = this.forceZ = this.activity = 0
    this.offset = this.fill
  }
  grid(quality) {
    this.quality = quality
    const N = [3, 5, 7][quality] || 5
    this.samples.length = 0
    this.full = 0
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const u = (2 * i + 1) / N - 1,
          v = (2 * j + 1) / N - 1,
          r2 = u * u + v * v
        if ((this.round || this.shape === 'sphere') && r2 > 1) continue
        const depth = this.curve ? sqrt(max(0, 1 - (this.shape === 'sphere' ? r2 : u * u))) : 1
        this.samples.push([u, v, (1 - depth) / 2, (1 + depth) / 2])
        this.full += depth
      }
  }
  wave(u, v) {
    return (
      this.sloshX * u +
      this.sloshZ * v +
      this.heave * (u * u + v * v - (this.round ? 0.5 : 2 / 3)) +
      this.cross * u * v
    )
  }
  level(u, v) {
    return this.volume > 0 ? clamp(this.offset + this.wave(u, v)) : 0
  }
  integrate() {
    const f = this.fill
    if (f <= 1e-7 || (f >= 0.999999 && this.lid)) {
      this.offset = clamp(f)
      this.com.x = this.x
      this.com.y = this.y + f * this.h * 0.5
      this.com.z = this.z
      return
    }
    // When a corner dries or hits the lid, restore volume by finding the
    // neutral plane with a bounded Newton correction. Open rims spill below.
    const a = this.samples,
      target = this.full * f
    let mid = this.curve ? this.offset : f
    let sx = 0,
      sy = 0,
      sz = 0,
      total = 0
    for (let k = 0; k < 5; k++) {
      sx = sy = sz = total = 0
      let slope = 0
      for (let i = 0; i < a.length; i++) {
        const p = a[i],
          u = p[0],
          v = p[1],
          lo = p[2],
          hi = p[3],
          raw = mid + this.wave(u, v)
        if (raw <= lo) continue
        const d = (this.lid ? min(hi, raw) : raw) - lo
        if (!this.lid || raw < hi) slope++
        total += d
        sx += u * d
        sz += v * d
        sy += (lo + d * 0.5) * d
      }
      if (abs(target - total) < 0.00002 * this.full || k === 4) break
      mid = clamp(mid + clamp((target - total) / max(slope, this.full * 0.075), -0.35, 0.35), -1.4, 2.4)
    }
    this.offset = mid
    const inv = 1 / max(0.0001, total)
    this.com.x = this.x + sx * inv * this.w * 0.5
    this.com.y = this.y + min(1, sy * inv) * this.h
    this.com.z = this.z + sz * inv * this.l * 0.5
  }
  step(dt, b, c, root) {
    let f = this.fill
    if (this.quality !== c.fluid) this.grid(c.fluid)
    const g = max(c.gravity, 1),
      w = this.w,
      l = this.l,
      h = this.h
    if (f < 1e-8 || (this.lid && f > 0.99999) || c.lock) {
      this.reset()
      this.integrate()
    } else {
      // Finite-depth gravity-wave frequency, omega² = g k tanh(k d).
      const bx = this.bx * c.bafflePower,
        bz = this.bz * c.bafflePower,
        depth = f * h
      const kx = (PI * (1 + bx * 0.55)) / w,
        kz = (PI * (1 + bz * 0.64)) / l
      const wx = clamp(sqrt(g * kx * tanh(kx * depth)), 1, 18),
        wz = clamp(sqrt(g * kz * tanh(kz * depth)), 1, 18)
      // At the highest assistance setting the virtual driver smooths sharp
      // digital steering changes, especially during rapid left-right inputs.
      const comfort = clamp((c.assist - 0.8) * 5)
      const amplitude =
        c.slosh *
        (1 - 0.23 * c.assist - 0.17 * comfort) *
        min(1, sqrt(f * 4), this.lid ? sqrt((1 - f) * 4) : 1)
      const x = clamp((((-(b.ax / g + sin(b.roll)) * w) / (2 * h)) * amplitude) / (1 + bx * 1.8), -0.97, 0.97)
      const z = clamp(((((b.az / g + sin(b.pitch)) * l) / (2 * h)) * amplitude) / (1 + bz * 1.8), -0.97, 0.97)
      const loss = 0.136 * clamp(c.damping, 0.1, 6) + 0.095 * comfort + max(0, 0.13 - f)
      this.dx += dt * ((x - this.sloshX) * wx * wx - 2 * wx * (loss + 0.49 * bx) * this.dx)
      this.dz += dt * ((z - this.sloshZ) * wz * wz - 2 * wz * (loss + 0.49 * bz) * this.dz)
      this.sloshX = clamp(this.sloshX + this.dx * dt, -1.08, 1.08)
      this.sloshZ = clamp(this.sloshZ + this.dz * dt, -1.08, 1.08)
      const wh = (wx + wz) * 0.81
      if (c.fluid) {
        const target = clamp(
          ((b.bump / g) * 0.092 + (abs(this.dx) + abs(this.dz)) * 0.016) * amplitude,
          -0.36,
          0.42,
        )
        this.dh += dt * ((target - this.heave) * wh * wh - wh * (0.34 + loss + 0.26 * (bx + bz)) * this.dh)
        this.heave = clamp(this.heave + dt * this.dh, -0.32, 0.39)
      } else this.heave = 0
      if (c.fluid === 2) {
        this.dc += dt * ((this.sloshX * this.sloshZ * 0.69 - this.cross) * wh * wh - 0.65 * wh * this.dc)
        this.cross = clamp(this.cross + dt * this.dc, -0.32, 0.32)
      } else this.cross = 0
      this.integrate()
      const freedom = clamp(4 * f * (1 - f), 0, 1)
      // Oscillator spring reaction relative to its steady acceleration load.
      // At equilibrium only the shifted centre of gravity remains.
      this.forceX = clamp((((this.sloshX - x) * 2 * h * g) / w) * freedom * 0.38, -5, 5)
      this.forceZ = clamp((((z - this.sloshZ) * 2 * h * g) / l) * freedom * 0.38, -5, 5)
      this.activity = clamp(
        hypot(this.sloshX, this.sloshZ) * 1.32 + abs(this.heave) + hypot(this.dx / wx, this.dz / wz) * 0.33,
      )
      if (!this.lid && c.spill > 0) {
        // Integrate broad-crested weir discharge across the rim. A cluster of
        // particles at the most active edge represents the summed discharge.
        const count = 4 + 4 * c.fluid
        let rate = 0,
          high = 0,
          u = 0,
          v = 0
        const lip = 1 + (c.guard ? 0.13 : 0)
        for (let i = 0; i < count; i++) {
          const d = i % 4,
            k = ((Math.floor(i / 4) + 0.5) * 8) / count - 1
          const a = this.round ? cos((i * PI * 2) / count) : d === 0 ? 1 : d === 1 ? -1 : k
          const e = this.round ? sin((i * PI * 2) / count) : d === 2 ? 1 : d === 3 ? -1 : k
          const head = (this.offset + this.wave(a, e) - lip) * h
          if (head <= 0) continue
          const span = this.round ? (PI * (w + l) * 0.5) / count : ((d < 2 ? l : w) * 4) / count
          rate += 0.31 * span * head * sqrt(2 * g * head) * 1000
          if (head > high) {
            high = head
            u = a
            v = e
          }
        }
        if (abs(b.roll) > 1.32) {
          rate += this.volume * clamp((abs(b.roll) - 1.32) * 2, 0, 3.2)
          u = -sign(b.roll)
          v = 0
        }
        if (rate > 0) {
          const q = min(this.volume, rate * dt * c.spill * (c.guard ? 0.36 : 1))
          this.volume -= q
          root.spilled += q
          if (root.onSpill) emit(root, b, this, u, v, q, sqrt(2 * g * high), false)
        }
      }
    }
    if (root.damage > 0.48 && this.volume > 0) {
      const q = min(
        this.volume,
        dt * 1000 * sqrt(2 * g * this.h * this.fill) * 0.003 * (root.damage - 0.48) * this.w * this.l,
      )
      this.volume -= q
      root.leaked += q
      if (root.onSpill) emit(root, b, this, 0.86, 1, q, 0.6, true)
    }
  }
}
function emit(root, b, t, u, v, liters, ejection, leak) {
  const x = t.x + u * t.w * 0.5,
    y = t.y + t.h * (leak ? 0.04 : 1),
    z = t.z + v * t.l * 0.5
  const s = sin(b.yaw),
    c = cos(b.yaw),
    sr = sin(b.roll),
    cr = cos(b.roll),
    sp = sin(b.pitch),
    cp = cos(b.pitch)
  const X = x * cr - y * sr,
    Y = (y * cr + x * sr) * cp - z * sp,
    Z = z * cp + (y * cr + x * sr) * sp
  root.onSpill({
    x: b.x + X * c + Z * s,
    y: b.y + Y,
    z: b.z - X * s + Z * c,
    vx: b.vx + (u * c + v * s) * (ejection + 0.34),
    vy: b.vy + (leak ? -0.25 : min(3, ejection * 0.45 + abs(t.dh) * 0.15)),
    vz: b.vz + (-u * s + v * c) * (ejection + 0.34),
    liters,
    leak,
  })
}

// [peak friction, rolling resistance, roughness in m, rut depth in m]
const surfaces = {
  asphalt: [1.09, 0.016, 0.0009, 0],
  gravel: [0.8, 0.038, 0.01, 0.002],
  dirt: [0.73, 0.052, 0.017, 0.012],
  mud: [0.47, 0.169, 0.031, 0.072],
  sand: [0.63, 0.127, 0.022, 0.045],
  snow: [0.54, 0.061, 0.015, 0.028],
  ice: [0.24, 0.012, 0.002, 0],
  rocky: [0.71, 0.087, 0.043, 0.009],
  water: [0.49, 0.22, 0.022, 0.028],
  cobblestones: [0.91, 0.027, 0.011, 0],
  grass: [0.75, 0.056, 0.018, 0.011],
}
surfaces.rock = surfaces.rocky
surfaces['shallow water'] = surfaces.water
surfaces.cobblestone = surfaces.cobblestones
surfaces.rocks = surfaces.rocky
const wetGrip = { rain: 0.88, 'heavy rain': 0.74, thunderstorm: 0.69, snow: 0.81, blizzard: 0.63, dust: 0.9 }
const wrap = (a) => atan2(sin(a), cos(a))
function chassis(b, spec, c) {
  b.spec = spec
  b.tanks = makeTanks(spec, c)
  b.axleLoads = [0, 0]
  b.suspension = [0, 0, 0, 0]
  b.contact = [0, 0, 0, 0]
  b.com = point()
  b.liquidCom = point()
  b.baseMass = spec.mass
  for (const t of b.tanks) {
    const area = 2 * (t.w * t.h + t.h * t.l) + t.w * t.l * (t.lid ? 2 : 1)
    b.baseMass +=
      area *
      ((c.material === 'steel' ? 12 : c.material === 'poly' ? 4 : 6) +
        (t.bx + t.bz) * 3 +
        (c.protect ? 7 : 0) +
        (c.guard ? 1.4 : 0))
  }
  if (c.ballast) b.baseMass += spec.mass * 0.12
  b.halfTrack = spec.width * 0.413 * c.track
  b.halfBase = spec.length * (spec.kind === 'trailer' ? 0.293 : 0.32)
}
function massProperties(b, c) {
  const g = max(c.gravity, 0.5),
    s = b.spec
  let q = 0,
    x = 0,
    y = 0,
    z = 0,
    fx = 0,
    fz = 0
  for (const t of b.tanks) {
    q += t.volume
    x += t.com.x * t.volume
    y += t.com.y * t.volume
    z += t.com.z * t.volume
    fx += t.forceX * t.volume
    fz += t.forceZ * t.volume
  }
  const rho = c.density * c.gravityCargo
  b.cargo = q * rho
  b.mass = b.baseMass + b.cargo
  b.liquidCom.x = x / max(0.00001, q)
  b.liquidCom.y = y / max(0.00001, q)
  b.liquidCom.z = z / max(0.00001, q)
  b.forceX = fx * rho
  b.forceZ = fz * rho
  const dryZ = s.kind === 'trailer' ? 0 : -s.length * (c.ballast ? 0.079 : 0.042)
  b.com.x = (x * rho) / b.mass
  b.com.y = (s.height * (c.ballast ? 0.288 : 0.316) * b.baseMass + y * rho) / b.mass
  b.com.z = (dryZ * b.baseMass + z * rho) / b.mass
  const weight = b.mass * g
  const front = clamp(0.5 - (b.com.z + (b.az * b.com.y) / g) / (2 * b.halfBase), 0.12, 0.88)
  b.axleLoads[0] = weight * front
  b.axleLoads[1] = weight * (1 - front)
}
// Sample the four tire patches, including the road's fine vertical excitation.
// Short-wave roughness is stationary in the world, never time-driven.
function roadContact(b, world, c) {
  const s = sin(b.yaw),
    r = cos(b.yaw),
    xb = b.halfTrack,
    zb = b.halfBase
  const surface = (b.surface = world.surface(b.x, b.z))
  const props = surfaces[surface] || surfaces.dirt
  const off = b.spec.kind === 'tracked' || b.spec.kind === 'trail' || b.spec.kind === 'tractor'
  const wet = surface === 'water' && b.spec.kind === 'amphibious'
  b.mu =
    props[0] * (wetGrip[c.weather] || 1) * c.friction * (wet ? 1.95 : off && surface !== 'asphalt' ? 1.28 : 1)
  b.resistance = props[1] * (wet ? 0.19 : off ? 0.74 : 1)
  const rough = props[2] * (c.shield ? 0.2 : off ? 0.73 : 1),
    sink = props[3] * (off || wet ? 0.5 : 1)
  const p = b.contact
  for (let i = 0; i < 4; i++) {
    const X = i % 2 ? xb : -xb,
      Z = i > 1 ? zb : -zb
    const x = b.x + X * r + Z * s,
      z = b.z - X * s + Z * r
    const fine = sin(z * 4.73 + x * 0.84) * 0.57 + sin(x * 6.2 - z * 3.69) * 0.43
    p[i] = world.height(x, z) + rough * fine - sink
  }
  b.ground = (p[0] + p[1] + p[2] + p[3]) * 0.25
  b.bank = atan2(p[1] + p[3] - p[0] - p[2], 4 * xb)
  b.grade = atan2(p[1] + p[0] - p[3] - p[2], 4 * zb)
}
function initializeBody(b, x, z, yaw, world, c) {
  Object.assign(b, {
    x,
    z,
    yaw,
    y: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 0,
    lateral: 0,
    steer: 0,
    steerLeft: 0,
    steerRight: 0,
    wheelSpin: 0,
    ax: 0,
    az: 0,
    air: 0,
    bump: 0,
    rollRate: 0,
    pitchRate: 0,
    yawRate: 0,
    overturned: false,
    risk: 0,
    drift: 0,
    lastImpact: 0,
    roll: 0,
    pitch: 0,
    groundVelocity: 0,
  })
  for (const t of b.tanks) {
    t.reset()
    t.integrate()
  }
  massProperties(b, c)
  roadContact(b, world, c)
  b.y = b.prevGround = b.ground
  b.pitch = b.grade
  b.roll = b.bank
  b.suspension.fill(0)
}
function hurt(b, root, impact, c) {
  root.lastImpact = max(root.lastImpact, impact)
  if (impact > 4.5)
    root.damage = clamp(root.damage + (impact - 4.5) * 0.029 * c.damage * (c.protect ? 0.48 : 1))
}
// Independent heave, pitch and roll inertias with tire contact constraints.
// The inner tire lift threshold is reached as the resultant leaves the track.
function suspend(b, dt, c, root) {
  const g = max(0.5, c.gravity),
    s = b.spec,
    h = b.com.y,
    half = b.halfTrack
  const suspension = clamp(c.suspension, 0.35, 3),
    omega = 14 * sqrt(suspension / max(1, b.mass / b.baseMass))
  const balance = root.stabilized ? 0.16 : c.active ? 0.51 : 1
  const lateral = (b.ax / g + sin(b.bank)) * h - b.com.x
  const effective = lateral + h * sin(clamp(b.roll - b.bank, -1, 1))
  const support = half * (s.kind === 'trike' ? 0.78 : 1) * (root.stabilized ? 1.85 : c.active ? 1.21 : 1)
  const ratio = effective / max(0.2, support)
  b.risk = clamp(abs(ratio))
  const pitchTarget =
    (root.stabilized ? b.grade * 0.45 : b.grade) +
    (balance * clamp((((b.az * h) / g + b.com.z) * 0.104) / b.halfBase, -0.22, 0.22)) / suspension
  const rollTarget =
    (root.stabilized ? b.bank * 0.45 : b.bank) + (balance * clamp(ratio * 0.172, -0.32, 0.32)) / suspension
  const tilt = b.roll - b.bank,
    airborne = b.air > 0.04
  const lift = abs(ratio) > 1.02 + 0.34 * c.assist && abs(tilt) > 0.078 && b.air < 0.08
  if (abs(tilt) > 1.25 && !b.overturned) {
    b.overturned = true
    hurt(b, root, 6 + abs(b.rollRate) * 0.5, c)
  }
  if (b.overturned) {
    b.rollRate += (15 * (b.bank + sign(tilt) * PI * 0.948 - b.roll) - 5 * b.rollRate) * dt
  } else if (lift || abs(tilt) > 0.82) {
    const torque = clamp(((abs(ratio) - 0.92 + abs(tilt) * 0.95) * g) / max(0.35, h), 0.7, 16)
    b.rollRate += dt * (sign(abs(tilt) > 0.82 ? tilt : ratio) * torque - 1.7 * b.rollRate)
  } else if (!airborne) {
    b.rollRate += dt * ((rollTarget - b.roll) * omega * omega - 1.46 * omega * b.rollRate)
  } else b.rollRate *= exp(-1.7 * dt)
  b.roll += clamp(b.rollRate, -4, 4) * dt
  if (!airborne) b.pitchRate += dt * ((pitchTarget - b.pitch) * omega * omega - 1.51 * omega * b.pitchRate)
  else b.pitchRate += dt * (-0.65 - b.pitchRate)
  b.pitch = clamp(b.pitch + clamp(b.pitchRate, -3, 3) * dt, -1.19, 1.19)
  const load = clamp(b.cargo / b.baseMass, 0, 2.7)
  const compression = min(s.wheelRadius * 0.29, (((0.068 * load) / suspension) * g) / 9.81)
  const rollHeight = max(0, abs(sin(tilt)) * half - 0.15) + max(0, -cos(tilt)) * s.height
  const target = b.ground - compression + rollHeight
  const gd = clamp((b.ground - b.prevGround) / dt, -9, 9)
  b.groundVelocity += (gd - b.groundVelocity) * min(1, dt * 22)
  b.prevGround = b.ground
  const delta = target - b.y
  const limit = s.wheelRadius * 0.31
  const prev = b.vy
  const ay = clamp(omega * omega * delta + (b.groundVelocity - b.vy) * 1.35 * omega, -g, 55)
  b.vy += dt * ay
  b.y += dt * b.vy
  if (b.y < target - limit) {
    b.y = target - limit
    b.vy = max(b.vy, b.groundVelocity)
  }
  if (b.y - target > limit && ay < 0) b.air += dt
  else {
    if (b.air > 0.17) hurt(b, root, max(0, b.groundVelocity - prev), c)
    b.air = 0
  }
  const vertical = clamp((b.vy - prev) / dt, -20, 50)
  b.bump += (vertical - b.bump) * min(1, dt * 18)
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? half : -half,
      z = i > 1 ? b.halfBase : -b.halfBase
    b.suspension[i] = clamp(b.contact[i] - b.y - x * sin(b.roll) + z * sin(b.pitch), -limit, limit)
  }
}
function obstacle(b, world, root, c) {
  if (!world.collision) return
  const d = world.collision(b.x, b.z, b.spec.width * 0.47)
  if (!d) return
  const l = hypot(d.x, d.z)
  if (l < 1e-7) return
  const x = d.x / l,
    z = d.z / l
  b.x += d.x
  b.z += d.z
  const normal = b.vx * x + b.vz * z
  if (normal >= 0) return
  const impulse = -normal * 1.17
  b.vx += x * impulse
  b.vz += z * impulse
  b.ax += clamp(impulse * (x * cos(b.yaw) - z * sin(b.yaw)) * 4, -35, 35)
  b.az += clamp(-impulse * (x * sin(b.yaw) + z * cos(b.yaw)) * 4, -35, 35)
  hurt(b, root, -normal, c)
}

// Six-ratio hydraulic drive with torque falloff and an automatic clutch.
// Axle forces are limited both by available torque and by normal loading.
const ratios = [0.245, 0.393, 0.565, 0.73, 0.87, 1.03]
function powertrain(b, input, c, dt, traction, load) {
  const speed = b.speed,
    v = abs(speed),
    s = b.spec,
    gas = clamp(input.gas || 0, -1, 1)
  const reversing = gas < 0 && speed < 0.32
  const braking = (gas * speed < 0 && v > 0.32) || input.brake
  const top = s.topSpeed * (input.boost ? 1.22 : 1) * sqrt(c.drive)
  let gear = max(1, b.gear)
  if (reversing) gear = -1
  else if (v > top * ratios[gear - 1] * 0.96 && gear < 6) gear++
  else if (gear > 1 && v < top * ratios[gear - 2] * 0.78) gear--
  b.gear = gear
  const redline = s.mass > 2500 ? 3250 : 6100
  const range = gear < 0 ? min(9, top * 0.35) : top * ratios[gear - 1]
  const normalized = clamp(v / range, 0.27, 1.14)
  b.rpm += (redline * max(0.22, abs(gas) * 0.32, normalized) - b.rpm) * min(1, dt * 12)
  const wheel = s.wheelRadius,
    torque = ((s.power * 1000) / ((redline * 0.78 * PI) / 30)) * (1 - 0.81 * (normalized - 0.67) ** 2)
  const reduction = (((redline * PI) / 30) * wheel) / range
  const drive =
    ((torque * reduction) / wheel) *
    0.89 *
    c.engine *
    sqrt(c.drive) *
    (input.boost ? 1.56 : 1) *
    (1 - 0.3 * b.damage)
  const differential = s.kind === 'trail' || s.kind === 'tracked' ? 1 : 0.91
  const slipLimit = max(0.1, 1 - (1 - differential) * b.risk)
  const limit = s.kind === 'race' || s.kind === 'runner' ? 9.25 : s.trailers ? 11.5 : 6.95
  const available = min(
    drive,
    s.mass * limit * c.engine * (input.boost ? 1.45 : 1),
    traction * slipLimit * 0.79,
  )
  let thrust = gas * available * clamp((1.03 - normalized) * 12)
  if (gear < 0) thrust *= 0.68
  if (braking) {
    const force = min(
      (load * v) / dt,
      traction * (input.brake ? 1 : 0.93),
      c.brakes * (s.mass + (s.trailers ? 0.56 * (load - b.mass) : 0)) * (input.brake ? 14 : 11.7),
    )
    thrust = -sign(speed) * force * (input.brake ? 1 : abs(gas))
  } else if (!gas) {
    thrust = -sign(speed) * min((load * v) / dt, s.mass * 1.13, traction * 0.33)
  }
  b.braking = !!braking
  b.energy += max(0, thrust * speed) * dt
  return thrust
}
function drive(b, world, c, input, dt, trailers) {
  const s = sin(b.yaw),
    r = cos(b.yaw),
    spec = b.spec,
    g = max(c.gravity, 0.5)
  const u = (b.speed = -s * b.vx - r * b.vz),
    v = (b.lateral = r * b.vx - s * b.vz)
  const k = abs(u),
    base = b.halfBase * 2
  const steerLimit =
    atan((base * 1.79 * 9.81) / (k * k + base * 24)) * (1 - 0.13 * clamp((c.assist - 0.8) * 5))
  const steering = clamp(input.steer || 0, -1, 1)
  b.steer +=
    (steerLimit * steering - b.steer) *
    min(1, dt * (steering ? 9 : 13) * (1 - 0.24 * clamp((c.assist - 0.8) * 5)))
  const curvature = tan(b.steer) / base
  b.steerLeft = atan(tan(b.steer) / (1 + b.halfTrack * curvature))
  b.steerRight = atan(tan(b.steer) / (1 - b.halfTrack * curvature))
  let load = b.mass,
    downhill = -sin(b.grade) * g * b.mass,
    drag = b.resistance * b.mass * g
  let lateralTow = 0,
    loadReaction = b.forceZ
  for (const trailer of trailers) {
    const angle = wrap(b.yaw - trailer.yaw)
    load += trailer.mass
    downhill -= sin(trailer.grade) * g * trailer.mass
    drag += trailer.mass * g * (trailer.resistance + 0.21 * (1 - cos(angle)))
    lateralTow += sin(angle) * trailer.mass * g * 0.23 + trailer.forceX * 0.48
    loadReaction += trailer.forceZ * cos(angle)
  }
  b.totalMass = load
  const contact = b.overturned || b.air > 0.03 ? 0 : clamp(cos(b.grade) + (b.bump / g) * 0.24, 0.5, 1.46)
  // In low range the driven axle engages its chains / diff lock. Available
  // longitudinal traction improves on ice and mud. Fast cornering still slides.
  const lowRange = input.boost && k < 11 && b.mu < 0.68 && !input.brake && input.gas * u >= 0
  const chainGrip = lowRange ? 0.47 * (1 - clamp((k - 5) / 6)) : 0
  const mu = (b.mu + chainGrip) * contact
  const driveForce = powertrain(b, input, c, dt, load * g * mu, load)
  const wf = b.axleLoads[0],
    wr = b.axleLoads[1]
  const a = max(base * 0.14, b.halfBase + b.com.z),
    d = max(base * 0.14, b.halfBase - b.com.z)
  // Linear cornering stiffness near zero slip and friction circles at large
  // slip. The effective wheelbase changes as the water centre of mass moves.
  const frontSlip = (u * tan(b.steer) - v - a * b.yawRate) / max(3.2, k)
  const rearSlip = (d * b.yawRate - v) / max(3.2, k)
  const demand = abs(driveForce) / (load * g * max(mu, 0.01))
  const frontGrip = b.mu * contact * sqrt(max(0.23, 1 - demand * demand * 0.68))
  const rearGrip = b.mu * contact * sqrt(max(0.18, 1 - demand * demand * 0.82)) * (input.brake ? 0.67 : 1)
  const front = wf * frontGrip * tanh((frontSlip * 15) / max(0.28, b.mu))
  const rear = wr * rearGrip * tanh((rearSlip * 16) / max(0.28, b.mu))
  const wind = c.wind ? clamp(c.wind, -90, 90) - b.vx : 0
  const airX = 0.57 * spec.height * spec.length * wind * abs(wind)
  const cornering = (front + rear) * (0.85 + 0.15 * min(1, k / 4))
  let sideForce = (cornering + b.forceX + lateralTow + airX * r) / b.mass - g * sin(b.bank) * contact
  const inertia = (b.mass * (spec.length ** 2 + spec.width ** 2)) / 12
  const yawAcc = (a * front - d * rear - b.com.z * b.forceX - lateralTow * b.halfBase * 0.42) / inertia
  b.yawRate += clamp(yawAcc, -12, 12) * dt
  b.yawRate = clamp(b.yawRate * exp(-dt * (0.37 + c.assist * 0.39)), -1.69, 1.69)
  const airDrag = 0.41 * spec.width * spec.height * u * k
  const resist = sign(u) * min((load * k) / dt, drag * contact)
  let forwardForce =
    (driveForce - airDrag - resist - front * sin(b.steer) + loadReaction + downhill * contact - airX * s) /
    load
  if (b.overturned) {
    forwardForce = -u * 3.4
    sideForce = -v * 3.4
    b.yawRate *= exp(-dt * 4)
  }
  if (
    (input.brake || (!input.gas && abs(b.grade) < 0.16 && abs(b.bank) < 0.16)) &&
    k < 0.23 &&
    abs(v) < 0.36 &&
    contact
  ) {
    forwardForce = -u / dt
    sideForce = -v / dt
    b.yawRate *= exp(-dt * 17)
  }
  b.vx += dt * (r * sideForce - s * forwardForce)
  b.vz -= dt * (s * sideForce + r * forwardForce)
  b.yaw -= b.yawRate * dt
  b.x += b.vx * dt
  b.z += b.vz * dt
  b.wheelSpin += (u / spec.wheelRadius) * dt
  b.drift = atan2(v, max(1, k))
  b.ax += (sideForce - b.ax) * min(1, dt * 22)
  b.az += (forwardForce - b.az) * min(1, dt * 22)
  obstacle(b, world, b, c)
  roadContact(b, world, c)
  suspend(b, dt, c, b)
}
function tow(b, parent, world, c, dt, root) {
  const rear = parent.spec.length * 0.5,
    drawbar = b.spec.length * 0.5 + 0.65
  const hx = parent.x + sin(parent.yaw) * rear,
    hz = parent.z + cos(parent.yaw) * rear
  const prevX = b.x,
    prevZ = b.z
  const s = sin(b.yaw),
    r = cos(b.yaw)
  const hitchSide = ((hx - b.x - s * drawbar) * r - (hz - b.z - r * drawbar) * s) / dt
  const arm = drawbar + b.spec.length * 0.16
  const trailGrip = clamp(b.mu, 0.22, 1.7)
  // The hitch is a hard positional constraint. Slip at the axle produces a
  // restoring yaw torque, allowing sway under braking and reverse jackknifes.
  const target = clamp(hitchSide / arm, -2.85, 2.85)
  const torque = (target - b.yawRate) * trailGrip * 11 - (b.forceX * 1.6) / (b.mass * arm)
  b.yawRate = clamp(b.yawRate + torque * dt, -2.4, 2.4)
  b.yaw = parent.yaw + clamp(wrap(b.yaw - b.yawRate * dt - parent.yaw), -1.46, 1.46)
  b.articulation = wrap(b.yaw - parent.yaw)
  b.x = hx - sin(b.yaw) * drawbar
  b.z = hz - cos(b.yaw) * drawbar
  const vx = (b.x - prevX) / dt,
    vz = (b.z - prevZ) / dt
  const ax = (vx - b.vx) / dt,
    az = (vz - b.vz) / dt
  b.ax += (clamp(ax * r - az * s, -20, 20) - b.ax) * min(1, dt * 17)
  b.az += (clamp(-ax * s - az * r, -20, 20) - b.az) * min(1, dt * 17)
  b.vx = vx
  b.vz = vz
  b.speed = -vx * s - vz * r
  b.lateral = vx * r - vz * s
  b.wheelSpin += (b.speed / b.spec.wheelRadius) * dt
  roadContact(b, world, c)
  suspend(b, dt, c, root)
  if (abs(b.articulation) > 1.41 && abs(b.speed) > 1) {
    root.vx *= exp(-dt)
    root.vz *= exp(-dt)
  }
}

const rainfall = { rain: 6, 'heavy rain': 27, thunderstorm: 55 } // mm/hour = L/m²/hour
const bodyFrame = [
  'x',
  'y',
  'z',
  'yaw',
  'pitch',
  'roll',
  'wheelSpin',
  'steer',
  'steerLeft',
  'steerRight',
  'speed',
  'ax',
  'az',
  'risk',
  'vx',
  'vy',
  'vz',
  'air',
  'bump',
]
const tankFrame = ['volume', 'sloshX', 'sloshZ', 'heave', 'cross', 'dx', 'dz', 'activity']
const vehicleFrame = [
  'spilled',
  'leaked',
  'damage',
  'energy',
  'rpm',
  'gear',
  'rain',
  'slosh',
  'sloshVelocity',
  'tilt',
]
export class Physics {
  constructor(world, config = {}) {
    this.config = makeConfig(config.vehicle, config)
    this.world = world
    const c = this.config
    chassis(this, c.spec, c)
    this.trailers = []
    for (let i = 0; i < c.spec.trailers; i++) {
      const trailer = { config: c }
      chassis(trailer, trailerSpec(c.spec), c)
      this.trailers.push(trailer)
    }
    this.bodies = [this, ...this.trailers]
    this.containers = this.bodies.flatMap((b) => b.tanks)
    this.capacity = this.containers.reduce((a, t) => a + t.capacity, 0)
    this.spilled = this.leaked = this.damage = this.rain = this.energy = 0
    this.reset(0, 0, 0)
  }
  get water() {
    let sum = 0
    for (const t of this.containers) sum += t.volume
    return sum
  }
  reset(x, z, yaw = 0) {
    initializeBody(this, x, z, yaw, this.world, this.config)
    this.rpm = 970
    this.gear = 1
    this.braking = false
    this.stabilized = false
    this.slosh = this.sloshVelocity = this.tilt = this.lastImpact = 0
    let parent = this
    for (const b of this.trailers) {
      let d = (parent.spec.length + b.spec.length) * 0.5 + 0.65
      initializeBody(b, parent.x + d * sin(yaw), parent.z + d * cos(yaw), yaw, this.world, this.config)
      b.articulation = 0
      parent = b
    }
    this.totalMass = this.bodies.reduce((a, b) => a + b.mass, 0)
  }
  transfer(liters) {
    if (!Number.isFinite(liters) || liters === 0) return 0
    const n = this.water
    const available = liters > 0 ? this.capacity - n : n
    if (available < 1e-9) return 0
    const ratio = clamp(abs(liters) / available)
    let moved = 0
    for (const t of this.containers) {
      const original = t.volume
      t.volume = clamp(original + ratio * (liters > 0 ? t.capacity - original : -original), 0, t.capacity)
      moved += t.volume - original
      if (t.volume === 0 || (t.fill >= 0.99999 && t.lid)) t.reset()
      t.integrate()
    }
    for (const b of this.bodies) massProperties(b, this.config)
    this.totalMass = this.bodies.reduce((a, b) => a + b.mass, 0)
    return moved
  }
  impact(speedMS, lateralSign = 1) {
    this.lastImpact = max(this.lastImpact, abs(speedMS))
    this.ax += clamp(lateralSign * speedMS * 3, -42, 42)
    this.az -= clamp(speedMS * 2, -29, 29)
    for (const b of this.bodies) {
      b.rollRate += clamp(lateralSign * speedMS * 0.09, -1.9, 1.9)
      for (const t of b.tanks)
        if (t.volume > 0 && !this.config.lock) {
          const velocity = (clamp(speedMS, 0, 18) * this.config.slosh) / (1 + t.bx + t.bz)
          t.dx -= velocity * 0.35 * lateralSign
          t.dh += velocity * 0.31
          t.dz -= velocity * 0.32
        }
    }
  }
  step(dt, input = {}) {
    const c = this.config,
      world = this.world
    this.lastImpact = max(0, this.lastImpact - 25 * dt)
    this.stabilized = !!(
      c.legs &&
      input.brake &&
      hypot(this.vx, this.vz) < 0.3 &&
      !this.overturned &&
      !this.air
    )
    this.slosh = this.sloshVelocity = this.tilt = 0
    const rain = ((rainfall[c.weather] || 0) * dt) / 3600
    for (const b of this.bodies) {
      for (const tank of b.tanks) {
        if (rain && !tank.lid) {
          const q = min(
            tank.capacity - tank.volume,
            rain * tank.w * tank.l * (tank.round ? PI * 0.25 : 1) * max(0, cos(b.pitch) * cos(b.roll)),
          )
          tank.volume += q
          this.rain += q
        }
        tank.step(dt, b, c, this)
        this.slosh = max(this.slosh, tank.activity)
        this.sloshVelocity = max(this.sloshVelocity, hypot(tank.dx, tank.dz))
        this.tilt = max(this.tilt, atan(hypot(tank.sloshX / tank.w, tank.sloshZ / tank.l) * 2 * tank.h))
      }
      massProperties(b, c)
    }
    drive(this, world, c, input, dt, this.trailers)
    let parent = this
    for (const trailer of this.trailers) {
      tow(trailer, parent, world, c, dt, this)
      parent = trailer
      this.risk = max(this.risk, trailer.risk)
    }
  }
  // Compact, render-only replay frames. These do not replace the solver's
  // runtime state and deliberately omit controls and drivetrain history.
  snapshot() {
    const a = []
    for (const k of vehicleFrame) a.push(this[k])
    for (const b of this.bodies) {
      for (const k of bodyFrame) a.push(b[k])
      a.push(...b.suspension)
      for (const t of b.tanks) for (const k of tankFrame) a.push(t[k])
    }
    return a
  }
  restore(frame) {
    let i = 0
    for (const k of vehicleFrame) this[k] = frame[i++]
    this.totalMass = 0
    for (const b of this.bodies) {
      for (const k of bodyFrame) b[k] = frame[i++]
      for (let j = 0; j < 4; j++) b.suspension[j] = frame[i++]
      for (const t of b.tanks) {
        for (const k of tankFrame) t[k] = frame[i++]
        t.integrate()
      }
      massProperties(b, this.config)
      this.totalMass += b.mass
    }
  }
}
