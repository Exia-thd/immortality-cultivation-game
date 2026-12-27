import type { HeroClassId } from '../../core/types';

/**
 * Heroes the game does not use for now, because their models may not be published (docs/10-GIAY-PHEP-TAI-NGUYEN.md),
 * each with the hero who takes over in old saves. Their data and models stay in the project; `scripts/shrink-dist.mjs`
 * leaves the models out of the build. Once a model is replaced or licensed, delete its line to bring the hero back.
 */
export const SHELVED_HEROES: Partial<Record<HeroClassId, HeroClassId>> = {
  // The licence forbids it.
  TuViNhi: 'ThuyTien',
  PhuongKimHoang: 'CuuViHo',
  BachNgungBang: 'BachYTienNu',
  MieuHaSan: 'MieuTien',
  MacDiepYen: 'LoiCo',
  TuyetMaiMielsieV2: 'TuyetMaiMielsie',
  DaMieuLinh: 'HuyetAnh',
  // The likeness belongs to another company.
  LangHieuVu: 'ChienCoAnhDaoV2',
  HoaVuKyBao: 'PhapTu',
  AerithHongY: 'LamDaoTien',
  NuChienBinhCammy: 'ThanhNhaDuoiNgua',
  PhongNhanJett: 'CyberpunkHongAnh',
  HinataBikini: 'HaiYenHaNhat',
  LuyenTruMitsuri: 'RosalynxNuTuong',
};

export const isShelved = (id: HeroClassId): boolean => SHELVED_HEROES[id] !== undefined;
