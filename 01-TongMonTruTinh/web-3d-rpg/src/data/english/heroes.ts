import { HERO_CLASSES } from '../heroes';
import type { HeroClassDefinition } from '../../core/types';

/**
 * Hero id | title | style tag | three skills | ultimate | its short name. Heroes keep their Vietnamese names;
 * what a skill does is written from its numbers, so the English never says something else than the game does.
 */
const HEROES = `
KiemTu|Black-Haired Swordswoman|Japan · School|Skysplitter Blade|Golden Bell Guard|Ten Thousand Demon Blades|Absolute Frost Sword Domain|Frost Domain
PhapTu|Red-Haired Fire Mage|Fantasy · Flame|Skyburning Blaze|Ninefold Thunder|Demon-Slaying Fire Field|Phoenix Inferno|Fire Phoenix
AnhTu|Shadow Adept with Green Streaks|Japan · School|Phantom Slash|Green Emperor's Spring|Five Blade Waves|Sword Array of Ten Thousand Flowers|Myriad Flowers
LoiCo|Thunder Maiden with Violet Hair|Japan · Thunder|Thundershade Step|Ninefold Lightning|Storm Domain|Descent of the Thunder Ancestor|Thunder Ancestor
ThuyTien|Jade Water Fairy|Japan · Water Robes|Azure Wave Swords|Sweet Dew Calm|Water Dragon Charge|Raging Tide of the Azure Dragon|Water Dragon
HuyetAnh|Twin-Tailed Assassin|Gothic · Blood Shade|Blood Moon Reaper|Bloodrain Whirl|Ten-Way Soulbreaker|Shadowless Blood Moon|Blood Moon
NhamSu|Star Fairy in Red and Gold|China · Hanfu|Mountain Crusher|Unbreaking Jade Armour|Stone Spear Rush|Starfall Mountain Blade|Star Blade
TinhHa|Golden-Haired Star Maiden|Fantasy · Galaxy|Starlight Pierce|Meteor Step|Galaxy Thunder Sword|Ten Thousand Star Swords|Star River
MieuTien|Cat Fairy · Red and White Qipao|China · Qipao|Spirit Cat Flash|Nine Lives Step|Water Jade Claws|Shadowless Cat Flurry|Cat Flurry
HaNhatDao|Summer Fairy · Pleated Skirt|Summer · Skirt|Spray Charge|Summer Sunburst|Wave Rider|Tropical Surge · Azure Tide|Sea Wave
LinhSanNhi|Seaside Wanderer · White Shorts|Summer · Shorts|Sea Breeze Step|Clear Wind Care|Blue Wind Blade|Azure Sea Breeze · Dance of Winds|Sea Breeze
CuuViHo|Nine-Tailed Fox · Old Robes|China · Fox Spirit|Foxfire Burst|Enchanting Fox Dance|Sky Fox Flash|Nine-Tail Foxfire · Enchanted Array|Foxfire
MongDiep|Dream Butterfly Fairy · Twin Buns|China · Twin Buns|Phantom Butterfly Combo|Violet Butterfly Thunder|Rain of Butterfly Swords|Dream of Ten Thousand Flowers · Violet Array|Dream Butterfly
DaoNguyetLy|Sun Blossom Fairy · Golden Hair|Summer · Flower|Sun Blossom Quake|Flower Armour|Golden Blossom Swords|Sun Blossom Rain · Golden Array|Sun Blossom
KimonoKiem|Kimono Swordsman · Thunder Draw|Japan · Kimono|Sword Draw · Lightning Flash|Wind, Forest, Fire, Mountain|Falling Thunder|Iaido · Ninefold Lightning Flash|Sword Draw
HanPhucDao|Blade Master in Old Robes · Red Dragon|China · Old Robes|Red Dragon Quake|Dragonflame Burst|Golden Dragon Guard|True Dragon · Seal That Holds the Sky|Dragon Seal
MacDiepYen|Shadow of Black Lightning · Croptop and Shorts|Modern · Shorts|Shadow Flash Kill|Black Butterfly Thunder|Chain Lightning Dance|Black Lightning Dance|Black Thunder
MieuHaSan|Sea Cat Fairy · Beachwear|Summer · Cat Ears|Cat Tide Charge|Sea Butterfly Swords|Blue Sea Care|Tide Shadow Burst|Sea Tide
DaMieuLinh|Night Cat · Short Dress|Gothic · Cat Ears|Night Cat Fire Whirl|Demonflame Flash|Soulbreaking Fire Dance|Night Cat Phoenix Slash|Demon Fire
LamDaoTien|Peach Blossom Fairy · Pink Dress|Fairy · Pink Dress|Peach Blossom Swords|Spring Flower Renewal|Red Butterfly Combo|Peach Blossom Storm|Peach Dance
TuViNhi|Amethyst Maiden · Slit Gown|Fantasy · Slit Gown|Ten Thousand Amethyst Swords|Violet Crystal Shield|Star River Blade Waves|Amethyst Sword Domain|Amethyst Swords
PhuongKimHoang|Phoenix Goddess · Empress of Golden Flame|Chinese Fantasy · Phoenix Gown|Phoenix Blaze|Golden Phoenix Rain|Divine Phoenix Rebirth|Phoenix Rebirth · Skyburning|Phoenix
BachNgungBang|Bạch Hàn Sương · Maiden of the Black Sea|Chinese Fantasy · White Hair|Freezing Flash Kill|Black Sea Ice Whirl|Ten Thousand Ice Swords|Cold Frost · Absolute Ice Domain|Ice Empress
ChienGiapMa|God of War in Black Armour · Demon Blade|Armour · Demon Blade|Black Abyss Blood Whirl|Armybreaker Charge|Demonflame Falling Sword|War God of the Black Abyss · Armybreaker Slash|Armybreaker
PhongNhanJett|Phong Vũ · Wind Blade Assassin|Modern · Assassin|Tailwind Kill|Five Flying Knives|Heavenly Wind Swords|Wind Blade Storm · Wild Sky Dance|Wind Blades
QuyenNuHocDuong|Sailor Fighter · Thunder Fists|School · Fighter|Lightning Charge|Schoolyard Thunder Array|Tempest Slash|Dance of Young Thunder · Blossom Combo|Blossom Thunder
ThieuNuPunk|Punk Girl · Blue Hair and Shorts|Modern · Punk|Violet Lightning Dash|Chain Lightning Bow|Thunderclap Break|Neon Thunder Domain · Violet Sword Array|Neon Thunder
DaMiHoangHon|Night at Dusk · Long Ombre Hair|Modern · Dusk|Red Leaf Bloodrain|Heartpiercing Shade|Dusk Fireball|Night Blood Moon · End of Dusk|Night Moon
VuNuLeggings|Athletic Dancer · Pink Hair|Sport · Dancer|Violet Shade Escape|Demon Armour Guard|Demon Sword Stardance|Violet Domain Dance · Nebula Burst|Violet Dance
CoBeKeoNgot|Candy Girl · Violet Hair and Round Glasses|Anime · Cute|Five-Coloured Spirit Flowers|Sweet Dew Dream|Exploding Blossoms|Candy Dream Butterfly · Fairyland Whirl|Dream Butterfly
TuyetMaiMielsie|Tuyết Mai · Sweet Plum of the Snow|Anime · Beret|Snow Plum Swords|Ice Crystal Armour|Cold Plum Burst|Ice Plum Domain · Snowfall of Nine Heavens|Ice Plum Domain
HuyetTocNuVuong|Huyết Cơ · Queen of the Blood Clan|Gothic · Blood Clan|Blood Shade Flash Kill|Blood Clan Whirl|Red Moon Burst|Blood Clan Sanctum · Last Night Feast|Blood Sanctum
ThieuNuHoodie|Hoodie Girl · Street Style|East Asian Hoodie|Clear Stream Surge|Spring of Youth|Five Water Arrows|Azure Dragon Stream · Tide of the Raging Sea|Azure Dragon Tide
ChienCoAnhDaoV2|Anh Đào · Street Fighter Girl|Street · Bomber|Blazing Break|Groundshaking Fist|Red Lotus Whirl|Way of the Cherry · Flash of the Fire Fang|Fire Fang Slash
BongChuyenHaNhatV2|Hạ Vũ · Summer Grace|Summer · Volleyball|Tide Charge|Cool Sea Breeze|Water Ball Barrage|Wild Summer Wave · Tsunami Spike|Tsunami
TuyetMaiMielsieV2|Mặc Trúc Ảnh · Ink and Cold Sword|Qipao · Ink Painting|Snow Plum Swords|Ice Crystal Armour|Cold Plum Burst|Ice Plum Domain · Snowfall of Nine Heavens|Ice Plum Domain
LangHieuVu|Phượng Tiểu Vân · Phoenix Dance Fist|Martial Artist · Phoenix|Phoenix Bagua Step|Golden Phoenix Groundbreaker|Whirling Wing Combo|Rising Phoenix · Bagua Flame|Phoenix Seal
BachYTienNu|Bạch Y Tiên Nữ · Rainbow Robes in the Snow|Ancient Fantasy|Dance of Snow Sleeves|White Robe Sweet Dew|Ice Rain of Nine Heavens|Rainbow Robe Domain · Ninefold White Snow|Rainbow Robe Domain
HoaVuKyBao|Hỏa Vũ Kỳ Bào · Blazing Fan, Azure Dragon|Qipao · Fire Fan|Butterfly Fan Dance|Dragonflame Dance|Fire Fan Whirlwind|Secret Art of the Blazing Fan · Phoenix Fire Dance|Fire Dance
HaLamDoThi|Hạ Lam · City Spy|City Spy|Lightning Charge|Pillars of Ninefold Thunder|Blood Thunder Whirl|Descent of the Thunder Emperor · Blood Shade Bolt|Blood Thunder Seal
LuyenTruMitsuri|Đào Luyến · Whip Sword of Falling Petals|Summer · Whip Sword|Whip Sword · First Sight|Rain of Blossom Arrows|Red Maple Whirl|Secret Art of the Whip Sword · Cherry Storm|Cherry Storm
NuChienBinhCammy|Lục Toàn · Whirlwind Soldier|Summer · Soldier|Whirlwind Rush|Skyward Kick|Golden Iron Armour|Aurora · Hundred-Lotus Slash|Aurora Slash
HaiYenHaNhat|Hải Yến · Dancer of the Blue Sea|Summer Ponytail|Clear Wave Glide|Ice Tide Combo|Sea Wind Guard|Summer Tsunami · Azure Sea Sword Domain|Azure Sea Domain
AnhKimHaiDao|Ánh Kim · Goddess of Golden Sun|Golden Hair, Black Swimsuit|Golden Sun Rush|Sun Meteor|Scorching Sun Whirl|Golden Sun Cataclysm · Phoenix Descent|Golden Sun Seal
HacSaBiAn|Hắc Sa · Blindfolded Shadow Sword|Blindfold, Black Swimsuit|Mind's Eye Flash|Dark Shade Lightning|Soul-Eating Black Sand|Eyeless Sword Domain · Black Moon Slash|Black Moon Domain
RosalynxNuTuong|Hồng Sa · Crimson Storm General|Modern · General|Crimson Storm Charge|Red Emperor Quake|Pink Sword Rain|Crimson Storm Sovereign · Skysplitting Fire Phoenix|Crimson Storm Slash
HacNgocDaHoi|Hắc Ngọc · Evening Gown|Ruffled Evening Gown|Night Dance Glide|Five Shadow Knives|Spirit-Eating Black Jade|Dark Moon Gala · Black Sand Sword Storm|Dark Moon Domain
HongDiepDaHoi|Hồng Điệp · Red Gown, Night Dance|Red Leather Dress|Blood Butterfly Flash|Red Lotus in Bloom|Blood Shade Whirl|Red Butterfly under a Blood Moon · Peerless Slash|Blood Butterfly Domain
AerithHongY|Maiden in Red · Hundred Flowers Cleanse the World|Evening · Red Gown|Red Flower Glide|Starlight Sword Rain|Spirit Spring of Life|Sanctum of the Red Robe · Hundred Flowers Cleanse the World|Hundred Flowers Domain
CyberpunkHongAnh|Hồng Ảnh · Cyberpunk Assassin|Pink-Haired Cyberpunk|Plasma Blink|High Voltage Net|Neon Magnetic Shield|Neon Overload · Skybreaking Shock|Neon Impact
HinataBikini|Dạ Lan · Soft Water Fists|Summer · Long Black Hair|Soft Water · Gliding Palm|Soft Water · Twin Dragon Wave|Water Lotus Guard|Boundless Soft Water · Twin Dragons End the Sky|Twin Dragon Slash
NgocDaoTienCo|Ngọc Đào · Maiden of Golden Light|Summer · Fairy|Golden Peach Flash|Ten Thousand Golden Swords|Golden Light Quake|Golden Fairy Domain · Sunlight Breaks Evil|Golden Light Domain
ThanhNhaDuoiNgua|Thanh Nhã · Graceful Sword Dance|Simple Ponytail|Clear Wind Glide|Silver Flying Swords|White Jade Guard|Silver River Starlight · Peerless White Sword|Starlight Domain
`;

const ELEMENTS: Record<string, string> = { Hoa: 'Fire', Thuy: 'Water', Loi: 'Thunder', Bang: 'Ice', Moc: 'Wood', Tho: 'Earth', Kim: 'Metal' };

const KINDS: Record<string, string> = {
  aoe_self: 'A burst around you',
  shield_buff: 'A shield that softens every blow',
  sword_rain: 'Swords rain on the target area',
  projectile_aoe: 'A shot that bursts where it lands',
  lightning_strike: 'Lightning strikes the target area',
  dash_slash: 'A dash that cuts all in its way',
  heal_buff: 'Heals the party',
  fan_projectiles: 'A fan of shots',
  water_surge: 'A wave that pushes enemies back',
  blood_vortex: 'A whirl of blades that drains life',
  earth_slam: 'A blow to the ground that staggers',
};

type Move = { kind: string; element: string; damageMultiplier: number; radius: number; range?: number };

function describe(m: Move): string {
  const bits = [KINDS[m.kind] ?? 'A great burst over a wide area'];
  if (m.damageMultiplier > 0) bits.push(`${m.damageMultiplier}x ${ELEMENTS[m.element] ?? 'spirit'} damage`);
  if (m.range) bits.push(`${m.range}m reach`);
  if (m.radius) bits.push(`${m.radius}m wide`);
  return `${bits.join(', ')}.`;
}

function pairsOf(h: HeroClassDefinition, en: string[]): [string, string][] {
  const [title, tag, s1, s2, s3, ult, short] = en;
  const names = [s1, s2, s3];
  return [
    [h.title, title],
    [h.styleTag, tag],
    [h.roleSummary, `${ELEMENTS[h.element] ?? 'Spirit'} hero: ${s1}, ${s2} and ${s3}, with ${ult} as the ultimate.`],
    ...h.skills.flatMap((s, i): [string, string][] => [[s.name, names[i]], [s.description, describe(s)]]),
    [h.ultimate.name, ult],
    [h.ultimate.shortName, short],
    [h.ultimate.description, describe(h.ultimate)],
  ];
}

export function heroEnglish(): [string, string][] {
  const byId = new Map(HEROES.trim().split('\n').map((l) => l.split('|')).map(([id, ...en]) => [id, en]));
  return Object.values(HERO_CLASSES).flatMap((h) => {
    const en = byId.get(h.id);
    return en ? pairsOf(h, en) : [];
  });
}

/** Names that stay as they are in English. */
export const heroNames = (): string[] => Object.values(HERO_CLASSES).map((h) => h.heroName);
