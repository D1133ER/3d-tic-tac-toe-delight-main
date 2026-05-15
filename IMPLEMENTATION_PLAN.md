# 3D Tic-Tac-Toe Delight Implementation Plan

## Goal

Strengthen the project in the highest-value order:

1. Restore a clean engineering baseline.
2. Add real verification around game behavior.
3. Reduce maintenance and bundle cost from unused scaffold.
4. Improve delivery quality without changing the core game feel.

This plan is based on the current repository state as observed on 2026-05-15.

## Current Baseline

- `npm run test`: passes, but only with a placeholder test.
- `npm run build`: passes.
- `npm run lint`: fails.
- Main production JS bundle is large for a small game.

Primary issues currently visible:

- Lint errors in active scene code:
  - `src/three/Scene.tsx`
- Lint errors in scaffold UI files that are not part of the core game:
  - `src/components/ui/carousel.tsx`
  - `src/components/ui/sidebar.tsx`
- Test suite is effectively empty:
  - `src/test/example.test.ts`
- App shell includes providers and dependencies that are not justified by current usage:
  - `src/App.tsx`
  - `package.json`

## Execution Order

## Phase 1: Restore Project Health

### Objective

Get the repo to a clean, trustworthy state where lint, test, and build all pass for the code that actually matters.

### Tasks

1. Fix `Scene.tsx` lint failures.
   - Replace render-time `Math.random()` usage in effect payload generation with deterministic or effect-initialized data.
   - Remove the `any` cast on the `RoundedBox` ref and replace it with a typed ref approach.

2. Decide how to handle unused scaffold UI files.
   - Preferred path: remove unused shadcn-style components that are not part of the game.
   - Fallback path: move them out of lint scope only if removal is too disruptive.

3. Keep lint scope aligned with the product.
   - The repo should not fail lint because of unused template files unrelated to the shipped experience.

### Files In Scope

- `src/three/Scene.tsx`
- `src/components/ui/carousel.tsx`
- `src/components/ui/sidebar.tsx`
- `eslint.config.js`
- `package.json`

### Acceptance Criteria

- `npm run lint` passes with no errors.
- `npm run test` still passes.
- `npm run build` still passes.

### Notes

This phase comes first because every later change depends on having reliable feedback from tooling.

## Phase 2: Replace Placeholder Tests With Real Coverage

### Objective

Verify gameplay correctness at the engine and hook level.

### Tasks

1. Replace the placeholder test file.
   - Remove or rewrite `src/test/example.test.ts`.

2. Add engine tests for:
   - `getWinner()`
   - `isDraw()`
   - `availableMoves()`
   - `other()`
   - `bestMove()`

3. Add hook tests for `useGame()` behavior:
   - initial state
   - human move placement
   - invalid move rejection
   - score increment on win
   - draw scoring
   - `newRound()` preserves scores
   - `resetMatch()` clears scores
   - AI move scheduling and lock behavior

4. Add at least one regression test for the score shape.
   - `scores.draws` must be a number and start at `0`.

### Files In Scope

- `src/test/example.test.ts`
- `src/test/engine.test.ts`
- `src/test/useGame.test.tsx`
- `src/game/engine.ts`
- `src/game/useGame.ts`

### Acceptance Criteria

- Tests cover all engine branches.
- Hook tests cover round lifecycle and AI turn flow.
- `npm run test` validates actual product logic rather than a placeholder assertion.

### Notes

The pure engine is already well suited for direct tests. This is one of the easiest high-value improvements in the repo.

## Phase 3: Remove Redundant App Shell and Dependency Weight

### Objective

Reduce maintenance cost and shrink the runtime surface to what the game really uses.

### Tasks

1. Audit app-level providers in `src/App.tsx`.
   - Confirm whether `QueryClientProvider` is needed.
   - Confirm whether `BrowserRouter` is needed for a two-page app with a single real route.
   - Confirm whether both toast systems are needed.

2. Simplify theme handling.
   - `src/components/ui/sonner.tsx` uses `next-themes`, but the app does not mount a `ThemeProvider`.
   - Preferred path: remove `next-themes` and use a fixed dark theme for Sonner.

3. Remove unused dependencies from `package.json`.
   - Prioritize packages only referenced by unused scaffold files.

4. Remove unused component files after dependency pruning.

### Files In Scope

- `src/App.tsx`
- `src/components/ui/sonner.tsx`
- `src/components/ui/toaster.tsx`
- `package.json`
- `package-lock.json`
- `src/components/ui/*`

### Acceptance Criteria

- App shell only contains providers that are required by the shipped product.
- Unused libraries are removed from `package.json`.
- The codebase is materially smaller and easier to maintain.

### Notes

There are currently far more tracked UI scaffold files than app-specific product files. That imbalance should be corrected.

## Phase 4: Reduce Initial Bundle Cost

### Objective

Improve first-load performance, especially on slower devices.

### Tasks

1. Code-split the 3D scene.
   - Replace the static import in `src/pages/Index.tsx` with `React.lazy()`.
   - Keep the existing loading fallback.

2. Re-check bundle output after dependency pruning.
   - Measure the production JS chunk again after Phase 3.

3. Optionally split large visual modules further if needed.
   - Only do this if bundle size remains high after removing unused dependencies.

### Files In Scope

- `src/pages/Index.tsx`
- `src/three/Scene.tsx`
- `vite.config.ts`

### Acceptance Criteria

- The 3D scene is loaded lazily.
- Initial app payload is smaller than the current baseline.
- Build remains stable.

### Notes

The current `Suspense` boundary does not provide real loading value while `Scene` is statically imported.

## Phase 5: Refactor Game State for Less Duplication

### Objective

Make game state transitions easier to reason about and safer to change.

### Tasks

1. Extract shared move-resolution logic from `useGame()`.
   - Human and AI moves currently duplicate board update, winner check, draw check, score update, and history append logic.

2. Centralize transition helpers.
   - Example helpers:
     - `applyMove(...)`
     - `resolveStatus(...)`
     - `nextTurn(...)`

3. Keep engine logic pure.
   - Do not move React-specific concerns into `engine.ts`.

### Files In Scope

- `src/game/useGame.ts`
- `src/game/engine.ts`

### Acceptance Criteria

- Shared move logic exists in one place.
- Hook behavior remains unchanged.
- Tests added in Phase 2 still pass without modification or with minimal fixture updates.

### Notes

This refactor should happen after tests exist, not before.

## Phase 6: Tighten Type Safety Incrementally

### Objective

Use TypeScript as a stronger guardrail without turning the work into a large migration.

### Tasks

1. Turn on stricter settings one by one.
   - Start with:
     - `noImplicitAny`
     - `noUnusedLocals`
     - `noUnusedParameters`
   - Then evaluate full `strict`.

2. Fix warnings in product code first.
   - Avoid broad suppressions.

3. Keep framework and generated code exceptions narrow if needed.

### Files In Scope

- `tsconfig.app.json`
- product files that fail stricter checks

### Acceptance Criteria

- Type checking catches more real issues than the current config.
- No broad relaxation is added to compensate.

### Notes

This should be staged after dead code removal. Tightening TS before pruning scaffold will create unnecessary churn.

## Phase 7: Accessibility and UX Fallbacks

### Objective

Make the game usable beyond pointer-only 3D interaction.

### Tasks

1. Add keyboard-accessible game controls.
   - Provide a semantic representation of the 3x3 board.

2. Add screen-reader-friendly status messaging.
   - Turn changes
   - win state
   - draw state

3. Review button and toggle semantics in the HUD.
   - Ensure mode and AI-side controls expose state accessibly.

4. Consider reduced-effects mode for low-power or motion-sensitive users.
   - Separate from `prefers-reduced-motion` if needed.

### Files In Scope

- `src/components/HUD.tsx`
- `src/pages/Index.tsx`
- `src/three/Scene.tsx`
- `src/index.css`

### Acceptance Criteria

- The game can be played without precise 3D pointer interaction.
- Critical game state is announced in accessible UI.
- Reduced-motion behavior remains coherent.

## Milestone Deliverables

### Milestone A

- Phase 1 complete
- Phase 2 complete

Result:

- clean lint
- meaningful tests
- reliable baseline for further development

### Milestone B

- Phase 3 complete
- Phase 4 complete

Result:

- leaner app shell
- smaller initial payload
- less maintenance overhead

### Milestone C

- Phase 5 complete
- Phase 6 complete
- Phase 7 complete

Result:

- cleaner state model
- stronger type safety
- broader usability

## Recommended Implementation Sequence

1. Fix active lint failures in `Scene.tsx`.
2. Remove or isolate unused scaffold files causing lint failure.
3. Replace placeholder tests with engine and hook coverage.
4. Simplify `App.tsx` and prune unused dependencies.
5. Lazy-load the 3D scene.
6. Refactor duplicated move resolution in `useGame()`.
7. Tighten TypeScript settings incrementally.
8. Add accessibility and fallback interaction improvements.

## Risks and Controls

### Risk

Removing scaffold files may break imports that are not obvious.

### Control

Use `rg` before deletion and validate with lint, test, and build after each removal batch.

### Risk

Refactoring `useGame()` may change gameplay behavior.

### Control

Do not refactor it before Phase 2 tests are in place.

### Risk

Aggressive bundle optimization may complicate the loading flow.

### Control

Start with lazy-loading `Scene` only. Re-measure before doing anything more complex.

## Definition of Done

The plan is complete when all of the following are true:

- lint passes
- tests cover gameplay logic and state transitions
- build passes
- unused scaffold and dependencies are pruned
- the scene is lazily loaded
- state logic is less duplicated
- TypeScript catches more real mistakes
- the game has an accessible fallback interaction path
