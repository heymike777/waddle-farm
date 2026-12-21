import { track } from './telemetry.js'
let audio,
  fx,
  music,
  settings,
  beat = 0,
  next = 0
export function mix(options) {
  settings = options
  if (!audio) return
  for (const [bus, key] of [
    [fx, 'effects'],
    [music, 'music'],
  ]) {
    bus.gain.setTargetAtTime(settings.muted ? 0 : (settings[key] / 100) ** 1.5, audio.currentTime, 0.018)
  }
}
export function unlock() {
  if (!window.AudioContext || !settings || settings.muted || document.hidden) return
  try {
    if (!audio) {
      const ctx = new AudioContext()
      fx = ctx.createGain()
      music = ctx.createGain()
      fx.connect(ctx.destination)
      music.connect(ctx.destination)
      audio = ctx
      mix(settings)
      setInterval(schedule, 100)
    }
    if (audio.state === 'suspended' || audio.state === 'interrupted')
      void audio.resume().catch(() => track('audio_error'))
  } catch {
    track('audio_error')
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void audio?.suspend().catch(() => {})
  else if (audio) unlock()
})
function tone(bus, hz, t, duration, volume, wave = 'sine', bend = 1) {
  const osc = audio.createOscillator(),
    env = audio.createGain()
  osc.type = wave
  osc.frequency.setValueAtTime(hz * bend, t)
  osc.frequency.exponentialRampToValueAtTime(hz, t + 0.045)
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(volume, t + 0.009)
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(env).connect(bus)
  osc.start(t)
  osc.stop(t + duration)
}
export function note(hz, delay = 0, duration = 0.16) {
  if (audio?.state === 'running' && !settings.muted && settings.effects)
    tone(fx, hz, audio.currentTime + delay, duration, 0.075, 'sine', 0.95)
}
export function sound(event, pitch = 0) {
  if (audio?.state !== 'running' || settings.muted || !settings.effects) return
  const t = audio.currentTime
  if (event === 'pick') {
    tone(fx, 420 * 2 ** (Math.min(10, pitch) / 12), t, 0.18, 0.12, 'sine', 0.42)
    tone(fx, 1190, t + 0.047, 0.1, 0.034, 'triangle', 0.7)
  } else if (event === 'sale') {
    for (const [i, hz] of [988, 1319, 1568].entries()) {
      tone(fx, hz, t + 0.082 * i, 0.38, 0.085)
      tone(fx, hz * 2.016, t + 0.082 * i, 0.2, 0.02)
    }
  } else if (event === 'build') {
    for (let i = 0; i < 3; i++) tone(fx, 116 + 24 * i, t + i * 0.125, 0.17, 0.19, 'triangle', 2.4)
    note(784, 0.32, 0.28)
    note(1046, 0.42, 0.42)
  } else if (event === 'area') {
    for (const [i, hz] of [392, 494, 587, 784, 988, 1175, 1568].entries()) {
      tone(fx, hz, t + i * 0.105, 0.76, 0.105, 'triangle')
      note(hz / 2, i * 0.105, 0.72)
    }
  }
}
// Eight bars in G, with a second ending on the repeat. Schedule in audio time
// so rendering hitches don't change the rhythm or cause a burst on return.
const chords = [
  [43, 59, 62],
  [38, 57, 62],
  [40, 55, 59],
  [36, 55, 60],
  [43, 55, 59],
  [45, 60, 64],
  [38, 57, 62],
  [43, 59, 62],
]
const tune = [
  [71, 0, 74, 0, 76, 74, 0, 71],
  [69, 0, 0, 66, 69, 0, 0, 0],
  [67, 0, 71, 74, 0, 71, 0, 0],
  [72, 0, 71, 0, 67, 0, 0, 0],
  [0, 71, 0, 74, 79, 0, 76, 74],
  [72, 0, 0, 69, 0, 72, 0, 0],
  [69, 0, 66, 0, 69, 71, 74, 0],
  [71, 0, 67, 0, 0, 0, 0, 0],
]
function schedule() {
  if (audio.state !== 'running' || document.hidden || settings.muted || !settings.music) return
  const now = audio.currentTime
  if (next < now) next = now + 0.04
  while (next < now + 0.35) {
    const bar = Math.floor(beat / 8) % 8,
      i = beat % 8
    const [root, third, fifth] = chords[bar]
    const play = (midi, volume, duration, wave) =>
      tone(music, 440 * 2 ** ((midi - 69) / 12), next, duration, volume, wave)
    if (i === 0 || i === 4) play(root + (i === 4 ? 7 : 0), 0.114, 1.1)
    if (i === 2 || i === 6) {
      play(third, 0.05, 0.57, 'triangle')
      play(fifth, 0.04, 0.62)
    }
    const key = beat >= 120 ? [74, 0, 71, 0, 67, 0, 0, 0][i] : tune[bar][i]
    if (key) play(key, 0.086, 0.87, 'triangle')
    next += 60 / 166
    beat = (beat + 1) % 128
  }
}
