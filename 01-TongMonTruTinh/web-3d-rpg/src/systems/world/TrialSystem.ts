import * as THREE from 'three';
import { sideXp } from '../../core/enemyScaling';
import { L, tr } from '../../core/i18n';
import { getOpenWorldRegion, OPEN_WORLD_REGIONS, type OpenWorldRegionId, type OpenZoneBlueprint, type PoiBlueprint } from '../../core/openWorldGenerator';
import { trialReward } from '../../core/poiTrials';
import { setFlag } from '../../core/quest/questEngine';
import { TRIAL_RULES, type TrialState } from '../../core/trials';
import { SEAL_HINTS } from '../../data/zones/seals';
import type { WorldBuildResult } from '../../engine/worldTypes';
import type { GameApp } from '../../game/gameApp';
import type { QuestInteraction } from '../../game/questWorld';
import { buildStage, TRIAL_NAMES, TRIAL_RULES_TEXT, type TrialStage } from './trials/stage';
import { disposeOwned, flatDist } from './zoneMechanics/types';

const BUILD_RANGE = 300;
const DROP_RANGE = 360;
/** Seconds the qi of a zone's art stays with the player: enough to walk back from the node to the gate. */
const ATTUNED_TIME = 120;

interface TrialSite {
  spec: PoiBlueprint;
  trial: NonNullable<PoiBlueprint['trial']>;
  pos: THREE.Vector3;
  layout: unknown;
  built: { root: THREE.Group; stage: TrialStage; seal: THREE.Group | null; orb: THREE.MeshBasicMaterial } | null;
  open: boolean;
  sink: number;
}

/** The trials of the open zones: builds those near the player and runs the one being tried. */
export class TrialSystem {
  private readonly group = new THREE.Group();
  private sites: TrialSite[] = [];
  private zoneId: OpenWorldRegionId = 'sanctuary';
  private world: WorldBuildResult | null = null;
  private run: { site: TrialSite; state: TrialState; touch: number | null } | null = null;
  private attuned = 0;
  private scan = 0;

  constructor(private readonly app: GameApp) {
    app.scene.add(this.group);
    app.bus.on((e) => {
      if (e.type === 'signal' && e.key.startsWith('mechanic:')) this.attuned = ATTUNED_TIME;
    });
  }

  clear(): void {
    this.sites.forEach((s) => this.drop(s));
    this.sites = [];
    this.run = null;
    this.world = null;
    this.attuned = 0;
  }

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.zoneId = zoneId;
    this.world = world;
    this.scan = 0;
    for (const spec of (world.blueprint as OpenZoneBlueprint).pois) {
      if (!spec.trial) continue;
      const pos = new THREE.Vector3(spec.x, world.getGroundHeight(spec.x, spec.z), spec.z);
      this.sites.push({ spec, trial: spec.trial, pos, layout: null, built: null, open: !spec.trial.sealed || this.isDone(spec.id), sink: 0 });
    }
    // Climbers stand on the steps of a trial like on any other ground.
    const plain = world.getWalkableHeight ?? ((x: number, z: number) => world.getGroundHeight(x, z));
    world.getWalkableHeight = (x, z, y) => {
      let h = plain(x, z, y);
      for (const s of this.sites) {
        if (!s.built?.stage.surface || Math.abs(s.pos.x - x) > 20 || Math.abs(s.pos.z - z) > 20) continue;
        h = Math.max(h, s.built.stage.surface(x, z, y) ?? h);
      }
      return h;
    };
  }

  private isDone(id: string): boolean {
    return this.app.quests.hasFlag(id);
  }

  private raise(site: TrialSite): void {
    const world = this.world!;
    const { pos, trial, spec } = site;
    const root = new THREE.Group();
    root.position.copy(pos);
    const stone = new THREE.MeshStandardMaterial({ color: 0x8b867a, roughness: 0.9 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 1.1, 8), stone);
    base.position.y = 0.4;
    base.castShadow = true;
    const orb = new THREE.MeshBasicMaterial({ color: this.isDone(spec.id) ? 0x64748b : 0xffc66b });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), orb);
    gem.position.y = 1.7;
    root.add(base, gem);
    site.layout ??= TRIAL_RULES[trial.kind].generate(trial.seed);
    const stage = buildStage(trial.kind, { app: this.app, pos, root, ground: (dx, dz) => world.getGroundHeight(pos.x + dx, pos.z + dz) - pos.y }, site.layout);
    site.built = { root, stage, seal: site.open ? null : this.buildSeal(root), orb };
    stage.show(null, 1);
    this.group.add(root);
  }

  /** Five standing slabs shut the pedestal in. */
  private buildSeal(root: THREE.Group): THREE.Group {
    const seal = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.4, 0.42), new THREE.MeshStandardMaterial({ color: 0x5f5c55, roughness: 0.95 }));
      const rune = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 6, 24), new THREE.MeshBasicMaterial({ color: 0x5ff2e0 }));
      const a = (i / 5) * Math.PI * 2;
      slab.position.set(Math.sin(a) * 1.75, 1.4, Math.cos(a) * 1.75);
      slab.rotation.y = a;
      slab.castShadow = true;
      rune.position.set(0, 0.5, 0.23);
      slab.add(rune);
      seal.add(slab);
    }
    root.add(seal);
    return seal;
  }

  private drop(site: TrialSite): void {
    if (!site.built) return;
    this.group.remove(site.built.root);
    disposeOwned([site.built.root]);
    site.built = null;
  }

  // --- Interaction ----------------------------------------------------------------------------

  findInteraction(pos: THREE.Vector3): QuestInteraction | null {
    const { run } = this;
    if (run) {
      const piece = run.site.built?.stage.touch?.(run.state);
      return piece ? { label: piece.label, distance: 1, action: () => (run.touch = piece.index) } : null;
    }
    for (const s of this.sites) {
      const distance = flatDist(pos, s.pos);
      if (!s.built || distance > 3.8 || Math.abs(pos.y - s.pos.y) > 4) continue;
      const name = L(TRIAL_NAMES[s.trial.kind]);
      if (!s.open) {
        const how = tr(`Cổng đá phong ấn: ${SEAL_HINTS[this.zoneId].vi}.`, `Sealed: ${SEAL_HINTS[this.zoneId].en}.`);
        return { label: tr(`🔒 ${name} (đang phong ấn)`, `🔒 ${name} (sealed)`), distance, action: () => this.app.hud.showToast(how) };
      }
      return { label: tr(`[E] Thử luyện: ${name}`, `[E] Trial: ${name}`), distance, action: () => this.start(s) };
    }
    return null;
  }

  private start(site: TrialSite): void {
    if (site.trial.kind === 'rings' && !this.app.vistas.mayFly()) {
      this.app.vistas.explainFlight();
      return;
    }
    if (site.trial.kind === 'parry' && !this.app.quests.requireInput('mastery')) return;
    this.run = { site, state: TRIAL_RULES[site.trial.kind].start(site.layout), touch: null };
    this.app.hud.showToast(L(TRIAL_RULES_TEXT[site.trial.kind]));
  }

  // --- Per frame ------------------------------------------------------------------------------

  update(dt: number): void {
    const { app } = this;
    this.attuned = Math.max(0, this.attuned - dt);
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = 0.4;
      // One a time: each stage is a few milliseconds of work.
      const next = this.sites.find((s) => !s.built && flatDist(app.playerPos, s.pos) < BUILD_RANGE);
      if (next) this.raise(next);
      for (const s of this.sites) if (s.built && s !== this.run?.site && flatDist(app.playerPos, s.pos) > DROP_RANGE) this.drop(s);
    }
    const key = this.attuned > 0 || app.mechanics.attuned();
    for (const s of this.sites) {
      if (!s.built) continue;
      if (!s.open && key && flatDist(app.playerPos, s.pos) < 14) this.unseal(s);
      if (s.built.seal && s.open) this.sinkSeal(s, dt);
      if (s !== this.run?.site && flatDist(app.playerPos, s.pos) < 80) s.built.stage.show(null, dt);
    }
    this.step(dt);
  }

  private unseal(site: TrialSite): void {
    site.open = true;
    this.app.audio.playGateOpen();
    this.app.vfx.spawnShockwave(site.pos, 5, 0x5ff2e0, 0.8);
    this.app.hud.showToast(tr('Linh lực của vùng đất đã mở cổng đá!', 'The power of the land opens the stone gate!'));
  }

  private sinkSeal(site: TrialSite, dt: number): void {
    const { root, seal } = site.built!;
    site.sink += dt * 2.2;
    seal!.position.y = -site.sink;
    if (site.sink < 3.6) return;
    root.remove(seal!);
    disposeOwned([seal!]);
    site.built!.seal = null;
  }

  private step(dt: number): void {
    const { run, app } = this;
    if (!run?.site.built) return;
    const { stage } = run.site.built;
    const rule = TRIAL_RULES[run.site.trial.kind];
    const input = stage.read(run.state);
    if (run.touch !== null) {
      input.touch = run.touch;
      run.touch = null;
      app.audio.playCoinPickup();
      app.playerAnimator?.playOnce('interact', 0.3, 1.6);
    }
    if (input.through !== undefined) app.audio.playOrbCollect();
    if (input.at !== undefined) app.audio.playOrbCollect();
    run.state = rule.step(run.site.layout, run.state, input, dt);
    stage.show(run.state, dt);
    if (run.state.status !== 'run') {
      this.finish(run.state.status === 'won', run.state.time <= 0 ? tr('Hết giờ, thử luyện thất bại.', 'Out of time, the trial failed.') : tr('Thử luyện thất bại. Làm lại được ngay.', 'The trial failed. Try again at once.'));
      return;
    }
    if (app.player.hp <= 0 || flatDist(app.playerPos, run.site.pos) > stage.reach) {
      this.finish(false, tr('Đã rời thử luyện.', 'You left the trial.'));
      return;
    }
    const timed = Number.isFinite(run.state.time);
    app.hud.setMechanicWidget({
      icon: timed ? '⏳' : '🧩',
      label: L(TRIAL_NAMES[run.site.trial.kind]),
      value: timed ? run.state.time / rule.limit : 1,
      color: '#fde047',
      hint: stage.hint(run.state),
      alert: timed && run.state.time < Math.min(10, rule.limit * 0.3),
    });
  }

  private finish(won: boolean, message: string): void {
    const { app } = this;
    const { site } = this.run!;
    this.run = null;
    site.built?.stage.show(null, 0);
    if (!won) {
      app.hud.showToast(message);
      return;
    }
    const first = !this.isDone(site.spec.id);
    const r = trialReward(getOpenWorldRegion(this.zoneId).tierLevel, first, sideXp(OPEN_WORLD_REGIONS.findIndex((z) => z.id === this.zoneId)));
    setFlag(app.quests.progress.journal, site.spec.id);
    site.built?.orb.color.setHex(0x64748b);
    app.skillForge.skillPoints += r.skillPoints;
    app.story.grantQuestBasics({ xp: r.xp, spiritStones: r.stones, pills: first ? 1 : 0 });
    app.vfx.spawnShockwave(site.pos, 7, 0xfde047, 0.8);
    app.audio.playBreakthrough();
    app.bus.emit({ type: 'signal', key: 'poi:trial', count: 1 });
    app.hud.showToast(first ? tr('🏮 Vượt thử luyện! +1 điểm tu luyện', '🏮 Trial cleared! +1 skill point') : tr('🏮 Vượt thử luyện lần nữa.', '🏮 Trial cleared again.'));
  }
}
