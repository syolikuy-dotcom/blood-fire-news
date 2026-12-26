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
  | 'chat'
  | 'operators'
  | 'pet'
  | 'loadout'
  | 'guild'
  | 'leaderboard'
  | 'mail';

export type WeaponId =
  | 'm4a1'
  | 'ak47'
  | 'scar'
  | 'groza'
  | 'famas'
  | 'mp40'
  | 'p90'
  | 'awm'
  | 'kar98k'
  | 'm1887'
  | 'm1014'
  | 'deagle';

export type WeaponCategory = 'rifle' | 'smg' | 'sniper' | 'shotgun' | 'pistol';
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
  falloffStart: number; // meters before damage starts tapering off
  minDamageRatio: number; // lowest multiplier at max range (0.25..0.85)
  armorPen?: number; // fraction of armor ignored (0..0.5)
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
  defaultScope?: ScopeLevel;
  airdropOnly?: boolean;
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

export type MuzzleType = 'none' | 'silencer' | 'compensator';
export type ScopeLevel = 1 | 2 | 4 | 8; // 1 = Red Dot, 2 = 2x, 4 = 4x, 8 = 8x Sniper
export type MagLevel = 1 | 2 | 3; // 1 = base, 2 = +25%, 3 = +50%
export type GripType = 'none' | 'foregrip' | 'angled';

export interface WeaponAttachments {
  muzzle: MuzzleType;
  scope: ScopeLevel;
  mag: MagLevel;
  grip: GripType;
}

export type OperatorSkillId = 'kira' | 'aegis' | 'alvaro' | 'vex';

export interface OperatorDef {
  id: OperatorSkillId;
  name: string;
  codename: string;
  role: string;
  skillName: string;
  description: string;
  passive: string;
  cooldownSec: number;
  durationSec: number;
  color: string;
  defaultLook: CharacterLook;
}

export type LanguageId = 'en' | 'id';

export type OutfitStyle = 'tactical' | 'hoodie' | 'trench' | 'exo' | 'samurai';
export type HeadgearStyle = 'hair' | 'helmet' | 'cap' | 'beret' | 'hood' | 'crown';
export type MaskStyle = 'half' | 'none' | 'cyber' | 'gasmask';
export type BackpackStyle = 'pack' | 'none' | 'wings' | 'katana' | 'shield';
export type ScarfStyle = 'scarf' | 'cape' | 'collar';

export type BodyType = 'male' | 'female';
export type HairStyle = 'spiky' | 'ponytail' | 'twintails' | 'bob';
export type AimPrecision = 'default' | 'scope' | 'full';

export interface CharacterLook {
  hair: string;
  jacket: string;
  scarf: string;
  pants: string;
  boots: string;
  glasses: string;
  bodyType?: BodyType;
  hairStyle?: HairStyle;
  outfitStyle?: OutfitStyle;
  headgear?: HeadgearStyle;
  mask?: MaskStyle;
  backpack?: BackpackStyle;
  scarfStyle?: ScarfStyle;
}

export type GameModeId = 'br-ranked' | 'br-classic' | 'cs-ranked' | 'cs' | 'lone-wolf' | 'training';
export type MapId = 'pulau-api' | 'lembah-merah' | 'factory' | 'iron-cage';

export interface RankTierDef {
  id: string;
  name: string;
  minPoints: number;
  maxPoints: number | null;
  divisions: string[];
  color: string;
  glow: string;
  rewardGold: number;
  rewardRuby: number;
  perk: string;
}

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
  hasDropPlane?: boolean;
  csRoundsToWin?: number;
  teamLabel?: string;
  badge?: string;
}

export interface PoiDef {
  name: string;
  x: number; // world X
  z: number; // world Z
  tier: 'high' | 'mid' | 'low';
}

export interface CsBuyItem {
  id: string;
  label: string;
  category: 'Senjata' | 'Armor' | 'Taktis';
  cost: number;
  weaponId?: WeaponId;
  armorLv?: 2 | 3;
  helmetLv?: 2 | 3;
  gloo?: number;
  frag?: number;
  smoke?: number;
  medkit?: number;
  inhaler?: number;
  mine?: number;
  bonfire?: number;
}

export interface VendingItemDef {
  id: string;
  label: string;
  cost: number;
  tag: string;
  color: string;
  kind: 'gloo' | 'medkit' | 'supermed' | 'vest3' | 'helm3' | 'awm' | 'uav' | 'frag' | 'chip' | 'revive' | 'bounty' | 'mine' | 'bonfire' | 'jumpshoes';
}

export type HudControlId =
  | 'joystick'
  | 'fire'
  | 'leftFire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'reload'
  | 'gloo'
  | 'frag'
  | 'smoke'
  | 'medkit'
  | 'skill';

export type HudPresetId = 'thumb' | 'claw3' | 'claw4' | 'custom';

export interface HudControlConfig {
  x: number; // % of viewport width (4..96)
  y: number; // % of viewport height (6..96)
  size: number; // scale multiplier (0.55..1.65)
  opacity: number; // 0.15..1
  hidden?: boolean;
}

export type HudLayoutConfig = Record<HudControlId, HudControlConfig>;

export interface GameSettings {
  language: LanguageId;
  sensitivity: number; // 0.4 - 2.4
  adsSensitivity: number; // 0.3 - 2.0
  sfxVolume: number; // 0 - 1
  graphics: 'low' | 'medium' | 'high' | 'max';
  highFps: 'normal' | 'high'; // normal = 60Hz cap, high = native 120Hz+
  shadows: boolean;
  autoResolution: boolean;
  autoLoot: boolean;
  aimAssist: boolean;
  aimPrecision?: AimPrecision;
  autoSprint: boolean;
  leftFireButton: boolean;
  crosshairColor: '#ffffff' | '#22c55e' | '#f5c400' | '#38bdf8' | '#ff3b3b';
  showFps: boolean;
  hudPreset: HudPresetId;
  hudLayout: HudLayoutConfig;
}

export type PetId = 'falco' | 'waggor' | 'ottero' | 'fox' | 'rocky';

export interface PetDef {
  id: PetId;
  name: string;
  title: string;
  skillName: string;
  description: string;
  color: string;
  accent: string;
  priceGold?: number;
  priceRuby?: number;
}

export type LoadoutPerkId = 'armor-crate' | 'bonfire' | 'bounty' | 'gloo-pack' | 'ammo-belt' | 'supply-map';

export interface LoadoutPerkDef {
  id: LoadoutPerkId;
  name: string;
  category: 'Survival' | 'Taktis';
  description: string;
  shortTag: string;
  color: string;
}

export interface MailItem {
  id: string;
  category: 'Sistem' | 'Event' | 'Update';
  title: string;
  sender: string;
  date: string;
  body: string;
  rewardGold?: number;
  rewardRuby?: number;
  rewardExp?: number;
}

export interface GuildInfo {
  name: string;
  tag: string;
  motto: string;
  level: number;
  dogTags: number;
  weeklyClaimed: boolean;
  members: Array<{ name: string; role: 'Leader' | 'Officer' | 'Member'; rank: string; online: boolean; contrib: number }>;
}

export interface LeaderboardEntry {
  uid: string;
  name: string;
  rankPoints: number;
  csPoints: number;
  kills: number;
  wins: number;
  guildTag: string;
  isPlayer?: boolean;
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
  operatorSkill?: OperatorSkillId;
  equippedPet?: PetId;
  equippedLoadout?: LoadoutPerkId;
  claimedMailIds?: string[];
  guild?: GuildInfo | null;
  equippedWeapon: EquippedWeapon | null;
  weaponCustom?: Partial<Record<WeaponId, WeaponAttachments>>;
  unlockedSkins: string[];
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
  category: 'Senjata' | 'Item' | 'Bundle' | 'Supply';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
  priceGold?: number;
  priceRuby?: number;
  originalPriceGold?: number;
  originalPriceRuby?: number;
  weaponUnlock?: { weapon: WeaponId; skin: WeaponSkinId };
  outfitUnlock?: CharacterLook;
  bonusGold?: number;
  bonusRuby?: number;
  badgeColor: string;
  accent: string;
  featured?: boolean;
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

export interface CareerMissionDef {
  id: string;
  title: string;
  description: string;
  goal: number;
  statKey: 'totalKills' | 'matches' | 'wins' | 'unlockedSkins' | 'level' | 'rankPoints';
  rewardGold: number;
  rewardRuby: number;
  rewardExp: number;
}

export interface StrikePassTier {
  level: number;
  id: string;
  label: string;
  rewardGold: number;
  rewardRuby: number;
  premiumLabel?: string;
}

export interface LoginDayReward {
  day: number;
  id: string;
  label: string;
  gold: number;
  ruby: number;
  exp: number;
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

export type RoyaleBannerId = 'gold' | 'diamond' | 'weapon';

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

export interface DamageIndicator {
  id: number;
  angleRad: number; // relative to player forward (0 = front, PI = behind, +right)
  life: number;
}

export interface MinimapEntity {
  x: number; // -1 to 1 normalized
  z: number; // -1 to 1 normalized
  type: 'bot' | 'ally' | 'loot' | 'airdrop' | 'firing' | 'gloo' | 'vehicle' | 'deathbox' | 'scan' | 'smoke' | 'barrel' | 'vending' | 'launchpad' | 'mushroom' | 'footstep' | 'chest' | 'arsenal' | 'bounty' | 'infobox' | 'cyber' | 'drone' | 'mine' | 'bonfire';
}

export type MatchPhase = 'plane' | 'skydive' | 'parachute' | 'combat' | 'buy';

export interface VehicleHudState {
  inVehicle: boolean;
  name: string;
  speedKmh: number;
  hp: number;
  maxHp: number;
  boosting: boolean;
}

export interface MapWaypoint {
  normX: number;
  normZ: number;
  distanceM: number;
  angleRel: number; // radians relative to player forward
}

export interface WeaponSlotHud {
  weapon: WeaponId;
  skin: WeaponSkinId;
  name: string;
  ammo: number;
  magSize: number;
  reserve: number;
  chipLv?: 0 | 1 | 2 | 3;
  attachments: WeaponAttachments;
}

export interface MatchHudState {
  active: boolean;
  modeId: GameModeId;
  modeTitle: string;
  mapId: MapId;
  mapName: string;
  arenaHalf: number;
  phase: MatchPhase;
  altitude: number;
  dropSpeed: number;
  planeNormPath: { x1: number; z1: number; x2: number; z2: number } | null;
  pois: Array<{ name: string; normX: number; normZ: number; tier: 'high' | 'mid' | 'low' }>;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  armor: number;
  maxArmor: number;
  armorLv: number;
  helmetLv: number;
  medkits: number;
  inhalers: number;
  repairKits: number;
  glooWalls: number;
  frags: number;
  smokes: number;
  mines?: number;
  bonfires?: number;
  jumpShoesLeft?: number;
  bonfireActive?: boolean;
  speedSurgeLeft?: number;
  kills: number;
  damage: number;
  headshots: number;
  alive: number;
  totalPlayers: number;
  timeLeft: number;
  zonePhase: number;
  zoneShrinking: boolean;
  zoneTimer: number;
  zoneDamageDps: number;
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
  slots: WeaponSlotHud[];
  reloading: boolean;
  reloadProgress: number;
  healing: boolean;
  healLabel: string;
  healProgress: number;
  ads: boolean;
  activeScope: ScopeLevel;
  crouching: boolean;
  prone: boolean;
  sliding: boolean;
  sprinting: boolean;
  pointerLocked: boolean;
  aimLocked?: boolean;
  aimLockHead?: boolean;
  hitmarker: 'none' | 'body' | 'head' | 'kill';
  damageFlash: number;
  damageIndicators: DamageIndicator[];
  streakBanner: { text: string; sub: string; color: string; life: number } | null;
  playerNormX: number;
  playerNormZ: number;
  playerYaw: number;
  minimapEntities: MinimapEntity[];
  waypoint: MapWaypoint | null;
  killFeed: KillFeedEntry[];
  floatingDamages: FloatingDamage[];
  lootPrompt: string | null;
  vehiclePrompt: string | null;
  ziplinePrompt?: string | null;
  interactPrompt?: string | null;
  onZipline?: boolean;
  reviveCards?: number;
  arsenalKeys?: number;
  bountyTarget?: { name: string; distanceM: number; timeLeft: number } | null;
  forecastZone?: { x: number; z: number; r: number } | null;
  redZone?: { x: number; z: number; r: number } | null;
  blueZone?: { x: number; z: number; r: number } | null;
  vehicle: VehicleHudState | null;
  operatorSkill: {
    id: OperatorSkillId;
    name: string;
    skillName: string;
    cooldownLeft: number;
    cooldownMax: number;
    activeLeft: number;
    color: string;
  };
  scanActive: boolean;
  uavTimeLeft?: number;
  coins: number;
  vendingNearby?: boolean;
  inSmoke: boolean;
  csState: {
    round: number;
    playerWins: number;
    enemyWins: number;
    roundsToWin: number;
    cash: number;
    buyTimeLeft: number;
    roundTimer: number;
    aliveAllies: number;
    aliveEnemies: number;
    lossStreak: number;
    weaponPairLabel: string | null;
    roundResult: string | null;
  } | null;
  fps: number;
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
