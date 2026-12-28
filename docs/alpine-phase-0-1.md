# Alpine expansion: Phase 0 and Phase 1 status

## Phase 0 audit

- The working tree already contains extensive uncommitted changes. Preserve them and avoid a wholesale reset.
- `FarmScene.tsx` loads GLBs with Drei and normalizes their size; `TownInstances.tsx` and `AlpineInstances.tsx` already use instancing. `CinematicAtmosphere` scans scene materials once per second and configures CSM shadows.
- `renderer.ts` serializes much of the visual state every 100 ms to decide whether React should render. The game mutates state in place, so replacing this with reference equality alone would miss updates.
- `CinematicPostFX.ts` contains performance, high and ultra presets. `graphicsSettings.ts` currently selects high at compile time. Dynamic auto quality and the remaining presets are not implemented.
- Persistence and migration live in `state.ts` and `useFarmSync.ts`; this change does not alter them. Construction, camera modes, authentication, admin and events already have separate implementations and were not rewritten.
- Baseline production build passed before changes: 680 modules; three-core 752.98 kB (189.64 kB gzip), main 210.42 kB (66.54 kB gzip). Vite warns about a chunk over 500 kB. These are bundle sizes, not runtime performance measurements.

## Phase 1 changes

- Static GLB meshes use normal frustum culling. Skinned meshes retain conservative culling behavior because animation can exceed bind-pose bounds. Instanced GLBs recompute their bounds.
- GLB models under 0.8 world units in target height no longer cast shadows. The atmosphere material scan respects mesh shadow settings instead of overriding them.
- A GLB instance now clones each distinct source material once, shares that clone among its meshes, and disposes owned clones on unmount. Instances remain independent because atmosphere can mutate materials.
- Production build passed after changes: 680 modules; three-core 752.98 kB (189.64 kB gzip), main 210.43 kB (66.56 kB gzip). The existing large-chunk warning remains.
- Added medium and cinematic preset definitions and corresponding traffic and tourist limits. The active preset remains high; there is no preset selector or FPS-based automatic adjustment yet. The cinematic settings currently match ultra.
- A subsequent production build passed (680 modules, main 210.76 kB / 66.61 kB gzip). The local development server returned HTTP 200. An isolated headless Chrome screenshot attempt did not finish, so it did not validate the scene or save compatibility.
- The material maintenance scan now gathers live materials during normalization instead of traversing the scene a second time. Production build passed after this change.
- `node scripts/check-legacy-save.mjs` passes for a synthetic legacy save and a JSON round trip, checking money, XP, level, inventory, plots, a structure, decorations and worker-role migration. This is not a test of a real user's save or cloud synchronization.

## Open validation and work

Phase 1 is not complete: runtime FPS, draw calls, GPU memory, visual regression, animation bounds, shadow appearance and old-save loading have not been measured or verified in a browser. Test with a copy of a representative old save and compare the same camera and scene before and after, including moving animated models near screen edges. Check construction and object selection as well. Do not use a production account or overwrite the only copy of a save for these checks.

Further work includes profiling the visual-state serialization, reducing scene scans, implementing the requested graphics presets and FPS-based auto quality, and evaluating asset compression and culling on actual target devices. Do not proceed to Phase 2 until these checks pass.

## Rollback

Revert only the Phase 1 edits in `src/scene/FarmScene.tsx`, `src/graphics/AtmosphereScene.tsx`, `src/graphics/CinematicAtmosphere.ts`, `src/graphics/CinematicPostFX.ts`, `src/systems/tourists.ts` and `src/systems/traffic.ts`; these files may contain pre-existing user changes, so do not reset the whole files or working tree. No database or save migration is required.
