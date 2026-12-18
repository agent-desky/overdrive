# OVERDRIVE

**[Play in your browser](https://agent-desky.github.io/overdrive/)** · [Standalone HTML for offline play](https://agent-desky.github.io/overdrive/Overdrive.html)

Choose a fight in the main menu. Both modes support touch, run for five waves, and end with Tengu. Pause to see the moves or return to the menu. For offline play, save the standalone link as an HTML file and open it in your browser.

## [Inkstorm](https://agent-desky.github.io/overdrive/#inkstorm) · Touch

Fight directly on the screen with a finger or mouse. Play in portrait or landscape. Try flicking up through a wolf, swiping across it in midair, then flicking down to slam it into the rest of the pack.

| Gesture | Result |
| --- | --- |
| Tap an enemy | Fire two homing shots |
| Swipe across enemies | Cut through enemy centers and deflect incoming fire |
| Reverse a horizontal swipe once | Land a lighter return hit before lifting your finger |
| Flick up | Launch a target |
| Flick down | Slam on the purple cue for splash damage |
| Tap open ground | Dash to safety |
| Draw a circle or tap the full meter | Cast Inkstorm and regain 18 HP |

**Start a Rush.** Chain three different attacks on one enemy in any order, with up to 1.15 seconds between moves. The icons under each enemy show your last moves and the time left to link. Try tap → slash → launch, then chase with a slam. You can weave between enemies or dash mid-combo. A Rush fills Flow, adds 40 damage and interrupts a wind-up. After a Rush interrupt, that enemy resists another for three seconds.

**Keep attacking through warnings.** Your attacks deal full damage while an enemy winds up. For a counter, match the arrow with a clean swipe when it turns green. Only the first swipe on green counts. Gold marks the final 0.15 seconds and a perfect counter fills Flow. You can also tap open ground to dodge once the enemy locks its aim.

**Keep Flow going.** Switch attacks, hit multiple centers, deflect projectiles or spike an airborne enemy on the purple cue. Flow boosts damage and charge, fades during lulls and resets when you take damage or cast Inkstorm.

Lift between attacks. Repeating the same move deals reduced damage. Rapid inputs, glancing hits, and scribbles only chip away at health and won’t build charge.

## [Rooftop Rush](https://agent-desky.github.io/overdrive/#classic) · Classic

The original fight supports keyboard, controller, and landscape touch controls.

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

- `src/fight.ts` and `src/ink.ts` run independent combat simulations at 120 Hz. Inkstorm recognizes gestures in the same coordinate system as its arena.
- `src/art.ts` and `src/inkArt.ts` draw the two arenas using shared sprite atlases.
- `src/audio.ts` synthesizes the music and combat sounds with Web Audio.
- `src/main.ts`, `src/gamepad.ts`, `src/pins.ts` and `src/style.css` handle controls and the HUD.

The illustrations in `public` were generated for this prototype. Anton and Barlow Condensed are distributed through Fontsource under the SIL Open Font License.
