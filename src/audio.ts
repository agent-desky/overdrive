// Short synthesized transients and a loop scheduled against the audio clock.
export class AudioEngine {
  ctx?: AudioContext
  master!: GainNode
  noise!: AudioBuffer
  muted = false
  beat = 0
  next = 0
  start() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.46
      const comp = ctx.createDynamicsCompressor()
      this.master.connect(comp)
      comp.connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  toggle() {
    this.start()
    this.muted = !this.muted
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.46, this.ctx!.currentTime, 0.015)
  }
  private tone(
    kind: OscillatorType | 'noise',
    hz: number,
    end: number,
    vol: number,
    duration: number,
    delay = 0,
  ) {
    const c = this.ctx!
    const at = c.currentTime + delay,
      g = c.createGain()
    let node: AudioScheduledSourceNode, param: AudioParam
    if (kind === 'noise') {
      const buf = c.createBufferSource(),
        filter = c.createBiquadFilter()
      buf.buffer = this.noise
      filter.type = 'bandpass'
      filter.Q.value = 0.8
      buf.connect(filter)
      filter.connect(g)
      param = filter.frequency
      node = buf
    } else {
      const osc = c.createOscillator()
      osc.type = kind
      osc.connect(g)
      param = osc.frequency
      node = osc
    }
    param.setValueAtTime(hz, at)
    param.exponentialRampToValueAtTime(end, at + duration)
    g.gain.setValueAtTime(0.001, at)
    g.gain.linearRampToValueAtTime(vol, at + 0.006)
    g.gain.exponentialRampToValueAtTime(0.001, at + duration)
    g.connect(this.master)
    node.start(at)
    node.stop(at + duration + 0.01)
  }
  play = (key: string) => {
    if (!this.ctx || this.muted) return
    const tone = this.tone.bind(this)
    switch (key) {
      case 'hit':
      case 'hurt':
      case 'boom':
        tone('sine', key === 'hurt' ? 112 : 194, 31, 0.85, key === 'boom' ? 0.55 : 0.24)
        tone('noise', key === 'hit' ? 4700 : 1220, 117, 0.78, key === 'boom' ? 0.58 : 0.2)
        break
      case 'k':
      case 'r':
        tone('sawtooth', 95, 1250, 0.16, 0.36)
        tone('noise', 460, 6000, 0.56, 0.4)
        break
      case 'j':
      case 'i':
      case ' ':
      case 'swipe':
        tone('noise', key === ' ' ? 1900 : 4800, 240, 0.5, 0.23)
        tone('triangle', 510 + Math.random() * 190, 74, 0.21, 0.14)
        break
      case 'break':
        tone('noise', 7700, 170, 0.55, 0.41)
        tone('square', 540, 70, 0.1, 0.24)
        break
      case 'l':
      case 'shot':
        tone('triangle', key === 'l' ? 1350 : 740, 122, 0.24, 0.17)
        break
      case 'tell':
        tone('square', 290, 540, 0.055, 0.14)
        tone('sine', 580, 1080, 0.14, 0.19, 0.1)
        break
      case 'ready':
      case 'clear':
        for (const [i, n] of [440, 660, 880, 1320].entries()) tone('triangle', n, n, 0.21, 0.36, 0.068 * i)
        break
      default:
        tone('sine', 1100, 630, 0.13, 0.083)
    }
  }
  rhythm() {
    const c = this.ctx
    if (!c || this.muted) return
    if (this.next < c.currentTime) this.next = c.currentTime
    while (this.next < c.currentTime + 0.09) {
      const t = this.next - c.currentTime,
        i = this.beat % 16,
        bar = Math.floor(this.beat / 16) % 8
      const n = [55, 55, 65.41, 49, 55, 55, 73.42, 49][bar]
      if ([0, 3, 6, 10, 14].includes(i)) this.tone('sine', 144, 40, 0.38, 0.21, t)
      if (i === 4 || i === 12) {
        this.tone('noise', 2400, 920, 0.24, 0.17, t)
        this.tone('triangle', 181, 72, 0.22, 0.13, t)
      }
      if (i % 2 === 0 || bar % 2)
        this.tone('noise', 9550, 6300, i % 2 ? 0.043 : 0.1, i % 4 === 2 ? 0.144 : 0.06, t)
      if ([0, 3, 6, 8, 11, 14].includes(i)) {
        const pitch = n * (i === 6 || i === 14 ? 2 : 1)
        this.tone('triangle', pitch, pitch, 0.32, 0.255, t)
        this.tone('sawtooth', pitch, pitch, 0.05, 0.21, t)
      }
      if ([2, 7, 10, 13].includes(i)) {
        for (const mult of [4, 6, 9]) this.tone('triangle', n * mult, n * mult, 0.047, 0.25, t)
      }
      this.next += 60 / 137 / 4
      this.beat++
    }
  }
}
