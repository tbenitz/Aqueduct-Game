// Aqueduct • Streamed river valleys. All coordinates, including heights and
// shortcuts, use the same seeded functions for rendering, tires, AI and maps.
import * as T from '../vendor/three.module.min.js'
const { abs, sin, cos, floor, sqrt, pow, PI, min, max } = Math,
  tau = 2 * PI
const mix = (a, b, t) => a + (b - a) * t,
  sat = (x) => max(0, min(1, x))
function smooth(a, b, x) {
  let t = sat((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function hash(x, y = 0) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function noise(x, y) {
  let i = floor(x),
    j = floor(y),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, y - j)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
const color = (c) => new T.Color(c)
const climates = [
  // grass, soil, rock, foliage type, peaks, lateral, hills
  [0x748844, 0xac905e, 0x93897b, 'fir', 1, 26, 12],
  [0x92ac5d, 0xaca888, 0x71747b, 'fir', 1.4, 36, 21],
  [0xdaac70, 0xe59456, 0xac6443, 'arid', 0.68, 32, 11],
  [0xb8b74d, 0xc69d58, 0x928372, 'field', 0.44, 19, 5],
  [0x978162, 0xbba68b, 0x75665b, 'mine', 0.88, 31, 12],
  [0xe1f2ff, 0xc9d9e7, 0x9faab7, 'snow', 1.15, 35, 17],
  [0x9ca15b, 0xa8a6a7, 0x898586, 'city', 0.42, 21, 5],
  [0xb6a269, 0xd49f69, 0x817a6e, 'mine', 0.56, 27, 8],
  [0x91b653, 0xe8d093, 0x989281, 'palm', 0.8, 31, 12],
  [0x6f914d, 0x997962, 0x666662, 'wood', 1.14, 37, 15],
  [0x7d985c, 0xa19982, 0x677177, 'dam', 1.28, 35, 20],
  [0x87b857, 0xe9d59d, 0x937875, 'palm', 0.54, 23, 7],
  [0x685953, 0x87483a, 0x423d3f, 'lava', 1.22, 32, 16],
  [0x98a65f, 0xb9a588, 0x77756d, 'track', 0.62, 19, 7],
]
const weatherPalette = {
  // zenith, horizon, fog density, sun color, intensity, sky light
  sunny: [0x0765a3, 0xb8d7ed, 0.00315, 0xffe6bd, 2.58, 1.69],
  fog: [0x95adc3, 0xe9e5d6, 0.014, 0xffe3c8, 1.18, 1.96],
  overcast: [0x616f80, 0xdddcd8, 0.005, 0xf1faff, 0.73, 2.27],
  rain: [0x536883, 0xd1d7de, 0.007, 0xe8efff, 0.72, 1.65],
  'heavy rain': [0x384967, 0x98a8c1, 0.0097, 0xe0e1ff, 0.48, 1.33],
  thunderstorm: [0x2a3349, 0x909cac, 0.009, 0xc3cdff, 0.48, 1.21],
  snow: [0x7a8fa9, 0xe9f0fa, 0.007, 0xedf8ff, 1.1, 1.9],
  blizzard: [0x8396af, 0xe3e9ec, 0.021, 0xdbedff, 0.53, 1.83],
  dust: [0xcc9665, 0xe7bb84, 0.013, 0xffcb84, 1.22, 1.4],
  sunset: [0x57477c, 0xffb973, 0.0038, 0xff9855, 2.58, 1.26],
  night: [0x050c23, 0x274064, 0.004, 0x90bfff, 0.52, 0.51],
}
function tex(canvas, repeat = true) {
  let t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
function sheet(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}
// Reuse CPU rasters across races. Each world owns and disposes its GPU textures.
const images = new Map()
function cached(key, make) {
  if (!images.has(key)) {
    if (images.size > 15) images.delete(images.keys().next().value)
    let image = make()
    images.set(key, [image.image, image.wrapS === T.RepeatWrapping])
    return image
  }
  return tex(...images.get(key))
}
function asphalt(mode) {
  let c = sheet(512, 1024),
    im = c.createImageData(512, 1024),
    d = im.data
  let rgb = [
    [68, 70, 71],
    [121, 99, 80],
    [155, 180, 196],
    [126, 125, 118],
    [99, 78, 60],
  ][mode]
  for (let y = 0, i = 0; y < 1024; y++)
    for (let x = 0; x < 512; x++, i += 4) {
      let edges = abs(x - 256),
        lanes = abs(edges - 118)
      let v =
        hash(x, y) * 51 +
        hash(x >> 1, y >> 1) * 18 +
        hash(x >> 4, y >> 4) * 6 -
        36 -
        12 * Math.exp(-((lanes - 39) ** 2) / 190) +
        smooth(215, 255, edges) * 19
      for (let k = 0; k < 3; k++) d[i + k] = rgb[k] + v
      d[i + 3] = 255
    }
  c.putImageData(im, 0, 0)
  for (let i = 0; i < 1800; i++) {
    let x = hash(i, 292) * 512,
      y = hash(i, 293) * 1024
    c.fillStyle = i % 2 ? '#302b251b' : '#ffffff10'
    c.fillRect(x, y, hash(i, 91) * 2, hash(i, 45) * 90)
  }
  if (mode === 0 || mode === 2 || mode === 3) {
    c.fillStyle = mode === 3 ? '#f8ae29' : '#ffbb31'
    c.fillRect(247, 0, 6, 1024)
    for (let y = 0; y < 1024; y += 512) c.fillRect(259, y, 6, 218)
    c.fillStyle = '#fff6e5'
    for (let x of [18, 487]) c.fillRect(x, 0, 7, 1024)
    for (let i = 0; i < 5400; i++) {
      c.fillStyle = '#352c2630'
      c.fillRect(hash(i) * 512, hash(i, 3) * 1024, hash(i, 2) * 5, hash(i, 71) * 6)
    }
  }
  if (mode === 3)
    for (let y = 0; y < 1024; y += 85) {
      c.fillStyle = '#0000003a'
      c.fillRect(0, y, 512, 2)
      c.fillRect(128, y, 2, 85)
      c.fillRect(384, y, 2, 85)
    }
  return tex(c.canvas)
}
function earth() {
  let c = sheet(512, 512),
    im = c.createImageData(512, 512)
  for (let y = 0, i = 0; y < 512; y++)
    for (let x = 0; x < 512; x++, i += 4) {
      let a = 196 + hash(x, y) * 65 + (hash(x >> 1, y >> 1) - 0.5) * 50 + (hash(x >> 3, y >> 3) - 0.5) * 30
      im.data[i] = im.data[i + 1] = im.data[i + 2] = a
      im.data[i + 3] = 255
    }
  c.putImageData(im, 0, 0)
  return tex(c.canvas)
}
// Individually drawn twig clusters on crossed foliage cards, also used for distant stands.
function canopy(type, variant) {
  let c = sheet(256, 512),
    n = variant * 101 + 354,
    r = () => hash(++n, 145)
  function line(x, y, u, v, t, k) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.strokeStyle = k
    c.lineWidth = t
    c.stroke()
  }
  line(128, 512, 128, 30, 6, '#472f1b')
  line(130, 512, 129, 30, 2, '#977657')
  if (type === 'palm') {
    c.lineCap = 'round'
    line(128, 509, 128, 107, 16, '#806341')
    for (let j = 0; j < 28; j++) {
      let a = j % 2 ? 1 : -1,
        dx = a * (32 + r() * 93),
        dy = -60 + r() * 193
      for (let i = 0; i < 46; i++) {
        let f = i / 46,
          x = 128 + dx * f,
          y = 101 - 50 * sin(f * PI) + dy * f * f
        line(
          x,
          y,
          x + a * (6 + r() * 10),
          y + 15 + r() * 30,
          3.7,
          j % 3 === 0 ? '#8aa328' : j % 3 === 1 ? '#596f28' : '#32532b',
        )
      }
    }
  } else if (variant === 1 || type === 'field' || type === 'city') {
    let autumn = type !== 'field' && type !== 'city'
    for (let j = 0; j < 120; j++) {
      let f = r(),
        x = 128 + (r() - 0.5) * 166 * sin(f * PI),
        y = 40 + f * 356
      line(128, y + 93, x, y, 2, '#594732')
      for (let i = 0; i < 150; i++) {
        const u = x + (r() - 0.5) * 66,
          v = y + (r() - 0.5) * 67,
          l = (u < 128 ? 24 : 36) + r() * 22
        c.fillStyle =
          'hsl(' + (autumn ? 34 + r() * 17 : 78 + r() * 15) + ',' + (autumn ? 83 : 39) + '%,' + l + '%)'
        c.fillRect(u, v, 2 + r() * 8, 3 + r() * 11)
      }
    }
  } else {
    for (let j = 0; j < 128; j++) {
      let f = 1 - j / 128,
        x = 128,
        y = 6 + f * 421,
        dx = (j % 2 ? 1 : -1) * (0.32 + 0.68 * r()) * (9 + 106 * f ** 0.83),
        dy = 5 + f * 38 * r()
      let h = variant === 2 ? 151 : 110
      for (let i = 0; i < 46; i++) {
        let g = r(),
          u = x + dx * g,
          v = y + dy * (1 - (g - 1) ** 2) + g * 10
        let l = 11 + 16 * r() + g * 13 + max(0, dx) * 0.12
        let k = type === 'snow' && i > 28 ? '#dce9f3' : 'hsl(' + h + ',31%,' + l + '%)'
        line(u, v, u + dx * 0.16 * (0.5 + r()), v + r() * 31 - 12, 2.3 + r() * 2.7, k)
      }
    }
  }
  return tex(c.canvas, false)
}
function atlas() {
  const c = sheet(1024, 256)
  for (let i = 0; i < 4; i++) {
    let x = i * 256
    c.fillStyle = '#e5eef0'
    c.fillRect(x, 0, 256, 256)
    c.fillStyle = ['#1e5248', '#34435a', '#ed9824', '#b73b24'][i]
    c.fillRect(x + 6, 6, 244, 244)
    c.fillStyle = '#fff'
    c.font = 'bold 42px sans-serif'
    c.textAlign = 'center'
    c.fillText(['RIDGE', 'SPRING', 'CAUTION', 'GRADE'][i], x + 128, 57)
    c.font = 'bold 120px sans-serif'
    c.fillText(['↑', 'H₂O', '↱', '!'][i], x + 128, 179)
    c.font = 'bold 26px sans-serif'
    c.fillText(['MAIN ROAD', 'FILL POINT', 'ROUGH TRAIL', 'SLOW'][i], x + 128, 230)
  }
  return tex(c.canvas, false)
}
// Static scenery is baked once per road section. Geometry uses shared materials.
class Batch {
  constructor() {
    this.p = []
    this.i = []
    this.c = []
    this.uv = []
  }
  v(x, y, z, k, u = 0, v = 0) {
    this.p.push(x, y, z)
    this.c.push(k.r, k.g, k.b)
    this.uv.push(u, v)
    return this.p.length / 3 - 1
  }
  quad(a, b, c, d) {
    this.i.push(a, b, d, b, c, d)
  }
  face(a, b, c, d, k, left = 0, right = 1) {
    this.quad(
      this.v(...a, k, left, 0),
      this.v(...b, k, right, 0),
      this.v(...c, k, right, 1),
      this.v(...d, k, left, 1),
    )
  }
  box(x, y, z, w, h, d, k) {
    const a = x - w / 2,
      b = x + w / 2,
      l = z - d / 2,
      r = z + d / 2,
      u = y - h / 2,
      v = y + h / 2
    this.face([a, u, r], [b, u, r], [b, v, r], [a, v, r], k)
    this.face([b, u, l], [a, u, l], [a, v, l], [b, v, l], k)
    this.face([a, u, l], [a, u, r], [a, v, r], [a, v, l], k)
    this.face([b, u, r], [b, u, l], [b, v, l], [b, v, r], k)
    this.face([a, v, r], [b, v, r], [b, v, l], [a, v, l], k)
    this.face([a, u, l], [b, u, l], [b, u, r], [a, u, r], k)
  }
  line(x, y, z, u, v, w, th, k) {
    const a = new T.Vector3(u - x, v - y, w - z),
      b = new T.Vector3(-a.z, 0, a.x).normalize().multiplyScalar(th)
    const c = new T.Vector3().crossVectors(a, b).normalize().multiplyScalar(th)
    for (let i = 0; i < 4; i++) {
      let p = [b, c, b.clone().negate(), c.clone().negate()],
        j = p[i],
        l = p[(i + 1) % 4]
      this.face(
        [x + j.x, y + j.y, z + j.z],
        [x + l.x, y + l.y, z + l.z],
        [u + l.x, v + l.y, w + l.z],
        [u + j.x, v + j.y, w + j.z],
        k,
      )
    }
  }
  drum(x, y, z, r, h, k, n = 12) {
    const center = this.v(x, y + h, z, k)
    for (let i = 0; i < n; i++) {
      let a = (i * tau) / n,
        b = ((i + 1) * tau) / n,
        ax = x + r * cos(a),
        az = z + r * sin(a),
        bx = x + r * cos(b),
        bz = z + r * sin(b)
      this.face([ax, y, az], [ax, y + h, az], [bx, y + h, bz], [bx, y, bz], k)
      this.i.push(center, this.p.length / 3 - 2, this.p.length / 3 - 3)
    }
  }
  mesh(group, mat, shadows = false) {
    if (!this.i.length) return
    const g = new T.BufferGeometry()
    g.setIndex(this.i)
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.receiveShadow = true
    m.castShadow = shadows
    group.add(m)
    return m
  }
}

let lastSky
function atmosphere(weather, palette, dir) {
  if (lastSky?.weather === weather) return lastSky.canvas
  const W = 768,
    H = W / 2,
    c = sheet(W, H),
    pixels = c.createImageData(W, H)
  const top = color(palette[0]),
    low = color(palette[1]),
    cloud = color(weather === 'sunset' ? 0xffd4b3 : weather === 'night' ? 0x364157 : 0xfffaf3)
  let base = new T.Color(),
    shade = new T.Color(),
    night = weather === 'night',
    setting = weather === 'sunset'
  for (let y = 0; y < H; y++) {
    const lat = ((H / 2 - y) * PI) / H,
      h = sin(lat),
      r = cos(lat)
    base
      .copy(low)
      .lerp(top, smooth(-0.08, 0.46, h) ** 0.61)
      .multiplyScalar(h < 0 ? mix(0.83, 0.21, smooth(0, -0.4, h)) : 1)
    for (let x = 0; x < W; x++) {
      const lon = (x / W - 0.5) * tau,
        u = cos(lon) * r,
        v = sin(lon) * r,
        k = 4 / (max(h, 0) + 0.06),
        a = u * k,
        b = v * k
      const d = u * dir.x + h * dir.y + v * dir.z
      if (h > 0) {
        let f =
          noise(a, b) * 0.54 +
          noise(a * 2.1, b * 2.1) * 0.25 +
          noise(a * 4.2, b * 4.2) * 0.115 +
          noise(a * 8.4, b * 8.4) * 0.06 +
          noise(a * 17, b * 17) * 0.035
        let fog = smooth(0.482, 0.69, f) * smooth(0.01, 0.19, h)
        shade
          .copy(base)
          .lerp(cloud, fog * (0.68 + 0.21 * noise(a + 6, b)) * (weather === 'sunny' || setting ? 1 : 0.35))
        shade.r += pow(max(0, d), 10) * 0.22
        shade.g += pow(max(0, d), 11) * 0.15
        shade.b += pow(max(0, d), 13) * 0.07
        let glare = pow(max(0, d), 190) * 0.59 + smooth(0.9995, 0.99984, d) * 2
        if (night && hash(x, y) > 0.997) glare += hash(y + 9, x) * 0.9
        shade.addScalar(glare)
      } else shade.copy(base)
      shade.convertLinearToSRGB()
      let i = (y * W + x) * 4
      pixels.data[i] = shade.r * 255
      pixels.data[i + 1] = shade.g * 255
      pixels.data[i + 2] = shade.b * 255
      pixels.data[i + 3] = 255
    }
  }
  c.putImageData(pixels, 0, 0)
  lastSky = { weather, canvas: c.canvas }
  return c.canvas
}
// The inexpensive environment map above lights the vehicles. The visible
// sky is evaluated at display resolution only where the depth buffer is clear.
// A single 256² byte texture supplies a tilted, wind-advected octave stack.
function createSky(world, dir) {
  const p = world.palette,
    night = world.weather === 'night',
    sunset = world.weather === 'sunset'
  const table = new Uint8Array(256 * 256)
  for (let i = 0; i < table.length; i++) table[i] = 255 * hash(i, 593)
  const noiseTex = (world.noiseTex = new T.DataTexture(table, 256, 256, T.RedFormat))
  noiseTex.minFilter = noiseTex.magFilter = T.LinearFilter
  noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping
  noiseTex.needsUpdate = true
  let mat = (world.mat.sky = new T.ShaderMaterial({
    depthWrite: false,
    side: T.BackSide,
    depthFunc: T.LessEqualDepth,
    uniforms: {
      grain: { value: noiseTex },
      clock: { value: 0 },
      lightDir: { value: dir },
      high: { value: color(p[0]) },
      low: { value: color(p[1]) },
      glow: { value: color(p[3]) },
      cloudTint: { value: color(night ? 0x17284b : sunset ? 0xffcca0 : 0xfff9ef) },
      amount: { value: night ? 0.5 : world.weather === 'sunny' ? 0.49 : sunset ? 0.45 : 0.32 },
      intensity: { value: night ? 0.18 : p[4] * 0.42 },
      night: { value: night ? 1 : 0 },
    },
    vertexShader: `varying vec3 ray;
   void main(){
    ray=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
   }`,
    fragmentShader: `varying vec3 ray;
   uniform sampler2D grain;
   uniform vec3 high,low,lightDir,glow,cloudTint;
   uniform float clock,amount,intensity,night;
   float n(vec2 p){
    vec2 f=fract(p);
    return texture2D(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
   }
   void main(){
    vec3 d=normalize(ray);
    float h=max(d.y,0.),l=max(dot(lightDir,d),0.);
    vec3 sky=mix(low,high,1.-exp(-4.7*h));
    sky+=glow*intensity*(.32*pow(l,5.)+.83*pow(l,62.)+4.*pow(l,968.)+2.3*smoothstep(.99976,.99994,l));
    vec2 base=d.xz*(1.93/(h+.23))+vec2(11.+clock*.009,4.);
    mat2 rot=mat2(1.65,-1.17,1.17,1.65);
    vec2 uv=base+vec2(n(base*.92+4.),n(base+11.))*.87;
    float f=.0,w=.49;
    for(int i=0;i<7;i++){
     f+=n(uv)*w;uv=rot*uv+vec2(2.68,5.19);w*=.52;
    }
    float cover=smoothstep(amount-.036,amount+.118,f)*smoothstep(.003,.157,h);
    float light=smoothstep(.15,.83,.43+n(base*1.24+lightDir.xz*.33)*.75-f*.56);
    vec3 shaded=mix(low*.68,cloudTint,.42+.52*light)*(.71+intensity*.42);
    shaded+=glow*intensity*(.14+pow(l,7.))*(1.-smoothstep(amount+.021,amount+.155,f));
    if(night>.5){
     vec2 coord=d.xz/(.58+d.y)*920.;
     float stars=step(.997,texture2D(grain,(floor(coord)+.5)/256.).r);
     sky+=stars*(1.-smoothstep(.12,.47,length(fract(coord)-.5)))*smoothstep(.04,.32,h);
    }
    gl_FragColor=vec4(mix(sky,shaded,cover),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
  }))
  const mesh = new T.Mesh(new T.BoxGeometry(2, 2, 2), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 1000
  world.group.add(mesh)
}
function waterMaterial(palette, dir, region) {
  return new T.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      sun: { value: dir },
      haze: { value: color(palette[1]) },
      blue: {
        value: color(
          region === 12 ? 0xd74b17 : [8, 11].includes(region) ? 0x179eb4 : 0x176d7b,
        ).multiplyScalar(palette[5] * 0.56),
      },
      density: { value: palette[2] },
    },
    vertexShader: `varying vec3 p; void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
    fragmentShader: `varying vec3 p; uniform vec3 haze,blue,sun; uniform float t,density;
  float hash(vec2 a){vec3 b=fract(a.xyx*vec3(.1031,.1030,.0973));b+=dot(b,b.yzx+33.33);return fract((b.x+b.y)*b.z);}
  float n(vec2 a){
    vec2 i=floor(a),f=fract(a); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  void main(){
    vec3 eye=cameraPosition-p;float d=length(eye);eye/=d;
    vec2 q=p.xz*vec2(.8,2.9);
    float wave=n(q*.72+t*.56)*.11+n(q*2.3-t*.92)*.08;
    vec3 normal=normalize(vec3(wave-.08,1.,.12*n(q+vec2(2.,-t))-.06));
    vec3 ref=reflect(-eye,normal);
    float rim=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
    vec3 light=mix(haze*.15,haze*.8,smoothstep(.06,.2,ref.y-.1*n(ref.xz*29.)));
    vec3 col=mix(blue*(wave*3.+.72),light,rim*.83)+pow(max(0.,dot(sun,ref)),165.)*1.67;
    gl_FragColor=vec4(mix(col,haze,1.-exp(-density*density*d*d)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
  })
}
// The horizon is three 360° ridgelines. Moving the group with the truck keeps
// angular detail stable, even after many kilometers of streamed roadway.
function mountainRing(world) {
  const { climate: cl, seed } = world,
    ring = new Batch(),
    cols = world.quality > 1 ? 490 : world.quality === 1 ? 318 : 211
  const base = color(cl[2]).lerp(color(0x334b68), 0.72),
    trees = color(0x1c3d47),
    snow = color(0xf7f8ff)
  const hot = ['arid', 'lava', 'palm', 'mine'].includes(cl[3])
  const rock = hot ? color(cl[2]) : base
  for (let band = 0; band < 3; band++) {
    let rows = [6, 9, 12][band]
    for (let i = 0; i <= rows; i++) {
      const t = i / rows
      for (let j = 0; j <= cols; j++) {
        let a = (j * tau) / cols + (1 - t) * sin((j * tau * 13) / cols + band) * 0.029,
          x = sin(a),
          z = cos(a),
          q = (seed % 101) + band * 114
        let ridge = (u, v) => 1 - 2 * abs(noise(x * u + q + v, z * u + q - v) - 0.5)
        let broad = noise(x * 3.33 + q, z * 3.33 - q),
          g = ridge(8.6, 4),
          h = ridge(23.8, 1.7),
          v = ridge(61, 2)
        let high = 0.08 + broad * 0.41 + g * 0.275 + h * 0.147 + v * 0.088 + hash(j % cols, band) * 0.038
        const r = [173, 239, 364][band] + [64, 100, 132][band] * t + (h * 0.48 + g * 0.52) * 42 * t
        let cut =
          noise(x * 32 + t * 2 + q, z * 32 - q + t) * 0.68 + noise(x * 93 + q + t * 4, z * 93 - q) * 0.32
        let peak = high * (0.58 + 0.57 * t) + (0.14 * cut - 0.07)
        const valley = 0.32 + 0.31 * smooth(0, 0.84, 1 + z) + 0.27 * abs(sin(a * 5.3 - 0.12)) + 0.08 * g
        const strength = cl[4] > 0.85 && cl[3] !== 'snow' && world.region !== 1 ? valley : max(0.58, valley)

        let y =
          ([5, 11, 19][band] + [34, 78, 126][band] * high) * cl[4] * t ** 1.43 * strength +
          12 * (cut - 0.53) * t
        if (!i) y = -13
        let k = hot
          ? rock.clone().lerp(color(0xd0a783), v * 0.27)
          : trees.clone().lerp(rock, smooth(0.08, 0.81, band * 0.19 + t * 0.51 + cut * 0.32 - 0.31))
        if (!hot)
          k.lerp(
            snow,
            smooth(
              0.704,
              0.838,
              t * 0.36 + band * 0.128 + peak * 0.53 + cut * 0.35 - 0.381 + (cl[3] === 'snow' ? 0.28 : 0),
            ),
          )
        k.multiplyScalar(0.56 + 0.4 * cut + 0.42 * h + 0.23 * hash(j % cols, i))
        if (!hot && band === 0) k.lerp(color(0x4d725f), 0.33)
        let id = ring.v(x * r, y, z * r, k, x * r * 0.053 + z * r * 0.036, y * 0.051)
        if (i && j) ring.quad(id - cols - 2, id - cols - 1, id, id - 1)
      }
    }
  }
  return ring.mesh(world.group, world.mat.far)
}
export class World {
  constructor(scene, { region = 0, seed = 33, weather = 'sunny', mode = 0, quality = 1, trial = 0 } = {}) {
    Object.assign(this, { scene, region, mode, quality, trial, weather, seed: Math.floor(seed) || 0 })
    this.climate = climates[region] || climates[0]
    this.type = this.climate[3]
    this.group = new T.Group()
    scene.add(this.group)
    this.chunks = new Map()
    this.legs = new Map()
    this.mat = {}
    this.palette = weatherPalette[weather] || weatherPalette.sunny
    const p = this.palette,
      dir = new T.Vector3(
        0.79,
        weather === 'sunset' ? 0.18 : 0.84,
        weather === 'sunset' ? -0.69 : 0.33,
      ).normalize()
    this.sunDir = dir
    this.env = tex(atmosphere(weather, p, dir), false)
    this.env.mapping = T.EquirectangularReflectionMapping
    createSky(this, dir)
    scene.background = scene.environment = this.env
    scene.environmentIntensity = 0.39
    scene.fog = new T.FogExp2(p[1], p[2])
    const sky = new T.HemisphereLight(weather === 'sunset' ? 0xffdeca : 0xd4ebff, 0x978671, p[5])
    let sun = (this.sun = new T.DirectionalLight(p[3], p[4]))
    this.group.add(sun, sky, sun.target)
    if (quality > 0) {
      sun.castShadow = true
      sun.shadow.mapSize.setScalar(quality > 1 ? 2048 : 1024)
      let range = quality > 1 ? 54 : 32
      Object.assign(sun.shadow.camera, {
        left: -range,
        right: range,
        top: range,
        bottom: -range,
        near: 1,
        far: 240,
      })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.normalBias = 0.038
      sun.shadow.bias = -0.00024
    }
    const mat = this.mat
    mat.far = new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      map: cached('earth', earth),
    })
    mat.far.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        T.ShaderChunk.fog_fragment.replaceAll('fogDensity', '(fogDensity * 0.64)'),
      )
    }
    mat.far.customProgramCacheKey = () => 'alpine'
    this.ring = mountainRing(this)
    mat.prop = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    mat.ground = new T.MeshLambertMaterial({ vertexColors: true, map: mat.far.map })
    mat.grass = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
    mat.sign = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      map: cached('sign', atlas),
    })
    for (let i = 0; i < 3; i++)
      mat['tree' + i] = new T.MeshLambertMaterial({
        side: T.DoubleSide,
        alphaTest: 0.42,
        vertexColors: true,
        map: cached(this.type + i, () => canopy(this.type, i)),
      })
    mat.lake = waterMaterial(p, dir, region)
    this.lake = new T.Mesh(new T.PlaneGeometry(1900, 1900), mat.lake)
    this.lake.rotation.x = -PI / 2
    this.group.add(this.lake)
    this.lake.position.y = -4
    this.lake.renderOrder = 5
    this.rain = /rain|thunder/.test(weather)
    if (this.rain || /snow|blizzard|dust/.test(weather)) {
      let n = (quality + 1) * (/heavy|blizzard|thunder/.test(weather) ? 1400 : 500)
      let v = new Float32Array(n * (this.rain ? 6 : 3))
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(v, 3))
      mat.storm = this.rain
        ? new T.LineBasicMaterial({ color: 0xd9e9ff, opacity: 0.4, transparent: true, depthWrite: false })
        : new T.PointsMaterial({
            size: weather === 'dust' ? 0.16 : 0.067,
            color: weather === 'dust' ? 0xffcc96 : 0xffffff,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          })
      this.storm = this.rain ? new T.LineSegments(g, mat.storm) : new T.Points(g, mat.storm)
      this.storm.frustumCulled = false
      this.group.add(this.storm)
    }
    this.update(0, 0, 0, 0)
  }
  leg(j) {
    if (this.legs.has(j)) return this.legs.get(j)
    const seed = this.seed + this.region * 571,
      cl = this.climate
    const anchor = (k) =>
      k === 0 || (this.mode === 8 && k === 1) ? 0 : (hash(k, seed + 102) - 0.5) * cl[5] * 1.21
    const level = (k) => (k === 0 || (this.mode === 8 && k === 1) ? 0 : hash(k, seed + 61) * cl[6] * 0.66)
    const r = {
      x0: anchor(j),
      x1: anchor(j + 1),
      y0: level(j),
      y1: level(j + 1),
      bend: cl[5] * (j === 0 ? 1 : (hash(j, seed + 65) > 0.5 ? 1 : -1) * (0.78 + 0.48 * hash(j, seed + 78))),
      hill: cl[6] * (j === 0 ? 0.38 : 0.45 + hash(j, seed + 73) * 0.58),
      bridge:
        (this.region === 8 ||
          this.region === 10 ||
          (this.region === 0 && j === 0 && this.mode !== 8) ||
          j % 3 === 1) &&
        this.mode !== 7,
      lane: [4, 7, 9, 12].includes(this.region) ? 1 : this.region === 5 ? 2 : this.region === 6 ? 3 : 0,
    }
    if (this.mode === 8 && j === 0) {
      r.bridge = false
      r.x1 = 0
      r.bend = 0
      r.hill = 0
      r.y1 = 0
      r.lane = 0
    }
    this.legs.set(j, r)
    return r
  }
  profile(s) {
    let j = floor(s / 220),
      l = this.leg(j),
      a = s - j * 220
    let margin = this.mode === 7 ? 58 : 17,
      v = sat((a - margin) / (220 - margin * 2))
    let t = v * v * (3 - 2 * v),
      arc = sin(v * PI) ** 2
    let straight = mix(l.x0, l.x1, t),
      x = straight + l.bend * arc
    let y = mix(l.y0, l.y1, t) + l.hill * arc
    if (this.mode === 3 || (this.region === 13 && this.mode !== 8)) {
      let ramp = (a - 64) % 94
      if (ramp >= 0 && ramp < 29) y += min(ramp * 0.245, max(0, (29 - ramp) * 0.72))
    }
    if (this.mode === 8 && j === 0) {
      if (this.trial === 2) y += smooth(45, 119, a) * smooth(204, 136, a) * 14
      if (this.trial === 4)
        y += smooth(45, 59, a) * smooth(194, 175, a) * (0.11 * sin(a * 1.94) + 0.051 * sin(a * 3.45))
    }
    const dock = smooth(34, 15, min(a, 220 - a))
    return {
      x,
      y,
      straight,
      dock,
      a,
      j,
      l,
      s,
      w: 6 + dock * (this.mode === 7 ? 0 : 4.2),
      cross: l.bridge ? smooth(68, 91, a) * smooth(150, 132, a) : 0,
    }
  }
  road(s) {
    const p = this.profile(s)
    return { x: p.x, y: p.y, z: -s, yaw: -Math.atan((this.profile(s + 0.1).x - this.profile(s - 0.1).x) * 5) }
  }
  shortcut(s) {
    const p = this.profile(s)
    return {
      x: p.straight,
      y: this.height(p.straight, -s),
      z: -s,
      yaw: -Math.atan((this.profile(s + 0.1).straight - this.profile(s - 0.1).straight) * 5),
    }
  }
  ground(p, x) {
    const d = x - p.x,
      b = abs(d),
      a = abs(x - p.straight),
      s = p.s
    if (this.mode === 7 && Math.hypot(x, s) < 55) return 0
    let y = p.y,
      m = abs(p.a - 110)
    if (this.mode === 8 && p.j === 0 && this.trial === 3)
      y += max(-12, min(12, d)) * 0.27 * smooth(45, 79, p.a) * smooth(196, 168, p.a)
    if (p.l.lane === 1) y += (1 - p.dock) * (sin(s * 2.8) * 0.018 + sin(x * 1.7 + s * 2.17) * 0.022)
    if (this.mode === 2) y += smooth(52, 73, m) * smooth(91, 79, m) * 0.075 * cos(s * 2.8)
    if (this.type === 'city' && m < 3) y += 0.13 * smooth(3, 1, m)
    if (b <= p.w) return y
    let f = smooth(p.w + 1, p.w + 10, b) * (1 - p.dock * smooth(47, 32, b))
    let k = noise(x * 0.04 + (this.seed % 71), s * 0.044)
    let sig = sin(s * 0.043 + this.region),
      hill = noise(x * 0.012 + 2, s * 0.017)
    let coast = ['city', 'field', 'track', 'mine'].includes(this.type)
      ? 0
      : this.region === 8
        ? 0.99
        : smooth(0.18, 0.72, 0.61 + 0.46 * sig)
    let mountain = (d > 0 ? 1 - coast : 1) * this.climate[4]
    let elev =
      mountain *
      max(0, b - 10) *
      (hill * 0.58 + 0.03 + sin(b * 0.073 + s * 0.01) * 0.053) *
      (0.78 - 0.17 * smooth(29, 109, b)) *
      (1 - smooth(127, 262, b))
    if (this.type === 'mine') elev = 4 * floor(elev / 4)
    if (this.type === 'city' || this.type === 'field' || this.type === 'track') elev *= 0.07
    let land = y + f * (elev + 2 * (k - 0.51) + 0.16 * sin(x * 1.8 + s * 0.6))
    if (d > 0)
      land = mix(land, -4.43 + 0.09 * k, coast * smooth(9, 27 + 6 * k, b) * (1 - p.dock * smooth(46, 30, b)))
    let trail =
      p.y - 1.9 * smooth(26, 89, p.a) * smooth(192, 132, p.a) + 0.1 * sin(s * 1.09) + 0.05 * sin(3 * x + s)
    land = mix(land, trail, smooth(10, 3.2, a) * smooth(p.w, p.w + 5, b))
    land = mix(
      land,
      -4.48 + 0.1 * k,
      smooth(45, 13, m + (k - 0.5) * 10 + sin(x * 0.053) * 7) *
        Number(p.l.bridge) *
        smooth(6.55, 10, b) *
        smooth(3.3, 9, a),
    )
    if (this.mode === 7) land *= smooth(55, 74, Math.hypot(x, s))
    return land
  }
  height(x, z) {
    return this.ground(this.profile(-z), x)
  }
  surface(x, z) {
    if (this.mode === 7 && Math.hypot(x, z) < 55) return 'asphalt'
    let p = this.profile(-z),
      b = abs(x - p.x)
    if (b <= p.w) return ['asphalt', this.type === 'wood' ? 'mud' : 'gravel', 'ice', 'cobblestones'][p.l.lane]
    if (this.ground(p, x) < -4) return 'water'
    if (abs(x - p.straight) < 4.2)
      return this.type === 'snow' ? 'snow' : this.rain || this.type === 'wood' ? 'mud' : 'dirt'
    if (b < p.w + 2 || (p.dock > 0.5 && b < 16)) return 'gravel'
    if (this.type === 'snow' || /snow|blizzard/.test(this.weather)) return 'snow'
    if (['arid', 'palm'].includes(this.type)) return 'sand'
    if (['mine', 'lava', 'dam'].includes(this.type) || b > 44) return 'rock'
    return this.type === 'wood' || this.rain ? 'mud' : 'grass'
  }
  roadMat(lane) {
    const id = 'road' + lane,
      wet = this.rain || lane === 2
    return (this.mat[id] ??= new T.MeshStandardMaterial({
      map: cached('road' + lane, () => asphalt(lane)),
      vertexColors: true,
      color: wet ? 0xb5bfd1 : 0xffffff,
      roughness: wet ? 0.31 : 0.87,
      metalness: wet ? 0.18 : 0.02,
    }))
  }
  build(index) {
    const start = index * 110,
      end = start + 110,
      quality = this.quality,
      type = this.type,
      region = this.region,
      arena = this.mode === 7
    const terrain = new Batch(),
      lane = new Batch(),
      prop = new Batch(),
      trees = [new Batch(), new Batch(), new Batch()],
      sign = new Batch(),
      grass = new Batch()
    let seed = this.seed + index * 12387,
      r = () => hash(seed++, 511)
    const group = new T.Group(),
      solid = [],
      ground = (x, s) => this.height(x, -s)
    const white = color(0xffffff),
      soil = color(this.climate[1]),
      green = color(this.climate[0]),
      stone = color(this.climate[2]),
      pale = color(0xe7e6db),
      dark = color(0x373939),
      steel = color(0x989da1),
      wood = color(0x6e4e37),
      orange = color(0xf5aa27),
      red = color(0xa93d25)
    let offsets = [
      0, 1, 2, 3.5, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 32, 35, 39, 43, 48, 54, 62, 72, 86, 105,
      135, 166, 205, 280, 350,
    ]
    if (quality === 0)
      offsets = [0, 1, 3.5, 7, 9, 12, 15, 19, 23, 27, 33, 39, 48, 62, 80, 100, 136, 173, 225, 315]
    const all = [
      ...offsets
        .slice(1)
        .reverse()
        .map((x) => -x),
      ...offsets,
    ]
    const highRes =
      (this.mode === 8 && this.trial === 4 && start >= 0 && start < 220) ||
      this.mode === 3 ||
      this.mode === 2 ||
      this.region === 13
    const rows = highRes ? (this.mode === 8 ? 220 : 110) : [40, 63, 88, 110][quality]
    const route = this.profile(start + 1).l.lane
    for (let i = 0; i <= rows; i++) {
      const s = start + (110 * i) / rows,
        p = this.profile(s)
      for (let j = 0; j < all.length; j++) {
        let o = all[j],
          d = o === 0 ? 0 : o > 0 ? o + p.w : o - p.w,
          x = p.x + d,
          y = this.ground(p, x),
          edge = abs(o)
        let hill = smooth(5, 32, y - p.y),
          n = noise(x * 0.092, s * 0.11),
          n2 = noise(x * 0.026 + 41, s * 0.035),
          mixRock = smooth(0.39, 0.7, n2 * 0.8 + n * 0.2)
        let k = green
          .clone()
          .lerp(soil, mixRock * 0.68)
          .lerp(stone, max(hill, smooth(26, 72, edge) * n * 0.9))
        if (type === 'city' && edge > 1 && edge < 39) k.copy(steel).multiplyScalar(0.69)
        if (type === 'mine') k.lerp(stone, n2 * 0.8)
        let shoulder = 1 - smooth(1, 2.7, edge),
          turnout = p.dock * smooth(18, 15, abs(d))
        if (this.mode === 7 && Math.hypot(x, s) < 55) k.copy(steel)
        if (type === 'city' && abs(p.a - 110) < 6) k.copy(steel)
        if (/snow|blizzard/.test(this.weather)) k.lerp(white, 0.64)
        k.lerp(soil, max(shoulder, turnout))
        if (abs(x - p.straight) < 6)
          k.lerp(
            soil.clone().multiplyScalar(0.42 + 0.17 * n),
            smooth(5.2, 3.55, abs(x - p.straight)) * smooth(p.w, p.w + 1, abs(d)),
          )
        if (type === 'field' && edge > 10) k.multiplyScalar(0.76 + 0.24 * sin(x * 1.95))
        if (this.rain) k.multiplyScalar(0.74)
        k.multiplyScalar((0.79 + 0.53 * n + 0.21 * r()) * (0.75 + 0.3 * n2))
        const id = terrain.v(x, y, -s, k, x * 0.09, s * 0.09)
        if (i && j) terrain.quad(id - all.length - 1, id - all.length, id, id - 1)
      }
      let edge = p.w
      for (let j = 0; j < 5; j++) {
        const d = (j - 2) * 0.5 * edge,
          x = p.x + d
        let id = lane.v(x, this.ground(p, x) + 0.026, -s, white, j / 4, s / 24)
        if (i && j) lane.quad(id - 6, id - 5, id, id - 1)
      }
    }
    seed = this.seed + index * 12387 + 24273
    const inside = (x, s, r = 0) => arena && Math.hypot(x, s) < 56 + r
    const block = (x, s, r) => {
      solid.push({ x, z: -s, r })
    }
    const safe = (x, s, r = 0) => {
      const p = this.profile(s)
      return (
        !inside(x, s, r) &&
        abs(x - p.x) > p.w + 2 + r &&
        abs(x - p.straight) > 5 + r &&
        (!p.dock || abs(x - p.x) > 18 + r) &&
        ground(x, s) > -3.9
      )
    }
    function pole(x, y, s, h, c) {
      prop.box(x, y + h * 0.46, -s, 0.18, h * 1.13, 0.18, c)
    }
    function barrierLine(s, side) {
      let a = this.profile(s),
        b = this.profile(s + 5),
        x = a.x + side * 6.59,
        u = b.x + side * 6.59
      if (inside(x, s) || abs(x - a.straight) < 5 || abs(u - b.straight) < 5) return
      let y = ground(x, s),
        v = ground(u, s + 5)
      pole(x, y, s, 0.84, steel)
      prop.line(x, y + 0.63, -s, u, v + 0.63, -s - 5, 0.14, steel)
      prop.line(x, y + 0.77, -s, u, v + 0.77, -s - 5, 0.038, pale)
      prop.box(x, y + 0.85, -s, 0.15, 0.16, 0.16, orange)
      block(x, s, 0.2)
    }
    for (let s = start; s < end; s += 5) {
      let p = this.profile(s)
      if (p.dock > 0.06 || inside(p.x, s, 7)) continue
      let side = p.l.bend > 0 ? 1 : -1
      if (p.l.bridge && abs(p.a - 110) <= 35) {
        barrierLine.call(this, s, 1)
        barrierLine.call(this, s, -1)
        if (abs(p.a - 110) === 15)
          for (let side of [-1, 1]) {
            let x = p.x + side * 6.68,
              y = p.y
            prop.box(x, y + 3.68, -s, 0.58, 10.4, 0.69, red)
            prop.box(x, y + 8.9, -s, 0.74, 0.18, 0.78, pale)
            prop.box(x, y + 7.53, -s, 0.63, 0.41, 0.73, orange)
            if (side > 0) {
              prop.box(p.x, y + 7.2, -s, 13.5, 0.58, 0.52, red)
              prop.box(p.x, y + 8.64, -s, 13.5, 0.36, 0.52, red)
              for (let q = 0; q < 8; q++)
                prop.line(
                  p.x - 6.68 + q * 1.67,
                  y + 7.4 + (q % 2) * 1.12,
                  -s,
                  p.x - 6.68 + (q + 1) * 1.67,
                  y + 8.52 - (q % 2) * 1.12,
                  -s,
                  0.14,
                  red,
                )
            }
            for (let i = -15; i <= 15; i += 5) {
              const x2 = this.profile(s + i).x + side * 6.69
              prop.line(x, y + 8.32, -s, x2, ground(x2, s + i) + 0.77, -s - i, 0.066, pale)
            }
            block(x, s, 0.36)
          }
      } else if (s % 10 === 0) {
        const x = p.x + side * 6.58,
          y = ground(x, s)
        pole(x, y, s, 1, pale)
        prop.box(x, y + 0.82, -s, 0.19, 0.22, 0.19, dark)
        prop.box(x, y + 0.86, -s + 0.1, 0.13, 0.07, 0.019, orange)
      }
      if (s % 110 === 35) {
        let x = p.x + side * 7.4,
          y = ground(x, s),
          id = p.a > 110 ? 1 : 0
        if (p.j % 3 === 1 && id === 0) id = 3
        pole(x, y, s, 1.34, steel)
        sign.face(
          [x - 1, y + 1.3, -s],
          [x + 1, y + 1.3, -s],
          [x + 1, y + 3.3, -s],
          [x - 1, y + 3.3, -s],
          white,
          id / 4 + 0.002,
          (id + 1) / 4 - 0.002,
        )
      }
    }
    for (let s = start; s < end; s += 27.5) {
      let p = this.profile(s),
        side = p.l.bend > 0 ? 1 : -1,
        x = p.x + side * 12
      if (abs(x - p.straight) < 5) x = p.x - side * 12
      let y = ground(x, s)
      if (
        p.dock ||
        inside(x, s) ||
        y < -3 ||
        p.cross > 0.1 ||
        ['wood', 'palm', 'arid', 'lava', 'snow'].includes(type)
      )
        continue
      const u = this.profile(s + 27.5),
        x2 = u.x + (x - p.x),
        y2 = ground(x2, s + 27.5)
      pole(x, y, s, 7.5, wood)
      block(x, s, 0.14)
      prop.box(x, y + 7, -s, 2.85, 0.14, 0.15, wood)
      for (let i = -1; i <= 1; i += 2) {
        prop.box(x + i * 1.19, y + 7.16, -s, 0.13, 0.26, 0.14, steel)
        if (
          !u.dock &&
          y2 > -3 &&
          abs(x2 - u.straight) >= 5 &&
          !inside(x2, s + 27.5) &&
          p.j === u.j &&
          u.cross <= 0.1
        )
          for (let j = 0; j < 6; j++) {
            let a = j / 6,
              b = (j + 1) / 6
            prop.line(
              mix(x, x2, a) + i * 1.19,
              mix(y, y2, a) + 7.27 - 0.83 * sin(a * PI),
              -s - 27.5 * a,
              mix(x, x2, b) + i * 1.19,
              mix(y, y2, b) + 7.27 - 0.83 * sin(b * PI),
              -s - 27.5 * b,
              0.026,
              dark,
            )
          }
      }
    }
    const building = (x, s, industrial = false) => {
      const w = industrial ? 11 : 7,
        d = industrial ? 12 : 7.6,
        y = ground(x, s)
      const city = type === 'city',
        h = city ? 12 + floor(r() * 7) * 3 : industrial ? 7.2 : 3.7,
        k = city
          ? [steel, color(0x9f9386), color(0xb5bfbe), color(0x896254)][floor(r() * 4)]
          : industrial
            ? steel
            : r() > 0.4
              ? red
              : color(0x9c7148)
      if (!safe(x, s, w * 0.52)) return
      for (let a of [-1, 1])
        for (let b of [-1, 1]) {
          let corner = ground(x + a * w * 0.5, s + b * d * 0.5)
          if (corner < -3.72 || corner < y - 3.8 || corner > y + 2.35) return
        }
      let roof = city ? dark : r() > 0.5 ? color(0x423e3a) : color(0x335565)
      block(x, s, w * 0.57)
      prop.box(x, y + h * 0.5 - 2, -s, w, h + 4, d, k)
      for (let i of [-1, 1]) {
        let a = x + i * (w / 2 + 0.62),
          b = y + h - 0.27,
          l = -s - d / 2 - 0.7,
          m = -s + d / 2 + 0.7
        if (city) prop.box(x, y + h + 0.15, -s, w + 0.55, 0.3, d + 0.55, roof)
        else {
          prop.face([a, b, l], [a, b, m], [x, y + h + 1.98, m], [x, y + h + 1.98, l], roof)
          prop.face(
            [x - w * 0.5, y + h, -s + i * d * 0.5],
            [x + w * 0.5, y + h, -s + i * d * 0.5],
            [x, y + h + 1.86, -s + i * d * 0.5],
            [x, y + h + 1.86, -s + i * d * 0.5],
            k,
          )
          prop.box(a, b, -s, 0.14, 0.22, d + 1.34, pale)
        }
        for (let j = 0; j < (city ? h / 3 : 1); j++) {
          if (city) {
            const v = y + 2.22 + j * 3
            const k = this.weather === 'night' && r() > 0.53 ? orange : color(0x354c57)
            const xx = x + i * (w / 2 + 0.042),
              zz = -s + i * (d / 2 + 0.042)
            prop.face(
              [x - 4.31, v - 0.79, zz],
              [x + 4.31, v - 0.79, zz],
              [x + 4.31, v + 0.79, zz],
              [x - 4.31, v + 0.79, zz],
              k,
            )
            prop.face(
              [xx, v - 0.79, -s - 4.72],
              [xx, v - 0.79, -s + 4.72],
              [xx, v + 0.79, -s + 4.72],
              [xx, v + 0.79, -s - 4.72],
              k,
            )
            continue
          }
          let tint = this.weather === 'night' && r() > 0.45 ? orange : color(0x395462)
          prop.box(x, y + 2.25 + j * 3, -s + i * (d / 2 + 0.05), w * 0.78, 1.4, 0.14, pale)
          prop.box(x, y + 2.25 + j * 3, -s + i * (d / 2 + 0.14), w * 0.72, 1.16, 0.08, tint)
          prop.box(x + i * (w / 2 + 0.06), y + 2.25 + j * 3, -s, 0.14, 1.32, d * 0.77, tint)
          for (let a = -1; a < 2; a++)
            prop.box(x + a * w * 0.21, y + 2.25 + j * 3, -s + i * (d / 2 + 0.21), 0.11, 1.27, 0.07, pale)
        }
      }
      prop.box(x + w * 0.27, y + h + 0.74, -s - d * 0.23, 0.76, 2.7, 0.82, stone)
      if (industrial && !city) {
        let u = x + (x > this.profile(s).x ? 1 : -1) * (w * 0.5 + 3.75)
        prop.drum(u, y - 4, -s, 2.66, 15, steel, 18)
        block(u, s, 2.66)
        for (let i = 0; i < 6; i++) prop.drum(u, y + 2 * i, -s, 2.73, 0.18, i === 4 ? red : pale, 18)
        prop.drum(u, y + 10.6, -s, 2.71, 0.56, red, 18)
        prop.box(u, y + 4, -s + 2.75, 0.56, 13, 0.19, dark)
        for (let i = 0; i < 22; i++) prop.box(u, y + 0.45 * i, -s + 2.89, 0.72, 0.06, 0.13, pale)
      }
    }
    for (let side of [-1, 1]) {
      let p = this.profile(start),
        dock = abs(p.a) < 0.1
      if (dock) building(p.x + side * 25, start + 2, side < 0)
      if (type === 'city') {
        for (let i = dock ? 1 : 0; i < 7; i++)
          for (let j = 0; j < 2; j++) {
            let s = start + i * 15 + 7.5
            building(this.profile(s).x + side * (22 + j * 18), s, true)
          }
      } else if (['mine', 'dam', 'field'].includes(type) || r() > 0.68) {
        let s = start + 40 + r() * 42
        building(this.profile(s).x + side * (21 + r() * 15), s, ['mine', 'dam'].includes(type))
      }
    }
    // A signature landmark on the non-shortcut bank of each pass.
    const side = this.profile(start + 55).l.bend > 0 ? 1 : -1
    const place = (s, off = 21) => {
      let p = this.profile(s),
        x = p.x + side * off
      if (ground(x, s) < -2.65) x = p.x - side * off
      return { x, s, y: ground(x, s) }
    }
    const landmark = () => {
      let { x, s, y } = place(start + 54)
      if (!safe(x, s, 4) || inside(x, s, 18)) return
      const z = -s,
        gold = color(0xf5ad32),
        sea = color(0x058a9c)
      if (region === 2) {
        // Stepped and eroded red sandstone spires.
        const stratum = [0xa14929, 0xb8552c, 0xd47d46, 0xe4965a, 0xaf512a, 0xbc592d]
        for (let j = 0; j < 3; j++) {
          let u = x + side * (10 + j * 13),
            v = z + j * 6 - 9,
            tall = (6 + 5 * r()) * (j === 1 ? 1.39 : 1)
          if (!safe(u, -v, 10)) continue
          let h = ground(u, -v)
          for (let k = 0; k < 6; k++) {
            prop.drum(
              u + 0.72 * sin(k * 0.73),
              h + (k - 1) * tall,
              v,
              11.2 - k * 1.64 + (k === 5 ? 1.3 : 0),
              tall + 0.08,
              color(stratum[k]),
              8,
            )
          }
          block(u, -v, 9)
        }
      }
      if (region === 3) {
        // A wind pump with a twelve-blade galvanized rotor and braced legs.
        for (let a of [-1, 1])
          for (let b of [-1, 1])
            prop.line(x + a * 2.1, y - 2, z + b * 2.1, x + a * 0.59, y + 13, z + b * 0.59, 0.14, steel)
        for (let i = 0; i < 7; i++) prop.box(x, y + 2 * i, z, 4 - i * 0.41, 0.15, 4 - i * 0.41, steel)
        const hub = y + 13
        prop.box(x, hub, z, 1.38, 0.94, 1.93, red)
        block(x, s, 2)
        for (let i = 0; i < 12; i++) {
          const point = (r, t) => [x + cos((t * tau) / 12) * r, hub + sin((t * tau) / 12) * r, z + 1.13]
          prop.line(x, hub, z + 1.01, ...point(4.42, i), 0.064, steel)
          prop.face(
            point(1.87, i),
            point(4.46, i),
            point(4.45, i + 0.72),
            point(1.87, i + 0.45),
            i % 4 === 0 ? red : pale,
          )
        }
        for (let j = 0; j < 14; j++) {
          let q = x + side * (7 + j * 1.26)
          for (let i = -3; i < 4; i++) {
            let a = s + i * 5,
              b = a + 5
            if (safe(q, a, 2) && safe(q, b, 2))
              prop.line(q, ground(q, a) + 0.18, -a, q, ground(q, b) + 0.18, -b, 0.39, color(0x7e8c37))
          }
        }
      }
      if (region === 4 || region === 7) {
        let mast = region === 4 ? 17 : 26
        prop.box(x, y, z, 4, 3.5, 4, steel)
        block(x, s, 2.3)
        for (let i of [-1, 1])
          for (let j of [-1, 1]) prop.box(x + i * 0.8, y + mast * 0.5, z + j * 0.8, 0.25, mast, 0.25, gold)
        for (let j = 0; j < mast - 1; j += 1.83) {
          prop.box(x, y + j, z, 1.88, 0.16, 1.88, orange)
          for (let a of [-1, 1]) {
            prop.line(x + a * 0.82, y + j, z - 0.8, x - a * 0.82, y + j + 1.83, z - 0.8, 0.11, gold)
            prop.line(x - 0.8, y + j, z + a * 0.82, x - 0.8, y + j + 1.83, z - a * 0.82, 0.11, gold)
          }
        }
        prop.box(x, y + mast, z, 2.5, 2.7, 2.7, pale)
        prop.box(x, y + mast + 0.23, z, 2.59, 1.71, 2.78, dark)
        prop.box(x - side * 7, y + mast + 1.83, z, 28, 0.57, 1.78, gold)
        prop.box(x + side * 5, y + mast + 0.47, z, 2.61, 2.29, 1.68, stone)
        prop.box(x, y + mast + 3.7, z, 0.67, 4.46, 0.67, gold)
        for (let j of [6, -9, -20])
          prop.line(x, y + mast + 5.74, z, x + side * j, y + mast + 2.11, z, 0.077, dark)
        prop.box(x - side * 12, y + mast - 2.64, z, 0.04, 8.7, 0.04, dark)
        prop.box(x - side * 12, y + mast - 7, z, 0.69, 0.91, 0.68, gold)
      }
      if (region === 5 || region === 9) {
        const log = region === 5 ? steel : wood
        for (let a of [-1, 1])
          for (let b of [-1, 1]) {
            prop.box(x + a * 1.91, y + 4.66, z + b * 1.91, 0.37, 14, 0.37, log)
            prop.line(x + a * 1.9, y, z + b * 1.9, x - a * 1.9, y + 8.4, z + b * 1.9, 0.16, log)
          }
        prop.box(x, y + 9, z, 6, 0.37, 6, log)
        prop.box(x, y + 10.4, z, 4.86, 2.61, 4.86, red)
        prop.box(x, y + 10.76, z, 4.93, 1.22, 4.93, dark)
        prop.box(x, y + 11.84, z, 5.76, 0.32, 5.76, log)
        prop.box(x, y + 14, z, 0.11, 4.42, 0.11, steel)
        prop.box(x, y + 16.2, z, 0.31, 0.28, 0.31, orange)
        block(x, s, 2.05)
      }
      if (region === 10) {
        for (let i = 0; i < 4; i++) {
          let v = z - 6 + i * 4
          prop.box(x, y + 3, v, 6, 18, 4.2, steel)
          prop.box(x, y + 12, v, 6.63, 1, 4.2, pale)
          prop.line(x - side * 2.8, y + 9, v, x - side * 6, y - 2, v, 1.66, sea)
          block(x, -v, 3.24)
        }
        prop.box(x, y + 15, z, 3.7, 5, 17, steel)
        prop.box(x, y + 16, z, 3.83, 1.9, 16, pale)
        for (let i = 0; i < 9; i++) prop.box(x, y + 16, z - 7 + 1.75 * i, 4, 1.1, 1.2, dark)
      }
      if (region === 11) {
        for (let j = 0; j < 4; j++) {
          let a = j * PI * 0.5
          prop.drum(x + 6 * cos(a), y - 6, z + 6 * sin(a), 0.29, 18, steel, 6)
        }
        prop.drum(x, y - 5, z, 1, 19, sea, 10)
        const chute = (i) => [x + 6 * cos((i * tau) / 24), y + 14 - i * 0.172, z + 6 * sin((i * tau) / 24)]
        for (let i = 0; i < 72; i++)
          prop.line(...chute(i), ...chute(i + 1), 0.94, [sea, gold, red][floor(i / 24)])
        prop.drum(x, y + 13.5, z, 2, 0.66, pale, 12)
        block(x, s, 6.7)
      }
      if (region === 12) {
        let ember = color(0xff601d).multiplyScalar(2.76)
        for (let j = 0; j < 3; j++) {
          let u = x + side * (j * 6 + 3),
            v = z + j * 4,
            h = ground(u, -v)
          if (!safe(u, -v, 4)) continue
          let scale = 4 + r() * 9
          prop.drum(u, h - 5, v, 3.75, 5 + scale, dark, 7)
          prop.drum(u, h + scale, v, 3.78, 0.66, ember, 7)
          prop.drum(u, h + scale + 0.54, v, 3.17, 2.79, dark, 7)
          block(u, -v, 3.67)
        }
      }
    }
    if (index % 2 === 0) landmark()
    if (region === 6) {
      for (let i = 0; i < 4; i++) {
        let s = start + 16 + i * 23,
          p = this.profile(s)
        for (let a of [-1, 1]) {
          let x = p.x + a * (p.w + 1.5),
            y = ground(x, s)
          if (!safe(x + a * 2, s) || inside(x, s) || abs(x - p.straight) < 5.1) continue
          pole(x, y, s, 6, steel)
          prop.box(x - a * 0.92, y + 5.97, -s, 1.96, 0.16, 0.15, steel)
          prop.box(x - a * 2, y + 5.94, -s, 1, 0.29, 0.37, dark)
          prop.box(x - a * 2, y + 5.8, -s, 0.86, 0.14, 0.34, pale.clone().multiplyScalar(4))
          block(x, s, 0.19)
        }
      }
    }
    if ((region === 13 || this.mode === 3) && !arena) {
      for (let i = 0; i < 8; i++) {
        let s = start + 37 + 4 * i,
          p = this.profile(s)
        for (let a of [-1, 1]) {
          let x = p.x + a * 6.47,
            y = ground(x, s)
          if (abs(x - p.straight) < 5) continue
          prop.box(x, y + 0.32, -s, 0.75, 0.69, 3.97, i % 2 === 0 ? red : pale)
          prop.box(x, y + 0.71, -s, 0.71, 0.087, 3.97, dark)
        }
      }
    }

    const rocks = ['mine', 'lava', 'arid', 'dam'].includes(type)
    for (let i = 0; i < (rocks ? 117 : 47); i++) {
      let s = start + r() * 110,
        x = this.profile(s).x + (r() > 0.5 ? 1 : -1) * (7 + r() ** 2 * 69),
        sz = 0.27 + r() ** 2 * (rocks ? 3.4 : 1.77)
      if (!safe(x, s, sz)) continue
      let y = ground(x, s),
        h = sz * (0.29 + r() * 1.27),
        k = stone.clone().multiplyScalar(0.57 + r() * 0.96)
      let n = 5 + floor(r() * 3),
        vec = []
      for (let j = 0; j < n; j++) {
        let a = (tau * j) / n,
          dx = sz * cos(a),
          dz = sz * sin(a),
          f = 0.28 + 0.55 * r()
        vec.push([
          [x + dx, y - sz * 0.81, -s + dz],
          [x + dx * f, y + h * (0.63 + 0.31 * r()), -s + dz * f],
        ])
      }
      for (let j = 0; j < n; j++) {
        let [a, b] = vec[j],
          [c, d] = vec[(j + 1) % n]
        prop.face(a, b, d, c, k)
        prop.face(b, [x, y + h, -s], [x, y + h, -s], d, k)
      }
      if (sz > 0.63) block(x, s, sz * 0.7)
    }
    const density = type === 'wood' ? 1.6 : rocks ? 0.07 : type === 'city' ? 0.34 : 0.97
    for (let i = 0; i < density * (250 + quality * 65); i++) {
      let s = start + r() * 110,
        p = this.profile(s),
        x = p.x + (r() > 0.5 ? 1 : -1) * (8 + pow(r(), 1.46) * 146),
        y = this.ground(p, x)
      let near = abs(x - p.x) < 39
      if (
        !safe(x, s, 1) ||
        (p.cross > 0.1 && abs(x - p.x) < 13) ||
        noise(x * 0.041, s * 0.045) < (near ? 0.44 : 0.25) ||
        solid.some((o) => o.r > 2 && Math.hypot(x - o.x, s + o.z) < o.r + 2)
      )
        continue
      if (type === 'arid' || type === 'lava') {
        if (type === 'arid') {
          let k = color(0x648249)
          prop.drum(x, y - 0.25, -s, 0.25, 3.62, k, 7)
          for (let a of [-1, 1]) {
            prop.box(x + a * 0.4, y + 1.5, -s, 0.83, 0.32, 0.31, k)
            prop.drum(x + a * 0.75, y + 1.33, -s, 0.17, 1.34, k, 7)
          }
        }
        continue
      }
      let variant =
        type === 'snow' || type === 'palm' ? 0 : type === 'field' ? 1 : r() > 0.78 ? 2 : r() > 0.89 ? 1 : 0
      let h = (variant === 1 ? 5.8 : 9.1) * (near ? 0.65 + 0.94 * r() : 0.8 + 1.37 * r()),
        w = h * (type === 'palm' ? 0.33 : 0.257),
        k = white.clone().multiplyScalar(0.94 + r() * 0.69),
        b = trees[variant]
      for (let j = 0; j < (near ? 2 : 1); j++) {
        let a = (j + r() * 0.33) * PI * 0.5,
          dx = w * cos(a),
          dz = w * sin(a)
        b.face(
          [x - dx, y - 0.51, -s - dz],
          [x + dx, y - 0.51, -s + dz],
          [x + dx, y + h, -s + dz],
          [x - dx, y + h, -s - dz],
          k,
        )
      }
      if (near) {
        block(x, s, 0.21)
        if (quality === 0) continue
        for (let j = 0; j < 8; j++) {
          let a = (tau * j) / 8,
            b = (tau * (j + 1)) / 8
          const v = grass.v(x, y + 0.069, -s, k.clone().multiplyScalar(0.026))
          let ring = green.clone().multiplyScalar(0.49)
          grass.i.push(
            v,
            grass.v(
              x + 1.29 * cos(a),
              ground(x + 1.29 * cos(a), s - 1.29 * sin(a)) - 0.052,
              -s + 1.29 * sin(a),
              ring,
            ),
            grass.v(
              x + 1.29 * cos(b),
              ground(x + 1.29 * cos(b), s - 1.29 * sin(b)) - 0.052,
              -s + 1.29 * sin(b),
              ring,
            ),
          )
        }
      }
    }
    if (!rocks && type !== 'snow' && type !== 'city' && type !== 'track' && this.weather !== 'blizzard') {
      for (let i = 0; i < [98, 394, 750, 1200][quality]; i++) {
        let s = start + r() * 110,
          x = this.profile(s).x + (r() > 0.5 ? 1 : -1) * (7.33 + r() ** 2 * 18),
          y = ground(x, s)
        if (!safe(x, s) || y < -3.5) continue
        let k = green
            .clone()
            .lerp(soil, r() * 0.67)
            .multiplyScalar(0.57 + 0.64 * r()),
          h = 0.12 + r() * 0.43
        for (let j = 0; j < 5; j++) {
          let a = x + 0.62 * r() - 0.31,
            b = -s + 0.35 * r(),
            e = h * (0.46 + 0.72 * r()),
            v = grass.v(a, y - 0.15, b, k)
          grass.i.push(
            v,
            grass.v(a + 0.1, y - 0.15, b, k),
            grass.v(a + 0.22 * r() - 0.07, y + e, b, k.clone().multiplyScalar(1.32)),
          )
        }
      }
    }
    terrain.mesh(group, this.mat.ground)
    lane.mesh(group, this.roadMat(route))

    prop.mesh(group, this.mat.prop, true)
    sign.mesh(group, this.mat.sign)
    trees.forEach((b, i) => b.mesh(group, this.mat['tree' + i], quality > 0))
    grass.mesh(group, this.mat.grass)
    this.group.add(group)
    this.chunks.set(index, { group, solid })
  }
  collision(x, z, r = 1) {
    let dx = 0,
      dz = 0,
      k = floor(-z / 110)
    for (let i = k - 1; i <= k + 1; i++) {
      let chunk = this.chunks.get(i)
      if (!chunk) continue
      for (let o of chunk.solid) {
        let e = x - o.x + dx,
          f = z - o.z + dz,
          overlap = r + o.r,
          d2 = e * e + f * f
        if (d2 < overlap * overlap) {
          if (d2 < 0.0000001) {
            dx += overlap
            continue
          }
          let m = overlap / sqrt(d2) - 1
          dx += m * e
          dz += m * f
        }
      }
    }
    return dx || dz ? { x: dx, z: dz } : null
  }
  drop(index) {
    const chunk = this.chunks.get(index)
    if (!chunk) return
    chunk.group.traverse((m) => m.geometry?.dispose())
    this.group.remove(chunk.group)
    this.chunks.delete(index)
  }
  update(x, z, t = 0, dt = 0) {
    const index = floor(-z / 110),
      d = [2, 3, 3, 4][this.quality]
    if (index !== this.last) {
      for (let k of this.chunks.keys()) if (abs(k - index) > d) this.drop(k)
      for (let k = index - d; k <= index + d; k++) if (!this.chunks.has(k)) this.build(k)
      for (let k of this.legs.keys()) if (abs(k - floor(index / 2)) > 8) this.legs.delete(k)
      this.last = index
    }
    let y = this.height(x, z)
    this.sun.target.position.set(x, y, z - 9)
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 110)
    this.ring.position.set(x, 0, z)
    this.lake.position.set(x, -4, z)
    this.mat.lake.uniforms.t.value = t
    this.mat.sky.uniforms.clock.value = t
    if (this.storm) {
      let a = this.storm.geometry.attributes.position,
        drift = this.weather === 'blizzard' || this.weather === 'dust' ? 16 : 2
      let n = this.rain ? 2 : 1
      for (let i = 0; i < a.count; i += n) {
        let u = hash(i, 12) * 56,
          v = hash(i, 60) * 28,
          w = hash(i, 147) * 56
        let ox = x + ((((u + t * drift - x) % 56) + 56) % 56) - 28
        let oy = y + ((((v - t * (this.rain ? 19 : 2) - y) % 28) + 28) % 28) - 7
        let oz = z + ((((w - z) % 56) + 56) % 56) - 28
        a.setXYZ(i, ox, oy, oz)
        if (this.rain) a.setXYZ(i + 1, ox - 0.062, oy + 0.55, oz)
      }
      a.needsUpdate = true
    }
    if (this.weather === 'thunderstorm')
      this.sun.intensity = this.palette[4] + (sin(t * 0.71) > 0.987 && sin(t * 27) > 0 ? 2.4 : 0)
  }
  dispose() {
    for (let k of this.chunks.keys()) this.drop(k)
    this.group.traverse((m) => m.geometry?.dispose())
    this.scene.remove(this.group)
    this.sun.shadow.dispose()
    if (this.scene.background === this.env)
      this.scene.background = this.scene.environment = this.scene.fog = null
    this.env.dispose()
    this.noiseTex.dispose()
    for (let m of Object.values(this.mat)) {
      m.map?.dispose()
      m.dispose()
    }
  }
}
