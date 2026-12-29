import * as T from '../vendor/three.module.min.js'
import { Batch, palette, V, pi, TAU } from './coachwork.js'
const { black, dark, tire, slate, steel, chrome, white, red, amber, brass, blue } = palette
const { min, max, atan2, hypot, sin, cos } = Math
const signs = [-1, 1]
export function cab(parent, b, d, head, tail, sim, paintMat, c, low) {
  const { width: w, length: l, height: h, wheelRadius: r, kind } = sim.spec
  const paint = c.paint || '#ff681a',
    heavy = ['hauler', 'titan', 'giant', 'artic', 'train'].includes(kind),
    van = kind === 'van',
    tractor = kind === 'tractor',
    track = kind === 'tracked',
    trike = kind === 'trike',
    amph = kind === 'amphibious',
    cart = kind === 'cart',
    bug = kind === 'bug',
    race = kind === 'race',
    sport = race || kind === 'runner',
    trail = kind === 'trail'
  const open = cart || trike || bug,
    truck = heavy || van || track
  const half = w * (trike ? 0.324 : tractor ? 0.355 : open ? 0.409 : amph ? 0.399 : 0.443)
  const fw = w * (trike ? 0.288 : tractor ? 0.234 : open ? 0.387 : 0.445)
  const cabStart =
    l * (trike ? -0.244 : truck ? -0.458 : tractor ? -0.199 : race ? -0.305 : trail ? -0.29 : -0.334)
  const cabRear = l * (tractor ? 0.152 : cart ? 0.01 : truck ? -0.094 : -0.052)
  const nose = l * (trike ? -0.297 : -0.47)
  const rake =
    l * (open ? 0.059 : van ? 0.118 : race ? 0.112 : truck ? 0.041 : tractor ? 0.041 : trail ? 0.056 : 0.088)
  const top = cabStart + rake,
    back = cabRear - l * (race ? 0.056 : open ? 0.034 : 0.011)
  const floor = r * (heavy ? 1.67 : tractor ? 1.66 : 1.355),
    belt = h * (cart ? 0.475 : trike ? 0.505 : truck ? 0.59 : tractor ? 0.566 : 0.574)
  const roof = h * 0.957,
    glassH = roof - belt
  const f = half * (open ? 0.938 : 0.905),
    u = min(h * 0.021, half * 0.058)
  const glass = new Batch()
  const baseHue = kind === 'cart' ? white : paint

  // A chamfered wedge makes the hood, with a separate cowl and air intakes.
  const hoodHeight = belt * (cart ? 0.91 : truck ? 0.974 : 0.981)
  const width = fw * 2
  const bh = max(r * 1.37, belt * 0.476)
  const cowl = truck ? cabStart + l * 0.033 : cabStart
  b.profile(
    baseHue,
    width,
    [
      [bh, nose + 0.041 * l],
      [hoodHeight * 0.707, nose],
      [hoodHeight * 0.909, nose + 0.004 * l],
      [hoodHeight * 0.993, nose + min(0.041 * l, (cowl - nose) * 0.5)],
      [hoodHeight, cowl],
      [bh, cowl],
    ],
    0,
    u * 0.5,
  )
  if (!truck && !cart) {
    const deep = cowl - nose
    b.b(baseHue, 0, hoodHeight + u * 0.19, cowl - deep * 0.418, fw * 1.25, u * 1.18, deep * 0.738, u * 0.37)
    if (race || sport || trail) {
      b.b(slate, 0, hoodHeight + u, cowl - 0.52 * deep, w * 0.33, u * 1.15, deep * 0.33, u * 0.31, 0.12)
      b.b(black, 0, hoodHeight + u * 1.26, cowl - 0.67 * deep, w * 0.26, u * 0.71, u * 0.81)
      for (let s of signs)
        b.b(
          white,
          s * w * 0.229,
          hoodHeight + u * 0.604,
          cowl - deep * 0.432,
          w * 0.034,
          u * 0.45,
          deep * 0.74,
          0,
          0.026,
        )
    }
  }
  // Cab tub. The rear window uses a separate glazing panel.
  b.b(slate, 0, floor, cabRear - (cabRear - cabStart) * 0.5, half * 1.87, u * 3, cabRear - cabStart, u * 0.65)
  const foot = max(floor + u * 1.2, belt * 0.691)
  b.b(paint, 0, (belt + foot) * 0.5, cabStart + 0.016 * l, half * 1.984, belt - foot, 0.055 * l, u * 0.9)
  b.b(paint, 0, (belt + floor) * 0.5, cabRear, half * 1.954, belt - floor, u * 2.82, u * 0.51)
  b.b(dark, 0, belt, cabRear, half * 1.962, u * 1.42, u * 2.36, u * 0.56)
  const bedX = half * 0.971
  for (let s of signs) {
    const dx = s * bedX
    if (!trike) b.rod(dark, u * 1.32, [dx, belt - u, cabStart], [s * f, roof, top], 10)
    if (!trike)
      b.rod(
        open ? dark : paint,
        u * 0.979,
        [dx * 1.028, belt, cabStart - u * 0.45],
        [s * f * 1.038, roof, top - u * 0.45],
        10,
      )
    b.rod(open ? slate : paint, u * 1.604, [dx, floor, cabRear], [s * f, roof, back], 10)
    b.rod(dark, u, [dx, belt, cabRear], [s * f, roof, back - u * 1.48])
    if (!cart) b.rod(black, u, [dx, belt, cabStart], [dx, belt, cabRear])
    if (open) {
      const start = cabStart + (cabRear - cabStart) * 0.08
      if (!cart)
        b.profile(
          baseHue,
          u * 2.12,
          [
            [floor, start],
            [belt - 1.3 * u, start],
            [belt - u * 2.13, cabRear - 3 * u],
            [floor + u * 0.55, cabRear - u],
          ],
          dx,
          u * 0.46,
        )
      if (!cart) {
        b.b(
          white,
          dx * 1.048,
          belt - u * 3.16,
          (start + cabRear) * 0.5,
          u * 1.12,
          u * 0.57,
          cabRear - start - u,
          0,
          0.045,
        )
        b.b(dark, dx * 1.04, belt - u * 2.62, cabRear - u * 2.36, u * 1.25, u * 0.71, u * 2.32, u * 0.219)
        for (let j of [1, 4])
          b.cyl(steel, dx * 1.047, belt - u * j * 1.737, start + u * 1.22, u * 0.414, u * 1.569, 'x', 6)
      } else {
        b.b(white, dx, floor + u, (start + cabRear) * 0.5, u * 2.112, u * 2.436, cabRear - start, u * 0.431)
        b.b(baseHue, dx, belt - u * 2.498, start, u * 2.81, u * 5.21, u * 2.83, u * 0.463)
      }
      if (!cart) b.rod(black, u * 0.8, [dx, belt, start], [dx, belt - u * 1.13, cabRear])
      if (bug || trike) {
        b.rod(dark, u, [s * f, roof * 0.945, back], [dx * 0.95, 1.94 * r, 0.062 * l], 9)
        b.rod(paint, u * 0.53, [s * f, roof * 0.89, back], [dx * 0.95, 2.05 * r, 0.061 * l], 9)
      }
    } else {
      const end = cabRear - u * 0.45
      const start = cabStart + u * 0.55
      const gap = (end - start) * 0.032
      b.b(dark, dx, (belt + floor) * 0.5, (end + start) * 0.5, u * 1.88, belt - floor, end - start)
      b.b(
        paint,
        dx * 1.024,
        (belt + floor) * 0.5,
        (end + start) * 0.5,
        u * 1.83,
        belt - floor - u * 0.322,
        end - start - gap,
        u * 0.5,
      )
      b.b(slate, dx * 1.085, belt - u * 1.36, end - u * 2.811, u * 0.67, u * 0.73, u * 3.36, u * 0.3)
      b.b(
        white,
        dx * 1.072,
        floor + (belt - floor) * 0.226,
        (end + start) * 0.5,
        u * 0.739,
        u * 1.16,
        end - start - gap * 1.099,
      )
      b.rod(
        dark,
        u * 0.61,
        [dx, belt, start + (end - start) * 0.756],
        [s * f, roof, top + (back - top) * 0.756],
      )
      if (!low) {
        // Pressed crease, reflector and perimeter fasteners at the door seams.
        b.b(
          paint,
          dx * 1.059,
          belt - u * 2.449,
          (end + start) * 0.5,
          u * 0.815,
          u * 0.584,
          end - start - gap * 2.33,
          u * 0.208,
        )
        b.b(
          amber,
          dx * 1.069,
          belt - u * 1.384,
          start + u * 1.794,
          u * 0.741,
          u * 0.894,
          u * 2.516,
          u * 0.151,
        )
        for (let j of [1.49, 3.42])
          b.b(
            slate,
            dx * 1.053,
            belt - (belt - floor) * j * 0.227,
            start + u * 0.529,
            u * 0.943,
            u * 1.02,
            u * 0.569,
          )
        if (truck) {
          const pillar = (end + start) * 0.5 + 0.067 * (end - start)
          b.b(dark, dx * 1.076, floor + (belt - floor) * 0.48, pillar, u * 0.351, belt - floor, u * 0.211)
          b.rod(
            slate,
            u * 0.781,
            [dx, belt, pillar],
            [s * f, roof, (back + top) * 0.5 + (back - top) * 0.066],
          )
          for (let j = 0; j < 5; j++)
            b.b(
              slate,
              dx * 1.062,
              belt - (belt - floor) * (0.347 + 0.057 * j),
              end - 0.159 * (end - start),
              u * 0.812,
              u * 0.302,
              (end - start) * 0.211,
            )
          b.rod(
            dark,
            u * 0.541,
            [dx * 1.116, belt - u * 1.637, pillar + u * 1.157],
            [dx * 1.116, belt - 0.644 * (belt - floor), pillar + u * 1.157],
          )
        }
      }
      glass.profile(
        white,
        0.011,
        [
          [belt, cabStart + u],
          [roof - u, top],
          [roof - u, back],
          [belt, cabRear - u],
        ],
        dx * 0.978,
      )
    }
    const nameDepth = min((cabRear - cabStart) * 0.661, w * 0.34)
    if (!low && !cart)
      d.sticker(
        s * (bedX * 1.062 + u * 0.99),
        floor + 0.54 * (belt - floor),
        (cabStart + cabRear) * 0.5 - (truck ? 0.187 * (cabRear - cabStart) : 0),
        nameDepth * (truck ? 0.77 : 1),
        min((belt - floor) * 0.26, nameDepth * 0.239),
        1,
        0,
        s * pi * 0.5,
      )
    // High-mounted mirrors, running lights and door handles.
    if (!trike) {
      const startZ = cabStart + rake * 0.31
      b.rod(
        black,
        u * 0.486,
        [dx, belt + u * 0.982, startZ],
        [s * half * 1.243, belt + glassH * 0.291, startZ],
      )
      if (heavy)
        b.rod(
          black,
          u * 0.511,
          [s * f, roof - u * 0.44, top],
          [s * half * 1.243, belt + glassH * 0.56, startZ],
        )
      b.b(
        slate,
        s * half * 1.226,
        belt + glassH * 0.388,
        startZ,
        u * 3.96,
        u * (heavy ? 6.33 : 3.13),
        u * 2.142,
        u * 0.821,
      )
      b.b(
        chrome,
        s * half * 1.226,
        belt + glassH * 0.388,
        startZ + u * 1.04,
        u * 3.25,
        u * (heavy ? 5.61 : 2.48),
        u * 0.431,
        u * 0.191,
      )
      b.b(amber, s * half * 1.226, belt + glassH * 0.362, startZ - u * 1.033, u * 3.09, u * 0.482, u * 0.25)
    }
  }
  if (trike) {
    b.rod(dark, u * 1.329, [-f, roof, back], [f, roof, back])
    b.b(amber, 0, roof, back, half * 1.146, u * 2.664, u * 2.516, u * 0.331)
    for (let s of signs)
      b.rod(chrome, u * 0.764, [s * r * 0.413, r, -0.32 * l], [s * r * 0.413, belt - u * 3.1, nose])
  }
  if (!trike) {
    b.rod(black, u * 0.73, [-half, belt, cabStart], [half, belt, cabStart])
    b.rod(black, u * 0.98, [-f, roof, top], [f, roof, top])
    const angle = -atan2(rake, glassH)
    glass.b(
      white,
      0,
      belt + glassH * 0.5,
      (cabStart + top) * 0.5,
      f * 2.01,
      hypot(glassH, rake),
      0.012,
      0,
      -angle,
    )
    if (!open) {
      glass.b(
        white,
        0,
        belt + glassH * 0.5,
        (cabRear + back) * 0.5,
        f * 1.98,
        hypot(glassH, back - cabRear),
        0.012,
        0,
        atan2(back - cabRear, glassH),
      )
      for (let s of signs)
        b.rod(
          black,
          u * 0.213,
          [s * half * 0.414, belt, cabStart],
          [s * half * 0.315, belt + glassH * 0.121, cabStart + 0.121 * rake - u * 0.17],
        )
    }
  }
  const capZ = (top + back) * 0.5,
    capD = (back - top) * (cart ? 1.53 : 1.153),
    capW = f * (open ? 2.44 : 2.234)
  if (!trike) {
    b.b(dark, 0, roof, capZ, capW, u * 1.826, capD, u * 0.78)
    b.b(race ? paint : white, 0, roof + u * 0.761, capZ, capW * 0.976, u * 1.788, capD * 0.981, u * 0.721)
    if (!low)
      for (let j = -3; j <= 3; j++)
        b.b(
          race ? paint : white,
          j * capW * 0.117,
          roof + u * 1.733,
          capZ,
          capW * 0.045,
          u * 0.272,
          capD * 0.671,
          u * 0.126,
        )
    if (!cart && !race) {
      for (let s of signs) {
        b.b(slate, s * capW * 0.38, roof + 1.7 * u, capZ, u * 1.51, u * 1.57, capD * 0.881, u * 0.41)
        b.b(
          black,
          s * capW * 0.393,
          roof + u * 0.11,
          back + 0.071 * capD,
          u * 4.7,
          u * 1.75,
          u * 1.61,
          u * 0.43,
        )
        tail.b(
          red,
          s * capW * 0.393,
          roof + u * 0.14,
          back + 0.071 * capD + u * 0.819,
          u * 3.89,
          u * 0.976,
          u * 0.521,
        )
      }
      const lightZ = capZ - capD * 0.376
      if (!low && !heavy) {
        b.b(black, 0, roof + u * 1.884, capZ + 0.025 * capD, capW * 0.619, u * 0.556, capD * 0.392)
        for (let j = -2; j < 3; j++)
          b.b(
            slate,
            0,
            roof + u * 2.203,
            capZ + 0.025 * capD + j * 0.066 * capD,
            capW * 0.599,
            u * 0.266,
            u * 0.535,
          )
      }
      b.b(dark, 0, roof + u * 2.665, lightZ, capW * 0.838, u * 2.192, u * 2.72, u * 0.54)
      for (let i = -4; i <= 4; i++)
        head.b(
          white,
          i * capW * 0.083,
          roof + u * 2.756,
          lightZ - u * 1.291,
          capW * 0.063,
          u * 1.217,
          u * 0.48,
        )
      b.cyl(black, -capW * 0.309, roof + u * 2.36, back - capD * 0.192, u * 1.527, u * 1.48)
      b.cyl(amber, -capW * 0.309, roof + u * 3.614, back - capD * 0.192, u * 1.201, u * 1.988, 'y', 14, 0.88)
      b.rod(
        black,
        u * 0.163,
        [capW * 0.335, roof + u * 2.63, back - capD * 0.13],
        [capW * 0.324, roof + u * 9.312, back + capD * 0.053],
        6,
        0.473,
      )
      if (!low) d.sticker(0, roof + u * 0.46, capZ + capD * 0.504, capW * 0.343, u * 1.82, 0)
    }
  }
  if (truck || tractor) {
    b.b(white, 0, roof - u * 0.763, top - u * 0.94, half * 2.033, u * 2.026, u * 2.413, u * 0.651, -0.15)
    if (!low) d.sticker(0, roof - u * 0.741, top - 2.188 * u, w * 0.329, u * 1.876, 0, 0.15, pi)
    if (heavy) {
      for (let s of signs) {
        b.cyl(steel, s * w * 0.378, h * 0.667, cabRear + u * 2.811, u * 1.471, h * 0.574)
        b.cyl(chrome, s * w * 0.378, h * 0.891, cabRear + u * 2.811, u * 0.925, h * 0.338)
        b.cyl(black, s * w * 0.378, h * 1.062, cabRear + u * 2.811, u * 0.773, u * 0.189)
        for (let j = 0; j < 5; j++)
          b.cyl(dark, s * w * 0.378, h * (0.607 + 0.033 * j), cabRear + u * 2.811, u * 1.48, u * 0.436)
      }
      b.b(white, 0, roof + u * 2.73, capZ + capD * 0.182, capW * 0.466, u * 2.114, capD * 0.45, u * 0.744)
    }
  }
  if (race) {
    for (let s of signs)
      b.rod(slate, u * 0.66, [s * w * 0.389, r * 1.97, l * 0.357], [s * w * 0.401, r * 2.386, l * 0.474])
    b.b(black, 0, r * 2.421, l * 0.479, w * 0.937, u * 1.67, w * 0.117, u * 0.421, -0.255)
  }
  if (tractor || trail) {
    b.cyl(slate, -0.91 * fw, h * 0.724, cabStart - 0.045 * l, u * 1.327, h * 0.418)
    b.cyl(black, -0.91 * fw, h * 0.935, cabStart - 0.045 * l, u * 2.32, 3 * u)
    b.cyl(chrome, -0.91 * fw, h * 0.972, cabStart - 0.045 * l, u * 2.55, u)
  }
  if (!low) {
    // Flush LED markers, wheel arch trim, side vents and grab rails.
    for (let s of signs) {
      if (!truck && !cart && !trike) {
        const d = cowl - nose
        for (let i = 0; i < 4; i++)
          b.b(
            dark,
            s * (fw + u * 0.522),
            hoodHeight * 0.865,
            nose + (0.316 + i * 0.074) * d,
            u * 0.493,
            u * 2.041,
            0.037 * d,
            0,
            -0.33,
          )
        b.b(
          amber,
          s * (fw + u * 0.532),
          hoodHeight * 0.821,
          nose + 0.136 * d,
          u * 0.531,
          u * 1.023,
          u * 1.833,
          u * 0.225,
        )
      }
      if (sport || heavy || trail) {
        for (let i = 0; i < 3; i++) {
          const q = sim.spec.axleZ[0] + (i - 1) * r * 0.396
          b.cyl(steel, s * w * 0.512, 2.086 * r, q, 0.033 * r, 0.058 * r, 'x', 6)
        }
      }
      if (heavy || trail || track) {
        b.rod(
          dark,
          u * 0.51,
          [s * fw * 0.963, belt * 0.818, nose - u * 0.77],
          [s * fw * 0.963, belt * 0.953, nose - u * 0.751],
        )
        b.rod(
          chrome,
          u * 0.29,
          [s * fw * 0.963, belt * 0.818, nose - u * 1.178],
          [s * fw * 0.963, belt * 0.953, nose - u * 1.171],
        )
      }
      if (!trike) {
        b.rod(
          black,
          u * 0.269,
          [s * half * 0.361, belt + u * 0.57, cabStart - 0.901 * u],
          [s * half * 0.286, belt + u * 2.299, cabStart + rake * 0.108 - u * 0.6],
        )
        b.rod(
          black,
          u * 0.174,
          [s * half * 0.286 - half * 0.276, belt + u * 2.145, cabStart + rake * 0.108 - u * 0.72],
          [s * half * 0.286 + half * 0.276, belt + u * 2.427, cabStart + rake * 0.108 - u * 0.72],
        )
      }
    }
  }
  // Nose: grilled radiator, bull bar, front winch, marker lights.
  const ly = hoodHeight * 0.791,
    lampZ = nose - 0.84 * u
  const barY = min(ly * 0.767, 1.616 * r)
  b.b(black, 0, ly, nose - u * 0.135, fw * 1.82, hoodHeight * 0.236, 2.507 * u, u * 0.43)
  for (let j = 0; j < (truck ? 6 : 4); j++)
    b.b(
      slate,
      0,
      ly + hoodHeight * (-0.098 + j * (truck ? 0.039 : 0.063)),
      nose - 1.396 * u,
      fw * 1.012,
      u * 0.312,
      u * 0.82,
    )
  if (!low) d.sticker(0, ly, nose - 1.977 * u, fw * 0.566, u * 1.893, 0, 0, pi)
  b.b(slate, 0, barY, nose - u * 1.858, fw * 2.081, u * 4.88, u * 4.381, u * 0.912)
  b.b(steel, 0, barY - u * 1.782, nose - u * 3.027, fw * 2.171, u * 1.96, u * 2.914, u * 0.728)
  b.b(black, 0, barY + 0.538 * u, nose - u * 4.103, fw * 0.782, u * 2.511, u * 1.412, u * 0.428)
  b.cyl(steel, 0, barY + 0.611 * u, nose - 4.863 * u, u * 0.688, fw * 0.491, 'x', 8)
  for (let s of signs) {
    if (truck || van || race) {
      b.b(chrome, s * fw * 0.719, ly, lampZ - u * 0.586, fw * 0.434, u * 3.218, u * 1.119, u * 0.356)
      head.b(white, s * fw * 0.708, ly, lampZ - u * 1.17, fw * 0.317, u * 2.142, u * 0.719, u * 0.251)
      b.b(amber, s * fw * 0.927, ly, lampZ - u * 0.81, u * 0.757, u * 2.952, u * 1.067, u * 0.157)
    } else {
      b.cyl(chrome, s * fw * 0.706, ly, lampZ - u * 0.628, u * 2.123, u * 1.292, 'z', 16)
      head.cyl(white, s * fw * 0.706, ly, lampZ - u * 1.09, u * 1.797, u * 1.083, 'z', 16)
      b.cyl(amber, s * fw * 0.948, ly, nose - u, u * 0.79, u, 'z', 10)
    }
    b.ring(red, s * fw * 0.611, barY - u * 1.431, nose - u * 4.221, u * 1.106, u * 0.394, 'z', 12)
    if (bug || trail || truck || tractor || track)
      b.rod(
        slate,
        u * 0.618,
        [s * fw * 0.469, barY, nose - u * 4.616],
        [s * fw * 0.422, ly + u * 2.878, nose - u * 3.216],
      )
  }
  if (bug || trail || truck || tractor || track)
    b.cyl(slate, 0, ly + u * 2.878, nose - u * 3.216, u * 0.658, fw * 0.864, 'x', 10)
  // Dashboard and seats are real meshes, visible through the glazed cabin.
  const cx = trike ? 0 : -half * 0.442,
    cz = cabRear - 0.264 * (cabRear - cabStart)
  const eye = belt + glassH * 0.644,
    cockpit = new V(cx, eye - (trike ? 0.249 : 0.109) * glassH, cz - (truck ? 0.061 : 0.005) * l)
  let steering, driver, display, screen, readout, lastReadout
  if (!low) {
    const dashZ = cabStart + (cabRear - cabStart) * 0.204
    const wy = belt + 0.594 * u,
      wz = cabStart + (cabRear - cabStart) * 0.329
    b.b(
      dark,
      0,
      belt - 1.149 * u,
      (cabStart + dashZ) * 0.5,
      half * 1.844,
      u * 3.494,
      dashZ - cabStart + u * 0.74,
      u * 0.763,
    )
    b.b(slate, cx, belt - 0.22 * u, dashZ, half * 0.722, 3.382 * u, u * 1.186, u * 0.5)
    const canvas = document.createElement('canvas')
    canvas.width = 384
    canvas.height = 104
    readout = canvas.getContext('2d')
    screen = new T.CanvasTexture(canvas)
    screen.colorSpace = T.SRGBColorSpace
    screen.minFilter = T.LinearFilter
    screen.generateMipmaps = false
    const displayW = min(half * 0.612, 0.471)
    const displayX = trike ? cx : cx + half * 0.621
    const displayY = belt + glassH * 0.158
    b.rod(black, 0.636 * u, [displayX, belt, dashZ], [displayX, displayY, dashZ])
    display = new T.Mesh(
      new T.PlaneGeometry(displayW, displayW * 0.27),
      new T.MeshBasicMaterial({ map: screen, toneMapped: false }),
    )
    display.position.set(displayX, displayY, dashZ + u * 0.764)
    display.rotation.x = -0.273
    parent.add(display)
    b.b(
      slate,
      displayX,
      displayY - u * 0.111,
      dashZ,
      displayW * 1.087,
      displayW * 0.341,
      u * 0.962,
      0.322 * u,
      -0.273,
    )
    if (!trike) {
      d.sticker(half * 0.326, belt - u, dashZ + u * 0.426, half * 0.481, half * 0.128, 2)
      for (let i = 0; i < 5; i++)
        b.b(black, 0.754 * half, belt - i * u * 0.397, dashZ + u * 0.44, 0.23 * half, 0.189 * u, 0.352 * u)
    }
    b.rod(black, u * 1.174, [cx, belt - 2.063 * u, dashZ], [cx, wy, wz])
    const st = new Batch(),
      radius = min(half * 0.283, 0.231)
    st.ring(black, 0, 0, 0, radius, radius * 0.089, 'z', 26)
    st.cyl(slate, 0, 0, 0, radius * 0.307, u * 1.591, 'z', 14)
    st.cyl(paint, 0, 0, u * 0.821, radius * 0.176, u * 0.378, 'z', 14)
    for (let a of [0, pi, 1.5 * pi])
      st.rod(slate, u * 0.411, [radius * cos(a), radius * sin(a), 0], [0, 0, 0], 8, 1.7)
    st.b(amber, 0, radius, 0, u * 0.733, radius * 0.21, radius * 0.231)
    steering = st.mesh(parent, paintMat)
    steering.position.set(cx, wy, wz)
    for (let s of trike ? [1] : signs) {
      let px = s * cx
      b.b(black, px, floor + u * 1.287, cz, half * 0.671, u * 2.732, (cabRear - cabStart) * 0.398, u * 0.873)
      b.b(
        slate,
        px,
        (floor + eye) * 0.5,
        cz + (cabRear - cabStart) * 0.145,
        half * 0.667,
        eye - floor,
        u * 2.293,
        u * 0.871,
        -0.112,
      )
      b.b(tire, px, eye, cz + (cabRear - cabStart) * 0.133, half * 0.428, u * 5.839, u * 2.791, u * 0.704)
      for (let j of signs)
        b.b(
          black,
          px + j * 0.264 * half,
          (floor + eye) * 0.5,
          cz + (cabRear - cabStart) * 0.103,
          half * 0.126,
          (eye - floor) * 0.936,
          u * 2.304,
          u * 0.792,
          -0.112,
        )
    }
    const man = new Batch()
    const helmet = min(u * 3.734, 0.157)
    man.e(black, cx, eye, cz, helmet * 1.865, helmet * 2.059, helmet * 1.936)
    man.e(white, cx, eye + helmet * 0.275, cz, helmet * 2.013, helmet * 1.766, helmet * 2.18)
    man.e(dark, cx, eye + 0.012, cz - helmet * 0.744, helmet * 1.934, helmet * 0.727, helmet * 1.137)
    man.e(
      white,
      cx,
      eye + helmet * 0.419,
      cz - helmet * 0.519,
      helmet * 2.029,
      helmet * 0.258,
      helmet * 1.811,
    )
    for (let s of signs)
      man.cyl(dark, cx + s * helmet * 0.927, eye, cz, helmet * 0.29, helmet * 0.351, 'x', 10)
    man.e(0x26404b, cx, belt, cz, u * 10.71, (eye - belt) * 1.67, u * 6.244)
    for (let s of signs) {
      const sh = [cx + s * 4.083 * u, belt + u * 1.931, cz]
      const el = [cx + s * 5.216 * u, belt - u * 1.135, cz - 0.173 * (cabRear - cabStart)]
      const hand = [cx + radius * s, wy, wz]
      man.rod(0x304550, u * 1.712, sh, el, 8, 0.81)
      man.rod(0x304550, u * 1.328, el, hand, 8, 0.74)
      man.e(black, ...hand, u * 2.74, u * 3.278, u * 2.725)
      man.rod(
        amber,
        u * 0.571,
        [cx + s * u * 3.307, belt + u * 2.131, cz - u * 1.256],
        [cx + s * u * 1.232, belt - u * 3.183, cz - u * 2.971],
      )
    }
    driver = man.mesh(parent, paintMat)
  }
  const glazing = glass.mesh(
    parent,
    new T.MeshStandardMaterial({
      color: 0x7aafb9,
      roughness: 0.095,
      metalness: 0.39,
      transparent: true,
      opacity: open ? 0.19 : 0.42,
      envMapIntensity: 1.55,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
    false,
  )
  glazing.renderOrder = 2
  return {
    cockpit,
    update: (steer, inside) => {
      if (steering) steering.rotation.set(-0.511, 0, -steer * 3.43, 'XYZ')
      if (driver) driver.visible = !inside
      if (display) {
        display.visible = inside
        if (inside) {
          const speed = Math.round(Math.abs(sim.speed) * 3.6),
            pct = Math.round((sim.water / sim.capacity) * 100),
            gear = sim.gear === -1 ? 'R' : sim.gear
          const bars = Math.round(26 * Math.min(1, sim.rpm / (sim.spec.mass > 2500 ? 3250 : 6100)))
          const key = speed + '-' + gear + '-' + pct + '-' + bars
          if (lastReadout !== key) {
            lastReadout = key
            readout.fillStyle = '#06141c'
            readout.fillRect(0, 0, 384, 104)
            readout.fillStyle = '#f4fafc'
            readout.font = 'bold 62px monospace'
            readout.textAlign = 'center'
            readout.fillText(speed, 72, 63)
            readout.font = 'bold 40px monospace'
            readout.fillStyle = '#ffaa31'
            readout.fillText(gear, 187, 58)
            readout.fillStyle = '#3fe0fc'
            readout.fillText(pct + '%', 302, 58)
            readout.fillStyle = '#eeffff'
            readout.font = 'bold 18px sans-serif'
            readout.fillText('KM/H', 72, 86)
            readout.fillText('GEAR', 187, 86)
            readout.fillText('WATER', 302, 86)
            for (let i = 0; i < 26; i++) {
              readout.fillStyle = i >= bars ? '#273747' : i > 21 ? '#ff7032' : '#c1e7e9'
              readout.fillRect(12 + 14 * i, 95, 10, 5)
            }
            screen.needsUpdate = true
          }
        }
      }
      glazing.visible = !inside
    },
  }
}
