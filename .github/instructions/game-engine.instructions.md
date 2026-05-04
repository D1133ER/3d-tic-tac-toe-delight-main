---
description: "Use when editing game logic, AI algorithm, win detection, state management, or writing tests for the game engine. Covers engine conventions, minimax rules, state update patterns, and known correctness pitfalls."
applyTo: "src/game/**"
---

# Game Engine Conventions

## Data Model

```ts
type Player = "X" | "O";
type Cell   = Player | null;
type Board  = Cell[];           // always length 9
```

- Board index → grid: `col = idx % 3`, `row = Math.floor(idx / 3)`
- Index 4 = center. Corners: 0, 2, 6, 8. Edges: 1, 3, 5, 7.
- `EMPTY_BOARD` is a frozen constant — always spread it: `[...EMPTY_BOARD]`, never mutate it.
- `LINES` in `engine.ts` is the **single source of truth** for the 8 winning combinations. Never re-declare these elsewhere.

## Win Detection (`getWinner`)

Returns `{ winner: Player; line: readonly [number, number, number] }` or `null`.
The `line` is used by `Scene.tsx` to highlight winning cells and draw the win beam — always return it.
`isDraw` must only be called after `getWinner` returns `null` (draw = full board + no winner).

## Minimax Algorithm

Scoring convention (do not change):
- AI wins in `depth` plies → score = `10 - depth` (prefer faster wins)
- AI loses in `depth` plies → score = `depth - 10` (prefer slower losses)
- Draw → score = `0`

`bestMove` mutates a **copy** of the board during search — pass `board.slice()` from callers, never the live board reference.

First-move optimisation: `bestMove` returns `4` (center) immediately when all 9 cells are empty. Do not remove this.

## `useGame` State Updates

- Always use **functional `setState((prev) => next)`** — never read state directly inside async callbacks or `useEffect`.
- `lockRef.current = true` during AI thinking; reset it in both the `setTimeout` callback and the cleanup function.
- Score mutation pattern: `const scores = { ...prev.scores }; scores[winner] += 1;` — do not spread + assign in one step (keeps diff clear).
- After a win or draw, `turn` is intentionally left at the current player (not toggled) — this preserves who went last for display purposes. `newRound` sets the starting player explicitly.

## Known Bug to Fix

In `useGame.ts`, the `initial()` function contains:
```ts
scores: { X: 0, O: 0, draws: number },  // ❌ 'number' is the TS type, not a value
```
Correct form:
```ts
scores: { X: 0, O: 0, draws: 0 },       // ✅
```

## Testing Game Logic

Engine functions are pure — test them without React mounts or mocks:

```ts
import { getWinner, isDraw, bestMove, availableMoves, LINES } from "@/game/engine";

// Pattern: build a board state, assert outcome
const board = ["X","O","X", "O","X","O", null,null,"X"];
expect(getWinner(board)?.winner).toBe("X");
```

Test cases to cover:
- `getWinner`: each of the 8 winning lines for both players; returns `null` on partial board
- `isDraw`: full board with no winner; partial board (should return false)
- `bestMove`: blocks an immediate opponent win; takes an immediate win over blocking
- `minimax`: AI never loses from any board position (property test over all terminal paths)

Run with: `bun run test`

## Adding New Modes / Rules

If you extend `Mode` (e.g. "hard", "easy" AI difficulty):
1. Add the variant to `Mode` in `useGame.ts`
2. Pass difficulty into `bestMove` (e.g. limit search depth for "easy")
3. Update `initial()` to accept the new parameter
4. Do **not** change `engine.ts` function signatures — keep the engine mode-agnostic
