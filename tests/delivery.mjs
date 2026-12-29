// Headless gameplay tests using the production road, contact, vehicle and
// session logic. Rendering and decoration colliders are covered by world.mjs.
// Tests marked "checkpoint" reposition the vehicle, never its cargo or pumps.
import assert from 'node:assert/strict'
import { World } from '../src/world.js'
import { Session, build } from '../src/session.js'
import { newSlot, modes, clamp } from '../src/catalog.js'

const dt = 1 / 120,
  parked = { gas: 0, steer: 0, brake: true }
function approx(x, y, epsilon = 0.00001) {
  assert.ok(Math.abs(x - y) < epsilon, `${x} != ${y}`)
}
function game(mode, opts = {}) {
  const s = { ...newSlot(), mode, ...opts }
  // Use the same seeded mathematical terrain as the first mountain region.
  const world = Object.assign(Object.create(World.prototype), {
    mode,
    region: 0,
    seed: s.seed,
    trial: s.trial,
    type: 'fir',
    weather: s.weather,
    climate: [0, 0, 0, 'fir', 1, 26, 12],
    legs: new Map(),
    chunks: new Map(),
  })
  return new Session(world, s, build(s))
}
function verify(g) {
  const p = g.p
  approx(g.loaded, g.delivered + p.water + p.spilled + p.leaked)
  for (const v of g.cars) {
    assert(v.snapshot().every(Number.isFinite))
    assert(v.water >= 0 && v.water <= v.capacity + 1e-7)
  }
  for (const a of g.stations.values()) assert(a.volume >= -1e-7 && a.volume <= a.capacity + 1e-7)
  for (const b of g.ai) assert([b.score, b.delivered, b.leg].every(Number.isFinite))
  assert(g.snapshots.length > 0 && g.snapshots.length <= 3601)
  for (const frame of g.snapshots) assert(frame.v.every((data) => data.every(Number.isFinite)))
  if (g.result) assert([g.result.score, g.result.retention, g.result.time].every(Number.isFinite))
}
function wait(g, seconds, until = () => false, input = parked) {
  for (let i = 0; i < seconds / dt && !g.result && !until(); i++) g.step(dt, input)
}
function checkpoint(g, s) {
  const p = g.world.road(s)
  g.p.reset(p.x, p.z, p.yaw)
}
function service(g, s = g.destination) {
  const a = g.station(s),
    before = a.volume,
    water = g.p.water
  assert.equal(g.nearest(), a, 'outlet must reach the correct station')
  g.connect()
  assert.equal(g.link, a)
  g.pump()
  assert(g.pumping)
  g.step(dt, parked)
  assert(Math.abs(a.volume - before) > 0 && Math.abs(a.volume - before) < g.p.capacity * 0.1)
  if (a.source) assert(g.p.water > water)
  else assert(g.p.water < water)
  wait(g, 14, () => !g.link)
  assert(!g.link || g.result, 'pump must complete')
  verify(g)
}
function drive(g, target, pace = 12) {
  // Follow the road by steering and throttle inputs, without changing state.
  const p = g.p,
    limit = (target + p.z) / 4 + 15
  for (let i = 0; i < limit / dt && !g.result; i++) {
    const rem = target + p.z,
      look = 6 + Math.abs(p.speed) * 0.7
    const to = g.world.road(Math.min(target, -p.z + look))
    const a = Math.atan2(to.x - p.x, p.z - to.z) + p.yaw
    const aim = Math.atan2(Math.sin(a), Math.cos(a))
    const gas = clamp((Math.min(pace, Math.sqrt(Math.max(0, rem - 2) * 7)) - p.speed) * 0.48, -1, 1)
    g.step(dt, { gas, steer: clamp(aim * 1.8, -1, 1), brake: rem < 5 })
    if (rem < 5 && Math.abs(p.speed) < 0.18) break
  }
  assert(Math.abs(target + p.z) < 10, `missed ${target}m in mode ${g.m} at ${-p.z}m`)
  verify(g)
}

const cases = [
  (g) => {
    service(g, 0)
    assert(g.loaded > g.initial)
    drive(g, 220)
    service(g)
    assert(g.result.ok && g.result.credits > 0 && g.p.spilled > 0)
    approx(g.station(220).volume, g.delivered)
  },
  (g) => {
    // Run a complete race for all rivals. Park the player clear, then
    // service the destination after the field finishes.
    checkpoint(g, -55)
    wait(g, 140, () => g.ai.every((b) => b.done))
    for (const b of g.ai) {
      assert(b.done > 0 && b.delivered > 0 && b.score >= b.done)
      approx(b.v.water + b.v.spilled + b.v.leaked + b.delivered, g.initial)
    }
    checkpoint(g, 660)
    service(g)
    const adjusted = g.result.time + 80 * (1 - g.result.retention)
    assert(g.result.ok)
    assert.equal(g.result.rank, 1 + g.ai.filter((b) => b.score < adjusted).length)
  },
  (g) => {
    assert(!g.nearest())
    assert(g.blocks.length > 0)
    const x = g.blocks[0].x
    wait(g, 0.5)
    assert.notEqual(g.blocks[0].x, x)
    drive(g, 440, 10)
    service(g)
    assert(g.result.ok && g.delivered >= 0.7 * g.initial)
  },
  (g) => {
    drive(g, 440, 8)
    assert(g.stunts > 0)
    service(g)
    assert(g.result.ok && g.delivered >= 0.25 * g.initial)
  },
  (g) => {
    for (const s of [220, 440, 660]) {
      assert.equal(g.destination, s)
      checkpoint(g, s)
      service(g)
    }
    assert(g.result.ok && g.delivered >= g.required - 0.01 && g.result.rank === 1)
    const against = game(4)
    checkpoint(against, -55)
    wait(against, 195)
    verify(against)
    assert(!against.result.ok && against.ai.some((b) => b.delivered >= against.required))
  },
  (g) => {
    for (const s of [220, 440, 660]) {
      drive(g, s, 12)
      service(g)
      assert(g.station(s).volume >= g.required / 3 - 0.01)
    }
    assert(g.result.ok && g.elapsed < g.limit)
    const late = game(5)
    wait(late, 152)
    assert.equal(late.result.ok, false)
  },
  (g) => {
    assert.equal(g.destination, 2200)
    assert(!g.available(4) && g.available(5) && !g.available(6))
    checkpoint(g, 1100)
    service(g, 1100)
    checkpoint(g, 1980)
    drive(g, 2200)
    service(g)
    assert(g.result.ok)
  },
  (g) => {
    assert.equal(g.ai.length, 3)
    wait(g, 78, () => false, { gas: 0.55, steer: 0.55 })
    assert(g.result && g.t >= 75 && g.t < 75.1)
    assert.equal(g.result.rank, 1 + g.ai.filter((b) => b.v.water > g.p.water).length)
  },
  (g) => {
    wait(g, 30, () => false, { gas: 1, steer: 0 })
    assert(g.result.ok && g.result.braking > 1 && g.result.braking < 95)
    assert(Math.abs(g.p.speed) < 0.16)
  },
  (g) => {
    for (let i = 1; i <= 12; i++) {
      const a = g.target
      assert.equal(a.source, i % 2 === 0)
      checkpoint(g, a.s)
      service(g)
      assert.equal(g.leg, i + 1)
    }
    assert(!g.result && g.destination === 13 * 220)
  },
  (g) => {
    wait(g, 1)
    assert(g.p.rain > 0)
    g.p.damage = 0.8
    wait(g, 1)
    assert(g.p.leaked > 0)
    g.repair()
    assert.equal(g.p.damage, 0)
    g.pick = 4
    g.use()
    assert(g.loaded > g.initial + g.p.rain)
    const water = g.p.water
    g.recover()
    approx(g.p.water, water)
    checkpoint(g, 220)
    service(g)
    assert(!g.result)
    const copy = game(10)
    copy.p.restore(g.film().frames.at(-1).v[0])
    approx(copy.p.water, g.snapshots.at(-1).w)
  },
]
assert.equal(cases.length, modes.length)
for (const [mode, test] of cases.entries()) {
  const s =
    mode === 10
      ? { weather: 'rain', power: true, physics: { fill: 0.5 } }
      : [2, 5].includes(mode)
        ? { builds: { 0: { lid: true } } }
        : {}
  const g = game(mode, s)
  try {
    test(g)
    verify(g)
    console.log('PASS', modes[mode][0], g.t.toFixed(1) + ' s', g.delivered.toFixed(1) + ' L delivered')
  } catch (e) {
    console.error('FAIL', modes[mode][0], e)
    process.exitCode = 1
  }
}

// Balancing a trailer cannot create or discard cargo.
{
  const g = game(10, { vehicle: 14, builds: { 14: { shape: 'split', cells: 3 } } })
  const tanks = g.p.containers,
    first = tanks[0].volume,
    water = g.p.water
  assert.equal(tanks.length, 6)
  g.balance(0, 5)
  wait(g, 4, () => !g.balancing)
  assert.ok(g.moved > 0 && first > tanks[0].volume)
  approx(tanks[5].fill, 1)
  approx(g.p.water, water)
  verify(g)
}
// A clean but slightly later rival can beat a player with a high loss.
{
  const g = game(1)
  checkpoint(g, -55)
  wait(g, 42)
  checkpoint(g, 660)
  g.p.spilled = -g.p.transfer(-g.p.water * 0.65)
  service(g)
  assert.ok(g.result.ok && g.result.rank > 1)
  assert.ok(
    g.ai.some((b) => b.done > g.result.time && b.score < g.result.time + 80 * (1 - g.result.retention)),
  )
}
{
  const g = game(10, { builds: { 0: { tray: true } } })
  g.p.spilled = -g.p.transfer(-8)
  wait(g, 1)
  assert(g.reclaimed > 0)
  approx(g.loaded, g.p.water + g.p.spilled - g.reclaimed + g.p.leaked)
}
console.log('PASS compartment transfer, adjusted racing times and spill recovery')
