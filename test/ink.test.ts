import { expect, test } from 'bun:test'
import { InkFight, gesture, type XY } from '../src/ink'

function arena(ratio = 390 / 844) {
  const g = new InkFight()
  g.resize(ratio)
  return g
}
function tick(g: InkFight, n: number) {
  for (let i = 0; i < Math.round(120 * n); i++) g.update(1 / 120)
}
const circle = Array.from({ length: 33 }, (_, i) => ({
  x: 300 + 130 * Math.cos((i * Math.PI) / 16),
  y: 450 + 130 * Math.sin((i * Math.PI) / 16),
}))
function draw(g: InkFight, points: XY[]) {
  g.start(points[0])
  for (const p of points.slice(1)) g.drag(p)
  g.release(points[points.length - 1])
}

test('small finger jitter is a tap and only closed loops trigger Inkstorm', () => {
  expect(
    gesture([
      { x: 100, y: 100 },
      { x: 104, y: 96 },
    ]),
  ).toBe('shot')
  expect(gesture(circle)).toBe('storm')
  expect(gesture(circle.slice(0, 20))).not.toBe('storm')
  expect(
    gesture([
      { x: 0, y: 0 },
      { x: 300, y: 0 },
      { x: 0, y: 0 },
    ]),
  ).not.toBe('storm')
})
test('swiping through two targets cuts both, and tracing back hits twice', () => {
  for (const ratio of [390 / 844, 844 / 390]) {
    const g = arena(ratio)
    const [a, b] = g.enemies
    draw(g, [a.pos, b.pos, a.pos])
    expect(g.combo).toBe(4)
    expect(a.hp).toBeLessThan(a.total)
    expect(b.hp).toBeLessThan(b.total)
  }
})
test('a timed aerial slam deals splash damage and lands', () => {
  const g = arena()
  const [a, b] = g.enemies
  draw(g, [a.pos, { x: a.x, y: a.y - 108 }])
  tick(g, 0.55)
  expect(a.canSpike).toBe(true)
  expect(a.air).toBeGreaterThan(100)
  b.x = a.x + 210
  b.y = a.y
  draw(g, [a.pos, { x: a.x, y: a.pos.y + 110 }])
  expect(a.air).toBe(0)
  expect(b.hp).toBeLessThan(b.total)
  expect(a.hp).toBe(0)
})
test('tap a moving target to fire, then tap open ground to evade', () => {
  const g = arena()
  draw(g, [g.enemies[0].pos])
  expect(g.bullets.length).toBe(2)
  tick(g, 0.33)
  expect(g.combo).toBe(2)
  draw(g, [{ x: 128, y: 960 }])
  expect(g.hero.x).toBe(128)
  expect(g.hero.inv).toBeGreaterThan(0)
})
function warning(time: number) {
  const g = arena()
  g.wave = 4
  g.spawn()
  g.phase = 'active'
  const boss = g.enemies[0]
  boss.state = 'tell'
  boss.timer = time
  boss.cue = 'launch'
  boss.aim = { x: g.hero.x, y: g.hero.y }
  const up = [boss.pos, { x: boss.x, y: boss.y - 90 }]
  return { g, boss, up }
}

test('a launcher works through a warning, but repeating it cannot counter', () => {
  const { g, boss, up } = warning(0.7)
  draw(g, up)
  expect(boss.total - boss.hp).toBe(12)
  expect(boss.tried).toBe(false)
  const charge = g.charge
  tick(g, 0.45)
  expect(boss.air).toBeGreaterThan(100)
  expect(boss.open).toBe(true)
  draw(g, [boss.pos, { x: boss.x, y: boss.pos.y - 90 }])
  expect(boss.tried).toBe(true)
  expect(boss.state).toBe('tell')
  expect(g.charge).toBe(charge)
  expect(g.slow).toBe(0)
  tick(g, 0.6)
  expect(g.hp).toBeLessThan(100)
})
test('a failed attempt still gives the player a chance to dash clear', () => {
  const { g, boss } = warning(0.32)
  draw(g, [boss.pos, { x: boss.x + 95, y: boss.y }])
  expect(boss.tried).toBe(true)
  tick(g, 0.23)
  draw(g, [{ x: 580, y: 1100 }])
  tick(g, 1)
  expect(g.hp).toBe(100)
  expect(boss.stun).toBe(0)
})
test('an opener before green can link directly into a counter', () => {
  const { g, boss, up } = warning(0.7)
  draw(g, [boss.pos, { x: boss.x + 95, y: boss.y }])
  tick(g, 0.45)
  draw(g, up)
  expect(boss.state).toBe('wait')
  expect(boss.chain).toEqual(['slash', 'launch'])
  expect(g.slow).toBeGreaterThan(0.3)
})
test('a correct stroke on green interrupts, a last instant break fills Flow', () => {
  for (const t of [0.29, 0.12]) {
    const { g, boss, up } = warning(t)
    expect(boss.open).toBe(true)
    draw(g, up)
    expect(boss.state).toBe('wait')
    expect(boss.stun).toBeGreaterThan(0.5)
    expect(g.slow).toBeGreaterThan(0)
    expect(g.flow).toBe(t < 0.15 ? 3 : 2)
  }
})
test('a wrong direction, glancing swipe or held stroke cannot fish for a second counter', () => {
  for (const kind of ['wrong', 'edge', 'held']) {
    const { g, boss, up } = warning(kind === 'held' ? 0.62 : 0.33)
    if (kind === 'held') {
      g.start(up[0])
      tick(g, 0.32)
      g.release(up[1])
    }
    if (kind === 'edge')
      draw(
        g,
        up.map((p) => ({ x: p.x + 108, y: p.y })),
      )
    if (kind === 'wrong') draw(g, [boss.pos, { x: boss.x + 100, y: boss.y }])
    tick(g, 0.21)
    draw(g, up)
    expect(boss.state).toBe('tell')
    expect(boss.tried).toBe(true)
    expect(g.slow).toBe(0)
    expect(g.flow).toBe(kind === 'wrong' ? 1 : 0)
  }
})
test('a Rush breaks a wind-up before green, in any order, including a shot finish', () => {
  for (const moves of ['↑→↓', '•↓→', '↓•↑', '→↑•']) {
    const { g, boss } = warning(0.98)
    for (const move of moves) {
      const { x, y } = boss.pos
      draw(g, [
        { x, y },
        { x: x + (move === '→' ? 95 : 0), y: y + (move === '↑' ? -95 : move === '↓' ? 95 : 0) },
      ])
      tick(g, 0.25)
    }
    expect(boss.state).toBe('wait')
    expect(boss.rushResist).toBeGreaterThan(2)
    expect(boss.total - boss.hp).toBeGreaterThan(100)
    expect(g.flow).toBe(3)
    expect(g.charge).toBeGreaterThan(25)
  }
})
test('a second Rush still hits hard but cannot lock Tengu out of its next attack', () => {
  const { g, boss } = warning(0.98)
  for (let i = 0; i < 2; i++) {
    draw(g, [boss.pos])
    tick(g, 0.26)
    draw(g, [boss.pos, { x: boss.x + 95, y: boss.y }])
    tick(g, 0.26)
    const hp = boss.hp
    draw(g, [boss.pos, { x: boss.x, y: boss.y + 95 }])
    expect(hp - boss.hp).toBeGreaterThan(70)
    if (!i) {
      expect(boss.state).toBe('wait')
      tick(g, 1.1)
    }
    expect(boss.state).toBe('tell')
  }
  tick(g, 0.63)
  expect(boss.state).toBe('attack')
})
test('links stay on their targets and expire after a pause or taking damage', () => {
  const g = arena()
  const [a, b] = g.enemies
  draw(g, [a.pos])
  tick(g, 0.3)
  draw(g, [b.pos, { x: b.x, y: b.y - 95 }])
  tick(g, 0.3)
  draw(g, [a.pos, { x: a.x + 95, y: a.y }])
  expect(a.chain).toEqual(['shot', 'slash'])
  expect(b.chain).toEqual(['launch'])
  expect(g.flow).toBe(1)
  tick(g, 0.95)
  expect(b.chain).toEqual([])
  expect(a.chain.length).toBe(2)
  g.hurt(10)
  expect(a.chain).toEqual([])
})
test('twin shots, return cuts and two alternating moves cannot fake a third move', () => {
  const { g, boss } = warning(0.98)
  draw(g, [boss.pos])
  tick(g, 0.3)
  draw(g, [boss.pos, { x: boss.x + 135, y: boss.y }, boss.pos])
  tick(g, 0.3)
  draw(g, [boss.pos])
  expect(boss.chain).toEqual(['slash', 'shot'])
  expect(boss.state).toBe('tell')
  expect(g.flow).toBe(2)
})
test('a single scribble never converts reversals into casts or freezes time', () => {
  const { g, boss } = warning(0.33)
  const a = { x: boss.x - 160, y: boss.y },
    b = { x: boss.x + 160, y: boss.y }
  g.start(a)
  for (let i = 0; i < 10; i++) {
    g.drag(i % 2 ? a : b)
    tick(g, 0.025)
  }
  expect(boss.hp).toBe(boss.total)
  expect(boss.timer).toBeLessThan(0.1)
  g.release(a)
  expect(boss.total - boss.hp).toBeLessThanOrEqual(2)
  expect(g.charge).toBe(0)
  expect(g.combo).toBe(0)
})
test('spacing and changing moves matter more than input volume', () => {
  const trial = (style: string) => {
    const g = arena()
    const e = g.enemies[0]
    const count = style === 'rapid' ? 9 : 3
    for (let i = 0; i < count; i++) {
      const dx = style === 'combo' && i !== 1 ? 0 : 96
      draw(g, [e.pos, { x: e.x + dx, y: e.pos.y + (dx ? 0 : i === 0 ? -96 : 96) }])
      tick(g, 0.9 / count)
    }
    return { hp: e.hp, charge: g.charge, flow: g.flow }
  }
  const clean = trial('combo'),
    repeat = trial('repeat'),
    rapid = trial('rapid')
  expect(clean.hp).toBe(0)
  expect(clean.flow).toBe(3)
  expect(repeat.hp).toBeGreaterThan(65)
  expect(rapid.hp).toBeGreaterThan(65)
  expect(clean.charge).toBeGreaterThan(rapid.charge * 3)
  expect(repeat.flow).toBe(0)
})
test('Flow fades without follow-ups and a hit resets it', () => {
  const { g, up } = warning(0.12)
  draw(g, up)
  g.enemies.forEach((e) => (e.timer = 10))
  tick(g, 2.7)
  expect(g.flow).toBe(2)
  g.hurt(10)
  expect(g.flow).toBe(0)
})
test('a full meter and circle trigger a screen-wide finisher exactly once', () => {
  const g = arena()
  g.phase = 'active'
  g.charge = 100
  g.hp = 75
  draw(g, circle)
  expect(g.charge).toBe(0)
  expect(g.storm).toBeGreaterThan(0)
  expect(g.hp).toBe(93)
  tick(g, 1.3)
  expect(g.kills).toBe(3)
  expect(g.transition).toBeGreaterThan(0)
})
test('unanswered attacks can end the fight', () => {
  const g = arena()
  g.phase = 'active'
  tick(g, 50)
  expect<string>(g.phase).toBe('lost')
  expect(g.hp).toBe(0)
})
test('both ground and aerial combos can clear all five waves with counters disabled', () => {
  for (const route of ['↑→↓', '•→↓']) {
    const g = arena()
    let i = 0
    while (g.clock < 55 && g.phase !== 'won' && g.phase !== 'lost') {
      if (g.storm || g.transition) {
        tick(g, 1 / 120)
        continue
      }
      if (g.charge === 100) {
        draw(g, circle)
        continue
      }
      const { x, y } = g.enemies[0].pos
      const move = route[i++ % route.length]
      g.start({ x, y })
      tick(g, 0.08)
      // Disable only the counter opportunity. Attacks still track and fire.
      for (const e of g.enemies) if (e.open) e.tried = true
      g.release({ x: x + (move === '→' ? 95 : 0), y: y + (move === '↑' ? -95 : move === '↓' ? 95 : 0) })
      tick(g, 0.42)
    }
    expect(g.phase).toBe('won')
    expect(g.kills).toBe(18)
  }
})
test('timed gesture play can clear all five waves, including a rotation mid-fight', () => {
  const g = arena()
  for (let n = 0; n < 240 && g.phase !== 'won' && g.phase !== 'lost'; n++) {
    if (n === 14) g.resize(844 / 390)
    const cue = g.enemies.find((e) => e.state === 'tell')
    if (cue && !cue.open) {
      tick(g, 0.075)
      continue
    }
    const e = cue ?? g.enemies[0]
    if (g.charge >= 100) draw(g, circle)
    else if (e) {
      const dir = cue ? cue.cue : e.canSpike ? 'slam' : e.air ? 'slash' : 'launch'
      g.start(e.pos)
      tick(g, 0.09)
      g.release({
        x: e.x + (dir === 'slash' ? 95 : 0),
        y: e.pos.y + (dir === 'launch' ? -95 : dir === 'slam' ? 95 : 0),
      })
    }
    tick(g, 0.34)
  }
  expect(g.phase).toBe('won')
  expect(g.kills).toBe(18)
})
test('a moving enemy stays marked once the swipe crosses it', () => {
  const g = arena()
  const e = g.enemies[0]
  g.start(e.pos)
  e.y += 240
  g.release({ x: e.x + 90, y: e.y - 240 })
  expect(g.combo).toBe(1)
  expect(g.marked.size).toBe(0)
})
