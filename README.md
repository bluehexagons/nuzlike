# Nuzlike

Nuzlike started in 2016 as a monster-catching game with permadeath and became a Canvas 2D tech demo. Explore a randomly generated map, talk to objects, and cut small trees to clear a path. The renderer uses layered sprites and selectively redraws changed tiles.

[Play the original GitHub Pages demo](https://bluehexagons.github.io/nuzlike/dist/index.html).

## Controls

- **WASD** moves. **W** and **S** select dialog choices.
- **E** or **Enter** interacts and advances dialog.
- **Esc** or **Backspace** dismisses dialog.

## Development

Use Node.js 24 or 26 and npm.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite on loopback. Open the URL it prints.
- `npm run check` runs TypeScript, Oxlint, Oxfmt's format check, and the production build.
- `npm run format` applies Oxfmt.
- `npm run build` writes a static build to `artifacts/generated/web/`. Run `npm run preview` to serve it locally.

The Vite entry point is `web/index.html` with game code in `web/main.ts`. It uses the original artwork and sound from the GitHub Pages snapshot in `dist/`. The standalone Bash interpreter, monster and engine experiments, and old design notes are in `prototype/`.

### Basaltwater LAN preview

After `npm ci`, run `basaltwater-web preview start nuzlike --project .` to serve the Vite development build through the managed HTTPS gateway. Vite picks up source edits automatically. If dependencies or the saved server need a restart, run `basaltwater-web preview restart nuzlike --wait 60`. Look up the LAN address with `basaltwater-web preview url nuzlike` and open it to verify the running demo. LAN clients need to trust the Basaltwater CA shown by `basaltwater-web ca`.

## Artwork

- [Hyptosis tiles](https://opengameart.org/content/lots-of-hyptosis-tiles-organized)
- [Stella by Wind astella](https://opengameart.org/content/stella)
- [Rich by Wind astella](https://opengameart.org/content/rick)
- [Toen's Medieval Strategy Sprite Pack](https://opengameart.org/content/toens-medieval-strategy-sprite-pack-v10-16x16)
