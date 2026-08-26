import { describe, expect, it, vi } from "vitest";
import { availableMoves, bestMove, chooseAIMove, getWinner, isDraw, other, type Board } from "@/game/engine";

describe("engine", () => {
  it("detects horizontal and diagonal winners", () => {
    const rowWin: Board = ["X", "X", "X", null, "O", null, null, null, "O"];
    const diagonalWin: Board = ["X", null, "O", null, "O", "X", "O", null, "X"];

    expect(getWinner(rowWin)).toEqual({ winner: "X", line: [0, 1, 2] });
    expect(getWinner(diagonalWin)).toEqual({ winner: "O", line: [6, 4, 2] });
  });

  it("detects draws only when the board is full without a winner", () => {
    const drawBoard: Board = ["X", "O", "X", "X", "O", "O", "O", "X", "X"];
    const winningBoard: Board = ["X", "X", "X", "O", "O", null, null, null, null];

    expect(isDraw(drawBoard)).toBe(true);
    expect(isDraw(winningBoard)).toBe(false);
  });

  it("lists open cells in board order", () => {
    const board: Board = ["X", null, "O", null, null, null, "X", "O", null];

    expect(availableMoves(board)).toEqual([1, 3, 4, 5, 8]);
  });

  it("swaps players", () => {
    expect(other("X")).toBe("O");
    expect(other("O")).toBe("X");
  });

  it("prefers the center on the opening move", () => {
    const board: Board = Array(9).fill(null);

    expect(bestMove(board, "O")).toBe(4);
  });

  it("chooses winning moves and does not mutate the board", () => {
    const board: Board = ["O", "O", null, "X", "X", null, null, null, null];
    const snapshot = board.slice();

    expect(bestMove(board, "O")).toBe(2);
    expect(board).toEqual(snapshot);
  });

  it("blocks the opponent's immediate win", () => {
    const board: Board = ["X", "X", null, null, "O", null, null, null, null];

    expect(bestMove(board, "O")).toBe(2);
  });

  it("easy AI picks a legal random move", () => {
    const board: Board = ["X", null, "O", null, null, null, "X", "O", null];
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.99);

    const move = chooseAIMove(board, "O", "easy");

    expect([1, 3, 4, 5, 8]).toContain(move);
    randomSpy.mockRestore();
  });

  it("medium AI still handles immediate tactical blocks", () => {
    const board: Board = ["X", "X", null, null, "O", null, null, null, null];

    expect(chooseAIMove(board, "O", "medium")).toBe(2);
  });
});
