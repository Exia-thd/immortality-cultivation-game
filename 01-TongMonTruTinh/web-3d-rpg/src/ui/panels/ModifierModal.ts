import { tr } from '../../core/i18n';
import type { DungeonModifier } from '../../core/dungeonModifiers';
import type { HudManager } from '../hudManager';

export function openModifierModal(
  hud: HudManager,
  input: { floor: number; pick: number; total: number; choices: readonly DungeonModifier[]; onPick(m: DungeonModifier): void; onCancel(): void }
): void {
  hud.openCustomModal('modifier-mode', (host) => {
    const card = document.createElement('div');
    card.className = 'modal-card modifier-card';
    const title = document.createElement('h2');
    title.textContent = tr(`Tầng #${input.floor}: chọn Dị Tượng ${input.pick}/${input.total}`, `Floor #${input.floor}: choose an omen ${input.pick}/${input.total}`);
    const sub = document.createElement('p');
    sub.textContent = tr('Dị tượng càng khó, cơ hội rơi trang bị bậc cao càng lớn.', 'The harsher the omen, the better the odds of high-tier gear.');
    const grid = document.createElement('div');
    grid.className = 'modifier-grid';
    for (const m of input.choices) {
      const b = document.createElement('button');
      b.className = 'modifier-choice';
      for (const [cls, text] of [
        ['modifier-icon', m.icon],
        ['modifier-name', tr(m.name.vi, m.name.en)],
        ['modifier-effect', tr(m.effect.vi, m.effect.en)],
        ['modifier-loot', `${tr('Loot', 'Loot')} +${Math.round(m.loot * 100)}%`],
      ]) {
        const d = document.createElement('div');
        d.className = cls;
        d.textContent = text;
        b.append(d);
      }
      b.addEventListener('click', () => input.onPick(m));
      grid.append(b);
    }
    const cancel = document.createElement('button');
    cancel.className = 'btn-secondary';
    cancel.textContent = tr('Quay lại', 'Go back');
    cancel.addEventListener('click', input.onCancel);
    card.append(title, sub, grid, cancel);
    host.append(card);
  });
}
