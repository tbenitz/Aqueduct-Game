import { newSlot } from './catalog.js'
export const prefs = {
  slot: 1,
  quality: 1,
  fluid: 1,
  volume: 0.42,
  pip: false,
  fast: false,
  keys: {},
  adaptive: true,
}
let db,
  dir,
  queue = Promise.resolve(),
  memory = {}
export async function open() {
  try {
    db = await new Promise((ok, no) => {
      const req = indexedDB.open('aqueduct.fleet', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('data')
      req.onsuccess = () => ok(req.result)
      req.onerror = no
    })
    Object.assign(prefs, await read('prefs'))
  } catch {
    db = null
  }
  try {
    dir = await navigator.storage.getDirectory()
  } catch {}
  return slot(prefs.slot)
}
function read(k) {
  if (!db) return memory[k]
  return new Promise((ok, no) => {
    let req = db.transaction('data').objectStore('data').get(k)
    req.onsuccess = () => ok(req.result)
    req.onerror = no
  })
}
function put(k, v) {
  memory[k] = v
  if (!db) return
  return new Promise((ok, no) => {
    let tx = db.transaction('data', 'readwrite')
    tx.objectStore('data').put(v, k)
    tx.oncomplete = ok
    tx.onabort = no
  })
}
export async function slot(i) {
  prefs.slot = i
  return { ...newSlot(), ...(await read('slot' + i)) }
}
export const persistent = () => !!db
// Submit both records synchronously, as one transaction. A replay file may
// take longer to flush and must never block a subsequent profile save.
export function save(s) {
  const k = 'slot' + prefs.slot,
    copy = structuredClone(s),
    p = structuredClone(prefs)
  memory[k] = copy
  memory.prefs = p
  if (!db) return Promise.resolve(false)
  return new Promise((ok, no) => {
    const tx = db.transaction('data', 'readwrite')
    tx.oncomplete = () => ok(true)
    tx.onabort = no
    const data = tx.objectStore('data')
    data.put(copy, k)
    data.put(p, 'prefs')
  }).catch(() => {
    db = null
    document.dispatchEvent(new Event('saveerror'))
    return false
  })
}
export function writeFilm(f) {
  const k = 'replay' + prefs.slot
  queue = queue
    .then(async () => {
      if (dir)
        try {
          const file = await dir.getFileHandle(k + '.json', { create: true }),
            w = await file.createWritable()
          await w.write(JSON.stringify(f))
          await w.close()
          await put(k, 'opfs')
          return
        } catch {}
      await put(k, f)
    })
    .catch(() => document.dispatchEvent(new Event('saveerror')))
  return queue
}
export async function readFilm() {
  await queue
  const k = 'replay' + prefs.slot
  let a = await read(k)
  if (a === 'opfs' || (!a && dir))
    try {
      return JSON.parse(await (await (await dir.getFileHandle(k + '.json')).getFile()).text())
    } catch {
      return null
    }
  return a
}
