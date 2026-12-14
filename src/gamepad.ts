import type { Fight } from './fight'

const buttons = ['jump', 'i', 'j', 'k', 'tab', 'l', 'r', ' ', '', 'pause', '', '', 'w', 's', 'a', 'd']

/** Standard gamepad layout. Poll edges so a held trigger can't repeat a skill. */
export class Controller {
  previous = new Set<string>()
  moving = false
  constructor(private changeLabels: (active: boolean) => void) {}
  poll(game: Fight, paused: boolean, pause: () => void, unlock: () => void) {
    let pad: Gamepad | null | undefined
    try {
      pad = navigator.getGamepads?.().find((p) => p?.mapping === 'standard')
    } catch {
      return
    } // Embedded browsers may disable the Gamepad API.
    if (!pad) {
      if (this.previous.size || this.moving) {
        for (const k of this.previous) game.keys.delete(k)
        this.previous.clear()
        game.axis = [0, 0]
        this.moving = false
        this.changeLabels(false)
      }
      return
    }
    const now = new Set(buttons.filter((k, i) => k && pad.buttons[i]?.pressed))
    for (const k of this.previous) if (!now.has(k)) game.keys.delete(k)
    for (const k of now) {
      if (this.previous.has(k)) continue
      this.changeLabels(true)
      unlock()
      if (k === 'pause') {
        pause()
        break
      }
      if (!paused) game.press(k)
    }
    this.previous = now
    const [x, y] = pad.axes,
      d = Math.hypot(x, y)
    if (d > 0.22 && !paused) {
      if (!this.moving) {
        this.changeLabels(true)
        unlock()
        game.press('stick')
      }
      const m = Math.min(1, (d - 0.22) / 0.67) / d
      game.axis = [x * m, y * m]
      this.moving = true
    } else if (this.moving) {
      this.moving = false
      game.axis = [0, 0]
      game.keys.delete('stick')
    }
  }
}
