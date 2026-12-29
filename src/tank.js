// The fluid surface and the perimeter strip share the same samples of the
// solver's level() function. Shader perturbations affect normals only.
import * as T from '../vendor/three.module.min.js'
import { Batch, pi, TAU, palette } from './coachwork.js'
const { black, dark, slate, steel, chrome, white, red, blue, amber, brass } = palette
const { min, max, sqrt, abs, sin, cos } = Math
const vertex = `
 attribute vec3 wet;
 varying vec3 vWet, vN, vPosition, vLocal;
 void main() {
   vWet=wet;
   vN=normalize(mat3(modelMatrix)*normal);
   vLocal=position;
   vec4 p=modelMatrix*vec4(position,1.);
   vPosition=p.xyz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`
const common = `
 varying vec3 vWet,vN,vPosition,vLocal;
 uniform float uTime, uEnergy,uNight,uDamage;
 uniform vec3 dim;
 
 float hash(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 float noise(vec2 p) {
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 vec3 sky(vec3 r) {
   vec3 sunDir=normalize(vec3(.46,.62,-.68));
   float sun=clamp(dot(r,sunDir),0.,1.);
   float horizon=smoothstep(-.15,.22,r.y);
   vec3 tint=mix(vec3(.93,1.25,1.4),vec3(.17,.47,.87),smoothstep(.04,.85,r.y));
   vec3 s=mix(vec3(.035,.095,.135),tint,horizon);
   return mix(s+vec3(1.,.86,.55)*(pow(sun,40.)*.47+pow(sun,550.)*22.),s*vec3(.06,.13,.26),uNight);
 }
 vec2 wallUV(){
    return vec2(abs(vN.x)>.7?vLocal.z:vLocal.x,vLocal.y);
 }
 `
const liquid =
  common +
  `
 void main() {
   vec3 viewDir=normalize(cameraPosition-vPosition);
   vec3 n=normalize(vN);
   float lid=vWet.x;
   float depth=clamp(vWet.y,0.,1.);
   float rim=smoothstep(.94,.998,clamp(vWet.z,0.,1.));
   vec2 coord=mix(wallUV(),vLocal.xz,lid);
   float t=uTime*.7;
   float m=0.03+.97*uEnergy;
   vec2 wave=vec2(noise(coord*14.+vec2(t,-.6*t)),noise(coord*21.+vec2(-.6*t,t)))-.5;
   n=normalize(n+vec3(wave.x,wave.y*.15,wave.y)*(.05+.16*m)*(.35+.65*lid));
   float fres=.032+.968*pow(1.-clamp(dot(n,viewDir),0.,1.),4.);
   vec3 reflectCol=sky(reflect(-viewDir,n));
   // A refracted ray projected onto the tank floor approximates the visible
   // caustic pattern without a full-screen colour copy or a second scene pass.
   vec3 ray=refract(-viewDir,n,.7519);
   vec2 p=coord+ray.xz*.66*vLocal.y/max(.35,abs(ray.y));
   p=p*12.+wave*.68;
   float caustic=abs(sin(p.x+sin(p.y+t))+sin(p.y*1.3+cos(p.x*.63-t*.75)));
   caustic=pow(clamp(1.-caustic,0.,1.),7.);
   float turbidity=1.-exp(-max(0.,vLocal.y*lid*1.31+depth*dim.y*4.6+(.12+.21*wave.x)));
   vec3 col=mix(vec3(.004,.589,.87),vec3(.0,.102,.285),turbidity);
   col+=vec3(.07,.29,.30)*caustic*(1.-turbidity*.74);
   col*=mix(vec3(1.),vec3(.3,.58,.75),uNight);
   col=mix(col,reflectCol,.049+.77*fres);
   // Short glints along high-curvature ripples in the reflection.
   float glint=pow(max(0.,dot(n,normalize(vec3(.5,.9,-.47)+viewDir))),72.);
   col+=lid*(1.-uNight)*glint*vec3(1.3,1.5,1.7);
   col+=lid*vec3(.08,.17,.18)*smoothstep(.63,.86,noise(coord*17.+wave*.25-t));
   float foam=mix(1.-smoothstep(.002,.021+uEnergy*.053,depth),rim,lid);
   foam*=mix(.31,1.29,noise(coord*76.+t*2.));
   foam=clamp(foam*(.35+.91*m),0.,1.);
   vec2 dots=coord*67.-vec2(0.,t*2.4);
   float bubbles=(1.-smoothstep(.08,.2,length(fract(dots)-.5)))*step(.91,hash(floor(dots)))*m;
   col=mix(col,vec3(1.38,1.9,1.98),clamp(foam+bubbles,0.,1.));
   gl_FragColor=vec4(col,clamp(.813+fres*.18+foam*.21+turbidity*.091,0.,1.));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`
const glass =
  common +
  `
 void main(){
   vec3 V=normalize(cameraPosition-vPosition),N=normalize(vN);
   float f=pow(1.-abs(dot(N,V)),3.);
   vec3 tint=sky(reflect(-V,N))*.82+vec3(.12,.29,.32);
   vec2 uv=wallUV()*vec2(22.,16.);
   float seed=hash(vec2(floor(uv.x),2.));
   uv.y+=uTime*(.24+seed*.36);
   vec2 q=fract(uv)-vec2(.5,.55);
   float d=length(q*vec2(1.,.7));
   float bead=(1.-smoothstep(.075,.12,d))*step(.94,hash(floor(uv)))*(.051+uEnergy*.76);
   float drip=bead+(1.-smoothstep(0.,.05,abs(q.x)))*step(.15,q.y)*.5*step(.96,hash(floor(uv)))*uEnergy;
   float a=.039+.26*f+drip;
   tint+=bead*vec3(1.,1.5,2.);
   if(uDamage>.3) {
     vec2 p=(vLocal.xy/dim.xy+vec2(-.105,-.59));
     float fracture=abs(sin(atan(p.y,p.x)*4.+sin(length(p)*54.)*.33))*length(p);
     float k=(1.-smoothstep(.002,.006,fracture))*(1.-smoothstep(0.,uDamage*.62,length(p)));
     tint+=vec3(k);a+=k;
   }
   gl_FragColor=vec4(tint,min(.94,a));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`

function shell(tank, n, m, outer) {
  const { w, h, l, shape } = tank,
    cylinder = shape === 'cylinder',
    sphere = shape === 'sphere',
    bag = shape === 'bag'
  const round = sphere || ['tower', 'drum', 'barrels'].includes(shape)
  const curved = cylinder || sphere || bag
  const positions = [],
    wet = [],
    indices = [],
    grid = [],
    border = []
  const add = (u, v, side, f) => {
    let x = u,
      z = v
    if (round) {
      x *= sqrt(1 - v * v * 0.5)
      z *= sqrt(1 - u * u * 0.5)
    }
    if (bag) {
      x *= sqrt(1 - v * v * 0.2)
      z *= sqrt(1 - u * u * 0.2)
    }
    const id = grid.length
    grid.push({ x, z, edge: max(abs(u), abs(v)), side, f, src: -1 })
    wet.push(side ? 0 : 1, 0, side ? 0 : max(abs(u), abs(v)))
    positions.push(0, 0, 0)
    return id
  }
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const id = add((i * 2) / n - 1, (j * 2) / n - 1, false, 1)
      if (i > 0 && j > 0 && (!outer || tank.lid)) {
        const a = id - 1 - n - 1,
          b = a + 1,
          c = a + n + 1
        indices.push(a, c, b, b, c, id)
      }
    }
  for (let k = 0; k < n; k++) border.push(k)
  for (let k = 0; k < n; k++) border.push(n + k * (n + 1))
  for (let k = 0; k < n; k++) border.push((n + 1) * (n + 1) - 1 - k)
  for (let k = 0; k < n; k++) border.push((n - k) * (n + 1))
  for (let i = 0; i < border.length; i++) {
    const src = border[i],
      p = grid[src]
    for (let j = 0; j <= m; j++) {
      const id = grid.length
      grid.push({ ...p, side: true, f: j / m, src })
      wet.push(0, 0, 0)
      positions.push(0, 0, 0)
      if (j > 0) {
        const b = i + 1 < border.length ? id + m + 1 : id - (border.length - 1) * (m + 1)
        indices.push(id - 1, id, b - 1, id, b, b - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  let p = new T.Float32BufferAttribute(positions, 3),
    a = new T.Float32BufferAttribute(wet, 3)
  geo.setAttribute('position', p)
  geo.setAttribute('wet', a)
  geo.setIndex(indices)
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, h * 0.5, 0), Math.hypot(w, h, l) * 0.55)
  function radius(y) {
    const r = 2 * y - 1
    return bag ? 0.77 + 0.23 * sqrt(max(0, 1 - r * r)) : sqrt(max(0, 1 - r * r))
  }
  const rw = w * (outer ? 0.505 : 0.499),
    rl = l * (outer ? 0.505 : 0.499)
  function update() {
    for (let i = 0; i < grid.length; i++) {
      let g = grid[i],
        { x, z, f, src } = g,
        y
      if (src < 0) {
        y = outer ? 1 : tank.level(x, z)
        if (curved && !outer) {
          for (let step = 0; step < 2; step++) {
            const r = radius(y)
            y = 0.5 * (y + tank.level(x * r, cylinder ? z : z * r))
          }
        }
        g.top = y
      } else {
        const level = grid[src].top
        y = level * f
        a.setY(i, level - y)
      }
      if (curved) {
        const r = radius(y)
        x *= r
        if (!cylinder) z *= r
      }
      p.setXYZ(i, x * rw, y * h, z * rl)
    }
    p.needsUpdate = true
    a.needsUpdate = true
    geo.computeVertexNormals()
  }
  update()
  return { geo, update }
}
export class TankView {
  constructor(parent, tank, body, markings, cfg, low) {
    this.tank = tank
    let { x, y, z, w, h, l, shape, baffle, lid } = tank
    const g = new T.Group()
    g.position.set(x, y, z)
    parent.add(g)
    this.group = g
    this.center = new T.Object3D()
    this.center.position.y = h * 0.5
    g.add(this.center)
    this.uniforms = {
      uTime: { value: 0 },
      uEnergy: { value: 0 },
      uNight: { value: 0 },
      uDamage: { value: 0 },
      dim: { value: new T.Vector3(w, h, l) },
    }
    const material = (fragmentShader, depthWrite) =>
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: vertex,
        fragmentShader,
        transparent: true,
        depthWrite,
        side: depthWrite ? T.FrontSide : T.DoubleSide,
        forceSinglePass: true,
      })
    let curved = ['sphere', 'cylinder', 'bag'].includes(shape)
    const n = low ? 5 : [9, 16, 24][cfg.fluid] || 16
    this.sample = shell(tank, n, curved ? n : 1, false)
    this.water = new T.Mesh(this.sample.geo, material(liquid, true))
    this.water.renderOrder = 3
    g.add(this.water)
    const wall = shell(tank, low ? 5 : 12, curved ? 14 : 1, true)
    this.glass = material(glass, false)
    this.solid =
      cfg.material !== 'clear' && shape !== 'clear'
        ? new T.MeshStandardMaterial({
            color: cfg.material === 'steel' ? 0xbac5cb : 0xe4e3d7,
            roughness: cfg.material === 'steel' ? 0.24 : 0.68,
            metalness: cfg.material === 'steel' ? 0.65 : 0.05,
            side: T.DoubleSide,
          })
        : null
    this.wall = new T.Mesh(wall.geo, this.solid || this.glass)
    this.wall.renderOrder = 4
    this.wall.castShadow = !!this.solid
    this.wall.receiveShadow = true
    g.add(this.wall)
    // Banding, signed gauges, internal plates, saddle and cage.
    const painted = cfg.paint || '#ff681a',
      r = min(0.042, 0.027 * max(w, h), 0.042 * min(w, h, l)),
      r2 = r * 0.6
    const rail = cfg.protect ? painted : chrome
    const drum = ['barrels', 'tower', 'drum'].includes(shape)
    const cylinder = shape === 'cylinder'
    const sphere = shape === 'sphere'
    const bag = shape === 'bag'
    const lean = cfg.guard && !lid ? max(0.04, 0.1 * h) : 0
    const mid = y + h / 2
    const band = (yy, rx, rz, c, thickness = r) => body.ring(c, x, yy, z, rx, thickness, 'y', 32, rz / rx)
    const hoop = (zz, rx, ry, c, thickness = r) => body.ring(c, x, mid, zz, rx, thickness, 'z', 32, ry / rx)
    if (drum) {
      band(y, w * 0.507, l * 0.507, steel)
      band(y + h + lean, w * 0.507, l * 0.507, rail)
      if (lean) band(y + h, w * 0.507, l * 0.507, amber)
      for (const k of [0.24, 0.74]) band(y + h * k, w * 0.507, l * 0.507, slate, r * 0.52)
    } else if (sphere || cylinder) {
      if (sphere) {
        band(mid, w * 0.507, l * 0.507, rail)
        hoop(z, w * 0.507, h * 0.507, steel)
        body.ring(steel, x, mid, z, l * 0.507, r, 'x', 32, h / l)
        band(y + h * 0.16, w * 0.38, l * 0.38, slate)
        for (let i of [-1, 1])
          for (let j of [-1, 1])
            body.rod(
              steel,
              r * 1.59,
              [x + i * w * 0.301, y, z + j * l * 0.296],
              [x + i * w * 0.265, y + h * 0.16, z + j * l * 0.265],
            )
      } else {
        for (const k of [-0.5, -0.31, 0.31, 0.5])
          hoop(z + l * k, w * 0.507, h * 0.507, Math.abs(k) > 0.4 ? rail : slate)
        for (const k of [-0.31, 0.31]) body.b(steel, x, y, z + k * l, w * 0.77, h * 0.155, r * 2)
      }
      body.cyl(slate, x, y + h, z, w * 0.123, r * 3, 'y', 24)
      body.cyl(rail, x, y + h + r * 1.8, z, w * 0.134, r * 1.1, 'y', 24)
      body.b(dark, x, y + h + r * 2.7, z, w * 0.137, r, r * 1.3)
    } else if (bag) {
      band(mid, w * 0.53, l * 0.53, slate)
      for (let i = -1; i < 2; i++)
        body.ring(dark, x, mid, z + i * l * 0.26, w * 0.541, r * 0.81, 'z', 24, (1.23 * h) / w)
    } else {
      const hh = h + lean
      for (let sign of [-1, 1]) {
        const dx = x + sign * (w * 0.5 + r * 0.5),
          dz = z + sign * (l * 0.5 + r * 0.5)
        for (let yy of [y, y + hh]) {
          body.b(yy === y ? slate : rail, x, yy, dz, w + 3 * r, r * 1.75, r * 1.6)
          body.b(yy === y ? slate : rail, dx, yy, z, r * 1.6, r * 1.75, l + r * 2)
        }
        if (lean) {
          body.b(amber, x, y + h, dz, w + 2 * r, r, r)
          body.b(amber, dx, y + h, z, r, r, l)
        }
        for (let k of [-1, 1]) {
          let zz = z + k * (l * 0.5 + r * 0.5)
          body.b(steel, dx, y + hh / 2, zz, r * 1.6, hh, r * 1.6)
          body.b(slate, dx, y + hh, zz, r * 3, r * 2.4, r * 3)
          body.cyl(chrome, dx, y + hh + r * 1.35, zz, r * 0.73, r * 0.5, 'y', 6)
        }
        if (shape === 'module' || cfg.protect) {
          body.b(rail, dx, y + 0.51 * h, z, r, r, l)
          body.b(rail, x, y + 0.51 * h, dz, w, r, r)
          for (let k of [-0.25, 0, 0.25]) {
            body.b(slate, dx, mid, z + l * k, r, h, r)
            body.b(slate, x + k * w, mid, dz, r, h, r)
          }
        }
      }
    }
    if (!low && !sphere && !bag && shape !== 'barrels') {
      let gx = x + w * 0.32,
        gz = z + l * 0.5 + r * 0.9
      if (drum) gx = x
      if (cylinder) gx = x + w * 0.27
      body.b(dark, gx, mid, gz, r * 2.3, h * 0.87, r)
      const slider = new Batch()
      slider.b(amber, 0, 0, 0, r * 2.551, r * 0.681, r * 0.34)
      this.float = slider.mesh(
        parent,
        new T.MeshStandardMaterial({ color: amber, emissive: amber, emissiveIntensity: 0.3 }),
        false,
      )
      this.float.position.set(gx, y + h * 0.1, gz + r * 0.822)
      this.floatBase = y
      if (this.solid && !drum && !cylinder) {
        for (const side of [-1, 1]) {
          body.b(dark, x + w * 0.505 * side, mid, z, r * 1.29, h * 0.096, l * 0.973)
          body.b(amber, x + w * 0.505 * side, mid + h * 0.061, z, r * 1.49, h * 0.023, l * 0.973)
          for (let k of [-0.31, 0.31]) {
            body.b(steel, x + w * 0.505 * side, mid, z + k * l, r * 1.71, h, r * 2.622)
            body.b(slate, x + w * 0.505 * side, y + h * 0.178, z + k * l, r * 2.45, r * 3, r * 3)
          }
        }
        markings.sticker(x - w * 0.126, mid, gz + r * 0.212, w * 0.474, min(h * 0.244, w * 0.121), 0)
      }
      for (let i = 0; i <= 10; i++) {
        const wide = i % 5 === 0
        body.b(
          i === 10 ? amber : white,
          gx + (wide ? 0 : r * 0.42),
          y + h * (0.1 + 0.08 * i),
          gz + r * 0.54,
          r * (wide ? 2 : 1.13),
          r * 0.31,
          r * 0.2,
        )
      }
    }
    // Perforations are modeled as open horizontal slots between rails.
    if (baffle && baffle !== 'none' && !(baffle === 'cells' && (shape === 'split' || (!curved && !drum)))) {
      const transverse = baffle !== 'long',
        rows = baffle === 'double' ? [-0.166, 0.166] : [0]
      const bw = drum || cylinder || sphere || bag ? 0.78 : 0.94,
        bh = sphere || cylinder ? 0.78 : 0.966
      for (let k of rows) {
        const xx = transverse ? x : x + w * k,
          zz = transverse ? z + l * k : z
        const count = baffle === 'perforated' ? 7 : 1
        for (let i = 0; i < count; i++) {
          const yy = mid + h * bh * ((i + 0.5) / count - 0.5)
          body.b(
            steel,
            xx,
            yy,
            zz,
            transverse ? w * bw : r,
            ((h * bh) / count) * (count > 1 ? 0.57 : 1),
            transverse ? r : l * bw,
          )
        }
        body.b(
          amber,
          xx,
          mid + h * bh * 0.5,
          zz,
          transverse ? w * bw : r * 1.5,
          r * 1.4,
          transverse ? r * 1.5 : l * bw,
        )
      }
    }
    if (cfg.raise > 0)
      for (let k of [-1, 1])
        body.b(slate, x + k * w * 0.26, y - cfg.raise * 0.5, z, w * 0.08, cfg.raise, l * 0.83)
  }
  update(t, cut, night, damage, slosh, pump) {
    const { water, wall, tank, uniforms: u } = this
    if (this.float) this.float.position.y = this.floatBase + tank.h * (0.1 + 0.8 * tank.fill)
    water.visible = tank.volume > 0.001
    if (water.visible) this.sample.update()
    wall.material = cut || !this.solid ? this.glass : this.solid
    wall.castShadow = wall.material === this.solid
    u.uTime.value = t
    u.uEnergy.value = min(1, slosh + (pump ? 0.23 : 0))
    u.uNight.value = +night
    u.uDamage.value = damage
  }
  dispose() {
    this.glass.dispose()
    this.solid?.dispose()
  }
}
