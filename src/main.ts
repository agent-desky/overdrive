import './style.css'
import './menu.css'
import './ink.css'
import { InkFight, paint, type Move } from './ink'
import { drawInk } from './inkArt'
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
let mode: 'menu' | 'classic' | 'inkstorm' = 'menu'
let ink = new InkFight()
let pen: number | undefined
let loaded = false
const choices = Array.from(document.querySelectorAll<HTMLAnchorElement>('.choices a'))
const classicTip = el('tip').textContent
const classicLabel = canvas.getAttribute('aria-label')!
const indicators = Array.from(document.querySelectorAll<HTMLElement>('[data-skill]'))
for (const indicator of indicators)
  indicator.style.setProperty('--tone', paint[indicator.dataset.skill as Move])
function route() {
  mode = location.hash === '#classic' ? 'classic' : location.hash === '#inkstorm' ? 'inkstorm' : 'menu'
  const touch = mode === 'inkstorm'
  el('menu').hidden = mode !== 'menu'
  el('stage').hidden = mode === 'menu' || !loaded
  el('loading').hidden = mode === 'menu' || loaded
  el('stage').classList.toggle('touch', touch)
  el('inkHud').hidden = !touch
  document.title = touch
    ? 'OVERDRIVE — Inkstorm'
    : mode === 'classic'
      ? 'OVERDRIVE — Rooftop Rush'
      : 'OVERDRIVE — Select mode'
  canvas.setAttribute(
    'aria-label',
    touch
      ? 'Swipe through enemies to slash. Flick up to launch and down to slam. Tap the ground to dash.'
      : classicLabel,
  )
  if (loaded) restart()
}
window.addEventListener('hashchange', route)
el('home').onclick = () => {
  location.hash = ''
}
for (const choice of choices)
  choice.onclick = () => {
    audio.start()
    audio.play('tick')
  }
route()
const art = await loadArt()
const renderer = new Renderer(canvas, art)
function resize() {
  if (mode === 'menu') return
  const { width: w, height: h } = el('stage').getBoundingClientRect()
  if (mode === 'inkstorm') ink.resize(w / h)
  const pixel = Math.min(2, window.devicePixelRatio)
  canvas.width = Math.round(w * pixel)
  canvas.height = Math.round(h * pixel)
  el('hud').style.setProperty('--scale', String(w / 1440))
  el('hud').style.height = (h * 1440) / w + 'px'
}
loaded = true
route()
window.addEventListener('resize', resize)
function overlay(open: boolean) {
  if (open) {
    game.release()
    pen = undefined
    ink.cancel()
  }
  const touch = mode === 'inkstorm'
  const match = touch ? ink : game
  paused = open
  el('overlay').hidden = !open
  el('title').textContent = finished
    ? match.phase === 'won'
      ? touch
        ? 'STORM CLEAR'
        : 'ROOFTOP CLEAR'
      : 'KNOCKED OUT'
    : 'PAUSED'
  el('stats').hidden = !finished
  el('stats').textContent =
    'Wave ' + (match.wave + 1) + '   /   ' + match.kills + ' KOs   /   ' + match.best + ' hit best combo'
  el('moves').hidden = finished || touch
  el('inkMoves').hidden = finished || !touch
  el('tip').textContent = touch
    ? 'One try per arrow. Swipe on NOW to counter. If you miss, tap open ground to dodge.'
    : classicTip
  el('tip').hidden = el('restart').hidden = finished
  el('resume').textContent = finished ? 'Fight again' : 'Resume'
}
function restart() {
  ink = new InkFight()
  ink.sound = audio.play
  pen = undefined
  game = new Fight()
  game.sound = audio.play
  renderer.trails = []
  renderer.lastGhost = 0
  renderer.camera = { zoom: 1, x: 0, y: 0 }
  finished = false
  overlay(false)
  resize()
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
  if (game.phase === 'active' || ink.phase === 'active') overlay(true)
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
  if (mode === 'menu') {
    if (['ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowLeft'].includes(e.code)) {
      e.preventDefault()
      choices[+(e.code === 'ArrowRight' || e.code === 'ArrowDown')].focus()
    } else if (e.code === 'Enter' && !choices.some((c) => document.activeElement === c)) choices[0].click()
    return
  }
  if (!loaded) return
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
    if (e.code === 'Enter' && !el('overlay').contains(document.activeElement)) {
      e.preventDefault()
      finished ? restart() : overlay(false)
    }
    return
  }
  if (key && mode === 'classic') {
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
function contact(e: PointerEvent) {
  const r = canvas.getBoundingClientRect()
  return {
    x: ((e.clientX - r.left) * ink.width) / r.width,
    y: ((e.clientY - r.top) * ink.height) / r.height,
  }
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointermove = (e) => {
  if (pen === e.pointerId) ink.drag(contact(e))
}
canvas.onpointerup = (e) => {
  if (pen === e.pointerId) {
    pen = undefined
    ink.release(contact(e))
  }
}
canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
  if (pen === e.pointerId) {
    pen = undefined
    ink.cancel()
  }
}
el('inkBurst').onclick = () => ink.finisher()
canvas.onpointerdown = (e) => {
  if (mode === 'inkstorm') {
    if (paused || pen !== undefined || e.button !== 0) return
    audio.start()
    pen = e.pointerId
    canvas.setPointerCapture(pen)
    ink.start(contact(e))
    return
  }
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
      ? 'conic-gradient(#10101edb ' +
        (cd / (key === 'j' && p.chain !== 3 ? 0.21 : cooldown[key])) * 360 +
        'deg, transparent 0)'
      : ''
    const counter = btn.querySelector('b')!
    const label = cd > 0.3 && i !== 4 ? cd.toFixed(1) : ''
    if (counter.textContent !== label) counter.textContent = label
  })
}
function label(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value
}
function inkHud() {
  label(el('inkHP'), String(ink.hp))
  document.querySelector<HTMLElement>('.inkBar div')!.style.transform = 'scaleX(' + ink.hp / 100 + ')'
  label(el('inkWave'), '0' + (ink.wave + 1))
  label(el('inkCount'), ink.combo > 1 ? ink.combo + ' HITS' : '')
  const special = el('inkBurst')
  special.classList.toggle('ready', ink.charge === 100)
  special.querySelector('span')!.style.transform = 'scaleX(' + ink.charge / 100 + ')'
  label(special.querySelector('b')!, ink.charge === 100 ? 'CAST' : Math.floor(ink.charge) + '%')
  const flow = el('flow')
  flow.classList.toggle('max', ink.flow === 3)
  for (let i = 0; i < 3; i++) flow.children[i + 1].classList.toggle('lit', i < ink.flow)
  const help = el('inkHelp')
  const cue = ink.enemies.find((e) => e.state === 'tell')
  let tip = ''
  if (ink.phase === 'ready') tip = 'Swipe through enemy centers'
  else if (cue && (ink.wave === 0 || ink.wave === 4)) {
    tip = cue.tried
      ? 'Tap open ground to dodge'
      : cue.open
        ? 'Match the arrow now!'
        : 'Wait for green to counter'
  } else if (ink.charge === 100) tip = 'Draw a circle for Inkstorm'
  else if (ink.hintTime) tip = ink.hint
  else if (ink.wave === 0 && ink.enemies.some((e) => e.canSpike)) tip = 'Flick down to slam!'
  help.hidden = !tip
  label(help, tip)
  for (const item of indicators)
    item.classList.toggle('active', !!ink.feedback && ink.lastMove === item.dataset.skill)
}

let padLatch = false
function menuController() {
  try {
    const pad = navigator.getGamepads?.().find((p) => p?.mapping === 'standard')
    if (!pad) return
    const select = pad.buttons[0]?.pressed
    const axis = pad.axes[0] || 0
    const left = axis < -0.6 || pad.buttons[14]?.pressed
    const right = axis > 0.6 || pad.buttons[15]?.pressed
    if (!padLatch) {
      if (left || right) choices[+!!right].focus()
      if (select) (choices.find((c) => c === document.activeElement) ?? choices[0]).click()
    }
    padLatch = !!(select || left || right)
  } catch {
    /* Gamepad access is optional. */
  }
}
let last = performance.now(),
  carry = 0
const step = 1 / 120
function tick(now: number) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.064))
  last = now
  requestAnimationFrame(tick)
  if (mode === 'menu') {
    menuController()
    return
  }
  const touch = mode === 'inkstorm'
  const match = touch ? ink : game
  if (!touch)
    controller.poll(
      game,
      paused,
      () => (finished ? restart() : overlay(!paused)),
      () => audio.start(),
    )
  if (!paused) {
    carry += dt
    while (carry >= step) {
      match.update(step)
      carry -= step
    }
    if (match.phase === 'active') audio.rhythm()
    if (match.phase === 'lost' || match.phase === 'won') {
      finished = true
      overlay(true)
    }
    if (touch) inkHud()
    else hud()
  }
  if (touch) drawInk(renderer, ink, art[5])
  else renderer.render(game, paused ? 0 : dt)
}
requestAnimationFrame(tick)
