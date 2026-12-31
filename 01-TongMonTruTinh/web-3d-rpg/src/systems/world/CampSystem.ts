import * as THREE from 'three';
import { tr } from '../../core/i18n';
import type { CampBlueprint, OpenZoneBlueprint } from '../../core/openWorldGenerator';
import type { EnemySpawnBlueprint } from '../../core/worldTypes';
import type { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';

const NEAR = 80;
const FORGET = 240;
const BAIT_RADIUS = 6.5;
const WARNING = 1.1;
const BROOD_EVERY = 9;
const BROOD_MAX = 3;

interface CampState {
  /** Ambush: seconds until they strike, then `sprung`. */
  fuse: number;
  sprung: boolean;
  alarmed: boolean;
  queenDown: boolean;
  brood: number;
}

/** What makes one camp play differently from the next. The fighting itself stays with EnemyManager. */
export class CampSystem {
  private camps: CampBlueprint[] = [];
  private held = new Map<string, EnemySpawnBlueprint>();
  private readonly states = new Map<string, CampState>();
  private feud: CampBlueprint | null = null;
  private timer = 0;
  private hatched = 0;

  constructor(private readonly app: GameApp) {}

  build(bp: OpenZoneBlueprint): void {
    this.clear();
    this.camps = bp.camps;
    this.held = new Map(bp.enemySpawns.filter((s) => s.held).map((s) => [s.id, s]));
  }

  clear(): void {
    this.camps = [];
    this.held.clear();
    this.states.clear();
    this.feud = null;
  }

  update(dt: number): void {
    this.timer += dt;
    if (this.timer < 0.2) return;
    const step = this.timer;
    this.timer = 0;
    const p = this.app.playerPos;
    let feud: CampBlueprint | null = null;
    let feudAt = NEAR;
    for (const camp of this.camps) {
      const d = Math.hypot(camp.x - p.x, camp.z - p.z);
      if (d > FORGET) {
        if (this.states.has(camp.id)) this.forget(camp);
        continue;
      }
      if (d > NEAR) continue;
      if (camp.style === 'feud' && d < feudAt) [feud, feudAt] = [camp, d];
      const state = this.stateOf(camp);
      if (camp.style === 'ambush') this.stepAmbush(camp, state, d, step);
      else if (camp.style === 'nest') this.stepNest(camp, state, step);
      if (camp.style !== 'ambush') this.stepAlarm(camp, state);
    }
    if (feud !== this.feud) {
      if (this.feud) for (const e of this.foesOf(this.feud)) e.rival = null;
      this.feud = feud;
    }
    if (feud) this.pairOff(feud);
  }

  private stateOf(camp: CampBlueprint): CampState {
    let s = this.states.get(camp.id);
    if (!s) this.states.set(camp.id, (s = { fuse: -1, sprung: false, alarmed: false, queenDown: false, brood: BROOD_EVERY }));
    return s;
  }

  private foesOf(camp: CampBlueprint): EnemyEntity[] {
    return this.app.enemies.enemies.filter((e) => camp.foes.includes(e.id));
  }

  /** An ambush left behind is laid again. */
  private forget(camp: CampBlueprint): void {
    this.states.delete(camp.id);
  }

  /** One who sees the player calls all the others. */
  private stepAlarm(camp: CampBlueprint, state: CampState): void {
    const foes = this.foesOf(camp).filter((e) => e.state !== 'dead');
    const awake = foes.some((e) => e.state !== 'patrol');
    if (!awake) state.alarmed = false;
    else if (!state.alarmed && !this.app.enemies.playerHidden) {
      state.alarmed = true;
      const rest = foes.filter((e) => e.state === 'patrol');
      for (const e of rest) e.state = 'chase';
      const sentry = foes.find((e) => e.id === camp.foes[0] && e.state !== 'patrol');
      if (camp.style === 'patrol' && sentry && rest.length > 0) {
        this.app.hud.spawnFloatingNumber(sentry.position.clone().setY(sentry.position.y + 2.6), tr('🔔 BÁO ĐỘNG', '🔔 ALARM'), '#fca5a5', 19);
        this.app.audio.playAttackWarning('red');
      }
    }
  }

  private stepAmbush(camp: CampBlueprint, state: CampState, distance: number, dt: number): void {
    const { app } = this;
    if (state.sprung) return;
    if (state.fuse < 0) {
      if (distance > BAIT_RADIUS || app.player.hp <= 0 || app.qinggong.mode === 'soar') return;
      state.fuse = WARNING;
      app.vfx.spawnTelegraph(new THREE.Vector3(camp.x, app.world!.getGroundHeight(camp.x, camp.z), camp.z), 8, WARNING, 0, () => undefined);
      app.audio.playAttackWarning('red');
      app.hud.showToast(tr('⚠️ Có mùi yêu khí. Rương này là mồi!', '⚠️ You smell demons. This chest is bait!'));
      return;
    }
    state.fuse -= dt;
    if (state.fuse > 0) return;
    state.sprung = true;
    const p = app.playerPos;
    camp.foes.forEach((id, i) => {
      const spec = this.held.get(id);
      if (!spec || app.enemies.enemies.some((e) => e.id === id)) return;
      const a = (i / camp.foes.length) * Math.PI * 2 + camp.x;
      const x = p.x + Math.cos(a) * 7;
      const z = p.z + Math.sin(a) * 7;
      // Back to its hiding place when the player leaves, never to where it jumped out.
      const e = app.enemies.spawnFromBlueprint({ ...spec, x, z });
      e.streamedFrom = spec;
      e.state = 'chase';
      app.vfx.spawnBurst(e.position.clone().setY(e.position.y + 0.8), 0x6b4a35, 12);
    });
    app.cameraRig.addShake(0.2);
  }

  /** The queen keeps calling young ones until she falls; then the brood is lost for a moment. */
  private stepNest(camp: CampBlueprint, state: CampState, dt: number): void {
    const { app } = this;
    const foes = this.foesOf(camp);
    const queen = foes.find((e) => e.id === camp.foes[0]);
    if (!queen) return;
    const wave = `wave:nest:${camp.id}:`;
    const brood = app.enemies.enemies.filter((e) => e.id.startsWith(wave) && e.state !== 'dead');
    if (queen.state === 'dead') {
      if (state.queenDown) return;
      state.queenDown = true;
      for (const e of [...foes, ...brood]) {
        if (e.state === 'dead') continue;
        e.state = 'stunned';
        e.stunTimer = 3.5;
      }
      app.hud.showToast(tr('👑 Chúa tổ đã ngã, cả đàn hoảng loạn!', '👑 The queen has fallen, the brood panics!'));
      return;
    }
    state.queenDown = false;
    if (queen.state === 'patrol') return;
    state.brood -= dt;
    if (state.brood > 0 || brood.length >= BROOD_MAX) return;
    state.brood = BROOD_EVERY;
    const { x, z } = queen.homePos;
    const a = this.hatched * 2.4;
    const { eliteAffix: _affix, bulk: _bulk, ...plain } = queen.blueprint;
    const young = app.enemies.spawnFromBlueprint({
      ...plain, id: `${wave}${this.hatched++}`, kind: 'minion', modelKeyOverride: undefined, x: x + Math.cos(a) * 3, z: z + Math.sin(a) * 3,
      hpScale: queen.blueprint.hpScale * 0.3, rewardScale: 0.2, xpScale: 0.1, bulk: 0.8,
    });
    young.streamedFrom = young.blueprint;
    young.state = 'chase';
    app.vfx.spawnBurst(young.position.clone().setY(young.position.y + 0.6), 0xa3e635, 10);
  }

  private pairOff(camp: CampBlueprint): void {
    const foes = this.foesOf(camp).filter((e) => e.state !== 'dead');
    // Once anyone minds the player, the quarrel is forgotten.
    if (foes.some((e) => e.state !== 'patrol')) {
      for (const e of foes) e.rival = null;
      return;
    }
    const side = (n: number): EnemyEntity[] => foes.filter((e) => camp.foes.indexOf(e.id) % 2 === n);
    const [a, b] = [side(0), side(1)];
    a.forEach((e, i) => (e.rival = b.length ? b[i % b.length] : null));
    b.forEach((e, i) => (e.rival = a.length ? a[i % a.length] : null));
  }
}
