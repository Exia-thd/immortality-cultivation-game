# Phase 2 · Refactor God Class

> Thời lượng: 2–3 tuần · Ưu tiên: cao
> Phụ thuộc: Phase 1 (event bus đã có) · Chặn: Phase 3, 4

## 1. Mục tiêu

Tách [gameApp.ts](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts) (5.661 dòng, ~110 method, ~90 field) thành các system nhỏ có ranh giới rõ, để Phase 3–4 sửa map/visual không phải đụng vào combat hay save.

**Không thêm tính năng mới trong phase này.** Hành vi người chơi thấy phải giữ nguyên.

### Definition of Done

- [x] `gameApp.ts` < 800 dòng, chỉ còn: khởi tạo, nối system, vòng lặp gọi `update()` — ~500 dòng
- [ ] Không file nào trong `src/` > 1.200 dòng (trừ data thuần) — còn `openWorldBuilder.ts` ~2.000 dòng
- [x] 43 test cũ + test Phase 1 pass
- [ ] Thêm ≥ 15 test cho system mới — 14 test cho system
- [ ] `npm run build` (có `tsc --noEmit`) sạch — `tsc --noEmit` sạch; chưa chạy build đầy đủ
- [x] FPS không giảm quá 2% so với trước refactor (đo 60 s ở sanctuary, preset balanced) — 38,9 → 47,1 FPS trên GTX 970M, 1280×720, balanced
- [ ] Checklist playtest §8 pass — đã chạy tự động trên trình duyệt phần chính, xem §8

## 2. Bản đồ method hiện tại

Đo từ số dòng thực tế của file:

| Nhóm | Method (dòng bắt đầu) | ~Dòng |
|---|---|---|
| Render & graphics | `ensureUltraComposer` 463, `renderScene` 512, `applyGraphicsQuality` 523, `toggleGraphicsQuality` 551, `applyHdriSky` 563, `handleResize` 594 | 150 |
| Input | `bindInput` 616 | 240 |
| Locomotion | `handleJumpOrSoarKey` 857, `handleToggleSoarKey` 886, `tryDash` 2420, `getInputDirection` 4543 | 120 |
| Camera | `cycleCameraSensitivity` 912, `toggleCameraControlMode` 925, `toggleTargetLock` 950 | 80 |
| World / zone | `waitForOverlayPaint` 991, `loadOpenZone` 1001, `enterOpenZone` 1145, `teleportToLocalWaypoint` 1163, `travelThroughZonePortal` 1210, `cycleTimeOfDay` 1218, `loadMapWorld` 1231, `warpToMap` 1390, `openMapCompass` 1409 | 430 |
| Avatar & hero | `requestPreviewClass` 1433, `spawnPlayerAvatar` 1476, `attachHengdaoTo` 2220, `drawWeaponToHand` 2237, `toggleWeaponMount` 2244, `confirmInPlaceHeroSwitch` 2091, `cancelInPlaceHeroSwitch` 2142, `handleLoadCustomVrm` 1846, `handleRestoreDefaultVrm` 1860 | 330 |
| Save / session | `persistProgress` 1645, `openSaveModal`…`handleImportSaveSlot` 1870–2015, `startNewGame` 2016, `continueSavedGame` 2058, `returnToTitle` 2067, `respawnAtHub` 2148 | 400 |
| Meta (forge, wardrobe, squad, i18n) | 1680–1845 | 170 |
| Progression (elder, đột phá, đan) | `openElderDialog` 2298, `handleBreakthrough` 2321, `completeBreakthroughNow` 2343, `promptDaoFruitChoice` 2368, `handleBuyPill` 2383, `handleSwitchClass` 2394, `tryUsePill` 2407 | 120 |
| **Combat** | `tryTransformBlade` 2259, `tryParry` 2457, `queueOrBasicAttack` 2478 … `releaseChargeSkill` 3644, `updateThunderStorms` 3724, `apply*Damage` 3771–3820, `dealDamageToEnemy` 3839, `onEnemyKilled` 3987, `damagePlayer` 4068, `executeBrokenEnemy` 4345, `fireParryFlyingSwords` 4418, `findCombatTarget` 4513, `updateProjectiles` 4555 | **~1.900** |
| Party | `quickSwapParty` 3429, `cycleQuickSwapParty` 3524 | 110 |
| Interaction | `findNearestInteractable` 4194, `countAliveGuards` 4310, `unlockWaypoint` 4324, `tryInteract` 4435, `openChest` 4440, `useHealingShrine` 4463, `activateAltar` 4479, `tryUnlockBossGate` 4494 | 320 |
| World tick | `updateHazardsAndPools` 4643, `updateLootPickups` 4725, `updateWorldAnimations` 4757 | 220 |
| **Main loop** | `loop` 4866 | **~800** |

Ba điểm nóng: **combat (~1.900 dòng)**, **`loop()` (~800 dòng)**, **`castHeroUltimate` (~340 dòng, 36 nhánh ultimate trong 1 hàm)**.

## 3. Kiến trúc đích

```
src/game/
  gameApp.ts                // < 800 dòng: compose + loop
  gameContext.ts            // shared refs: scene, camera, player state, world, bus
  eventBus.ts               // từ Phase 1
src/systems/
  render/RenderSystem.ts            // composer, quality preset, HDRI, resize
  input/InputSystem.ts              // keyboard/mouse → InputAction, có bảng keymap
  input/keymap.ts                   // map phím → action, chuẩn bị cho rebind
  locomotion/LocomotionSystem.ts    // vel, qinggong, dash, water, gravity
  camera/CameraSystem.ts            // wrap ThirdPersonCameraRig + lock-on
  world/WorldSystem.ts              // load zone/dungeon, portal, waypoint, time of day
  world/WorldTickSystem.ts          // hazards, pools, loot, world anim
  avatar/AvatarSystem.ts            // spawn hero, weapon mount, VRM custom
  combat/CombatSystem.ts            // điều phối, cooldown, combo, buffer
  combat/CooldownTracker.ts         // gom 13+ biến cd
  combat/DamageResolver.ts          // apply*Damage, dealDamageToEnemy, damagePlayer
  combat/SkillCaster.ts             // castSkill theo SkillDefinition.kind
  combat/ultimates/index.ts         // registry UltimateKind → handler
  combat/ultimates/frostDomain.ts   // 1 file / nhóm ultimate
  combat/ChargeSkill.ts
  combat/Projectiles.ts
  party/PartySystem.ts
  interaction/InteractionSystem.ts  // E, chest, shrine, altar, gate, NPC (Phase 1)
  progression/ProgressionSystem.ts  // breakthrough, dao fruit, pill
  session/SessionSystem.ts          // new/continue/title/respawn/autosave
  session/SaveController.ts         // slot UI handlers
  meta/MetaSystem.ts                // forge, wardrobe, squad, language
src/data/heroes/
  index.ts                  // HERO_CLASSES = gom từ các file dưới
  KiemTu.ts … (53 file)     // tách từ types.ts — GIỮ cả 53 hero
```

### 3.1 Hợp đồng system

```ts
export interface GameSystem {
  readonly name: string;
  init?(ctx: GameContext): void | Promise<void>;
  update?(dt: number, ctx: GameContext): void;
  onZoneChanged?(ctx: GameContext): void;
  dispose?(): void;
}
```

`gameApp.loop()` chỉ còn:

```ts
for (const s of this.updateOrder) s.update?.(dt, this.ctx);
this.render.render();
```

Thứ tự update cố định: `Input → Locomotion → Combat → Party → Enemies → WorldTick → Interaction → Camera → Hud → Render`.

### 3.2 Giao tiếp

- **Đọc state dùng chung** qua `GameContext` (player, playerPos, world, scene…).
- **Gây hiệu ứng chéo** qua `eventBus` (`enemy:defeated`, `player:damaged`, `zone:entered`, `hero:swapped`…). Ví dụ `CombatSystem` không gọi `hud.showToast` hay quest — nó emit event, `HudBridge` và `QuestOrchestrator` lắng nghe.
- Không system nào import system khác trực tiếp, trừ qua interface trong `GameContext`.

### 3.3 Ultimate registry

Thay `switch` 36 nhánh trong `castHeroUltimate`:

```ts
type UltimateHandler = (ctx: GameContext, def: UltimateDefinition, origin: THREE.Vector3) => void;
export const ULTIMATE_HANDLERS: Record<UltimateKind, UltimateHandler> = { frost_domain, phoenix_flame, ... };
```

`Record<UltimateKind, …>` buộc TypeScript báo lỗi nếu thiếu handler → an toàn khi thêm hero mới.

### 3.4 Tách `types.ts`

`types.ts` (4.722 dòng) chứa cả type lẫn data 53 hero. Tách:

- `core/types.ts` — chỉ type/interface (~500 dòng)
- `data/heroes/*.ts` — 1 file/hero
- `data/realms.ts`, `data/difficulties.ts`, `data/enemies.ts`, `data/bladeForms.ts`

Re-export tạm từ `core/types.ts` trong lúc chuyển, xóa re-export khi mọi import đã cập nhật (cùng PR).

### 3.5 HUD

`hudManager.ts` (2.981 dòng) tách theo panel: `TitleScreen`, `CombatHud`, `ElderModal`, `MapCompass`, `SquadModal`, `SkillForgeModal`, `WardrobeModal`, `SaveModal`, `DeathModal`, `Toast`. Khi tách, chuyển mọi chỗ chèn **text động** (tên hero, tên file VRM người dùng upload, tên save) từ `innerHTML` sang `textContent`. Template tĩnh có thể giữ `innerHTML`.

## 4. Thứ tự thực hiện

Mỗi bước là 1 commit chạy được + test pass. Đi từ ít phụ thuộc → nhiều phụ thuộc:

| Bước | Việc | Rủi ro | Ngày |
|---|---|---|---|
| 0 | Đo baseline FPS + chụp 10 ảnh màn hình mốc | — | 0.5 |
| 1 | Tách `types.ts` → `data/*` (thuần di chuyển) | thấp | 1 |
| 2 | `GameContext` + `GameSystem` interface | thấp | 0.5 |
| 3 | `RenderSystem` | thấp | 0.5 |
| 4 | `InputSystem` + `keymap.ts` (bindInput → action) | trung bình | 1.5 |
| 5 | `CameraSystem` | thấp | 0.5 |
| 6 | `SessionSystem` + `SaveController` | trung bình | 1.5 |
| 7 | `MetaSystem` + `ProgressionSystem` | thấp | 1 |
| 8 | `WorldSystem` + `WorldTickSystem` | trung bình | 2 |
| 9 | `AvatarSystem` | trung bình | 1 |
| 10 | `LocomotionSystem` (lấy phần đầu của `loop`) | **cao** | 1.5 |
| 11 | `CooldownTracker` + `DamageResolver` | trung bình | 1 |
| 12 | `SkillCaster` + ultimate registry | **cao** | 2 |
| 13 | `CombatSystem`, `ChargeSkill`, `Projectiles` | **cao** | 1.5 |
| 14 | `PartySystem`, `InteractionSystem` | trung bình | 1 |
| 15 | Rút gọn `loop()`; tách HUD panel | trung bình | 2 |
| 16 | Đo FPS, playtest checklist, fix | — | 1 |
| | **Tổng** | | **~20 ngày** |

## 5. Test mới

| System | Test |
|---|---|
| `CooldownTracker` | tick, reset, áp `cooldownMult` độ khó |
| `InputSystem` | keydown → action đúng; modal mở → chặn action combat; gating phím Phase 1 |
| `DamageResolver` | line/cone/radius chọn đúng enemy theo vị trí (dùng enemy giả, không cần Three render) |
| Ultimate registry | đủ handler cho mọi `UltimateKind`; mọi hero tham chiếu ultimate tồn tại |
| `LocomotionSystem` | dash dừng ở collider; rơi xuống nước chuyển swim |
| `SessionSystem` | new game → state sạch; respawn hồi HP và về hub |
| `WorldSystem` | đổi zone dispose world cũ (đếm geometry/material trước/sau) |
| `PartySystem` | swap trong cooldown bị từ chối |
| Hero data | 53 hero, id duy nhất, modelKey tồn tại trong asset manifest |

Phần cần Three.js nhưng không cần GPU: dùng `THREE.Scene` + `Object3D` trong môi trường vitest (đã làm được ở test VFX hiện tại).

## 6. Quy tắc trong lúc refactor

1. Di chuyển code trước, sửa code sau — commit "move" và commit "change" tách riêng để review dễ.
2. Không đổi tên field save; `SaveDataV3` phải load được.
3. Giữ comment cũ có giá trị (ví dụ cảnh báo về `NUM_POINT_LIGHTS` và workaround ANGLE D3D11) — chúng là ràng buộc ẩn.
4. Không đổi tham số cân bằng (damage, cooldown) trong phase này.

## 7. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Thứ tự update đổi → cảm giác điều khiển khác | Ghi lại thứ tự gọi trong `loop()` hiện tại trước bước 10, giữ nguyên |
| Shader recompile khi tách light | Giữ pool 2 torch light ở `RenderSystem`, không tạo/xóa light |
| Closure `this` trong callback HUD | Chuyển callback sang method bind của system tương ứng, test bằng playtest checklist |
| Merge conflict với nhánh khác | Freeze feature trên `gameApp.ts` trong 3 tuần phase 2 |

## 8. Playtest checklist (chạy sau bước 10, 13, 16)

- [ ] Title → chọn hero → New game → vào sanctuary
- [ ] Combo LMB 5 nhát, chém dọc RMB, charge LMB giữ 3 tầng
- [ ] Skill 1/2/3, ultimate của ≥ 5 hero khác nhau
- [ ] Parry đòn xanh, perfect dodge, lock-on V
- [ ] Nhảy 3 tầng, ngự phong G, lướt nước, aerial plunge
- [ ] Swap F1–F4, Z
- [ ] Portal sang bamboo_forest và quay lại
- [ ] Vào dungeon map 1 → hoàn thành chuỗi quest → map 2
- [ ] Quest Phase 1: nhận, làm, trả Q1 và Q2
- [ ] Save slot, load slot, export/import JSON
- [ ] Chết → respawn
- [ ] Đổi 3 preset đồ họa, đổi time of day
- [ ] Đổi ngôn ngữ vi/en


## 9. Kết quả triển khai (2026-12-26)

- Các system dùng chung một `GameApp` làm ngữ cảnh, không có lớp `GameContext` riêng.
- `HudManager` giữ vai trò cổng vào, phần vẽ nằm trong `ui/panels/`. Quest, trang bị và dị tượng dựng DOM bằng `textContent`; các modal cũ vẫn dùng `innerHTML` với `escapeHtml`.
- Checklist §8 mới được kiểm bằng kịch bản tự động (quest, dungeon, combat, menu, save, đổi zone, chết/hồi sinh); cảm giác điều khiển cần người chơi thử.
