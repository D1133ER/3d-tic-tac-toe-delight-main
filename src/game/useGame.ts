import { useCallback, useEffect, useRef, useState } from "react";
import { bestMove, EMPTY_BOARD, getWinner, isDraw, type Board, type Player } from "./engine";

export type Mode = "2p" | "ai";
export type Status =
  | { kind: "playing" }
  | { kind: "win"; winner: Player; line: readonly [number, number, number] }
  | { kind: "draw" };

export interface GameState {
  board: Board;
  turn: Player;
  status: Status;
  scores: { X: number; O: number; draws: number };
  mode: Mode;
  aiPlayer: Player; // which side the AI plays in "ai" mode
  moveHistory: { index: number; player: Player; ts: number }[];
}

const initial = (mode: Mode = "ai", aiPlayer: Player = "O"): GameState => ({
  board: [...EMPTY_BOARD],
  turn: "X",
  status: { kind: "playing" },
  scores: { X: 0, O: 0, draws: 0 },
  mode,
  aiPlayer,
  moveHistory: [],
});

export function useGame() {
  const [state, setState] = useState<GameState>(() => initial());
  const lockRef = useRef(false);

  const place = useCallback((idx: number) => {
    setState((prev) => {
      if (prev.status.kind !== "playing") return prev;
      if (prev.board[idx]) return prev;
      const board = prev.board.slice();
      board[idx] = prev.turn;
      const win = getWinner(board);
      const draw = !win && isDraw(board);
      const scores = { ...prev.scores };
      let status: Status = { kind: "playing" };
      if (win) {
        status = { kind: "win", winner: win.winner, line: win.line };
        scores[win.winner] += 1;
      } else if (draw) {
        status = { kind: "draw" };
        scores.draws += 1;
      }
      return {
        ...prev,
        board,
        turn: win || draw ? prev.turn : (prev.turn === "X" ? "O" : "X"),
        status,
        scores,
        moveHistory: [...prev.moveHistory, { index: idx, player: prev.turn, ts: performance.now() }],
      };
    });
  }, []);

  const tryPlace = useCallback((idx: number) => {
    if (lockRef.current) return;
    if (state.status.kind !== "playing") return;
    if (state.board[idx]) return;
    if (state.mode === "ai" && state.turn === state.aiPlayer) return;
    place(idx);
  }, [place, state]);

  // AI move
  useEffect(() => {
    if (state.mode !== "ai") return;
    if (state.status.kind !== "playing") return;
    if (state.turn !== state.aiPlayer) return;
    lockRef.current = true;
    const t = setTimeout(() => {
      setState((prev) => {
        if (prev.status.kind !== "playing" || prev.turn !== prev.aiPlayer) return prev;
        const move = bestMove(prev.board.slice(), prev.aiPlayer);
        if (move < 0) return prev;
        const board = prev.board.slice();
        board[move] = prev.aiPlayer;
        const win = getWinner(board);
        const draw = !win && isDraw(board);
        const scores = { ...prev.scores };
        let status: Status = { kind: "playing" };
        if (win) { status = { kind: "win", winner: win.winner, line: win.line }; scores[win.winner] += 1; }
        else if (draw) { status = { kind: "draw" }; scores.draws += 1; }
        return {
          ...prev,
          board,
          turn: win || draw ? prev.turn : (prev.turn === "X" ? "O" : "X"),
          status,
          scores,
          moveHistory: [...prev.moveHistory, { index: move, player: prev.aiPlayer, ts: performance.now() }],
        };
      });
      lockRef.current = false;
    }, 550);
    return () => { clearTimeout(t); lockRef.current = false; };
  }, [state.turn, state.status, state.mode, state.aiPlayer]);

  const newRound = useCallback((startingPlayer: Player = "X") => {
    setState((prev) => ({
      ...prev,
      board: [...EMPTY_BOARD],
      turn: startingPlayer,
      status: { kind: "playing" },
      moveHistory: [],
    }));
  }, []);

  const resetMatch = useCallback(() => {
    setState((prev) => ({ ...initial(prev.mode, prev.aiPlayer) }));
  }, []);

  const setMode = useCallback((mode: Mode) => {
    setState(() => initial(mode, "O"));
  }, []);

  const setAiPlayer = useCallback((p: Player) => {
    setState((prev) => ({ ...initial(prev.mode, p) }));
  }, []);

  return { state, tryPlace, newRound, resetMatch, setMode, setAiPlayer };
}
