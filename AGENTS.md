# 3D Tic-Tac-Toe Delight — Agent Guidelines

## Stack
React 19 + TypeScript · Vite · React Three Fiber / Three.js · Tailwind + Radix UI · Framer Motion · Vitest

## Build & Test
```bash
bun install          # install deps
bun run dev          # Vite dev server → http://localhost:5173
bun run build        # production build → dist/
bun run test         # run Vitest once
bun run test:watch   # Vitest in watch mode
bun run lint         # ESLint
```

## Key Directories
| Path | Purpose |
|------|---------|
| `src/game/engine.ts` | Pure game logic: board, win detection, minimax AI |
| `src/game/useGame.ts` | React state hook wrapping the engine |
| `src/three/Scene.tsx` | Full 3D board rendering (React Three Fiber) |
| `src/components/HUD.tsx` | Overlay UI (scores, turn indicator, controls) |
| `src/pages/Index.tsx` | Root page — wires `useGame` → `Scene` + `HUD` |
| `src/test/` | Vitest tests; `setup.ts` configures jsdom mocks |

## Architecture
- Game logic (`engine.ts`) is **pure functions** with no React dependency — keep it that way.
- `useGame.ts` is the only place that calls `engine.ts` functions and holds React state.
- `Scene.tsx` is **display-only**: it receives `board`, `status`, `canPlay`, and `onPlay` as props. It never imports `useGame` directly.
- Scores persist across rounds via `newRound()`; `resetMatch()` clears everything including scores.

## Known Bug
`src/game/useGame.ts` `initial()` has `draws: number` (the TypeScript type keyword used as a value). At runtime this resolves to `undefined`. **Fix: change to `draws: 0`.**

## Conventions
- Board is a flat `Cell[]` of length 9. Index → grid position: `col = idx % 3`, `row = Math.floor(idx / 3)`.
- Winning lines are the `LINES` constant in `engine.ts` — **do not duplicate** this array elsewhere.
- AI uses Minimax with depth-weighted scoring (`10 - depth` for wins, `depth - 10` for losses). See `.github/instructions/game-engine.instructions.md` for full details.
- All state updates in `useGame` use **functional `setState`** (prev => next) to avoid stale closures.
- `lockRef` in `useGame` guards against concurrent human+AI moves; never call `place()` while `lockRef.current === true`.

## Testing
Write new tests in `src/test/`. Import engine functions directly — they are pure and need no mocks. Use `@testing-library/react` for hook tests. See `src/test/setup.ts` for existing jsdom configuration.
