# Repository Guidelines

## Project Structure

Pet Arena is a Windows desktop pet game with turn-based LAN battles. Read `GAMEPLAY.md` for player behavior and `docs/GDD.md` for design decisions. The application lives in `pet-arena/`.

- Keep game rules, progression, and battle resolution in `src/core/`. Keep these TypeScript modules independent of Node and the DOM.
- Put UI and animation logic in `src/renderer/` and styles in `src/style.css`.
- Use `electron/main.cjs` for windows and saves, `preload.cjs` for the `window.petAPI` bridge, and `net.cjs` for LAN communication.
- Store source artwork in `assets/` and runtime files in `public/`. Asset preparation scripts live in `pet-arena/tools/`. Inspect visual examples in the root `previews/` directory.

## Development and Build Commands

Run `cd pet-arena` from the workspace root. On a fresh checkout, run `npm install` once.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite on port 5173 and launch Electron. |
| `npm run typecheck` | Check strict TypeScript without emitting files. |
| `npm run build` | Type-check and bundle the renderer into `dist/`. |
| `npm run dist` | Build the Windows x64 portable app at `release/PetArena-Portable.exe`. |

## Coding Style and Naming

Use two spaces, single quotes, and semicolons in TypeScript and CommonJS. Follow existing names such as `battle.ts`, `resolveTurn`, `BattleState`, and `MAX_LEVEL`. No formatter or linter is configured. Write Chinese comments explaining the purpose of new classes, methods, interfaces, and non-obvious decisions.

## Testing Guidelines

No automated test runner, test naming convention, or coverage threshold is configured. Run `npm run typecheck` and `npm run build`. Check changed Electron files individually with commands such as `node --check electron/net.cjs`.

Use a disposable profile for gameplay checks. For progression changes, follow section 8 of `docs/LEVEL50-PLAN.md`. For networking changes, use two machines on the same LAN running the same build. Verify discovery, challenge acceptance, and matching battle results.

## Commits and Pull Requests

This checkout has no Git history to establish a convention. Prefer short imperative subjects such as `Fix stale peers after LAN refresh`. Describe the behavior change, link relevant issues, list checks performed, and attach screenshots for visible changes.
