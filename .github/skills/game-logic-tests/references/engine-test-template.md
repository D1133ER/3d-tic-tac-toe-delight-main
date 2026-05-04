# Engine Test Template

Use this as the starting structure for `src/test/engine.test.ts`. Add or extend test cases based on the specific request.

```typescript
import { describe, it, expect } from "vitest";
import {
  getWinner,
  isDraw,
  availableMoves,
  bestMove,
  other,
  LINES,
  EMPTY_BOARD,
  type Board,
  type Player,
} from "@/game/engine";

// Helper: build a Board from a 9-char string.
// Use "X", "O", or any other char (treated as null) for empty cells.
// Example: board("XOX OX  O") → ["X","O","X",null,"O","X",null,null,"O"]
function board(s: string): Board {
  return s.split("").map((c) => (c === "X" ? "X" : c === "O" ? "O" : null)) as Board;
}

// ---------------------------------------------------------------------------
// getWinner
// ---------------------------------------------------------------------------
describe("getWinner", () => {
  it("returns null for an empty board", () => {
    expect(getWinner([...EMPTY_BOARD])).toBeNull();
  });

  it("returns null for a partial board with no winner", () => {
    expect(getWinner(board("XO       "))).toBeNull();
  });

  it.each(LINES)("detects X winning on line [%i, %i, %i]", (a, b, c) => {
    const b_ = [...EMPTY_BOARD] as Board;
    b_[a] = "X"; b_[b] = "X"; b_[c] = "X";
    const result = getWinner(b_);
    expect(result?.winner).toBe("X");
    expect(result?.line).toEqual([a, b, c]);
  });

  it.each(LINES)("detects O winning on line [%i, %i, %i]", (a, b, c) => {
    const b_ = [...EMPTY_BOARD] as Board;
    b_[a] = "O"; b_[b] = "O"; b_[c] = "O";
    expect(getWinner(b_)?.winner).toBe("O");
  });
});

// ---------------------------------------------------------------------------
// isDraw
// ---------------------------------------------------------------------------
describe("isDraw", () => {
  it("returns false for an empty board", () => {
    expect(isDraw([...EMPTY_BOARD])).toBe(false);
  });

  it("returns false when board is full but there is a winner", () => {
    // X wins top row, rest filled
    expect(isDraw(board("XXXOOXXOO"))).toBe(false);
  });

  it("returns true for a genuine draw (full board, no winner)", () => {
    // XOXOOXXXO — no three-in-a-row for either player
    expect(isDraw(board("XOXOOXXXO"))).toBe(true);
  });

  it("returns false when board is not yet full", () => {
    expect(isDraw(board("XOX O    "))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// availableMoves
// ---------------------------------------------------------------------------
describe("availableMoves", () => {
  it("returns all 9 indices for an empty board", () => {
    expect(availableMoves([...EMPTY_BOARD])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("returns empty array for a full board", () => {
    expect(availableMoves(board("XOXOOXXXO"))).toEqual([]);
  });

  it("returns only empty cell indices", () => {
    const b_ = board("XO  X    ");
    expect(availableMoves(b_)).toEqual([2, 3, 5, 6, 7, 8]);
  });
});

// ---------------------------------------------------------------------------
// bestMove
// ---------------------------------------------------------------------------
describe("bestMove", () => {
  it("returns 4 (center) on an empty board", () => {
    expect(bestMove([...EMPTY_BOARD], "O")).toBe(4);
  });

  it("takes an immediate win over blocking", () => {
    // O can win at index 8 (bottom-right), X threatens elsewhere
    const b_ = board("OOXXX OO ");
    // O at 6,7 → wins at index 5... adjust to a clear immediate-win scenario
    const win = board("OO X X   ");
    // O occupies 0,1 → wins at 2
    expect(bestMove(win, "O")).toBe(2);
  });

  it("blocks opponent immediate win", () => {
    // X occupies 0,1 — O must play 2 to block
    const b_ = board("XX O     ");
    expect(bestMove(b_, "O")).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Minimax property: AI never loses
// ---------------------------------------------------------------------------
describe("minimax property — AI never loses", () => {
  function playOut(b: Board, human: Player, ai: Player): "human" | "ai" | "draw" {
    const win = getWinner(b);
    if (win) return win.winner === ai ? "ai" : "human";
    if (isDraw(b)) return "draw";
    // Alternate turns: human moves randomly from available, AI uses bestMove
    const moves = availableMoves(b);
    // Determine whose turn it is by counting pieces
    const xCount = b.filter((c) => c === "X").length;
    const oCount = b.filter((c) => c === "O").length;
    const currentTurn: Player = xCount === oCount ? "X" : "O";
    const next = [...b] as Board;
    if (currentTurn === ai) {
      next[bestMove(b.slice() as Board, ai)] = ai;
    } else {
      // Human plays the first available move (deterministic worst-case)
      next[moves[0]] = human;
    }
    return playOut(next, human, ai);
  }

  it("AI as O never loses when human plays first available each turn", () => {
    const result = playOut([...EMPTY_BOARD] as Board, "X", "O");
    expect(result).not.toBe("human");
  });

  it("AI as X never loses when human plays first available each turn", () => {
    const result = playOut([...EMPTY_BOARD] as Board, "O", "X");
    expect(result).not.toBe("human");
  });
});
```
