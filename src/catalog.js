export const regions = [
  ['Rocky Mountain Delivery', 'Meadow Farm', 'Pine valley', 'sunny'],
  ['Alpine Supply Route', 'Alpine Village', 'High pass', 'fog'],
  ['Desert Water Run', 'Mesa Outpost', 'Red sands', 'sunny'],
  ['Agricultural Valley', 'Willow Orchard', 'Irrigation district', 'sunset'],
  ['Quarry Supply', 'Granite Works', 'Haul roads', 'overcast'],
  ['Arctic Supply', 'Polar Station', 'Ice and snow', 'snow'],
  ['Urban Distribution', 'Central Fountain', 'City streets', 'sunny'],
  ['Construction Rush', 'Cement Plant', 'Work zone', 'rain'],
  ['Island Supply', 'Coral Resort', 'Coastal road', 'sunny'],
  ['Wilderness Delivery', 'Ranger Camp', 'Forest trails', 'heavy rain'],
  ['Hydroelectric Complex', 'Cascade Dam', 'River gorge', 'sunset'],
  ['Waterpark Mayhem', 'Lagoon Pool', 'Water park', 'sunny'],
  ['Volcanic Frontier', 'Basalt Station', 'Lava field', 'dust'],
  ['Hydro Proving Grounds', 'Test Reservoir', 'Test circuit', 'sunny'],
]
export const modes = [
  [
    'Career Delivery',
    'Earn credits for time, water and clean driving. New regions and vehicles unlock as you finish jobs.',
  ],
  [
    'Water Rush Grand Prix',
    'Race three drivers. Each percentage point of lost water costs 0.8 seconds. Pump at the finish to lock in your time.',
  ],
  ['Maximum Retention', 'Avoid moving barriers and deliver at least 70% of your starting load. No refills.'],
  [
    'Splash Stunts',
    'Jump, drift and land on two wheels. Deliver at least 25% of your starting load to bank your points.',
  ],
  [
    'Fill the Pool',
    'Race two rivals to fill your pool first. Unload at each green stop, refill at the next blue one and keep going.',
  ],
  [
    'Reservoir Rescue',
    'Divide your load between three communities. Stop at each green pump before the deadline.',
  ],
  ['Mountain Marathon', 'Take the long way through ten sections. A refill is available halfway.'],
  ['Tanker Ball', 'Ram rivals in the arena. Keep the most water on board for 75 seconds. Open tanks only.'],
  [
    'Hydro Engineering Trials',
    'Measure braking, stability and loss with repeatable test runs. Compare builds under Records.',
  ],
  ['Endless Delivery', 'Deliver at each green pump and refill at each blue one. The road keeps going.'],
  [
    'Free Play',
    'Experiment with every vehicle, the weather and fluid physics. Fill or empty your tank at will.',
  ],
]
export const trials = ['Emergency braking', 'Slalom', 'Hill climb', 'Side slope', 'Rough road']
export const weather = [
  'sunny',
  'fog',
  'overcast',
  'rain',
  'heavy rain',
  'thunderstorm',
  'snow',
  'blizzard',
  'dust',
  'sunset',
  'night',
]
export const powers = [
  'Super Baffle',
  'Active Balance',
  'Traction Boost',
  'Splash Guard',
  'Emergency Refill',
  'Rapid Pump',
  'Turbo Tanker',
  'Liquid Lock',
  'Low Gravity Cargo',
  'Suspension Shield',
  'Leak Seal',
  'Slow Motion',
  'Water Recovery',
  'Quick Recovery',
  'Double Delivery',
]
export const presets = {
  Relaxed: { assist: 1, damage: 0.4, spill: 0.45, damping: 1.5, slosh: 0.82 },
  Arcade: { assist: 0.8, damage: 0.65, spill: 1, damping: 1, slosh: 1.15, engine: 1.2 },
  Realistic: { assist: 0.1, damage: 1, spill: 1, damping: 0.84, slosh: 1 },
  Engineering: { assist: 0.5, damage: 1, spill: 1, damping: 1, slosh: 1 },
}
export const controls = {
  forward: ['KeyW', 'Accelerate'],
  reverse: ['KeyS', 'Brake / reverse'],
  left: ['KeyA', 'Left'],
  right: ['KeyD', 'Right'],
  brake: ['Space', 'Parking brake'],
  boost: ['ShiftLeft', 'Boost'],
  hose: ['KeyE', 'Hose coupling'],
  pump: ['KeyF', 'Pump'],
  gear: ['KeyQ', 'Cycle equipment'],
  use: ['KeyX', 'Activate item'],
  shop: ['KeyB', 'Workshop'],
  reset: ['KeyR', 'Recover'],
  camera: ['KeyC', 'Camera'],
  transparent: ['KeyT', 'Cutaway'],
  map: ['KeyM', 'Map'],
  telemetry: ['KeyH', 'Telemetry'],
  pip: ['KeyV', 'Tank monitor'],
  lights: ['KeyL', 'Headlights'],
  pause: ['Escape', 'Pause'],
}
export const cams = ['Chase', 'Cockpit', 'Tank', 'Axle', 'Tracking', 'Drone', 'Cutaway', 'Orbit']
export const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(n, b))
export const fmt = (n, d = 0) =>
  Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
export const clock = (n) =>
  Math.floor(Math.abs(n) / 60) + ':' + String(Math.floor(Math.abs(n) % 60)).padStart(2, '0')
export const units = (n) => (n < 1000 ? fmt(n) + ' m' : fmt(n / 1000, 2) + ' km')
export const colors = [
  '#ff6419',
  '#e7eeea',
  '#0099cd',
  '#ed3838',
  '#ffe237',
  '#60ba86',
  '#4d6576',
  '#313543',
  '#aa6bcb',
]
export const nameFor = (n, mode, region) =>
  mode === 4
    ? 'Pool ' + Math.ceil(n / 2)
    : mode === 5
      ? ['Pine Farm', 'Ridge Village', 'Summit Clinic'][n - 1]
      : mode === 9
        ? 'Station ' + Math.ceil(n / 2)
        : regions[region][1]
export const newSlot = () => ({
  credits: 0,
  wins: 0,
  history: [],
  best: {},
  designs: [],
  builds: {},
  mode: 0,
  vehicle: 0,
  region: 0,
  seed: 42,
  trial: 0,
  preset: 'Relaxed',
  weather: 'sunny',
  physics: {},
  power: false,
})
export const unlocked = (slot, i) => slot.mode !== 0 || Math.min(slot.wins + 1, 14) >= i
export const routeLength = ({ mode: m, region: r, trial: t }) =>
  [1 + Math.floor(r / 3), 3, 2, 2, 1, 3, 10, 0, t > 1 ? 2 : 1, 1, 1][m] * 220
