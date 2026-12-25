import { tr } from '../../core/i18n';
import {
  CORE_INFO,
  EquipmentState,
  GEAR_SLOTS,
  GearBonuses,
  GearItem,
  gearMainStats,
  MAX_GEAR_LEVEL,
  SLOT_INFO,
  SUB_INFO,
  TIER_INFO,
  upgradeCost,
} from '../../core/equipment';
import type { HudManager } from '../hudManager';

export interface GearModalInput {
  state: EquipmentState;
  bonuses: GearBonuses;
  stones: number;
  atSmith: boolean;
  onEquip(id: string): void;
  onSalvage(id: string): void;
  onUpgrade(id: string): void;
  onSocket(coreId: string): void;
  onClose(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

const pct = (v: number): string => `+${Math.round(v * 1000) / 10}%`;

function mainLine(b: Partial<GearBonuses>): string {
  const parts: string[] = [];
  if (b.atkPct) parts.push(`${tr('Công', 'Attack')} ${pct(b.atkPct)}`);
  if (b.hpPct) parts.push(`${tr('Sinh lực', 'Max HP')} ${pct(b.hpPct)}`);
  if (b.defPct) parts.push(`${tr('Phòng thủ', 'Defense')} ${pct(b.defPct)}`);
  if (b.crit) parts.push(`${tr('Bạo kích', 'Crit')} ${pct(b.crit)}`);
  if (b.elemPct) parts.push(`${tr('Nguyên tố', 'Elemental')} ${pct(b.elemPct)}`);
  if (b.steal) parts.push(`${tr('Hút máu', 'Lifesteal')} ${pct(b.steal)}`);
  return parts.join(' · ');
}

const T5_TEXT: Record<GearItem['slot'], () => string> = {
  phap_bao: () => tr('Đòn bạo kích mạnh thêm 20%', 'Critical hits deal 20% more'),
  ho_phu: () => tr('Cản một đòn chí tử mỗi phút', 'Stops one lethal hit per minute'),
  ngoc_boi: () => tr('Hút máu thêm 3%', '3% more lifesteal'),
};

function describe(item: GearItem): HTMLElement {
  const info = TIER_INFO[item.tier];
  const box = el('div', 'gear-info');
  const name = el('strong', '', `${SLOT_INFO[item.slot].icon} ${tr(SLOT_INFO[item.slot].vi, SLOT_INFO[item.slot].en)} · ${tr(info.vi, info.en)}${item.level ? ` +${item.level}` : ''}`);
  name.style.color = info.color;
  box.append(name, el('div', 'gear-main', mainLine(gearMainStats(item))));
  if (item.subs.length) box.append(el('div', 'gear-subs', item.subs.map((s) => `${tr(SUB_INFO[s.stat].vi, SUB_INFO[s.stat].en)} ${pct(s.value)}`).join(' · ')));
  if (item.tier === 5) box.append(el('div', 'gear-special', T5_TEXT[item.slot]()));
  if (item.core) {
    const c = CORE_INFO[item.core.kind];
    box.append(el('div', 'gear-special', `[L] ${c.icon} ${item.core.name}: ${tr(c.effect.vi, c.effect.en)}`));
  }
  return box;
}

function button(label: string, onClick: () => void, disabled = false): HTMLButtonElement {
  const b = el('button', 'diff-pill', label);
  b.disabled = disabled;
  b.addEventListener('click', onClick);
  return b;
}

export function openGearModal(hud: HudManager, input: GearModalInput): void {
  const { state, atSmith } = input;
  const scroll = hud.modalEl.querySelector('.gear-body')?.scrollTop ?? 0;
  hud.openCustomModal('gear-mode', (host) => {
    const card = el('div', 'modal-card quest-log gear-card');
    const head = el('div', 'quest-log-head');
    const close = el('button', 'btn-secondary', tr('Đóng [Esc]', 'Close [Esc]'));
    close.addEventListener('click', input.onClose);
    head.append(el('h2', '', atSmith ? tr('Lò Rèn Lão Thiết', 'Old Iron’s Forge') : tr('Trang Bị Đội', 'Party Gear')), close);
    card.append(head, el('p', 'gear-total', mainLine(input.bonuses) || tr('Chưa có trang bị. Boss, tiểu boss và rương vàng trong Bí Cảnh rơi trang bị.', 'No gear yet. Bosses, lieutenants and gold chests in the Secret Realm drop it.')));
    card.append(el('p', 'quest-entry-type', `💎 ${input.stones} · ⚙️ ${tr('Tinh Thiết', 'Refined iron')} ${state.shards}${atSmith ? '' : ` · ${tr('Cường hóa và tách đồ ở Lão Thiết, Thanh Vân Sơn Môn', 'Upgrade and salvage at Old Iron, Azure Cloud Gate')}`}`));

    const body = el('div', 'quest-log-body gear-body');
    const upgrade = (item: GearItem): HTMLButtonElement => {
      if (item.level >= MAX_GEAR_LEVEL) return button(tr('Tối đa', 'Max'), () => {}, true);
      const c = upgradeCost(item);
      return button(`🔨 ${c.stones} 💎 · ${c.shards} ⚙️`, () => input.onUpgrade(item.id), input.stones < c.stones || state.shards < c.shards);
    };
    for (const slot of GEAR_SLOTS) {
      const item = state.equipped[slot];
      const row = el('div', 'gear-row gear-equipped');
      if (item) {
        const acts = el('div', 'gear-acts');
        if (atSmith) acts.append(upgrade(item));
        row.append(describe(item), acts);
      } else row.append(el('div', 'quest-log-empty', `${SLOT_INFO[slot].icon} ${tr(SLOT_INFO[slot].vi, SLOT_INFO[slot].en)}: ${tr('trống', 'empty')}`));
      body.append(row);
    }

    if (state.cores.length) {
      body.append(el('h3', '', tr('Yêu Đan (gắn vào Ngọc Bội, dùng bằng [L])', 'Demon Cores (socket in the pendant, use with [L])')));
      for (const c of state.cores) {
        const info = CORE_INFO[c.kind];
        const row = el('div', 'gear-row');
        const text = el('div', 'gear-info');
        text.append(el('strong', '', `${info.icon} ${c.name}`), el('div', 'gear-subs', tr(info.effect.vi, info.effect.en)));
        const acts = el('div', 'gear-acts');
        acts.append(button(tr('Gắn', 'Socket'), () => input.onSocket(c.id), !state.equipped.ngoc_boi));
        row.append(text, acts);
        body.append(row);
      }
    }

    body.append(el('h3', '', `${tr('Túi', 'Bag')} (${state.bag.length})`));
    for (const item of [...state.bag].sort((a, b) => b.tier - a.tier || b.level - a.level)) {
      const row = el('div', 'gear-row');
      const acts = el('div', 'gear-acts');
      acts.append(button(tr('Đeo', 'Equip'), () => input.onEquip(item.id)));
      if (atSmith) acts.append(upgrade(item), button(tr('Tách', 'Salvage'), () => input.onSalvage(item.id)));
      row.append(describe(item), acts);
      body.append(row);
    }
    card.append(body);
    host.append(card);
    body.scrollTop = scroll;
  });
}
