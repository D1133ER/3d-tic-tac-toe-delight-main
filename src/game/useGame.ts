import { useCallback, useEffect, useRef, useState } from "react";
import { chooseAIMove, EMPTY_BOARD, getWinner, isDraw, other, type AIDifficulty, type Board, type Player } from "./engine";

export type Mode = "2p" | "ai" | "online";
const STORAGE_KEY = "ttt3d:state:v1";
const DEFAULT_SCORES = { X: 0, O: 0, draws: 0 };
const SERVER_URL = import.meta.env.VITE_MULTIPLAYER_SERVER_URL ?? "http://localhost:8787";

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
  online: {
    connected: boolean;
    busy: boolean;
    roomId: string | null;
    playerId: string | null;
    player: Player | null;
    playersConnected: number;
    error: string | null;
  };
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
  online: {
    connected: false,
    busy: false,
    roomId: null,
    playerId: null,
    player: null,
    playersConnected: 0,
    error: null,
  },
  moveHistory: [],
});

interface RoomAuth {
  roomId: string;
  playerId: string;
  player: Player;
}

interface ServerStatePayload {
  type: "state";
  roomId: string;
  playersConnected: number;
  state: Pick<GameState, "board" | "turn" | "status" | "scores" | "moveHistory">;
}

async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const body = await res.json();
  if (!res.ok) {
    throw new Error(typeof body?.error === "string" ? body.error : "Request failed");
  }
  return body as T;
}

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
  const eventSourceRef = useRef<EventSource | null>(null);

  const closeEventStream = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, []);

  const startEventStream = useCallback((auth: RoomAuth) => {
    closeEventStream();
    const source = new EventSource(`${SERVER_URL}/rooms/${encodeURIComponent(auth.roomId)}/events?playerId=${encodeURIComponent(auth.playerId)}`);
    eventSourceRef.current = source;

    source.onmessage = (event) => {
      const payload = JSON.parse(event.data) as ServerStatePayload;
      if (payload.type !== "state") return;

      setState((prev) => ({
        ...prev,
        board: payload.state.board,
        turn: payload.state.turn,
        status: payload.state.status,
        scores: payload.state.scores,
        moveHistory: payload.state.moveHistory,
        mode: "online",
        online: {
          ...prev.online,
          connected: true,
          busy: false,
          roomId: payload.roomId,
          playerId: auth.playerId,
          player: auth.player,
          playersConnected: payload.playersConnected,
          error: null,
        },
      }));
    };

    source.onerror = () => {
      setState((prev) => ({
        ...prev,
        online: {
          ...prev.online,
          connected: false,
          error: "Connection lost. Rejoin room to continue.",
        },
      }));
      closeEventStream();
    };
  }, [closeEventStream]);

  const sendOnlineAction = useCallback(async (type: "move" | "new_round" | "reset_match", index?: number) => {
    const { roomId, playerId } = state.online;
    if (!roomId || !playerId) return;
    await postJson(`${SERVER_URL}/rooms/${encodeURIComponent(roomId)}/action`, {
      playerId,
      type,
      index,
      startingPlayer: "X",
    });
  }, [state.online]);

  const createOnlineRoom = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      mode: "online",
      online: { ...prev.online, busy: true, error: null },
      board: [...EMPTY_BOARD],
      status: { kind: "playing" },
      turn: "X",
      moveHistory: [],
    }));

    try {
      const auth = await postJson<RoomAuth>(`${SERVER_URL}/rooms/create`, {});
      startEventStream(auth);
    } catch (error) {
      setState((prev) => ({
        ...prev,
        online: {
          ...prev.online,
          busy: false,
          connected: false,
          error: error instanceof Error ? error.message : "Unable to create room",
        },
      }));
    }
  }, [startEventStream]);

  const joinOnlineRoom = useCallback(async (roomCode: string) => {
    const roomId = roomCode.trim().toUpperCase();
    if (!roomId) return;

    setState((prev) => ({
      ...prev,
      mode: "online",
      online: { ...prev.online, busy: true, error: null },
      board: [...EMPTY_BOARD],
      status: { kind: "playing" },
      turn: "X",
      moveHistory: [],
    }));

    try {
      const auth = await postJson<RoomAuth>(`${SERVER_URL}/rooms/${encodeURIComponent(roomId)}/join`, {});
      startEventStream(auth);
    } catch (error) {
      setState((prev) => ({
        ...prev,
        online: {
          ...prev.online,
          busy: false,
          connected: false,
          error: error instanceof Error ? error.message : "Unable to join room",
        },
      }));
    }
  }, [startEventStream]);

  const leaveOnlineRoom = useCallback(async () => {
    const { roomId, playerId } = state.online;
    closeEventStream();

    if (roomId && playerId) {
      try {
        await postJson(`${SERVER_URL}/rooms/${encodeURIComponent(roomId)}/leave`, { playerId });
      } catch {
        // Intentionally ignore leave errors during local cleanup.
      }
    }

    setState((prev) => initial("2p", "O", prev.aiDifficulty));
  }, [closeEventStream, state.online]);

  const place = useCallback((idx: number) => {
    setState((prev) => applyMove(prev, idx, prev.turn, performance.now()));
  }, []);

  const tryPlace = useCallback((idx: number) => {
    if (state.mode === "online") {
      if (!state.online.connected || !state.online.player) return;
      if (state.status.kind !== "playing") return;
      if (state.turn !== state.online.player) return;
      if (state.board[idx]) return;
      void sendOnlineAction("move", idx).catch((error) => {
        setState((prev) => ({
          ...prev,
          online: {
            ...prev.online,
            error: error instanceof Error ? error.message : "Move failed",
          },
        }));
      });
      return;
    }

    if (lockRef.current) return;
    if (state.status.kind !== "playing") return;
    if (state.board[idx]) return;
    if (state.mode === "ai" && state.turn === state.aiPlayer) return;
    place(idx);
  }, [place, sendOnlineAction, state]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const payload = {
      mode: state.mode === "online" ? "2p" : state.mode,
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
    if (state.mode === "online") {
      void sendOnlineAction("new_round").catch((error) => {
        setState((prev) => ({
          ...prev,
          online: {
            ...prev.online,
            error: error instanceof Error ? error.message : "New round failed",
          },
        }));
      });
      return;
    }

    setState((prev) => ({
      ...prev,
      board: [...EMPTY_BOARD],
      turn: startingPlayer,
      status: { kind: "playing" },
      moveHistory: [],
    }));
  }, [sendOnlineAction, state.mode]);

  const resetMatch = useCallback(() => {
    if (state.mode === "online") {
      void sendOnlineAction("reset_match").catch((error) => {
        setState((prev) => ({
          ...prev,
          online: {
            ...prev.online,
            error: error instanceof Error ? error.message : "Reset failed",
          },
        }));
      });
      return;
    }

    setState((prev) => ({ ...initial(prev.mode, prev.aiPlayer, prev.aiDifficulty) }));
  }, [sendOnlineAction, state.mode]);

  const setMode = useCallback((mode: Mode) => {
    if (mode !== "online" && state.mode === "online") {
      closeEventStream();
    }

    if (mode === "online") {
      setState((prev) => ({
        ...prev,
        mode,
        board: [...EMPTY_BOARD],
        status: { kind: "playing" },
        turn: "X",
        moveHistory: [],
        online: {
          connected: false,
          busy: false,
          roomId: null,
          playerId: null,
          player: null,
          playersConnected: 0,
          error: null,
        },
      }));
      return;
    }

    setState((prev) => initial(mode, "O", prev.aiDifficulty));
  }, [closeEventStream, state.mode]);

  const setAiPlayer = useCallback((p: Player) => {
    setState((prev) => ({ ...initial(prev.mode, p, prev.aiDifficulty) }));
  }, []);

  const setAiDifficulty = useCallback((difficulty: AIDifficulty) => {
    setState((prev) => ({ ...initial(prev.mode, prev.aiPlayer, difficulty) }));
  }, []);

  useEffect(() => {
    return () => {
      closeEventStream();
    };
  }, [closeEventStream]);

  return {
    state,
    tryPlace,
    newRound,
    resetMatch,
    setMode,
    setAiPlayer,
    setAiDifficulty,
    createOnlineRoom,
    joinOnlineRoom,
    leaveOnlineRoom,
  };
}
