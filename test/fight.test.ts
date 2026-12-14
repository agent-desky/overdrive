import { expect, test } from 'bun:test'
import { Enemy, Fight } from '../src/fight'

function tick(g: Fight, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 120); i++) g.update(1 / 120)
}
function tap(g: Fight, k: string) {
  g.press(k)
  g.keys.delete(k)
}
function duel() {
  const g = new Fight()
  g.enemies = [new Enemy('wolf', 0, 0)]
  g.target = g.enemies[0]
  g.target.hp = g.target.max = 900
  g.target.x = 650
  g.target.z = g.p.z
  return g
}

test('ready state waits for combat input and allows targeting', () => {
  const g = new Fight()
  tap(g, 'tab')
  tick(g, 10)
  expect(g.target).toBe(g.enemies[1])
  expect(g.timer).toBe(0)
  expect(g.p.hp).toBe(100)
})
test('launcher follows up into a juggle and Dive forces landing', () => {
  const g = duel()
  tap(g, 'k')
  tick(g, 0.36)
  expect(g.p.h).toBeGreaterThan(100)
  expect(g.enemies[0].h).toBeGreaterThan(100)
  tap(g, 'j')
  tick(g, 0.15)
  expect(g.combo).toBe(2)
  expect(g.p.h).toBeGreaterThan(100)
  tap(g, 'i')
  tick(g, 0.34)
  expect(g.combo).toBe(3)
  expect(g.p.h).toBe(0)
  expect(g.enemies[0].h).toBeLessThan(30)
})
test('Volley can layer over a melee attack and only fires six times', () => {
  const g = duel()
  tap(g, 'j')
  g.press('l')
  tick(g, 0.9)
  expect(g.combo).toBe(7)
  expect(g.p.volley).toBe(0)
  expect(g.p.cd.l).toBeGreaterThan(2)
})
test('fourth slash has recovery, switching abilities can skip it', () => {
  const g = duel()
  g.press('j')
  tick(g, 0.95)
  expect(g.combo).toBe(4)
  expect(g.p.cd.j).toBeGreaterThan(0.9)
  tap(g, 'k')
  tick(g, 0.22)
  expect(g.p.cd.j).toBe(0)
  expect(g.combo).toBe(5)
})
test('jump can interrupt the held slash chain', () => {
  const g = duel()
  g.press('j')
  tick(g, 0.14)
  tap(g, 'jump')
  tick(g, 0.24)
  expect(g.p.h).toBeGreaterThan(100)
})
test('a dash through a live pounce refills skills once without taking damage', () => {
  const g = duel(),
    e = g.enemies[0]
  e.x = g.p.x + 138
  e.state = 'strike'
  e.timer = 0.2
  e.vx = -820
  g.p.cd.i = 1.5
  tap(g, ' ')
  tick(g, 0.08)
  expect(g.slow).toBeGreaterThan(0)
  expect(g.p.cd.i).toBe(0)
  expect(g.p.hp).toBe(100)
  expect(g.p.charge).toBe(23)
})
test('Overdrive spends a full charge and clears active threats', () => {
  const g = duel()
  g.p.hp = 63
  g.p.charge = 100
  g.shots.push({ enemy: true, x: 100, z: 200, h: 100, vx: 100, vz: 0, vh: 0, life: 2 })
  tap(g, 'r')
  tick(g, 0.1)
  expect(g.p.charge).toBe(0)
  expect(g.shots).toHaveLength(0)
  expect(g.p.hp).toBe(83)
  tick(g, 1.6)
  expect(g.combo).toBe(8)
})
test('the boss shockwave punishes a grounded player and passes below a jump', () => {
  for (const jump of [false, true]) {
    const g = new Fight()
    g.wave = 4
    g.spawn()
    const boss = g.enemies[0]
    g.enemies = [boss]
    boss.state = 'strike'
    boss.timer = 0.3
    boss.x = g.p.x
    boss.z = g.p.z
    if (jump) tap(g, 'jump')
    else tap(g, 'a')
    tick(g, 0.45)
    expect(g.p.hp).toBe(jump ? 100 : 83)
  }
})
test('holding all buttons cannot automate the fight', () => {
  const g = new Fight()
  for (const k of 'jklir') g.press(k)
  tick(g, 120)
  expect(g.phase).toBe('lost')
})
test('a timed ability rotation can clear all five waves', () => {
  const g = new Fight()
  g.press('j')
  for (let i = 0; i < 120 * 90 && g.phase === 'active'; i++) {
    if (i % 42 === 0) {
      const k = 'kl  i  r'[(i / 42) % 8]
      if (k !== ' ') tap(g, k)
    }
    g.update(1 / 120)
  }
  expect(g.wave).toBe(4)
  expect(g.kills).toBe(18)
  expect(g.phase).toBe('won')
})
