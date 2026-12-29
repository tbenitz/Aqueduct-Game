import * as T from '../vendor/three.module.min.js'
import { Batch, pi, TAU, palette, V } from './coachwork.js'
const { black, dark, tire, tread, slate, steel, chrome, white, red, amber, brass, blue } = palette
const { abs, sin, cos, max, min, sqrt } = Math
const signs = [-1, 1]

const temp = new T.Object3D()
function tireGeometry(r, width, kind, color, low) {
  const g = new Batch(),
    tractor = kind === 'tractor',
    track = kind === 'tracked',
    sport = kind === 'race' || kind === 'runner' || kind === 'cart',
    n = low ? 12 : tractor ? 16 : 24
  const a = sport ? 0.64 : track ? 0.71 : 0.495,
    outer = sport ? 0.972 : tractor ? 0.87 : 0.916,
    b = width * 0.5
  const outline = [
    [a, -0.9],
    [a + 0.15, -1],
    [outer - 0.071, -0.955],
    [outer, -0.75],
    [outer, 0.75],
    [outer - 0.071, 0.955],
    [a + 0.15, 1],
    [a, 0.9],
    [a, -0.9],
  ]
  const sidewall = new T.LatheGeometry(
    outline.map(([x, y]) => new T.Vector2(x * r, y * b)),
    low ? 14 : 28,
  )
  g.add(sidewall, tire, 0, 0, 0, 1, 1, 1, [0, 0, pi / 2])
  sidewall.dispose()
  if (!track && !low) {
    for (let i = 0; i < n; i++)
      for (let s of signs) {
        const ang = (i * TAU) / n + s * 0.036,
          h = r * (1 - outer + 0.015)
        g.b(
          tread,
          s * width * 0.248,
          (r - h * 0.5) * cos(ang),
          (r - h * 0.5) * sin(ang),
          width * 0.486,
          h,
          ((r * TAU) / n) * (sport ? 0.77 : 0.63),
          0,
          ang,
          s * (tractor ? 0.54 : 0.165),
        )
      }
    for (let s of signs) g.ring(tread, s * b * 0.98, 0, 0, r * (a + 0.091), r * 0.015, 'x', 24)
  }
  g.cyl(slate, 0, 0, 0, r * a, width * 0.93, 'x', n)
  for (let s of signs) {
    const plane = b * s
    g.cyl(black, plane * 0.953, 0, 0, r * a * 0.86, r * 0.06, 'x', n)
    g.ring(chrome, plane * 0.98, 0, 0, r * a * 0.95, 0.032 * r, 'x', n)
    if (!low) {
      const spokes = sport ? 7 : 6
      for (let i = 0; i < spokes; i++) {
        const ang = (i * TAU) / spokes
        g.b(
          tractor ? color : steel,
          plane,
          r * a * 0.56 * cos(ang),
          r * a * 0.56 * sin(ang),
          r * 0.063,
          r * a * 0.72,
          r * (sport ? 0.12 : 0.15),
          0,
          ang,
        )
        g.cyl(chrome, plane * 1.17, r * 0.167 * cos(ang), r * 0.167 * sin(ang), 0.026 * r, r * 0.063, 'x', 6)
      }
    }
    g.cyl(tractor ? color : slate, plane * 1.076, 0, 0, r * 0.235, r * 0.09, 'x', 12)
    g.cyl(track ? amber : steel, plane * 1.152, 0, 0, r * 0.127, r * 0.095, 'x', 8)
    g.cyl(black, plane * 1.245, 0, 0, r * 0.073, r * 0.056, 'x', 8)
  }
  return g
}
export function wheels(parent, b, sim, mat, c, low) {
  const { kind, width: w, length: l, wheelRadius: r, axleZ } = sim.spec
  const trailer = kind === 'trailer',
    track = kind === 'tracked',
    trike = kind === 'trike',
    tractor = kind === 'tractor'
  const paint = c.paint || '#ff681a'
  const tireWidth = r * (track ? 1.17 : tractor ? 0.94 : kind === 'race' ? 0.89 : 0.745)
  const dx = (w * 0.5 - tireWidth * 0.47) * (c.track || 1)
  const chassis = r * 1.45
  const items = []
  for (let side of signs) {
    const xx = dx * side
    if (track) {
      // Wrap the two idlers and six road wheels with rubber belts and grousers.
      const d = axleZ[1] - axleZ[0]
      const links = low ? 12 : 27
      for (let j = 0; j <= 6; j++)
        items.push({
          x: xx,
          z: axleZ[0] + (j * d) / 6,
          side,
          front: false,
          t: j / 6,
          scale: j > 0 && j < 6 ? 0.72 : 0.9,
        })
      b.b(slate, xx, r, 0, tireWidth * 0.59, 1.78 * r, d)
      for (let j = 0; j < links; j++)
        for (let k of signs) {
          b.b(
            tread,
            xx,
            r + k * 0.9 * r,
            axleZ[0] + ((j + 0.5) * d) / links,
            tireWidth * 1.12,
            r * 0.18,
            (d / links) * 0.86,
          )
        }
      for (let j = 0; j <= 10; j++)
        for (let k of signs) {
          let angle = (j * pi) / 10
          b.b(
            tread,
            xx,
            r + cos(angle) * r * 0.91,
            axleZ[k < 0 ? 0 : 1] + sin(angle) * r * 0.91 * k,
            tireWidth * 1.12,
            r * 0.18,
            0.25 * r,
            0,
            k * angle,
          )
        }
      b.b(paint, xx, 2.05 * r, 0, tireWidth * 1.16, 0.25 * r, d + r * 1.92, 0.07 * r)
      continue
    }
    for (let i = 0; i < axleZ.length; i++) {
      const z = axleZ[i],
        front = !trailer && i === 0
      if (front && trike && side === 1) continue
      const x = front && trike ? 0 : xx
      const scale = tractor && front ? 0.695 : 1
      items.push({ x, z, side, front, t: axleZ.length === 1 ? 0.5 : i / (axleZ.length - 1), scale })
      if (!low && !(trike && front)) {
        const aa = side * dx * 0.59,
          bb = side * dx * 0.74
        b.rod(steel, r * 0.068, [aa, chassis, r * 0.25 + z], [bb, r * 0.87, z])
        b.rod(slate, r * 0.096, [aa, chassis, r * 0.25 + z], [(aa + bb) * 0.5, r * 1.18, z + r * 0.13])
        for (let j = 0; j < 6; j++)
          b.ring(
            c.active ? amber : red,
            aa + ((bb - aa) * j) / 6,
            r * (1.51 - j * 0.094),
            z + r * (0.27 - 0.041 * j),
            r * 0.139,
            r * 0.027,
            'y',
            9,
          )
        for (let k of signs)
          b.rod(slate, r * 0.055, [side * dx * 0.27, r * 0.895, z + k * r * 0.48], [bb, r * 0.85, z])
      }
      if (!trike || !front) {
        const fw = tireWidth * 1.13
        const r0 = scale * r
        const base = 2.075 * r0
        const fender = kind === 'runner' || kind === 'race' || kind === 'van' || tractor ? paint : slate
        // Separate flares rather than opaque wheel arches hide less of the springs.
        b.b(fender, x, base, z, fw, r * 0.136, r0 * 1.23, r * 0.047)
        for (let k of signs) {
          if (i + k >= 0 && i + k < axleZ.length && abs(z - axleZ[i + k]) < 2.24 * r) {
            let other = axleZ[i + k]
            b.b(fender, x, base, (z + other) * 0.5, fw, r * 0.125, abs(other - z) - r * 1.15)
          } else b.b(fender, x, base - r0 * 0.25, z + r0 * 0.827 * k, fw, r * 0.137, r0 * 0.766, 0, 0.752 * k)
        }
        if (i === axleZ.length - 1) {
          b.b(tread, x, r * 1.06, z + r * 1.11, tireWidth * 1.06, r * 1.22, r * 0.075, 0, 0.091)
          b.b(steel, x, r * 0.53, z + r * 1.201, tireWidth * 0.92, r * 0.054, r * 0.027)
        }
      }
    }
  }
  for (let z of axleZ) {
    b.cyl(
      black,
      0,
      (tractor && z < 0 ? 0.695 : 1) * r,
      z,
      0.119 * r,
      trike && z < 0 ? r * 0.86 : dx * 1.97,
      'x',
      8,
    )
    b.e(slate, 0, r, z, 0.56 * r, 0.49 * r, 0.51 * r)
  }
  b.cyl(slate, 0, r * 0.97, 0, r * 0.085, l * 0.7, 'z', 8)
  const part = tireGeometry(r, tireWidth, kind, paint, low)
  const source = part.mesh(parent, mat)
  parent.remove(source)
  const mesh = new T.InstancedMesh(source.geometry, mat, items.length)
  mesh.castShadow = !low
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  return (spin, steerLeft, steerRight) => {
    const s = sim.suspension || [0, 0, 0, 0]
    for (let i = 0; i < items.length; i++) {
      const k = items[i],
        a = k.side < 0 ? 0 : 1
      const y = (1 - k.t) * (s[a] || 0) + k.t * (s[a + 2] || 0) + r * k.scale
      temp.position.set(k.x, y, k.z)
      temp.rotation.set(-spin / k.scale, k.front ? -(k.side === -1 ? steerLeft : steerRight) : 0, 0, 'YXZ')
      temp.scale.setScalar(k.scale)
      temp.updateMatrix()
      mesh.setMatrixAt(i, temp.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

export function chassis(parent, b, d, brake, sim, mat, c, low) {
  const { width: w, length: l, wheelRadius: r, kind, trailers } = sim.spec
  const paint = c.paint || '#ff681a',
    trailer = kind === 'trailer',
    tract = kind === 'tractor'
  const deck = 1.92 * r,
    y = 1.38 * r,
    z = l * 0.5,
    x = w * 0.5,
    mid = trailer ? 0 : l * 0.232
  const trike = kind === 'trike',
    railCenter = trike ? 0.103 * l : 0,
    railL = trike ? 0.729 * l : 0.949 * l
  for (let s of signs) {
    b.b(dark, w * 0.218 * s, r * 1.34, railCenter, w * 0.074, 0.31 * r, railL)
    b.b(slate, w * 0.235 * s, r * 1.486, railCenter, w * 0.104, 0.045 * r, railL * 0.993)
    b.b(slate, w * 0.235 * s, r * 1.197, railCenter, w * 0.104, 0.045 * r, railL * 0.993)
    if (trailer) {
      b.rod(slate, 0.075, [s * w * 0.225, y, -z + 0.51], [0, y, -z - 0.65])
      b.cyl(steel, s * x * 0.9, y - 0.125, -z + 0.38, 0.054, 0.36)
    } else if (kind === 'amphibious') {
      b.cyl(paint, x * 0.97 * s, 1.66 * r, 0, 0.4 * r, 0.9 * l, 'z', 14)
      for (let j of [-1, 1]) b.e(paint, x * 0.97 * s, 1.66 * r, l * 0.45 * j, 0.8 * r, 0.8 * r, 0.75 * r)
      for (let j = 0; j < 8; j++)
        b.cyl(slate, x * 0.97 * s, 1.66 * r, (j - 3.5) * l * 0.11, 0.414 * r, 0.084 * r, 'z', 12)
    } else {
      b.b(steel, s * x * 0.832, r * 1.12, -0.047 * l, r * 0.645, 0.122 * r, l * 0.23, 0.037 * r)
      for (let foot of [-1, 1])
        b.rod(
          slate,
          r * 0.083,
          [s * x * 0.44, r * 1.327, l * (-0.047 + foot * 0.074)],
          [s * x * 0.848, r * 1.101, l * (-0.047 + foot * 0.074)],
        )
      b.b(black, s * x * 0.855, r * 1.205, -0.047 * l, r * 0.53, 0.052 * r, l * 0.185)
      if (!low)
        for (let j = 0; j < 7; j++)
          b.b(slate, s * x * 0.855, r * 1.24, (-0.131 + j * 0.028) * l, r * 0.52, 0.038 * r, l * 0.008)
    }
  }
  if (trailer) {
    b.cyl(steel, 0, y, -z - 0.65, 0.117, 0.19)
    b.cyl(black, 0, y, -z - 0.66, 0.071, 0.25)
  } else if (trailers) {
    b.b(steel, 0, 1.56 * r, 0.294 * l, w * 0.41, 0.189 * r, 0.33 * l)
    b.cyl(slate, 0, 1.65 * r, 0.381 * l, 0.525 * r, 0.185 * r, 'y', 20)
    b.cyl(black, 0, 1.79 * r, 0.411 * l, 0.145 * r, 0.185 * r)
    if (!tract)
      for (let s of signs) {
        b.cyl(steel, s * w * 0.31, 1.39 * r, 0.024 * l, 0.473 * r, 0.19 * l, 'z', 14)
        for (let j of signs)
          b.cyl(dark, s * w * 0.31, 1.39 * r, (0.023 + 0.065 * j) * l, 0.492 * r, 0.078 * r, 'z')
      }
    for (let i = 0; i < 3; i++)
      b.hose(
        [red, black, amber][i],
        0.018,
        [
          [(i - 1) * 0.166, 3.12 * r, -0.105 * l],
          [(i - 1) * 0.172, 2.71 * r, 0.035 * l],
          [(i - 1) * 0.25, 2.35 * r, 0.101 * l],
          [(i - 1) * 0.16, 1.53 * r, 0.405 * l],
        ],
        12,
      )
  }
  if (!trailers) {
    const depth = l * (trailer ? 0.965 : 0.524)
    b.b(slate, 0, deck - r * 0.166, mid, w * 0.904, 0.292 * r, depth, r * 0.046)
    b.b(steel, 0, deck - r * 0.032, mid, w * 0.897, 0.056 * r, depth * 0.991)
    if (!low)
      for (let j = -8; j <= 8; j++)
        b.b(slate, w * j * 0.047, deck - r * 0.004, mid, w * 0.009, 0.012 * r, depth * 0.986)
    for (let s of signs) {
      b.b(paint, s * w * 0.456, deck - 0.12 * r, mid, w * 0.047, r * 0.252, depth, 0.028 * r)
      b.b(chrome, s * w * 0.483, deck - 0.015 * r, mid, w * 0.014, 0.076 * r, depth * 0.988)
      for (let j = 0; j < 4; j++) {
        b.b(
          white,
          s * w * 0.482,
          deck - 0.13 * r,
          mid + (0.375 - 0.25 * j) * depth,
          w * 0.009,
          0.052 * r,
          depth * 0.117,
        )
      }
      if (!low) {
        for (let j of [-1, 1])
          b.b(slate, s * w * 0.457, deck + 0.06 * r, mid + 0.385 * depth * j, w * 0.057, 0.154 * r, w * 0.052)
        // Truck bed tie-downs and hose rail.
        b.cyl(chrome, s * w * 0.457, deck + 0.161 * r, mid, 0.042 * r, depth * 0.778, 'z', 8)
      }
    }
  }
  if (!low && !tract) {
    for (let s of signs) {
      const heavy = ['hauler', 'titan', 'giant', 'artic', 'train', 'van', 'amphibious', 'tracked'].includes(
        kind,
      )
      // Mid-mounted lockers for the rolled hose and maintenance tools.
      const lockerL = min(l * (trailer ? 0.188 : 0.169), w * 0.541)
      const lx = s * w * 0.361,
        ly = r * 1.209,
        lz = trailer ? -l * 0.242 : 0.063 * l
      if (kind !== 'tracked' && kind !== 'amphibious' && !trailers) {
        b.b(slate, lx, ly, lz, w * 0.21, 0.827 * r, lockerL, r * 0.055)
        b.b(steel, lx + s * w * 0.108, ly, lz, w * 0.011, 0.701 * r, lockerL * 0.919)
        b.b(dark, lx + s * w * 0.115, ly, lz, w * 0.006, 0.199 * r, lockerL * 0.214)
        b.b(chrome, lx + s * w * 0.12, ly, lz, w * 0.011, 0.067 * r, lockerL * 0.164)
        for (let a of signs) {
          b.b(
            black,
            lx + s * w * 0.115,
            ly - r * 0.315,
            lz + a * lockerL * 0.344,
            w * 0.012,
            0.091 * r,
            lockerL * 0.125,
          )
          b.cyl(
            chrome,
            lx + s * w * 0.115,
            ly + r * 0.252,
            lz + a * lockerL * 0.38,
            r * 0.031,
            0.024 * r,
            'x',
            6,
          )
        }
      }
      if ((heavy || kind === 'trail') && !trailer && kind !== 'amphibious') {
        b.b(dark, s * w * 0.34, 1.921 * r, -0.04 * l, w * 0.138, r * 0.407, 0.061 * l, 0.041 * r)
        b.b(chrome, s * w * 0.34, 2.12 * r, -0.04 * l, w * 0.144, r * 0.063, 0.063 * l)
        if (!trailers)
          for (let j = 0; j < 3; j++)
            b.cyl(red, s * w * (0.351 + j * 0.028), 2.45 * r, -0.045 * l, 0.081 * r, 0.656 * r, 'y', 8)
      }
    }
  }
  if (c.ballast) b.b(slate, 0, 1.03 * r, -0.493 * l, w * 0.585, 0.45 * r, 0.38 * r, 0.055 * r)
  // Rear bar, protected tail lights, tow eyes, plate.
  b.b(black, 0, y, z, w * 0.95, 0.53 * r, r * 0.316, r * 0.052)
  b.b(slate, 0, y - 0.271 * r, z + 0.135 * r, w * 0.986, 0.11 * r, r * 0.306, r * 0.039)
  b.b(paint, 0, y + 0.28 * r, z, w * 0.937, 0.161 * r, r * 0.352, r * 0.021)
  b.b(chrome, 0, y + 0.37 * r, z, w * 0.95, 0.066 * r, r * 0.39)
  if (!low) d.sticker(0, y - 0.005 * r, z + r * 0.167, w * 0.233, min(r * 0.32, w * 0.065), 3)
  for (let s of signs) {
    b.b(steel, s * w * 0.396, y, z + r * 0.165, w * 0.141, 0.31 * r, 0.079 * r, 0.023 * r)
    brake.b(red, s * w * 0.373, y, z + r * 0.22, w * 0.076, 0.244 * r, 0.075 * r, r * 0.031)
    b.b(amber, s * w * 0.427, y, z + r * 0.209, w * 0.035, 0.23 * r, 0.075 * r)
    b.b(white, s * w * 0.454, y, z + r * 0.209, w * 0.014, 0.23 * r, 0.075 * r)
    b.ring(red, s * w * 0.275, y - 0.403 * r, z + r * 0.266, 0.093 * r, 0.035 * r, 'x', 12)
    if (!low) d.sticker(s * w * 0.241, y, z + r * 0.17, w * 0.135, r * 0.216, 4)
  }
  let outX = (c.valve === 'left' ? -0.276 : c.valve === 'right' ? 0.276 : 0) * w
  const outlet = new T.Object3D()
  outlet.position.set(outX, deck + 0.135 * r, z + 0.486 * r)
  parent.add(outlet)
  const valve = new T.Group()
  parent.add(valve)
  valve.position.set(outX, deck + 0.384 * r, z + 0.13 * r)
  let pointer
  const rotor = new Batch()
  if (!trailers) {
    b.cyl(black, outX, deck + 0.135 * r, z - 0.27 * r, 0.171 * r, 1.36 * r, 'z', 14)
    b.cyl(steel, outX, deck + 0.135 * r, z + 0.17 * r, 0.178 * r, 0.401 * r, 'z', 14)
    b.cyl(brass, outX, deck + 0.135 * r, z + 0.42 * r, 0.193 * r, 0.108 * r, 'z', 14)
    b.cyl(black, outX, deck + 0.135 * r, z + 0.487 * r, 0.136 * r, 0.051 * r, 'z', 14)
    b.cyl(chrome, outX, deck + 0.33 * r, z + 0.123 * r, 0.046 * r, 0.311 * r)
    rotor.ring(red, 0, 0.119 * r, 0, 0.183 * r, r * 0.035, 'y', 14)
    for (let j = 0; j < 3; j++)
      rotor.rod(
        red,
        0.024 * r,
        [0, 0.119 * r, 0],
        [0.187 * r * cos((j * TAU) / 3), 0.119 * r, 0.187 * r * sin((j * TAU) / 3)],
      )
    rotor.cyl(steel, 0, 0.128 * r, 0, 0.053 * r, 0.087 * r, 'y', 6)
    rotor.mesh(valve, mat)
    if (!low) {
      let s = outX < 0 ? 1 : -1
      // Ripcord pump and valved manifold, flexible feed lines and a coiled hose.
      let gx = s * 0.242 * w
      const tank = sim.tanks.at(-1)
      const port = tank.x,
        tz = tank.z + tank.l * 0.5,
        ty = tank.y + min(0.19 * r, tank.h * 0.31)
      // Flexible pipe to the back of the collector, including raised tanks.
      if (tz < z - 0.29 * r) {
        b.hose(
          dark,
          r * 0.071,
          [
            [port, ty, tz - 0.17 * r],
            [port, ty, tz + 0.113 * r],
            [outX, deck + 0.118 * r, z - 0.199 * r],
            [outX, deck + 0.124 * r, z + 0.089 * r],
          ],
          16,
        )
        b.cyl(brass, port, ty, tz, r * 0.151, 0.154 * r, 'z', 12)
        b.cyl(steel, port, ty, tz + 0.068 * r, r * 0.108, 0.122 * r, 'z', 12)
      }
      b.cyl(paint, gx, deck + r * 0.172, z - r * 0.157, r * 0.22, 0.524 * r, 'z', 16)
      b.cyl(slate, gx, deck + r * 0.172, z + r * 0.122, r * 0.243, 0.152 * r, 'z', 16)
      for (let j = 0; j < 4; j++)
        b.cyl(steel, gx, deck + r * 0.172, z - r * j * 0.093, r * 0.231, 0.035 * r, 'z', 14)
      b.cyl(steel, gx, deck + r * 0.372, z + 0.19 * r, r * 0.163, 0.128 * r, 'z', 16)
      b.cyl(white, gx, deck + r * 0.372, z + 0.257 * r, r * 0.142, 0.031 * r, 'z', 16)
      const needle = new Batch()
      needle.b(red, 0, 0.047 * r, 0, 0.024 * r, 0.132 * r, 0.016 * r)
      pointer = needle.mesh(parent, mat, false)
      pointer.position.set(gx, deck + 0.372 * r, z + 0.282 * r)
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 0.56
        b.b(
          dark,
          gx + 0.117 * r * sin(a),
          deck + 0.372 * r + 0.117 * r * cos(a),
          z + 0.278 * r,
          0.009 * r,
          0.024 * r,
          0.009 * r,
          0,
          0,
          0,
          -a,
        )
      }
      b.hose(
        black,
        r * 0.069,
        [
          [gx, deck + 0.12 * r, z - 0.381 * r],
          [gx * 0.95, deck + 0.131 * r, z - 0.654 * r],
          [outX + 0.037, deck + 0.09 * r, z - 0.671 * r],
          [outX, deck + 0.112 * r, z - 0.244 * r],
        ],
        12,
      )
      const sx = -s * w * 0.251
      if (!outX) {
        for (let j = 0; j < 4; j++)
          b.ring(dark, sx, deck + 0.111 * r, z + (0.101 - j * 0.104) * r, 0.322 * r, 0.051 * r, 'z', 22)
        b.ring(steel, sx, deck + 0.111 * r, z + 0.18 * r, 0.389 * r, 0.026 * r, 'z', 19)
        b.cyl(steel, sx, deck + 0.111 * r, z, 0.172 * r, 0.437 * r, 'z', 12)
        b.cyl(brass, sx, deck + 0.111 * r, z + 0.204 * r, 0.122 * r, 0.115 * r, 'z', 12)
      }
    }
  }
  let legs
  if (c.legs) {
    const tool = new Batch()
    for (let s of signs) {
      let px = s * (x + 0.077 * r)
      b.b(slate, s * x * 0.88, y, z - 0.302 * r, w * 0.333, 0.22 * r, 0.26 * r)
      b.cyl(paint, px, y, z - 0.302 * r, 0.12 * r, 0.53 * r)
      tool.cyl(chrome, px, y * 0.49, z - 0.302 * r, 0.074 * r, y)
      tool.cyl(slate, px, 0.052 * r, z - 0.302 * r, 0.217 * r, 0.114 * r)
    }
    legs = tool.mesh(parent, mat)
  }
  return {
    outlet,
    pump: (t, flow) => {
      valve.rotation.y = flow ? t * 5 : 0
      if (legs) legs.visible = !!flow
      if (pointer)
        pointer.rotation.z = 2.24 - 4.48 * min(1, abs(flow) / (max(28, c.spec.capacity / 6) * (c.pump || 1)))
    },
  }
}
