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
  onNewRound: () => void;
  onReset: () => void;
}

export default function HUD({ state, onMode, onAiSide, onAiDifficulty, onNewRound, onReset }: HUDProps) {
  const { mode, aiPlayer, aiDifficulty, turn, status, scores } = state;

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
          <div className="glass rounded-full p-1 flex items-center text-sm font-medium">
            <button
              onClick={() => onMode("2p")}
              className={cn(
                "px-4 py-1.5 rounded-full transition-all",
                mode === "2p" ? "bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.6)]" : "text-foreground/70 hover:text-foreground"
              )}
            >
              2 Player
            </button>
            <button
              onClick={() => onMode("ai")}
              className={cn(
                "px-4 py-1.5 rounded-full transition-all",
                mode === "ai" ? "bg-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.6)]" : "text-foreground/70 hover:text-foreground"
              )}
            >
              Vs AI
            </button>
          </div>
        </div>
      </div>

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
