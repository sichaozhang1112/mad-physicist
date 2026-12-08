# Mad Physicist

[Play the game](https://sichaozhang1112.github.io/mad-physicist/)

![Mad Physicist](previews/promo-gifs/mad-physicist-poster.gif)

A voxel edition of PEANUX Studio’s 2019 game, based on the original v1.10 web release and its 16 areas. The title frame is built on the same voxel grid as the lettering using the station’s own architecture: cantilevered steel parapets over ribbed shadow channels, angled corner bastions with copper pier caps, a small upper-left telemetry console, and external flanged pipes along the flanks. The same scrolling cartridge star map appears behind the rooms, title, invitation, credits and endings. The original title music plays as the two title rows, sculpted as glowing neon-pink voxel tubes with peach-cream top highlights on contour-cut navy backers and steel-blue rims, drift gently around all three axes while bobbing in time with their cartridge sprites and one tired tube flickers now and then. A sealed letter opens over three pages before the student arrives in Newton’s classroom. The yellow guide waits to the student’s right, and the first key lies north of the starting point.

## Gameplay previews

| | |
| :---: | :---: |
| ![Title screen](previews/promo-gifs/00-title.gif)<br>*Animated 3D neon title* | ![Gravity pull](previews/promo-gifs/01-gravity-pull.gif)<br>*Newton’s gravity pull* |
| ![Heat and cold gates](previews/promo-gifs/03-heat-and-cold.gif)<br>*Kelvin’s heat and cold* | ![Time field and fire](previews/promo-gifs/04-time-haste.gif)<br>*Galileo’s time field* |
| ![Space portals and combat](previews/promo-gifs/05-space-portals.gif)<br>*Combat and portals* | ![Trinity boss fight](previews/promo-gifs/08-trinity-boss.gif)<br>*Final battle with Trinity* |

## Play locally

Open `index.html` in a browser that supports WebGL. All scripts, graphics, music data and libraries are included, so the game also works offline. To serve it over HTTP, run the following command from the repository root and open [the local game](http://127.0.0.1:8765/).

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

## Controls

On the title screen, use the up and down arrows to highlight **Start game** or **Credits**. Press **Space**, **Enter** or **Z** to confirm, or click the option. During the opening, press any key or click to turn one page. Press any key or tap the credit plaque to return. During play, open **Controls** in the pause menu to look up an input.

| Input | Action |
| --- | --- |
| Arrow keys | Walk in the direction shown on screen. Holding two arrows moves diagonally. Manual movement takes over from a mouse destination. |
| Right-click the floor | Walk to the nearest reachable point, navigating around obstacles. |
| Z or left click | Swing the Sword of Truth or advance a conversation. Clicking in the world turns the student toward the target before the strike. |
| Left-drag | Orbit the camera around the student. |
| A / S / X | Use Newton’s gravity, Galileo’s time or Kelvin’s thermal artifact. |
| Tap or hold an artifact icon | Tap to cast. Hold for about half a second to switch modes. |
| V | Switch between the voxel and top-down views. |
| Esc | Pause or resume. |

Talk to each teacher to earn their artifact. Touch controls sit directly over the play area. In the final battle, Trinity’s health bar aligns with the student’s status bar on wide screens and with the equipment row on narrow screens. [Final battle HUD](previews/trinity-hud.png)

Both endings play out in voxels. Azathoth alternates between its two sculpted cartridge sprites (`492` and `494`) surrounded by eight wide writhing tentacles built from the same coarse beveled voxel bricks and crimson/rust palette. The creature advances from a distant point to a close-up centered on its single eye at the magnification drawn by the cartridge. After four seconds the student automatically respawns in the final hall. After victory, the epilogue waits for a key press or a tap on the prompt before opening the credits. A Newton’s cradle swings beside the names on the credit plaque. The title and pause menus also open the plaque. Restarting returns to the title screen. [Preview both endings (spoilers)](previews/endings.webp) · [Compare earlier Coiled Eye tentacle studies](previews/azathoth/index.html)

## Map and artwork

The original Lua cartridge runs in Fengari and controls movement, collisions, item drops, combat, room progression and both endings. The two views share the same live map, actors and items. The top-down view follows the cartridge’s drawing order on a 240×136 framebuffer. Each tile in the voxel world corresponds to an 8×8-pixel tile in the original.

Floor markings, low grates, consoles, windows, pillars and doors retain their map positions. The trial hall, its three portals and the final arena share a palace surrounded by stars. The freight shutters roll up into their housings when unlocked. Fences stop the student, but gravity can pull keys through them. Electric barriers stun on contact. Orbit the camera to see the student or an item hidden by a wall or closed door.

Heat ignites connected butter tiles. Floor fire and fire gates use clusters of three flames at different sizes, animated with the same two frames as an enemy hit by a thermal shot. [Fire styles in motion](previews/fire-styles.webp)

Characters and items are sculpted from their original sprites and sampled as colored points with surface normals. WebGL renders the points with Gaussian weights, lighting and depth, then resolves the image to a limited palette. Terrain meshes use cartridge textures. The world and HUD share a pixel grid and are scaled with nearest-neighbor sampling. [Rendering reference](https://github.com/siliconjungle/shapeshift-labs-ink-studio)

[Title, letter and credits in motion](previews/title-and-tendrils.webp) · [Title screen](previews/title.png) · [Opening letter and credits](previews/opening-and-credits.png) · [Top-down and voxel views of the same frame](previews/same-frame.png) · [Student walk cycle](previews/walk.webp) · [Lab coat comparison](previews/coat.png)

## Repository layout

| Path | Contents |
| --- | --- |
| `index.html` | Entry point for local play and GitHub Pages |
| `src/app.js` | Browser input, menus and the game loop |
| `src/game/` | Bundled v1.10 cartridge, runtime adapter, audio and navigation |
| `src/render/` | Voxel geometry, materials, palette and top-down rendering |
| `src/ui/` | Sprite icons and bitmap text |
| `src/autoplay/` | Automated movement, combat and room strategies |
| `assets/` | Interface stylesheet and site icon |
| `previews/` | Screenshots and animations |
| `test/` | Regression tests and browser fixtures |
| `vendor/` | Bundled libraries and their licenses |

## Tests

Run `node --test` from the repository root. The suite checks map bytes, placements, trigger behavior and reference frames against the original web release. It also exercises input, terrain rendering and a complete playthrough.

## GitHub Pages

GitHub Pages serves this repository from the root of `main`. Push an update to `main` to publish a new version at the same URL. Keep `index.html` and `.nojekyll` at the root so the game and its relative asset paths work on the project site. [Live game](https://sichaozhang1112.github.io/mad-physicist/)

### Release numbers

The cover and the GitHub Release read the same `major.minor.patch` number from `src/game/version.js`. For a release containing only fixes or polish, run `node scripts/version.cjs patch`. For a release with a new feature, run `node scripts/version.cjs minor` to advance the minor number and reset the patch number to zero. Only the project owner chooses a new major number. Commit the version change with the release and push it to `main`. The release workflow publishes the corresponding `vX.Y.Z` tag at that commit. The bundled cartridge keeps its original v1.10 identifier.

## Original credits

![Credits plaque](previews/promo-gifs/07-credits.gif)

| Role | Credits |
| --- | --- |
| Programming | RATTAR, Playground |
| Visual art | Hustree, M! |
| Producer | GANAH |
| Game design | Roku, Timechaser, GANAH |
| Sound | Roku, Playground |
| Music | Roku |

The map, sprites, audio and Lua are from the original v1.10 web release. [Original web game](https://tinyrattar.github.io/MadPhysicist.github.io/) · [Gcores](https://www.gcores.com/games/107345) · [TIC-80 cartridge 948](https://tic80.com/play?cart=948)

Three.js, Fengari and their license notices are included in `vendor/`, along with the TIC-80 font license.
