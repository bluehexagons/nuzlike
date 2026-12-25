# Nuzlike

Nuzlike started in 2016 as a monster-catching game with permadeath and became a Canvas 2D tech demo. Explore a five-region map across trails, wooden bridges, and a shimmering brook, meet wandering Figures, forage berry bushes, and cut small saplings to open shortcuts and hidden glades. The renderer uses layered sprites and selectively redraws changed tiles.

[Play Nuzlike on GitHub Pages](https://bluehexagons.github.io/nuzlike/).

## Controls

- **WASD** and the arrow keys move. Hold **Shift** to jog. **W**, **S**, **↑**, and **↓** select dialog choices.
- **E** or **Enter** interacts and advances dialog.
- **M** toggles the world map overlay.
- **Esc** or **Backspace** dismisses dialogs and the world map.
- Use the top HUD bar to track your current region, discovered Figures, and foraged berries, or to toggle the map and sound.
- On touchscreens, tap a direction for one step or hold it to keep moving. Use **Interact** to advance or confirm dialog and **Back** to dismiss it.

## Development

Use Node.js 24 or 26 and npm.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite on loopback. Open the URL it prints.
- `npm run check` runs TypeScript, Oxlint, Oxfmt's format check, unit tests, and the production build.
- `npm test` runs the unit test suite with Node's built-in test runner.
- `npm run format` applies Oxfmt.
- `npm run build` writes a static build to `artifacts/generated/web/`. Run `npm run preview` to serve it locally.

The Vite entry point is `web/index.html` with game code in `web/main.ts`. The standalone Bash interpreter, monster and engine experiments, and old design notes are in `prototype/`.

### Basaltwater LAN preview

After `npm ci`, run `basaltwater-web preview start nuzlike --project .` to serve the Vite development build through the managed HTTPS gateway. Vite picks up source edits automatically. If dependencies or the saved server need a restart, run `basaltwater-web preview restart nuzlike --wait 60`. Look up the LAN address with `basaltwater-web preview url nuzlike` and open it to verify the running demo. LAN clients need to trust the Basaltwater CA shown by `basaltwater-web ca`.

## GitHub Pages

Pushes to `main` run the checks, build the site, and deploy to GitHub Pages. Maintainers can also run the workflow manually from the Actions tab. Contributors can run `npm run check` locally before opening a pull request. The previous `/dist/index.html` link redirects to the current demo.

## Artwork

The core character, Figure, tree, rock, grass, forest floor, and hut SVGs in `web/art/` come from Figure Game Prototype and are dedicated to the public domain under **CC0 1.0 Universal**; the [artwork notice](web/public/artwork-license.txt) lists the exact source revision and files. Additional matching terrain and landmark SVGs (trails, brook water, bridges, signposts, cairns, berry bushes, wildflowers, and campfire) live alongside them in `web/art/`. `web/sfx/` holds the WAV sound effects.
