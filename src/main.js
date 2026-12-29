import { Viewport } from './viewport.js'
import { Mixer } from './audio.js'
import { prefs, save, slot, open, writeFilm, readFilm } from './storage.js'
import {
  regions,
  modes,
  trials,
  controls,
  cams,
  clamp,
  fmt,
  clock,
  colors,
  powers,
  unlocked,
} from './catalog.js'
import * as UI from './gui.js'
import { hud, updateHud, showMap, filmHUD, filmFrame } from './hud.js'
const { ui, $, btn, go, modal, notice, icon } = UI
let profile,
  view,
  game,
  state = 'boot',
  overlay = '',
  tab = 0,
  binding,
  drag,
  telemetry = false,
  mutedLevel = 0.42
let previous = 0,
  clocked = 0,
  drawTime = 0,
  hudTime = 0,
  countdown = 0,
  dirty = true
let film,
  frame = 0,
  playhead = 0,
  rate = 1,
  playing = false,
  recorder = null
const mixer = new Mixer(),
  held = new Set(),
  padHeld = new Set(),
  canvas = $('#view')
function fail(err) {
  console.error(err)
  $('#loading').hidden = false
  $('#loadlabel').textContent =
    'Unable to load the game. Use Chrome with hardware acceleration enabled, then reload. ' + err.message
}
function refresh() {
  previous = 0
  clocked = 0
  hudTime = 0
  drawTime = 0
  dirty = true
}
function clear() {
  held.clear()
  overlay = ''
  binding = null
  drag = null
  $('.shade')?.remove()
}
function configure() {
  const s = profile
  if (s.mode === 0) {
    s.region = Math.min(s.region, s.wins)
    s.vehicle = Math.min(s.vehicle, s.wins + 1)
  }
}
function show(page, keepScroll = 0) {
  if (recorder?.state === 'recording') recorder.stop()
  clear()
  configure()
  mixer.level(0)
  state = page
  if (page === 'drive') {
    view.cameraIndex = 0
    view.orbit = 0
    view.pitch = 0.24
    view.zoom = 1
    telemetry = false
  }
  game = view.setup(profile, page)
  game.onMessage = notice
  game.sound = (name) => mixer.hit(name)
  game.fast = prefs.fast
  if (page === 'home') UI.home(profile, game)
  if (page === 'shop') {
    UI.shop(profile, game, tab, view.transparent)
    $('.panel .scroll').scrollTop = keepScroll
  }
  if (page === 'drive') {
    hud()
    countdown = [1, 4, 7].includes(game.m) ? 3 : 0
    updateHud(game, view, telemetry, countdown)
  }
  refresh()
  return save(profile)
}
function pause() {
  clear()
  mixer.level(0)
  overlay = 'pause'
  const g = game
  let devices =
    btn('repair', 'Repair') +
    btn('recover', 'Recover') +
    (![1, 2, 3, 4, 7, 8].includes(g.m) ? btn('refill', 'Return & refill') : '')
  if (g.p.containers.length > 1) devices += btn('balance', 'Transfer between tanks')
  if (g.m === 10) devices += btn('empty', 'Drain tank') + btn('full', 'Fill tank')
  if (g.m === 5) devices += btn('portions', g.manualPortion ? 'Auto portions' : 'Manual portions')
  modal(
    'Paused',
    '<p><b class="lime">' +
      modes[g.m][0] +
      '</b> &nbsp; ' +
      modes[g.m][1] +
      '</p><div class="actions">' +
      devices +
      '</div>' +
      '<div class="actions mt">' +
      btn('settings', 'Settings') +
      btn('guide', 'Guide') +
      btn('map', 'Map') +
      btn('saveReplay', 'Save replay') +
      '</div>' +
      '<div class="actions mt">' +
      btn('restartShop', 'Workshop & restart') +
      btn('start', 'Restart') +
      ([9, 10].includes(g.m) ? btn('bank', 'Finish run') : '') +
      '</div>',
    btn('home', 'Exit run') + go('Resume', 'resume'),
  )
}
function popup(name) {
  overlay = name
  binding = null
  held.clear()
  mixer.level(0)
  if (name === 'settings') UI.settings(profile, state === 'drive')
  if (name === 'records') UI.records(profile)
  if (name === 'fleet') UI.fleet(profile)
  if (name === 'routes') UI.routes(profile)
  if (name === 'modes') UI.modesMenu(profile)
  if (name === 'guide') UI.guide(game)
  if (name === 'map') showMap(game)
}
function close() {
  if (overlay === 'result') return show('home')
  if (state === 'drive' && overlay !== 'pause' && overlay !== 'map') return pause()
  clear()
  if (state === 'home' || state === 'shop') show(state)
  else refresh()
}
function end() {
  state = 'result'
  overlay = 'result'
  held.clear()
  const a = game.result,
    s = profile
  if (a.credits) {
    s.wins++
    s.credits += a.credits
  }
  s.history.unshift(a)
  s.history = s.history.slice(0, 60)
  let k = [a.mode, a.region, a.seed, a.trial].join('/')
  s.best[k] = Math.max(s.best[k] || 0, a.score)
  save(s)
  film = game.film()
  writeFilm(film)
  UI.result(game)
  mixer.hit('chime')
  setTimeout(() => {
    if (state === 'result') mixer.level(0)
  }, 650)
}
function snapshot(index, snap = true) {
  frame = clamp(Math.round(index), 0, film.frames.length - 1)
  const a = film.frames[frame]
  game.cars.forEach((v, i) => v.restore(a.v[i]))
  game.t = a.t
  game.flow = a.f
  game.leg = a.leg || 1
  if (a.station !== undefined) game.station(a.station).volume = a.level
  for (const b of game.blocks) {
    b.x = b.base + (b.cone ? 0 : 4 * Math.sin(a.t * 1.15 + b.phase))
    b.hit = !!(a.hits & (1 << b.phase))
  }
  game.link = a.l != null ? game.station(a.l) : null
  game.delivered = a.d
  if (snap) {
    playhead = a.t
    view.snap()
  }
  filmFrame(film, frame, playing)
  dirty = true
}
async function replay() {
  const data = film || (await readFilm())
  if (!data?.frames?.length) return notice('Complete a run or save a replay from Pause')
  clear()
  mixer.level(0)
  film = data
  state = 'replay'
  game = view.setup(data.options, 'replay', data.config)
  view.change(7)
  view.orbit = -0.7
  playing = true
  rate = 1
  filmHUD(film)
  snapshot(0)
  refresh()
}
function download(blob, name) {
  if (!blob) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'Aqueduct-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
function record() {
  if (recorder?.state === 'recording') {
    recorder.stop()
    return
  }
  try {
    const stream = canvas.captureStream(30),
      parts = []
    recorder = new MediaRecorder(stream, { mimeType: 'video/webm' })
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) parts.push(e.data)
    }
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      download(new Blob(parts, { type: 'video/webm' }), 'replay.webm')
      if ($('[data-act=record]')) $('[data-act=record]').textContent = 'Record WebM'
    }
    recorder.start(500)
    $('[data-act=record]').textContent = 'Stop recording'
  } catch {
    notice('This browser cannot record WebM')
  }
}
function changeVehicle(j) {
  if (!unlocked(profile, j)) return notice('Earn more career deliveries or switch to Free Play')
  profile.vehicle = j
  show(state)
}
function route(j) {
  if (profile.mode === 0 && j > profile.wins)
    return notice('Finish ' + j + ' deliveries to unlock this region')
  profile.region = j
  profile.weather = regions[j][3]
  show('home')
}
async function action(raw) {
  const [act, arg] = raw.split(':'),
    i = Number(arg),
    s = profile,
    g = game
  if (!g) return
  if (['routes', 'modes', 'settings', 'guide', 'records', 'fleet', 'map'].includes(act)) return popup(act)
  if (act === 'home') return show('home')
  if (act === 'start') return show('drive')
  if (act === 'close') return close()
  if (act === 'slot') {
    await save(s)
    profile = await slot(i + 1)
    film = null
    show('home')
    notice('Save slot ' + (i + 1))
    return
  }
  if (act === 'shuffle') {
    s.seed = Math.floor(Math.random() * 999999)
    save(s)
    return popup('routes')
  }
  if (act === 'route') return route(i)
  if (act === 'mode' || act === 'sandbox') {
    s.mode = act === 'sandbox' ? 10 : i
    if (s.mode === 8) {
      s.region = 13
      s.weather = 'sunny'
    }
    if (s.mode === 4) {
      s.region = 11
      s.weather = 'sunny'
    }
    if (s.mode === 3 || s.mode === 7) {
      s.region = 13
      s.weather = 'sunny'
    }
    if (s.mode === 6) {
      s.region = 0
      s.weather = 'sunny'
    }
    show(act === 'sandbox' ? 'shop' : 'home')
    if (s.mode === 8) popup('routes')
    return
  }
  if (act === 'careerNext') return route(Math.min(s.wins, s.region + 1, 13))
  if (act === 'shop' && state === 'drive') {
    pause()
    overlay = 'confirmShop'
    return modal(
      'Workshop',
      '<p>Opening the workshop ends the current attempt. Save your run first to watch it later.</p>',
      btn('resume', 'Resume') +
        btn('saveReplay', 'Save replay') +
        btn('restartShop', 'Open workshop', 'primary'),
    )
  }
  if (act === 'shop' || act === 'restartShop') {
    tab = 0
    return show('shop')
  }
  if (act === 'shopTab') {
    tab = i
    return UI.shop(s, g, tab, view.transparent)
  }
  if (act === 'prev' || act === 'next') {
    const n = s.mode === 0 ? Math.min(15, s.wins + 2) : 15
    return changeVehicle((s.vehicle + n + (act === 'prev' ? -1 : 1)) % n)
  }
  if (act === 'vehicle') return changeVehicle(i)
  if (act === 'paint') {
    ;(s.builds[s.vehicle] ??= {}).paint = colors[i]
    return show('shop', $('.panel .scroll').scrollTop)
  }
  if (act === 'test') {
    s.mode = 8
    s.region = 13
    s.trial = 0
    show('home')
    return popup('routes')
  }
  if (act === 'saveDesign') {
    s.designs.unshift({
      vehicle: s.vehicle,
      build: { ...s.builds[s.vehicle] },
      physics: { ...s.physics },
      preset: s.preset,
      region: s.region,
      weather: s.weather,
      seed: s.seed,
      trial: s.trial,
    })
    s.designs = s.designs.slice(0, 24)
    const stored = await show('shop')
    notice(stored ? 'Build saved' : 'Build kept for this session only')
    return
  }
  if (act === 'loadDesign') {
    const { build, ...rest } = structuredClone(s.designs[i])
    Object.assign(s, rest)
    s.builds[s.vehicle] = build
    s.mode = 10
    tab = 0
    show('shop')
    notice('Build loaded in Free Play')
    return
  }
  if (act === 'resetPhysics') {
    s.physics = {}
    return show('shop')
  }
  if (act === 'mute') {
    if (prefs.volume > 0) {
      mutedLevel = prefs.volume
      prefs.volume = 0
    } else prefs.volume = mutedLevel
    UI.home(s, g)
    save(s)
    notice(prefs.volume ? 'Sound on' : 'Sound off')
    return
  }
  if (act === 'bind') {
    binding = arg
    document.querySelectorAll('.binding').forEach((b) => b.classList.remove('binding'))
    const el = $('[data-act="bind:' + arg + '"]')
    el.classList.add('binding')
    el.textContent = 'Press key'
    return
  }
  if (act === 'defaults') {
    prefs.keys = {}
    save(s)
    return popup('settings')
  }
  if (act === 'film') return replay()
  if (act === 'saveReplay') {
    film = g.film()
    if (film.frames.length) {
      await writeFilm(film)
      notice('Replay saved in Records')
    }
    return
  }
  if (act === 'camera') {
    view.change((view.cameraIndex + 1) % cams.length)
    notice(cams[view.cameraIndex])
    dirty = true
    return
  }
  if (act === 'transparent') {
    view.transparent = !view.transparent
    dirty = true
    if (state === 'shop') UI.shop(s, g, tab, view.transparent)
    else notice(view.transparent ? 'Cutaway on' : 'Shell restored')
    return
  }
  if (state === 'replay') {
    if (act === 'stepBack' || act === 'stepForward') {
      playing = false
      snapshot(frame + (act === 'stepBack' ? -1 : 1))
    }
    if (act === 'filmPause') {
      playing = !playing
      if (frame >= film.frames.length - 1) snapshot(0)
      else snapshot(frame)
    }
    if (act === 'capture') {
      view.draw(0)
      canvas.toBlob((blob) => download(blob, 'frame.png'))
    }
    if (act === 'record') record()
    return
  }
  if (state !== 'drive') return
  if (act === 'pause') return overlay ? close() : pause()
  if (act === 'resume') {
    clear()
    refresh()
    return
  }
  if (act === 'bank') {
    g.finish(true)
    return end()
  }
  if (act === 'telemetry') telemetry = !telemetry
  if (act === 'pip') {
    prefs.pip = !prefs.pip
    save(s)
  }
  if (act === 'lights') view.lights = !view.lights
  if (act === 'fast') {
    prefs.fast = g.fast = !g.fast
    save(s)
  }
  if (act === 'balance') {
    overlay = 'balance'
    const list = (id, selected) =>
      '<select aria-label="' +
      id +
      '" id="' +
      id +
      '">' +
      g.p.containers
        .map(
          (t, i) =>
            '<option value="' +
            i +
            '" ' +
            (i === selected ? 'selected' : '') +
            '>Tank ' +
            (i + 1) +
            ' · ' +
            fmt(t.volume, 1) +
            ' / ' +
            fmt(t.capacity, 1) +
            ' L</option>',
        )
        .join('') +
      '</select>'
    return modal(
      'Transfer pump',
      '<p>Stop and uncouple the hose before shifting the load. Pump until a tank empties or fills, or use ' +
        UI.key('hose') +
        ' to stop early.</p><label class="setting">From ' +
        list('sourceTank', 0) +
        '</label><label class="setting">To ' +
        list('targetTank', 1) +
        '</label>',
      btn('pause', 'Back') + btn('moveWater', 'Start pump', 'primary'),
    )
  }
  if (act === 'moveWater') {
    g.balance(+$('#sourceTank').value, +$('#targetTank').value)
    if (g.balancing) action('resume')
    return
  }
  if (act === 'portions') {
    g.manualPortion = !g.manualPortion
    notice(g.manualPortion ? 'Choose your portions' : 'Automatic portions')
    return pause()
  }
  if (act === 'advance') g.advance()
  if (act === 'hose' && !countdown) g.connect()
  if (act === 'pump' && !countdown && !g.balancing) g.pump()
  if (act === 'gear') {
    if (g.hasPower) {
      g.pick = (g.pick + 1) % powers.length
      notice(powers[g.pick] + ' · ' + UI.key('use') + ' to use')
    } else notice('Repair kit · ' + UI.key('use') + ' to seal damage')
  }
  if (act === 'use' && !countdown) g.use()
  if (act === 'reset' || act === 'recover' || act === 'refill') {
    if (countdown) return
    if (act === 'refill' && [1, 2, 3, 4, 7, 8].includes(g.m))
      return notice('This event requires the original load')
    g.recover(false, act === 'refill')
    view.snap()
  }
  if (act === 'empty' || act === 'full') {
    if (g.link || g.balancing) g.connect()
    if (act === 'empty') g.drained -= g.p.transfer(-g.p.capacity)
    else g.add(g.p.capacity)
  }
  if (act === 'repair') g.repair()
  if (overlay && ['repair', 'recover', 'refill', 'empty', 'full'].includes(act)) action('resume')
  hudTime = 0
}
function field(el) {
  const path = el.dataset.field
  if (!path) return
  const val =
    el.type === 'checkbox' ? el.checked : el.value !== '' && !isNaN(+el.value) ? Number(el.value) : el.value
  const [scope, k] = path.split('.'),
    s = profile
  if (path === 'scrub') {
    playing = false
    return snapshot(val)
  }
  if (path === 'rate') {
    rate = val
    return
  }
  if (scope === 'pref') {
    prefs[k] = val
    if (k === 'fast') game.fast = val
    if (k === 'adaptive' && !val) {
      view.adjust = 1
      view.resize()
    }
  } else if (scope === 'build') {
    ;(s.builds[s.vehicle] ??= {})[k] = val
  } else if (scope === 'physics') {
    s.physics[k] = val
  } else if (path === 'preset') {
    s.preset = val
    s.physics = {}
  } else if (path === 'seed') {
    s.seed = clamp(Math.round(Number(val) || 0), 0, 999999)
    el.value = s.seed
  } else s[path] = val
  save(s)
  if (state === 'shop' && !overlay) show('shop', $('.panel .scroll').scrollTop)
}
document.addEventListener('saveerror', () => notice('Cannot save to this browser. Progress is in memory.'))
ui.addEventListener('change', (e) => field(e.target))
ui.addEventListener('input', (e) => {
  const el = e.target
  if (el.nextElementSibling?.tagName === 'OUTPUT') el.nextElementSibling.textContent = el.value
  if (el.id === 'scrub') field(el)
})
ui.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]')
  if (el) {
    mixer.start()
    el.blur()
    action(el.dataset.act).catch(fail)
  }
})
window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('[data-hold]')) {
    const t = e.target.closest('[data-hold]')
    t.setPointerCapture(e.pointerId)
    held.add(t.dataset.hold)
    return
  }
  if (e.target !== canvas || overlay) return
  if (state === 'drive' && view.cameraIndex !== 7) view.change(7)
  drag = [e.clientX, e.clientY]
  canvas.setPointerCapture(e.pointerId)
})
window.addEventListener('pointermove', (e) => {
  if (!drag) return
  view.rotate(e.clientX - drag[0], e.clientY - drag[1])
  drag = [e.clientX, e.clientY]
  dirty = true
})
function release(e) {
  drag = null
  held.delete(e.target.closest?.('[data-hold]')?.dataset.hold)
}
window.addEventListener('pointerup', release)
window.addEventListener('pointercancel', release)
canvas.addEventListener('wheel', (e) => {
  view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.001), 0.45, 2.3)
  dirty = true
})
const keyAction = (code) =>
  Object.keys(controls).find((a) => (prefs.keys[a] || controls[a][0]) === code) ||
  { ShiftRight: 'boost', ArrowUp: 'forward', ArrowDown: 'reverse', ArrowLeft: 'left', ArrowRight: 'right' }[
    code
  ]
window.addEventListener('keydown', (e) => {
  if (!game || e.ctrlKey || e.altKey || e.metaKey) return
  if (binding) {
    e.preventDefault()
    if (e.repeat) return
    const code = e.code,
      old = keyAction(code)
    if (old && old !== binding) prefs.keys[old] = prefs.keys[binding] || controls[binding][0]
    prefs.keys[binding] = code
    binding = null
    save(profile)
    const y = $('.modal .scroll').scrollTop
    popup('settings')
    $('.modal .scroll').scrollTop = y
    return
  }
  if (['INPUT', 'SELECT'].includes(e.target.tagName) && e.code !== 'Escape') return
  const act = keyAction(e.code)
  if (e.repeat && act && e.target.tagName !== 'INPUT') {
    e.preventDefault()
    return
  }
  if (overlay) {
    if (act === 'pause' || e.code === 'Escape' || (overlay === 'map' && act === 'map')) close()
    return
  }
  if (e.target.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code)) return
  if (e.repeat) return
  if (state === 'replay') {
    if (act === 'pause' || e.code === 'Escape') action('home')
    else if (act === 'brake') action('filmPause')
    else if (['camera', 'transparent'].includes(act)) action(act)
    else if (act === 'left' || act === 'right') action(act === 'left' ? 'stepBack' : 'stepForward')
    return
  }
  if (state === 'shop' || state === 'home') {
    if (e.code === 'Enter') {
      mixer.start()
      action('start')
    }
    if (act === 'left' || act === 'right') action(act === 'left' ? 'prev' : 'next')
    if (act === 'shop' || (act === 'pause' && state === 'shop')) action(state === 'shop' ? 'home' : 'shop')
    if (act === 'transparent' && state === 'shop') action(act)
    return
  }
  if (state !== 'drive' || !act) return
  e.preventDefault()
  mixer.start()
  held.add(act)
  if (!['forward', 'reverse', 'left', 'right', 'brake', 'boost'].includes(act)) action(act)
})
window.addEventListener('keyup', (e) => held.delete(keyAction(e.code)))
window.addEventListener('blur', () => {
  held.clear()
  if (state === 'drive' && !overlay) pause()
})
function input() {
  let pad = navigator.getGamepads?.()?.[0],
    gas = Number(held.has('forward')) - Number(held.has('reverse')),
    steer = Number(held.has('right')) - Number(held.has('left')),
    brake = held.has('brake'),
    boost = held.has('boost')
  if (pad) {
    const b = (i) => pad.buttons[i]?.value || 0
    if (absPad(pad.axes[0])) steer = pad.axes[0]
    if (b(7) || b(6)) gas = b(7) - b(6)
    brake ||= b(0) > 0.25
    boost ||= b(1) > 0.25
    for (let [id, a] of [
      [2, 'hose'],
      [3, 'pump'],
      [4, 'camera'],
      [5, 'reset'],
      [9, 'pause'],
    ]) {
      if (b(id) > 0.5) {
        if (!padHeld.has(id)) action(a)
        padHeld.add(id)
      } else padHeld.delete(id)
    }
  }
  return { gas, steer, brake, boost }
}
function absPad(x) {
  return Math.abs(x) > 0.11
}
function tick(now) {
  const elapsed = previous ? (now - previous) / 1000 : 0
  previous = now
  const dt = Math.min(elapsed, 0.15)
  drawTime += dt
  if (overlay === 'pause' && !navigator.getGamepads?.()?.[0]?.buttons[9]?.pressed) padHeld.delete(9)
  if (overlay === 'pause' && navigator.getGamepads?.()?.[0]?.buttons[9]?.pressed && !padHeld.has(9)) {
    padHeld.add(9)
    action('resume')
  }
  if (!overlay) {
    if (state === 'drive') {
      const keys = input()
      if (countdown > 0) countdown = Math.max(0, countdown - dt)
      else {
        clocked += dt * (game.active === 11 ? 0.4 : 1)
        while (clocked >= 1 / 120 && !game.result) {
          game.step(1 / 120, keys)
          clocked -= 1 / 120
        }
      }
      view.draw(dt, prefs.pip)
      mixer.update(game, prefs.volume, keys.gas)
      if ((hudTime -= dt) <= 0) {
        updateHud(game, view, telemetry, countdown)
        hudTime = 0.056
      }
      if (game.result) end()
      view.adapt(elapsed)
    } else if (state === 'replay') {
      if (playing) {
        playhead += dt * rate
        const frames = film.frames
        while (frame < frames.length - 1 && playhead >= frames[frame + 1].t) frame++
        const a = frames[frame],
          b = frames[frame + 1] || a
        if (frame === frames.length - 1) {
          playing = false
          if (recorder?.state === 'recording') recorder.stop()
        }
        snapshot(frame, false)
        if (frame > 0 && frame !== game.spillFrame) {
          game.spillFrame = frame
          const spill = a.v[0][0] - frames[frame - 1].v[0][0],
            v = game.p,
            tank = v.containers[0],
            body = v.bodies.find((b) => b.tanks.length)
          if (spill > 0) {
            const side = Math.sign(tank.sloshX) || 1
            const loc = view.view[0].tank.getWorldPosition(view.camera.position.clone())
            view.fx.splash({
              x: loc.x + Math.cos(body.yaw) * side * tank.w * 0.48,
              y: loc.y + tank.h * 0.45,
              z: loc.z - Math.sin(body.yaw) * side * tank.w * 0.48,
              vx: body.vx + Math.cos(body.yaw) * side,
              vy: 0.6,
              vz: body.vz - Math.sin(body.yaw) * side,
              liters: spill,
            })
          }
        }
        if (b !== a && Math.abs(b.v[0][10] - a.v[0][10]) < 5) {
          let f = clamp((playhead - a.t) / (b.t - a.t))
          game.cars.forEach((v, i) => {
            if (Math.abs(b.v[i][12] - a.v[i][12]) < 6)
              v.restore(a.v[i].map((n, j) => n + (b.v[i][j] - n) * f))
          })
        }
      }
      if (dirty || playing) {
        view.draw(dt)
        dirty = false
      }
    } else if (dirty || drag || drawTime > 0.052) {
      view.draw(drawTime)
      drawTime = 0
      dirty = false
    }
  }
  requestAnimationFrame(tick)
}
async function boot() {
  profile = await open()
  await Promise.all([
    document.fonts.load('24px Rally'),
    document.fonts.load('24px Narrow'),
    document.fonts.load('14px Inter'),
  ])
  view = new Viewport(canvas, prefs)
  show('home')
  $('#loading').hidden = true
  requestAnimationFrame(tick)
}
boot().catch(fail)
