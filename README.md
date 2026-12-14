# OVERDRIVE

**[Play in your browser](https://agent-desky.github.io/overdrive/)** · [Standalone HTML for offline play](https://agent-desky.github.io/overdrive/Overdrive.html)

A single-character rooftop combat game. The first movement or attack starts the fight. Play in landscape on a touch screen. For offline play, save the standalone link as an HTML file and open it in your browser.

## Try this first

Launch a wolf with **K**, hold **J** to follow it up, and tap **L** while you slash. Press **I** to spike the group into the roof. Landing a different ability within 0.68 seconds of a hit grants bonus damage and charge. Linking out of the fourth slash cuts its recovery. An aerial fourth slash refreshes Dive.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Move | WASD or arrows | Left stick or D-pad |
| Jump | Shift | A |
| Dash | Space | RT |
| Slash | J (hold) | X (hold) |
| Launch | K | Y |
| Volley | L | RB |
| Dive | I | B |
| Overdrive | R | LT |
| Cycle target | Tab | LB |
| Pause or resume | Esc | Start |
| Toggle sound | M | Speaker icon |

Attack in a direction to favor enemies there. Click or tap an enemy to lock on until it falls. On touch screens, use the stick and action buttons, and tap the lightning meter at full charge.

Dash through a hit for brief slow motion and an instant attack refresh. Jump over Tengu’s shockwave and stay airborne for the second pulse when its health falls below half. At full charge, Overdrive clears projectiles, hits the entire group and heals 20 HP.

## Development

Use Bun 1.4 or newer. Run `bun install`, then `bun run dev`. Run `bun test` for the deterministic combat tests. Run `bun run build` for type checking, the web build, and the standalone HTML.

Pushes to `main` run the tests and publish `dist/` to GitHub Pages after a successful build.

- `src/fight.ts` runs the simulation at 120 Hz independently of rendering.
- `src/art.ts` projects movement and height, animates the sprite atlases, and renders combat effects.
- `src/audio.ts` synthesizes the music and combat sounds with Web Audio.
- `src/main.ts`, `src/gamepad.ts`, `src/pins.ts` and `src/style.css` handle controls and the HUD.

The illustrations in `public` were generated for this prototype. Anton and Barlow Condensed are distributed through Fontsource under the SIL Open Font License.
