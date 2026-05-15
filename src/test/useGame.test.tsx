import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useGame } from "@/game/useGame";

type GameHook = ReturnType<typeof useGame>;

function playMoves(result: { current: GameHook }, moves: number[]) {
  for (const move of moves) {
    act(() => {
      result.current.tryPlace(move);
    });
  }
}

describe("useGame", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with a playable board and zeroed scores", () => {
    const { result } = renderHook(() => useGame());

    expect(result.current.state.board).toEqual(Array(9).fill(null));
    expect(result.current.state.turn).toBe("X");
    expect(result.current.state.status).toEqual({ kind: "playing" });
    expect(result.current.state.scores).toEqual({ X: 0, O: 0, draws: 0 });
    expect(result.current.state.mode).toBe("ai");
    expect(result.current.state.aiPlayer).toBe("O");
    expect(result.current.state.moveHistory).toEqual([]);
  });

  it("applies valid human moves and records move history", () => {
    const { result } = renderHook(() => useGame());

    act(() => {
      result.current.setMode("2p");
    });

    act(() => {
      result.current.tryPlace(0);
    });

    expect(result.current.state.board[0]).toBe("X");
    expect(result.current.state.turn).toBe("O");
    expect(result.current.state.moveHistory).toHaveLength(1);
    expect(result.current.state.moveHistory[0].player).toBe("X");
    expect(result.current.state.moveHistory[0].index).toBe(0);
  });

  it("rejects moves into occupied cells", () => {
    const { result } = renderHook(() => useGame());

    act(() => {
      result.current.setMode("2p");
    });

    act(() => {
      result.current.tryPlace(0);
    });

    act(() => {
      result.current.tryPlace(0);
    });

    expect(result.current.state.board.filter(Boolean)).toHaveLength(1);
    expect(result.current.state.moveHistory).toHaveLength(1);
    expect(result.current.state.turn).toBe("O");
  });

  it("preserves scores across rounds", () => {
    const { result } = renderHook(() => useGame());

    act(() => {
      result.current.setMode("2p");
    });

    playMoves(result, [0, 3, 1, 4, 2]);

    expect(result.current.state.status).toEqual({ kind: "win", winner: "X", line: [0, 1, 2] });
    expect(result.current.state.scores).toEqual({ X: 1, O: 0, draws: 0 });

    act(() => {
      result.current.newRound("O");
    });

    expect(result.current.state.board).toEqual(Array(9).fill(null));
    expect(result.current.state.turn).toBe("O");
    expect(result.current.state.status).toEqual({ kind: "playing" });
    expect(result.current.state.scores).toEqual({ X: 1, O: 0, draws: 0 });
    expect(result.current.state.moveHistory).toEqual([]);
  });

  it("clears scores on resetMatch", () => {
    const { result } = renderHook(() => useGame());

    act(() => {
      result.current.setMode("2p");
    });

    playMoves(result, [0, 3, 1, 4, 2]);

    act(() => {
      result.current.resetMatch();
    });

    expect(result.current.state.board).toEqual(Array(9).fill(null));
    expect(result.current.state.turn).toBe("X");
    expect(result.current.state.status).toEqual({ kind: "playing" });
    expect(result.current.state.scores).toEqual({ X: 0, O: 0, draws: 0 });
    expect(result.current.state.mode).toBe("2p");
    expect(result.current.state.moveHistory).toEqual([]);
  });

  it("increments the draw score when a round ends without a winner", () => {
    const { result } = renderHook(() => useGame());

    act(() => {
      result.current.setMode("2p");
    });

    playMoves(result, [0, 1, 2, 4, 3, 5, 7, 6, 8]);

    expect(result.current.state.status).toEqual({ kind: "draw" });
    expect(result.current.state.scores).toEqual({ X: 0, O: 0, draws: 1 });
    expect(typeof result.current.state.scores.draws).toBe("number");
  });

  it("locks human input while the AI move is pending and plays after the timer", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useGame());

    act(() => {
      result.current.tryPlace(0);
    });

    expect(result.current.state.board[0]).toBe("X");
    expect(result.current.state.turn).toBe("O");
    expect(result.current.state.moveHistory).toHaveLength(1);

    act(() => {
      result.current.tryPlace(1);
    });

    expect(result.current.state.board[1]).toBeNull();
    expect(result.current.state.moveHistory).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(549);
    });

    expect(result.current.state.board.filter(Boolean)).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(result.current.state.board[4]).toBe("O");
    expect(result.current.state.turn).toBe("X");
    expect(result.current.state.moveHistory).toHaveLength(2);
    expect(result.current.state.moveHistory[1].player).toBe("O");
  });
});
