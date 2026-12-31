import * as THREE from 'three';
import { canAttemptBreakthrough } from '../../core/combatMath';
import { learnedBy, LESSONS, pickLesson, type Lesson, type LessonContext } from '../../core/cultivation/lessons';
import { showsArrow } from '../../core/exploration';
import { getQuestStatus } from '../../core/quest/questEngine';
import { TUTORIAL_QUEST_ID } from '../../data/quests/quests';
import { GridMap } from '../../core/gridPath';
import { tr } from '../../core/i18n';
import type { WorldBuildResult } from '../../engine/worldTypes';
import { questColor } from '../../core/quest/questColors';
import type { GameEvent } from '../../core/quest/questTypes';
import { GuideOverlay, type PointerTarget } from '../../ui/panels/GuideOverlay';
import type { GameApp } from '../../game/gameApp';

/** A calm lesson nobody follows steps aside after this long, so it never nags. */
const LESSON_PATIENCE = 45;
const WIND_TIME = 5;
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
  private wind = 0;
  private gust = 0;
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
      grounded: Boolean(app.world?.isOpenWorld) && !app.vistas.mayFly(),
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
    if (!busy) this.overlay.point(this.arrowShown() ? this.target : null, app.camera, app.playerPos);
    if (this.wind > 0) this.blow(dt);
  }

  private arrowShown(): boolean {
    const { quests, settings, world } = this.app;
    return showsArrow(settings.guideArrow, {
      openWorld: Boolean(world?.isOpenWorld),
      beginner: getQuestStatus(quests.progress.journal, TUTORIAL_QUEST_ID) !== 'completed',
      veteran: quests.progress.explore.veteran,
      led: Boolean(quests.guideNpcId),
    });
  }

  /** A few seconds of wind and petals towards the objective. */
  callWind(): void {
    this.target = this.findTarget();
    if (!this.target) {
      this.app.hud.showToast(tr('Gió lặng: chưa có mục tiêu nào để dẫn tới.', 'The air is still: there is no objective to lead to.'));
      return;
    }
    this.wind = WIND_TIME;
    this.gust = 0;
    this.app.audio.playDash();
  }

  private blow(dt: number): void {
    const { app, target } = this;
    this.wind -= dt;
    this.gust -= dt;
    if (!target || this.gust > 0) return;
    this.gust = 0.05;
    const way = new THREE.Vector3(target.x - app.playerPos.x, 0, target.z - app.playerPos.z);
    const left = way.length();
    if (left < 4) {
      this.wind = 0;
      return;
    }
    way.divideScalar(left);
    const age = WIND_TIME - this.wind;
    // The head of the gust runs ahead of the player and starts over.
    const head = Math.min(left, 2 + ((age * 15) % 32));
    const sway = Math.sin(age * 5) * 1.3;
    const at = app.playerPos.clone().addScaledVector(way, head);
    at.x -= way.z * sway;
    at.z += way.x * sway;
    if (app.world) at.y = Math.max(app.playerPos.y, app.world.getGroundHeight(at.x, at.z)) + 1.5 + Math.sin(age * 3.1) * 0.5;
    app.vfx.spawnGuideWind(at, way);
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
