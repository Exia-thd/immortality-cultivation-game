import * as THREE from 'three';
import { canAttemptBreakthrough } from '../../core/combatMath';
import { learnedBy, LESSONS, pickLesson, type Lesson, type LessonContext } from '../../core/cultivation/lessons';
import { GridMap } from '../../core/gridPath';
import { tr } from '../../core/i18n';
import type { WorldBuildResult } from '../../engine/worldTypes';
import { questColor } from '../../core/quest/questColors';
import type { GameEvent } from '../../core/quest/questTypes';
import { GuideOverlay, type PointerTarget } from '../../ui/panels/GuideOverlay';
import type { GameApp } from '../../game/gameApp';

/** A calm lesson nobody follows steps aside after this long, so it never nags. */
const LESSON_PATIENCE = 45;
const FIRST_LESSONS = new Set(['look', 'move', 'talk', 'attack']);

/** Teaches one thing at the moment it is needed, and points at the current objective. */
export class GuideSystem {
  private readonly overlay: GuideOverlay;
  private timer = 0;
  private shown: Lesson | null = null;
  private shownFor = 0;
  private turned = 0;
  private walked = 0;
  private lastYaw: number | null = null;
  private readonly lastPos = new THREE.Vector3();
  private target: PointerTarget | null = null;
  private readonly at = new THREE.Vector3();

  constructor(private readonly app: GameApp) {
    this.overlay = new GuideOverlay(app.hud.hudWrap);
    app.bus.on((e) => this.onEvent(e));
  }

  private onEvent(e: GameEvent): void {
    if (e.type === 'enemy:defeated') this.note('kill');
    else if (e.type === 'npc:talked' || e.type === 'item:collected' || e.type === 'interact') this.note('talk');
    else if (e.type === 'realm:reached') this.note('realm');
    else if (e.type === 'signal') this.note(e.key === 'chest' || e.key === 'waypoint' ? 'talk' : e.key);
  }

  private context(): LessonContext {
    const { app } = this;
    const p = app.player;
    return {
      open: new Set(app.quests.progress.unlockedInputs),
      level: p.level,
      hpRatio: p.hp > 0 ? p.hp / Math.max(1, p.maxHp) : 1,
      mp: p.mp,
      pills: p.pills,
      inFight: app.combatFocusTimer > 0 || app.enemies.enemies.some((e) => e.state !== 'dead' && e.position.distanceToSquared(app.playerPos) < 14 * 14),
      inDungeon: !app.world?.isOpenWorld,
      nearInteraction: false,
      nearBrokenFoe: Boolean(app.enemies.getExecutableEnemy(app.playerPos, 9)),
      canBreakThrough: !app.tribulation?.active && canAttemptBreakthrough(p).ok,
      attrPoints: app.cultivation.pointsLeft(),
      skillPoints: app.skillForge.skillPoints,
      gearInBag: app.gear.state.bag.length > 0,
      canBrew: app.cultivation.canBrewAnything(),
      bladeSpirit: p.bladeForm === 0 ? p.bladeSpirit : 0,
    };
  }

  /** The player did something a lesson may have been waiting for. */
  note(signal: string): void {
    const { app } = this;
    if (app.mode !== 'playing' || !LESSONS.some((l) => l.on === signal)) return;
    const { lessons } = app.cultivation.state;
    const learned = learnedBy(signal, lessons, this.context());
    // The one on screen counts even if the moment has just passed.
    if (this.shown?.on === signal && !learned.includes(this.shown.id) && !lessons.includes(this.shown.id)) learned.push(this.shown.id);
    if (learned.length === 0) return;
    lessons.push(...learned);
    if (this.shown && learned.includes(this.shown.id)) {
      this.overlay.praise();
      this.shown = null;
      this.timer = -1.1;
    }
  }

  update(dt: number): void {
    const { app } = this;
    const busy = app.hud.isModalOpen() || app.isZoneLoading || app.player.hp <= 0;
    this.watchMovement(busy);
    this.timer += dt;
    if (this.timer >= 0.25) {
      if (!busy) this.teach(this.timer);
      this.timer = 0;
      this.target = this.findTarget();
    }
    this.overlay.setHidden(busy);
    if (!busy) this.overlay.point(this.target, app.camera, app.playerPos);
  }

  private watchMovement(busy: boolean): void {
    const { app } = this;
    const { yaw } = app.cameraRig;
    if (this.lastYaw !== null && !busy) {
      const step = app.playerPos.distanceTo(this.lastPos);
      this.turned += Math.abs(yaw - this.lastYaw);
      // Longer steps are teleports.
      if (step < 2) this.walked += step;
      if (this.turned > 1) {
        this.turned = 0;
        this.note('look');
      }
      if (this.walked > 5) {
        this.walked = 0;
        this.note('move');
      }
    }
    this.lastYaw = yaw;
    this.lastPos.copy(app.playerPos);
  }

  private teach(dt: number): void {
    const { state } = this.app.cultivation;
    const lesson = state.lessonsOff ? null : pickLesson(state.lessons, this.context());
    if (!lesson || lesson.id !== this.shown?.id) {
      this.shown = lesson;
      this.shownFor = 0;
      this.overlay.showLesson(lesson);
    } else {
      this.shownFor += dt;
      if (this.shownFor > LESSON_PATIENCE && !FIRST_LESSONS.has(lesson.id)) state.lessons.push(lesson.id);
    }
  }

  /** The main objective, else what the player pinned; inside the Secret Realm the next step of the floor. */
  private findTarget(): PointerTarget | null {
    const { app } = this;
    const { world } = app;
    if (!world) return null;
    if (!world.isOpenWorld) {
      const at = this.dungeonTarget();
      if (!at) return null;
      const way = this.floorMap(world).next(app.playerPos, at);
      return { x: way.x, y: at.y + 2.2, z: way.z, color: '#facc15', label: '', distance: way.length };
    }
    const markers = app.questWorld.getMarkers();
    // A person the player asked to be led to comes first; that marker carries no quest.
    const m = (app.quests.guideNpcId ? markers.find((k) => k.questId === '') : undefined) ?? markers.find((k) => k.type === 'main') ?? markers[0];
    if (!m) return null;
    return { x: m.x, y: world.getGroundHeight(m.x, m.z) + 2.6, z: m.z, color: m.color || questColor(m.type), label: m.via ? tr('Cổng', 'Gate') : '' };
  }

  private floorGrid: { world: WorldBuildResult; age: number; map: GridMap } | null = null;

  /** Drawn again now and then: crates break and gates open. */
  private floorMap(world: WorldBuildResult): GridMap {
    const known = this.floorGrid;
    if (known?.world === world && known.age++ < 16) return known.map;
    const { rooms } = world.blueprint;
    const edge = (pick: (r: (typeof rooms)[number]) => number, sign: 1 | -1): number => sign * Math.max(...rooms.map((r) => sign * pick(r))) + sign * 2;
    const map = new GridMap(world.colliders, edge((r) => r.minX, -1), edge((r) => r.minZ, -1), edge((r) => r.maxX, 1), edge((r) => r.maxZ, 1));
    this.floorGrid = { world, age: 0, map };
    return map;
  }

  private dungeonTarget(): THREE.Vector3 | null {
    const { app } = this;
    const world = app.world!;
    const { step } = app.quest;
    if (step === 'talk_elder') return world.elder.position;
    if (step === 'find_key') return world.chests.find((c) => c.grantsKey && !c.opened)?.position ?? null;
    if (step === 'enter_boss_arena') return world.bossGate.position;
    if (step === 'victory') return world.nextMapPortal.position;
    if (step === 'defeat_boss') return app.enemies.getBoss()?.position ?? null;
    let best = Infinity;
    let found = false;
    for (const e of app.enemies.enemies) {
      const d = e.position.distanceToSquared(app.playerPos);
      if (e.state === 'dead' || e.archetype.isBoss || d >= best) continue;
      best = d;
      found = true;
      this.at.copy(e.position);
    }
    return found ? this.at : null;
  }
}
