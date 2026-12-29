// Optional deterministic regression suite. Run with Node 22+.
// The game itself uses the browser only.
import assert from 'node:assert/strict'
import { Physics, vehicles, shapes, baffles, makeConfig } from '../src/physics.js'
const road = { height: () => 0, surface: () => 'asphalt' }
const approx = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, `${a} != ${b}`)
function run(p, n, input) {
  for (let i = 0; i < n; i++) p.step(1 / 120, input)
  assert(p.snapshot().every(Number.isFinite))
}
const load = (c = {}) => new Physics(road, makeConfig(c.vehicle || 0, c))
assert.equal(vehicles.length, 15)
for (let i = 0; i < vehicles.length; i++) {
  let p = load({ vehicle: i, fill: 0 })
  const dry = p.totalMass
  approx(p.capacity, vehicles[i].capacity)
  approx(p.transfer(Infinity), 0)
  approx(p.transfer(p.capacity * 2), p.capacity)
  approx(p.totalMass - dry, p.capacity)
  approx(p.transfer(-p.capacity * 2), -p.capacity)
  approx(p.water, 0)
  approx(p.totalMass, dry)
}
// Include every chassis, shape, insert, and fluid level of detail. Verify
// book volume against *both* independent counters and actual spill events.
for (let i = 0; i < vehicles.length; i++) {
  const c = {
    vehicle: i,
    shape: shapes[i % shapes.length],
    baffle: baffles[i % baffles.length],
    cells: 4,
    weather: 'heavy rain',
    fluid: i % 3,
    fill: 0.92,
    density: 1.015,
  }
  const p = load(c),
    start = p.water
  let emitted = 0
  p.onSpill = (e) => {
    assert([e.x, e.y, e.z, e.vx, e.vy, e.vz, e.liters].every(Number.isFinite))
    assert(e.liters > 0)
    emitted += e.liters
  }
  run(p, 180, { gas: 1 })
  p.impact(8)
  run(p, 130, { gas: 0.3, steer: 0.62 })
  p.damage = 0.81
  run(p, 120, { brake: true })
  assert(p.leaked > 0)
  approx(emitted, p.spilled + p.leaked)
  approx(p.water + emitted, start + p.rain)
  const frame = p.snapshot(),
    v = load(c)
  v.restore(frame)
  assert.deepEqual(v.snapshot(), frame)
  const remaining = p.water,
    damage = p.damage
  p.reset(10, 10, 1)
  approx(p.water, remaining)
  approx(p.damage, damage)
  approx(p.transfer(-1e9), -remaining)
  approx(p.water, 0)
}
// With a sealed full tank all liquid moves as rigid load. A half tank
// resonates, shifts its centre of mass, then settles under the brakes.
const empty = load({ vehicle: 3, fill: 0, lid: true }),
  half = load({ vehicle: 3, fill: 0.5, lid: true }),
  full = load({ vehicle: 3, fill: 1, lid: true })
for (const p of [empty, half, full]) run(p, 110, { gas: 1 })
assert(empty.speed > half.speed && half.speed > full.speed)
assert(half.slosh > 0.06)
approx(full.slosh, 0)
assert(half.liquidCom.z > half.containers[0].z)
assert(full.suspension[3] > empty.suspension[3])
run(half, 1800, { brake: true })
assert(half.sloshVelocity < 0.02)
function brakeDistance(p) {
  p.reset(0, 0, 0)
  p.vz = -12
  run(p, 360, { brake: true })
  return -p.z
}
assert(brakeDistance(full) > brakeDistance(empty))
const open = load(),
  divided = load({ baffle: 'double' }),
  sealed = load({ lid: true })
for (const p of [open, divided, sealed]) run(p, 180, { gas: 1 })
assert(open.spilled > divided.spilled)
approx(sealed.spilled, 0)
const rig = load({ vehicle: 14, lid: true })
run(rig, 300, { gas: 1 })
run(rig, 160, { gas: 0.33, steer: 0.47 })
assert(Math.abs(rig.trailers[0].articulation) > 0.004)
for (let i = 1; i < rig.bodies.length; i++) {
  const a = rig.bodies[i - 1],
    b = rig.bodies[i]
  const hitchX = a.x + Math.sin(a.yaw) * a.spec.length * 0.5
  const hitchZ = a.z + Math.cos(a.yaw) * a.spec.length * 0.5
  approx(Math.hypot(b.x - hitchX, b.z - hitchZ), b.spec.length * 0.5 + 0.65)
}
const high = load({ vehicle: 2, height: 2, raise: 0.6, shape: 'tower', assist: 0, lid: true })
run(high, 670, { gas: 1 })
run(high, 480, { gas: 0.77, steer: 1 })
assert(high.overturned)
const icy = new Physics({ ...road, surface: () => 'ice' }, { vehicle: 3, fill: 0, lid: true })
assert(brakeDistance(icy) > brakeDistance(empty))
// Weather adds measured rainwater only through an open lid. Stabilizer
// legs deploy only when parked and reduce roll on a sloped loading pad.
const bank = { ...road, height: (x) => x * 0.12 }
const plain = new Physics(bank, { fill: 0.24, weather: 'heavy rain' })
const stable = new Physics(bank, { fill: 0.24, weather: 'heavy rain', legs: true })
const closed = new Physics(bank, { fill: 0.24, weather: 'heavy rain', lid: true })
for (const p of [plain, stable, closed]) run(p, 350, { brake: true })
assert(plain.rain > 0 && stable.rain > 0 && closed.rain === 0)
assert(stable.stabilized && Math.abs(stable.roll) < Math.abs(plain.roll))
run(stable, 16, { gas: 1 })
assert(!stable.stabilized)
// The same inputs at a fixed step must reproduce the same motion and ledger.
const first = load({ shape: 'split', fluid: 2, cells: 4 }),
  again = load({ shape: 'split', fluid: 2, cells: 4 })
for (const p of [first, again]) {
  run(p, 320, { gas: 0.67 })
  run(p, 74, { steer: 0.34 })
  run(p, 230, { brake: true })
}
assert.deepEqual(first.snapshot(), again.snapshot())
console.log(
  'PASS • capacity, mass, transfers, impacts, rain, leaks, recovery, snapshots, slosh, baffles, braking, hitch constraints, rollover, grip, leveling and repeatability',
)
