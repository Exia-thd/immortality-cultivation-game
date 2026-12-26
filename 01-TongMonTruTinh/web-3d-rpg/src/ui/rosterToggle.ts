import { tr } from '../core/i18n';
import { ALL_HERO_IDS } from '../core/genshinMechanics';
import { isPureStyle, RosterMode, saveRosterMode } from '../data/heroes/styles';

const PURE_COUNT = ALL_HERO_IDS.filter(isPureStyle).length;

/** "Pure xianxia / everything" switch shared by hero select, squad and wardrobe. */
export function rosterToggleHtml(mode: RosterMode, showCounts = true): string {
  const count = (n: number): string => (showCounts ? ` (${n})` : '');
  return `<div class="diff-pill-row roster-toggle" role="group" aria-label="${tr('Lọc phong cách', 'Style filter')}">
    <button class="diff-pill ${mode === 'pure' ? 'active' : ''}" data-roster="pure">${tr('Thuần Tiên Hiệp', 'Pure Xianxia')}${count(PURE_COUNT)}</button>
    <button class="diff-pill ${mode === 'all' ? 'active' : ''}" data-roster="all">${tr('Tất Cả', 'All')}${count(ALL_HERO_IDS.length)}</button>
  </div>`;
}

export function bindRosterToggle(root: HTMLElement, state: { rosterMode: RosterMode }, onChange: () => void): void {
  root.querySelectorAll<HTMLElement>('[data-roster]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode: RosterMode = btn.dataset.roster === 'pure' ? 'pure' : 'all';
      if (mode === state.rosterMode) return;
      state.rosterMode = mode;
      saveRosterMode(mode);
      onChange();
    });
  });
}
