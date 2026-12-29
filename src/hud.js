import * as T from '../vendor/three.module.min.js'
import { fmt, clock, units, clamp, powers, modes, cams, trials } from './catalog.js'
import { prefs } from './storage.js'
import { $, ui, key, btn, icon, sq, modal, metric } from './gui.js'
import { dist } from './session.js'
const { cos, sin, abs, min, max } = Math
const keyButton = (id, label) =>
  ['forward', 'reverse', 'brake'].includes(id)
    ? '<button data-hold="' + id + '"><kbd>' + key(id) + '</kbd>' + label + '</button>'
    : btn(id, '<kbd>' + key(id) + '</kbd>' + label, '')
const set = (name, text) => {
  const e = document.getElementById(name)
  if (e && e.raw !== text) {
    e.innerHTML = text
    e.raw = text
  }
}
const point = new T.Vector3()
const touch = (act, text) => '<button data-hold="' + act + '">' + text + '</button>'
export function hud() {
  ui.innerHTML =
    '<section class="fill hud"><div class="driveBox"><div class="eyebrow" id="task"></div><h2 id="destination"></h2><div class="pair minor"><span id="objective"></span><span id="timer"></span></div></div>' +
    '<div class="tools">' +
    sq('map', 'map', 'Route map') +
    sq('camera', 'camera', 'Change camera') +
    sq('telemetry', 'chart', 'Engineering data') +
    sq('reset', 'reset', 'Recover') +
    sq('pause', 'pause', 'Pause') +
    '</div>' +
    '<div id="rivals" class="race"></div><div id="marker" class="waypoint"></div><div class="overlay" id="telemetry"></div><button id="radar" data-act="map" aria-label="Open route map"><canvas id="mini" width="310" height="310"></canvas></button>' +
    '<div class="hudBar"><div class="pair"><span><strong id="speed"></strong> <small class="small">km/h</small></span><span class="minor" id="trans"></span></div>' +
    '<div class="pair"><span class="label aqua">' +
    icon('drop') +
    '<b id="water"></b></span><span class="minor" id="loss"></span></div><div class="track"><i id="level"></i></div><div class="pair minor"><span id="stable"></span><span id="condition"></span></div><div class="track"><i id="stability"></i></div></div>' +
    '<div class="hudnote" id="hint"></div><div class="tour" id="countdown"></div><div class="touch"><div class="row">' +
    touch('left', icon('left')) +
    touch('right', icon('right')) +
    '</div><div class="row">' +
    touch('brake', 'P') +
    touch('reverse', 'REV') +
    touch('forward', 'GO') +
    '</div></div></section>'
}
function pair(a, b) {
  return '<div class="pair"><span>' + a + '</span><b>' + b + '</b></div>'
}
function telemetry(p, g) {
  const a = p.bodies.at(-1),
    v = (q) => [q.x, q.y, q.z].map((i) => i.toFixed(2)).join(' / ')
  return (
    '<div class="eyebrow lime">' +
    (p.trailers.length ? 'Rear trailer' : 'Chassis') +
    ' · SI</div>' +
    pair('Liquid COM · m', v(a.liquidCom)) +
    pair('Combined CG · m', v(a.com)) +
    pair('Gross mass', fmt(p.totalMass) + ' kg') +
    pair('Surface tilt', fmt(p.tilt * 57.296, 1) + '°') +
    pair('Slosh rate', fmt(p.sloshVelocity, 2) + ' /s') +
    pair('Axles F / R', a.axleLoads.map((i) => fmt(i * 0.001, 1)).join(' / ') + ' kN') +
    pair('Springs · mm', a.suspension.map((i) => fmt(i * 1000)).join(' / ')) +
    pair('Lateral', fmt(p.ax, 2) + ' m/s²') +
    pair('Rollover ratio', fmt(p.risk, 2)) +
    pair('Pump', fmt(abs(g.flow), 1) + ' L/s') +
    pair('Spill / leak', fmt(p.spilled, 1) + ' / ' + fmt(p.leaked, 1) + ' L') +
    pair('Load / rain', fmt(g.loaded, 1) + ' / ' + fmt(p.rain, 1) + ' L')
  )
}
export function updateHud(g, view, eng, count) {
  if (!$('#task')) return
  const p = g.p,
    m = g.m,
    target = g.target,
    near = g.nearest(),
    distance = dist(p, target),
    task = m === 8 ? trials[g.options.trial] : modes[m][0]
  const stability = clamp(1 - max(p.risk * 0.72, p.slosh * 0.68))
  $('.hud').classList.toggle('pip', prefs.pip)
  set('task', task)
  set(
    'destination',
    m === 7
      ? 'Hold your water'
      : m === 8
        ? g.braking !== -1
          ? 'Auto braking'
          : g.options.trial === 0
            ? 'Accelerate to 100 m'
            : 'Test lane'
        : target.name,
  )
  set(
    'objective',
    m === 5
      ? fmt(target.volume, 1) + ' / ' + fmt(Math.ceil(g.required / 3)) + ' L here'
      : m === 7
        ? 'Water left · ' + fmt((p.water / g.initial) * 100) + '%'
        : m === 8
          ? units(max(0, (g.options.trial === 0 ? 100 : g.distance) + p.z)) + ' to line'
          : target.source
            ? 'Refill · ' + units(distance)
            : fmt(g.delivered, 1) + (g.required ? ' / ' + fmt(Math.ceil(g.required)) : '') + ' L delivered',
  )
  set(
    'timer',
    (m === 0 ? 'Target ' : '') +
      (g.limit
        ? g.elapsed > g.limit
          ? '<span class="bad">+' + clock(g.elapsed - g.limit) + '</span>'
          : clock(g.limit - g.elapsed)
        : clock(g.t)),
  )
  set('speed', fmt(abs(p.speed) * 3.6))
  set('water', fmt(p.water, 1) + ' L')
  $('#water').classList.toggle('large', p.water >= 1000)
  set('loss', fmt(p.spilled + p.leaked - g.reclaimed, 1) + ' L lost')
  set('stable', fmt(stability * 100) + '% stable')
  set('condition', fmt(100 - 100 * p.damage) + '% condition')
  set('trans', p.surface.toUpperCase() + ' · ' + (p.speed < -0.1 ? 'R' : 'D' + p.gear))
  $('#level').style.width = (p.water / p.capacity) * 100 + '%'
  const st = $('#stability')
  st.style.width = stability * 100 + '%'
  st.style.background = stability < 0.35 ? '#fe7144' : stability < 0.67 ? '#ffca40' : 'var(--lime)'
  if (count > 0) set('countdown', String(Math.ceil(count)))
  else set('countdown', '')
  let tips = ''
  if (g.balancing) {
    const { from, to } = g.balancing
    tips = keyButton('hose', 'Stop pump') + '<span class="aqua" id="transfer"></span>'
  } else if (g.link) {
    tips =
      keyButton('hose', 'Release') +
      keyButton('pump', g.pumping ? 'Pause' : g.link.source ? 'Fill tank' : 'Unload') +
      btn('fast', g.fast ? '5×' : '1×', 'key') +
      '<span class="aqua" id="flowRate"></span>'
  } else if (near && abs(p.speed) < 1.3 && (!near.source || g.t > 6 || p.water < p.capacity * 0.75)) {
    tips = keyButton('hose', near.source ? 'Connect for refill' : 'Connect delivery hose')
    if (m === 5 && near.n === g.leg && near.n < 3 && near.volume >= g.required / 3 - 0.01)
      tips += btn('advance', 'Next stop', 'key')
  } else if (g.stuck > 0.1) tips = keyButton('reset', 'Recover')
  else if (m === 8)
    tips =
      g.options.trial === 0
        ? 'Hold ' + key('forward') + ' · Automatic braking at 100 m'
        : g.options.trial === 1
          ? 'Weave around the cones · ' + g.strikes + ' hits'
          : 'Stay on the test lane'
  else if (distance < 30 && m !== 7)
    tips =
      abs(p.speed) > 1.3 ? keyButton('brake', 'Stop at the pump') : 'Move the rear valve closer to the pump'
  else if (p.water < 0.01 && ![1, 2, 3, 4, 7, 8].includes(m)) tips = btn('refill', 'Return to supply', 'key')
  else if (g.t < 9 && m !== 7)
    tips =
      '<span class="small">Loaded</span>' +
      keyButton('forward', 'Drive') +
      '<span><kbd>' +
      key('left') +
      '</kbd> <kbd>' +
      key('right') +
      '</kbd> Steer</span>' +
      keyButton('reverse', 'Brake')
  else if (p.damage > 0.36) tips = btn('repair', 'Seal damage', 'key')
  else if (g.hasPower)
    tips =
      keyButton('gear', powers[g.pick]) +
      keyButton('use', g.cooldown > 0 ? Math.ceil(g.cooldown) + 's' : 'Use')
  else
    tips =
      keyButton('camera', cams[view.cameraIndex]) +
      keyButton('transparent', 'Cutaway') +
      keyButton('telemetry', 'Data')
  set('hint', tips)
  if (g.balancing)
    set(
      'transfer',
      'Tank ' + (g.balancing.from + 1) + ' → ' + (g.balancing.to + 1) + ' · ' + fmt(g.flow, 1) + ' L/s',
    )
  if (g.link) set('flowRate', g.pumping ? fmt(abs(g.flow), 1) + ' L/s' : fmt(g.link.volume) + ' L at pump')
  set('telemetry', eng ? telemetry(p, g) : '')
  let stats =
    m === 3 ? pair('Stunts', fmt(g.stunts) + ' pts') : m === 9 ? pair('Drops', Math.floor(g.leg / 2)) : ''
  if (g.ai.length)
    stats += g.ai
      .map((b) =>
        pair(
          b.name,
          b.done
            ? fmt(b.score || b.done, 1) + ' s'
            : m === 7
              ? fmt(b.v.water, 1) + ' L'
              : m === 4
                ? fmt(b.delivered) + ' L'
                : units(max(0, g.distance + b.v.z)),
        ),
      )
      .join('')
  if (g.active >= 0) stats += pair(powers[g.active], fmt(g.itemTime) + 's')
  set('rivals', stats)
  const marker = $('#marker')
  marker.hidden = count > 0 || m === 7 || m === 8 || !!g.link || distance < 10
  if (!marker.hidden) {
    point.set(target.x, target.y + 4, target.z).project(view.camera)
    const behind = point.z > 1
    marker.classList.toggle('source', target.source)
    marker.style.left = (behind ? (point.x < 0 ? 94 : 6) : clamp((1 + point.x) * 50, 8, 92)) + '%'
    marker.style.top = (behind ? 52 : clamp((1 - point.y) * 50, 21, 65)) + '%'
    set('marker', '<span>' + icon('pin') + (behind ? 'Turn back' : units(distance)) + '</span>')
  }
  mapCanvas($('#mini'), g, false)
}
function mapCanvas(canvas, g, large) {
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height,
    p = g.p,
    world = g.world
  ctx.clearRect(0, 0, w, h)
  const arena = g.m === 7,
    s = -p.z
  let begin = arena ? -55 : large ? min(0, s - 30) : -p.z - 35,
    end = arena ? 55 : large ? max(g.destination + 40, s + 70) : s + 104
  if (large && end - begin > 2900) begin = end - 2900
  let factor = (h - 28) / (end - begin),
    cx = p.x
  if (large || arena) {
    let xs = []
    for (let t = begin; t < end; t += 6) xs.push(world.road(t).x)
    cx = arena ? 0 : (min(...xs) + max(...xs)) / 2
    factor = min(factor, w / (max(...xs) - min(...xs) + 60))
  }
  function xy(x, z) {
    if (large && !arena)
      return [((w - 64) * (-z - begin)) / (end - begin) + 32, h * 0.5 + (x - cx) * min(2.5, h / 185)]
    return [w / 2 + (x - cx) * factor, h - 14 - (-z - begin) * factor]
  }
  const path = (color, width, fn) => {
    ctx.beginPath()
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (let t = begin; t <= end; t += large ? 2 : 3) {
      let a = fn(t)
      ctx.lineTo(...xy(a.x, a.z))
    }
    ctx.stroke()
  }
  if (arena) {
    ctx.strokeStyle = '#ff9955'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(w / 2, h / 2, 50 * factor, 0, Math.PI * 2)
    ctx.stroke()
  } else {
    ctx.setLineDash([7, 6])
    path('#eeaf5d', large ? 5 : 7, (t) => world.shortcut(t))
    ctx.setLineDash([])
    path('#c0d4de', large ? 14 : 23, (t) => world.road(t))
    path('#5c707f', large ? 10 : 18, (t) => world.road(t))
  }
  const dot = (pt, c, r) => {
    const a = xy(pt.x, pt.z)
    ctx.fillStyle = c
    ctx.strokeStyle = '#061821'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(...a, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    return a
  }
  for (let i = Math.ceil(begin / 220); i <= Math.floor(end / 220); i++)
    if (g.available(i)) {
      const a = g.station(i * 220),
        loc = dot(a, a.source ? '#52deff' : '#bdff37', a === g.target ? 14 : 10)
      if (large) {
        ctx.font = '18px Narrow'
        ctx.textAlign = 'center'
        ctx.fillStyle = 'white'
        ctx.fillText(a.name, clamp(loc[0], 70, w - 70), clamp(loc[1] + (i % 2 ? -28 : 40), 18, h - 15), 132)
      }
    }
  for (let b of g.ai) dot(b.v, b.v.config.paint, 8)
  const a = xy(p.x, p.z)
  ctx.save()
  ctx.translate(...a)
  ctx.rotate(-p.yaw + (large && !arena ? Math.PI / 2 : 0))
  ctx.beginPath()
  ctx.moveTo(0, -18)
  ctx.lineTo(13, 14)
  ctx.lineTo(0, 8)
  ctx.lineTo(-13, 14)
  ctx.closePath()
  ctx.strokeStyle = '#142126'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.restore()
}
export function showMap(g) {
  modal(
    'Route map',
    '<canvas width="960" height="376" id="routeMap"></canvas><div class="row between"><span class="aqua">● Refill</span><span class="lime">● Delivery</span><span class="amber">– – Dirt shortcut</span><span>▲ You</span></div><div class="metrics">' +
      metric('Distance', units(dist(g.p, g.target))) +
      metric('Water', fmt(g.p.water, 1) + ' L') +
      metric('Delivered', fmt(g.delivered, 1) + ' L') +
      '</div>',
    btn('resume', 'Resume', 'primary'),
    'big',
  )
  mapCanvas($('#routeMap'), g, true)
}
export function filmHUD(f) {
  ui.innerHTML =
    '<div class="replayTop pair"><div><div class="eyebrow">Replay</div><div class="banner">' +
    f.config.spec.name +
    '</div></div>' +
    btn('home', 'Exit replay') +
    '</div><div class="replayer">' +
    '<div class="row between"><span id="filmTime"></span><div class="row"><span class="aqua" id="filmWater"></span><span class="lime" id="filmSpeed"></span><span class="amber" id="filmAcc"></span></div></div>' +
    '<canvas id="graph" width="1130" height="70"></canvas><div class="row">' +
    sq('stepBack', 'left', 'Previous frame') +
    sq('filmPause', 'pause', 'Play or pause') +
    sq('stepForward', 'right', 'Next frame') +
    '<input aria-label="Replay timeline" type="range" min="0" max="' +
    (f.frames.length - 1) +
    '" value="0" data-field="scrub" id="scrub"><select data-field="rate" aria-label="Speed"><option value=".25">0.25×</option><option value=".5">0.5×</option><option selected value="1">1×</option><option value="2">2×</option></select>' +
    btn('camera', 'View') +
    btn('transparent', 'Cutaway') +
    sq('capture', 'camera', 'Save frame') +
    (window.MediaRecorder ? btn('record', 'Record WebM') : '') +
    '</div></div>'
}
export function filmFrame(f, index, playing) {
  const frames = f.frames,
    a = frames[index],
    canvas = $('#graph'),
    ctx = canvas.getContext('2d')
  $('#scrub').value = index
  set('filmTime', fmt(a.t, 1) + ' s / ' + fmt(frames.at(-1).t, 1) + ' s')
  set('filmWater', fmt(a.w, 1) + ' L')
  set('filmSpeed', fmt(a.s * 3.6, 1) + ' km/h')
  set('filmAcc', fmt(a.a, 1) + ' m/s²')
  $('[data-act=filmPause]').innerHTML = icon(playing ? 'pause' : 'play')
  const x = (i) => (i * canvas.width) / max(1, frames.length - 1)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (let [k, color, scale] of [
    ['w', '#51deff', max(1, ...frames.map((a) => a.w))],
    ['s', '#beff37', max(1, ...frames.map((a) => abs(a.s)))],
    ['a', '#ffc44e', max(1, ...frames.map((a) => abs(a.a)))],
  ]) {
    ctx.beginPath()
    ctx.lineWidth = 1.7
    ctx.strokeStyle = color
    frames.forEach((a, i) =>
      ctx.lineTo(x(i), k === 'a' ? 35 - (a[k] * 28) / scale : 66 - (abs(a[k]) * 61) / scale),
    )
    ctx.stroke()
  }
  ctx.fillStyle = 'white'
  ctx.fillRect(x(index) - 1, 0, 2, canvas.height)
}
