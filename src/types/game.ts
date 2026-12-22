export type PageId =
  | 'loading'
  | 'choice'
  | 'login'
  | 'guest'
  | 'lobby'
  | 'profile'
  | 'vault'
  | 'armory'
  | 'redeem'
  | 'match';

export type ModalId =
  | null
  | 'modes'
  | 'shop'
  | 'luckRoyale'
  | 'misi'
  | 'event'
  | 'topup'
  | 'admin'
  | 'settings'
  | 'avatar'
  | 'charQuick'
  | 'friends'
  | 'chat';

export type WeaponId = 'm4a1' | 'ak47' | 'scar' | 'mp40' | 'awm' | 'm1887';
export type WeaponCategory = 'rifle' | 'smg' | 'sniper' | 'shotgun';
export type WeaponSkinId = 0 | 1 | 2 | 3 | 4;

export interface WeaponSkinConfig {
  id: WeaponSkinId;
  name: string;
  metal: string;
  wood: string;
  accent: string;
  emissive?: string;
  metalness: number;
  roughness: number;
  priceGold?: number;
  priceRuby?: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  description: string;
  damage: number;
  headshotMult: number;
  fireRateMs: number;
  range: number;
  reloadMs: number;
  magSize: number;
  reserveMax: number;
  spread: number;
  adsSpread: number;
  recoilKick: number;
  pellets: number;
  bulletSpeed: number;
  soundFreq: number;
  soundType: OscillatorType;
  defaultColors: {
    metal: string;
    wood: string;
    accent: string;
  };
  stats: {
    damage: number;
    rate: number;
    range: number;
    accuracy: number;
    mobility: number;
  };
}

export interface CharacterLook {
  hair: string;
  jacket: string;
  scarf: string;
  pants: string;
  boots: string;
  glasses: string;
}

export type GameModeId = 'br-ranked' | 'br-classic' | 'cs-ranked' | 'cs' | 'training';
export type MapId = 'pulau-api' | 'lembah-merah' | 'factory';

export interface GameModeDef {
  id: GameModeId;
  title: string;
  subtitle: string;
  mapId: MapId;
  botCount: number;
  durationSec: number;
  ranked: boolean;
  zoneStartRadius: number;
  zoneEndRadius: number;
}

export type AvatarId = 'none' | 'face' | 'flame' | 'shield' | 'gem' | 'trophy' | 'person' | 'wheel';

export interface EquippedWeapon {
  weapon: WeaponId;
  skin: WeaponSkinId;
}

export interface MatchHistoryEntry {
  id: string;
  mode: string;
  mapName: string;
  placement: number;
  totalPlayers: number;
  kills: number;
  damage: number;
  goldEarned: number;
  expEarned: number;
  rankDelta: number;
  booyah: boolean;
  timestamp: number;
}

export interface PlayerProfile {
  uid: string;
  playerId: string;
  nickname: string;
  email?: string;
  accountType: 'email' | 'guest' | 'local';
  role?: 'player' | 'admin';
  gold: number;
  ruby: number;
  level: number;
  exp: number;
  rankPoints: number;
  rank: string;
  likes: number;
  wins: number;
  matches: number;
  totalKills: number;
  totalDamage: number;
  avatar: AvatarId;
  look: CharacterLook;
  equippedWeapon: EquippedWeapon | null;
  unlockedSkins: string[]; // format "weaponId:skinId"
  ownedItems: string[];
  claimedMissions: string[];
  redeemedCodes: string[];
  matchHistory: MatchHistoryEntry[];
  missionProgress: {
    loginDone: boolean;
    matchesPlayed: number;
    killsToday: number;
    winsToday: number;
  };
}

export interface EmoteDef {
  id: number;
  name: string;
  duration: number;
}

export interface FriendItem {
  uid: string;
  name: string;
  playerId: string;
  status: 'accepted' | 'pending-in' | 'pending-out';
  docId?: string;
  look?: CharacterLook;
  wp?: string;
  online?: boolean;
}

export interface TeamMember {
  uid: string;
  name: string;
  look: CharacterLook;
  wp?: string;
  ready?: boolean;
}

export interface InviteItem {
  id: string;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  size: number;
  status: 'pending' | 'accepted' | 'declined' | 'left';
  timestamp: number;
  direction: 'in' | 'out';
}

export interface ChatMessage {
  id: string;
  uid: string;
  name: string;
  avatar: AvatarId;
  look?: CharacterLook;
  msg: string;
  timestamp: number;
}

export interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface NotifItem {
  id: number;
  text: string;
  actions: Array<{ label: string; variant: 'accept' | 'decline'; onClick: () => void }>;
}

export interface ShopItem {
  id: string;
  name: string;
  category: 'Senjata' | 'Item' | 'Bundle';
  description: string;
  priceGold?: number;
  priceRuby?: number;
  weaponUnlock?: { weapon: WeaponId; skin: WeaponSkinId };
  outfitUnlock?: CharacterLook;
  badgeColor: string;
  accent: string;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  goal: number;
  progressKey: 'loginDone' | 'matchesPlayed' | 'killsToday' | 'winsToday';
  rewardGold: number;
  rewardRuby: number;
  rewardExp: number;
}

export interface RoyalePrize {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  gold?: number;
  ruby?: number;
  weaponUnlock?: { weapon: WeaponId; skin: WeaponSkinId };
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  weight: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  isPlayer: boolean;
  time: number;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  value: number;
  headshot: boolean;
  life: number;
}

export interface MinimapEntity {
  x: number; // -1 to 1 normalized
  z: number; // -1 to 1 normalized
  type: 'bot' | 'loot' | 'airdrop' | 'firing' | 'gloo';
}

export interface MatchHudState {
  active: boolean;
  modeId: GameModeId;
  modeTitle: string;
  mapName: string;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  armor: number;
  maxArmor: number;
  helmet: number;
  medkits: number;
  glooWalls: number;
  kills: number;
  damage: number;
  headshots: number;
  alive: number;
  totalPlayers: number;
  timeLeft: number;
  zoneRadius: number;
  zoneTargetRadius: number;
  zoneNormX: number;
  zoneNormZ: number;
  zoneNormR: number;
  targetZoneNormX: number;
  targetZoneNormZ: number;
  targetZoneNormR: number;
  inZone: boolean;
  activeSlot: number;
  slots: Array<{
    weapon: WeaponId;
    skin: WeaponSkinId;
    name: string;
    ammo: number;
    magSize: number;
    reserve: number;
  }>;
  reloading: boolean;
  reloadProgress: number;
  healing: boolean;
  healProgress: number;
  ads: boolean;
  crouching: boolean;
  sprinting: boolean;
  pointerLocked: boolean;
  hitmarker: 'none' | 'body' | 'head' | 'kill';
  damageFlash: number;
  playerNormX: number;
  playerNormZ: number;
  playerYaw: number;
  minimapEntities: MinimapEntity[];
  killFeed: KillFeedEntry[];
  floatingDamages: FloatingDamage[];
  lootPrompt: string | null;
  paused: boolean;
  finished: boolean;
  result: {
    booyah: boolean;
    placement: number;
    totalPlayers: number;
    kills: number;
    damage: number;
    headshots: number;
    goldEarned: number;
    rubyEarned: number;
    expEarned: number;
    rankDelta: number;
    survivalSec: number;
  } | null;
}
