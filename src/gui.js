import { vehicles, shapes, baffles } from './physics.js'
import {
  regions,
  modes,
  trials,
  weather,
  controls,
  fmt,
  units,
  clock,
  colors,
  unlocked,
  presets,
  routeLength,
} from './catalog.js'
import { prefs, persistent } from './storage.js'
const paths = {
  coin: 'M12 2 21 7v10l-9 5-9-5V7z M15 9a4 4 0 1 0 0 6',
  volume: 'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 4q8 8 0 16',
  mute: 'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
  settings:
    'M10 2h4l.7 2.6 2.9 1.6L20 5.5l2 3.6-2 2.1v2l2 1.9-2 3.4-2.5-.6-2.8 1.5L14 22h-4l-.7-2.6-2.8-1.5-2.5.6-2-3.4 2-2v-2l-2-2L4 5.5l2.4.7 2.9-1.6Z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  right: 'm9 5 7 7-7 7',
  left: 'm15 5-7 7 7 7',
  down: 'm5 9 7 7 7-7',
  route: 'M5 10a3 3 0 1 1 0-6 3 3 0 1 1 0 6 M8 7h10a3 3 0 1 1 0 6H6a3 3 0 1 0 0 6h9m3-3 3 3-3 3',
  pin: 'M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  drop: 'M12 2c-1 2-7.5 9-7.5 13a7.5 7.5 0 0 0 15 0C19.5 11 13 4 12 2Z M8 15q0 2 2 3',
  flag: 'M4 22V4q4-3 8-1t8 0v11q-4 2-8 0t-8 1 M10 4v9m5-8v9 M5 9q3-2 7-1t7 1',
  map: 'm2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3z M9 3v15m6-12v15',
  mountain: 'M2 19 10 4l4 8 3-5 6 12H2 M7 11l3 2 2-3',
  close: 'm6 6 12 12M6 18 18 6',
  play: 'M6 3v18l14-9Z',
  pause: 'M8 4v16m8-16v16',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  chart: 'M3 3v18h18 M7 16l4-5 4 2 5-8',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 1 1 8 0v4',
  reset: 'M3 4v6h6 M3 10a9 9 0 1 1 1 7',
  plus: 'M12 4v16 M4 12h16',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.01',
}
export const icon = (k) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>'
export const $ = (q) => document.querySelector(q),
  ui = $('#ui')
export const btn = (act, label, cls = 'ghost', title = '') =>
  '<button data-act="' +
  act +
  '" class="' +
  cls +
  '" ' +
  (title ? 'title="' + title + '" aria-label="' + title + '"' : '') +
  '>' +
  label +
  '</button>'
export const sq = (act, i, title) => btn(act, icon(i), 'square', title)
export const go = (label, act = 'start') => btn(act, label + icon('arrow'), 'primary')
export const metric = (a, b) =>
  '<div class="metric"><span class="small">' + a + '</span><b>' + b + '</b></div>'
export const num = (i) => String(i).padStart(2, '0')
const titleCase = (a) => a.replace(/\b\w/g, (c) => c.toUpperCase())
export const keyName = (a) =>
  a
    .replace(/^Key|^Digit/g, '')
    .replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1')
    .replace('Escape', 'Esc') || a
export const key = (a) => keyName(prefs.keys[a] || controls[a][0])
let timer
export function notice(str) {
  clearTimeout(timer)
  const n = $('#notice')
  n.textContent = str
  n.className = 'on'
  timer = setTimeout(() => (n.className = ''), 2350)
}
export function modal(title, body, footer = '', cls = '') {
  $('.shade')?.remove()
  ui.insertAdjacentHTML(
    'beforeend',
    '<div class="shade fill"><div class="modal ' +
      cls +
      '" role="dialog" aria-label="' +
      title +
      '"><header><h2>' +
      title +
      '</h2>' +
      sq('close', 'close', 'Close') +
      '</header><div class="scroll">' +
      body +
      '</div>' +
      (footer ? '<footer>' + footer + '</footer>' : '') +
      '</div></div>',
  )
}
const grid = (children) => '<div class="grid">' + children.join('') + '</div>'
const pick = (act, title, detail, i, chosen = false, locked = false) =>
  btn(
    act,
    '<span class="num">' +
      (locked ? icon('lock') : num(i + 1)) +
      '</span><span><b>' +
      title +
      '</b><span class="minor">' +
      detail +
      '</span></span>',
    'pick' + (chosen ? ' chosen' : ''),
  )
const heading = (s) => '<h3>' + s + '</h3>'
const setting = (title, input) => '<label class="setting">' + title + input + '</label>'
const select = (k, title, v, opts, values = opts) =>
  setting(
    title,
    '<select data-field="' +
      k +
      '">' +
      opts
        .map(
          (option, i) =>
            '<option value="' +
            values[i] +
            '" ' +
            (v == values[i] ? 'selected' : '') +
            '>' +
            option +
            '</option>',
        )
        .join('') +
      '</select>',
  )
const range = (k, title, v, lo, hi, step = 1, unit = '') =>
  setting(
    title,
    '<span class="row"><input type="range" data-field="' +
      k +
      '" min="' +
      lo +
      '" max="' +
      hi +
      '" step="' +
      step +
      '" value="' +
      v +
      '"><output>' +
      v +
      unit +
      '</output></span>',
  )
const check = (k, title, v) =>
  setting(title, '<input type="checkbox" data-field="' + k + '" ' + (v ? 'checked' : '') + '>')
const group = (tabs, key, i) =>
  '<div class="pills">' +
  tabs.map((t, j) => btn(key + ':' + j, t, 'tab' + (i === j ? ' chosen' : ''))).join('') +
  '</div>'
const shapeNames = [
  'Open tank',
  'Open drum',
  'Steel cylinder',
  'Sphere',
  'Clear tank',
  'Water bag',
  'Barrel rack',
  'Low profile',
  'Tower tank',
  'Split tank',
  'Modular',
]
const regionNames = [
  'Rocky<br>Mountain',
  'Alpine<br>Supply',
  'Desert<br>Water Run',
  'Agricultural<br>Valley',
  'Quarry<br>Supply',
  'Arctic<br>Supply',
  'Urban<br>Distribution',
  'Construction<br>Rush',
  'Island<br>Supply',
  'Wilderness<br>Delivery',
  'Hydroelectric<br>Complex',
  'Waterpark<br>Mayhem',
  'Volcanic<br>Frontier',
  'Proving<br>Grounds',
]
function switcher(s, g) {
  return (
    '<div class="switcher">' +
    btn('prev', icon('left'), '', 'Previous vehicle') +
    btn(
      'fleet',
      '<strong>' +
        g.p.spec.name +
        '</strong><span>' +
        fmt(g.p.capacity) +
        ' L &nbsp; / &nbsp; ' +
        shapeNames[shapes.indexOf(g.config.shape)] +
        '</span>',
      'vehicleInfo',
      'Choose vehicle',
    ) +
    btn('next', icon('right'), '', 'Next vehicle') +
    '</div>'
  )
}
export function home(s, g) {
  const [name, dest, desc] = regions[s.region],
    m = s.mode
  const cap = m === 7 ? '75 seconds' : m === 9 || m === 10 ? 'Endless' : units(g.distance)
  const goal =
    m === 7
      ? 'Most water wins'
      : m === 8
        ? trials[s.trial]
        : m === 9
          ? 'Rolling deliveries'
          : m === 10
            ? 'Unrestricted'
            : m === 4
              ? 'Racing pools'
              : m === 5
                ? '3 communities'
                : dest
  const action = [
    'Start delivery',
    'Start race',
    'Start challenge',
    'Start stunts',
    'Start race',
    'Start rescue',
    'Start marathon',
    'Enter arena',
    'Start trial',
    'Start route',
    'Free drive',
  ][m]
  const quantity =
    g.required > 0 ? '<i></i><span>' + icon('drop') + fmt(Math.ceil(g.required)) + ' L</span>' : ''
  ui.innerHTML =
    '<div class="home fill"><header class="header"><button class="brand" data-act="modes"><img src="./mark.svg" alt=""><span><b>AQUEDUCT</b><small>WATER DELIVERY MAYHEM</small></span></button><nav class="nav">' +
    btn('modes', 'Drive', 'active') +
    btn('shop', 'Workshop', '') +
    btn('records', 'Records', '') +
    '</nav><div class="tools"><div class="money">' +
    icon('coin') +
    fmt(s.credits) +
    '</div>' +
    sq('mute', prefs.volume ? 'volume' : 'mute', 'Sound') +
    sq('settings', 'settings', 'Settings & controls') +
    '</div></header>' +
    '<section class="intro">' +
    btn('modes', icon('flag') + modes[m][0] + icon('down'), 'modebtn', 'Change mode') +
    '<h1 class="' +
    ([3, 6, 7, 9, 10].includes(s.region) ? 'long' : '') +
    '">' +
    regionNames[s.region].replace('<br>', ' <br>') +
    '</h1>' +
    '<div class="stats"><span>' +
    icon('pin') +
    goal +
    '</span><i></i><span>' +
    cap +
    '</span>' +
    quantity +
    '</div><div class="actions">' +
    go(action) +
    btn('routes', icon('map') + 'Routes') +
    '</div></section>' +
    '<footer class="footer"><div class="location">' +
    btn(
      'routes',
      icon('mountain') + 'Region ' + num(s.region + 1) + ' / 14 &nbsp; · &nbsp; ' + titleCase(s.weather),
      'eyebrow',
    ) +
    '<span class="ticks">' +
    regions.map((r, i) => '<i class="' + (i === s.region ? 'now' : '') + '"></i>').join('') +
    '</span></div>' +
    switcher(s, g) +
    '</footer></div>'
}
export function modesMenu(s) {
  modal(
    'Choose a mode',
    grid(modes.map(([title, detail], i) => pick('mode:' + i, title, detail, i, i === s.mode))),
    btn('guide', 'Driving guide') + btn('close', 'Back', 'primary'),
    'big',
  )
}
export function routes(s) {
  modal(
    'Choose a route',
    '<p>Each seed changes road bends, elevation and shortcuts. Career unlocks one new region per successful job.</p>' +
      '<div class="grid">' +
      select('weather', 'Weather', s.weather, weather) +
      setting(
        'World seed',
        '<input type="number" min="0" max="999999" data-field="seed" value="' + s.seed + '">',
      ) +
      '</div>' +
      (s.mode === 8
        ? select(
            'trial',
            'Trial',
            s.trial,
            trials,
            trials.map((_, i) => i),
          )
        : '') +
      '<div class="mt">' +
      grid(
        regions.map(([name, dest, desc], i) => {
          let locked = s.mode === 0 && i > s.wins
          return pick(
            'route:' + i,
            name,
            locked
              ? 'Complete ' + i + ' career deliveries'
              : desc + ' · ' + (s.mode === 7 ? 'Arena' : units(routeLength({ ...s, region: i }))),
            i,
            i === s.region,
            locked,
          )
        }),
      ) +
      '</div>',
    btn('shuffle', icon('reset') + ' New seed') + btn('close', 'Done', 'primary'),
    'big',
  )
}
export function fleet(s) {
  modal(
    'Your fleet',
    '<p>Finish career deliveries to unlock vehicles or select Free Play to drive the whole fleet.</p>' +
      grid(
        vehicles.map((v, i) => {
          const lock = !unlocked(s, i)
          return pick(
            'vehicle:' + i,
            v.name,
            lock
              ? 'Unlocks after ' + (i - 1) + ' jobs'
              : fmt(v.capacity) + ' L standard · ' + v.power + ' kW',
            i,
            i === s.vehicle,
            lock,
          )
        }),
      ),
    '',
    'big',
  )
}
export function settings(s, inRun) {
  const i = prefs.slot
  modal(
    'Settings',
    heading('Graphics & audio') +
      select('pref.quality', 'Graphics', prefs.quality, ['Low', 'Medium', 'High', 'Ultra'], [0, 1, 2, 3]) +
      check('pref.adaptive', 'Adaptive resolution', prefs.adaptive) +
      select('pref.fluid', 'Liquid detail', prefs.fluid, ['Performance', 'Balanced', 'Advanced'], [0, 1, 2]) +
      range('pref.volume', 'Sound', prefs.volume, 0, 1, 0.01) +
      check('pref.pip', 'Tank monitor', prefs.pip) +
      check('pref.fast', 'Accelerated pumping', prefs.fast) +
      (inRun
        ? '<p class="mt">Graphics and simulation changes apply on the next run.</p>'
        : heading('Driving') +
          select('preset', 'Handling', s.preset, Object.keys(presets)) +
          check('power', 'Arcade power-ups in eligible modes', s.power) +
          heading('Save slot') +
          group(['Slot 1', 'Slot 2', 'Slot 3'], 'slot', i - 1) +
          '<p class="mt">' +
          (persistent()
            ? 'Progress saves automatically in this browser.'
            : 'Storage is unavailable. Progress lasts for this session.') +
          '</p>') +
      heading('Keyboard') +
      '<div class="bindings">' +
      Object.entries(controls)
        .map(([k, [code, title]]) => setting(title, btn('bind:' + k, key(k), 'key')))
        .join('') +
      '</div><p class="mt">Select a key to rebind it. On a gamepad use the left stick, triggers, A for brake, B for boost, X for hose and Y for pump. Use the bumpers for camera and recovery.</p>',
    btn('defaults', 'Reset keys') + btn('guide', 'Driving guide') + btn('close', 'Done', 'primary'),
  )
}
export function guide(g) {
  const s = g.options,
    m = g.m
  modal(
    'Driving guide',
    '<p><strong class="lime">' +
      modes[m][0] +
      '</strong> &nbsp; ' +
      modes[m][1] +
      '</p>' +
      heading('Drive') +
      '<p>Use ' +
      key('forward') +
      ' to accelerate, ' +
      key('left') +
      ' and ' +
      key('right') +
      ' to steer, ' +
      key('reverse') +
      ' to brake or reverse and ' +
      key('brake') +
      ' to stop. Steer smoothly and let the tank settle before changing direction. ' +
      key('boost') +
      ' adds power and engages low range on ice and mud. Use ' +
      key('reset') +
      ' to recover on the road.</p>' +
      heading('Connect and transfer') +
      '<p>You start loaded. Blue pumps refill you. Park near the green delivery tank and press ' +
      key('hose') +
      ' to connect. Press ' +
      key('pump') +
      ' to start or pause flow. The hose disconnects automatically at the end. With a trailer, pull forward until the rear valve reaches the pump.</p>' +
      heading('Explore') +
      '<p>' +
      key('camera') +
      ' cycles views. ' +
      key('map') +
      ' opens the map. Use ' +
      key('transparent') +
      ' for a cutaway, ' +
      key('telemetry') +
      ' for live engineering data and ' +
      key('pip') +
      ' for a tank monitor. Drag in orbit view to look around. During a run the workshop starts a new attempt.</p>' +
      heading('Equipment') +
      '<p>Enable arcade power-ups in Settings for races, stunts, pools, arena, endless and free play. ' +
      key('gear') +
      ' selects a power-up, ' +
      key('use') +
      ' activates it. Fictional boosts last up to 14 seconds. Without power-ups, ' +
      key('use') +
      ' repairs the tank.</p>',
    btn('close', 'Got it', 'primary'),
  )
}
export function shop(s, g, tab, transparent) {
  const c = g.config,
    p = g.p,
    free = s.mode === 8 || s.mode === 10,
    locked = s.mode === 0 && !s.wins,
    open = [3, 7].includes(s.mode)
  const r = (k, title, lo, hi, step = 0.05) => range('build.' + k, title, c[k], lo, hi, step)
  const checkbox = (k, title) => check('build.' + k, title, c[k])
  const sel = (k, title, opts, values) => select('build.' + k, title, c[k], opts, values)
  let html = ''
  if (tab === 0)
    html =
      (locked
        ? '<p>Complete a delivery to unlock new tanks, lids, baffles, engines and high-flow pumps.</p>'
        : open
          ? '<p>This event uses open, unguarded tanks.</p>'
          : sel('shape', 'Tank', shapeNames, shapes)) +
      sel('material', 'Shell', ['clear', 'steel', 'poly']) +
      (!locked
        ? sel(
            'baffle',
            'Baffles',
            ['None', 'Transverse', 'Twin transverse', 'Longitudinal', 'Perforated', 'Separated'],
            baffles,
          )
        : '') +
      (c.baffle === 'cells' || c.shape === 'split' ? r('cells', 'Compartments', 2, 5, 1) : '') +
      (!locked && !open && !['bag', 'sphere', 'cylinder'].includes(c.shape)
        ? checkbox('lid', 'Sealed lid') + checkbox('guard', 'Overflow guard')
        : '') +
      r('length', 'Length ×', 0.8, 1.2) +
      r('width', 'Width ×', 0.8, 1.2) +
      r('height', 'Height ×', 0.65, 1.6) +
      r('mount', 'Rear offset (m)', -0.25, 0.25) +
      r('raise', 'Lift (m)', 0, 0.6) +
      heading('Paint') +
      '<div class="row" style="flex-wrap:wrap;gap:9px">' +
      colors
        .map(
          (color, i) =>
            '<button class="swatch ' +
            (c.paint === color ? 'selected' : '') +
            '" aria-label="Paint ' +
            (i + 1) +
            '" data-act="paint:' +
            i +
            '" style="background:' +
            color +
            '"></button>',
        )
        .join('') +
      '</div>'
  if (tab === 1)
    html =
      heading('Drivetrain') +
      (!locked ? r('engine', 'Engine ×', 0.65, 1.8) : '') +
      r('drive', 'Final drive ×', 0.75, 1.4) +
      r('brakes', 'Brakes ×', 0.7, 1.55) +
      r('friction', 'Tire grip ×', 0.6, 1.55) +
      r('track', 'Track width ×', 0.9, 1.2) +
      r('suspension', 'Suspension ×', 0.65, 1.6) +
      (!locked ? checkbox('active', 'Active leveling') : '') +
      checkbox('ballast', 'Ballast') +
      checkbox('protect', 'Protection frame') +
      heading('Water equipment') +
      (!locked ? r('pump', 'Flow multiplier', 0.6, 2.5, 0.1) : '') +
      r('hose', 'Hose length (m)', 12, 42, 1) +
      sel('valve', 'Outlet', ['left', 'center', 'right']) +
      checkbox('repair', 'Repair kit · no time penalty') +
      checkbox('tray', 'Recovery tray · catches up to 4.5%') +
      checkbox('legs', 'Stabilizer legs')
  if (tab === 2)
    html =
      select('preset', 'Handling', s.preset, Object.keys(presets)) +
      (free
        ? '<p>Experiment settings apply in Free Play and Engineering Trials.</p>' +
          [
            ['fill', 'Initial fill', 0, 1, 0.01],
            ['density', 'Density (kg/L)', 0.4, 2],
            ['gravity', 'Gravity (m/s²)', 1, 20, 0.01],
            ['slosh', 'Slosh ×', 0, 2],
            ['damping', 'Damping ×', 0.1, 3],
            ['bafflePower', 'Baffle strength ×', 0.1, 2],
            ['damage', 'Damage ×', 0, 2],
            ['spill', 'Spill ×', 0, 2],
            ['assist', 'Recovery aid', 0, 1],
            ['wind', 'Wind (m/s)', -25, 25, 1],
          ]
            .map(([k, title, lo, hi, step]) => range('physics.' + k, title, c[k], lo, hi, step || 0.05))
            .join('') +
          select('weather', 'Weather', s.weather, weather) +
          btn('resetPhysics', 'Restore preset', 'ghost mt')
        : '<p class="mt">Switch to Free Play to adjust fill, gravity, density, wind, water loss and damping.</p>' +
          btn('sandbox', 'Use Free Play', 'primary'))
  if (tab === 3)
    html =
      '<p>Designs include tank, equipment, physics, weather, region and world seed.</p>' +
      btn('saveDesign', icon('plus') + ' Save build', 'primary') +
      '<div class="deck mt">' +
      s.designs
        .map((a, i) =>
          pick(
            'loadDesign:' + i,
            vehicles[a.vehicle].name,
            shapeNames[shapes.indexOf(a.build.shape || 'open')] +
              ' · ' +
              regions[a.region][0] +
              ' · ' +
              a.seed,
            i,
          ),
        )
        .join('') +
      '</div>'
  ui.innerHTML =
    '<section class="panel"><header><h2>Workshop</h2>' +
    sq('home', 'close', 'Back to dispatch') +
    '</header>' +
    switcher(s, g) +
    group(['Tank', 'Gear', 'Physics', 'Builds'], 'shopTab', tab) +
    '<div class="scroll">' +
    html +
    '</div><footer>' +
    btn('test', 'Run trial') +
    go('Drive') +
    '</footer></section>' +
    '<div class="shopInfo">' +
    metric('Capacity', fmt(p.capacity) + ' L') +
    metric('Loaded mass', fmt(p.totalMass) + ' kg') +
    metric('Power', fmt(c.engine * p.spec.power) + ' kW') +
    '</div>' +
    '<div class="shopActions"><span class="hint">Drag to orbit · Scroll to zoom</span>' +
    btn('transparent', transparent ? 'Show shell' : 'Cutaway') +
    btn('home', 'Done', 'primary') +
    '</div>'
}
export function records(s) {
  modal(
    'Records',
    '<div class="metrics">' +
      metric('Career jobs', s.wins) +
      metric('Credits', fmt(s.credits)) +
      metric('Best score', fmt(Math.max(0, ...Object.values(s.best)))) +
      '</div>' +
      '<p>Compare runs with the same seed, region and trial to measure the effect of each build.</p>' +
      (s.history.length
        ? '<table class="record"><thead><tr>' +
          [
            'Build / event',
            'Route · seed',
            'Time',
            'Finish L',
            'Lost L',
            'Top km/h',
            'Roll °',
            'Slosh',
            'Brake m',
            'kWh',
            'Score',
          ]
            .map((x) => '<th>' + x + '</th>')
            .join('') +
          '</tr></thead><tbody>' +
          s.history
            .map(
              (a) =>
                '<tr><td>' +
                a.name +
                ' · ' +
                a.shape +
                ' / ' +
                a.baffle +
                '<br><span class="minor">' +
                (a.mode === 8 ? trials[a.trial] : modes[a.mode][0]) +
                ' · ' +
                fmt(a.capacity) +
                ' L</span></td><td>' +
                num(a.region + 1) +
                ' · ' +
                a.seed +
                '</td><td>' +
                fmt(a.time, 1) +
                '</td><td>' +
                fmt(a.water, 1) +
                '</td><td>' +
                fmt(a.spilled + a.leaked, 1) +
                '</td><td>' +
                fmt(a.peak * 3.6, 1) +
                '</td><td>' +
                fmt(a.roll * 57.296, 1) +
                '</td><td>' +
                fmt(a.slosh * 100) +
                '%</td><td>' +
                (a.braking === null ? '—' : fmt(a.braking, 1)) +
                '</td><td>' +
                fmt(a.energy / 3600000, 3) +
                '</td><td>' +
                fmt(a.score) +
                '</td></tr>',
            )
            .join('') +
          '</tbody></table>'
        : '<p>Complete your first delivery or engineering test to start a log.</p>'),
    btn('film', 'Last replay') + btn('close', 'Done', 'primary'),
    'big',
  )
}
export function result(g) {
  let a = g.result,
    s = g.options
  const title =
    a.mode === 1 && !a.ok
      ? 'Did not finish'
      : [1, 4, 7].includes(a.mode)
        ? 'Place ' + a.rank + ' of ' + g.cars.length
        : a.mode === 8
          ? 'Trial complete'
          : a.mode >= 9
            ? 'Run saved'
            : a.ok
              ? 'Delivery complete'
              : 'Delivery missed'
  modal(
    title,
    '<div class="score">' +
      fmt(a.score) +
      '<span>POINTS ' +
      (a.credits ? ' &nbsp; / &nbsp; +' + fmt(a.credits) + ' CR' : '') +
      '</span></div>' +
      '<div class="metrics">' +
      metric(a.mode === 7 || a.mode === 8 ? 'Remaining' : 'Delivered', fmt(a.water, 1) + ' L') +
      metric('Retained', fmt(a.retention * 100, 1) + '%') +
      metric('Time', fmt(a.time, 1) + ' s') +
      metric('Spilled', fmt(a.spilled, 1) + ' L') +
      metric('Leaked', fmt(a.leaked, 1) + ' L') +
      metric('Peak speed', fmt(a.peak * 3.6) + ' km/h') +
      '</div>' +
      (a.braking === null ? '' : '<p>Braking distance &nbsp; ' + fmt(a.braking, 2) + ' m</p>') +
      (a.reclaimed ? '<p>Recovered ' + fmt(a.reclaimed, 1) + ' L of spilled water.</p>' : '') +
      (a.drained ? '<p>Drained ' + fmt(a.drained, 1) + ' L in free play.</p>' : '') +
      (a.mode === 0 && a.time > g.limit ? '<p>Late delivery · Time penalty applied</p>' : '') +
      (a.reason ? '<p>' + a.reason + '</p>' : '') +
      (a.ok && a.mode === 0 && s.wins < 14
        ? '<p class="lime">New route unlocked · ' + regions[s.wins][0] + '</p>'
        : '') +
      (a.mode === 1
        ? '<p>Adjusted time · ' +
          fmt(a.time + 80 * (1 - a.retention), 1) +
          ' s</p><p>' +
          a.opponents
            .map((b) => b.name + ' · ' + (b.adjusted === null ? 'Behind' : fmt(b.adjusted, 1) + ' s'))
            .join(' &nbsp; / &nbsp; ') +
          '</p>'
        : ''),
    btn('home', 'Home') +
      btn('film', 'Replay') +
      btn('start', 'Retry') +
      (a.mode === 0 && a.ok ? go('Next route', 'careerNext') : btn('shop', 'Workshop', 'primary')),
  )
}
