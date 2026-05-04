---
name: game-logic-tests
description: "Generate or extend Vitest tests for the 3D Tic-Tac-Toe game engine. Use when writing tests for win detection, draw detection, available moves, minimax AI correctness, or the useGame hook. Produces a complete test file at src/test/engine.test.ts."
argument-hint: "Optional: specific function or scenario to focus on"
---

# Game Logic Tests

## When to Use
- Adding tests for `engine.ts` functions (`getWinner`, `isDraw`, `availableMoves`, `bestMove`)
- Verifying the minimax AI never loses from any reachable board position
- Testing `useGame` hook behaviour (state transitions, score accumulation, AI lock guard)
- Catching regressions after game logic changes

## Procedure

1. **Check existing tests** — read `src/test/` to avoid duplicate coverage.
2. **Generate the test file** — produce or merge into `src/test/engine.test.ts` following the template in [./references/engine-test-template.md](./references/engine-test-template.md).
3. **Run tests** — execute `bun run test` and fix any failures before finishing.
4. **Hook tests (optional)** — if the request targets `useGame`, use `@testing-library/react` `renderHook`; no mocks needed beyond what `src/test/setup.ts` already provides.

## Engine Function Contracts to Test

| Function | Key invariants |
|----------|---------------|
| `getWinner` | Returns `{ winner, line }` for each of the 8 `LINES`; returns `null` for empty or partial boards |
| `isDraw` | `true` only when board is full AND `getWinner` returns `null`; `false` for any empty cell |
| `availableMoves` | Returns indices of all `null` cells; empty array on full board |
| `bestMove` | Returns `4` on empty board; blocks opponent's immediate win; takes own immediate win over blocking |
| Minimax property | AI (`"O"`) never loses from any board state reachable after one human move |

## Conventions
- Import directly from `@/game/engine` — no mocks needed, functions are pure.
- Board literals: use `null` for empty, `"X"` / `"O"` for pieces.
- Helper: build a board from a 9-char string like `"XOX OX  O"` for readability — see template.
- Do **not** duplicate the `LINES` array in tests; import it from the engine.

## Running Tests

```bash
bun run test          # run once
bun run test:watch    # watch mode
```
