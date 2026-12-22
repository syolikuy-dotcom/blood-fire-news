import type {
  AvatarId,
  CharacterLook,
  EmoteDef,
  GameModeDef,
  MissionDef,
  RoyalePrize,
  ShopItem,
  WeaponCategory,
  WeaponDef,
  WeaponId,
  WeaponSkinConfig,
  WeaponSkinId,
} from '../types/game';

export const DEFAULT_LOOK: CharacterLook = {
  hair: '#111218',
  jacket: '#232832',
  scarf: '#c8192b',
  pants: '#282e38',
  boots: '#16181e',
  glasses: 'none',
};

export const VAULT_COLORS: Record<keyof CharacterLook, string[]> = {
  hair: ['#111218', '#3e2c20', '#d8b44c', '#b81d2c', '#e6e8f0', '#2e6fe0', '#f06ba2', '#28b86a', '#8b4be2'],
  glasses: ['none', '#111418', '#c8242c', '#2b8ed0', '#f0b818', '#f06ba2', '#28b86a', '#e6e8f0', '#8b4be2'],
  scarf: ['#c8192b', '#f2bd14', '#2b8ed0', '#28b86a', '#e6e8f0', '#8b4be2', '#f2721a', '#181a20', '#f06ba2'],
  jacket: ['#232832', '#522026', '#1f3e2e', '#20334f', '#4e505a', '#5f4f2d', '#6d707a', '#1c1d21', '#5a2258'],
  pants: ['#282e38', '#1a1c20', '#3d422c', '#2a3650', '#4c4242', '#5d553a', '#686b74', '#402424', '#203d3d'],
  boots: ['#16181e', '#3c2b1b', '#6d2d1d', '#20334f', '#e6e8f0', '#2c3d2c', '#8c1018', '#d9a414', '#383a40'],
};

export const PRESET_OUTFITS: Array<{ name: string; look: CharacterLook }> = [
  { name: 'Crimson Operative', look: DEFAULT_LOOK },
  { name: 'Blood Captain', look: { hair: '#111218', jacket: '#522026', scarf: '#f2bd14', pants: '#1a1c20', boots: '#8c1018', glasses: '#c8242c' } },
  { name: 'Jungle Scout', look: { hair: '#3e2c20', jacket: '#1f3e2e', scarf: '#e6e8f0', pants: '#3d422c', boots: '#2c3d2c', glasses: 'none' } },
  { name: 'Arctic Ghost', look: { hair: '#e6e8f0', jacket: '#6d707a', scarf: '#2b8ed0', pants: '#4e505a', boots: '#e6e8f0', glasses: '#2b8ed0' } },
  { name: 'Golden Striker', look: { hair: '#d8b44c', jacket: '#20334f', scarf: '#f2bd14', pants: '#2a3650', boots: '#16181e', glasses: 'none' } },
  { name: 'Neon Viper', look: { hair: '#f06ba2', jacket: '#1c1d21', scarf: '#28b86a', pants: '#1a1c20', boots: '#28b86a', glasses: '#28b86a' } },
  { name: 'Desert Nomad', look: { hair: '#3e2c20', jacket: '#5f4f2d', scarf: '#f2721a', pants: '#5d553a', boots: '#3c2b1b', glasses: '#111418' } },
  { name: 'Shadow Violet', look: { hair: '#2e6fe0', jacket: '#232832', scarf: '#8b4be2', pants: '#282e38', boots: '#16181e', glasses: '#8b4be2' } },
  { name: 'Ember Knight', look: { hair: '#b81d2c', jacket: '#522026', scarf: '#f2721a', pants: '#402424', boots: '#6d2d1d', glasses: 'none' } },
];

export const WEAPON_SKINS: WeaponSkinConfig[] = [
  { id: 0, name: 'Standar', metal: '#2c3038', wood: '#1d2026', accent: '#505866', metalness: 0.65, roughness: 0.42 },
  { id: 1, name: 'Emas Titan', metal: '#9a761c', wood: '#f0bd18', accent: '#ffea80', emissive: '#3b2600', metalness: 0.88, roughness: 0.22, priceGold: 1200 },
  { id: 2, name: 'Blood Red', metal: '#5a141a', wood: '#d91f2a', accent: '#ff8a80', emissive: '#300508', metalness: 0.72, roughness: 0.28, priceRuby: 45 },
  { id: 3, name: 'Frost Cobalt', metal: '#14446a', wood: '#2f96dc', accent: '#8ee6ff', emissive: '#062038', metalness: 0.78, roughness: 0.25, priceGold: 1600 },
  { id: 4, name: 'Void Dragon', metal: '#3c1e60', wood: '#8a48f5', accent: '#dcaeff', emissive: '#1e0838', metalness: 0.82, roughness: 0.22, priceRuby: 80 },
];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  m4a1: {
    id: 'm4a1',
    name: 'M4A1',
    category: 'rifle',
    description: 'Karabin ringan yang stabil dan akurat di jarak menengah dengan recoil sangat terkendali.',
    damage: 28,
    headshotMult: 2.2,
    fireRateMs: 115,
    range: 140,
    reloadMs: 1550,
    magSize: 30,
    reserveMax: 150,
    spread: 0.018,
    adsSpread: 0.005,
    recoilKick: 0.014,
    pellets: 1,
    bulletSpeed: 190,
    soundFreq: 480,
    soundType: 'sawtooth',
    defaultColors: { metal: '#2e333c', wood: '#1d2026', accent: '#505866' },
    stats: { damage: 58, rate: 72, range: 74, accuracy: 82, mobility: 68 },
  },
  ak47: {
    id: 'ak47',
    name: 'AK47',
    category: 'rifle',
    description: 'Senapan serbu kaliber besar dengan daya hancur tinggi. Recoil lebih liar namun mematikan.',
    damage: 36,
    headshotMult: 2.3,
    fireRateMs: 135,
    range: 130,
    reloadMs: 1800,
    magSize: 30,
    reserveMax: 120,
    spread: 0.028,
    adsSpread: 0.009,
    recoilKick: 0.024,
    pellets: 1,
    bulletSpeed: 180,
    soundFreq: 310,
    soundType: 'sawtooth',
    defaultColors: { metal: '#2c3038', wood: '#7a4b24', accent: '#4a525e' },
    stats: { damage: 78, rate: 62, range: 70, accuracy: 62, mobility: 60 },
  },
  scar: {
    id: 'scar',
    name: 'SCAR',
    category: 'rifle',
    description: 'Rifle serba bisa dengan keseimbangan sempurna antara damage, kecepatan tembak, dan stabilitas.',
    damage: 31,
    headshotMult: 2.25,
    fireRateMs: 120,
    range: 138,
    reloadMs: 1500,
    magSize: 30,
    reserveMax: 150,
    spread: 0.02,
    adsSpread: 0.006,
    recoilKick: 0.017,
    pellets: 1,
    bulletSpeed: 185,
    soundFreq: 420,
    soundType: 'sawtooth',
    defaultColors: { metal: '#8c7852', wood: '#4a3d28', accent: '#c9b482' },
    stats: { damage: 64, rate: 68, range: 72, accuracy: 76, mobility: 66 },
  },
  mp40: {
    id: 'mp40',
    name: 'MP40',
    category: 'smg',
    description: 'Submachine gun super cepat untuk pertarungan jarak dekat yang agresif dan lincah.',
    damage: 21,
    headshotMult: 1.9,
    fireRateMs: 74,
    range: 72,
    reloadMs: 1250,
    magSize: 32,
    reserveMax: 160,
    spread: 0.036,
    adsSpread: 0.014,
    recoilKick: 0.011,
    pellets: 1,
    bulletSpeed: 155,
    soundFreq: 690,
    soundType: 'square',
    defaultColors: { metal: '#282c34', wood: '#17191f', accent: '#7c8492' },
    stats: { damage: 46, rate: 96, range: 36, accuracy: 54, mobility: 92 },
  },
  awm: {
    id: 'awm',
    name: 'AWM',
    category: 'sniper',
    description: 'Sniper bolt-action legendaris dengan akurasi luar biasa dan damage headshot satu tembakan.',
    damage: 115,
    headshotMult: 2.6,
    fireRateMs: 1050,
    range: 240,
    reloadMs: 2200,
    magSize: 5,
    reserveMax: 25,
    spread: 0.015,
    adsSpread: 0.001,
    recoilKick: 0.055,
    pellets: 1,
    bulletSpeed: 290,
    soundFreq: 185,
    soundType: 'sawtooth',
    defaultColors: { metal: '#2f3d2c', wood: '#1d261c', accent: '#62765a' },
    stats: { damage: 98, rate: 26, range: 99, accuracy: 96, mobility: 42 },
  },
  m1887: {
    id: 'm1887',
    name: 'M1887',
    category: 'shotgun',
    description: 'Shotgun tuas ganda yang menghancurkan lawan seketika dalam jarak dekat.',
    damage: 24,
    headshotMult: 1.8,
    fireRateMs: 680,
    range: 42,
    reloadMs: 1450,
    magSize: 2,
    reserveMax: 24,
    spread: 0.095,
    adsSpread: 0.06,
    recoilKick: 0.048,
    pellets: 7,
    bulletSpeed: 140,
    soundFreq: 210,
    soundType: 'triangle',
    defaultColors: { metal: '#2b2f36', wood: '#7e4f28', accent: '#b89440' },
    stats: { damage: 96, rate: 40, range: 24, accuracy: 46, mobility: 78 },
  },
};

export const WEAPON_LIST: WeaponDef[] = Object.values(WEAPONS);

export const WEAPON_CATEGORIES: Array<{ id: WeaponCategory; label: string }> = [
  { id: 'rifle', label: 'RIFLES' },
  { id: 'smg', label: 'SMG' },
  { id: 'sniper', label: 'SNIPER' },
  { id: 'shotgun', label: 'SHOTGUNS' },
];

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'br-ranked',
    title: 'BR-RANKED',
    subtitle: 'Pulau Api · Musim 1',
    mapId: 'pulau-api',
    botCount: 15,
    durationSec: 210,
    ranked: true,
    zoneStartRadius: 112,
    zoneEndRadius: 10,
  },
  {
    id: 'br-classic',
    title: 'BR CLASSIC',
    subtitle: 'Pulau Api',
    mapId: 'pulau-api',
    botCount: 13,
    durationSec: 180,
    ranked: false,
    zoneStartRadius: 112,
    zoneEndRadius: 10,
  },
  {
    id: 'cs-ranked',
    title: 'CS-RANKED',
    subtitle: 'Clash Factory',
    mapId: 'factory',
    botCount: 7,
    durationSec: 120,
    ranked: true,
    zoneStartRadius: 72,
    zoneEndRadius: 8,
  },
  {
    id: 'cs',
    title: 'CLASH SQUAD',
    subtitle: 'Lembah Merah',
    mapId: 'lembah-merah',
    botCount: 7,
    durationSec: 120,
    ranked: false,
    zoneStartRadius: 72,
    zoneEndRadius: 8,
  },
  {
    id: 'training',
    title: 'TRAINING',
    subtitle: 'Latihan Bebas',
    mapId: 'factory',
    botCount: 6,
    durationSec: 999,
    ranked: false,
    zoneStartRadius: 90,
    zoneEndRadius: 90,
  },
];

export const MAP_LABELS = {
  'pulau-api': 'Pulau Api',
  'lembah-merah': 'Lembah Merah',
  factory: 'Clash Factory',
} as const;

export const EMOTES: EmoteDef[] = [
  { id: 0, name: 'SALAM', duration: 3.0 },
  { id: 1, name: 'HORMAT', duration: 2.6 },
  { id: 2, name: 'JOGET', duration: 4.0 },
  { id: 3, name: 'LOMPAT', duration: 2.4 },
  { id: 4, name: 'PUTAR', duration: 2.2 },
  { id: 5, name: 'OTOT', duration: 2.8 },
  { id: 6, name: 'TEPUK', duration: 2.6 },
  { id: 7, name: 'JONGKOK', duration: 2.8 },
];

export const AVATARS: Array<{ id: AvatarId; label: string; color: string }> = [
  { id: 'none', label: 'Polos', color: '#272a32' },
  { id: 'face', label: 'Wajah 3D', color: '#e0202a' },
  { id: 'flame', label: 'Api', color: '#f5c400' },
  { id: 'shield', label: 'Perisai', color: '#2f8fd0' },
  { id: 'gem', label: 'Ruby', color: '#b455ff' },
  { id: 'trophy', label: 'Trofi', color: '#f5c400' },
  { id: 'person', label: 'Prajurit', color: '#2ecc71' },
  { id: 'wheel', label: 'Roda', color: '#ff7a1a' },
];

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'shop-scar-gold',
    name: 'SCAR Emas Titan',
    category: 'Senjata',
    description: 'Lapisan logam emas berkilau untuk SCAR dengan nuansa eksklusif.',
    priceGold: 1000,
    weaponUnlock: { weapon: 'scar', skin: 1 },
    badgeColor: '#f5c400',
    accent: '#6b5314',
  },
  {
    id: 'shop-mp40-red',
    name: 'MP40 Blood Red',
    category: 'Senjata',
    description: 'Skin merah menyala yang langsung siap dipakai di Armory & arena.',
    priceRuby: 50,
    weaponUnlock: { weapon: 'mp40', skin: 2 },
    badgeColor: '#e0202a',
    accent: '#4a1218',
  },
  {
    id: 'shop-awm-dragon',
    name: 'AWM Void Dragon',
    category: 'Senjata',
    description: 'Finish ungu metalik legendaris untuk sniper bolt-action AWM.',
    priceGold: 2500,
    weaponUnlock: { weapon: 'awm', skin: 4 },
    badgeColor: '#a855f7',
    accent: '#2f144c',
  },
  {
    id: 'shop-m1887-cobalt',
    name: 'M1887 Frost Cobalt',
    category: 'Senjata',
    description: 'Lapisan baja biru es untuk shotgun jarak dekat M1887.',
    priceRuby: 35,
    weaponUnlock: { weapon: 'm1887', skin: 3 },
    badgeColor: '#38bdf8',
    accent: '#103554',
  },
  {
    id: 'shop-ak47-red',
    name: 'AK47 Crimson Fury',
    category: 'Senjata',
    description: 'Desain taktis merah darah untuk daya gedor maksimal AK47.',
    priceGold: 1500,
    weaponUnlock: { weapon: 'ak47', skin: 2 },
    badgeColor: '#ef4444',
    accent: '#4c1418',
  },
  {
    id: 'shop-bundle-captain',
    name: 'Bundle Blood Captain',
    category: 'Bundle',
    description: 'Set pakaian lengkap kapten merah lengkap dengan kacamata tempur.',
    priceRuby: 40,
    outfitUnlock: PRESET_OUTFITS[1].look,
    badgeColor: '#f5c400',
    accent: '#522026',
  },
];

export const ROYALE_PRIZES: RoyalePrize[] = [
  { id: 'r1', label: '500 Gold', shortLabel: '500G', color: '#42381c', gold: 500, rarity: 'common', weight: 28 },
  { id: 'r2', label: 'M4A1 Emas Titan', shortLabel: 'M4A1', color: '#6b5314', weaponUnlock: { weapon: 'm4a1', skin: 1 }, rarity: 'epic', weight: 10 },
  { id: 'r3', label: '25 Ruby', shortLabel: '25R', color: '#2b1b4a', ruby: 25, rarity: 'rare', weight: 18 },
  { id: 'r4', label: '200 Gold', shortLabel: '200G', color: '#2a2d34', gold: 200, rarity: 'common', weight: 32 },
  { id: 'r5', label: 'AK47 Void Dragon', shortLabel: 'AK47', color: '#4c1d6e', weaponUnlock: { weapon: 'ak47', skin: 4 }, rarity: 'legendary', weight: 6 },
  { id: 'r6', label: '50 Ruby', shortLabel: '50R', color: '#1b3a58', ruby: 50, rarity: 'epic', weight: 10 },
  { id: 'r7', label: '1000 Gold', shortLabel: '1000G', color: '#5e4312', gold: 1000, rarity: 'rare', weight: 14 },
  { id: 'r8', label: 'SCAR Blood Red', shortLabel: 'SCAR', color: '#5e141c', weaponUnlock: { weapon: 'scar', skin: 2 }, rarity: 'legendary', weight: 6 },
];

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'm-login',
    title: 'Login Harian',
    description: 'Masuk ke lobi Blood Fire hari ini.',
    goal: 1,
    progressKey: 'loginDone',
    rewardGold: 250,
    rewardRuby: 10,
    rewardExp: 40,
  },
  {
    id: 'm-play1',
    title: 'Main 1 Pertandingan',
    description: 'Selesaikan satu laga di mode apa saja.',
    goal: 1,
    progressKey: 'matchesPlayed',
    rewardGold: 500,
    rewardRuby: 15,
    rewardExp: 80,
  },
  {
    id: 'm-kill3',
    title: 'Eliminasi 3 Lawan',
    description: 'Raih total 3 kill di arena tempur.',
    goal: 3,
    progressKey: 'killsToday',
    rewardGold: 750,
    rewardRuby: 25,
    rewardExp: 120,
  },
  {
    id: 'm-booyah',
    title: 'Raih Booyah!',
    description: 'Menangkan 1 pertandingan sebagai penyintas terakhir.',
    goal: 1,
    progressKey: 'winsToday',
    rewardGold: 1200,
    rewardRuby: 40,
    rewardExp: 180,
  },
];

// Preserves original Blood Fire redeem hashes exactly!
export const REDEEM_REWARDS: Record<string, [number, number]> = {
  t3bzkvtn7i: [500, 50],
  '255cztpntp9': [50000, 5],
  lypxuwmhbi: [10, 10000],
  '1d3do122ogg': [1111, 1111],
  qzyhiayvv2: [30, 2027],
};

export function hashRedeemCode(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function getRankLabel(rankPoints: number): string {
  if (rankPoints >= 3200) return 'GRANDMASTER';
  if (rankPoints >= 2600) return 'HEROIC';
  if (rankPoints >= 2000) return 'DIAMOND ' + (rankPoints >= 2400 ? 'III' : rankPoints >= 2200 ? 'II' : 'I');
  if (rankPoints >= 1400) return 'PLATINUM ' + (rankPoints >= 1800 ? 'III' : rankPoints >= 1600 ? 'II' : 'I');
  if (rankPoints >= 900) return 'GOLD ' + (rankPoints >= 1200 ? 'III' : rankPoints >= 1050 ? 'II' : 'I');
  if (rankPoints >= 400) return 'SILVER ' + (rankPoints >= 700 ? 'III' : rankPoints >= 550 ? 'II' : 'I');
  return 'BRONZE ' + (rankPoints >= 250 ? 'III' : rankPoints >= 120 ? 'II' : 'I');
}

export const BOT_NAMES = [
  'ViperX', 'RajaApi', 'ShadowID', 'Garuda99', 'RavenDark',
  'WolfBite', 'StormK', 'CrimsonF', 'GhostJR', 'SniperPro',
  'BaraMerah', 'Kobra77', 'AshRunner', 'PhantomZ', 'CobraID',
  'BlazeOne', 'NagaHitam', 'FangZero', 'FrostByte', 'ZeroKill',
];
