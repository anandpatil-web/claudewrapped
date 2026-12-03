/**
 * Optional generative ambient score (muted by default). A slow pad of detuned oscillators through a
 * low-pass filter; each slide shifts the chord. Entirely synthesised — no audio files.
 */
const CHORDS = [
  [0, 7, 12, 16], [-3, 4, 9, 12], [2, 9, 14, 17], [-5, 2, 7, 11],
  [0, 4, 7, 14], [-2, 5, 10, 14], [-4, 3, 8, 15], [-7, 0, 5, 12],
]

export class Ambient {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private voices: { osc: OscillatorNode; osc2: OscillatorNode; gain: GainNode }[] = []
  private filter: BiquadFilterNode | null = null

  get on() { return !!this.ctx && this.ctx.state === 'running' }

  start() {
    if (this.ctx) { this.ctx.resume(); this.fade(0.16); return }
    const AC = window.AudioContext || (window as any).webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    this.ctx = ctx
    const master = ctx.createGain()
    master.gain.value = 0
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 900
    filter.Q.value = 0.6
    // slow filter wobble
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = 0.05
    lfoGain.gain.value = 350
    lfo.connect(lfoGain).connect(filter.frequency)
    lfo.start()
    filter.connect(master).connect(ctx.destination)
    this.master = master
    this.filter = filter
    for (let i = 0; i < 4; i++) {
      const gain = ctx.createGain()
      gain.gain.value = 0.14
      const osc = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      osc.type = 'sine'
      osc2.type = 'triangle'
      osc2.detune.value = 7
      osc.connect(gain); osc2.connect(gain)
      gain.connect(filter)
      osc.start(); osc2.start()
      this.voices.push({ osc, osc2, gain })
    }
    this.setSlide(0)
    this.fade(0.16)
  }

  stop() {
    this.fade(0)
    setTimeout(() => this.ctx?.suspend(), 900)
  }

  private fade(v: number) {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setTargetAtTime(v, t, 0.6)
  }

  setSlide(i: number) {
    if (!this.ctx) return
    const chord = CHORDS[i % CHORDS.length]
    const base = 110 // A2
    const t = this.ctx.currentTime
    this.voices.forEach((v, k) => {
      const f = base * Math.pow(2, chord[k] / 12)
      v.osc.frequency.setTargetAtTime(f, t, 1.2)
      v.osc2.frequency.setTargetAtTime(f * 2, t, 1.2)
    })
    this.filter?.frequency.setTargetAtTime(600 + (i % 5) * 180, t, 2)
  }

  dispose() {
    this.ctx?.close()
    this.ctx = null
    this.voices = []
  }
}
