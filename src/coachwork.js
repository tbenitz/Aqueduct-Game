// Small indexed mesh builder. Bake the hard points, fasteners, trim and paint
// into one draw per moving component. All dimensions are in metres.
import * as T from '../vendor/three.module.min.js'
export const V = T.Vector3,
  pi = Math.PI,
  TAU = pi * 2
export const palette = {
  dark: 0x18222a,
  black: 0x0b1014,
  tire: 0x20242b,
  tread: 0x14191e,
  slate: 0x35414a,
  steel: 0x7b8993,
  chrome: 0xc5d0d8,
  white: 0xf4f2e3,
  red: 0xbd2617,
  amber: 0xffad19,
  blue: 0x1d5480,
  brass: 0xcf8e44,
}
const { tire, tread, black, slate, steel, chrome, brass } = palette
const up = new V(0, 1, 0),
  mat = new T.Matrix4(),
  nm = new T.Matrix3(),
  pos = new V(),
  norm = new V(),
  quat = new T.Quaternion(),
  scale = new V(),
  rot = new T.Euler(),
  col = new T.Color()
const primitive = new Map()
function memo(k, f) {
  if (!primitive.has(k)) primitive.set(k, f())
  return primitive.get(k)
}
const cube = new T.BoxGeometry(),
  fillet = new T.BoxGeometry(1, 1, 1, 4, 4, 4)
const sphere = new T.SphereGeometry(0.5, 12, 8)
export const makePaint = () => {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    envMapIntensity: 1.1,
  })
  m.userData.wet = { value: 0 }
  m.onBeforeCompile = (s) => {
    s.uniforms.wetness = m.userData.wet
    s.vertexShader =
      'attribute vec2 surface; varying vec2 vSurface; varying float vHeight;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSurface=surface; vHeight=position.y;',
      )
    s.fragmentShader =
      'uniform float wetness; varying vec2 vSurface; varying float vHeight;\n' +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          'float saturation=wetness*(1.-smoothstep(.3,1.5,vHeight)); diffuseColor.rgb*=1.-.26*saturation; float roughnessFactor=mix(vSurface.x,.15,saturation*.81);',
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurface.y;')
  }
  return m
}
export class Batch {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
    this.s = []
    this.i = []
    this.uv = []
  }
  add(geo, color, x, y, z, w, h, d, rotation, r = 0, region) {
    let idx = this.p.length / 3,
      a = geo.attributes
    if (rotation?.isQuaternion) quat.copy(rotation)
    else if (rotation) quat.setFromEuler(rot.set(...rotation))
    else quat.identity()
    let metal = color === steel || color === chrome || color === brass || color === slate
    let rough =
      color === chrome
        ? 0.21
        : metal
          ? 0.4
          : color === tire || color === tread
            ? 0.9
            : color === black
              ? 0.6
              : 0.31
    let met =
      color === chrome ? 0.84 : metal ? 0.61 : color === tire || color === tread || color === black ? 0 : 0.16
    col.set(color)
    mat.compose(pos.set(x, y, z), quat, r ? scale.setScalar(1) : scale.set(w, h, d))
    nm.getNormalMatrix(mat)
    for (let j = 0; j < a.position.count; j++) {
      pos.fromBufferAttribute(a.position, j)
      norm.fromBufferAttribute(a.normal, j)
      if (r) {
        const f = (v, size) => v * (size - 2 * r) * (Math.abs(v) === 0.25 ? 2 : 1)
        norm
          .set(
            Math.sign(pos.x) * Math.max(0, Math.abs(pos.x) * 4 - 1),
            Math.sign(pos.y) * Math.max(0, Math.abs(pos.y) * 4 - 1),
            Math.sign(pos.z) * Math.max(0, Math.abs(pos.z) * 4 - 1),
          )
          .normalize()
        pos.set(f(pos.x, w), f(pos.y, h), f(pos.z, d)).addScaledVector(norm, r)
      }
      pos.applyMatrix4(mat)
      norm.applyNormalMatrix(nm)
      this.p.push(pos.x, pos.y, pos.z)
      this.n.push(norm.x, norm.y, norm.z)
      const ao = region ? 1 : 0.89 + 0.11 * norm.y
      this.c.push(col.r * ao, col.g * ao, col.b * ao)
      this.s.push(rough, met)
      if (region) {
        const [u, v, uw, vh] = region
        this.uv.push(u + a.uv.getX(j) * uw, 1 - v - (1 - a.uv.getY(j)) * vh)
      }
    }
    if (geo.index) for (let j = 0; j < geo.index.count; j++) this.i.push(idx + geo.index.array[j])
    else for (let j = 0; j < a.position.count; j++) this.i.push(idx + j)
  }
  b(c, x, y, z, w, h, d, r = 0, rx = 0, ry = 0, rz = 0) {
    this.add(r ? fillet : cube, c, x, y, z, w, h, d, [rx, ry, rz], Math.min(r, w * 0.49, h * 0.49, d * 0.49))
  }
  e(c, x, y, z, w, h, d) {
    this.add(sphere, c, x, y, z, w, h, d)
  }
  cyl(c, x, y, z, rad, h, axis = 'y', n = 12, taper = 1) {
    const g = memo('c' + n + '_' + taper, () => new T.CylinderGeometry(taper, 1, 1, n))
    this.add(
      g,
      c,
      x,
      y,
      z,
      rad,
      h,
      rad,
      axis === 'y' ? null : axis === 'z' ? [pi / 2, 0, 0] : axis === 'x' ? [0, 0, -pi / 2] : axis,
    )
  }
  rod(c, r, a, b, n = 8, taper = 1) {
    let v = new V(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      h = v.length()
    if (h < 1e-6) return
    this.cyl(
      c,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      h,
      new T.Quaternion().setFromUnitVectors(up, v.normalize()),
      n,
      taper,
    )
  }
  ring(c, x, y, z, rad, r, axis = 'z', n = 20, stretch = 1) {
    let q = +(r / rad).toFixed(3),
      g = memo('r' + n + '_' + q, () => new T.TorusGeometry(1, q, 6, n))
    this.add(
      g,
      c,
      x,
      y,
      z,
      rad,
      rad * stretch,
      rad,
      axis === 'y' ? [-pi / 2, 0, 0] : axis === 'x' ? [0, pi / 2, 0] : axis === 'z' ? null : axis,
    )
  }
  hose(c, r, pts, n = 20, closed = false) {
    const curve = new T.CatmullRomCurve3(
      pts.map((p) => new V(...p)),
      closed,
    )
    const g = new T.TubeGeometry(curve, n, r, 7, closed)
    this.add(g, c, 0, 0, 0, 1, 1, 1)
    g.dispose()
  }
  // Body cross section in the y-z plane swept along x.
  profile(c, w, pts, x = 0, bevel = 0) {
    const shape = new T.Shape(pts.map(([y, z]) => new T.Vector2(-z, y)))
    const g = new T.ExtrudeGeometry(shape, {
      depth: w - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    })
    g.translate(0, 0, -w / 2 + bevel)
    this.add(g, c, x, 0, 0, 1, 1, 1, [0, pi / 2, 0])
    g.dispose()
  }
  sticker(x, y, z, w, h, row, rx = 0, ry = 0, rz = 0) {
    this.add(
      memo('sticker', () => new T.PlaneGeometry(1, 1)),
      0xffffff,
      x,
      y,
      z,
      w,
      h,
      1,
      [rx, ry, rz],
      0,
      [0.003, (row + 0.02) / 8, 0.994, 0.96 / 8],
    )
  }
  mesh(parent, material, shadow = true) {
    const geom = new T.BufferGeometry()
    for (const [name, data, n] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['color', this.c, 3],
      ['surface', this.s, 2],
      ['uv', this.uv, 2],
    ])
      if (data.length) geom.setAttribute(name, new T.Float32BufferAttribute(data, n))
    geom.setIndex(this.i)
    geom.computeBoundingSphere()
    const m = new T.Mesh(geom, material)
    m.castShadow = m.receiveShadow = shadow
    parent.add(m)
    return m
  }
}
export function decalMaterial(index, spec) {
  let canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  let ctx = canvas.getContext('2d')
  let id = String(index + 1).padStart(2, '0')
  for (let i = 0; i < 8; i++) {
    const bg = ['#132936', '#f8f2df', '#15262d', '#fef9e4', '#1b2027', '#ffcf47', '#041a23', '#f5f5ee'][i]
    const fg = ['#ecf4ec', '#163140', '#f0f4e5', '#191d25', '#fffefa', '#202837', '#9cfbe8', '#243337'][i]
    ctx.save()
    ctx.translate(0, i * 128)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 128)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'italic 900 84px sans-serif'
    if (i === 0 || i === 1) {
      ctx.fillText('AQUEDUCT', 297, 64, 391)
      ctx.fillStyle = i ? '#07849b' : '#3fe4ec'
      ctx.beginPath()
      ctx.moveTo(57, 10)
      ctx.bezierCurveTo(55, 24, 15, 62, 15, 81)
      ctx.bezierCurveTo(19, 133, 98, 131, 98, 81)
      ctx.bezierCurveTo(98, 61, 61, 22, 57, 10)
      ctx.fill()
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(54, 46)
      ctx.bezierCurveTo(50, 56, 34, 79, 34, 86)
      ctx.bezierCurveTo(35, 107, 78, 116, 78, 86)
      ctx.fill()
    }
    if (i === 2) {
      ctx.fillText(spec.name.toUpperCase(), 256, 65, 474)
    }
    if (i === 3) {
      ctx.strokeStyle = fg
      ctx.lineWidth = 5
      ctx.strokeRect(8, 9, 496, 110)
      ctx.font = 'bold 100px monospace'
      ctx.fillText('AQD · ' + id, 256, 66, 441)
    }
    if (i === 4 || i === 5) {
      ctx.fillStyle = i === 4 ? '#ec491c' : '#21272a'
      for (let x = -50; x <= 612; x += 96) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x + 50, 0)
        ctx.lineTo(x - 12, 128)
        ctx.lineTo(x - 62, 128)
        ctx.fill()
      }
    }
    if (i === 6) ctx.fillText('AQUEDUCT', 256, 65, 463)
    if (i === 7) {
      ctx.font = 'bold 106px sans-serif'
      ctx.fillText('UNIT   ' + id, 256, 65, 477)
    }
    ctx.restore()
  }
  const atlas = new T.CanvasTexture(canvas)
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 4
  return new T.MeshStandardMaterial({
    map: atlas,
    roughness: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}
