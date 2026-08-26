import { Suspense, lazy, useMemo } from "react";
import HUD from "@/components/HUD";
import { useGame } from "@/game/useGame";

const Scene = lazy(() => import("@/three/Scene"));

const Index = () => {
  const {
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
  } = useGame();

  const lastMoveTs = useMemo(() => {
    return state.moveHistory.length ? state.moveHistory[state.moveHistory.length - 1].ts : 0;
  }, [state.moveHistory]);

  const canPlay = (idx: number) => {
    if (state.status.kind !== "playing") return false;
    if (state.board[idx]) return false;
    if (state.mode === "ai" && state.turn === state.aiPlayer) return false;
    if (state.mode === "online") {
      if (!state.online.connected || !state.online.player) return false;
      if (state.turn !== state.online.player) return false;
    }
    return true;
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <div className="absolute inset-0">
        <Suspense fallback={<div className="flex h-full w-full items-center justify-center text-muted-foreground">Loading 3D scene…</div>}>
          <Scene
            board={state.board}
            status={state.status}
            turn={state.turn}
            canPlay={canPlay}
            onPlay={tryPlace}
            lastMoveTs={lastMoveTs}
          />
        </Suspense>
      </div>

      <HUD
        state={state}
        onMode={setMode}
        onAiSide={setAiPlayer}
        onAiDifficulty={setAiDifficulty}
        onCreateRoom={createOnlineRoom}
        onJoinRoom={joinOnlineRoom}
        onLeaveRoom={leaveOnlineRoom}
        onNewRound={() => newRound("X")}
        onReset={resetMatch}
      />
    </main>
  );
};

export default Index;
