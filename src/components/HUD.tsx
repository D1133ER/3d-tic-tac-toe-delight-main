import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GameState, Mode } from "@/game/useGame";
import type { AIDifficulty, Player } from "@/game/engine";

interface HUDProps {
  state: GameState;
  onMode: (m: Mode) => void;
  onAiSide: (p: Player) => void;
  onAiDifficulty: (difficulty: AIDifficulty) => void;
  onCreateRoom: () => void;
  onJoinRoom: (roomCode: string) => void;
  onLeaveRoom: () => void;
  onNewRound: () => void;
  onReset: () => void;
}

export default function HUD({
  state,
  onMode,
  onAiSide,
  onAiDifficulty,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onNewRound,
  onReset,
}: HUDProps) {
  const { mode, aiPlayer, aiDifficulty, turn, status, scores, online } = state;
  const [roomCode, setRoomCode] = useState("");

  return (
    <>
      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 p-4 sm:p-6">
        <div className="pointer-events-auto">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            <span className="neon-text-x">TIC</span>
            <span className="text-foreground/80"> · </span>
            <span className="neon-text-o">TAC</span>
            <span className="text-foreground/80"> · </span>
            <span className="neon-text-x">TOE</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground font-medium">Neon Arcade · 3D</p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="glass rounded-full p-1 flex flex-wrap items-center justify-end text-xs sm:text-sm font-medium">
            <button
              onClick={() => onMode("2p")}
              className={cn(
                "px-3 sm:px-4 py-1.5 rounded-full transition-all",
                mode === "2p" ? "bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.6)]" : "text-foreground/70 hover:text-foreground"
              )}
            >
              2 Player
            </button>
            <button
              onClick={() => onMode("ai")}
              className={cn(
                "px-3 sm:px-4 py-1.5 rounded-full transition-all",
                mode === "ai" ? "bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.6)]" : "text-foreground/70 hover:text-foreground"
              )}
            >
              Vs AI
            </button>
            <button
              onClick={() => onMode("online")}
              className={cn(
                "px-3 sm:px-4 py-1.5 rounded-full transition-all flex items-center gap-1",
                mode === "online" ? "bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.6)]" : "text-foreground/70 hover:text-foreground"
              )}
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Online
            </button>
          </div>
        </div>
      </div>

      {mode !== "online" && (
        <div className="pointer-events-none absolute right-4 top-20 sm:top-24 z-10">
          <button
            onClick={() => onMode("online")}
            className="pointer-events-auto glass rounded-full px-3 py-1.5 text-xs sm:text-sm font-medium text-foreground/90 hover:text-foreground border border-emerald-400/40"
          >
            Try Online Multiplayer
          </button>
        </div>
      )}

      {/* AI side toggle */}
      {mode === "ai" && (
        <div className="pointer-events-none absolute left-1/2 top-20 sm:top-24 z-10 -translate-x-1/2">
          <div className="pointer-events-auto flex flex-col items-center gap-2 sm:flex-row sm:items-stretch">
            <div className="glass rounded-full px-1 py-1 flex items-center gap-1 text-xs font-medium">
              <span className="px-3 text-muted-foreground">AI plays</span>
              <button
                onClick={() => onAiSide("X")}
                className={cn("px-3 py-1 rounded-full transition", aiPlayer === "X" ? "bg-primary/30 neon-text-x" : "text-foreground/60")}
              >X</button>
              <button
                onClick={() => onAiSide("O")}
                className={cn("px-3 py-1 rounded-full transition", aiPlayer === "O" ? "bg-secondary/30 neon-text-o" : "text-foreground/60")}
              >O</button>
            </div>

            <div className="glass rounded-full px-1 py-1 flex items-center gap-1 text-xs font-medium">
              <span className="px-3 text-muted-foreground">Difficulty</span>
              <button
                onClick={() => onAiDifficulty("easy")}
                className={cn("px-3 py-1 rounded-full transition", aiDifficulty === "easy" ? "bg-primary/25 text-foreground" : "text-foreground/60")}
              >Easy</button>
              <button
                onClick={() => onAiDifficulty("medium")}
                className={cn("px-3 py-1 rounded-full transition", aiDifficulty === "medium" ? "bg-primary/25 text-foreground" : "text-foreground/60")}
              >Medium</button>
              <button
                onClick={() => onAiDifficulty("hard")}
                className={cn("px-3 py-1 rounded-full transition", aiDifficulty === "hard" ? "bg-primary/25 text-foreground" : "text-foreground/60")}
              >Hard</button>
            </div>
          </div>
        </div>
      )}

      {mode === "online" && (
        <div className="pointer-events-none absolute left-1/2 top-20 sm:top-24 z-10 -translate-x-1/2">
          <div className="pointer-events-auto rounded-2xl p-3 sm:p-4 min-w-[320px] sm:min-w-[520px] border border-primary/35 bg-[#111633]/95 shadow-[0_16px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl">
            <p className="text-xs uppercase tracking-[0.16em] text-foreground/90 font-semibold">Online multiplayer</p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button
                onClick={onCreateRoom}
                disabled={online.busy}
                className="bg-indigo-500/35 hover:bg-indigo-500/50 border border-indigo-300/40 text-foreground disabled:opacity-60"
                variant="secondary"
              >
                Create room
              </Button>

              <input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="Room code"
                className="h-9 min-w-[150px] rounded-md border border-primary/40 bg-black/30 px-3 text-sm text-foreground placeholder:text-foreground/50 outline-none focus:border-primary/80"
                maxLength={8}
              />

              <Button
                onClick={() => onJoinRoom(roomCode)}
                disabled={online.busy || !roomCode.trim()}
                variant="secondary"
                className="bg-emerald-500/30 hover:bg-emerald-500/45 border border-emerald-300/35 text-foreground disabled:opacity-60"
              >
                Join room
              </Button>

              {online.roomId && (
                <Button onClick={onLeaveRoom} variant="ghost" className="text-foreground/80 hover:text-foreground border border-foreground/20">
                  Leave
                </Button>
              )}
            </div>

            <div className="mt-2 text-xs text-foreground/80 flex flex-wrap items-center gap-x-3 gap-y-1">
              {online.roomId ? <span>Room: <span className="text-foreground font-semibold tracking-wide">{online.roomId}</span></span> : <span>No room connected</span>}
              {online.player && <span>You are {online.player}</span>}
              <span>Players connected: {online.playersConnected}</span>
            </div>

            {online.error && <p className="mt-2 text-xs text-red-300">{online.error}</p>}
          </div>
        </div>
      )}

      {/* Bottom HUD */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 p-4 sm:p-6">
        <AnimatePresence mode="wait">
          {status.kind === "playing" ? (
            <motion.div
              key={`turn-${turn}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-sm sm:text-base font-medium"
            >
              <span className="text-muted-foreground">Turn · </span>
              <span className={turn === "X" ? "neon-text-x font-bold" : "neon-text-o font-bold"}>{turn}</span>
              {mode === "ai" && turn === aiPlayer && (
                <span className="ml-2 text-muted-foreground italic">thinking…</span>
              )}
              {mode === "online" && online.player && turn === online.player && (
                <span className="ml-2 text-muted-foreground italic">your move</span>
              )}
            </motion.div>
          ) : (
            <motion.div
              key={`status-${status.kind}`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="font-display text-2xl sm:text-3xl font-bold"
            >
              {status.kind === "win" ? (
                <span className={status.winner === "X" ? "neon-text-x" : "neon-text-o"}>
                  {status.winner} WINS
                </span>
              ) : (
                <span className="text-foreground/80">DRAW</span>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="pointer-events-auto glass rounded-2xl px-4 sm:px-6 py-3 flex items-center gap-4 sm:gap-8">
          <ScoreCell label="X" value={scores.X} className="neon-text-x" />
          <Divider />
          <ScoreCell label="Draws" value={scores.draws} small />
          <Divider />
          <ScoreCell label="O" value={scores.O} className="neon-text-o" />
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={onNewRound}
            className="bg-primary/20 hover:bg-primary/30 text-foreground border border-primary/40 backdrop-blur"
          >
            New round
          </Button>
          <Button
            variant="ghost"
            onClick={onReset}
            className="text-muted-foreground hover:text-foreground"
          >
            Reset match
          </Button>
        </div>
      </div>
    </>
  );
}

function ScoreCell({ label, value, className, small }: { label: string; value: number; className?: string; small?: boolean }) {
  return (
    <div className="flex flex-col items-center min-w-[44px]">
      <span className={cn("font-display font-bold", small ? "text-lg" : "text-2xl", className)}>{value}</span>
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
    </div>
  );
}

function Divider() {
  return <div className="h-8 w-px bg-border/60" />;
}
