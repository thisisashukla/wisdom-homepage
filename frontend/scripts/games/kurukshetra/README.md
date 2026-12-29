# Kurukshetra: how the game is made

- **Page:** `src/app/games/kurukshetra/page.tsx` at /games/kurukshetra, opened by `GameLauncher` (`components/site`).
- **Game:** `public/game-files/kurukshetra/`, served from /game-files so /games stays free for pages. Plain ES modules, no build step. Edit and refresh.
  - `js/director.js` who comes in each wave and how hard they press. Tune difficulty here first.
  - `js/astras.js` the three divya astras: effects, Krishna's lines, sources in the text, and how they look. `NEED`, `FULL` and `RETURN` set the cost.
  - `js/light.js` contact shading and water reflections, worked out from the depth of the finished frame. Computers only. It turns itself off if the frame rate drops.
  - `js/main.js` rules, controls, camera, picture.
  - `playtest.py` simulated beginner, regular and skilled players. Run it after every balance change: a beginner should win some runs, a skilled player should finish hurt.
  - `js/world.js` sky, light, haze, ground, grass. `js/hero.js` Arjuna, Krishna, chariot, horses, bow. `js/audio.js` all sound.
  - `vendor/` three.js 0.180.0 (MIT), only the files used.
  - `assets/` is cached for 30 days. Give a changed file a new name and update its path in `js/`.
- **Messages to the page:** `tell('loaded' | 'started' | 'wave' | 'completed' | 'close')` in `main.js`. `GameLauncher` turns them into Mixpanel events; the game never tracks anything itself.
- **Frame rate:** press F while playing.

## Rebuilding the figures (rarely needed)
Python with `bpy` (Blender 5.3), `numpy`, `scipy`, `scikit-image`, `pillow`. Get MakeHuman's data folder from
github.com/makehumancommunity/makehuman and set `MAKEHUMAN_DATA` to its `makehuman/data`. Run from this folder; output goes to `../game/`
(create `../game/tex` first).

- `heroes.py` Arjuna and Krishna, `horse_rig.py` the horse, `army_vat.py` the soldiers' animation, `soldiers.py` and `beasts.py` the far army and the elephant (then `trim.mjs`).
- Compress figures with `npx @gltf-transform/cli meshopt in.glb out.glb --level medium`, and pictures to WebP (soldier frames must be lossless).

## Sources
- Sky (belfast_sunset_puresky), ground (dry_ground_rocks), wood (dark_wood): Poly Haven, CC0.
- Body shape and skeleton: MakeHuman community assets, CC0. Everything else was made for this game.
- Conches: "Snailhorn.wav" by Ohrwurm, freesound.org/s/64830, CC0, pitched and layered.
- Fonts: Sofia Sans Extra Condensed and Tiro Devanagari Sanskrit, SIL Open Font License, subset.
- Gita: 1.14 (white horses, conches), 1.15 (Panchajanya, Devadatta), 1.20 (Hanuman on the banner).

## Phones
- Touch is a sliding aim: a thumb anywhere holds the draw, sliding moves the aim (further than the thumb, slower while on a man), lifting shoots. The other thumb has step buttons. Quick flicks still step and duck.
- `python3 playtest.py 4 phone` and `playtest.py 4 wide` play whole games with a simulated thumb, upright and sideways.
- Shaders and astras are prepared behind the loading bar. If you add a new effect, add it to the hidden frame in `main.js` so its first use does not stutter.
