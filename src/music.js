import { tracks, lengthOf, playBar } from './score.js'

// Partial levels, attack, sustain ratio and release for each instrument.
const voices = {
  piano: [[1, 0.4, 0.15, 0.07, 0.045, 0.032, 0.015], 0.012, 0.082, 0.65],
  harp: [[1, 0.28, 0.19, 0.08, 0.02], 0.009, 0.07, 0.37],
  bell: [[1, 0.05, 0.045, 0, 0.09], 0.028, 0.13, 1.43],
  pluck: [[1, 0.23, 0.1, 0.04], 0.009, 0.09, 0.24],
  lead: [[1, 0.19, 0.12, 0.035, 0.017], 0.041, 0.58, 0.27],
  bow: [
    [1, 0.42, 0.18, 0.15, 0.08, 0.047, 0.025, 0.023, 0.018],
    0.24,
    0.82,
    0.59,
  ],
  pad: [[1, 0.26, 0.11, 0.046, 0.023, 0.009], 0.76, 0.85, 1.24],
  bass: [[1, 0.33, 0.089, 0.014], 0.043, 0.77, 0.21],
}

export function orchestra(ctx, out, index) {
  const waves = {}
  for (let [key, [harmonics]] of Object.entries(voices)) {
    waves[key] = ctx.createPeriodicWave(
      new Float32Array(harmonics.length + 1),
      Float32Array.of(0, ...harmonics),
    )
  }
  const master = ctx.createGain(),
    room = ctx.createConvolver()
  master.connect(out)
  // A short stereo room with a diffuse tail. No external samples or streams.
  let seed = 173
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  function noise(length, channels, decay) {
    const buf = ctx.createBuffer(
      channels,
      Math.floor(length * ctx.sampleRate),
      ctx.sampleRate,
    )
    for (let c = 0; c < channels; c++) {
      const data = buf.getChannelData(c)
      for (let i = 0; i < data.length; i++)
        data[i] = random() * Math.exp((-decay * i) / data.length)
    }
    return buf
  }
  const air = noise(0.24, 1, 0)
  room.buffer = noise(index === 1 ? 1.45 : 2.85, 2, 6.3)
  const wet = ctx.createGain()
  wet.gain.value = index === 1 ? 0.21 : 0.36
  room.connect(wet).connect(master)
  const keys = ctx.createGain()
  keys.connect(master)
  keys.connect(room)
  // Two tempo-synced reflections alternate between the stereo channels.
  for (let i = 1; i <= 2; i++) {
    const tap = ctx.createDelay(2),
      echo = ctx.createGain(),
      pan = ctx.createStereoPanner()
    tap.delayTime.value = (45 * i) / tracks[index].tempo
    echo.gain.value = i === 1 ? 0.155 : 0.077
    pan.pan.value = i === 1 ? -0.69 : 0.69
    keys.connect(tap).connect(echo).connect(pan).connect(master)
  }
  function note(kind, midi, t, d, level, pan) {
    const [, attack, sustain, release] = voices[kind],
      freq = 440 * 2 ** ((midi - 69) / 12)
    const stereo = kind === 'pad' || kind === 'bow'
    const a = Math.min(attack, d * 0.55),
      end = t + d + release
    const env = ctx.createGain(),
      p = env.gain
    p.setValueAtTime(0, t)
    p.linearRampToValueAtTime(level * (stereo ? 0.57 : 1), t + a)
    p.exponentialRampToValueAtTime(level * sustain * (stereo ? 0.57 : 1), t + d)
    p.exponentialRampToValueAtTime(0.00006, end)
    if (kind === 'bass') env.connect(master)
    else if (stereo) {
      env.connect(master)
      env.connect(room)
    } else env.connect(keys)
    for (let cents of stereo ? [-5, 5] : [0]) {
      const osc = ctx.createOscillator(),
        position = ctx.createStereoPanner()
      osc.setPeriodicWave(waves[kind])
      osc.frequency.value = freq
      osc.detune.value = cents
      position.pan.value = pan + cents * 0.055
      osc.connect(position).connect(env)
      osc.start(t)
      osc.stop(end + 0.01)
    }
    if (kind === 'piano' || kind === 'bell') {
      const strike = ctx.createOscillator(),
        bite = ctx.createGain()
      strike.frequency.value = freq * (kind === 'bell' ? 2.716 : 3.009)
      bite.gain.setValueAtTime(0, t)
      bite.gain.linearRampToValueAtTime(level * 0.14, t + 0.005)
      bite.gain.exponentialRampToValueAtTime(0.00001, t + 0.37)
      strike.connect(bite).connect(keys)
      strike.start(t)
      strike.stop(t + 0.38)
    }
  }
  function drum(kind, t, level) {
    const kick = kind === 'kick',
      hat = kind === 'hat'
    const d = kick ? 0.39 : hat ? 0.073 : 0.209
    const env = ctx.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(level, t + 0.005)
    env.gain.exponentialRampToValueAtTime(0.00003, t + d)
    env.connect(master)
    if (kick) {
      let osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(121, t)
      osc.frequency.exponentialRampToValueAtTime(47, t + 0.086)
      osc.connect(env)
      osc.start(t)
      osc.stop(t + d + 0.01)
    } else {
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      src.buffer = air
      filter.type = hat ? 'highpass' : 'bandpass'
      filter.frequency.value = hat ? 7000 : 2100
      filter.Q.value = 0.64
      src.connect(filter).connect(env)
      src.start(t)
      src.stop(t + d + 0.01)
    }
  }
  return { note, drum, master }
}

export function createMusic(settings, onChange) {
  let index = tracks[settings?.index] ? settings.index : 0
  let volume = Number.isFinite(settings?.volume)
    ? Math.min(100, Math.max(0, settings.volume))
    : 40
  let enabled = settings?.enabled ?? true
  let ctx,
    mix,
    current,
    nextBar = 0,
    origin = 0,
    timer,
    sleepTimer
  const snapshot = () => ({ index, volume, enabled })
  const elapsed = () => (current ? Math.max(0, ctx.currentTime - origin) : 0)
  const audible = () => enabled && volume > 0 && !document.hidden
  function fadeOut() {
    if (!current) return
    const bus = current.master,
      t = ctx.currentTime
    if (ctx.state === 'running' && audible()) {
      if (bus.gain.cancelAndHoldAtTime) bus.gain.cancelAndHoldAtTime(t)
      else {
        const value = bus.gain.value
        bus.gain.cancelScheduledValues(t)
        bus.gain.setValueAtTime(value, t)
      }
      bus.gain.linearRampToValueAtTime(0, t + 0.32)
      setTimeout(() => bus.disconnect(), 400)
    } else bus.disconnect()
    current = null
  }
  function begin() {
    current = orchestra(ctx, mix, index)
    const gain = current.master.gain
    origin = ctx.currentTime + 0.045
    nextBar = 0
    gain.setValueAtTime(0, origin)
    gain.linearRampToValueAtTime(1, origin + 0.48)
    const end = origin + lengthOf(tracks[index])
    gain.setValueAtTime(1, end - 1.7)
    gain.linearRampToValueAtTime(0, end)
  }
  function schedule() {
    if (!audible() || ctx.state !== 'running') return
    let track = tracks[index]
    if (current && elapsed() >= lengthOf(track)) {
      fadeOut()
      index = (index + 1) % tracks.length
      track = tracks[index]
      onChange()
    }
    if (!current) begin()
    const barDuration = (60 * track.beats) / track.tempo
    // Look ahead past normal rendering stalls. Drop stale bars on long interruptions.
    while (nextBar < track.parts.length * 8) {
      const t = origin + barDuration * nextBar
      if (t > ctx.currentTime + 1.4) break
      if (t >= ctx.currentTime - 0.1) playBar(current, index, nextBar, t)
      nextBar++
    }
  }
  function sync() {
    clearTimeout(sleepTimer)
    if (!audible()) {
      clearInterval(timer)
      timer = null
      // A pending resume can finish after the user has already turned music off.
      if (ctx) {
        mix.gain.setTargetAtTime(0, ctx.currentTime, 0.018)
        sleepTimer = setTimeout(() => {
          if (!audible()) ctx.suspend().catch(() => {})
        }, 105)
      }
      return
    }
    if (!window.AudioContext) return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        mix = ctx.createGain()
        mix.gain.value = 0
        mix.connect(ctx.destination)
      }
      mix.gain.setTargetAtTime(volume / 100, ctx.currentTime, 0.035)
      if (ctx.state !== 'running')
        ctx
          .resume()
          .then(() => {
            if (audible()) schedule()
            else ctx.suspend().catch(() => {})
          })
          .catch(() => {})
      if (!timer) timer = setInterval(schedule, 260)
      schedule()
    } catch {
      /* Keep the game playable on devices without Web Audio output. */
    }
  }
  function unlock() {
    if (!ctx || ctx.state !== 'running') sync()
  }
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'click'])
    document.addEventListener(event, unlock, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    if (ctx) sync()
  })
  return {
    snapshot,
    elapsed,
    get track() {
      return tracks[index]
    },
    get playing() {
      return !!current && audible() && ctx.state === 'running'
    },
    next() {
      fadeOut()
      index = (index + 1) % tracks.length
      sync()
      onChange()
    },
    toggle() {
      enabled = !enabled
      sync()
      onChange()
    },
    setVolume(value) {
      volume = Math.min(100, Math.max(0, value))
      sync()
      onChange()
    },
  }
}
