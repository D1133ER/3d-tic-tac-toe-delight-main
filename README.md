# 3D Tic-Tac-Toe Delight

A 3D-styled Tic-Tac-Toe game built with React, TypeScript, and React Three Fiber.

## Tech Stack

- React 19 + TypeScript
- Vite
- React Three Fiber + Three.js
- Tailwind CSS + Radix UI primitives
- Framer Motion
- Vitest + Testing Library

## Getting Started

### Prerequisites

- Node.js 20+ recommended
- npm (project currently includes package-lock.json)

### Install

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

Default local URL:

- http://localhost:8080/

## Scripts

- `npm run dev` - Start Vite development server
- `npm run build` - Build production bundle
- `npm run build:dev` - Build in development mode
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint
- `npm run test` - Run tests once with Vitest
- `npm run test:watch` - Run Vitest in watch mode

## Project Structure

```text
src/
  components/
    HUD.tsx            # Overlay controls and scoreboard
  game/
    engine.ts          # Pure game logic (winner, draw, minimax AI)
    useGame.ts         # React state hook and move flow
  pages/
    Index.tsx          # Wires game state to scene and HUD
  three/
    Scene.tsx          # 3D board rendering and interactions
    SceneEffects.tsx   # Post-processing and scene polish
  test/
    engine.test.ts     # Game engine unit tests
    useGame.test.tsx   # Hook behavior tests
```

## Gameplay Architecture

- `engine.ts` is framework-agnostic and contains pure functions:
  - Win/draw detection
  - Legal move generation
  - Minimax AI move selection
- `useGame.ts` owns React state, turn management, score tracking, and AI timing.
- `Scene.tsx` is display-first and receives state via props.

## Testing

Run all tests:

```bash
npm run test
```

Watch mode:

```bash
npm run test:watch
```

## Build Notes

- Vite config is compatible with native config loading and uses `import.meta.dirname` in path resolution.

## License

No license file is currently defined in this repository.
