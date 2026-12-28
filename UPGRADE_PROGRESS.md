# Phase 02 – Adaptive Graphics System

## Implemented

- The existing `GRAPHICS_PRESETS` is the source of quality settings. The player can choose Auto, Performance, Medium, High, Ultra or Cinematic in the Weather settings panel. The choice is stored in `localStorage` and restored on the next load; unavailable storage falls back to the session setting.
- Presets adjust pixel ratio, CSM cascade count and shadow-map resolution, foliage density, rain and crop sparkles, river geometry resolution, terrain segments, camera far plane, bloom, grading and visible tourist/traffic limits. Water shader complexity and the separately implemented southern creek are unchanged.
- Auto starts at Medium, samples average frame rate over five-second windows, lowers quality after two windows below 32 FPS, and raises it after three windows above 55 FPS. Changes are separated by at least 20 seconds. Hidden tabs and long pauses do not count as samples. Auto operates within Performance–Ultra; Cinematic is manual.
- Quality changes apply during play. The graphics selection and automatic level do not change saved game state or the fixed gameplay tourism calculation.

## Validation

- `npm run build`: passed; Vite still warns about the existing three-core chunk exceeding 500 kB.
- `node scripts/check-graphics.mjs`: passed simulated restoration, manual selection, low-FPS downgrade and high-FPS upgrade.
- `node scripts/check-legacy-save.mjs`: passed a synthetic legacy-save and JSON round-trip check.
- No device benchmark, GPU profiling, real-save test, browser visual regression, or interactive switching test has been completed. The FPS thresholds are targets, not proof of 30 or 60 FPS. Test on actual low-end and capable hardware before making performance claims.

## Rollback

Revert the Phase 02 edits only in the graphics files, scene components, settings UI, styles, translations and test script; these files may include pre-existing user changes. Do not reset the working tree. Removing the `farm-graphics-preset` localStorage entry resets the choice to Auto; game saves and database schema are unaffected.

# Phase 03 – Alpine Terrain & Environment

## Changes

- Added irregular rock shelves outside the flat playable area and reduced the cost of the existing terrain shader by using fewer noise octaves and a simpler bump sample.
- Extended the existing waterfall with two additional falls on the western cliff, surface shimmer, mist and foam ledges. These are visual meshes outside the buildable grid; they do not move the existing river or bridge cells.
- Added a decorative, instanced hillside railway outside the playable grid. The existing train path, tunnels and road network remain unchanged. Scatter avoids the new railway corridor.
- Increased the size variation of instanced pine trees. Existing procedural snow, layered mountain backdrop, water, foam, flowers, rocks, wind, fog and daylight are reused; tree and terrain density continue to follow the graphics preset.

## Validation and limitations

- `npm run build` passed. The existing large three-core chunk warning remains.
- `node scripts/check-alpine-environment.mjs` passed checks for flat terrain across all grid cells, generated forest positions, river-cell collision and crossing selection, placement and repositioning logic, crop planting and harvesting, and numerical camera updates in all four modes.
- `node scripts/check-legacy-save.mjs` passed with a synthetic save. No saved coordinates or database schema were changed.
- The interactive construction, movement, camera and harvesting flows have not been tested in a real browser. Visual appearance, actual GPU performance, railway clearance, and preset switching need in-game verification. A previous isolated headless browser screenshot attempt did not finish; no before/after screenshot is available. The new railway is scenic and has no train simulation.

## Rollback

Revert only the Phase 03 edits in `CinematicValley.ts`, `AlpineInstances.tsx`, `AlpineBackdrop.tsx` and `FarmScene.tsx`, and remove `MountainRail.tsx` and the Phase 03 test if desired. These files may contain earlier user changes; do not reset them wholesale or reset game data.

# Phase 04A – Nature Decorations

## Changes

- Added 13 nature kinds: cherry, maple, willow, apple, ancient tree, snow pine, tulips, lavender, roses, shrub, wildflower bed, decorative rock and fish pond. The catalog now has 58 kinds; milestones 04B and 04C remain outstanding toward the target of at least 100.
- New items use procedural scene geometry. Catalog fallback GLB paths point to existing files. Catalog entries now expose unlock level and tier, appeal metadata, footprint, sell price, SVG thumbnail and animation type; existing entries receive backward-compatible defaults. All current unlock levels and tiers are 1 because no tier progression has been defined here.
- The existing placement, rotation, movement, batch sale and save systems handle the new kinds. Refunds use the catalog sell price. New nature items do not contribute to the existing tourism appeal calculation and generate no recurring income; appeal is metadata only for now.

## Validation and limitations

- `npm run build` passed with the existing large three-core chunk warning.
- `node scripts/check-decoration-04a.mjs` passed checks for all catalog asset paths, prices and thumbnails, and for placement, rotation, save normalization and tourism isolation for each of the 13 new kinds. `node scripts/check-legacy-save.mjs` passed with a synthetic legacy save.
- Thumbnails are illustrative SVG icons, not renders of the 3D models. Interactive purchase, dragging, rotation, sale and visual rendering have not yet been verified in a real browser. No production database was changed.

## Rollback

Revert the Phase 04A edits in `modelCatalog.ts`, `FarmScene.tsx`, `main.ts`, `village.ts`, `i18n.ts` and `styles.css`, and remove `NatureDecoration.tsx` and `scripts/check-decoration-04a.mjs` if no save contains the new kinds. **Do not roll back catalog support while player saves contain these kinds**: normalization would discard unknown kinds. Preserve or migrate those saves first. Avoid resetting whole files because they contain earlier changes.

# Phase 05 – Construction and Planning

## Implemented

- Reused grid snapping, footprint checks, placement cells, path/fence line building, group selection and movement, and swipe farming. Fixed validation and footprint display for the rotation of an existing selected item.
- Added a 3D preview for a pending model, house, structure or water facility while retaining the green/red footprint indicator. Added copy-to-purchase for an individual decorative model or house via the group toolbar; the new copy uses normal cost and placement checks. Functional structures are not duplicated because their existing IDs are unique.
- Added redo and hardened the existing batch history: it applies only affected objects and transaction deltas, checks identity, destination footprint, collisions, water capacity and balance before changing state, and refuses stale or repeated changes. Group moves now commit history. Decorative model and house purchases and individual moves/rotations also record history. History is session-only.

## Validation and remaining work

- `npm run build` passed; the existing large three-core chunk warning remains.
- `node scripts/check-construction-history.mjs` passed synthetic purchase/sale undo and redo, insufficient balance, stale state, occupied destination, repeated actions, rotated footprint, water-cell and save normalization checks. `check-decoration-04a.mjs` and `check-alpine-environment.mjs` also passed.
- Phase 05 is **not fully complete**. Real browser tests for buying, selling, moving, rotating, batch building and reload have not been performed. Not all single-build transactions (notably functional structures with XP rewards, water facilities and bridges) are recorded in undo history. A decoration storage mechanism, full road auto-connection and preview rotation before purchase have not been implemented. Existing fence connection and swipe farming remain in place.
- Undo/redo protects transactions it records, but has not been verified against live cloud synchronization or multiple tabs. Do not assume cross-session undo.

## Rollback

Revert only Phase 05 edits in `placement.ts`, `renderer.ts`, `FarmScene.tsx` and `main.ts`, and remove `constructionHistory.ts` and its test if desired. Existing files contain prior user changes; do not reset them wholesale. No save schema or database migration was introduced.

# Phase 06A – Tier Logic and Progress

## Level analysis and thresholds

- Existing `addXp` requires `100 × current level` XP for each level, so cumulative XP to reach level L from level 1 is `50 × L × (L − 1)`. Reaching levels 2, 5, 8, 12 and 16 requires 100, 1,000, 2,800, 6,600 and 12,000 cumulative XP respectively, before any event multiplier.
- A carrot gives 8 XP and grows in 18 seconds; strawberry gives 48 XP and grows in 90 seconds. Orders give 35–130 XP and daily quests 60 XP. These are per-action values, not measured playtime: unlocked plots, watering, workers, orders and double-XP events affect actual progression. No production balance or player telemetry was available.
- Tier level thresholds are **1, 2, 3, 4, 5, 6, 8, 10, 12, 16**. They align with existing crop, structure, worker and zone level requirements. They are initial design thresholds and should be reviewed after playtesting.

## Changes and validation

- Added ten named tiers derived from the existing level, without storing a second progression value or changing the level/XP formula. The header shows the current tier and progress toward the next threshold; clicking it opens a milestone list based on existing unlocks. Construction and land still require their existing purchases and conditions.
- No existing content was relocked and no new buildings or objects were added in 06A. The listed unlocks are existing content, not new rewards. The requested new objects and building variants per tier remain work for the later milestones and any subsequent content expansion; do not treat the milestone list as completed new content.
- `npm run build`, `node scripts/check-tier-06a.mjs` and `node scripts/check-legacy-save.mjs` passed. Tests cover all tier boundaries, progress arithmetic, unchanged XP leveling and synthetic old-save values. The existing large-chunk warning remains.
- Tier UI has not yet been checked interactively or for responsive layout in a browser. No real save, cloud synchronization, playtime or FPS benchmark was tested.

## Rollback and next milestone

Remove `src/tier.ts` and `scripts/check-tier-06a.mjs`, and revert only the Phase 06A changes to `main.ts`, `styles.css` and `i18n.ts`. No database migration or save transformation is needed. Next: **06B**, visual variants for homes, farms and livestock buildings; 06C remains after that.

# Phase 07 – Alpine Premium UI/UX

## Changes

- Applied the requested forest, ivory and gold palette to the existing HTML/CSS interface. Added an XP progress bar and current landscape score to the header; existing cash, level, tier, storage, account, sound and language controls are retained.
- Added dashboard shortcuts to existing daily quests, achievements, village activity and weather/graphics controls. The event panel displays the last successfully loaded event status or states that it has not loaded. Traffic and tourism shortcuts open existing controls. No technology button was added because there is no implemented technology panel.
- Reworked the decoration shop with thumbnail icons, category selection, text search, an eligibility filter, price, required level and tier, and reference scenery metadata. Selecting an item uses the existing placement preview and purchase path. The reference metadata is not included in the current landscape score for Phase 04A procedural items.
- Added desktop/tablet/mobile layout rules, reduced-motion support and English strings for the new controls. Authentication, admin, promotion and camera code was not intentionally changed. No save schema or database migration was introduced.

## Validation and limitations

- `npm run build`, `check-decoration-04a.mjs`, `check-tier-06a.mjs` and `check-construction-history.mjs` passed. Running Vite-backed tests concurrently emitted a development WebSocket port warning; their assertions completed. The existing large-chunk build warning remains.
- An isolated headless Chrome attempt failed to respond to the debugging command, so buttons, dialogs, mobile layouts, model preview and 3D interaction have **not** been fully tested in a browser. No screenshot or claims of visual validation are available. Google OAuth, admin, promotion redemption and cloud sync were not tested with an account.
- Thumbnail images are illustrative SVG icons rather than actual model renders. The English translation catalog is incomplete for pre-existing text and some catalog names. Phase 07 therefore still requires interactive desktop, tablet, mobile and English-language QA before it can be considered fully verified.

## Rollback

Revert only the Phase 07 edits in `main.ts`, `styles.css` and `i18n.ts`. These files contain earlier user changes; do not reset them wholesale. No game-save rollback is necessary.

# Phase 08A – Client-side Living NPCs

## Changes

- Added decorative residents, parcel carriers, cyclists, small animals and birds using fixed-capacity instanced mesh pools. Existing hired farmers and livestock workers retain their gameplay implementation; existing tourists retain their destination and revenue calculations.
- Decorative actors follow simple client-only waypoint cycles with idle, walking, working, resting and traveling states. No pathfinding, NPC position persistence, Supabase request or per-frame save is added. Birds follow a simple looping flight path.
- The new pool and existing tourist visuals limit instances by active graphics preset and horizontal camera distance. Limits are visual only and do not change gameplay tourism rewards. Existing train schedule, orders and worker logic were not modified.

## Validation and limitations

- `npm run build`, `node scripts/check-living-world-08a.mjs`, and `node scripts/check-legacy-save.mjs` passed. Tests cover activity states, waypoint bounds, distance checks, preset limits, train schedule and synthetic save preservation. A Vite development WebSocket port warning and a Three.js SSR deprecation warning appeared while running tests; the production build still reports the existing large-chunk warning.
- NPCs use stylized procedural parts, not full skeletal animation. Carrier and cyclist movement is decorative and does not perform deliveries. No browser visual test, actual-device FPS benchmark, or live Supabase traffic capture was completed. Camera-distance culling is applied to the new decorative pool and existing tourist pool; functional player and hired-worker visuals retain their existing behavior.
- Milestones 08B and 08C have not been implemented in this work. The existing train and vehicle systems remain as they were.

## Rollback and next milestone

Revert only the 08A additions in `visualMotion.ts`, `FarmScene.tsx` and `TouristsScene.tsx`; remove `LivingActors.tsx` and `scripts/check-living-world-08a.mjs` if desired. These files include previous user changes, so do not reset them wholesale. No data migration is needed. Next: 08B.

# Phase 09 – Tourism and Entertainment (partial)

## Implemented

- The existing Tourism shortcut now opens a read-only dashboard. It shows a bounded reference score broken down by nature, decorations, food, lodging, transport and development, alongside the current legacy appeal, simulated tourist count, and visitor revenue already recorded by the existing system.
- The reference score uses `cap × (1 − exp(−raw / cap))` per category; the category caps sum to 100. Each additional object contributes less than the previous one. This score is explicitly **not used for earnings**. The existing `villageAppeal()`, tourist payouts and hostel/restaurant behavior are unchanged.
- Operating hostel and restaurant counts are derived from unlocked `structures`; a hotel model in `modelDecorations` is not presented as an operating hostel. Capacity, satisfaction, tickets and running costs are explicitly marked unavailable rather than simulated as active features.
- No new income, XP, offline payout, venue purchase, claim button, database migration or change to stored game data was added.

## Security finding and remaining work

- Phase 09 is **not complete**. The existing owner RLS policy grants clients insert/update access to the full `farm_saves.state`, including money and building ownership, and `useFarmSync` writes whole snapshots. Existing client-calculated tourism and structure income are not a server-authoritative ledger. A new RPC that trusts that JSON, or that updates it without fixing stale snapshot writes, would not secure balances or ownership and could be overwritten by another tab.
- Before enabling new paid attractions, establish server-owned venue ownership and transaction/balance records, a unique per-player settlement period or idempotency key, and a single atomic authenticated claim transaction with row locks and a bounded server-time offline interval. Migrate and reconcile existing client economy and use revision-aware synchronization so stale snapshots cannot overwrite authoritative rewards. Test concurrent requests, retries, two tabs, forged client data and crash/reconnect behavior before production. This is a proposed requirement, not an implemented or verified transaction.
- The eight requested functional venues, their construction/ownership, capacity, satisfaction, ticket price, operating expenses and offline settlement remain unimplemented. No economic payout rates have been proposed or benchmarked; only the reference score's mathematical caps and diminishing marginal contribution were tested. Parks and entertainment cannot contribute to the breakdown until real objects or businesses exist.
- `npm run build`, `node scripts/check-tourism-phase09.mjs` and `node scripts/check-legacy-save.mjs` passed. Tests cover bounded score, diminishing returns, decorative/functional distinction and synthetic save preservation. Vite emitted its existing large-chunk warning and concurrent development WebSocket warning. Browser interaction and real Supabase integration were not tested.

## Rollback

Revert the Phase 09 dashboard changes in `main.ts`, `styles.css` and `i18n.ts`, and remove `src/systems/tourismDashboard.ts` and `scripts/check-tourism-phase09.mjs`. These files contain previous work; avoid resetting entire files. No data migration was applied.

# Phase 10A – Day/Night Cycle

## Changes

- Added a 24-minute client-side visual cycle with smoothly interpolated moonlight, dawn, daylight, golden hour and sunset using the existing `CinematicAtmosphere` presets. Sun direction, CSM light color/intensity, sky, exposure, fog color and environment intensity change without remounting the world. The environment reflection map is regenerated at most every 30 seconds while the cycle is active.
- Added an automatic cycle toggle to weather settings. Its preference is local to the browser. Existing players with a previously saved manual mood retain manual mode by default; selecting a manual mood turns the cycle off. New players default to the automatic cycle.
- Added instanced streetlight posts and bulbs on the existing southern roads, with two non-shadow-casting point lights. Added night-only emissive facade overlays for houses and buildings whose GLBs may not expose named window materials. Existing named window materials also transition using the atmosphere system.
- The cycle changes visuals only. It does not change saved game state, crop growth, production, building locations, weather controls or the existing graphics preset system. Seasons and additional weather types remain for 10B and 10C.

## Validation and limitations

- `npm run build`, `node scripts/check-day-night-10a.mjs`, `node scripts/check-graphics.mjs` and the synthetic legacy-save check passed. Tests cover cycle phases and wraparound, preference and manual override, plus preservation of gameplay state. The existing Vite large-chunk and concurrent test WebSocket warnings remain.
- No browser visual test or GPU benchmark was available. Window lights are approximate facade overlays rather than a guarantee of matching individual window geometry; streetlight placement, material transitions, reflection refresh and switching graphics presets should be checked in-game. The lighting cycle uses the device clock and is not a server-authoritative game clock.

## Rollback and next milestone

Revert only the Phase 10A edits in `CinematicAtmosphere.ts`, `AtmosphereScene.tsx`, `moodSettings.ts`, `FarmScene.tsx`, `main.ts` and `i18n.ts`; remove `dayNightCycle.ts`, `StreetLights.tsx` and the 10A test if desired. Existing files contain prior work; do not reset them wholesale. No game-data migration is necessary. Next: 10B.

# Phase 11A – Energy and Water Utilities

## Implemented

- Added six functional, placeable procedural 3D utilities: wind turbine, solar array, hydropower plant, energy storage, pump and water reservoir. They use the existing catalog, placement, sale and save paths but have a separate Energy panel and are excluded from decoration-only tourism appeal.
- Aggregated simulation runs in whole-minute intervals, with at most four hours of offline production per settlement. Wind, solar and hydro produce 3, 2 and 5 energy per minute; each pump can use one energy to produce two stored water per minute. Base capacities are 20 energy and 20 water; a storage unit adds 80 energy capacity and a reservoir adds 40 water capacity. Energy and stored water above the new capacity are retained if storage is sold, but production cannot increase an overfull store.
- The Energy panel can transfer stored water to the existing watering supply up to its current maximum. Existing sprinklers retain their prior automatic behavior and do not consume the new energy or stored water; the new pump/reservoir is not wired into the legacy sprinkler logic. Existing buildings, workers, production queues and crop formulas do not require energy and remain unchanged.
- Utility inventory and its timestamp are optional additions to the existing JSON save, normalized safely when missing. No SQL schema migration is required. Layout changes are checkpointed before and after purchases, sales and recorded undo/redo so new generators do not accrue for time before placement. Cloud timestamp normalization follows the existing saved-time adjustment.

## Validation and limitations

- `npm run build`, `node scripts/check-utilities-11a.mjs`, `node scripts/check-decoration-04a.mjs`, `node scripts/check-construction-history.mjs` and the synthetic legacy-save check passed. The utility test covers generation, pump consumption, water transfer, storage, offline cap, layout changes, undo/redo checkpoints and old-save normalization. The existing large-chunk and concurrent test WebSocket warnings remain.
- Utility production is client-calculated using the device clock and the existing client-writable save. It is not server-authoritative or protected against clock manipulation or stale multi-tab writes; the economy security work identified in Phase 09 remains open. Output rates are fixed and do not vary with time of day or weather.
- No real browser, visual, live Supabase synchronization, multi-tab or device performance test was completed. The new water store feeds the watering supply through an explicit transfer, not an automatic pipe network. 11B and 11C were not implemented in this milestone.

## Rollback and next milestone

Do not remove catalog support while saves contain utility models: the existing normalizer drops unrecognized model kinds. Back up and migrate or remove those objects deliberately before rolling back. Revert only the 11A edits in `modelCatalog.ts`, `state.ts`, `main.ts`, `FarmScene.tsx`, `useFarmSync.ts`, `village.ts`, `tourismDashboard.ts` and `i18n.ts`; then remove `utilities.ts`, `UtilityModel.tsx` and the 11A test if appropriate. No database schema was changed. Next: 11B.

# Phase 12 – Production Optimization, Security & QA

## Trạng thái

Đã hoàn thành lượt audit, build và các kiểm thử được mô tả trong báo cáo; **chưa hoàn thành yêu cầu bảo mật production, benchmark scene và QA tương tác**. Không deploy và không áp dụng migration lên database thật.

- [Báo cáo hiệu năng](docs/PERFORMANCE_REPORT.md): có số đo JSON giả lập 100–5.000 vật thể và kích thước bundle/GLB; chưa có FPS, GPU, draw call, memory, network hoặc load time thực tế.
- [Báo cáo bảo mật](docs/SECURITY_REPORT.md): kiểm thử PostgreSQL cách ly xác nhận RLS owner và promo concurrent, đồng thời tái hiện owner sửa tiền và snapshot cũ ghi đè thưởng. Kinh tế server-authoritative, CAS và đồng bộ nhiều tab chưa được triển khai.
- [Báo cáo kiểm thử](docs/TEST_REPORT.md): phân biệt các test logic/SQL thực sự đã chạy với các luồng browser, OAuth, cloud và thiết bị chưa chạy.
- [Hướng dẫn triển khai](docs/DEPLOYMENT_GUIDE.md) và [changelog](docs/CHANGELOG.md): ghi rõ staging, migration, điều kiện production và thay đổi Phase 12.

Đã thêm guard build cho hai dạng khóa Supabase đặc quyền, bỏ qua các file `.env` trong Git và đổi bind cổng Compose sang localhost (chưa khởi động lại stack hiện có); đã bổ sung events vào schema tổng hợp và thử trên database giả lập. Container PostgreSQL thử nghiệm không mạng, không gắn volume hiện có, đã được dừng; image dùng volume ẩn danh với `--rm`.

## Các lỗi và phần việc còn mở

1. **Chặn production nếu cần kinh tế tin cậy:** tiền, XP, tài sản và các claim phần lớn do client quyết định; không có ledger/RPC server-authoritative chung. Promo có chống trùng ở DB nhưng có thể mất thưởng do snapshot cũ ghi đè.
2. **Đồng bộ nhiều tab:** chưa có CAS/revision server hoặc quy trình hòa giải; chưa có test browser/cloud cho lỗi mạng và khôi phục. Dirty/debounce hiện tại không giải quyết xung đột này.
3. **Hiệu năng và QA:** chưa có benchmark 3D hoặc kiểm thử đầy đủ UI, Auth/Google, admin, promo, events và save thật; không có bằng chứng đạt 30/60 FPS.
4. **Nội dung chưa hoàn tất:** Phase 04B/04C, 06B/06C, 08B/08C, 10B/10C và 11B/11C chưa làm; Phase 05, 07 và 09 còn thiếu chức năng hoặc kiểm chứng theo từng mục phía trên. Technology Tree chưa có.
5. **Triển khai:** chưa thử Vercel, rewrite `/admin`, Supabase/Auth thực, dependency audit hay `npm ci`; không khẳng định production-ready. README có mô tả Canvas 2D/không React đã cũ. Migration/schema chỉ được thử với Auth giả lập và cần backup, review, staging trước khi cân nhắc áp dụng thật.

## Rollback Phase 12

Revert các thay đổi Phase 12 trong `vite.config.ts`, `.gitignore`, `docker-compose.yml`, `supabase/farm_life_schema.sql` và các tài liệu/script Phase 12 nếu cần; không reset các file chứa công việc trước đó. Không có database production hay save thật bị thay đổi trong lượt audit này.
