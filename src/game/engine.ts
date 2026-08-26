export type Player = "X" | "O";
export type Cell = Player | null;
export type Board = Cell[];
export type AIDifficulty = "easy" | "medium" | "hard";

export const EMPTY_BOARD: Board = Array(9).fill(null);

export const LINES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [6, 4, 2],
];

export function getWinner(board: Board): { winner: Player; line: readonly [number, number, number] } | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as Player, line };
    }
  }
  return null;
}

export function isDraw(board: Board): boolean {
  return !getWinner(board) && board.every((c) => c !== null);
}

export function availableMoves(board: Board): number[] {
  const moves: number[] = [];
  for (let i = 0; i < 9; i++) if (!board[i]) moves.push(i);
  return moves;
}

export function other(p: Player): Player {
  return p === "X" ? "O" : "X";
}

// Minimax with depth weighting — prefers faster wins / slower losses
function minimax(board: Board, current: Player, ai: Player, depth: number, maxDepth?: number): number {
  const win = getWinner(board);
  if (win) return win.winner === ai ? 10 - depth : depth - 10;
  if (isDraw(board)) return 0;
  if (typeof maxDepth === "number" && depth >= maxDepth) return 0;

  const isMax = current === ai;
  let best = isMax ? -Infinity : Infinity;

  for (const move of availableMoves(board)) {
    board[move] = current;
    const score = minimax(board, other(current), ai, depth + 1, maxDepth);
    board[move] = null;
    best = isMax ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

function bestMoveWithDepth(board: Board, ai: Player, maxDepth?: number): number {
  let bestScore = -Infinity;
  let move = -1;
  const moves = availableMoves(board);
  if (moves.length === 9) return 4;
  for (const m of moves) {
    board[m] = ai;
    const score = minimax(board, other(ai), ai, 1, maxDepth);
    board[m] = null;
    if (score > bestScore) {
      bestScore = score;
      move = m;
    }
  }
  return move;
}

export function bestMove(board: Board, ai: Player): number {
  return bestMoveWithDepth(board, ai);
}

export function chooseAIMove(board: Board, ai: Player, difficulty: AIDifficulty): number {
  const moves = availableMoves(board);
  if (!moves.length) return -1;

  if (difficulty === "easy") {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (difficulty === "medium") {
    // Depth-limited minimax gives the AI room for tactical mistakes.
    return bestMoveWithDepth(board, ai, 3);
  }

  return bestMove(board, ai);
}
