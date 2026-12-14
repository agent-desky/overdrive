import './style.css'
import { Controller } from './gamepad'
import { Fight, cooldown, type Skill } from './fight'
import { Renderer, loadArt } from './art'
import { AudioEngine } from './audio'
import { makePins, pins } from './pins'

const el = (id: string) => document.getElementById(id)!
const canvas = el('arena') as HTMLCanvasElement
const pad = makePins()
let usePad = false
function controllerLabels(active: boolean) {
  if (usePad === active) return
  usePad = active
  const labels = active ? ['X', 'Y', 'RB', 'B', 'RT'] : ['J', 'K', 'L', 'I', 'Space']
  pad.forEach((button, i) => (button.querySelector('kbd')!.textContent = labels[i]))
  el('special').querySelector('kbd')!.textContent = active ? 'LT' : 'R'
  const controls = active
    ? ['Stick', 'A', 'LB', 'RT', 'X', 'Y', 'RB', 'B', 'LT']
    : ['WASD', 'Shift', 'Tab', 'Space', 'J', 'K', 'L', 'I', 'R']
  el('moves')
    .querySelectorAll('kbd')
    .forEach((key, i) => (key.textContent = controls[i]))
  document.querySelector('.lefthelp')!.innerHTML = active
    ? '<div><kbd>Stick</kbd> MOVE</div><div><kbd>A</kbd> JUMP</div><div><kbd>LB</kbd> TARGET</div>'
    : '<div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> MOVE</div><div><kbd>Shift</kbd> JUMP</div>'
}
const controller = new Controller(controllerLabels)
const audio = new AudioEngine()
let game = new Fight(),
  paused = false,
  finished = false
game.sound = audio.play
const art = await loadArt()
const renderer = new Renderer(canvas, art)
function resize() {
  const { width: w, height: h } = el('stage').getBoundingClientRect()
  const pixel = Math.min(2, window.devicePixelRatio)
  canvas.width = Math.round(w * pixel)
  canvas.height = Math.round(h * pixel)
  el('hud').style.setProperty('--scale', String(w / 1440))
  el('hud').style.height = (h * 1440) / w + 'px'
}
resize()
window.addEventListener('resize', resize)
function overlay(open: boolean) {
  if (open) game.release()
  paused = open
  el('overlay').hidden = !open
  el('title').textContent = finished ? (game.phase === 'won' ? 'ROOFTOP CLEAR' : 'KNOCKED OUT') : 'PAUSED'
  el('stats').hidden = !finished
  el('stats').textContent =
    'Wave ' + (game.wave + 1) + '   /   ' + game.kills + ' KOs   /   ' + game.best + ' hit best combo'
  el('moves').hidden = el('tip').hidden = el('restart').hidden = finished
  el('resume').textContent = finished ? 'Fight again' : 'Resume'
  if (!open) audio.start()
}
function restart() {
  game = new Fight()
  game.sound = audio.play
  renderer.trails = []
  renderer.camera = { zoom: 1, x: 0, y: 0 }
  finished = false
  overlay(false)
}
function mute() {
  audio.toggle()
  const btn = el('sound')
  btn.classList.toggle('muted', audio.muted)
  btn.ariaLabel = audio.muted ? 'Unmute' : 'Mute'
  btn.title = btn.ariaLabel + ' (M)'
}
el('restart').onclick = restart
el('resume').onclick = () => (finished ? restart() : overlay(false))
el('pause').onclick = el('guide').onclick = () => overlay(true)
el('sound').onclick = mute
window.addEventListener('blur', () => {
  game.release()
  if (game.phase === 'active') overlay(true)
})
const keyboard: Record<string, string> = {
  KeyJ: 'j',
  KeyK: 'k',
  KeyI: 'i',
  KeyL: 'l',
  KeyR: 'r',
  Space: ' ',
  Tab: 'tab',
  ShiftLeft: 'jump',
  ShiftRight: 'jump',
  KeyW: 'w',
  KeyA: 'a',
  KeyS: 's',
  KeyD: 'd',
  ArrowUp: 'w',
  ArrowDown: 's',
  ArrowLeft: 'a',
  ArrowRight: 'd',
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  const key = keyboard[e.code]
  if (key && !paused) e.preventDefault()
  if (e.repeat) return
  controllerLabels(false)
  if (e.code === 'KeyM') mute()
  if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Slash') {
    if (!finished) overlay(!paused)
    return
  }
  if (paused) {
    if (e.code === 'Enter') {
      e.preventDefault()
      finished ? restart() : overlay(false)
    }
    return
  }
  if (key) {
    audio.start()
    game.press(key)
  }
})
window.addEventListener('keyup', (e) => game.keys.delete(keyboard[e.code]))
function bind(btn: HTMLElement, k: string) {
  btn.onpointerdown = (e) => {
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    audio.start()
    game.press(k)
  }
  btn.onlostpointercapture = () => game.keys.delete(k)
}
pad.forEach((btn, i) => bind(btn, pins[i][0]))
bind(el('special'), 'r')
bind(el('jump'), 'jump')
const stick = el('stick')
function joystick(e: PointerEvent) {
  const r = stick.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2
  const d = Math.max(0.29 * r.width, Math.hypot(x, y))
  game.axis = [x / d, y / d]
  ;(stick.firstElementChild as HTMLElement).style.transform =
    'translate(' + (x / d) * 52 + 'px,' + (y / d) * 52 + 'px)'
}
stick.onpointerdown = (e) => {
  audio.start()
  stick.setPointerCapture(e.pointerId)
  game.press('stick')
  joystick(e)
}
stick.onpointermove = (e) => {
  if (stick.hasPointerCapture(e.pointerId)) joystick(e)
}
stick.onlostpointercapture = () => {
  game.axis = [0, 0]
  game.keys.delete('stick')
  ;(stick.firstElementChild as HTMLElement).style.transform = ''
}
canvas.onpointerdown = (e) => {
  const enemy = renderer.pick(game, e.clientX, e.clientY)
  if (enemy) {
    game.target = enemy
    game.manual = true
    audio.start()
    audio.play('tick')
  }
}
function hud() {
  const p = game.p
  if (el('hp').textContent !== String(p.hp)) el('hp').textContent = String(p.hp)
  el('life').style.transform = el('lost').style.transform = 'scaleX(' + p.hp / 100 + ')'
  el('charge').style.transform = 'scaleX(' + p.charge / 100 + ')'
  const percent = Math.floor(p.charge) + '%'
  if (el('pct').textContent !== percent) el('pct').textContent = percent
  el('special').classList.toggle('ready', p.charge === 100)
  const round = '0' + (game.wave + 1)
  if (el('round').textContent !== round) el('round').textContent = round
  pad.forEach((btn, i) => {
    const key = pins[i][0] as Skill,
      cd = p.cd[key]
    btn.classList.toggle('held', game.keys.has(key))
    const timer = btn.querySelector<HTMLElement>('.timer')!
    timer.style.background = cd
      ? 'conic-gradient(#10101edb ' + (cd / (key === 'j' && p.chain !== 3 ? 0.21 : cooldown[key])) * 360 + 'deg, transparent 0)'
      : ''
    const counter = btn.querySelector('b')!
    const label = cd > 0.3 && i !== 4 ? cd.toFixed(1) : ''
    if (counter.textContent !== label) counter.textContent = label
  })
}
let last = performance.now(),
  carry = 0
const step = 1 / 120
function tick(now: number) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.064))
  last = now
  controller.poll(
    game,
    paused,
    () => (finished ? restart() : overlay(!paused)),
    () => audio.start(),
  )
  if (!paused) {
    carry += dt
    while (carry >= step) {
      game.update(step)
      carry -= step
    }
    if (game.phase === 'active') audio.rhythm()
    if (game.phase === 'lost' || game.phase === 'won') {
      finished = true
      overlay(true)
    }
    hud()
  }
  renderer.render(game, paused ? 0 : dt)
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
