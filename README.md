# Nuzlike

Nuzlike started in 2016 as a monster-catching game with permadeath and became a Canvas 2D tech demo. Explore a randomly generated map, talk to objects, and cut small trees to clear a path. The renderer uses layered sprites and selectively redraws changed tiles.

[Play Nuzlike on GitHub Pages](https://bluehexagons.github.io/nuzlike/).

## Controls

- **WASD** and the arrow keys move. **W**, **S**, **↑**, and **↓** select dialog choices.
- **E** or **Enter** interacts and advances dialog.
- **Esc** or **Backspace** dismisses dialog.
- On touchscreens, tap a direction for one step or hold it to keep moving. Use **Interact** to advance or confirm dialog and **Back** to dismiss it.

## Development

Use Node.js 24 or 26 and npm.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite on loopback. Open the URL it prints.
- `npm run check` runs TypeScript, Oxlint, Oxfmt's format check, and the production build.
- `npm run format` applies Oxfmt.
- `npm run build` writes a static build to `artifacts/generated/web/`. Run `npm run preview` to serve it locally.

The Vite entry point is `web/index.html` with game code in `web/main.ts`. The standalone Bash interpreter, monster and engine experiments, and old design notes are in `prototype/`.

### Basaltwater LAN preview

After `npm ci`, run `basaltwater-web preview start nuzlike --project .` to serve the Vite development build through the managed HTTPS gateway. Vite picks up source edits automatically. If dependencies or the saved server need a restart, run `basaltwater-web preview restart nuzlike --wait 60`. Look up the LAN address with `basaltwater-web preview url nuzlike` and open it to verify the running demo. LAN clients need to trust the Basaltwater CA shown by `basaltwater-web ca`.

## GitHub Pages

GitHub Actions runs the checks on pull requests to `main`. Pushes to `main` build and deploy the generated site. The repository's Pages source is **GitHub Actions**, and the workflow can also be run manually from the Actions tab. The previous `/dist/index.html` link redirects to the current demo.

## Artwork

The SVGs in `web/art/` come from Figure Game Prototype and are dedicated to the public domain under **CC0 1.0 Universal**. The [artwork notice](web/public/artwork-license.txt) lists the source revision and files. `web/sfx/` holds the existing sound effects.
