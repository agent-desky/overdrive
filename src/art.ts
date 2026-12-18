import { Fight, Enemy, clamp, type Effect } from './fight'

const image = async (file: string) => {
  const img = new Image()
  img.src = file
  await img.decode()
  return img
}
export const loadArt = () =>
  Promise.all(['roof.jpg', 'hero.png', 'motion.png', 'foes.png', 'tengu.png', 'neon.jpg'].map(image))
type Frame = [number, number, number, number, number, number, number, number]
// Atlas, rectangle, pivot at the pelvis projection, and scale in world units.
const frames: Frame[] = [
  [1, 0, 0, 226, 240, 136, 237, 0.87],
  [1, 235, 0, 260, 239, 372, 233, 0.85],
  [1, 498, 0, 282, 239, 624, 235, 0.86],
  [1, 0, 240, 219, 280, 120, 514, 0.86],
  [1, 219, 249, 288, 190, 337, 427, 0.87],
  [1, 508, 251, 272, 269, 626, 502, 0.86],
  [2, 0, 0, 276, 280, 163, 269, 0.77],
  [2, 300, 0, 299, 280, 440, 265, 0.77],
  [2, 600, 0, 300, 280, 735, 265, 0.78],
  [2, 0, 288, 275, 302, 135, 525, 0.77],
  [2, 276, 288, 268, 302, 420, 556, 0.77],
  [2, 552, 288, 348, 302, 740, 557, 0.77],
  [3, 0, 0, 290, 253, 141, 245, 0.65],
  [3, 290, 0, 292, 253, 438, 245, 0.65],
  [3, 582, 0, 318, 253, 730, 221, 0.65],
  [3, 0, 275, 258, 315, 120, 555, 0.53],
  [3, 258, 282, 335, 308, 416, 579, 0.77],
  [3, 594, 254, 306, 336, 755, 580, 0.77],
  [4, 0, 0, 418, 450, 222, 433, 0.82],
  [4, 420, 0, 480, 450, 633, 433, 0.82],
]
const tau = Math.PI * 2
const floor = (z: number) => 391 + z * 0.422
const scale = (z: number) => 0.82 + z * 0.00044
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const rand = (i: number) => Math.abs(Math.sin(i * 651.4 + 45.476) * 321.16) % 1
const tint = (img: HTMLCanvasElement, color: string) => {
  const temp = document.createElement('canvas')
  temp.width = img.width
  temp.height = img.height
  const c = temp.getContext('2d')!
  c.drawImage(img, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = color
  c.fillRect(0, 0, temp.width, temp.height)
  return temp
}
function sprite(imgs: HTMLImageElement[], [id, x, y, w, h, ox, oy, m]: Frame) {
  const pic = document.createElement('canvas')
  const ratio = imgs[id].width / (id === 1 ? 780 : 900)
  pic.width = Math.round(w * ratio)
  pic.height = Math.round(h * ratio)
  const c = pic.getContext('2d')!
  c.drawImage(imgs[id], Math.round(-x * ratio), Math.round(-y * ratio))
  return {
    pic,
    white: tint(pic, 'white'),
    ghost: tint(pic, '#38fbff'),
    x: (x - ox) * m,
    y: (y - oy) * m,
    w: w * m,
    h: h * m,
  }
}
type Pose = { x: number; y: number; face: number; frame: number; s: number; angle: number }
export class Renderer {
  ctx: CanvasRenderingContext2D
  atlas: ReturnType<typeof sprite>[]
  camera = { zoom: 1, x: 0, y: 0 }
  trails: (Pose & { time: number })[] = []
  lastGhost = 0
  constructor(
    public canvas: HTMLCanvasElement,
    private art: HTMLImageElement[],
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.atlas = frames.map((f) => sprite(art, f))
  }
  text(text: string, x: number, y: number, size: number, color = 'white', border = 6) {
    const c = this.ctx
    c.save()
    c.translate(x, y)
    c.transform(1, -0.05, -0.17, 1, 0, 0)
    c.font = size + 'px Anton, sans-serif'
    c.textAlign = 'center'
    c.lineJoin = 'round'
    c.lineWidth = border
    c.strokeStyle = '#0a0814'
    c.strokeText(text, 0, 0)
    c.fillStyle = color
    c.fillText(text, 0, 0)
    c.restore()
  }
  oval(x: number, y: number, w: number, h: number, color: string, width = 0) {
    const c = this.ctx
    c.beginPath()
    c.ellipse(x, y, Math.abs(w), Math.abs(h), 0, 0, tau)
    if (width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  tri(x: number, y: number, x1: number, y1: number, x2: number, y2: number, color: string) {
    const c = this.ctx
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x1, y1)
    c.lineTo(x2, y2)
    c.fill()
  }
  drawPose({ x, y, face, frame, s, angle }: Pose, flash = 0, ghost = false, breath = 0) {
    const c = this.ctx,
      f = this.atlas[frame]
    c.save()
    c.translate(x, y)
    c.scale(face * s, s * (1 + breath))
    c.rotate(angle)
    c.drawImage(ghost ? f.ghost : f.pic, f.x, f.y, f.w, f.h)
    if (flash > 0) {
      c.globalAlpha *= flash
      c.drawImage(f.white, f.x, f.y, f.w, f.h)
    }
    c.restore()
  }
  shadow(x: number, z: number, h: number, width: number) {
    const c = this.ctx,
      y = floor(z),
      w = width * scale(z)
    c.save()
    c.globalAlpha = clamp(1 - h / 350, 0.24, 1)
    c.translate(x, y)
    c.transform(1, 0, -1.7, 1, 0, 0)
    this.oval(24, 7, w * 1.16, 18, '#21152c55')
    this.oval(8, 3, w, 13, '#160d26a6')
    this.oval(0, 0, w * 0.83, 7, '#100d1cb0')
    c.restore()
  }
  actor(g: Fight) {
    const c = this.ctx,
      p = g.p,
      t = p.elapsed,
      a = p.action
    let frame = 0,
      angle = 0,
      dy = 0
    if (a === 'idle') {
      if (p.h > 3) frame = 9
      else if (p.running) {
        frame = [1, 6, 7, 6][Math.floor(p.stride) % 4]
        dy = -Math.abs(Math.sin((p.stride * Math.PI) / 2)) * 9
      } else if (p.volley) frame = 11
    } else if (a === 'j') {
      frame = t < 0.064 ? 1 : [2, 8, 4, 2][p.chain]
      angle = (p.chain % 2 ? -1 : 1) * 0.11 * Math.sin(t * 16)
      if (p.chain === 2) dy = -18
    } else if (a === 'k') frame = t < 0.085 ? 5 : 3
    else if (a === 'i') frame = p.hit ? 5 : t < p.duration * 0.37 ? 9 : 3
    else if (a === ' ') {
      frame = 1
      angle = 0.1
    } else if (a === 'hurt') {
      frame = 10
      angle = -0.08
    } else if (a === 'r') frame = t > 1.23 ? 5 : [3, 2, 8, 4][Math.floor(t * 13) % 4]
    const pose = { frame, x: p.x, y: floor(p.z) - p.h + dy, face: p.dir, s: scale(p.z), angle }
    if (
      (a === ' ' || a === 'r' || a === 'k' || a === 'i' || (a === 'j' && !p.hit)) &&
      g.clock - this.lastGhost > 0.024
    ) {
      this.trails.push({ ...pose, time: g.clock })
      this.lastGhost = g.clock
    }
    this.trails = this.trails.filter((tr) => g.clock - tr.time < 0.146)
    for (const tr of this.trails) {
      c.save()
      c.globalAlpha = (1 - (g.clock - tr.time) / 0.146) * 0.36
      this.drawPose(tr, 0, true)
      c.restore()
    }
    if (a === ' ' || p.running) {
      c.save()
      c.translate(p.x, floor(p.z) - p.h)
      c.scale(p.dir, 1)
      for (let i = 0; i < 9; i++) {
        const f = (g.clock * 5 + rand(i)) % 1
        const y = -rand(i + 9) * (p.running ? 22 : 142)
        c.globalAlpha = (1 - f) * 0.85
        this.tri(-48 - f * 145, y, -97 - f * 234, y - 3, -65 - f * 130, y + 4, i % 2 ? 'white' : '#48fcff')
      }
      c.restore()
    }
    this.drawPose(
      pose,
      a === 'hurt' ? 0.45 : p.inv > 0 && a === 'idle' ? Math.sin(g.clock * 44) * 0.42 : 0,
      false,
      frame ? 0 : Math.sin(g.clock * 3.67) * 0.014,
    )
    if (p.charge >= 100) {
      for (let i = 0; i < 9; i++) {
        const f = (g.clock * 1.8 + i * 0.213) % 1
        const x = p.x + (rand(i) * 2 - 1) * 100,
          y = pose.y - 190 * f
        this.tri(x, y, x - 5, y + 22, x + 2, y + 7, '#ffec36')
      }
    }
  }
  monster(e: Enemy, g: Fight) {
    const b = e.breed,
      t = g.clock + e.id * 1.8,
      s = scale(e.z),
      x = e.x
    const attack = e.state === 'strike',
      tell = e.state === 'tell'
    const hurt = e.state === 'stun' && e.flash > 0
    const frame =
      b === 'tengu'
        ? tell || attack
          ? 19
          : 18
        : b === 'wolf'
          ? attack
            ? 14
            : tell || hurt
              ? 13
              : 12
          : b === 'mask'
            ? 15
            : tell
              ? 17
              : 16
    let y = floor(e.z) - e.h
    if (b === 'mask' && g.phase === 'ready') y += 9 * Math.sin(t * 2.7)
    if (e.moving) y -= Math.abs(Math.sin(e.stride)) * 7
    const breath = Math.sin(t * 3.3) * 0.023
    this.drawPose(
      { frame, x, y, face: -e.dir, s, angle: hurt ? 0.12 : attack ? 0.07 : 0 },
      e.flash * 8,
      false,
      breath,
    )
    const c = this.ctx
    const top = Math.max(
      34,
      y -
        (b === 'tengu' ? (tell || attack ? 365 : 310) : b === 'brute' ? 243 : b === 'mask' ? 156 : 155) * s,
    )
    c.save()
    c.translate(x, top)
    c.transform(1, 0, -0.24, 1, 0, 0)
    const width = b === 'tengu' ? 230 : b === 'brute' ? 135 : 76
    c.fillStyle = '#100b19'
    c.fillRect(-width / 2 - 3, -6, width + 6, 12)
    c.fillStyle = '#512635'
    c.fillRect(-width / 2, -3, width, 6)
    c.fillStyle = b === 'brute' ? '#ff8b21' : b === 'mask' ? '#ffda27' : '#ff246b'
    c.fillRect(-width / 2, -3, width * (e.hp / e.max), 6)
    c.fillStyle = '#ffffff81'
    c.fillRect(-width / 2, -3, width * (e.hp / e.max), 1.6)
    c.restore()
    if (b === 'tengu' && !tell && !attack) this.text('TENGU', x, top - 12, 22, '#fff')
    if (tell) {
      this.text('!', x, top - 12 + Math.sin(t * 36) * 2, 46, '#ffef28')
    } else if (e === g.target && b !== 'tengu') {
      const h = top - 17 + Math.sin(t * 5) * 3
      this.tri(x - 16, h - 15, x + 16, h - 15, x, h + 3, '#100b18')
      this.tri(x - 12, h - 13, x + 12, h - 13, x, h, '#fff033')
    }
  }
  warning(e: Enemy) {
    const c = this.ctx,
      u = e.state === 'strike' ? 1 : 1 - e.timer / e.windup,
      y = floor(e.z),
      b = e.breed
    const dx = e.aim.x - e.x,
      dy = floor(e.aim.z) - y
    c.save()
    c.globalAlpha = 0.6 + u * 0.4
    if (b === 'tengu') {
      const x = e.aim.x,
        y = floor(e.aim.z)
      this.oval(x, y, 194, 81, '#fc254145')
      this.oval(x, y, 194, 81, '#ff1d49', 6)
      this.oval(x, y, 194 * u, 81 * u, '#ffda25', 5)
    } else if (b === 'brute') {
      this.oval(e.aim.x, floor(e.aim.z), 253, 108, '#ff103943')
      this.oval(e.aim.x, floor(e.aim.z), 253, 108, '#ff2547', 5)
      this.oval(e.aim.x, floor(e.aim.z), 253 * u, 108 * u, '#fff48d', 3)
    } else {
      c.translate(e.x, y)
      c.scale(1, 0.422)
      c.rotate(Math.atan2(dy / 0.422, dx))
      const len = Math.hypot(dx, dy / 0.422) + (b === 'mask' ? 125 : 0),
        w = b === 'mask' ? 34 : 77
      c.fillStyle = '#ff003c44'
      c.fillRect(0, -w, len, w * 2)
      c.strokeStyle = '#ff2455'
      c.lineWidth = 5
      c.strokeRect(0, -w, len, w * 2)
      c.fillStyle = '#ff194788'
      c.fillRect(0, -w, len * u, w * 2)
      this.tri(len + 14, 0, len - 31, -w, len - 31, w, '#fff08c')
    }
    c.restore()
  }
  effect(f: Effect) {
    const c = this.ctx,
      u = f.time / f.life,
      k = f.kind,
      r = f.size
    c.save()
    c.translate(f.x, floor(f.z) - f.h)
    c.globalAlpha = clamp((1 - u) * 2, 0, 1)
    if (k === 'number') {
      this.text(
        f.text,
        f.dir * (25 + u * 50),
        -85 * u + 38 * u * u,
        r * (1 + 0.32 * Math.sin(Math.min(1, u * 4) * Math.PI)),
        f.color,
      )
    } else if (k === 'label') {
      this.text(f.text, 0, -u * 60, r, f.color)
    } else if (k === 'spark' || k === 'burst') {
      const many = k === 'burst'
      for (let i = 0; i < (many ? 32 : 17); i++) {
        const d = (0.45 + rand(i + 8) * 0.74) * r
        const a = tau * rand(i)
        c.save()
        c.rotate(a)
        const x = d * (0.1 + Math.sqrt(u)),
          l = (1 - u) * d * (many ? 0.48 : 0.72)
        const w = (many ? 12 : 7) * (1 - u)
        this.tri(x, 0, x - l, w, x - l * 0.68, -w, i % 4 === 0 ? '#161222' : i % 3 ? f.color : 'white')
        c.restore()
      }
      if (!many) {
        c.rotate(f.dir * 0.34)
        for (let i = 0; i < 4; i++) {
          this.tri(-8, 0, r * (1 - u) * 0.84, 0, 0, 12, 'white')
          c.rotate(Math.PI * 0.5)
        }
      }
      this.oval(0, 0, r * (1 - u) ** 4 * 0.2, r * (1 - u) ** 4 * 0.2, '#fff')
    } else if (k === 'ring') {
      const x = r * Math.sqrt(u)
      this.oval(0, 0, x, x * 0.37, f.color, 16 * (1 - u))
      this.oval(0, 0, x * 0.91, x * 0.34, '#fff', 5 * (1 - u))
    } else if (k === 'cut') {
      c.rotate(f.dir * (0.26 + Math.sin(f.h + f.x) * 0.33))
      this.tri(-r, 0, r, -22 * (1 - u), r, 27 * (1 - u), f.color)
      this.tri(r * 1.1, 0, -r, -12 * (1 - u), -r, 12 * (1 - u), 'white')
    } else {
      c.scale(f.dir, 1)
      c.rotate(k === 'rise' ? -1.15 : f.text === '1' ? 0.38 : -0.31)
      c.scale(0.65 + 0.6 * u, 0.84 + 0.46 * u)
      c.translate(-r * 0.28, 0)
      for (let i = 0; i < 3; i++) {
        c.fillStyle = ['#121124', f.color, '#fff'][i]
        const y = r * (1 - i * 0.065)
        c.beginPath()
        c.moveTo(-r * 0.76, -y * 0.36)
        c.bezierCurveTo(r * 1.12, -y * 0.71, r * 1.91, y * 0.41, -r * 0.37, y * 0.57)
        c.bezierCurveTo(
          r * (1.67 + i * 0.08),
          y * 0.12,
          r * (0.68 + i * 0.14),
          -y * 0.42,
          -r * 0.76,
          -y * 0.36,
        )
        c.fill()
      }
    }
    c.restore()
  }
  pick(g: Fight, clientX: number, clientY: number) {
    const r = this.canvas.getBoundingClientRect(),
      cam = this.camera
    const scale = 1440 / r.width / cam.zoom
    const x = (clientX - r.left - r.width / 2) * scale + 720 + cam.x
    const y = (clientY - r.top - r.height / 2) * scale + 405 + cam.y
    const distance = (e: Enemy) => Math.hypot(x - e.x, y - (floor(e.z) - e.h - e.center))
    return g.enemies
      .filter((e) => distance(e) < (e.breed === 'tengu' ? 169 : 116))
      .sort((a, b) => distance(a) - distance(b))[0]
  }
  render(g: Fight, dt: number) {
    const c = this.ctx,
      cam = this.camera,
      p = g.p,
      t = g.clock
    const ratio = c.canvas.width / c.canvas.height
    const H = 1440 / ratio
    const on = g.phase === 'active',
      power = p.action === 'r'
    const k = 1 - Math.exp(-dt * 5.8)
    cam.zoom = mix(cam.zoom, power ? 1.18 : on ? 1.075 : 1, k)
    cam.x = mix(cam.x, clamp((p.x - 720) * 0.14, -46, 46), k)
    cam.y = mix(cam.y, clamp((p.z - 320) * 0.054 - p.h * 0.074, -23, 18), k)
    c.setTransform(c.canvas.width / 1440, 0, 0, c.canvas.width / 1440, 0, 0)
    c.save()
    c.translate(720 + (Math.random() - 0.5) * g.shake, H / 2 + (Math.random() - 0.5) * g.shake)
    c.scale(cam.zoom, cam.zoom)
    c.translate(-720 - (on ? cam.x : 0), -405 - (on ? cam.y : 0))
    const bh = Math.max(810, H + 3)
    c.drawImage(this.art[0], -4, (810 - bh) / 2, 1448, bh)
    if (power || g.slow) {
      c.fillStyle = power ? '#170d35ac' : '#143a6444'
      c.fillRect(0, 0, 1440, 810)
    }
    for (let i = 0; i < 56; i++) {
      const x = (rand(i) * 1440 + t * (14 + rand(i + 7) * 34)) % 1440
      const y = 95 + rand(i + 57) * 534 + Math.sin(t * 1.3 + i) * 20
      const s = 1 + rand(i + 8) * 3.9
      c.globalAlpha = 0.46 + Math.sin(t * 2 + i) * 0.29
      this.tri(x - s, y + 2, x + 2 * s, y - Math.sin(i + t) * s, x, y - 1, i % 3 ? '#ffe593' : '#ff7162')
    }
    c.globalAlpha = 1
    for (const e of g.enemies) {
      if (e.state === 'tell' || (e.breed === 'tengu' && e.state === 'strike')) this.warning(e)
      this.shadow(e.x, e.z, e.h, e.breed === 'tengu' ? 154 : e.breed === 'brute' ? 118 : 83)
    }
    for (const q of g.quakes) {
      if (q.radius <= 0) continue
      const x = q.x,
        y = floor(q.z),
        r = q.radius
      this.oval(x, y, r, r * 0.422, '#ef03377a', 42)
      this.oval(x, y, r, r * 0.422, '#ff1e3c', 22)
      this.oval(x, y, r, r * 0.422, '#ffea8b', 8)
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * tau,
          px = x + Math.sin(a) * r,
          py = y + Math.cos(a) * r * 0.422
        this.tri(px - 10, py, px + 9, py, px + 6, py - 15 - rand(i) * 40, '#ff4e28')
      }
    }
    this.shadow(p.x, p.z, p.h, 81)
    const target = g.target
    if (target && target.hp > 0) {
      c.save()
      c.translate(target.x, floor(target.z))
      c.scale(1, 0.32)
      c.rotate(t * 1.3)
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2)
        c.beginPath()
        c.arc(0, 0, target.breed === 'tengu' ? 184 : target.breed === 'brute' ? 152 : 112, -0.52, 0.51)
        c.strokeStyle = '#16101b'
        c.lineWidth = 11
        c.stroke()
        c.strokeStyle = '#ffec30'
        c.lineWidth = 6
        c.stroke()
      }
      c.restore()
    }
    for (const e of [...g.enemies, p].sort((a, b) => a.z - b.z))
      if (e instanceof Enemy) this.monster(e, g)
      else this.actor(g)
    for (const s of g.shots) {
      c.save()
      c.translate(s.x, floor(s.z) - s.h)
      c.rotate(Math.atan2(s.vz * 0.422 - s.vh, s.vx))
      const color = s.enemy ? '#ff174c' : '#ffef1a'
      this.tri(-102, 0, 0, -12, 0, 12, color)
      this.tri(-76, 0, 0, -5, 0, 5, 'white')
      this.oval(0, 0, 21, 17, color)
      this.oval(0, 0, 14, 9, 'white')
      c.restore()
    }
    for (const f of g.fx) this.effect(f)
    const boss = g.enemies.find((e) => e.breed === 'tengu')
    if (boss && (boss.state === 'strike' || (boss.state === 'tell' && boss.timer < 0.24))) {
      this.text('JUMP!', boss.aim.x, floor(boss.aim.z) + 45, 38, '#ffef47', 8)
    }
    c.restore()
    const vignette = c.createLinearGradient(0, 0, 0, H)
    vignette.addColorStop(0, '#1c082635')
    vignette.addColorStop(0.18, '#12072000')
    vignette.addColorStop(0.72, '#19092800')
    vignette.addColorStop(1, '#0b061eaa')
    c.fillStyle = vignette
    c.fillRect(0, 0, 1440, H)
    if (g.red || g.flash) {
      c.fillStyle = g.red
        ? 'rgba(255,0,40,' + g.red * 0.64 + ')'
        : 'rgba(255,255,255,' + g.flash * 2.7 + ')'
      c.fillRect(0, 0, 1440, H)
    }
    if (g.combo > 1) {
      c.save()
      c.translate(121, H * 0.357)
      c.rotate(-0.06)
      this.tri(-133, -5, 115, -40, -123, 59, '#11101d')
      this.tri(-120, 57, 126, 0, -108, 82, '#ff2274')
      this.text('' + g.combo, -25, 13, 87, '#fff', 10)
      this.text('HITS', 29, 41, 38, '#ffef43', 7)
      c.fillStyle = '#ffef43'
      c.fillRect(-75, 57, g.comboTime * 75, 5)
      c.restore()
    }
    if (g.transition) {
      c.save()
      c.globalAlpha = Math.min(1, g.transition * 3, (1.32 - g.transition) * 7)
      this.text(g.banner, 720, H * 0.36, 88, colorsWave, 14)
      c.restore()
    }
  }
}
const colorsWave = '#ffec34'
