import type { HeroClassId } from '../../core/types';

/** Visual style of each hero's default model; drives the roster filter. */
export type HeroStyle = 'xianxia' | 'wuxia' | 'anime_school' | 'modern' | 'summer' | 'fantasy' | 'cyber';

export const HERO_STYLES: Record<HeroClassId, HeroStyle> = {
  // Tiên hiệp: hanfu, qipao, immortals
  BachYTienNu: 'xianxia',
  BachNgungBang: 'xianxia',
  PhuongKimHoang: 'xianxia',
  TuViNhi: 'xianxia',
  LamDaoTien: 'xianxia',
  NhamSu: 'xianxia',
  CuuViHo: 'xianxia',
  MieuTien: 'xianxia',
  MongDiep: 'xianxia',
  DaoNguyetLy: 'xianxia',
  ThuyTien: 'xianxia',
  TinhHa: 'xianxia',
  HoaVuKyBao: 'xianxia',
  // Võ hiệp: martial artists in traditional dress
  KimonoKiem: 'wuxia',
  HanPhucDao: 'wuxia',
  LangHieuVu: 'wuxia',
  KiemTu: 'anime_school',
  AnhTu: 'anime_school',
  LoiCo: 'anime_school',
  CoBeKeoNgot: 'anime_school',
  QuyenNuHocDuong: 'anime_school',
  ChienCoAnhDaoV2: 'anime_school',
  BongChuyenHaNhatV2: 'modern',
  TuyetMaiMielsieV2: 'modern',
  HongDiepDaHoi: 'modern',
  HacNgocDaHoi: 'modern',
  HaLamDoThi: 'modern',
  ThieuNuHoodie: 'modern',
  ThieuNuPunk: 'modern',
  DaMiHoangHon: 'modern',
  VuNuLeggings: 'modern',
  HinataBikini: 'summer',
  RosalynxNuTuong: 'summer',
  NgocDaoTienCo: 'summer',
  ThanhNhaDuoiNgua: 'summer',
  LuyenTruMitsuri: 'summer',
  NuChienBinhCammy: 'summer',
  HaiYenHaNhat: 'summer',
  AnhKimHaiDao: 'summer',
  HacSaBiAn: 'summer',
  TuyetMaiMielsie: 'summer',
  LinhSanNhi: 'summer',
  HaNhatDao: 'summer',
  MieuHaSan: 'summer',
  MacDiepYen: 'summer',
  AerithHongY: 'fantasy',
  HuyetTocNuVuong: 'fantasy',
  HuyetAnh: 'fantasy',
  DaMieuLinh: 'fantasy',
  PhapTu: 'fantasy',
  ChienGiapMa: 'cyber',
  CyberpunkHongAnh: 'cyber',
  PhongNhanJett: 'cyber',
};

export type RosterMode = 'pure' | 'all';

const STORAGE_KEY = 'thanh-van-roster-v1';

export const isPureStyle = (id: HeroClassId): boolean => HERO_STYLES[id] === 'xianxia' || HERO_STYLES[id] === 'wuxia';

/** `keep` lists heroes that must stay visible whatever their style (selected hero, squad). */
export function filterRoster(ids: readonly HeroClassId[], mode: RosterMode, keep: readonly HeroClassId[] = []): HeroClassId[] {
  return mode === 'all' ? [...ids] : ids.filter((id) => isPureStyle(id) || keep.includes(id));
}

/** A stored choice wins; otherwise returning players keep the full list and new ones start pure. */
export function resolveRosterMode(stored: string | null, hasSave: boolean): RosterMode {
  return stored === 'pure' || stored === 'all' ? stored : hasSave ? 'all' : 'pure';
}

export function loadRosterMode(hasSave: boolean): RosterMode {
  try {
    return resolveRosterMode(localStorage.getItem(STORAGE_KEY), hasSave);
  } catch {
    return resolveRosterMode(null, hasSave);
  }
}

export function saveRosterMode(mode: RosterMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Private browsing: the choice lasts for this visit only.
  }
}

/** First hero offered to a new player, and companions that match a pure-style lead. */
export const PURE_STARTER: HeroClassId = 'TuViNhi';
export const PURE_SQUAD: readonly HeroClassId[] = ['NhamSu', 'CuuViHo', 'ThuyTien', 'KimonoKiem'];
