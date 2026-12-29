// Audio is synthesized locally. The water bands are driven by solver activity.
export class Mixer {
  start() {
    if (this.ctx) {
      this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const c = (this.ctx = new AudioContext())
    this.master = c.createGain()
    this.master.gain.value = 0
    this.master.connect(c.destination)
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      a = buf.getChannelData(0)
    for (let j = 0; j < a.length; j++) a[j] = Math.random() * 2 - 1
    this.voices = {}
    for (let k of ['idle', 'harmonic', 'pump', 'gravel', 'wave', 'spray', 'rain', 'brake', 'flow', 'shock']) {
      const oscillator = ['idle', 'harmonic', 'pump'].includes(k)
      const v = oscillator ? c.createOscillator() : c.createBufferSource()
      if (oscillator) v.type = k === 'harmonic' ? 'triangle' : 'sawtooth'
      else {
        v.buffer = buf
        v.loop = true
      }
      const f = c.createBiquadFilter(),
        g = c.createGain()
      g.gain.value = 0
      f.type = oscillator ? 'lowpass' : 'bandpass'
      f.Q.value = oscillator ? 1.2 : 0.78
      v.connect(f)
      f.connect(g)
      g.connect(this.master)
      v.start(0)
      this.voices[k] = { v, g, f }
    }
    this.lastWater = 0
    this.lastBump = 0
  }
  hit(name) {
    if (!this.ctx) return
    const c = this.ctx,
      t = c.currentTime
    const tone = (hz, delay, duration, amp, end = hz) => {
      const o = c.createOscillator(),
        g = c.createGain()
      o.frequency.setValueAtTime(hz, t + delay)
      o.frequency.exponentialRampToValueAtTime(end, t + delay + duration)
      g.gain.setValueAtTime(amp, t + delay)
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + duration)
      o.connect(g)
      g.connect(this.master)
      o.start(t + delay)
      o.stop(t + delay + duration)
    }
    if (name === 'valve') {
      tone(800, 0, 0.08, 0.23, 110)
      tone(360, 0.08, 0.15, 0.2, 50)
    }
    if (name === 'chime') {
      tone(523, 0, 0.36, 0.15)
      tone(659, 0.095, 0.33, 0.16)
      tone(784, 0.18, 0.42, 0.15)
    }
    if (name === 'hit') {
      tone(159, 0, 0.34, 0.43, 31)
      tone(370, 0.01, 0.1, 0.13, 78)
    }
  }
  level(v) {
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.055)
  }
  update(s, volume, gas) {
    if (!this.ctx) return
    const c = this.ctx,
      p = s.p,
      t = c.currentTime
    this.level(volume)
    const mix = (key, vol, f, hz) => {
      let a = this.voices[key]
      a.g.gain.setTargetAtTime(Math.max(0, vol || 0), t, 0.054)
      a.f.frequency.setTargetAtTime(f || 200, t, 0.07)
      if (hz) a.v.frequency.setTargetAtTime(hz, t, 0.044)
    }
    let rpm = p.rpm / 30,
      vel = Math.min(1, Math.abs(p.speed) * 0.05)
    mix('idle', 0.09 + 0.086 * Math.abs(gas), 130 + rpm * 1.23, rpm)
    mix('harmonic', 0.061 + 0.028 * vel, 420 + rpm * 1.3, rpm * 2.01)
    mix(
      'gravel',
      vel * (p.surface === 'asphalt' ? 0.045 : 0.21),
      p.surface === 'mud' ? 190 : p.surface === 'gravel' ? 1340 : 490,
    )
    let slosh = Math.min(1, p.sloshVelocity * 0.34 + p.slosh * 0.47)
    mix('wave', 0.31 * slosh, 380 + slosh * 680 + Math.sin(t * 9) * 70)
    mix(
      'spray',
      Math.min(
        0.45,
        (p.spilled - this.lastWater) * 0.36 + p.damage * 0.05 + (p.surface === 'water' ? vel * 0.35 : 0),
      ),
      1680,
    )
    this.lastWater = p.spilled
    mix('rain', /rain|thunder/.test(p.config.weather) ? 0.11 : 0, 3400)
    mix('flow', s.flow ? 0.18 : 0, 880 + Math.sin(t * 15) * 170)
    mix('pump', s.flow ? 0.092 : 0, 217, 82 + Math.sin(t * 24) * 2)
    mix('brake', p.braking ? 0.125 * vel : 0, 2580)
    mix('shock', Math.min(0.26, Math.abs(p.bump) * 0.011), 120)
    if (p.lastImpact > 3 && t - this.lastBump > 0.35) {
      this.hit('hit')
      this.lastBump = t
    }
  }
}
