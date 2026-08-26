import { useCallback, useEffect, useRef, useState } from "react";
import { chooseAIMove, EMPTY_BOARD, getWinner, isDraw, other, type AIDifficulty, type Board, type Player } from "./engine";

export type Mode = "2p" | "ai";
const STORAGE_KEY = "ttt3d:state:v1";
const DEFAULT_SCORES = { X: 0, O: 0, draws: 0 };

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
  aiDifficulty: AIDifficulty;
  moveHistory: { index: number; player: Player; ts: number }[];
}

type MoveEntry = GameState["moveHistory"][number];

function loadPersistedState(): Partial<Pick<GameState, "mode" | "aiPlayer" | "aiDifficulty" | "scores">> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Pick<GameState, "mode" | "aiPlayer" | "aiDifficulty" | "scores">>;
    return {
      mode: parsed.mode === "2p" || parsed.mode === "ai" ? parsed.mode : undefined,
      aiPlayer: parsed.aiPlayer === "X" || parsed.aiPlayer === "O" ? parsed.aiPlayer : undefined,
      aiDifficulty:
        parsed.aiDifficulty === "easy" || parsed.aiDifficulty === "medium" || parsed.aiDifficulty === "hard"
          ? parsed.aiDifficulty
          : undefined,
      scores:
        parsed.scores &&
        typeof parsed.scores.X === "number" &&
        typeof parsed.scores.O === "number" &&
        typeof parsed.scores.draws === "number"
          ? parsed.scores
          : undefined,
    };
  } catch {
    return {};
  }
}

const initial = (
  mode: Mode = "ai",
  aiPlayer: Player = "O",
  aiDifficulty: AIDifficulty = "hard",
  scores: GameState["scores"] = DEFAULT_SCORES
): GameState => ({
  board: [...EMPTY_BOARD],
  turn: "X",
  status: { kind: "playing" },
  scores: { ...scores },
  mode,
  aiPlayer,
  aiDifficulty,
  moveHistory: [],
});

function applyMove(prev: GameState, index: number, player: Player, ts: number): GameState {
  if (prev.status.kind !== "playing") return prev;
  if (prev.turn !== player) return prev;
  if (prev.board[index]) return prev;

  const board = prev.board.slice();
  board[index] = player;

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

  const move: MoveEntry = { index, player, ts };

  return {
    ...prev,
    board,
    turn: status.kind === "playing" ? other(player) : player,
    status,
    scores,
    moveHistory: [...prev.moveHistory, move],
  };
}

export function useGame() {
  const [state, setState] = useState<GameState>(() => {
    const persisted = loadPersistedState();
    return initial(
      persisted.mode ?? "ai",
      persisted.aiPlayer ?? "O",
      persisted.aiDifficulty ?? "hard",
      persisted.scores ?? DEFAULT_SCORES
    );
  });
  const lockRef = useRef(false);

  const place = useCallback((idx: number) => {
    setState((prev) => applyMove(prev, idx, prev.turn, performance.now()));
  }, []);

  const tryPlace = useCallback((idx: number) => {
    if (lockRef.current) return;
    if (state.status.kind !== "playing") return;
    if (state.board[idx]) return;
    if (state.mode === "ai" && state.turn === state.aiPlayer) return;
    place(idx);
  }, [place, state]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const payload = {
      mode: state.mode,
      aiPlayer: state.aiPlayer,
      aiDifficulty: state.aiDifficulty,
      scores: state.scores,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [state.mode, state.aiPlayer, state.aiDifficulty, state.scores]);

  // AI move
  useEffect(() => {
    if (state.mode !== "ai") return;
    if (state.status.kind !== "playing") return;
    if (state.turn !== state.aiPlayer) return;
    lockRef.current = true;
    const t = setTimeout(() => {
      setState((prev) => {
        if (prev.status.kind !== "playing" || prev.turn !== prev.aiPlayer) return prev;
        const move = chooseAIMove(prev.board.slice(), prev.aiPlayer, prev.aiDifficulty);
        if (move < 0) return prev;
        return applyMove(prev, move, prev.aiPlayer, performance.now());
      });
      lockRef.current = false;
    }, 550);
    return () => { clearTimeout(t); lockRef.current = false; };
  }, [state.turn, state.status, state.mode, state.aiPlayer, state.aiDifficulty]);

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
    setState((prev) => ({ ...initial(prev.mode, prev.aiPlayer, prev.aiDifficulty) }));
  }, []);

  const setMode = useCallback((mode: Mode) => {
    setState((prev) => initial(mode, "O", prev.aiDifficulty));
  }, []);

  const setAiPlayer = useCallback((p: Player) => {
    setState((prev) => ({ ...initial(prev.mode, p, prev.aiDifficulty) }));
  }, []);

  const setAiDifficulty = useCallback((difficulty: AIDifficulty) => {
    setState((prev) => ({ ...initial(prev.mode, prev.aiPlayer, difficulty) }));
  }, []);

  return { state, tryPlace, newRound, resetMatch, setMode, setAiPlayer, setAiDifficulty };
}
