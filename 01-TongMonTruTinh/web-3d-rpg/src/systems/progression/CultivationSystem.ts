import { achievementValue, ACHIEVEMENTS, canClaimAchievement, claimAchievement, hasTitle, type Gauges, type Prize } from '../../core/cultivation/achievements';
import { alchemyRank, brew, canBrew, drinkElixir, RECIPES, spiritPillXp, tickElixirs, type RecipeId } from '../../core/cultivation/alchemy';
import { pointsEarned, pointsLeft, raiseAttr, resetAttrs } from '../../core/cultivation/attributes';
import { claimDaily, count, DAILY_CHEST_ID, dailyTasks, isDailyDone, localDay, rollDay, type DailyTask } from '../../core/cultivation/daily';
import { trimAttrs } from '../../core/cultivation/save';
import type { AttrId, CounterId, CultivationState, ElixirId } from '../../core/cultivation/state';
import { tr } from '../../core/i18n';
import { addItem } from '../../core/quest/questEngine';
import type { GameEvent } from '../../core/quest/questTypes';
import { ITEMS } from '../../data/quests/items';
import { openCultivationWindow, type CultivationTab } from '../../ui/panels/CultivationWindow';
import { buildAdvice } from './advice';
import type { GameApp } from '../../game/gameApp';

const SIGNAL_COUNTERS: Readonly<Record<string, CounterId>> = {
  execute: 'execute',
  parry: 'parry',
  chest: 'chest',
  waypoint: 'waypoint',
  'quest:main': 'main_quest',
  'quest:side': 'side_quest',
  upgrade: 'upgrade',
  floor: 'floor',
  'poi:trial': 'trial',
};

/** Attributes, alchemy, daily work, achievements and the window that shows them. */
export class CultivationSystem {
  private tab: CultivationTab = 'todo';
  private slowTimer = 0;
  /** Prizes already announced, so each is only mentioned once. */
  private announced = new Set<string>();

  constructor(private readonly app: GameApp) {
    app.bus.on((event) => this.onEvent(event));
  }

  get state(): CultivationState {
    return this.app.quests.progress.cultivation;
  }

  gauges(): Gauges {
    const { level, realmIndex, highestMapCleared } = this.app.player;
    return { level, realm: realmIndex, highestFloor: highestMapCleared };
  }

  tasks(): DailyTask[] {
    return dailyTasks(this.state.daily.day, this.app.player.level);
  }

  /** After a save was loaded or a new game started. */
  onLoad(): void {
    const { state, app } = this;
    trimAttrs(state, pointsEarned(app.player.level));
    // Deeds from before they were counted.
    const known: Partial<Record<CounterId, number>> = {
      kill: app.player.defeatedEnemies,
      side_quest: app.quests.villageQuestsDone(),
      waypoint: app.unlockedWaypoints.size - 1,
      main_quest: app.quests.mainQuestsDone(),
    };
    for (const id of Object.keys(known) as CounterId[]) state.counters[id] = Math.max(state.counters[id] ?? 0, known[id]!);
    rollDay(state, localDay());
    this.announced = new Set(this.claimable());
    this.updateBadge();
  }

  private onEvent(e: GameEvent): void {
    const c = this.state;
    if (e.type === 'enemy:defeated') {
      count(c, 'kill');
      if (e.isBoss) count(c, 'boss');
      else if (e.enemyKind === 'miniboss') count(c, 'miniboss');
    } else if (e.type === 'item:collected' && e.itemId === 'linh_thao') count(c, 'herb', e.count);
    else if (e.type === 'signal') {
      const id = Object.hasOwn(SIGNAL_COUNTERS, e.key) ? SIGNAL_COUNTERS[e.key] : undefined;
      if (id) count(c, id, e.count);
    }
  }

  tick(dt: number): void {
    for (const id of tickElixirs(this.state, dt)) {
      this.app.gear.refresh();
      const r = RECIPES.find((x) => x.id === id)!;
      this.app.hud.showToast(tr(`${r.icon} ${r.name.vi} đã hết tác dụng.`, `${r.icon} ${r.name.en} has worn off.`));
    }
    this.slowTimer += dt;
    if (this.slowTimer < 1) return;
    this.slowTimer = 0;
    rollDay(this.state, localDay());
    for (const id of this.claimable()) {
      if (this.announced.has(id)) continue;
      this.announced.add(id);
      this.app.hud.showToast(tr('🎁 Có phần thưởng chờ nhận: mở Sổ Tu Luyện [Tab]', '🎁 A reward is waiting: open the Cultivation Book [Tab]'));
    }
    this.updateBadge();
  }

  /** Ids of every daily task and achievement ready to be collected. */
  claimable(): string[] {
    const c = this.state;
    const g = this.gauges();
    const tasks = this.tasks();
    const daily = tasks.filter((t) => isDailyDone(c, t) && !c.daily.claimed.includes(t.id)).map((t) => `${c.daily.day}:${t.id}`);
    if (tasks.every((t) => isDailyDone(c, t)) && !c.daily.claimed.includes(DAILY_CHEST_ID)) daily.push(`${c.daily.day}:${DAILY_CHEST_ID}`);
    return [...daily, ...ACHIEVEMENTS.filter((a) => canClaimAchievement(a, c, g)).map((a) => `${a.id}:${a.tiers.filter((t) => achievementValue(a, c, g) >= t).length}`)];
  }

  pointsLeft(): number {
    return pointsLeft(this.state, this.app.player.level);
  }

  updateBadge(): void {
    this.app.hud.setBookBadge(this.claimable().length + (this.pointsLeft() > 0 ? 1 : 0));
  }

  canBrewAnything(): boolean {
    return RECIPES.some((r) => canBrew(r, this.app.quests.progress.inventory, this.state.alchemyXp));
  }

  open(tab: CultivationTab = this.tab): void {
    const { app } = this;
    if (app.mode !== 'playing' || app.isZoneLoading) return;
    this.tab = tab;
    app.keys.clear();
    app.cameraRig.exitLock(true);
    this.updateBadge();
    openCultivationWindow(app.hud, {
      tab,
      player: app.player,
      state: this.state,
      inventory: app.quests.progress.inventory,
      gauges: this.gauges(),
      tasks: this.tasks(),
      pointsLeft: this.pointsLeft(),
      advice: buildAdvice(app),
      onTab: (t) => this.open(t),
      onRaise: (id, n) => this.raise(id, n),
      onBrew: (id) => this.brew(id),
      onDrink: (id) => this.drink(id),
      onClaimDaily: (id) => this.collect(claimDaily(this.state, id, this.tasks())),
      onClaimAchievement: (id) => this.collect(claimAchievement(id, this.state, this.gauges())),
      onTitle: (id) => this.wear(id),
      onLessons: (off) => {
        this.state.lessonsOff = off;
        this.changed();
      },
      onReplayLessons: () => {
        this.state.lessons = [];
        this.state.lessonsOff = false;
        app.cameraControl.closeModalAndResume(true);
        app.session.persistProgress();
      },
      onClose: () => app.cameraControl.closeModalAndResume(true),
    });
  }

  /** Stats, save and window after any change made in the window. */
  private changed(): void {
    this.app.gear.refresh();
    this.app.session.persistProgress();
    this.open();
  }

  private raise(id: AttrId, n: number): void {
    if (raiseAttr(this.state, id, this.app.player.level, n) === 0) return;
    this.app.audio.playCoinPickup();
    this.app.guide.note('attr');
    this.changed();
  }

  private brew(id: RecipeId): void {
    const { app, state } = this;
    const before = alchemyRank(state.alchemyXp);
    const portions = brew(id, app.quests.progress.inventory, state, Math.random);
    if (portions === 0) return;
    count(state, 'craft');
    if (id === 'hoi_nguyen') app.player.pills += 2 * portions;
    else if (id === 'luyen_thiet') app.gear.state.shards += 3 * portions;
    else if (id === 'ngo_dao') app.skillForge.skillPoints += portions;
    else if (id === 'tu_linh') app.progression.grantPlayerXp(spiritPillXp(app.player.level) * portions);
    app.audio.playHeal();
    const r = RECIPES.find((x) => x.id === id)!;
    app.hud.showToast(
      portions > 1 ? tr(`${r.icon} Đan thành thượng phẩm: ${r.name.vi} ×2!`, `${r.icon} A perfect batch: ${r.name.en} ×2!`) : tr(`${r.icon} Luyện thành ${r.name.vi}.`, `${r.icon} Brewed ${r.name.en}.`)
    );
    const rank = alchemyRank(state.alchemyXp);
    if (rank > before) app.hud.showToast(tr(`⚗️ Đan thuật lên bậc ${rank}!`, `⚗️ Alchemy rank ${rank}!`));
    app.guide.note('craft');
    this.changed();
  }

  private drink(id: ElixirId): void {
    if (!drinkElixir(this.state, id)) return;
    if (id === 'tay_tuy') {
      resetAttrs(this.state);
      this.tab = 'hero';
    }
    this.app.audio.playHeal();
    this.changed();
  }

  private wear(id: string | null): void {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    this.state.title = a && hasTitle(a, this.state) ? a.id : null;
    this.changed();
  }

  private collect(prize: Prize | null): void {
    if (!prize) return;
    const { app } = this;
    const parts: string[] = [];
    if (prize.stones) {
      app.player.spiritStones += prize.stones;
      parts.push(`+${prize.stones} 💎`);
    }
    if (prize.pills) {
      app.player.pills += prize.pills;
      parts.push(`+${prize.pills} 🧪`);
    }
    if (prize.skillPoints) {
      app.skillForge.skillPoints += prize.skillPoints;
      parts.push(tr(`+${prize.skillPoints} điểm tu luyện`, `+${prize.skillPoints} skill points`));
    }
    for (const { itemId, count: n } of prize.items ?? []) {
      addItem(app.quests.progress.inventory, itemId, n);
      parts.push(`${ITEMS[itemId].icon} ×${n}`);
    }
    if (prize.xpShare) {
      const xp = Math.round(app.player.xpToNext * prize.xpShare);
      parts.push(`+${xp} XP`);
      app.progression.grantPlayerXp(xp);
    }
    app.audio.playChestOpen();
    app.hud.showToast(`🎁 ${parts.join(' · ')}`);
    this.changed();
  }
}
