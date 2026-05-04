---
description: "Fix known game logic bugs: the draws counter initialised as 'number' instead of 0, unused Scene.tsx imports, and any other correctness issues in the game engine or state hook."
agent: "agent"
---

Fix all known bugs in the game logic and clean up related issues:

## 1. Fix the `draws` initialisation bug

In [src/game/useGame.ts](../../src/game/useGame.ts), the `initial()` function has:

```ts
scores: { X: 0, O: 0, draws: number },
```

`number` here is the TypeScript type keyword, not a value — at runtime `draws` is `undefined`, breaking score tracking. Change it to:

```ts
scores: { X: 0, O: 0, draws: 0 },
```

## 2. Remove unused imports in Scene.tsx

In [src/three/Scene.tsx](../../src/three/Scene.tsx), the following imports from `@react-three/drei` are never used:

- `AccumulativeShadows`
- `RandomizedLight`
- `MeshTransmissionMaterial`

Remove them from the import statement.

## 3. Verify correctness after changes

After making the edits:
- Run `bun run lint` and fix any errors.
- Run `bun run test` to confirm no tests regress.
- Confirm `resetMatch()` resets `draws` to `0` (not `undefined`) by tracing through `initial()`.

Do not refactor any other code. Only fix the issues listed above.
