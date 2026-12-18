import { clamp, type Breed } from './fight'

export type XY = { x: number; y: number }
export type Move = 'slash' | 'launch' | 'slam' | 'shot' | 'dash' | 'storm'
export type Direction = 'slash' | 'launch' | 'slam'
export const paint = {
  slash: '#18f9ff',
  launch: '#ff3781',
  slam: '#c693ff',
  shot: '#ffdf38',
  dash: '#56ffae',
  storm: '#fff037',
}
type Attack = Direction | 'shot'
export const linkWindow = 1.15
const rushDamage = 40
export const glyph = { shot: '◎', slash: '↔', launch: '↑', slam: '↓' }
export const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y)
const headings: Direction[] = ['slash', 'launch', 'slam']
const waves: Breed[][] = [
  ['wolf', 'wolf', 'mask'],
  ['wolf', 'mask', 'wolf', 'mask'],
  ['wolf', 'brute', 'wolf'],
  ['mask', 'brute', 'wolf', 'mask', 'wolf'],
  ['tengu', 'wolf', 'mask'],
]
const point = (x: number, y: number) => ({ x, y })
const decay = (n: number, dt: number) => Math.max(0, n - dt)
export function segmentDistance(p: XY, a: XY, b: XY) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return distance(p, point(a.x + dx * u, a.y + dy * u))
}
export function gesture(path: XY[]): Move {
  const a = path[0],
    b = path[path.length - 1]
  let length = 0,
    area = 0
  for (let i = 1; i < path.length; i++) {
    const s = path[i - 1],
      e = path[i]
    length += distance(s, e)
    area += (s.x - a.x) * (e.y - a.y) - (s.y - a.y) * (e.x - a.x)
  }
  if (length < 35) return 'shot'
  // Isoperimetric ratio rejects narrow loops and scribbles.
  if (
    length > 246 &&
    distance(a, b) < length * 0.22 &&
    Math.abs(area) * 2 * Math.PI > 0.48 * length * length
  )
    return 'storm'
  const dx = b.x - a.x,
    dy = b.y - a.y
  if (Math.abs(dy) > Math.abs(dx) * 1.12) return dy < 0 ? 'launch' : 'slam'
  return 'slash'
}

function measureCut(path: XY[]) {
  const a = path[0],
    b = path[path.length - 1]
  let length = 0,
    turn = a
  for (let i = 1; i < path.length; i++) {
    length += distance(path[i - 1], path[i])
    if (distance(a, path[i]) > distance(a, turn)) turn = path[i]
  }
  const span = distance(a, b)
  const clean = span >= 54 && span >= length * 0.85
  const returning =
    Math.abs(turn.x - a.x) > 90 &&
    Math.abs(turn.y - a.y) < Math.abs(turn.x - a.x) * 0.65 &&
    distance(b, turn) > 90 &&
    span < length * 0.28 &&
    distance(a, turn) + distance(turn, b) >= length * 0.91
  return { clean, returning, turn }
}

export class InkEnemy {
  x = 0
  y = 0
  air = 0
  rise = 0
  juggled = false
  get canSpike() {
    return this.air > 20 && (this.juggled || this.rise < 250)
  }
  chain: Attack[] = []
  linkTime = 0
  lastAttack?: Attack
  rushResist = 0
  repeats(move: Attack) {
    return this.lastAttack === move && this.linkTime > linkWindow - 0.86
  }
  resetChain() {
    this.chain = []
    this.linkTime = 0
    this.lastAttack = undefined
  }
  // Each finger lift can add one move, even for twin bolts and return cuts.
  link(move: Attack) {
    const repeat = this.repeats(move)
    if (this.lastAttack === move) this.chain = []
    this.lastAttack = move
    this.linkTime = linkWindow
    if (repeat) return false
    if (this.chain[0] === move) this.chain.shift()
    this.chain.push(move)
    if (this.chain.length < 3) return false
    this.chain = []
    return true
  }
  flash = 0
  stun = 0
  round = 0
  timer: number
  home = point(0, 0)
  aim = point(0, 0)
  state: 'wait' | 'tell' | 'attack' | 'return' = 'wait'
  cue: Direction = 'slash'
  total: number
  hp: number
  constructor(
    public breed: Breed,
    public i: number,
    wave: number,
  ) {
    this.timer = 1.35 + i * 1.12 - wave * 0.11
    this.hp = this.total = { wolf: 104, mask: 86, brute: 255, tengu: 930 }[breed] + wave * 11
  }
  get radius() {
    return { wolf: 75, mask: 67, brute: 98, tengu: 125 }[this.breed]
  }
  get pos() {
    return point(this.x, this.y - this.air)
  }
  tried = false
  get window() {
    return this.breed === 'tengu' ? (this.hp < this.total / 2 ? 0.3 : 0.35) : 0.42
  }
  get open() {
    return this.state === 'tell' && !this.tried && this.timer <= this.window
  }
  get perfect() {
    return this.open && this.timer <= 0.15
  }
  get wind() {
    return this.breed === 'tengu' ? 0.98 : 1.26
  }
}
type Fx = XY & {
  kind: 'spark' | 'ring' | 'label' | 'line' | 'ghost'
  color: string
  size: number
  text: string
  end: XY
  age: number
  life: number
}
export class InkFight {
  width = 680
  height = 1240
  hero = { x: 340, y: 890, dir: 1, inv: 0, frame: 0, pose: 0 }
  hp = 100
  charge = 0
  wave = 0
  combo = 0
  best = 0
  kills = 0
  grace = 0
  flow = 0
  flowTime = 0
  lastInput = -Infinity
  lastChip = -Infinity
  hint = ''
  hintTime = 0
  centered = new Set<InkEnemy>()
  lastMove: Move = 'dash'
  feedback = 0
  enemies: InkEnemy[] = []
  effects: Fx[] = []
  bullets: (XY & {
    vx: number
    vy: number
    time: number
    target?: InkEnemy
    power?: number
    earn?: boolean
  })[] = []
  phase: 'ready' | 'active' | 'lost' | 'won' = 'ready'
  transition = 0
  storm = 0
  burst = 0
  clock = 0
  slow = 0
  shake = 0
  red = 0
  dashTime = 0
  path: XY[] = []
  hold = 0
  marked = new Set<InkEnemy>()
  sound: (cue: string) => void = () => {}
  constructor() {
    this.spawn()
  }
  // The playing field uses a fixed short side. All gesture tolerances are in these units.
  resize(ratio: number) {
    const w = Math.max(680, 760 * ratio),
      h = w / ratio
    const sx = w / this.width,
      sy = h / this.height
    this.width = w
    this.height = h
    this.cancel()
    this.effects = []
    for (const p of [this.hero, ...this.enemies, ...this.bullets, ...this.enemies.map((e) => e.aim)]) {
      p.x *= sx
      p.y *= sy
    }
    this.layout()
    if (this.phase === 'ready') this.placeHero()
    else
      this.hero.y = clamp(
        this.hero.y,
        this.height * 0.27,
        this.height * (this.width > this.height ? 0.69 : 0.785),
      )
  }
  layout() {
    const wide = this.width > this.height
    const slots = wide
      ? [
          [0.26, 0.51],
          [0.73, 0.54],
          [0.49, 0.355],
          [0.84, 0.32],
          [0.14, 0.32],
        ]
      : [
          [0.24, 0.51],
          [0.76, 0.56],
          [0.54, 0.35],
          [0.25, 0.285],
          [0.49, 0.65],
        ]
    const boss = wide
      ? [
          [0.5, 0.48],
          [0.2, 0.55],
          [0.8, 0.46],
        ]
      : [
          [0.5, 0.39],
          [0.23, 0.59],
          [0.8, 0.61],
        ]
    for (const e of this.enemies) {
      const [x, y] = (this.wave === 4 ? boss : slots)[e.i]
      e.home = point(x * this.width, y * this.height)
      if (e.state === 'wait') Object.assign(e, e.home)
    }
  }
  spawn() {
    this.enemies = waves[this.wave].map((b, i) => new InkEnemy(b, i, this.wave))
    this.layout()
    this.placeHero()
  }
  placeHero() {
    Object.assign(this.hero, {
      x: this.width * 0.46,
      y: this.height * (this.width > this.height ? 0.675 : 0.755),
      dir: 1,
      pose: 0,
      frame: 0,
    })
  }
  fx(kind: Fx['kind'], p: XY, color: string, size: number, life: number, text = '', end = p) {
    this.effects.push({ kind, x: p.x, y: p.y, color, size, age: 0, life, text, end: point(end.x, end.y) })
  }
  cancel() {
    this.path = []
    this.marked.clear()
    this.centered.clear()
  }
  mark(a: XY, b: XY) {
    for (const e of this.enemies) {
      const d = segmentDistance(e.pos, a, b)
      if (d < e.radius + 13) this.marked.add(e)
      if (d < Math.min(60, e.radius * 0.72)) this.centered.add(e)
    }
  }
  start(p: XY) {
    this.cancel()
    this.path = [p]
    this.hold = 0
    this.mark(p, p)
  }
  drag(p: XY) {
    const last = this.path[this.path.length - 1]
    if (!last || distance(last, p) <= 3) return
    this.mark(last, p)
    this.path.push(p)
  }
  release(p: XY) {
    if (!this.path.length) return
    this.drag(p)
    this.cast(this.path)
    this.cancel()
  }
  // Score one complete stroke per lift. A clean out-and-back cut gets a second
  // light hit, but turning the finger never starts a fresh counter attempt.
  private cast(stroke: XY[]) {
    if (this.transition || this.storm || this.phase === 'lost' || this.phase === 'won') return
    const from = stroke[0],
      to = stroke[stroke.length - 1]
    let move = gesture(stroke)
    if (move === 'storm' && this.charge >= 100) {
      this.finisher()
      return
    }
    const cut = measureCut(stroke)
    const returning = cut.returning && this.hold <= 0.9
    if (move === 'storm' || returning) move = 'slash'
    const hits = this.enemies
      .filter((e) => this.marked.has(e) && e.hp > 0)
      .sort((a, b) => distance(from, a.pos) - distance(from, b.pos))
    this.phase = 'active'
    if (move === 'shot' && !hits.length) move = 'dash'
    this.lastMove = move
    this.feedback = 0.21
    const color = paint[move]
    if (move === 'dash') {
      if (this.dashTime > 0) {
        this.fx('ring', to, color, 37, 0.2)
        return
      }
      this.dashTime = 0.44
      this.move(to, 1, 0.25)
      this.hero.inv = 0.235
      this.fx('ring', this.hero, color, 130, 0.34)
      this.sound(' ')
      return
    }

    const rushed = this.clock - this.lastInput < 0.19
    this.lastInput = this.clock
    const straight = cut.clean && this.hold <= 0.6
    const clean = !rushed && (move === 'shot' || straight || returning)
    const aimed = hits.filter((e) => this.centered.has(e))
    const breaks = this.counters(hits, move, clean && straight && !returning)
    // Brushing a target or attacking too quickly still does chip damage.
    // It cannot reposition Kai, juggle, earn meter, or deflect a projectile.
    if (!clean || (hits.length && !aimed.length)) {
      if (hits.length && this.clock - this.lastChip >= 0.2) {
        this.lastChip = this.clock
        for (const e of hits) this.damage(e, 2, move, false)
        this.hint = rushed ? 'Slow down' : 'Swipe straight through the center'
        this.hintTime = 0.65
      }
      return
    }
    let deflected = false
    if (move !== 'shot') {
      this.sound({ slash: 'j', launch: 'k', slam: 'i' }[move])
      if (straight && !returning)
        this.bullets = this.bullets.filter((b) => {
          if (b.target || !stroke.some((p, i) => i > 0 && segmentDistance(b, stroke[i - 1], p) < 40))
            return true
          this.fx('spark', b, color, 66, 0.23)
          deflected = true
          return false
        })
      for (let i = 1; i < stroke.length; i++) this.fx('line', stroke[i - 1], color, 14, 0.26, '', stroke[i])
    }
    const targets = move === 'shot' ? aimed.slice(0, 1) : aimed
    const strong: InkEnemy[] = []
    const rushes = new Set<InkEnemy>()
    let link = false
    for (const e of targets) {
      if (!e.repeats(move)) strong.push(e)
      if (e.linkTime && e.lastAttack !== move) link = true
      if (e.link(move)) rushes.add(e)
    }
    const perfect = [...breaks].some((e) => e.perfect)
    const spike = move === 'slam' && strong.some((e) => e.canSpike)
    const multi = strong.length > 1
    const skill = perfect || rushes.size ? 3 : breaks.size || spike ? 2 : link || deflected || multi ? 1 : 0
    if (skill) {
      const ceiling = skill > 1 || deflected || multi ? 3 : 2
      this.flow = Math.max(this.flow, Math.min(ceiling, this.flow + skill))
      this.flowTime = 2.3
      this.fill(skill * 5)
      this.hintTime = 0
    }
    if (!targets.length) return
    const repeat = !strong.length
    const power = [0.52, 0.7, 0.85, 1.26][this.flow] * (link ? 1.28 : 1)
    if (repeat) {
      this.hint = 'Switch moves to build Flow'
      this.hintTime = 0.7
    }
    for (const e of rushes) {
      // Only a live wind-up can be broken. Keep the next attack on schedule
      // if the fighter is already staggered, recovering, or lunging.
      if (e.state === 'tell' && !e.rushResist && !breaks.has(e)) {
        e.state = 'wait'
        e.stun = 0.42
        e.timer = e.breed === 'tengu' ? 0.56 : 1.25
        e.rushResist = 3
      }
      this.fx('ring', e.pos, paint.storm, 204, 0.32)
      this.fx('spark', e.pos, paint.storm, 164, 0.3)
      if (!breaks.has(e)) this.fx('label', point(e.x, e.pos.y - 42), paint.storm, 42, 0.62, 'RUSH!')
    }
    if (rushes.size) {
      this.slow = Math.max(this.slow, 0.14)
      this.sound('boom')
    }
    if (move === 'shot') {
      const e = targets[0]
      this.hero.dir = e.x < this.hero.x ? -1 : 1
      this.hero.pose = 0.19
      this.hero.frame = 11
      for (const sign of [-1, 1])
        this.bullets.push({
          x: this.hero.x,
          y: this.hero.y + sign * 20,
          vx: sign * 490,
          vy: -600,
          target: e,
          time: 1.25,
          power: repeat ? 3 : Math.round(10 * power) + (rushes.has(e) ? rushDamage / 2 : 0),
          earn: !repeat && sign === 1,
        })
      this.sound('l')
      return
    }
    this.strike(move, hits, strong, breaks, rushes, power, to, returning ? cut.turn : undefined)
  }
  private counters(hits: InkEnemy[], move: Attack, precise: boolean) {
    // Before the ring opens, swipes are ordinary attacks. During the
    // window only the first swipe can counter, but every move can link.
    const breaks = new Set<InkEnemy>()
    for (const e of hits) {
      if (!e.open || move === 'shot') continue
      if (
        precise &&
        !e.repeats(move) &&
        this.centered.has(e) &&
        e.cue === move &&
        e.timer + this.hold <= e.window + 0.07
      )
        breaks.add(e)
      else e.tried = true
    }
    return breaks
  }
  private strike(
    move: Direction,
    hits: InkEnemy[],
    strong: InkEnemy[],
    breaks: Set<InkEnemy>,
    rushes: Set<InkEnemy>,
    power: number,
    to: XY,
    turn?: XY,
  ) {
    const color = paint[move]
    const last = strong.at(-1)
    if (last) {
      this.hero.dir = last.x > this.width / 2 ? 1 : -1
      const side = last.radius + 42
      this.move(
        point(last.x - this.hero.dir * side, last.pos.y + (move === 'launch' ? -75 : 45)),
        move === 'launch' ? 3 : move === 'slam' ? 5 : this.combo % 2 ? 8 : 2,
        0.245,
      )
    }
    const splash = new Set<InkEnemy>()
    for (const e of hits) {
      if (!this.centered.has(e)) {
        this.damage(e, 2, move, false)
        continue
      }
      const weak = !strong.includes(e)
      const counter = breaks.has(e)
      if (counter) {
        const precise = e.perfect
        e.state = 'wait'
        e.timer = e.breed === 'tengu' ? 0.77 : 2.2
        e.stun = 0.75
        this.slow = 0.34
        this.hero.inv = Math.max(this.hero.inv, 0.24)
        this.fx(
          'label',
          e.pos,
          precise ? paint.storm : paint.dash,
          39,
          0.63,
          rushes.has(e) ? (precise ? 'PERFECT RUSH!' : 'RUSH BREAK!') : precise ? 'PERFECT!' : 'BREAK!',
        )
        this.sound('ready')
      }
      const airborne = e.air > 20
      let base = move === 'launch' ? 23 : move === 'slam' ? 22 : 27
      if (!weak) {
        if (move === 'launch') {
          e.juggled = false
          e.rise = 705
          e.air = Math.max(e.air, 10)
        }
        if (move === 'slash' && airborne) {
          e.rise = 235
          e.juggled = true
        }
        if (move === 'slam') {
          if (airborne) base = 35
          if (e.canSpike) {
            base = 74
            if (!rushes.has(e) && !counter) this.fx('label', e.pos, paint.slam, 32, 0.48, 'SPIKE!')
            for (const other of this.enemies)
              if (!hits.includes(other) && distance(e, other) < 300) splash.add(other)
          }
          this.fx('line', e.pos, color, 19, 0.25, '', e)
          e.air = e.rise = 0
          this.fx('ring', e, color, airborne ? 275 : 125, 0.38)
        }
      }
      const bonus = weak ? 0 : (strong.length - 1) * 6
      const amount = (base + bonus) * (weak ? 0.26 : power) * (airborne ? 1.16 : 1) + (counter ? 46 : 0)
      this.damage(e, Math.round(amount) + (rushes.has(e) ? rushDamage : 0), move, !weak)
      if (turn && segmentDistance(e.pos, turn, to) < e.radius * 0.72)
        this.damage(e, Math.round(amount * 0.5), move, false)
    }
    for (const other of splash) this.damage(other, Math.round(24 * power), 'slam', false)
    this.shake = !last ? 1 : rushes.size || move === 'slam' ? 11 : 6
    if (last && !rushes.size) this.sound(move === 'slam' ? 'boom' : 'hit')
  }
  move(p: XY, frame: number, pose: number) {
    const h = this.hero
    const end = point(
      clamp(p.x, 76, this.width - 76),
      clamp(p.y, this.height * 0.27, this.height * (this.width > this.height ? 0.69 : 0.785)),
    )
    if (frame === 1) h.dir = end.x < h.x ? -1 : 1
    this.fx('line', h, paint.dash, 5, 0.155, '', end)
    for (let i = 0; i < 5; i++)
      this.fx(
        'ghost',
        point(h.x + ((end.x - h.x) * i) / 5, h.y + ((end.y - h.y) * i) / 5),
        paint.dash,
        h.dir,
        0.105 + i * 0.024,
      )
    Object.assign(h, end, { frame, pose })
  }
  fill(n: number) {
    if (this.charge < 100 && this.charge + n >= 100) this.sound('ready')
    this.charge = Math.min(100, this.charge + n)
  }
  damage(e: InkEnemy, n: number, move: Move, earn = true) {
    if (e.hp <= 0) return
    if (n > 2) {
      this.combo++
      this.grace = 2.05
      this.best = Math.max(this.combo, this.best)
      if (move !== 'storm' && earn) this.fill((move === 'shot' ? 2 : 3) + this.flow)
    }
    e.hp = Math.max(0, e.hp - n)
    e.flash = 0.109
    this.fx(
      'spark',
      e.pos,
      paint[move],
      n <= 5 ? 25 : move === 'shot' ? 47 : this.flow === 3 ? 126 : 94,
      0.21,
    )
    this.fx(
      'label',
      point(e.x + (this.combo % 2 ? 21 : -21), e.y - e.air + 39),
      n < 5 ? '#b9b3c9' : this.flow === 3 ? paint.storm : 'white',
      n > 40 ? 46 : 32,
      0.46,
      '' + n,
    )
    if (!e.hp) {
      this.kills++
      this.fx('spark', e.pos, '#ff2277', 158, 0.39)
      this.sound('break')
    }
  }
  private resetFlow() {
    this.flow = this.flowTime = 0
    for (const e of this.enemies) e.resetChain()
  }
  finisher() {
    if (this.charge < 100 || this.storm || this.transition || this.phase !== 'active') return
    this.charge = 0
    this.storm = 1.05
    this.burst = 0
    this.hp = Math.min(100, this.hp + 18)
    this.bullets = []
    this.hero.inv = 1.4
    this.resetFlow()
    this.sound('r')
    this.fx('ring', this.hero, paint.storm, this.width, 0.72)
  }
  hurt(n: number) {
    if (this.hero.inv > 0 || this.phase !== 'active') return
    this.hp = Math.max(0, this.hp - n)
    this.combo = this.grace = 0
    this.resetFlow()
    Object.assign(this.hero, { pose: 0.28, frame: 10, inv: 0.8 })
    this.sound('hurt')
    this.red = 0.3
    this.shake = 13
    this.fx('spark', this.hero, '#ff3355', 92, 0.27)
    if (!this.hp) {
      this.phase = 'lost'
      this.cancel()
    }
  }
  enemy(e: InkEnemy, dt: number) {
    e.flash = decay(e.flash, dt)
    e.rushResist = decay(e.rushResist, dt)
    e.linkTime = decay(e.linkTime, dt)
    if (!e.linkTime && e.lastAttack) e.resetChain()
    e.stun = decay(e.stun, dt)
    if (e.air || e.rise > 0) {
      e.rise -= 940 * dt
      const limit = Math.min(this.height * 0.21, e.y - (e.breed === 'tengu' ? 200 : 138))
      e.air = clamp(e.air + e.rise * dt, 0, Math.max(0, limit))
      if (!e.air) e.rise = 0
    }
    if (e.stun) return
    if (e.state === 'tell' && !e.tried && e.timer > e.window) {
      e.aim = point(this.hero.x, this.hero.y)
      if (e.timer - dt <= e.window) this.sound('tick')
    }
    e.timer = decay(e.timer, dt)
    const boss = e.breed === 'tengu'
    if (e.state === 'wait') {
      e.x = e.home.x + Math.sin(this.clock * 1.44 + e.i * 3) * this.width * 0.05
      e.y = e.home.y + Math.cos(this.clock * 1.7 + e.i) * 24
      if (!e.timer) {
        e.tried = false
        e.state = 'tell'
        e.timer = e.wind
        e.aim = point(this.hero.x, this.hero.y)
        e.cue = headings[(e.round++ + e.i + (boss ? 1 : 0)) % 3]
        this.sound('tell')
      }
    } else if (e.state === 'tell' && !e.timer) {
      e.state = 'attack'
      e.timer = 0.235
      if (e.breed === 'mask' || boss) {
        const dir = Math.atan2(e.aim.y - e.pos.y, e.aim.x - e.x)
        const spread = boss && e.hp < e.total / 2 ? 3 : 1
        for (let i = -spread; i <= spread; i++) {
          const a = dir + i * 0.26
          this.bullets.push({ ...e.pos, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, time: 2.6 })
        }
        this.sound('shot')
      } else this.sound('swipe')
    } else if (e.state === 'attack') {
      if (e.breed !== 'mask') {
        e.x += (e.aim.x - e.x) * dt * 17
        e.y += (e.aim.y - e.y) * dt * 17
      }
      if (!e.timer) {
        if (e.breed !== 'mask') {
          const r = boss ? 202 : e.breed === 'brute' ? 168 : 111
          this.fx('ring', e.aim, '#ff3266', r, 0.32)
          if (distance(this.hero, e.aim) < r) this.hurt(boss ? 20 : e.breed === 'brute' ? 17 : 12)
        }
        e.state = 'return'
        e.timer = 0.39
      }
    } else if (e.state === 'return') {
      e.x += (e.home.x - e.x) * dt * 9
      e.y += (e.home.y - e.y) * dt * 9
      if (!e.timer) {
        e.state = 'wait'
        e.timer = boss ? (e.hp < e.total / 2 ? 0.34 : 0.66) : 1.55 + e.i * 0.39
      }
    }
  }
  update(real: number) {
    this.clock += real
    this.hold = this.path.length ? this.hold + real : 0
    this.shake = decay(this.shake, real * 47)
    this.red = decay(this.red, real)
    this.slow = decay(this.slow, real)
    this.feedback = decay(this.feedback, real)
    if (this.phase !== 'active') return
    const dt = real * (this.slow ? 0.38 : 1)
    this.hintTime = decay(this.hintTime, real)
    if (!this.transition && this.flow) {
      this.flowTime = decay(this.flowTime, dt)
      if (!this.flowTime) {
        this.flow--
        this.flowTime = 0.85
      }
    }
    this.effects = this.effects.filter((f) => (f.age += dt) < f.life)
    this.grace = decay(this.grace, dt)
    if (!this.grace) this.combo = 0
    this.hero.pose = decay(this.hero.pose, dt)
    this.hero.inv = decay(this.hero.inv, dt)
    this.dashTime = decay(this.dashTime, dt)
    if (this.storm) {
      this.storm = decay(this.storm, dt)
      if (this.burst < 6 && this.storm <= 1.05 - this.burst * 0.16) {
        this.burst++
        this.shake = this.burst === 6 ? 15 : 7
        for (const e of this.enemies) {
          this.fx(
            'line',
            point(e.x - 170, e.pos.y + 135),
            this.burst % 2 ? paint.storm : paint.slash,
            21,
            0.19,
            '',
            point(e.x + 170, e.pos.y - 135),
          )
          this.damage(e, this.burst === 6 ? 67 : 14, 'storm')
          e.state = 'wait'
          e.timer = 1 + e.i * 0.4
        }
        this.sound(this.burst === 6 ? 'boom' : 'hit')
      }
    } else for (const e of this.enemies) if (e.hp > 0) this.enemy(e, dt)
    this.bullets = this.bullets.filter((b) => {
      if (b.target) {
        if (!b.target.hp) return false
        const angle = Math.atan2(b.target.pos.y - b.y, b.target.x - b.x)
        b.vx = Math.cos(angle) * 2050
        b.vy = Math.sin(angle) * 2050
      }
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (b.target && distance(b, b.target.pos) < 48) {
        this.damage(b.target, b.power ?? 10, 'shot', b.earn)
        this.sound('plink')
        return false
      }
      if (!b.target && distance(b, this.hero) < 51) {
        this.hurt(10)
        return false
      }
      return (b.time -= dt) > 0
    })
    this.enemies = this.enemies.filter((e) => e.hp)
    if (!this.enemies.length && this.phase === 'active') {
      if (!this.transition) {
        this.sound('clear')
        this.bullets = []
        this.transition = 1.12
        this.storm = 0
      }
      this.transition = decay(this.transition, real)
      if (!this.transition) {
        if (this.wave === waves.length - 1) this.phase = 'won'
        else {
          this.wave++
          this.hp = Math.min(100, this.hp + 5)
          this.spawn()
        }
      }
    }
  }
}
