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
test('launch and slam deals splash damage and lands', () => {
  const g = arena()
  const [a, b] = g.enemies
  draw(g, [a.pos, { x: a.x, y: a.y - 108 }])
  tick(g, 0.36)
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
test('the boss guard resists the wrong stroke and breaks on a matching stroke', () => {
  const g = arena()
  g.wave = 4
  g.spawn()
  const boss = g.enemies[0]
  boss.state = 'tell'
  boss.timer = 0.7
  boss.cue = 'launch'
  draw(g, [boss.pos, { x: boss.x + 100, y: boss.y }])
  expect(boss.total - boss.hp).toBe(2)
  draw(g, [boss.pos, { x: boss.x, y: boss.y - 80 }])
  expect(g.enemies[0].state).toBe('wait')
  expect(boss.stun).toBeGreaterThan(0.5)
  expect(g.slow).toBeGreaterThan(0)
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
test('gesture-only play can clear all five waves, including a rotation mid-fight', () => {
  const g = arena()
  for (let n = 0; n < 200 && g.phase !== 'won' && g.phase !== 'lost'; n++) {
    if (n === 14) g.resize(844 / 390)
    const e = g.enemies.find((e) => e.state === 'tell') ?? g.enemies[0]
    if (g.charge >= 100) draw(g, circle)
    else if (e) {
      const dir = e.state === 'tell' ? e.cue : e.air ? 'slam' : 'launch'
      draw(g, [
        e.pos,
        {
          x: e.x + (dir === 'slash' ? 80 : 0),
          y: e.pos.y + (dir === 'launch' ? -80 : dir === 'slam' ? 80 : 0),
        },
      ])
    }
    tick(g, 0.64)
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
