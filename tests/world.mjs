// Optional development test. Exercises generated road geometry and colliders
// in Node, with no rasterization or graphics driver. Not required to play.
import assert from 'node:assert/strict'
import { World } from '../src/world.js'
import { Scene } from '../vendor/three.module.min.js'

globalThis.document = {
  createElement() {
    const context = {
      canvas: {},
      createImageData(w, h) {
        return { data: new Uint8ClampedArray(w * h * 4) }
      },
      putImageData() {},
      fillRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      fillText() {},
    }
    return {
      getContext() {
        return context
      },
    }
  },
}
const scene = new Scene()
function world(mode, region = 0, trial = 0) {
  return new World(scene, { seed: 42, quality: 0, region, trial, mode })
}
for (let region = 0; region < 14; region++) {
  const w = world(0, region)
  for (let s = 0; s <= 660; s += 0.5) {
    const main = w.road(s),
      trail = w.shortcut(s)
    if (s % 55 === 0) w.update(main.x, main.z, s, 1 / 60)
    for (const p of [main, trail]) {
      assert.ok([p.x, p.y, p.z, p.yaw].every(Number.isFinite))
      assert.equal(w.collision(p.x, p.z, 1.8), null, `Blocked centerline at region ${region}, s=${s}`)
    }
    if (s % 220 === 0) {
      assert.equal(main.y, w.height(main.x + 6.5, main.z))
      assert.equal(main.y, w.height(main.x - 6.5, main.z))
    }
  }
  w.group.traverse((obj) => {
    if (!obj.geometry) return
    obj.geometry.computeBoundingSphere()
    assert.ok(Number.isFinite(obj.geometry.boundingSphere.radius))
  })
  w.dispose()
  assert.equal(scene.children.length, 0)
}
const arena = world(7)
for (let x = -52; x <= 52; x++)
  for (let z = -52; z <= 52; z++) {
    if (Math.hypot(x, z) >= 52) continue
    assert.equal(arena.collision(x, z, 1.8), null)
    assert.equal(arena.height(x, z), 0)
  }
arena.dispose()
for (let trial = 0; trial < 5; trial++) {
  const w = world(8, 0, trial)
  if (trial <= 1) assert.equal(w.height(0, -150), 0)
  if (trial === 2) assert.equal(w.height(0, -120), 14)
  if (trial === 3) assert.ok(w.height(1, -120) - w.height(-1, -120) > 0.5)
  if (trial === 4) assert.ok(Math.abs(w.height(0, -100) - w.height(0, -101)) > 0.01)
  w.dispose()
}
console.log('14 regional routes and shortcuts, arena, streamed geometry and five trial profiles passed.')
