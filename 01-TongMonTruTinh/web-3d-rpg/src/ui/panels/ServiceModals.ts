import { canAttemptBreakthrough, computePlayerAttack, computePlayerDefense } from '../../core/combatMath';
import { MAX_MAP_ID } from '../../core/dungeonGenerator';
import { ALL_HERO_IDS, ELEMENT_BADGES } from '../../core/genshinMechanics';
import { getQuestObjective } from '../../core/questSystem';
import {
  HeroClassId,
  PartyMemberState,
  PlayerState,
  QuestState,
  SaveSlotId,
  SaveSlotSummary,
} from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { REALMS } from '../../data/realms';
import { DaoFruitDef } from '../../core/xianxiaBreakthrough';
import { filterRoster } from '../../data/heroes/styles';
import { bindRosterToggle, rosterToggleHtml } from '../rosterToggle';
import { skillIcon } from '../skillIcons';
import type { HudManager } from '../hudManager';
import { escapeHtml } from '../hudManager';

/** Elder services, end screen, Dao fruit choice, squad and save manager. */
export class ServiceModals {
  constructor(private readonly hud: HudManager) {}

  /** Opens the Hades-II style 3-Card Roguelite Dao Fruit Selection Modal! */
  openDaoFruitModal(choices: readonly DaoFruitDef[], sourceTitle: string, onPick: (fruit: DaoFruitDef) => void): void {
    const cardsHtml = choices
      .map(
        (d, idx) => `
      <button class="dao-card rarity-${d.rarity}" data-dao-idx="${idx}" style="--dao-col:${d.colorCss}">
        <div class="dao-card-rarity">${d.rarity === 'tien' ? '★ TIÊN PHẨM' : d.rarity === 'linh' ? '◆ LINH PHẨM' : '● PHÀM PHẨM'}</div>
        <div class="dao-card-icon">${d.icon}</div>
        <div class="dao-card-name">${d.name}</div>
        <div class="dao-card-desc">${d.description}</div>
      </button>`
      )
      .join('');
    this.hud.modalEl.innerHTML = `
      <div class="modal-card modal-dao-card">
        <div class="modal-title">🍑 NGỘ ĐẠO · CHỌN 1 TRONG 3 ĐẠO QUẢ BIẾN CHIÊU</div>
        <div class="modal-sub">${escapeHtml(sourceTitle)} — Hiệu lực cộng dồn giúp biến đổi lối đánh ngay lập tức!</div>
        <div class="dao-card-grid">${cardsHtml}</div>
      </div>
    `;
    this.hud.modalEl.classList.remove('hidden');
    this.hud.modalEl.querySelectorAll<HTMLButtonElement>('[data-dao-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.daoIdx);
        const picked = choices[idx];
        this.hud.closeModal();
        if (picked) onPick(picked);
      });
    });
  }

  openElderModal(
    player: PlayerState,
    quest: QuestState,
    elderInfo?: { name: string; title: string; gender: 'female' | 'male'; greeting: string },
    pillPrice = 25
  ): void {
    const bt = canAttemptBreakthrough(player);
    const atk = computePlayerAttack(player);
    const def = computePlayerDefense(player);
    const realm = REALMS[player.realmIndex];
    const obj = getQuestObjective(quest);
    const heading = elderInfo
      ? `${elderInfo.gender === 'female' ? '♀' : '♂'} ${elderInfo.name}`
      : `Trưởng Lão Thanh Vân Tông`;
    const quote = elderInfo
      ? elderInfo.greeting
      : `Mục tiêu hiện tại: ${obj.description}`;

    const heroDefs = ALL_HERO_IDS.map((id) => HERO_CLASSES[id]);
    const totalHeroes = heroDefs.length;
    const femaleCount = heroDefs.filter((h) => h.gender === 'female').length;
    const maleCount = totalHeroes - femaleCount;

    this.hud.modalEl.innerHTML = `
      <div class="modal-card">
        <h2>${heading}</h2>
        <p>"${quote}"<br/><span style="color:#94a3b8;font-size:12.5px">Đệ tử <strong>${HERO_CLASSES[player.classId].heroName}</strong> · Cảnh giới <strong>${realm.name}</strong> (Công ${atk} · Thủ ${def} · Đao Ý ${Math.floor(player.bladeSpirit)}/100)</span></p>
        <div class="modal-grid">
          <button id="m-breakthrough" class="modal-action">
            <strong>⚡ Đột Phá Cảnh Giới</strong>
            <span>${bt.reason}</span>
          </button>
          <button id="m-buy-pill" class="modal-action">
            <strong>🧪 Mua Trúc Cơ Đan (${pillPrice} Linh Thạch)</strong>
            <span>Hiện có: ${player.pills} Đan Dược · ${player.spiritStones} Linh Thạch</span>
          </button>
          <button id="m-squad-open" class="modal-action">
            <strong>👥 Đội Hình ${totalHeroes} Nhân Vật (${femaleCount} Nữ · ${maleCount} Nam)</strong>
            <span>Bikini, Hở Eo, Quần Ngắn, Kimono, Hán Phục &amp; Nạp .VRM [U]</span>
          </button>
          <button id="m-compass" class="modal-action">
            <strong>🗺️ Sơ Đồ 18 Đại Vùng & 9,999 Bí Cảnh [N]</strong>
            <span>Xem bản đồ tiến cấp T1→T6, dịch chuyển nhanh & đổi Độ Khó</span>
          </button>
          <button id="m-save-open" class="modal-action">
            <strong>💾 Lưu / Tải Tiến Trình (3 Ô Lưu) [P]</strong>
            <span>Lưu tọa độ 3D, đội hình, cảnh giới & xuất file JSON</span>
          </button>
          <button id="m-cls-hanfu" class="modal-action">
            <strong>🏮 Đổi nhanh sang Mộ Dung Cẩm (♀ Hán Phục)</strong>
            <span>Nữ Hán Phục Đỏ Vàng · Thiên Tinh Nham Sư hộ thuẫn bất hoại</span>
          </button>
        </div>
        <div style="display:flex;gap:10px">
          <button id="m-close" class="btn-primary" style="flex:1">Tiếp Tục Chiến Đấu (Esc)</button>
          <button id="m-title" class="btn-secondary">Về Màn Hình Chính</button>
        </div>
      </div>
    `;
    this.hud.modalEl.classList.remove('hidden');

    this.hud.modalEl.querySelector('#m-breakthrough')!.addEventListener('click', () => this.hud.cb.onElderBreakthrough());
    this.hud.modalEl.querySelector('#m-buy-pill')!.addEventListener('click', () => this.hud.cb.onElderBuyPill());
    this.hud.modalEl.querySelector('#m-squad-open')!.addEventListener('click', () => this.hud.cb.onOpenSquadModal());
    this.hud.modalEl.querySelector('#m-save-open')!.addEventListener('click', () => this.hud.cb.onOpenSaveModal());
    this.hud.modalEl.querySelector('#m-cls-hanfu')!.addEventListener('click', () => this.hud.cb.onElderSwitchClass('NhamSu'));
    this.hud.modalEl.querySelector('#m-compass')!.addEventListener('click', () => this.hud.cb.onOpenMapCompass());
    this.hud.modalEl.querySelector('#m-title')!.addEventListener('click', () => this.hud.cb.onReturnTitle());
    this.hud.modalEl.querySelector('#m-close')!.addEventListener('click', () => this.hud.cb.onCloseModal());
  }

  openEndModal(victory: boolean, player: PlayerState, loot: readonly string[] = []): void {
    const isOpenWorld = player.currentMapId === 0;
    const nextMap = Math.min(MAX_MAP_ID, Math.max(1, player.currentMapId + 1));
    this.hud.modalEl.innerHTML = `
      <div class="modal-card" style="text-align:center">
        <h2>${victory ? `🏆 ĐẠI THẮNG TẦNG #${player.currentMapId}!` : '💀 TRỌNG THƯƠNG RÚT LUI'}</h2>
        <p>${
          victory
            ? `${HERO_CLASSES[player.classId].heroName} đã trảm Boss Tầng #${player.currentMapId} ở cảnh giới ${REALMS[player.realmIndex].name} (Cấp ${player.level})! Truyền Tống Trận tới Tầng #${nextMap} đã mở!`
            : isOpenWorld
              ? `Linh lực cạn kiệt khi du ngoạn Đại Lục Thanh Vân! Trưởng Lão đã dùng Truyền Tống Phù đưa ngươi hồi sinh về Thanh Vân Sơn Môn (giữ nguyên cấp độ & Linh Thạch).`
              : `Linh lực cạn kiệt tại Tầng #${player.currentMapId}! Trưởng Lão đã dùng Truyền Tống Phù đưa ngươi hồi sinh về đầu tầng (giữ nguyên cấp độ & Linh Thạch).`
        }</p>
        ${loot.length ? `<ul class="end-loot">${loot.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>` : ''}
        <div style="display:flex;gap:12px;justify-content:center;margin-top:16px">
          <button id="m-end-primary" class="btn-primary">${victory ? `Tiến Vào Tầng #${nextMap} Ngay!` : isOpenWorld ? 'Hồi Sinh Tại Thanh Vân Sơn Môn' : 'Hồi Sinh Tại Đầu Tầng'}</button>
          <button id="m-end-compass" class="btn-secondary">${victory ? 'Mở Bản Đồ / Về Thế Giới Mở' : 'Mở Bản Đồ / Hạ Độ Khó'}</button>
        </div>
      </div>
    `;
    this.hud.modalEl.classList.remove('hidden');
    this.hud.modalEl.querySelector('#m-end-primary')!.addEventListener('click', () => {
      if (victory) this.hud.cb.onWarpToMap(nextMap, player.difficulty);
      else this.hud.cb.onRespawn();
    });
    this.hud.modalEl.querySelector('#m-end-compass')!.addEventListener('click', () => this.hud.cb.onOpenMapCompass());
  }

  openSquadModal(
    activeSquad: readonly HeroClassId[],
    roster: Record<HeroClassId, PartyMemberState>,
    activeClassId: HeroClassId
  ): void {
    let selectedSlot = 0;
    let genderFilter: 'all' | 'female' | 'male' = 'all';

    const render = () => {
      const slotPills = [0, 1, 2, 3]
        .map((idx) => {
          const cid = activeSquad[idx];
          const hero = cid ? HERO_CLASSES[cid] : null;
          const badge = hero ? ELEMENT_BADGES[hero.element] : null;
          return `<button class="squad-slot-pill ${idx === selectedSlot ? 'selected' : ''}" data-slot-idx="${idx}">
            [F${idx + 1}] ${badge ? badge.icon : ''} ${hero ? hero.heroName : 'Trống'}
          </button>`;
        })
        .join('');

      const rosterIds = filterRoster(ALL_HERO_IDS, this.hud.rosterMode, [...activeSquad, activeClassId]);
      const filteredIds = rosterIds.filter((cid) =>
        genderFilter === 'all' ? true : HERO_CLASSES[cid].gender === genderFilter
      );
      const femaleCount = rosterIds.filter((cid) => HERO_CLASSES[cid].gender === 'female').length;
      const maleCount = rosterIds.length - femaleCount;

      const heroCards = filteredIds
        .map((cid) => {
          const hero = HERO_CLASSES[cid];
          const badge = ELEMENT_BADGES[hero.element];
          const slotIdx = activeSquad.indexOf(cid);
          const m = roster[cid];
          const gPill =
            hero.gender === 'female'
              ? `<span class="gender-pill female">♀ Nữ</span>`
              : `<span class="gender-pill male">♂ Nam</span>`;
          return `<div class="squad-hero-card ${slotIdx >= 0 ? 'in-squad' : ''}" data-hero-id="${cid}" role="button" tabindex="0">
          <div style="display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:12.5px;gap:4px">
            <span>${badge.icon} ${hero.heroName} ${gPill} ${cid === activeClassId ? '★' : ''}</span>
            <span style="display:flex;align-items:center;gap:5px">
              <button class="vrm-mini-btn squad-vrm-upload" data-hero-id="${cid}" title="Nạp file .VRM riêng (Bikini / VRoid Hub / Booth) cho ${hero.heroName}">📂 .VRM</button>
              <span style="font-size:10.5px;color:${slotIdx >= 0 ? '#fde047' : badge.colorCss}">${slotIdx >= 0 ? `F${slotIdx + 1}` : badge.label}</span>
            </span>
          </div>
          <div style="font-size:10.5px;color:#94a3b8">${hero.styleTag} · ${hero.title}</div>
          <div style="font-size:10.5px;color:#cbd5e1">${hero.skills.map((s) => `${skillIcon(s.icon)} ${s.name}`).join(' · ')}</div>
          <div style="font-size:11px;font-weight:700;color:${hero.ultimate.colorCss}">[4] ${skillIcon(hero.ultimate.icon)} ${hero.ultimate.name}</div>
          <div style="font-size:10.5px;color:#86efac">HP: ${m ? `${Math.ceil(m.hp)}/${m.maxHp}` : hero.baseHp}</div>
        </div>`;
        })
        .join('');

      const activeSlotHeroId = activeSquad[selectedSlot] ?? activeClassId;
      const activeSlotHero = HERO_CLASSES[activeSlotHeroId];

      this.hud.modalEl.innerHTML = `
        <div class="modal-card" style="max-width:800px">
          <h2>Đội Hình</h2>
          <p style="margin-bottom:8px">Chọn ô <strong>[F1]–[F4]</strong> rồi bấm vào nhân vật. Có thể nạp file <strong>.VRM</strong> riêng cho từng người.</p>
          <div class="squad-slot-bar">${slotPills}</div>
          <div id="squad-roster" style="margin-bottom:6px">${rosterToggleHtml(this.hud.rosterMode)}</div>
          <div class="diff-pill-row" style="margin-bottom:8px">
            <button class="diff-pill squad-filter ${genderFilter === 'all' ? 'active' : ''}" data-filter="all">Nam &amp; Nữ (${rosterIds.length})</button>
            <button class="diff-pill squad-filter ${genderFilter === 'female' ? 'active' : ''}" data-filter="female">♀ Nữ Hiệp (${femaleCount})</button>
            <button class="diff-pill squad-filter ${genderFilter === 'male' ? 'active' : ''}" data-filter="male">♂ Nam Hiệp (${maleCount})</button>
          </div>
          <div class="squad-grid" style="max-height:340px;overflow-y:auto">${heroCards}</div>
          <input id="squad-vrm-file" type="file" accept=".vrm,.glb" style="display:none" />
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            <button id="m-squad-vrm-pick" class="btn-secondary" style="border-color:#f472b6;color:#fbcfe8">📂 Nạp .VRM Cho ${activeSlotHero.heroName}</button>
            <button id="m-squad-vrm-reset" class="btn-secondary" title="Khôi phục model 3D mặc định cho ${activeSlotHero.heroName}">↺ Model Gốc</button>
            <button id="m-squad-close" class="btn-primary" style="flex:1">Xác Nhận &amp; Chiến Đấu (Esc)</button>
          </div>
        </div>
      `;

      const vrmInput = this.hud.modalEl.querySelector('#squad-vrm-file') as HTMLInputElement;
      let vrmTargetHero: HeroClassId = activeSlotHeroId;

      this.hud.modalEl.querySelectorAll('.squad-slot-pill').forEach((el) => {
        el.addEventListener('click', () => {
          selectedSlot = Number(el.getAttribute('data-slot-idx') || 0);
          render();
        });
      });

      bindRosterToggle(this.hud.modalEl.querySelector('#squad-roster') as HTMLElement, this.hud, render);

      this.hud.modalEl.querySelectorAll('.squad-filter').forEach((el) => {
        el.addEventListener('click', () => {
          genderFilter = (el.getAttribute('data-filter') as 'all' | 'female' | 'male') || 'all';
          render();
        });
      });

      this.hud.modalEl.querySelectorAll('.squad-vrm-upload').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          vrmTargetHero = btn.getAttribute('data-hero-id') as HeroClassId;
          vrmInput.value = '';
          vrmInput.click();
        });
      });

      this.hud.modalEl.querySelectorAll('.squad-hero-card').forEach((el) => {
        el.addEventListener('click', () => {
          const heroId = el.getAttribute('data-hero-id') as HeroClassId;
          this.hud.cb.onSetSquadSlot(selectedSlot, heroId);
        });
      });

      this.hud.modalEl.querySelector('#m-squad-vrm-pick')!.addEventListener('click', () => {
        vrmTargetHero = activeSlotHeroId;
        vrmInput.value = '';
        vrmInput.click();
      });

      this.hud.modalEl.querySelector('#m-squad-vrm-reset')!.addEventListener('click', () => {
        this.hud.cb.onRestoreDefaultVrm(activeSlotHeroId);
      });

      vrmInput.addEventListener('change', () => {
        const f = vrmInput.files?.[0];
        if (!f) return;
        f.arrayBuffer().then((buf) => {
          this.hud.cb.onLoadCustomVrm(vrmTargetHero, buf, f.name);
        });
      });

      this.hud.modalEl.querySelector('#m-squad-close')!.addEventListener('click', () => this.hud.cb.onCloseModal());
    };

    render();
    this.hud.modalEl.classList.remove('hidden');
  }

  openSaveManagerModal(slots: readonly SaveSlotSummary[], activeSlot: SaveSlotId, canSaveNow: boolean): void {
    const fmtTime = (sec = 0) => {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}p ${String(s).padStart(2, '0')}s`;
    };
    const fmtDate = (iso?: string) => {
      if (!iso) return '';
      try {
        return new Date(iso).toLocaleString('vi-VN');
      } catch {
        return iso;
      }
    };

    this.hud.modalEl.innerHTML = `
      <div class="modal-card" style="max-width:700px">
        <h2>💾 Quản Lý Lưu Tiến Trình (3 Ô Lưu + Tự Động Lưu Mỗi 30 Giây)</h2>
        <p style="margin-bottom:8px">Lưu trọn vẹn vị trí 3D, đại vùng, đội hình 4 nhân vật, trạng thái mọi nhân vật, cảnh giới, Điểm Truyền Tống &amp; rương báu. Hỗ trợ xuất/nhập file <code>.json</code> để sao lưu ra máy.</p>
        <div class="save-slot-list"></div>
        <input id="save-import-file" type="file" accept=".json,application/json" style="display:none" />
        <div style="display:flex;gap:10px;margin-top:10px">
          <button id="m-save-close" class="btn-primary" style="flex:1">Đóng (Esc)</button>
        </div>
      </div>
    `;
    this.hud.modalEl.classList.remove('hidden');

    const slotList = this.hud.modalEl.querySelector('.save-slot-list') as HTMLDivElement;
    const fileInput = this.hud.modalEl.querySelector('#save-import-file') as HTMLInputElement;
    let importTargetSlot: SaveSlotId = 1;

    for (const s of slots) {
      const card = document.createElement('div');
      card.className = `save-slot-card ${s.slot === activeSlot ? 'active-slot' : ''}`;

      const infoWrap = document.createElement('div');
      const header = document.createElement('div');
      header.style.cssText = 'font-size:11px;font-weight:800;color:#fbbf24;margin-bottom:2px';
      header.textContent = `Ô LƯU #${s.slot} ${s.slot === activeSlot ? '· ĐANG DÙNG (AUTO-SAVE)' : ''}`;
      infoWrap.appendChild(header);

      if (s.empty) {
        const emptyEl = document.createElement('div');
        emptyEl.style.cssText = 'color:#94a3b8;font-size:12.5px';
        emptyEl.textContent = 'Ô lưu trống — Chưa có dữ liệu';
        infoWrap.appendChild(emptyEl);
      } else {
        const titleEl = document.createElement('div');
        titleEl.style.cssText = 'font-weight:800;font-size:14px;color:#f8fafc';
        titleEl.textContent = `${s.heroName ?? ''} · ${s.realmName ?? ''} (Cấp ${s.level ?? 1})`;
        infoWrap.appendChild(titleEl);

        const zoneEl = document.createElement('div');
        zoneEl.style.cssText = 'font-size:12px;color:#38bdf8';
        zoneEl.textContent = `📍 ${s.zoneLabel ?? ''} · 👥 Đội ${s.squadCount ?? 4} Nữ Tu · ⏱️ ${fmtTime(s.playTimeSeconds)}`;
        infoWrap.appendChild(zoneEl);

        const dateEl = document.createElement('div');
        dateEl.style.cssText = 'font-size:11px;color:#94a3b8';
        dateEl.textContent = `Lưu lúc: ${fmtDate(s.savedAt)}`;
        infoWrap.appendChild(dateEl);
      }

      const actions = document.createElement('div');
      actions.className = 'save-slot-actions';

      const makeBtn = (label: string, extraClass: string, onClick: () => void, styleCss?: string) => {
        const btn = document.createElement('button');
        btn.className = `preset-btn ${extraClass}`;
        btn.textContent = label;
        btn.dataset.slot = String(s.slot);
        if (styleCss) btn.style.cssText = styleCss;
        btn.addEventListener('click', onClick);
        return btn;
      };

      if (canSaveNow) {
        actions.appendChild(
          makeBtn('💾 Lưu Ngay', 'save-do-save', () => this.hud.cb.onSaveToSlot(s.slot), 'border-color:#34d399;color:#6ee7b7')
        );
      }
      if (!s.empty) {
        actions.appendChild(
          makeBtn('📂 Tải', 'save-do-load', () => this.hud.cb.onLoadFromSlot(s.slot), 'border-color:#38bdf8;color:#7dd3fc')
        );
        actions.appendChild(makeBtn('⬇️ JSON', 'save-do-export', () => this.hud.cb.onExportSaveSlot(s.slot)));
      }
      actions.appendChild(
        makeBtn('⬆️ Nhập', 'save-do-import', () => {
          importTargetSlot = s.slot;
          fileInput.value = '';
          fileInput.click();
        })
      );
      if (!s.empty) {
        actions.appendChild(
          makeBtn('🗑️', 'save-do-del', () => this.hud.cb.onDeleteSaveSlot(s.slot), 'border-color:#f43f5e;color:#fda4af')
        );
      }

      card.appendChild(infoWrap);
      card.appendChild(actions);
      slotList.appendChild(card);
    }
    fileInput.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          this.hud.cb.onImportSaveSlot(importTargetSlot, reader.result);
        }
      };
      reader.readAsText(f);
    });
    this.hud.modalEl.querySelector('#m-save-close')!.addEventListener('click', () => this.hud.cb.onCloseModal());
  }
}
