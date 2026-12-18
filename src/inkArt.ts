import { Renderer } from './art'
import { InkFight, InkEnemy, linkWindow, glyph, paint, gesture, type XY } from './ink'
import { clamp } from './fight'

export function drawInk(r: Renderer, g: InkFight, bg: HTMLImageElement) {
  const c = r.ctx,
    w = g.width,
    h = g.height,
    t = g.clock
  const s = c.canvas.width / w
  c.setTransform(s, 0, 0, s, 0, 0)
  c.save()
  c.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake)
  const size = Math.max(h, w)
  c.drawImage(bg, -(size - w) / 2 - 12, Math.min(0, (h - size) * 0.23) - 12, size + 24, size + 24)
  c.fillStyle = g.storm ? '#0c0526a6' : '#05062533'
  c.fillRect(-10, -10, w + 20, h + 20)
  function beam(a: XY, b: XY, color: string, width: number) {
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
    c.strokeStyle = 'white'
    c.lineWidth = width * 0.27
    c.stroke()
  }
  for (let i = 1; i <= 88; i++) {
    const x = (i * 167.49 - ((t * 110) % w) + w) % w,
      y = (i * 271.12 + t * 845) % h
    c.fillStyle = '#b4fdff38'
    c.fillRect(x, y, 1.3, 15 + (i % 11))
  }
  const player = g.hero
  for (const e of g.enemies) {
    if (e.state !== 'tell') continue
    const u = 1 - e.timer / e.wind,
      a = e.aim
    const radius = e.breed === 'tengu' ? 202 : e.breed === 'brute' ? 168 : e.breed === 'mask' ? 70 : 111
    c.save()
    c.globalAlpha = 0.55 + u * 0.44
    c.setLineDash([12, 10])
    beam(e.pos, a, '#ff154e', 7)
    c.setLineDash([])
    r.oval(a.x, a.y, radius, radius * 0.64, '#ff094444')
    r.oval(a.x, a.y, radius, radius * 0.64, '#ff2259', 6)
    r.oval(a.x, a.y, radius * (1 - u), radius * (1 - u) * 0.64, '#ffdb34', 4)
    c.restore()
  }
  for (const f of g.effects)
    if (f.kind === 'ghost') {
      c.save()
      c.globalAlpha = 0.48 * (1 - f.age / f.life)
      r.drawPose({ x: f.x, y: f.y + 73, frame: 1, s: 0.86, angle: 0, face: f.size }, 0, true)
      c.restore()
    }
  function foe(e: InkEnemy) {
    const b = e.breed,
      charge = e.state === 'tell',
      leap = e.state === 'attack'
    const frame =
      b === 'tengu'
        ? charge
          ? 19
          : 18
        : b === 'wolf'
          ? leap
            ? 14
            : charge
              ? 13
              : 12
          : b === 'brute'
            ? charge
              ? 17
              : 16
            : 15
    const x = e.x,
      y = e.pos.y,
      scale = b === 'tengu' ? 0.85 : 0.91
    const offset = b === 'tengu' ? 118 : b === 'brute' ? 89 : 60
    r.oval(x, e.y + offset, e.radius * 0.97, 14, '#03031ca1')
    if (e.air > 30) r.oval(x, e.y + offset, e.radius, 15, paint.launch, 3)
    r.drawPose(
      {
        x,
        y: y + offset,
        frame,
        s: scale,
        face: x < player.x ? -1 : 1,
        angle: e.stun ? -0.21 : e.air ? -0.13 : 0,
      },
      e.flash * 8,
      false,
      0.024 * Math.sin(t * 5 + e.i),
    )
    if (g.marked.has(e))
      r.oval(x, y, e.radius, e.radius, g.centered.has(e) ? paint[gesture(g.path)] : '#a7a5bb', 4)
    if (e.canSpike) r.oval(x, y, e.radius + 3, e.radius + 3, paint.slam, 3)
    if (e.chain.length) {
      const row = y + offset + 26
      const ready = e.chain.length === 2
      c.fillStyle = '#09071b'
      c.fillRect(x - 58, row - 20, 116, 43)
      c.fillStyle = ready ? paint.storm : 'white'
      c.fillRect(x - 56, row + 18, (112 * e.linkTime) / linkWindow, 4)
      c.textAlign = 'center'
      c.font = '900 30px Arial'
      for (let i = 0; i < 3; i++) {
        const move = e.chain[i]
        const slot = x + (i - 1) * 37
        if (move) {
          c.fillStyle = paint[move]
          c.fillText(glyph[move], slot, row + 10)
        } else r.oval(slot, row, 8, 8, ready ? paint.storm : '#8e88a8', 3)
      }
      if (e.canSpike) r.text('SLAM', x, row + 48, 25, paint.slam)
    } else if (e.canSpike) r.text('SLAM', x, y + offset + 28, 28, paint.slam)
    const bar = Math.max(95, y - offset - 24)
    c.fillStyle = '#080716'
    c.fillRect(x - e.radius * 0.6 - 4, bar - 4, e.radius * 1.2 + 8, 15)
    c.fillStyle = b === 'mask' ? paint.shot : b === 'brute' ? '#ff8b21' : paint.launch
    c.fillRect(x - e.radius * 0.6, bar, (e.radius * 1.2 * e.hp) / e.total, 7)
  }
  for (const e of g.enemies) foe(e)
  const frame = player.pose ? player.frame : 0
  r.oval(player.x, player.y + 82, 72, 13, '#050920a1')
  const full = g.flow === 3
  r.oval(player.x, player.y + 82, 81, 18, full ? paint.storm : '#23ffeb', 3)
  if (full) {
    for (let i = 0; i < 11; i++) {
      const u = (i * 0.355 + t * 1.6) % 1,
        x = player.x + Math.sin(i * 12.7 + t * 2) * 85,
        y = player.y + 82 - u * 155
      r.tri(x - 2, y, x + 2, y - 17, x + 5, y + 5, paint.storm)
    }
  }
  r.drawPose(
    { x: player.x, y: player.y + 81, frame, s: 0.86, face: player.dir, angle: 0 },
    player.inv > 0 ? 0.25 : 0,
    false,
    Math.sin(t * 4) * 0.016,
  )
  for (const e of g.enemies)
    if (e.state === 'tell') {
      const x = e.x,
        y = e.pos.y
      const color = e.tried ? '#ff5a4a' : e.perfect ? paint.storm : e.open ? paint.dash : '#ff3559'
      const radius = e.open ? 37 : 27
      if (e.breed === 'tengu') {
        r.oval(x, y, 134, 134, '#734ede44')
        r.oval(x, y, 134, 134, color, 5)
      }
      const cx = x + e.radius * (x < w - 155 ? 0.88 : -0.88)
      const cy = y - e.radius * 0.63
      r.oval(cx, cy, radius + 4, radius + 4, '#080519')
      r.oval(cx, cy, radius - 4, radius - 4, e.open ? color : '#100b1b')
      r.oval(cx, cy, radius, radius, '#635575', 3)
      const progress = e.open
        ? e.timer / e.window
        : e.tried
          ? e.timer / e.wind
          : (e.timer - e.window) / (e.wind - e.window)
      c.beginPath()
      c.arc(cx, cy, radius, -Math.PI / 2, Math.PI * (2 * progress - 0.5))
      c.strokeStyle = color
      c.lineWidth = 7
      c.stroke()
      c.font = e.open ? '900 43px Arial' : '900 33px Arial'
      c.fillStyle = e.open ? '#070a14' : e.tried ? color : paint[e.cue]
      c.textAlign = 'center'
      c.fillText(e.tried ? '!' : glyph[e.cue], cx, cy + (e.open ? 13 : 10))
      if (e.open) r.text('NOW', cx, cy + 61, 24, color)
    }
  for (const b of g.bullets) {
    const color = b.target ? paint.shot : '#ff1952'
    beam(b, { x: b.x - b.vx * 0.052, y: b.y - b.vy * 0.052 }, color, b.target ? 12 : 23)
    r.oval(b.x, b.y, b.target ? 9 : 19, b.target ? 9 : 19, color)
    r.oval(b.x, b.y, b.target ? 5 : 10, b.target ? 5 : 10, 'white')
  }
  for (const f of g.effects) {
    const u = f.age / f.life
    c.save()
    c.globalAlpha = clamp(1.6 - u * 1.6, 0, 1)
    if (f.kind === 'line') beam(f, f.end, f.color, f.size * (1 - u))
    if (f.kind === 'label') r.text(f.text, f.x, Math.max(98, f.y - 75 - u * 70), f.size, f.color)
    if (f.kind === 'ring')
      r.oval(f.x, f.y, f.size * Math.sqrt(u), f.size * 0.57 * Math.sqrt(u), f.color, 10 * (1 - u))
    if (f.kind === 'spark') {
      c.translate(f.x, f.y)
      for (let i = 0; i < 16; i++) {
        c.rotate(2.4)
        const length = f.size * (0.6 + (i % 4) * 0.24) * Math.sqrt(u)
        r.tri(length, 0, length * u, -8 * (1 - u), length * u, 8 * (1 - u), i % 3 ? f.color : 'white')
      }
    }
    c.restore()
  }
  if (g.path.length) {
    const color = paint[gesture(g.path)]
    for (let i = 1; i < g.path.length; i++)
      beam(g.path[i - 1], g.path[i], color, 8 + (14 * i) / g.path.length)
    const tip = g.path[g.path.length - 1]
    r.oval(tip.x, tip.y, 32, 32, '#fff', 4)
  }
  c.restore()
  if (g.red) {
    c.fillStyle = 'rgba(255,0,47,' + g.red + ')'
    c.fillRect(0, 0, w, h)
  }
  if (g.storm || g.transition)
    r.text(
      g.storm ? 'INKSTORM!' : g.wave === 4 ? 'K.O.!' : 'WAVE CLEAR',
      w / 2,
      h * 0.45,
      80,
      paint.storm,
      13,
    )
}
