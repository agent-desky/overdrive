export type Breed = 'wolf' | 'mask' | 'brute' | 'tengu'
export type Skill = 'j' | 'k' | 'l' | 'i' | ' ' | 'r'
type Action = Skill | 'hurt' | 'idle'
type State = 'hunt' | 'tell' | 'strike' | 'rest' | 'stun'
type Point = { x: number; z: number; h: number }
export type Effect = Point & {
  kind: string
  color: string
  time: number
  life: number
  size: number
  dir: number
  text: string
}
export type Shot = Point & {
  vx: number
  vz: number
  vh: number
  life: number
  enemy: boolean
  target?: Enemy
}
export const colors = {
  j: '#26faff',
  k: '#ff3085',
  l: '#ffe32d',
  i: '#bc79ff',
  ' ': '#ff512d',
  r: '#fff43d',
}
export const cooldown = { j: 1.38, k: 2.6, l: 3.1, i: 2.4, ' ': 0.56, r: 1.55 }
export const waves: Breed[][] = [
  ['wolf', 'wolf', 'mask'],
  ['wolf', 'mask', 'wolf', 'wolf'],
  ['brute', 'wolf', 'mask'],
  ['mask', 'wolf', 'wolf', 'mask', 'wolf'],
  ['tengu', 'wolf', 'mask'],
]
const spawns = [
  [890, 453],
  [740, 142],
  [1170, 280],
  [206, 150],
  [240, 525],
]
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const sign = (n: number) => (n < 0 ? -1 : 1)
const down = (n: number, dt: number) => Math.max(0, n - dt)
const bound = (p: Point) => {
  p.x = clamp(p.x, 102, 1338)
  p.z = clamp(p.z, 28, 604)
}
export class Enemy {
  x: number
  z: number
  h = 0
  vy = 0
  vx = 0
  vz = 0
  dir = -1
  state: State = 'hunt'
  timer = 0
  wait = 0
  flash = 0
  life = 0
  hp: number
  max: number
  aim = { x: 0, z: 0, h: 0 }
  hit = false
  pressure = 0
  stride = 0
  moving = false
  constructor(
    public breed: Breed,
    public id: number,
    wave: number,
  ) {
    ;[this.x, this.z] = spawns[id]
    this.max = this.hp =
      { wolf: 151, mask: 125, brute: 410, tengu: 1220 }[breed] + wave * (breed === 'brute' ? 36 : 19)
    this.wait = 0.42 + id * 0.36
    if (breed === 'tengu') {
      this.x = 924
      this.z = 345
    }
    if (breed === 'mask') this.h = 86
  }
  get windup() {
    return this.breed === 'tengu'
      ? this.hp < this.max / 2
        ? 0.68
        : 0.91
      : this.breed === 'wolf'
        ? 0.64
        : this.breed === 'mask'
          ? 0.84
          : 1.04
  }
  get center() {
    return this.breed === 'tengu' ? 128 : this.breed === 'brute' ? 96 : 54
  }
}
class Hero {
  x = 403
  z = 426
  h = 0
  vy = 0
  vx = 0
  vz = 0
  dir = 1
  hp = 100
  charge = 0
  action: Action = 'idle'
  elapsed = 0
  duration = 0
  inv = 0
  running = false
  stride = 0
  jumpBuffer = 0
  lift = 0
  chain = 0
  next = 0
  grace = 0
  hit = false
  perfect = false
  volley = 0
  pulse = 0
  burst = 0
  cd: Record<Skill, number> = { j: 0, k: 0, l: 0, i: 0, ' ': 0, r: 0 }
  dest = { x: 0, z: 0, h: 0 }
  origin = { x: 0, z: 0, h: 0 }
}
export class Fight {
  p = new Hero()
  enemies: Enemy[] = []
  shots: Shot[] = []
  quakes: (Point & { radius: number; hit: boolean; speed: number })[] = []
  fx: Effect[] = []
  keys = new Set<string>()
  queue = new Map<Skill, number>()
  axis = [0, 0]
  wave = 0
  timer = 0
  clock = 0
  combo = 0
  best = 0
  kills = 0
  comboTime = 0
  last = ''
  link = 0
  freeze = 0
  slow = 0
  shake = 0
  flash = 0
  red = 0
  transition = 0
  banner = ''
  phase: 'ready' | 'active' | 'won' | 'lost' = 'ready'
  target?: Enemy
  manual = false
  sound: (cue: string) => void = () => {}
  constructor() {
    this.spawn()
  }
  spawn() {
    this.enemies = waves[this.wave].map((b, i) => new Enemy(b, i, this.wave))
    this.target = this.enemies[0]
    this.manual = false
    for (const e of this.enemies) {
      e.dir = sign(this.p.x - e.x)
      if (this.wave > 0) {
        if (dist(e, this.p) < 225) e.x = this.p.x > 720 ? 300 : 1150
        e.dir = sign(this.p.x - e.x)
        this.effect('burst', e, '#ff2781', 0.44, 115)
      }
    }
  }
  press(key: string) {
    if (key === 'tab') {
      if (this.enemies.length) {
        this.target = this.enemies[(this.enemies.indexOf(this.target!) + 1) % this.enemies.length]
        this.manual = true
        this.sound('tick')
      }
      return
    }
    if (this.phase === 'ready') this.phase = 'active'
    this.keys.add(key)
    if (key === 'jump') this.p.jumpBuffer = 0.17
    if (key in cooldown) this.queue.set(key as Skill, 0.19)
  }
  release() {
    this.p.jumpBuffer = 0
    this.keys.clear()
    this.queue.clear()
    this.axis = [0, 0]
  }
  effect(
    kind: string,
    pos: Point,
    color: string,
    life: number,
    size: number,
    dir = 1,
    text = '',
    offset = 0,
  ) {
    this.fx.push({ kind, x: pos.x, h: pos.h + offset, z: pos.z, color, time: 0, life, size, dir, text })
  }
  move() {
    const x = +this.keys.has('d') - +this.keys.has('a') + this.axis[0]
    const z = +this.keys.has('s') - +this.keys.has('w') + this.axis[1]
    const m = Math.max(1, Math.hypot(x, z))
    return [x / m, z / m]
  }
  choose(directional = false) {
    if (this.manual && this.target && this.target.hp > 0) return this.target
    const [dx, dz] = this.move()
    const score = (e: Enemy) => {
      const d = dist(this.p, e)
      const aim = (dx * (e.x - this.p.x) + dz * (e.z - this.p.z)) / (d || 1)
      return (
        d -
        (directional ? aim * 195 : 0) -
        (e === this.target ? 48 : 0) -
        (this.p.h > 30 && e.h > 40 ? 125 : 0)
      )
    }
    return this.enemies.filter((e) => e.hp > 0).sort((a, b) => score(a) - score(b))[0]
  }
  charge(n: number) {
    const p = this.p
    if (p.charge < 100 && p.charge + n >= 100) {
      this.sound('ready')
      this.effect('label', p, colors.r, 0.8, 29, 1, 'OVERDRIVE READY', 193)
    }
    p.charge = Math.min(100, p.charge + n)
  }
  begin(key: Skill) {
    const p = this.p
    p.action = key
    p.elapsed = 0
    p.hit = false
    p.running = false
    p.cd[key] = cooldown[key]
    p.origin = { x: p.x, z: p.z, h: p.h }
    this.target = this.choose(true)
    const e = this.target
    if (e && key !== ' ') p.dir = sign(e.x - p.x)
    const [dx, dz] = this.move()
    if (key === ' ') {
      p.duration = 0.19
      p.inv = 0.285
      p.perfect = false
      p.vx = (dx || dz ? dx : p.dir) * 1560
      p.vz = dz * 1560
      if (p.vx) p.dir = sign(p.vx)
      p.vy = 0
      this.effect('ring', p, colors.j, 0.26, 105)
    } else if (key === 'r') {
      p.charge = 0
      p.duration = p.inv = 1.55
      p.hp = Math.min(100, p.hp + 20)
      p.vy = 0
      p.burst = 0
      this.flash = 0.17
      this.shots = []
      this.quakes = []
      this.shake = 8
      this.effect('label', p, colors.r, 0.72, 54, 1, 'OVERDRIVE!', 185)
      this.effect('ring', p, colors.r, 0.54, 585)
    } else {
      if (key === 'j') {
        p.chain = p.grace ? p.next : 0
        p.next = (p.chain + 1) % 4
        p.grace = 0.67
        p.duration = p.chain === 3 ? 0.34 : 0.214
        if (p.chain !== 3) p.cd.j = 0.21
      } else if (key === 'k') p.duration = 0.35
      else p.duration = p.h > 25 ? 0.27 : 0.4
      const range = key === 'i' ? 610 : 440
      const d = e ? dist(p, e) : Infinity
      const approach = Math.min(1, range / (d || 1))
      const reach = e?.breed === 'tengu' ? 154 : e?.breed === 'brute' ? 119 : 100
      p.dest = {
        x: e ? p.x + (e.x - p.dir * reach - p.x) * approach : p.x + p.dir * 75,
        z: e ? p.z + (e.z - p.z) * approach : p.z,
        h:
          key === 'j' && e && d < range + 110
            ? Math.max(e.breed === 'tengu' || (p.h > 85 && e.h < 20) ? Math.min(149, p.h) : 0, e.h - 16)
            : p.h,
      }
      if (key === 'i') {
        p.vy = 0
        p.inv = 0.23
      }
    }
    this.sound(key)
  }
  inputs(dt: number) {
    const p = this.p
    for (const k of Object.keys(p.cd) as Skill[]) p.cd[k] = down(p.cd[k], dt)
    const want = (k: Skill) => !p.cd[k] && (this.queue.has(k) || (k === 'j' && this.keys.has(k)))
    // Give jumps time to leave the ground even when Slash is held down.
    p.lift = down(p.lift, dt)
    if (p.jumpBuffer && p.h < 1 && (p.action === 'idle' || (p.action === 'j' && p.hit))) {
      p.action = 'idle'
      p.vy = 900
      p.h = 1
      p.lift = 0.19
      p.jumpBuffer = 0
      this.effect('ring', p, colors.j, 0.22, 99)
      this.sound(' ')
    }
    p.jumpBuffer = down(p.jumpBuffer, dt)
    const free = p.action === 'idle'
    const cancel =
      free || ((p.action === 'j' || p.action === 'k' || p.action === 'i') && p.hit && p.elapsed > 0.118)
    if (p.action !== 'hurt' && p.action !== 'r' && this.enemies.length) {
      if (want('l')) {
        p.volley = 6
        p.pulse = 0
        p.cd.l = cooldown.l
        this.queue.delete('l')
        if (free) this.target = this.choose(true)
      }
      if (want('r') && p.charge >= 100) {
        this.queue.delete('r')
        this.begin('r')
      } else if (want(' ') && p.action !== ' ') {
        this.queue.delete(' ')
        this.begin(' ')
      } else if (cancel) {
        for (const k of ['i', 'k', 'j'] as const) {
          if (!want(k)) continue
          if (k === 'j' && (p.lift || (!free && (p.action === 'j' || p.elapsed < 0.24)))) continue
          this.queue.delete(k)
          this.begin(k)
          break
        }
      }
    }
    for (const [k, v] of this.queue)
      if (v <= dt) this.queue.delete(k)
      else this.queue.set(k, v - dt)
  }
  hero(dt: number) {
    const p = this.p
    p.inv = down(p.inv, dt)
    p.grace = down(p.grace, dt)
    p.pulse = down(p.pulse, dt)
    if (p.elapsed >= p.duration) p.action = 'idle'
    this.inputs(dt)
    p.elapsed += dt
    const a = p.action,
      t = p.elapsed
    if (p.volley && !p.pulse) {
      const e = this.target?.hp ? this.target : this.choose()
      p.volley--
      p.pulse = 0.104
      if (e) {
        if (a === 'idle') p.dir = sign(e.x - p.x)
        const h = p.h + 95 + (p.volley % 2) * 36
        this.shots.push({
          enemy: false,
          x: p.x + p.dir * 55,
          z: p.z,
          h,
          vx: 0,
          vz: 0,
          vh: 0,
          life: 1.25,
          target: e,
        })
        this.sound('l')
      }
    }
    if (a === 'idle' || a === 'hurt') {
      const [x, z] = this.move()
      p.running = a === 'idle' && !!(x || z)
      if (a === 'idle') {
        if (x) p.dir = sign(x)
        p.x += x * 527 * dt
        p.z += z * 515 * dt
        p.stride += dt * 13
      } else {
        p.x += p.vx * dt
        p.z += p.vz * dt
      }
      p.vy -= 1540 * dt
      p.h = clamp(p.h + p.vy * dt, 0, 265)
      if (!p.h) p.vy = 0
      if (a === 'idle') this.target = this.choose()
    } else if (a === ' ') {
      const speed = (1 - t / p.duration) * 1.9
      p.x += p.vx * dt * speed
      p.z += p.vz * dt * speed
    } else if (a === 'r') {
      p.h = 130 * Math.sin(Math.PI * Math.min(1, t / 1.26))
      for (const e of this.enemies) {
        if (e.breed === 'tengu') {
          e.h = 0
          e.state = 'rest'
          e.timer = 0.38
          continue
        }
        e.x += (p.x + p.dir * 120 - e.x) * dt * 6
        e.z += (p.z - e.z) * dt * 6
        if (t < 1.22) {
          e.state = 'stun'
          e.timer = 0.4
          e.h += (140 - e.h) * dt * 8
        }
      }
      if (t >= 0.21 + p.burst * 0.152 && p.burst < 8) {
        const big = ++p.burst === 8
        this.effect('cut', p, big ? '#fff' : colors.r, 0.2, big ? 630 : 390, p.burst % 2 ? 1 : -1, '', 100)
        this.shake = big ? 17 : 6
        this.sound(big ? 'boom' : 'hit')
        for (const e of this.enemies) this.damage(e, big ? 68 : 9, 'r')
        if (big) {
          this.flash = 0.24
          this.freeze = 0.078
        }
      }
    } else {
      const wind = a === 'i' ? p.duration - 0.085 : a === 'k' ? 0.112 : 0.078
      const u = clamp(t / wind, 0, 1),
        f = 1 - (1 - u) ** 3
      p.x = p.origin.x + (p.dest.x - p.origin.x) * f
      p.z = p.origin.z + (p.dest.z - p.origin.z) * f
      if (a === 'i' && !p.hit)
        p.h = p.origin.h * (1 - u * u) + Math.sin(u * Math.PI) * (p.origin.h < 25 ? 161 : 65)
      if (a === 'j') p.h = p.origin.h + (p.dest.h - p.origin.h) * f
      if (!p.hit && t >= wind) {
        p.hit = true
        const heavy = a === 'i' || a === 'k' || p.chain === 3
        const point = { x: p.x + p.dir * 96, z: p.z, h: p.h }
        this.effect(
          a === 'i' ? 'burst' : a === 'k' ? 'rise' : 'slash',
          point,
          colors[a],
          0.2,
          heavy ? 206 : 153,
          p.dir,
          String(p.chain % 2),
          a === 'i' ? 0 : 89,
        )
        if (a === 'i') {
          this.effect('ring', point, colors.i, 0.36, 308)
          this.shake = 10
          this.sound('boom')
          p.h = 0
          p.vy = 0
        }
        let count = 0
        for (const e of this.enemies) {
          const radius = a === 'i' ? 305 : a === 'k' ? 186 : 153
          if (dist(e, point) > radius && dist(e, p) > radius * 0.67) continue
          if (a === 'j' && e.breed !== 'tengu' && Math.abs(e.h - p.h) > 164) continue
          this.damage(e, a === 'i' ? 46 : a === 'k' ? 25 : [14, 16, 19, 30][p.chain], a)
          count++
        }
        if (count) {
          this.freeze = heavy ? 0.053 : 0.032
          this.shake = heavy ? 9 : 4
          this.sound('hit')
        }
        if (a === 'k') p.vy = 975
        if (a === 'j') p.vy = 0
      }
      if (a === 'k' && p.hit) {
        p.vy -= 1410 * dt
        p.h = Math.min(252, p.h + p.vy * dt)
      }
    }
    bound(p)
  }
  damage(e: Enemy, n: number, key: Skill) {
    if (e.hp <= 0) return
    const p = this.p,
      air = e.h > 28
    const link = this.last !== key && this.link > 0 && key !== 'r'
    const bonus = 1 + (air ? 0.16 : 0) + (link ? 0.28 : 0) + Math.min(0.3, this.combo * 0.012)
    const dmg = Math.floor(n * bonus)
    this.combo++
    this.best = Math.max(this.best, this.combo)
    this.comboTime = 1.95
    this.link = 0.68
    this.last = key
    if (key !== 'r') this.charge((key === 'l' ? 0.75 : 2.5) + (link ? 3.5 : 0) + (air ? 1 : 0))
    if (link && key !== 'j' && p.cd.j > 0.21) p.cd.j = 0
    if (key === 'j' && p.chain === 3 && air) p.cd.i = 0
    e.hp = Math.max(0, e.hp - dmg)
    e.flash = 0.1
    const heavy = key === 'i' || key === 'r' || (key === 'j' && p.chain === 3)
    // Consecutive ground slashes provoke an armored retaliation from brutes.
    if (key === 'j' && !air && e.breed === 'brute' && e.state !== 'tell' && ++e.pressure >= 3) {
      e.pressure = 0
      e.state = 'tell'
      e.timer = e.windup
      e.aim = { x: p.x, z: p.z, h: 0 }
      e.dir = sign(p.x - e.x)
      this.sound('tell')
    }
    const armor =
      e.breed === 'tengu' ||
      (e.breed === 'brute' && (e.state === 'tell' || e.state === 'strike') && (key === 'j' || key === 'l'))
    if (!armor) {
      if (key !== 'l' || e.state !== 'tell') {
        e.state = 'stun'
        e.timer = key === 'l' ? 0.16 : heavy ? 0.54 : 0.38
        e.wait = 0.2
      }
      e.vx = sign(e.x - p.x) * (key === 'l' ? 28 : heavy ? 910 : 151)
      e.vz = 0
      if (key === 'k') {
        e.vy = 986
        e.h = Math.max(p.h, 1)
        e.timer = 0.83
      }
      if (key === 'i') {
        e.vy = 245
        e.h = 1
      }
      if (key === 'j' && p.h > 24) {
        e.h = p.h + 17
        e.vy = heavy ? 425 : 212
        e.timer = 0.55
      }
    }
    const c = colors[key]
    this.effect('spark', e, c, 0.2, heavy ? 128 : 82, p.dir, '', e.center)
    this.effect(
      'number',
      e,
      link ? colors.r : '#fff',
      0.54,
      heavy ? 49 : 34,
      this.combo % 2 ? 1 : -1,
      '' + dmg,
      e.center + 54,
    )
    if (link && key !== 'l' && !this.fx.some((f) => f.text === 'LINK!'))
      this.effect('label', e, colors.r, 0.41, 26, 1, 'LINK!', e.center + 131)
    if (!e.hp) {
      this.kills++
      this.effect('burst', e, '#ff267b', 0.38, 154, p.dir, '', e.center)
      this.sound('break')
      if (e === this.target) this.manual = false
    }
  }
  hurt(from: Point, n: number) {
    const p = this.p
    if (p.inv > 0) {
      if (p.action === ' ' && !p.perfect) {
        p.perfect = true
        this.slow = 0.36
        this.charge(23)
        this.sound('ready')
        this.effect('label', p, colors.j, 0.68, 35, 1, 'PERFECT!', 192)
        this.effect('ring', p, colors.j, 0.38, 240)
        p.cd.j = p.cd.k = p.cd.i = p.cd.l = 0
      }
      return
    }
    p.hp = Math.max(0, p.hp - n)
    p.action = 'hurt'
    p.elapsed = 0
    p.duration = 0.245
    p.inv = 0.93
    p.dir = sign(from.x - p.x)
    p.vx = -p.dir * 385
    p.vz = 0
    p.vy = 160
    p.running = false
    this.combo = this.comboTime = this.link = 0
    this.shake = 12
    this.red = 0.38
    this.freeze = 0.065
    this.sound('hurt')
    this.effect('spark', p, '#ff3159', 0.3, 136, 1, '', 80)
    if (!p.hp) {
      this.phase = 'lost'
      this.release()
    }
  }
  enemy(e: Enemy, dt: number) {
    const p = this.p,
      b = e.breed
    e.life += dt
    e.timer = down(e.timer, dt)
    e.wait = down(e.wait, dt)
    e.flash = down(e.flash, dt)
    e.moving = false
    if (e.h > 0 || e.vy) {
      e.vy -= 1580 * dt
      e.h = clamp(e.h + e.vy * dt, 0, 264)
      if (!e.h) e.vy = 0
    }
    if (b === 'mask' && e.state !== 'stun') {
      e.h = 87 + Math.sin(e.life * 3) * 12
      e.vy = 0
    }
    if (b === 'tengu') {
      this.tengu(e, dt)
    } else if (e.state === 'stun') {
      e.x += e.vx * dt
      e.vx *= Math.exp(-6 * dt)
      if (!e.timer && e.h < 1) e.state = 'hunt'
    } else if (e.state === 'hunt') {
      e.dir = sign(p.x - e.x)
      const d = dist(e, p),
        reach = b === 'wolf' ? 372 : b === 'brute' ? 244 : 875
      const attacking = this.enemies.filter((f) => f.state === 'tell' || f.state === 'strike').length
      if (!e.wait && d <= reach && attacking < (this.wave < 1 ? 1 : this.wave < 3 ? 2 : 3)) {
        e.state = 'tell'
        e.timer = e.windup
        e.hit = false
        const reach = b === 'wolf' ? d + 92 : b === 'brute' ? Math.max(0, d - 105) : d
        e.aim = {
          x: e.x + ((p.x - e.x) * reach) / (d || 1),
          z: e.z + ((p.z - e.z) * reach) / (d || 1),
          h: p.h + 74,
        }
        this.sound('tell')
      } else {
        const speed = (b === 'wolf' ? 186 : b === 'mask' ? 119 : 116) + this.wave * 9
        const buffer = b === 'mask' ? 556 : b === 'brute' ? 182 : 244
        const angle = Math.sin(e.life * 1.6 + e.id * 4)
        const m = clamp((d - buffer) / 96, -0.72, 1)
        const dx = (p.x - e.x) / (d || 1),
          dz = (p.z - e.z) / (d || 1)
        e.x += (dx * m - dz * angle * 0.52) * dt * speed
        e.z += (dz * m + dx * angle * 0.65) * dt * speed
        e.moving = Math.abs(m) > 0.26
        e.stride += dt * 8
      }
    } else if (e.state === 'tell' && !e.timer) {
      if (b === 'mask') {
        const d = Math.hypot(e.aim.x - e.x, e.aim.z - e.z, e.aim.h - e.h - 45) || 1
        this.shots.push({
          enemy: true,
          x: e.x,
          z: e.z,
          h: e.h + 45,
          vx: (650 * (e.aim.x - e.x)) / d,
          vz: (650 * (e.aim.z - e.z)) / d,
          vh: (650 * (e.aim.h - e.h - 45)) / d,
          life: 2.55,
        })
        e.state = 'rest'
        e.timer = 1.65
        this.sound('shot')
      } else {
        e.state = 'strike'
        e.timer = b === 'wolf' ? 0.265 : 0.22
        e.vx = (e.aim.x - e.x) / e.timer
        e.vz = (e.aim.z - e.z) / e.timer
        this.sound('swipe')
      }
    } else if (e.state === 'strike') {
      e.x += e.vx * dt
      e.z += e.vz * dt
      if (b === 'wolf') {
        if (!e.hit && dist(e, p) < 119 && p.h < 107) {
          e.hit = true
          this.hurt(e, 12)
        }
      } else if (!e.timer) {
        this.effect('ring', e, '#ff5426', 0.4, 253)
        this.shake = 10
        this.sound('boom')
        if (dist(e, p) < 253 && p.h < 135) this.hurt(e, 22)
      }
      if (!e.timer) {
        e.state = 'rest'
        e.timer = 1.05
      }
    } else if (e.state === 'rest' && !e.timer) {
      e.state = 'hunt'
      e.wait = 0.54
    }
    bound(e)
  }
  // A committed leap, then a low expanding shockwave. The second phase adds an echo.
  tengu(e: Enemy, dt: number) {
    const p = this.p
    if (e.state === 'hunt') {
      e.dir = sign(p.x - e.x)
      const d = dist(e, p) || 1
      if (d > 215) {
        e.x += ((p.x - e.x) * dt * 255) / d
        e.z += ((p.z - e.z) * dt * 255) / d
        e.moving = true
        e.stride += dt * 6
      }
      if (!e.wait) {
        e.state = 'tell'
        e.timer = e.windup
        this.sound('tell')
        const approach = Math.min(1, 535 / d)
        e.aim = { x: clamp(e.x + (p.x - e.x) * approach, 183, 1257), z: e.z + (p.z - e.z) * approach, h: 0 }
      }
    } else if (e.state === 'tell' && !e.timer) {
      e.state = 'strike'
      e.timer = 0.32
      e.vx = (e.aim.x - e.x) / 0.32
      e.vz = (e.aim.z - e.z) / 0.32
      this.sound('swipe')
    } else if (e.state === 'strike') {
      e.x += e.vx * dt
      e.z += e.vz * dt
      e.h = 135 * Math.sin((Math.PI * e.timer) / 0.32)
      if (!e.timer) {
        this.shake = 15
        this.sound('boom')
        e.state = 'rest'
        e.timer = e.hp < e.max / 2 ? 0.74 : 1.04
        this.effect('burst', e, '#ff314d', 0.33, 212)
        this.quakes.push({ x: e.x, z: e.z, h: 0, radius: 0, hit: false, speed: 790 })
        if (e.hp < e.max / 2)
          this.quakes.push({ x: e.x, z: e.z, h: 0, radius: -475, hit: false, speed: 790 })
      }
    } else if (!e.timer) {
      e.state = 'hunt'
      e.wait = 0.29
    }
    e.x = clamp(e.x, 172, 1268)
  }
  projectiles(dt: number) {
    for (const q of this.quakes) {
      q.radius += dt * q.speed
      if (q.radius > 0 && !q.hit && Math.abs(q.radius - dist(q, this.p)) < 55 && this.p.h < 74) {
        q.hit = true
        this.hurt(q, 17)
      }
    }
    this.quakes = this.quakes.filter(
      (q) => q.radius < 1470 && this.enemies.some((e) => e.breed === 'tengu' && e.hp),
    )

    for (const s of this.shots) {
      s.life -= dt
      if (s.enemy) {
        s.x += s.vx * dt
        s.z += s.vz * dt
        s.h += s.vh * dt
        if (dist(s, this.p) < 69 && Math.abs(s.h - this.p.h - 82) < 90) {
          this.hurt(s, 11)
          s.life = 0
        }
      } else {
        if (!s.target?.hp) s.target = this.choose()
        const e = s.target
        if (!e) {
          s.life = 0
          continue
        }
        const d = Math.hypot(e.x - s.x, e.z - s.z, e.h + e.center - s.h) || 1
        s.vx = ((e.x - s.x) / d) * 1560
        s.vz = ((e.z - s.z) / d) * 1560
        s.vh = ((e.h + e.center - s.h) / d) * 1560
        s.x += s.vx * dt
        s.z += s.vz * dt
        s.h += s.vh * dt
        if (d < 48) {
          this.damage(e, 7, 'l')
          s.life = 0
          this.sound('plink')
        }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0)
  }
  update(real: number) {
    this.clock += real
    this.shake = down(this.shake, real * 47)
    this.flash = down(this.flash, real)
    this.red = down(this.red, real)
    if (this.phase !== 'active') return
    this.timer += real
    this.slow = down(this.slow, real)
    if (this.freeze) {
      this.freeze = down(this.freeze, real)
      return
    }
    const dt = real * (this.slow ? 0.31 : 1)
    this.comboTime = down(this.comboTime, dt)
    this.link = down(this.link, dt)
    if (!this.comboTime) this.combo = 0
    this.fx = this.fx.filter((f) => (f.time += dt) < f.life)
    this.hero(dt)
    for (const e of this.enemies) if (e.hp > 0) this.enemy(e, dt)
    this.projectiles(dt)
    this.enemies = this.enemies.filter((e) => e.hp > 0)
    // Keep silhouettes apart without pushing a target out of a juggle.
    for (const e of this.enemies)
      for (const f of this.enemies) {
        if (f === e || e.state !== 'hunt' || e.breed === 'tengu') continue
        const d = dist(e, f)
        if (d < 175) {
          const k = (dt * (175 - d) * 3) / (d || 1)
          e.x += (e.x - f.x) * k
          e.z += (e.z - f.z) * k
          bound(e)
        }
      }
    if (!this.enemies.length && this.phase === 'active') {
      if (!this.transition) {
        this.transition = 1.32
        this.slow = 0.21
        this.shots = []
        this.quakes = []
        this.banner = this.wave === waves.length - 1 ? 'K.O.!' : 'WAVE CLEAR'
        this.sound('clear')
      }
      this.transition = down(this.transition, real)
      if (!this.transition) {
        if (this.wave === waves.length - 1) {
          this.phase = 'won'
          this.release()
        } else {
          this.wave++
          this.spawn()
          this.p.hp = Math.min(100, this.p.hp + 8)
          this.p.cd.j = this.p.cd.k = this.p.cd.i = this.p.cd.l = 0
          this.p.next = 0
        }
      }
    }
  }
}
