import type { HeroClassDefinition, HeroClassId } from '../../core/types';
import { KiemTu } from './KiemTu';
import { PhapTu } from './PhapTu';
import { AnhTu } from './AnhTu';
import { LoiCo } from './LoiCo';
import { ThuyTien } from './ThuyTien';
import { HuyetAnh } from './HuyetAnh';
import { NhamSu } from './NhamSu';
import { TinhHa } from './TinhHa';
import { MieuTien } from './MieuTien';
import { HaNhatDao } from './HaNhatDao';
import { LinhSanNhi } from './LinhSanNhi';
import { CuuViHo } from './CuuViHo';
import { MongDiep } from './MongDiep';
import { DaoNguyetLy } from './DaoNguyetLy';
import { KimonoKiem } from './KimonoKiem';
import { HanPhucDao } from './HanPhucDao';
import { MacDiepYen } from './MacDiepYen';
import { MieuHaSan } from './MieuHaSan';
import { DaMieuLinh } from './DaMieuLinh';
import { LamDaoTien } from './LamDaoTien';
import { TuViNhi } from './TuViNhi';
import { PhuongKimHoang } from './PhuongKimHoang';
import { BachNgungBang } from './BachNgungBang';
import { ChienGiapMa } from './ChienGiapMa';
import { PhongNhanJett } from './PhongNhanJett';
import { QuyenNuHocDuong } from './QuyenNuHocDuong';
import { ThieuNuPunk } from './ThieuNuPunk';
import { DaMiHoangHon } from './DaMiHoangHon';
import { VuNuLeggings } from './VuNuLeggings';
import { CoBeKeoNgot } from './CoBeKeoNgot';
import { TuyetMaiMielsie } from './TuyetMaiMielsie';
import { HuyetTocNuVuong } from './HuyetTocNuVuong';
import { ThieuNuHoodie } from './ThieuNuHoodie';
import { ChienCoAnhDaoV2 } from './ChienCoAnhDaoV2';
import { BongChuyenHaNhatV2 } from './BongChuyenHaNhatV2';
import { TuyetMaiMielsieV2 } from './TuyetMaiMielsieV2';
import { LangHieuVu } from './LangHieuVu';
import { BachYTienNu } from './BachYTienNu';
import { HoaVuKyBao } from './HoaVuKyBao';
import { HaLamDoThi } from './HaLamDoThi';
import { LuyenTruMitsuri } from './LuyenTruMitsuri';
import { NuChienBinhCammy } from './NuChienBinhCammy';
import { HaiYenHaNhat } from './HaiYenHaNhat';
import { AnhKimHaiDao } from './AnhKimHaiDao';
import { HacSaBiAn } from './HacSaBiAn';
import { RosalynxNuTuong } from './RosalynxNuTuong';
import { HacNgocDaHoi } from './HacNgocDaHoi';
import { HongDiepDaHoi } from './HongDiepDaHoi';
import { AerithHongY } from './AerithHongY';
import { CyberpunkHongAnh } from './CyberpunkHongAnh';
import { HinataBikini } from './HinataBikini';
import { NgocDaoTienCo } from './NgocDaoTienCo';
import { ThanhNhaDuoiNgua } from './ThanhNhaDuoiNgua';

/** The full roster. Adding an id to HeroClassId without an entry here is a compile error. */
export const HERO_CLASSES: Record<HeroClassId, HeroClassDefinition> = {
  KiemTu,
  PhapTu,
  AnhTu,
  LoiCo,
  ThuyTien,
  HuyetAnh,
  NhamSu,
  TinhHa,
  MieuTien,
  HaNhatDao,
  LinhSanNhi,
  CuuViHo,
  MongDiep,
  DaoNguyetLy,
  KimonoKiem,
  HanPhucDao,
  MacDiepYen,
  MieuHaSan,
  DaMieuLinh,
  LamDaoTien,
  TuViNhi,
  PhuongKimHoang,
  BachNgungBang,
  ChienGiapMa,
  PhongNhanJett,
  QuyenNuHocDuong,
  ThieuNuPunk,
  DaMiHoangHon,
  VuNuLeggings,
  CoBeKeoNgot,
  TuyetMaiMielsie,
  HuyetTocNuVuong,
  ThieuNuHoodie,
  ChienCoAnhDaoV2,
  BongChuyenHaNhatV2,
  TuyetMaiMielsieV2,
  LangHieuVu,
  BachYTienNu,
  HoaVuKyBao,
  HaLamDoThi,
  LuyenTruMitsuri,
  NuChienBinhCammy,
  HaiYenHaNhat,
  AnhKimHaiDao,
  HacSaBiAn,
  RosalynxNuTuong,
  HacNgocDaHoi,
  HongDiepDaHoi,
  AerithHongY,
  CyberpunkHongAnh,
  HinataBikini,
  NgocDaoTienCo,
  ThanhNhaDuoiNgua,
};
