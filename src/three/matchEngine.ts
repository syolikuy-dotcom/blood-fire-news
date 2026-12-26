import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BOT_NAMES,
  CS_BUY_ITEMS,
  DEFAULT_SETTINGS,
  FF_VENDING_ITEMS,
  GAME_MODES,
  LONE_WOLF_LOADOUTS,
  MAP_LABELS,
  MAP_POIS,
  OPERATORS,
  WEAPONS,
} from '../data/catalog';
import { audio } from '../services/audio';
import type { CombatEventPayload, RemotePlayerState } from '../services/multiplayer';
import type {
  CharacterLook,
  DamageIndicator,
  EquippedWeapon,
  FloatingDamage,
  GameModeDef,
  GameModeId,
  GameSettings,
  KillFeedEntry,
  LoadoutPerkId,
  MagLevel,
  MapId,
  MapWaypoint,
  MatchHudState,
  MatchPhase,
  MinimapEntity,
  OperatorDef,
  OperatorSkillId,
  PetId,
  ScopeLevel,
  WeaponAttachments,
  WeaponId,
  WeaponSkinId,
} from '../types/game';
import { createCharacterRig, type CharacterRig } from './character';
import {
  afterDraw,
  createConcreteTexture,
  createContactShadowTexture,
  createContainerTexture,
  createCrateTexture,
  createRoofTileTexture,
  createSkyGradientTexture,
  createSunGlowTexture,
  createTerrainTexture,
  detectSoftwareWebGL,
  disposeSafe,
} from './textures';
import {
  buildBonfire,
  buildCyberMushroom,
  buildExplosiveBarrel,
  buildHelipad,
  buildInfoBox,
  buildLandmine,
  buildLaunchPad,
  buildLootPickup,
  buildMushroomProp,
  buildParachuteCanopy,
  buildRadioTower,
  buildSandbagWall,
  buildStreetLamp,
  buildSupplyDrone,
  buildTacticalBuggy,
  buildTransportPlane,
  buildVendingMachine,
  buildWatchtower,
  createGlooWallGeometry,
  type TransportPlaneRig,
  type VehicleRig,
} from './worldProps';

interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  isGloo?: boolean;
  glooRef?: GlooWall;
}

interface WeaponSlotState {
  weapon: WeaponId;
  skin: WeaponSkinId;
  ammo: number;
  reserve: number;
  chipLv?: 0 | 1 | 2 | 3;
  attachments: WeaponAttachments;
}

interface BotActor {
  id: string;
  name: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorLv: number;
  helmetLv: number;
  weapon: WeaponId;
  targetX: number;
  targetZ: number;
  strafeDir: number;
  strafeTimer: number;
  fireCooldown: number;
  lastFiredTime: number;
  hitFlash: number;
  alive: boolean;
  respawnTimer: number;
  team: 'enemy' | 'ally';
  vy: number;
  grounded: boolean;
  glooWalls: number;
  glooCooldown: number;
  frags: number;
  smokes: number;
  grenadeCooldown: number;
  medkits: number;
  healTimer: number;
  jumpCooldown: number;
  crouching: boolean;
  burstLeft: number;
  burstCooldown: number;
  aiState: 'patrol' | 'engage' | 'flank' | 'retreat' | 'heal' | 'zone';
  lastHitTime: number;
  lastThreatX: number;
  lastThreatZ: number;
  stuckTimer: number;
  targetScanTimer: number;
  cachedTargetId: string | null;
  cachedTargetIsPlayer: boolean;
  unstuckYawOffset: number;
  unstuckTimer: number;
}

interface RemoteActor {
  uid: string;
  name: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  yaw: number;
  targetYaw: number;
  hp: number;
  weapon: WeaponId;
  skin: WeaponSkinId;
  crouching: boolean;
  prone: boolean;
  alive: boolean;
  team: 'enemy' | 'ally';
  hitFlash: number;
}

interface Bullet {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  headshotMult: number;
  falloffStart: number;
  minDamageRatio: number;
  armorPen: number;
  dist: number;
  maxRange: number;
  isPlayer: boolean;
  ownerId: string;
  ownerName: string;
  ownerTeam: 'player' | 'ally' | 'enemy';
  weaponName: string;
}

interface ThrowableObj {
  mesh: THREE.Mesh;
  kind: 'frag' | 'smoke';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  ownerId: string;
  isPlayer: boolean;
  damageMult: number;
}

interface SmokeCloud {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface LootDrop {
  id: number;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  type:
    | 'weapon'
    | 'medkit'
    | 'inhaler'
    | 'repair'
    | 'gloo'
    | 'frag'
    | 'smoke'
    | 'vest'
    | 'helmet'
    | 'ammo'
    | 'att-silencer'
    | 'att-comp'
    | 'att-scope'
    | 'att-mag'
    | 'att-grip'
    | 'coin'
    | 'chip'
    | 'key'
    | 'mine'
    | 'bonfire'
    | 'jumpshoes'
    | 'deathbox';
  weaponId?: WeaponId;
  level?: number;
  label: string;
  bobPhase: number;
  isDeathBox?: boolean;
}

interface GlooWall {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  collider: Collider;
}

interface Airdrop {
  group: THREE.Group;
  chute: THREE.Mesh;
  beacon: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  landed: boolean;
  opened: boolean;
}

interface BarrelObj {
  id: number;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  hp: number;
  exploded: boolean;
}

interface VehicleObj {
  id: number;
  rig: VehicleRig;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _proj = new THREE.Vector3();

function mapSizeFor(mapId: MapId): number {
  if (mapId === 'pulau-api') return 190;
  if (mapId === 'lembah-merah') return 150;
  if (mapId === 'iron-cage') return 42;
  return 86;
}

function groundHeightAt(x: number, z: number, mapId: MapId): number {
  if (mapId === 'factory' || mapId === 'iron-cage') {
    return 0;
  }
  const dist = Math.hypot(x, z);
  const rimStart = mapSizeFor(mapId) * 0.78;
  const edgeBoost = Math.max(0, (dist - rimStart) * 0.085);
  if (mapId === 'lembah-merah') {
    return Math.sin(x * 0.038) * Math.cos(z * 0.038) * 1.55 + Math.sin((x + z) * 0.022) * 0.95 + edgeBoost;
  }
  return Math.sin(x * 0.031) * Math.cos(z * 0.031) * 1.35 + Math.cos(x * 0.062 - z * 0.036) * 0.48 + edgeBoost;
}

function computeBallisticDamage(
  baseDamage: number,
  headshotMult: number,
  isHead: boolean,
  dist: number,
  falloffStart: number,
  maxRange: number,
  minDamageRatio: number,
  armorPen: number,
  armorLv: number,
  armorPool: number,
  helmetLv: number,
): { finalDmg: number; falloffMult: number; armorAbsorbed: number } {
  // Smooth distance damage falloff (100% inside falloffStart -> tapers to minDamageRatio at maxRange)
  let falloffMult = 1.0;
  if (dist > falloffStart) {
    const span = Math.max(1, maxRange - falloffStart);
    const t = Math.min(1, (dist - falloffStart) / span);
    falloffMult = 1 - t * (1 - minDamageRatio);
  }
  const raw = baseDamage * falloffMult * (isHead ? headshotMult : 1.0);
  // Effective Vest / Helmet mitigation reduced partially by weapon armor penetration
  let armorMult = 1.0;
  let armorAbsorbed = 0;
  if (isHead) {
    const baseHelm = helmetLv === 3 ? 0.56 : helmetLv === 2 ? 0.7 : helmetLv === 1 ? 0.85 : 1.0;
    armorMult = Math.min(1.0, baseHelm + (1 - baseHelm) * armorPen);
  } else if (armorPool > 0 && armorLv > 0) {
    const baseVest = armorLv === 3 ? 0.52 : armorLv === 2 ? 0.66 : 0.8;
    armorMult = Math.min(1.0, baseVest + (1 - baseVest) * armorPen);
    armorAbsorbed = raw * 0.34;
  }
  return {
    finalDmg: Math.max(1, Math.round(raw * armorMult)),
    falloffMult,
    armorAbsorbed,
  };
}

const ZONE_PHASES = [
  { wait: 16, shrink: 34, ratio: 0.68, dps: 3 },
  { wait: 14, shrink: 30, ratio: 0.48, dps: 6 },
  { wait: 12, shrink: 28, ratio: 0.3, dps: 10 },
  { wait: 10, shrink: 24, ratio: 0.17, dps: 16 },
  { wait: 8, shrink: 20, ratio: 0.08, dps: 24 },
  { wait: 6, shrink: 16, ratio: 0.02, dps: 36 },
];

export class MatchEngine3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;

  private mode: GameModeDef;
  private mapId: MapId;
  private arenaHalf: number;
  private playerLook: CharacterLook;
  private playerNickname: string;
  private operator: OperatorDef;
  private settings: GameSettings;
  private onHudUpdate: (state: MatchHudState) => void;
  private onMatchEnd?: (result: NonNullable<MatchHudState['result']>) => void;

  private colliders: Collider[] = [];
  private bots: BotActor[] = [];
  private bullets: Bullet[] = [];
  private throwables: ThrowableObj[] = [];
  private smokeClouds: SmokeCloud[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private particles: Particle[] = [];
  private loots: LootDrop[] = [];
  private gloos: GlooWall[] = [];
  private airdrops: Airdrop[] = [];
  private barrels: BarrelObj[] = [];
  private vehicles: VehicleObj[] = [];
  private launchPads: Array<{ group: THREE.Group; ring: THREE.Mesh; x: number; y: number; z: number; yaw: number; cooldown: number }> = [];
  private mushrooms: Array<{ id: number; group: THREE.Group; x: number; y: number; z: number; level: 1 | 2 | 3; epGain: number; eaten: boolean }> = [];
  private vendings: Array<{ group: THREE.Group; x: number; y: number; z: number }> = [];
  private cloudsMesh: THREE.InstancedMesh | null = null;
  private towerBeacon: THREE.Mesh | null = null;
  private coins = 300;
  private uavTimeLeft = 0;
  private vendingNearby = false;
  private activeEmoteId = -1;
  private activeEmoteTimer = 0;
  private killFeed: KillFeedEntry[] = [];
  private floatingDamages: FloatingDamage[] = [];
  private damageIndicators: DamageIndicator[] = [];
  private nextId = 1;

  // Match Phase & Drop Plane
  private phase: MatchPhase = 'combat';
  private planeRig: TransportPlaneRig | null = null;
  private planeStart = new THREE.Vector2(-120, -60);
  private planeEnd = new THREE.Vector2(120, 60);
  private planeT = 0;
  private chuteMesh: THREE.Group | null = null;
  private dropSpeed = 0;

  // CS Mode Economy & Round Rules
  private isCs = false;
  private csRound = 1;
  private csPlayerWins = 0;
  private csEnemyWins = 0;
  private csRoundsToWin = 3;
  private csCash = 1000;
  private csBuyTimer = 12;
  private csRoundTimer = 90;
  private csLossStreak = 0;
  private csWeaponPairLabel: string | null = null;
  private csRoundResult: string | null = null;
  private csResetTimer = 0;
  private playerDownedInCs = false;

  // Player state
  private playerRig: CharacterRig;
  private px = 0;
  private py = 0;
  private pz = 18;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private yaw = Math.PI;
  private pitch = 0.06;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private prevYaw = Math.PI;
  private smoothedTurnVel = 0;
  private landImpact = 0;
  private hurtAnim = 0;
  private throwAnimTimer = 0;
  private hp = 200;
  private maxHp = 200;
  private ep = 60;
  private maxEp = 200;
  private armor = 65;
  private maxArmor = 100;
  private armorLv = 1;
  private helmetLv = 1;
  private medkits = 3;
  private inhalers = 2;
  private repairKits = 1;
  private glooWalls = 4;
  private frags = 2;
  private smokes = 2;
  private kills = 0;
  private damageDealt = 0;
  private headshots = 0;
  private firstBloodDone = false;
  private multiKillCount = 0;
  private multiKillTimer = 0;
  private streakBanner: MatchHudState['streakBanner'] = null;
  private totalPlayers = 16;

  // Tactical slide
  private sliding = false;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDirX = 0;
  private slideDirZ = 0;

  // Operator active skill + Pet & Loadout perks
  private skillCooldown = 0;
  private skillActiveLeft = 0;
  private equippedPet: PetId = 'falco';
  private equippedLoadout: LoadoutPerkId = 'armor-crate';
  private waggorTimer = 28;
  private sunLight: THREE.DirectionalLight | null = null;
  private targetFpsCap = 0;
  private frameAccum = 0;
  private baseDpr = 1;
  private dynScale = 1;
  private slowFrames = 0;
  private fastFrames = 0;
  private shadowAccum = 0;
  private botAnimTick = 0;

  // Vehicle
  private activeVehicle: VehicleObj | null = null;

  // Waypoint ping
  private waypointPos: { x: number; z: number } | null = null;

  private slots: WeaponSlotState[] = [];
  private activeSlot = 0;
  private fireTimer = 0;
  private recoilAmt = 0;
  private cameraShake = 0;
  private reloading = false;
  private reloadTimer = 0;
  private healing = false;
  private healKind: 'medkit' | 'inhaler' | 'repair' = 'medkit';
  private healTimer = 0;
  private healDuration = 2.5;
  private ads = false;
  private crouching = false;
  private prone = false;
  private sprinting = false;
  private hitmarker: MatchHudState['hitmarker'] = 'none';
  private hitmarkerTimer = 0;
  private damageFlash = 0;
  private stepTimer = 0;
  private dragUpVel = 0;
  private aimLocked = false;
  private aimLockHead = false;
  private prevAimLocked = false;
  private prevAimLockHead = false;

  // 6-Phase Continuous Safe Zone state
  private zonePhaseIdx = 0;
  private zoneShrinking = false;
  private zonePhaseTimer = 16;
  private zoneX = 0;
  private zoneZ = 0;
  private zoneRadius = 185;
  private zoneStartX = 0;
  private zoneStartZ = 0;
  private zoneStartR = 185;
  private zoneTargetX = 0;
  private zoneTargetZ = 0;
  private zoneTargetRadius = 125;
  private zoneDamageDps = 3;
  private zoneMesh!: THREE.Mesh;
  private targetZoneRingMesh?: THREE.Mesh;
  private zoneTickTimer = 0;
  private weaponCustom: Partial<Record<WeaponId, WeaponAttachments>> = {};
  private timeLeft = 420;
  private survivalSec = 0;
  private airdropTimer = 26;
  // Red Zone (Zona Bahaya) Artillery Airstrikes
  private redZoneActive = false;
  private redZoneX = 0;
  private redZoneZ = 0;
  private redZoneRadius = 38;
  private redZoneTimer = 0;
  private redZoneNextCooldown = 28;
  private redZoneShellTimer = 0;
  private redZoneRingMesh?: THREE.Mesh;
  private redZoneStrikes: Array<{
    ring: THREE.Mesh;
    beam: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    timer: number;
    maxTimer: number;
  }> = [];
  // 3D Ziplines
  private ziplines: Array<{
    ax: number;
    ay: number;
    az: number;
    bx: number;
    by: number;
    bz: number;
    len: number;
  }> = [];
  private nearbyZipline: { idx: number; fromEnd: 'a' | 'b' } | null = null;
  private activeZiplineIdx = -1;
  private ziplineT = 0;
  private ziplineDir: 1 | -1 = 1;
  // Booyah Slow-Motion Victory Orbit
  private booyahSlowMoTimer = 0;
  private booyahOrbitAngle = 0;
  private booyahBurstTimer = 0;
  // War Chests, Arsenal Vault, Blue High-Tier Zone & Self-Revive Card
  private reviveCards = 0;
  private arsenalKeys = 0;
  private warChests: Array<{ group: THREE.Group; lid: THREE.Mesh; x: number; y: number; z: number; opened: boolean }> = [];
  private arsenalVault: { group: THREE.Group; door: THREE.Mesh; beacon: THREE.Mesh; x: number; y: number; z: number; opened: boolean } | null = null;
  private blueZonePos: { x: number; z: number; r: number } | null = null;
  private blueZoneRingMesh?: THREE.Mesh;
  private nearbySpecial: { kind: 'chest'; idx: number } | { kind: 'arsenal' } | { kind: 'infobox'; idx: number } | null = null;
  // Big Update: Info Box, Cyber Mushroom, Supply Drone, Landmine, Bonfire, Jump Shoes
  private infoBoxes: Array<{ group: THREE.Group; screen: THREE.Mesh; ring: THREE.Mesh; x: number; y: number; z: number; used: boolean }> = [];
  private cyberMushrooms: Array<{ group: THREE.Group; ring: THREE.Mesh; x: number; y: number; z: number; used: boolean }> = [];
  private supplyDrones: Array<{
    group: THREE.Group;
    crate: THREE.Group;
    rotors: THREE.Object3D[];
    beam: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    hp: number;
    state: 'flying' | 'falling' | 'landed' | 'looted';
    crateY: number;
    crateOpened: boolean;
  }> = [];
  private landmines: Array<{ group: THREE.Group; led: THREE.Mesh; x: number; y: number; z: number; ownerId: string; armed: boolean; armTimer: number }> = [];
  private bonfires: Array<{ group: THREE.Group; flame: THREE.Mesh; ring: THREE.Mesh; x: number; y: number; z: number; life: number }> = [];
  private mines = 1;
  private bonfiresCount = 0;
  private jumpShoesLeft = 0;
  private speedSurgeLeft = 0;
  private zoneForecastPos: { x: number; z: number; r: number } | null = null;
  private paused = false;
  private finished = false;
  private matchResult: MatchHudState['result'] = null;

  // Camera smoothing
  private camCurPos = new THREE.Vector3(0, 4, 24);
  private camCurLook = new THREE.Vector3(0, 1.4, 14);
  private muzzleLight: THREE.PointLight;
  private muzzleLightLife = 0;

  // FPS counter
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  // Shared Geometries & Materials
  private bulletGeo = new THREE.BoxGeometry(0.06, 0.06, 1.55);
  private bulletPlayerMat = new THREE.MeshBasicMaterial({ color: '#ffea5c' });
  private bulletEnemyMat = new THREE.MeshBasicMaterial({ color: '#ff4238' });
  private grenadeGeo = new THREE.SphereGeometry(0.18, 10, 10);
  private fragMat = new THREE.MeshStandardMaterial({ color: '#2b3d2c', roughness: 0.45, metalness: 0.55 });
  private smokeCanMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4, metalness: 0.65 });
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private glooGeo: THREE.BufferGeometry = createGlooWallGeometry();
  private smokePuffGeo = new THREE.SphereGeometry(2.6, 10, 8);
  private sparkMat = new THREE.MeshBasicMaterial({ color: '#ffd066' });
  private fireMat = new THREE.MeshBasicMaterial({ color: '#ff6a1a' });
  private bloodMat = new THREE.MeshBasicMaterial({ color: '#e0202a' });
  private glooSparkMat = new THREE.MeshBasicMaterial({ color: '#38e8ff' });
  private dustMat = new THREE.MeshBasicMaterial({ color: '#b8a990' });
  private glooMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#0891b2',
    emissiveIntensity: 0.42,
    roughness: 0.14,
    metalness: 0.28,
    transparent: true,
    opacity: 0.86,
  });

  // Zero-GC Object Pools (avoid scene.add/remove & GC churn during firefights)
  private playerBulletPool: THREE.Mesh[] = [];
  private enemyBulletPool: THREE.Mesh[] = [];
  private particlePool: THREE.Mesh[] = [];
  private shockwaveGeo = new THREE.RingGeometry(0.4, 0.72, 20);
  private shockwavePool: THREE.Mesh[] = [];
  private strikeRingGeo = new THREE.RingGeometry(4.2, 6.2, 20);
  private strikeBeamGeo = new THREE.CylinderGeometry(0.18, 0.95, 22, 10, 1, true);
  private bountyBotId: string | null = null;
  private bountyTimer = 0;
  private botById = new Map<string, BotActor>();
  private remoteActors = new Map<string, RemoteActor>();
  private onLocalCombatEvent?: (evt: Omit<CombatEventPayload, 'id' | 'senderUid' | 'tMs'>) => void;
  private lastFireEvtTime = 0;

  // Input state
  private keys = new Set<string>();
  private firingHeld = false;
  private pointerLocked = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private aimDragging = false;
  private lastAimX = 0;
  private lastAimY = 0;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver;
  private pendingLootNearby: LootDrop | null = null;
  private nearbyVehicle: VehicleObj | null = null;

  constructor(
    container: HTMLElement,
    opts: {
      modeId: GameModeId;
      playerLook: CharacterLook;
      playerNickname: string;
      equippedWeapon: EquippedWeapon | null;
      weaponCustom?: Partial<Record<WeaponId, WeaponAttachments>>;
      operatorSkill?: OperatorSkillId;
      equippedPet?: PetId;
      equippedLoadout?: LoadoutPerkId;
      settings?: GameSettings;
      onHudUpdate: (state: MatchHudState) => void;
      onMatchEnd?: (result: NonNullable<MatchHudState['result']>) => void;
      onLocalCombatEvent?: (evt: Omit<CombatEventPayload, 'id' | 'senderUid' | 'tMs'>) => void;
    },
  ) {
    this.container = container;
    this.mode = GAME_MODES.find((m) => m.id === opts.modeId) || GAME_MODES[0];
    this.mapId = this.mode.mapId;
    this.arenaHalf = mapSizeFor(this.mapId);
    this.playerLook = opts.playerLook;
    this.playerNickname = opts.playerNickname;
    this.weaponCustom = opts.weaponCustom || {};
    this.operator = OPERATORS.find((o) => o.id === (opts.operatorSkill || 'kira')) || OPERATORS[0];
    this.equippedPet = opts.equippedPet || 'falco';
    this.equippedLoadout = opts.equippedLoadout || 'armor-crate';
    this.settings = opts.settings || { ...DEFAULT_SETTINGS };
    this.onHudUpdate = opts.onHudUpdate;
    this.onMatchEnd = opts.onMatchEnd;
    this.onLocalCombatEvent = opts.onLocalCombatEvent;
    this.targetFpsCap = this.settings.highFps === 'normal' ? 1 / 61 : 0;

    this.isCs = Boolean(this.mode.csRoundsToWin);
    this.csRoundsToWin = this.mode.csRoundsToWin || 3;
    this.timeLeft = this.mode.durationSec;
    this.zoneRadius = this.mode.zoneStartRadius;
    this.zoneStartR = this.zoneRadius;
    this.totalPlayers = this.mode.botCount + 1;

    // Operator passives
    if (this.operator.id === 'alvaro') this.frags += 2;
    if (this.operator.id === 'aegis') {
      this.medkits += 1;
      this.repairKits += 1;
    }

    // Free Fire Pre-Match Loadout Perks
    if (this.equippedLoadout === 'armor-crate') {
      this.armorLv = 2;
      this.helmetLv = 2;
      this.maxArmor = 90;
      this.armor = 90;
    } else if (this.equippedLoadout === 'bonfire') {
      this.medkits += 1;
      this.inhalers += 1;
      this.bonfiresCount += 1;
      this.ep = Math.min(this.maxEp, this.ep + 30);
    } else if (this.equippedLoadout === 'gloo-pack') {
      this.glooWalls += 2;
    } else if (this.equippedLoadout === 'supply-map') {
      this.repairKits += 1;
      this.airdropTimer = 14;
    }

    // Initial 3-slot weapon loadout (Primary, Close-range/Sidearm, Marksman/Sniper)
    const primary: EquippedWeapon = opts.equippedWeapon || { weapon: 'm4a1', skin: 0 };
    const secondary: WeaponId = this.isCs
      ? 'deagle'
      : primary.weapon === 'm1887'
        ? 'mp40'
        : primary.weapon === 'mp40' || primary.weapon === 'p90'
          ? 'scar'
          : 'm1887';
    this.slots = this.isCs && this.mode.id !== 'lone-wolf'
      ? [
          this.makeSlot('deagle', 0),
          this.makeSlot('mp40', 0),
          this.makeSlot(primary.weapon, primary.skin),
        ]
      : [
          this.makeSlot(primary.weapon, primary.skin),
          this.makeSlot(secondary, 0),
          this.makeSlot(this.isCs ? 'mp40' : 'kar98k', 0),
        ];
    if (this.isCs && this.mode.id !== 'lone-wolf') {
      this.slots[1].ammo = 0;
      this.slots[1].reserve = 0;
      this.slots[2].ammo = 0;
      this.slots[2].reserve = 0;
    }

    this.isSoftwareGl = detectSoftwareWebGL();
    const gfx = this.settings.graphics;
    const wantShadows = !this.isSoftwareGl && gfx !== 'low' && this.settings.shadows;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && (gfx === 'high' || gfx === 'max'),
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    const dprCap = gfx === 'max' ? 2.0 : gfx === 'high' ? 1.65 : gfx === 'medium' ? 1.35 : 1.0;
    this.baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap);
    this.renderer.setPixelRatio(this.baseDpr);
    this.renderer.shadowMap.enabled = wantShadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setSize(Math.max(container.clientWidth, 1), Math.max(container.clientHeight, 1));
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColors =
      this.mapId === 'pulau-api'
        ? { top: '#185499', mid: '#4e96db', horiz: '#cfe3f5', fog: '#9dc2df' }
        : this.mapId === 'lembah-merah'
          ? { top: '#4a1d6e', mid: '#d96b27', horiz: '#f5d08a', fog: '#cc9466' }
          : this.mapId === 'iron-cage'
            ? { top: '#140f3d', mid: '#3b1d7a', horiz: '#ff5d8f', fog: '#3a2260' }
            : { top: '#245a94', mid: '#6398cc', horiz: '#dce7f2', fog: '#a3bfd8' };

    this.scene.background = createSkyGradientTexture(skyColors.top, skyColors.mid, skyColors.horiz);
    const fogFar = this.arenaHalf > 140 ? (gfx === 'low' ? 280 : 390) : (gfx === 'low' ? 200 : 270);
    this.scene.fog = new THREE.Fog(skyColors.fog, this.arenaHalf > 140 ? 110 : 72, fogFar);

    this.camera = new THREE.PerspectiveCamera(
      62,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.25,
      this.arenaHalf > 140 ? (gfx === 'low' ? 400 : 580) : (gfx === 'low' ? 290 : 420),
    );

    if (!this.isSoftwareGl && (gfx === 'high' || gfx === 'max')) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    this.setupLighting(skyColors.horiz);
    // Mark shared geometries/materials so per-entity disposeSafe never frees shared GPU buffers
    this.bulletGeo.userData.shared = true;
    this.bulletPlayerMat.userData.shared = true;
    this.bulletEnemyMat.userData.shared = true;
    this.grenadeGeo.userData.shared = true;
    this.fragMat.userData.shared = true;
    this.smokeCanMat.userData.shared = true;
    this.particleGeo.userData.shared = true;
    this.glooGeo.userData.shared = true;
    this.smokePuffGeo.userData.shared = true;
    this.sparkMat.userData.shared = true;
    this.fireMat.userData.shared = true;
    this.bloodMat.userData.shared = true;
    this.glooSparkMat.userData.shared = true;
    this.dustMat.userData.shared = true;
    this.glooMat.userData.shared = true;

    this.buildWorld();
    this.buildZoneWall();
    this.initNextZoneTarget();
    this.initPools();

    const isLoneWolf = this.mode.id === 'lone-wolf';
    if (isLoneWolf) {
      const pair = LONE_WOLF_LOADOUTS[0];
      this.slots = [this.makeSlot(pair[0], primary.skin), this.makeSlot(pair[1], 0)];
      this.csWeaponPairLabel = `${WEAPONS[pair[0]].name} + ${WEAPONS[pair[1]].name}`;
      this.activeSlot = 0;
      this.armorLv = 2;
      this.helmetLv = 2;
      this.maxArmor = 90;
      this.armor = 90;
      this.glooWalls = 3;
      this.medkits = 2;
    }

    // Build player character rig
    this.playerRig = createCharacterRig(this.playerLook, false);
    this.playerRig.setWeapon(this.slots[0].weapon, this.slots[0].skin);
    this.px = 0;
    this.pz = isLoneWolf ? 24 : this.isCs ? 28 : 18;
    this.py = groundHeightAt(this.px, this.pz, this.mapId);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.scene.add(this.playerRig.root);

    this.muzzleLight = new THREE.PointLight('#ffb84d', 0, 12);
    this.scene.add(this.muzzleLight);

    this.spawnVehicles();
    this.spawnBarrels();
    this.spawnInitialLoots();
    this.spawnLaunchPads();
    this.spawnMushrooms();
    this.spawnVendingMachines();
    this.spawnZiplines();
    this.spawnBlueZone();
    this.spawnWarChests();
    this.spawnArsenalVault();
    this.spawnInfoBoxes();
    this.spawnCyberMushrooms();
    this.spawnSupplyDrones();
    this.spawnHelipads();
    this.spawnBots();

    // Start in Drop Plane for BR modes, Buy Phase for CS modes, Instant Combat for Lone Wolf / Training
    if (this.mode.hasDropPlane) {
      this.startDropPlane();
    } else if (isLoneWolf) {
      this.phase = 'combat';
      this.csBuyTimer = 0;
      this.csRoundTimer = 60;
      this.streakBanner = {
        text: `ROUND 1 · ${this.csWeaponPairLabel}`,
        sub: '1V1 DUEL — FIRST TO 5',
        color: '#f97316',
        life: 2.6,
      };
    } else if (this.isCs) {
      this.phase = 'buy';
      this.csBuyTimer = 14;
      this.csRoundTimer = 90;
      this.csCash = 1000;
    } else {
      this.phase = 'combat';
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.bindEvents();

    audio.unlock();
    audio.setVolume(this.settings.sfxVolume);
    audio.matchStart();

    this.emitHud();
    this.loop();
  }

  private makeSlot(weapon: WeaponId, skin: WeaponSkinId): WeaponSlotState {
    const def = WEAPONS[weapon];
    const reserveMult = this.equippedLoadout === 'ammo-belt' ? 1.35 : 1.0;
    const custom = this.weaponCustom[weapon];
    const magLv: MagLevel = custom?.mag || 1;
    const magMult = magLv === 3 ? 1.5 : magLv === 2 ? 1.25 : 1;
    return {
      weapon,
      skin,
      ammo: Math.round(def.magSize * magMult),
      reserve: Math.round(def.reserveMax * reserveMult),
      attachments: {
        muzzle: custom?.muzzle || 'none',
        scope: custom?.scope || def.defaultScope || 1,
        mag: magLv,
        grip: custom?.grip || 'none',
      },
    };
  }

  private effectiveMagSize(slot: WeaponSlotState): number {
    const base = WEAPONS[slot.weapon].magSize;
    const mult = slot.attachments.mag === 3 ? 1.5 : slot.attachments.mag === 2 ? 1.25 : 1;
    return Math.round(base * mult);
  }

  private setupLighting(horizColor: string) {
    const gfx = this.settings.graphics;
    const isNeon = this.mapId === 'iron-cage';
    const hemi = new THREE.HemisphereLight(
      isNeon ? '#c4b5fd' : '#a8d5fa',
      isNeon ? '#312e81' : '#3d4f2e',
      gfx === 'low' ? 0.96 : 0.85,
    );
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(isNeon ? '#f0abfc' : '#fff0c4', gfx === 'low' ? 1.8 : 2.0);
    sun.position.set(68, 92, 54);
    const wantShadows = !this.isSoftwareGl && gfx !== 'low' && this.settings.shadows;
    if (wantShadows) {
      sun.castShadow = true;
      const shSize = gfx === 'max' ? 1024 : 512;
      sun.shadow.mapSize.set(shSize, shSize);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 190;
      const d = 34;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0008;
      sun.shadow.normalBias = 0.04;
    }
    this.sunLight = sun;
    this.scene.add(sun);
    this.scene.add(sun.target);

    const fill = new THREE.DirectionalLight(isNeon ? '#22d3ee' : horizColor, isNeon ? 0.78 : 0.36);
    fill.position.set(-55, 32, -45);
    this.scene.add(fill);
  }

  private buildWorld() {
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const terrainSize = this.arenaHalf * 2.9;
    const segs = this.mapId === 'factory' || this.mapId === 'iron-cage' ? 2 : this.settings.graphics === 'low' ? 22 : 32;
    const geo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
    geo.rotateX(-Math.PI / 2);

    if (this.mapId !== 'factory' && this.mapId !== 'iron-cage') {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        pos.setY(i, groundHeightAt(vx, vz, this.mapId));
      }
      geo.computeVertexNormals();
    }

    const tTex = createTerrainTexture(this.mapId, 18);
    tTex.anisotropy = maxAniso;
    const groundMat = new THREE.MeshStandardMaterial({
      map: tTex,
      roughness: 0.94,
      metalness: 0.04,
    });
    const ground = new THREE.Mesh(geo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Horizon tropical ocean & golden sandy beach ring on Solara Island
    if (this.mapId === 'pulau-api') {
      const beach = new THREE.Mesh(
        new THREE.CircleGeometry(this.arenaHalf * 1.48, 56),
        new THREE.MeshStandardMaterial({ color: '#f3d18d', roughness: 0.9, metalness: 0.02 }),
      );
      beach.rotation.x = -Math.PI / 2;
      beach.position.y = -0.8;
      this.scene.add(beach);

      const water = new THREE.Mesh(
        new THREE.CircleGeometry(560, 56),
        new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.14, metalness: 0.32 }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = -2.1;
      this.scene.add(water);
    }

    // Glowing sky sun disc
    const sunDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 54),
      new THREE.MeshBasicMaterial({
        map: createSunGlowTexture(this.mapId === 'iron-cage' ? '#f472b6' : '#fef08a'),
        transparent: true,
        depthWrite: false,
      }),
    );
    sunDisc.position.set(110, 96, 95);
    sunDisc.lookAt(0, 0, 0);
    this.scene.add(sunDisc);

    // High-altitude wispy clouds (1 draw call, clean uncluttered horizon!)
    const cloudCount = 16;
    const cloudGeo = new THREE.SphereGeometry(1, 8, 5);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: this.mapId === 'iron-cage' ? '#a78bfa' : this.mapId === 'lembah-merah' ? '#ffedd5' : '#f1f5f9',
      transparent: true,
      opacity: this.mapId === 'iron-cage' ? 0.28 : 0.44,
      depthWrite: false,
    });
    const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount * 3);
    const cDummy = new THREE.Object3D();
    for (let i = 0; i < cloudCount; i++) {
      const a = (i / cloudCount) * Math.PI * 2 + Math.random() * 0.25;
      const dist = 105 + Math.random() * 145;
      const cx = Math.cos(a) * dist;
      const cy = 78 + Math.random() * 34;
      const cz = Math.sin(a) * dist;
      const sc = 8 + Math.random() * 6;
      [-1, 0, 1].forEach((ox, k) => {
        cDummy.position.set(cx + ox * sc * 0.95, cy + (k === 1 ? sc * 0.2 : 0), cz);
        cDummy.scale.set(sc * (k === 1 ? 1.4 : 0.95), sc * (k === 1 ? 0.42 : 0.3), sc * 0.72);
        cDummy.updateMatrix();
        clouds.setMatrixAt(i * 3 + k, cDummy.matrix);
      });
    }
    clouds.computeBoundingSphere();
    this.scene.add(clouds);
    this.cloudsMesh = clouds;

    const concreteTex = createConcreteTexture(
      this.mapId === 'lembah-merah' ? '#f0d8be' : this.mapId === 'iron-cage' ? '#334155' : '#e8edf2',
    );
    concreteTex.anisotropy = maxAniso;
    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.72,
      metalness: 0.1,
    });
    const crateTex = createCrateTexture();
    crateTex.anisotropy = maxAniso;
    const crateMat = new THREE.MeshStandardMaterial({
      map: crateTex,
      roughness: 0.68,
      metalness: 0.12,
    });
    const cRedTex = createContainerTexture('#e11d48');
    cRedTex.anisotropy = maxAniso;
    const cBlueTex = createContainerTexture('#0284c7');
    cBlueTex.anisotropy = maxAniso;
    const cGreenTex = createContainerTexture('#059669');
    cGreenTex.anisotropy = maxAniso;
    const contRed = new THREE.MeshStandardMaterial({ map: cRedTex, roughness: 0.42, metalness: 0.45 });
    const contBlue = new THREE.MeshStandardMaterial({ map: cBlueTex, roughness: 0.42, metalness: 0.45 });
    const contGreen = new THREE.MeshStandardMaterial({ map: cGreenTex, roughness: 0.42, metalness: 0.45 });
    const roofTex = createRoofTileTexture(this.mapId === 'iron-cage' ? '#7c3aed' : '#d9483b');
    roofTex.anisotropy = maxAniso;
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.56, metalness: 0.22 });
    const winMat = new THREE.MeshBasicMaterial({ color: this.mapId === 'iron-cage' ? '#38bdf8' : '#7dd3fc' });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.5 });
    // Shared rooftop detail assets (eliminates duplicate shaders & GPU buffers across buildings)
    const acMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.4 });
    const acGeo = new THREE.BoxGeometry(1.2, 0.65, 1.0);
    const doorGeo = new THREE.BoxGeometry(1.6, 2.35, 0.25);
    const solarMat = new THREE.MeshStandardMaterial({
      color: '#0284c7',
      emissive: '#0c4a6e',
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.72,
    });
    const solarGeo = new THREE.BoxGeometry(2.1, 0.08, 1.2);

    const addBuilding = (x: number, z: number, w: number, h: number, d: number, mat: THREE.Material, hasRoof = false) => {
      const gy = groundHeightAt(x, z, this.mapId);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, gy + h / 2, z);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      if (hasRoof) {
        // Vibrant overhanging tiled roof + fascia trim
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 0.75, 0.34, d + 0.75), trimMat);
        fascia.position.set(x, gy + h + 0.14, z);
        this.scene.add(fascia);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 1.85, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
        roof.position.set(x, gy + h + 1.15, z);
        roof.castShadow = !this.isSoftwareGl;
        this.scene.add(roof);

        // Bright architectural window strips on front & back walls
        const winGeo = new THREE.BoxGeometry(Math.min(w * 0.65, 6.2), 1.15, d + 0.14);
        const win = new THREE.Mesh(winGeo, winMat);
        win.position.set(x, gy + h * 0.62, z);
        this.scene.add(win);

        // Grounded door awning accent (shared geo)
        const door = new THREE.Mesh(doorGeo, trimMat);
        door.position.set(x, gy + 1.18, z + d / 2 + 0.08);
        this.scene.add(door);

        // Shared rooftop AC vent / solar accent for crisp skyline detail
        const ac = new THREE.Mesh(acGeo, acMat);
        ac.position.set(x + w * 0.22, gy + h + 0.52, z - d * 0.2);
        this.scene.add(ac);
        const panel = new THREE.Mesh(solarGeo, solarMat);
        panel.position.set(x - w * 0.18, gy + h + 0.56, z + d * 0.12);
        panel.rotation.x = 0.28;
        this.scene.add(panel);
      }

      this.colliders.push({
        minX: x - w / 2 - 0.38,
        maxX: x + w / 2 + 0.38,
        minZ: z - d / 2 - 0.38,
        maxZ: z + d / 2 + 0.38,
        height: gy + h,
      });
    };

    const addTower = (x: number, z: number) => {
      const t = buildWatchtower();
      const gy = groundHeightAt(x, z, this.mapId);
      t.position.set(x, gy, z);
      this.scene.add(t);
      this.colliders.push({
        minX: x - 2.1,
        maxX: x + 2.1,
        minZ: z - 2.1,
        maxZ: z + 2.1,
        height: gy + 6.4,
      });
    };

    const addSandbags = (x: number, z: number, rotY = 0) => {
      const sb = buildSandbagWall();
      const gy = groundHeightAt(x, z, this.mapId);
      sb.position.set(x, gy, z);
      sb.rotation.y = rotY;
      this.scene.add(sb);
      const hw = Math.abs(Math.cos(rotY)) * 1.9 + Math.abs(Math.sin(rotY)) * 0.4;
      const hd = Math.abs(Math.sin(rotY)) * 1.9 + Math.abs(Math.cos(rotY)) * 0.4;
      this.colliders.push({
        minX: x - hw,
        maxX: x + hw,
        minZ: z - hd,
        maxZ: z + hd,
        height: gy + 1.05,
      });
    };

    if (this.mapId === 'iron-cage') {
      // Symmetrical 1v1 Lone Wolf steel duel arena
      addBuilding(-10, -8, 6.5, 3.6, 2.2, contRed);
      addBuilding(10, -8, 6.5, 3.6, 2.2, contBlue);
      addBuilding(-10, 8, 6.5, 3.6, 2.2, contBlue);
      addBuilding(10, 8, 6.5, 3.6, 2.2, contRed);
      addBuilding(0, 0, 5.2, 2.1, 5.2, concreteMat, true);
      addBuilding(-22, 0, 3.2, 4.2, 16, contGreen);
      addBuilding(22, 0, 3.2, 4.2, 16, contGreen);
      addSandbags(-5, -16, 0);
      addSandbags(5, 16, 0);
      addSandbags(-16, 0, Math.PI / 2);
      addSandbags(16, 0, Math.PI / 2);
      [[-4, -20], [4, 20], [-14, -18], [14, 18]].forEach(([x, z]) =>
        addBuilding(x, z, 2.2, 1.8, 2.2, crateMat),
      );
      // Corner floodlight steel pillars
      [[-32, -32], [32, -32], [-32, 32], [32, 32]].forEach(([x, z]) =>
        addBuilding(x, z, 2.6, 11.5, 2.6, roofMat),
      );
    } else if (this.mapId === 'factory') {
      addBuilding(-16, -12, 9, 4.2, 4, contRed);
      addBuilding(16, -12, 9, 4.2, 4, contBlue);
      addBuilding(-16, 12, 9, 4.2, 4, contGreen);
      addBuilding(16, 12, 9, 4.2, 4, contRed);
      addBuilding(0, -30, 22, 7.5, 11, concreteMat, true);
      addBuilding(0, 32, 16, 5.2, 9, concreteMat, true);
      addBuilding(-34, 0, 5, 4.8, 18, contBlue);
      addBuilding(34, 0, 5, 4.8, 18, contGreen);
      addTower(-24, -22);
      addTower(24, 22);
      addSandbags(-7, 2, 0.25);
      addSandbags(7, -2, -0.25);
      [[-5, -5], [5, 5], [-9, 2], [9, -2], [0, 8], [0, -10], [-25, 18], [25, -18]].forEach(([x, z]) =>
        addBuilding(x, z, 2.2, 1.9, 2.2, crateMat),
      );
    } else if (this.mapId === 'lembah-merah') {
      // Expanded Red Canyon (300m x 300m) for 50-bot BR matches
      addBuilding(0, -16, 14, 5.8, 8, concreteMat, true);
      addBuilding(-28, -22, 10, 4.5, 7, concreteMat, true);
      addBuilding(26, -8, 9, 4.2, 4, contRed);
      addBuilding(-22, 22, 10, 4.2, 4, contBlue);
      addBuilding(24, 26, 12, 5.5, 8, concreteMat, true);
      addBuilding(-46, -82, 14, 5.6, 9, concreteMat, true);
      addBuilding(84, -26, 15, 6.2, 10, concreteMat, true);
      addBuilding(26, 88, 13, 5.4, 8, concreteMat, true);
      addBuilding(-86, 32, 12, 5.0, 8, concreteMat, true);
      addBuilding(76, 68, 12, 5.4, 8, concreteMat, true);
      addBuilding(48, -88, 11, 4.6, 5, contRed);
      addBuilding(-78, -58, 11, 4.5, 5, contBlue);
      addBuilding(94, 18, 10, 4.2, 4.2, contGreen);
      addTower(-10, 8);
      addTower(32, -26);
      addTower(78, 56);
      addTower(-74, -46);
      addSandbags(0, 12, 0);
      addSandbags(-14, -4, Math.PI / 2);
      addSandbags(14, 14, -0.4);
      addSandbags(60, -24, 0.25);
      addSandbags(-62, 28, -0.35);
      [
        [-10, -2], [12, 4], [-2, 18], [8, -28], [-34, -4], [34, 8], [-12, 34],
        [-58, -68], [66, -42], [14, 72], [-72, 44], [64, 58], [38, -74],
      ].forEach(([x, z]) => addBuilding(x, z, 2.5, 2.1, 2.5, crateMat));
    } else {
      // Solara Island — sprawling 380m x 380m Battle Royale island built for 50 bots!
      addBuilding(0, -12, 12, 5.6, 8, concreteMat, true);
      addBuilding(-38, -22, 14, 6.2, 10, concreteMat, true);
      addBuilding(44, -20, 15, 6.5, 10, concreteMat, true);
      addBuilding(-54, 14, 11, 5.2, 8, concreteMat, true);
      addBuilding(24, 52, 14, 5.8, 9, concreteMat, true);
      addBuilding(-26, 40, 12, 5.2, 8, concreteMat, true);
      addBuilding(56, 30, 10, 4.4, 4.2, contRed);
      addBuilding(56, 36, 10, 4.4, 4.2, contBlue);
      addBuilding(26, 12, 9.5, 4.2, 3.8, contGreen);
      addBuilding(-18, -56, 12, 5.4, 8, concreteMat, true);
      addBuilding(-56, -42, 10, 4.2, 4.2, contRed);
      addBuilding(14, -50, 9.5, 4.2, 3.8, contBlue);
      // Outer POI Compounds (Observatory, Pabrik Timur, Kota Tua, Pelabuhan Selatan, Gudang Barat, Pantai Timur)
      addBuilding(96, -48, 16, 6.8, 10, concreteMat, true);
      addBuilding(108, -32, 10, 4.4, 4.4, contRed);
      addBuilding(-112, -84, 15, 7.2, 11, concreteMat, true);
      addBuilding(-96, -98, 11, 4.8, 6, concreteMat, true);
      addBuilding(-102, 22, 14, 6.0, 9, concreteMat, true);
      addBuilding(-118, 34, 10, 4.4, 4.4, contBlue);
      addBuilding(42, 112, 16, 6.2, 10, concreteMat, true);
      addBuilding(62, 118, 11, 4.4, 4.4, contGreen);
      addBuilding(-24, -116, 14, 6.4, 9, concreteMat, true);
      addBuilding(-72, 96, 12, 5.4, 8, concreteMat, true);
      addBuilding(112, 54, 14, 5.6, 8, concreteMat, true);
      addBuilding(126, -8, 11, 4.4, 4.4, contRed);
      addBuilding(86, 88, 12, 5.0, 7, concreteMat, true);
      addBuilding(-128, -22, 12, 4.8, 7, concreteMat, true);
      // Lookout watchtowers across POIs
      addTower(-14, -64);
      addTower(56, -34);
      addTower(-58, 28);
      addTower(16, 4);
      addTower(98, -68);
      addTower(-98, -72);
      addTower(32, 128);
      addTower(-88, 86);
      // Sandbag lines
      addSandbags(-10, 6, 0.3);
      addSandbags(10, -2, -0.4);
      addSandbags(36, 20, Math.PI / 2);
      addSandbags(-36, 6, 0.15);
      addSandbags(2, 28, 0);
      addSandbags(82, -38, 0.25);
      addSandbags(-88, 18, -0.35);
      addSandbags(28, 96, 0);
      // Scattered tactical cover crates
      [
        [-12, -2], [10, 6], [-6, 28], [16, -24], [-28, -4], [32, -8],
        [4, 46], [-48, -6], [52, -40], [-42, 34], [22, 36], [-8, -36],
        [40, 42], [-22, -42], [78, -56], [88, 20], [-82, -52], [-86, 56],
        [52, 86], [-18, 94], [18, -88], [-48, -94], [116, 18], [-116, -4],
      ].forEach(([x, z]) => addBuilding(x, z, 2.5, 2.1, 2.5, crateMat));

      // Iconic tall Radio Landmark Tower on Solara ridge
      const rt = buildRadioTower();
      const rtGy = groundHeightAt(-4, -36, this.mapId);
      rt.group.position.set(-4, rtGy, -36);
      this.scene.add(rt.group);
      this.towerBeacon = rt.beacon;
      this.colliders.push({ minX: -6.4, maxX: -1.6, minZ: -38.4, maxZ: -33.6, height: rtGy + 18 });

      // Terrain-hugging subdivided asphalt boulevard roads (ZERO floating / underground clipping!)
      const roadMat = new THREE.MeshStandardMaterial({
        color: '#2b313c',
        roughness: 0.88,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const dashMat = new THREE.MeshBasicMaterial({
        color: '#f5c400',
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const buildTerrainRoad = (x0: number, z0: number, w: number, len: number, horizontal: boolean) => {
        const roadGeo = new THREE.PlaneGeometry(horizontal ? len : w, horizontal ? w : len, horizontal ? 48 : 2, horizontal ? 2 : 48);
        roadGeo.rotateX(-Math.PI / 2);
        const rpos = roadGeo.attributes.position;
        for (let i = 0; i < rpos.count; i++) {
          const wx = rpos.getX(i) + x0;
          const wz = rpos.getZ(i) + z0;
          rpos.setY(i, groundHeightAt(wx, wz, this.mapId) + (horizontal ? 0.09 : 0.07));
        }
        roadGeo.computeVertexNormals();
        const road = new THREE.Mesh(roadGeo, roadMat);
        road.position.set(x0, 0, z0);
        this.scene.add(road);

        for (let d = -len / 2 + 6; d <= len / 2 - 6; d += 14) {
          const cx = horizontal ? x0 + d : x0;
          const cz = horizontal ? z0 : z0 + d;
          const dz = new THREE.Mesh(new THREE.PlaneGeometry(horizontal ? 4.8 : 0.42, horizontal ? 0.42 : 4.8), dashMat);
          dz.rotation.x = -Math.PI / 2;
          dz.position.set(cx, groundHeightAt(cx, cz, this.mapId) + (horizontal ? 0.13 : 0.11), cz);
          this.scene.add(dz);
        }
      };
      buildTerrainRoad(0, 0, 8.2, 268, false);
      buildTerrainRoad(0, 18, 8.2, 268, true);

      // Boulevard streetlamps flanking main road
      [[-5.6, 6], [5.6, 30], [-5.6, 56], [5.6, -24], [-5.6, -72], [5.6, 92], [-28, 12.6], [28, 23.4], [-76, 12.6], [76, 23.4]].forEach(([lx, lz]) => {
        const lamp = buildStreetLamp();
        const lgy = groundHeightAt(lx, lz, this.mapId);
        lamp.position.set(lx, lgy, lz);
        if (lx > 0 && Math.abs(lz - 18) > 10) lamp.rotation.y = Math.PI;
        this.scene.add(lamp);
      });
    }

    // Vibrant multi-tiered puffy stylized trees (InstancedMesh = only 3 draw calls!)
    if (this.mapId !== 'factory' && this.mapId !== 'iron-cage') {
      const baseCount = this.mapId === 'pulau-api' ? 92 : 64;
      const treeCount = this.settings.graphics === 'low' ? Math.round(baseCount * 0.6) : baseCount;
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 3.6, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#59381f', roughness: 0.94 });
      const foliageGeo = new THREE.IcosahedronGeometry(1.95, 1);
      const foliageMat = new THREE.MeshStandardMaterial({
        color: this.mapId === 'lembah-merah' ? '#c27829' : '#3a6b2f',
        roughness: 0.9,
      });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      const canopyBot = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
      const canopyTop = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();

      let placed = 0;
      for (let attempt = 0; attempt < 480 && placed < treeCount; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 26 + Math.random() * (this.arenaHalf - 16);
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        if (this.colliders.some((c) => x > c.minX - 2.6 && x < c.maxX + 2.6 && z > c.minZ - 2.6 && z < c.maxZ + 2.6)) {
          continue;
        }
        const gy = groundHeightAt(x, z, this.mapId);
        const sc = 0.85 + Math.random() * 0.5;
        dummy.position.set(x, gy + 1.65 * sc, z);
        dummy.scale.set(sc, sc, sc);
        dummy.rotation.y = Math.random() * Math.PI * 2;
        dummy.updateMatrix();
        trunks.setMatrixAt(placed, dummy.matrix);

        dummy.position.set(x, gy + 3.9 * sc, z);
        dummy.scale.set(sc * 1.18, sc * 0.9, sc * 1.18);
        dummy.updateMatrix();
        canopyBot.setMatrixAt(placed, dummy.matrix);

        dummy.position.set(x + 0.35 * sc, gy + 5.3 * sc, z - 0.25 * sc);
        dummy.scale.set(sc * 0.82, sc * 0.78, sc * 0.82);
        dummy.rotation.y += 1.2;
        dummy.updateMatrix();
        canopyTop.setMatrixAt(placed, dummy.matrix);

        if (this.mapId === 'lembah-merah') {
          tint.setHSL(0.06 + Math.random() * 0.04, 0.56, 0.34 + Math.random() * 0.1);
        } else {
          tint.setHSL(0.26 + Math.random() * 0.07, 0.42, 0.25 + Math.random() * 0.1);
        }
        canopyBot.setColorAt(placed, tint);
        tint.offsetHSL(0.015, 0.04, 0.08);
        canopyTop.setColorAt(placed, tint);

        this.colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55, height: gy + 4 });
        placed++;
      }
      trunks.count = placed;
      canopyBot.count = placed;
      canopyTop.count = placed;
      trunks.computeBoundingSphere();
      canopyBot.computeBoundingSphere();
      canopyTop.computeBoundingSphere();
      if (canopyBot.instanceColor) canopyBot.instanceColor.needsUpdate = true;
      if (canopyTop.instanceColor) canopyTop.instanceColor.needsUpdate = true;
      this.scene.add(trunks, canopyBot, canopyTop);
    }

    // Perimeter sculpted colorful cliffs / boulders (InstancedMesh)
    const rockCount = 46;
    const rockGeo = new THREE.DodecahedronGeometry(4.6, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: this.mapId === 'lembah-merah' ? '#c25e3c' : this.mapId === 'iron-cage' ? '#4c1d95' : '#7b8794',
      roughness: 0.88,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dRock = new THREE.Object3D();
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2;
      const dist = this.arenaHalf + 14 + Math.random() * 14;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const gy = groundHeightAt(x, z, this.mapId);
      dRock.position.set(x, gy + 2.4, z);
      dRock.scale.set(1.5 + Math.random() * 1.4, 1.0 + Math.random() * 1.7, 1.4 + Math.random() * 1.2);
      dRock.rotation.set(Math.random() * 0.5, a, Math.random() * 0.4);
      dRock.updateMatrix();
      rocks.setMatrixAt(i, dRock.matrix);
    }
    rocks.computeBoundingSphere();
    this.scene.add(rocks);

    // Colorful flowering bushes & tropical shrubs (InstancedMesh = 1 draw call!)
    if (this.mapId !== 'iron-cage') {
      const bushCount = this.mapId === 'pulau-api' ? 84 : this.mapId === 'lembah-merah' ? 42 : 28;
      const bushGeo = new THREE.DodecahedronGeometry(0.68, 1);
      const bushMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02 });
      const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
      const blossomGeo = new THREE.OctahedronGeometry(0.16, 0);
      const blossomMat = new THREE.MeshBasicMaterial();
      const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, bushCount);
      const dBush = new THREE.Object3D();
      const bTint = new THREE.Color();
      const fPalette = ['#fb7185', '#facc15', '#f472b6', '#fb923c', '#38bdf8'];
      let bPlaced = 0;
      for (let i = 0; i < bushCount * 2 && bPlaced < bushCount; i++) {
        const bx = (Math.random() - 0.5) * (this.arenaHalf * 1.68);
        const bz = (Math.random() - 0.5) * (this.arenaHalf * 1.68);
        if (Math.hypot(bx, bz) < 8) continue;
        const gy = groundHeightAt(bx, bz, this.mapId);
        const sc = 0.72 + Math.random() * 0.75;
        dBush.position.set(bx, gy + sc * 0.36, bz);
        dBush.scale.set(sc * 1.28, sc * 0.72, sc * 1.15);
        dBush.rotation.set(0, Math.random() * Math.PI * 2, 0);
        dBush.updateMatrix();
        bushes.setMatrixAt(bPlaced, dBush.matrix);
        bTint.setHSL(
          this.mapId === 'lembah-merah' ? 0.22 + Math.random() * 0.08 : 0.3 + Math.random() * 0.08,
          0.66,
          0.38 + Math.random() * 0.14,
        );
        bushes.setColorAt(bPlaced, bTint);

        dBush.position.set(bx + (Math.random() - 0.5) * 0.35, gy + sc * 0.8, bz + (Math.random() - 0.5) * 0.35);
        dBush.scale.setScalar(0.85 + Math.random() * 0.5);
        dBush.updateMatrix();
        blossoms.setMatrixAt(bPlaced, dBush.matrix);
        bTint.set(fPalette[bPlaced % fPalette.length]);
        blossoms.setColorAt(bPlaced, bTint);
        bPlaced++;
      }
      bushes.count = bPlaced;
      blossoms.count = bPlaced;
      bushes.computeBoundingSphere();
      blossoms.computeBoundingSphere();
      if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
      if (blossoms.instanceColor) blossoms.instanceColor.needsUpdate = true;
      this.scene.add(bushes, blossoms);
    } else {
      // Vivid glowing cyber corner energy rings inside Iron Cage
      const padColors = ['#22d3ee', '#f472b6', '#facc15', '#a855f7'];
      [
        [-14, -14],
        [14, -14],
        [-14, 14],
        [14, 14],
      ].forEach(([px, pz], idx) => {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.4, 1.9, 28),
          new THREE.MeshBasicMaterial({
            color: padColors[idx],
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(px, 0.05, pz);
        this.scene.add(ring);
      });
    }
  }

  private initPools() {
    for (let i = 0; i < 32; i++) {
      const bm = new THREE.Mesh(this.bulletGeo, this.bulletPlayerMat);
      bm.visible = false;
      bm.frustumCulled = false;
      this.scene.add(bm);
      this.playerBulletPool.push(bm);

      const em = new THREE.Mesh(this.bulletGeo, this.bulletEnemyMat);
      em.visible = false;
      em.frustumCulled = false;
      this.scene.add(em);
      this.enemyBulletPool.push(em);
    }
    for (let i = 0; i < 48; i++) {
      const pm = new THREE.Mesh(this.particleGeo, this.sparkMat);
      pm.visible = false;
      pm.frustumCulled = false;
      this.scene.add(pm);
      this.particlePool.push(pm);
    }
  }

  private buildZoneWall() {
    const geo = new THREE.CylinderGeometry(1, 1, 95, 56, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: '#19d8ff',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneMesh = new THREE.Mesh(geo, mat);
    this.zoneMesh.position.set(this.zoneX, 38, this.zoneZ);
    this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
    this.scene.add(this.zoneMesh);

    // Subtle white glowing ring on the ground showing next Safe Zone
    const ringGeo = new THREE.RingGeometry(0.985, 1.0, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.targetZoneRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.targetZoneRingMesh.position.set(this.zoneTargetX, 1.2, this.zoneTargetZ);
    this.targetZoneRingMesh.scale.set(Math.max(1, this.zoneTargetRadius), 1, Math.max(1, this.zoneTargetRadius));
    this.targetZoneRingMesh.visible = this.mode.id !== 'training';
    this.scene.add(this.targetZoneRingMesh);
  }

  private initNextZoneTarget() {
    const p = ZONE_PHASES[Math.min(this.zonePhaseIdx, ZONE_PHASES.length - 1)];
    const nextR = Math.max(this.mode.zoneEndRadius, this.mode.zoneStartRadius * p.ratio);
    const maxShift = Math.max(0, this.zoneRadius - nextR) * 0.55;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * maxShift;
    this.zoneStartX = this.zoneX;
    this.zoneStartZ = this.zoneZ;
    this.zoneStartR = this.zoneRadius;
    this.zoneTargetX = Math.max(-this.arenaHalf * 0.55, Math.min(this.arenaHalf * 0.55, this.zoneX + Math.cos(ang) * dist));
    this.zoneTargetZ = Math.max(-this.arenaHalf * 0.55, Math.min(this.arenaHalf * 0.55, this.zoneZ + Math.sin(ang) * dist));
    this.zoneTargetRadius = nextR;
    this.zonePhaseTimer = p.wait;
    this.zoneDamageDps = p.dps;
    this.zoneShrinking = false;
    this.zoneForecastPos = null;
    if (this.targetZoneRingMesh) {
      this.targetZoneRingMesh.position.set(this.zoneTargetX, 1.2, this.zoneTargetZ);
      this.targetZoneRingMesh.scale.set(Math.max(1, nextR), 1, Math.max(1, nextR));
    }
  }

  private startDropPlane() {
    this.phase = 'plane';
    const ang = Math.random() * Math.PI * 2;
    const len = this.arenaHalf * 1.15;
    this.planeStart.set(Math.cos(ang) * len, Math.sin(ang) * len);
    this.planeEnd.set(-Math.cos(ang) * len, -Math.sin(ang) * len);
    this.planeT = 0;

    this.planeRig = buildTransportPlane();
    this.planeRig.group.position.set(this.planeStart.x, 62, this.planeStart.y);
    this.planeRig.group.lookAt(this.planeEnd.x, 62, this.planeEnd.y);
    this.scene.add(this.planeRig.group);

    this.px = this.planeStart.x;
    this.py = 62;
    this.pz = this.planeStart.y;
    this.yaw = Math.atan2(this.planeEnd.x - this.planeStart.x, this.planeEnd.y - this.planeStart.y);
    this.playerRig.root.visible = false;
  }

  public jumpFromPlane() {
    if (this.phase === 'plane') {
      this.phase = 'skydive';
      this.playerRig.root.visible = true;
      this.pvy = -12;
      this.dropSpeed = 64;
      audio.parachuteOpen();
      const isId = this.settings.language === 'id';
      this.addKillFeed(isId ? 'PESAWAT' : 'PLANE', isId ? `${this.playerNickname} terjun!` : `${this.playerNickname} deployed!`, 'DROP', false, true);
    } else if (this.phase === 'skydive') {
      this.deployParachute();
    }
  }

  private deployParachute() {
    if (this.phase !== 'skydive') return;
    this.phase = 'parachute';
    this.chuteMesh = buildParachuteCanopy();
    this.playerRig.root.add(this.chuteMesh);
    audio.parachuteOpen();
  }

  private findSafeSpot(minR: number, maxR: number): { x: number; z: number } {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = minR + Math.random() * (maxR - minR);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (!this.colliders.some((c) => x > c.minX - 1.2 && x < c.maxX + 1.2 && z > c.minZ - 1.2 && z < c.maxZ + 1.2)) {
        return { x, z };
      }
    }
    return { x: 0, z: 0 };
  }

  private spawnVehicles() {
    if (this.mapId === 'factory') return;
    const spots =
      this.mapId === 'pulau-api'
        ? [
            { x: 18, z: 22, c: '#4b5537' },
            { x: -32, z: 8, c: '#7a332b' },
            { x: 76, z: -18, c: '#3d5266' },
            { x: -16, z: -64, c: '#5c5433' },
            { x: -88, z: 46, c: '#2f6f4e' },
            { x: 64, z: 82, c: '#9a3412' },
          ]
        : this.mapId === 'lembah-merah'
          ? [
              { x: 24, z: -28, c: '#6e3a2d' },
              { x: -48, z: 18, c: '#4b5537' },
              { x: 62, z: 42, c: '#3d5266' },
              { x: -24, z: -68, c: '#854d0e' },
            ]
          : [
              { x: 16, z: -18, c: '#6e3a2d' },
              { x: -20, z: 10, c: '#4b5537' },
            ];
    spots.forEach((s, i) => {
      const rig = buildTacticalBuggy(s.c);
      const gy = groundHeightAt(s.x, s.z, this.mapId);
      rig.group.position.set(s.x, gy, s.z);
      rig.group.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(rig.group);
      this.vehicles.push({
        id: this.nextId++,
        rig,
        name: i % 2 === 0 ? 'BUGGY TEMPUR' : 'JEEP TAKTIS',
        x: s.x,
        y: gy,
        z: s.z,
        yaw: rig.group.rotation.y,
        speed: 0,
        hp: 300,
        maxHp: 300,
        destroyed: false,
      });
    });
  }

  private spawnBarrels() {
    const count = this.mapId === 'pulau-api' ? 22 : this.mapId === 'lembah-merah' ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const pt = this.findSafeSpot(10, this.arenaHalf * 0.78);
      const mesh = buildExplosiveBarrel();
      const gy = groundHeightAt(pt.x, pt.z, this.mapId);
      mesh.position.set(pt.x, gy, pt.z);
      this.scene.add(mesh);
      this.barrels.push({ id: this.nextId++, mesh, x: pt.x, y: gy, z: pt.z, hp: 50, exploded: false });
    }
  }

  private spawnInitialLoots() {
    const count = this.mapId === 'pulau-api' ? 72 : this.mapId === 'lembah-merah' ? 54 : 24;
    const pool: WeaponId[] = ['m4a1', 'ak47', 'scar', 'famas', 'mp40', 'p90', 'm1887', 'm1014', 'kar98k', 'deagle'];
    for (let i = 0; i < count; i++) {
      const pt = this.findSafeSpot(8, this.arenaHalf * 0.82);
      const roll = Math.random();
      if (roll < 0.22) {
        const w = pool[Math.floor(Math.random() * pool.length)];
        this.spawnLootItem(pt.x, pt.z, 'weapon', WEAPONS[w].name, w);
      } else if (roll < 0.31) {
        this.spawnLootItem(pt.x, pt.z, 'coin', 'FF Coins +150');
      } else if (roll < 0.41) {
        this.spawnLootItem(pt.x, pt.z, 'medkit', 'Medkit');
      } else if (roll < 0.49) {
        this.spawnLootItem(pt.x, pt.z, 'inhaler', 'EP Inhaler');
      } else if (roll < 0.58) {
        this.spawnLootItem(pt.x, pt.z, 'gloo', 'Gloo Wall');
      } else if (roll < 0.65) {
        this.spawnLootItem(pt.x, pt.z, 'frag', 'Frag Grenade');
      } else if (roll < 0.7) {
        this.spawnLootItem(pt.x, pt.z, 'smoke', 'Smoke Grenade');
      } else if (roll < 0.78) {
        const lv = Math.random() > 0.62 ? 3 : 2;
        this.spawnLootItem(pt.x, pt.z, 'vest', `Vest Lv.${lv}`, undefined, lv);
      } else if (roll < 0.85) {
        const lv = Math.random() > 0.62 ? 3 : 2;
        this.spawnLootItem(pt.x, pt.z, 'helmet', `Helm Lv.${lv}`, undefined, lv);
      } else if (roll < 0.87) {
        this.spawnLootItem(pt.x, pt.z, 'att-silencer', 'Silencer');
      } else if (roll < 0.91) {
        this.spawnLootItem(pt.x, pt.z, 'att-mag', 'Extended Mag Lv.2', undefined, 2);
      } else if (roll < 0.94) {
        this.spawnLootItem(pt.x, pt.z, 'att-scope', 'Scope 4x', undefined, 4);
      } else if (roll < 0.965) {
        this.spawnLootItem(pt.x, pt.z, 'mine', 'Landmine');
      } else if (roll < 0.985) {
        this.spawnLootItem(pt.x, pt.z, 'bonfire', 'Bonfire Heal');
      } else {
        this.spawnLootItem(pt.x, pt.z, 'jumpshoes', 'Jump Shoes');
      }
    }
  }

  private spawnLaunchPads() {
    if (this.mapId === 'iron-cage') return;
    const spots =
      this.mapId === 'pulau-api'
        ? [
            { x: 14, z: 24, yaw: Math.PI },
            { x: -24, z: -12, yaw: Math.PI * 0.25 },
            { x: 74, z: -24, yaw: -Math.PI * 0.65 },
            { x: -12, z: 76, yaw: 0 },
            { x: -78, z: -56, yaw: Math.PI * 0.4 },
            { x: 88, z: 68, yaw: -Math.PI * 0.8 },
            { x: 18, z: -96, yaw: Math.PI },
            { x: -94, z: 38, yaw: Math.PI * 0.5 },
          ]
        : this.mapId === 'lembah-merah'
          ? [
              { x: 18, z: 18, yaw: Math.PI },
              { x: -38, z: -48, yaw: 0.4 },
              { x: 56, z: -18, yaw: -1.6 },
              { x: -58, z: 28, yaw: 1.4 },
              { x: 12, z: 68, yaw: Math.PI },
            ]
          : [
              { x: 14, z: 16, yaw: Math.PI },
              { x: -14, z: -16, yaw: 0 },
            ];
    spots.forEach((s) => {
      const { group, ring } = buildLaunchPad();
      const gy = groundHeightAt(s.x, s.z, this.mapId);
      group.position.set(s.x, gy, s.z);
      group.rotation.y = s.yaw;
      this.scene.add(group);
      this.launchPads.push({ group, ring, x: s.x, y: gy, z: s.z, yaw: s.yaw, cooldown: 0 });
    });
  }

  private spawnMushrooms() {
    if (this.mapId === 'iron-cage') return;
    const count = this.mapId === 'pulau-api' ? 24 : this.mapId === 'lembah-merah' ? 16 : 6;
    for (let i = 0; i < count; i++) {
      const pt = this.findSafeSpot(10, this.arenaHalf * 0.78);
      const level: 1 | 2 | 3 = i % 5 === 0 ? 3 : i % 2 === 0 ? 2 : 1;
      const epGain = level === 3 ? 120 : level === 2 ? 70 : 35;
      const group = buildMushroomProp(level);
      const gy = groundHeightAt(pt.x, pt.z, this.mapId);
      group.position.set(pt.x, gy, pt.z);
      this.scene.add(group);
      this.mushrooms.push({ id: this.nextId++, group, x: pt.x, y: gy, z: pt.z, level, epGain, eaten: false });
    }
  }

  private spawnVendingMachines() {
    if (this.isCs || this.mapId === 'iron-cage') return;
    const spots =
      this.mapId === 'pulau-api'
        ? [
            { x: 8, z: -4 },
            { x: -30, z: 14 },
            { x: 34, z: 18 },
            { x: 88, z: -42 },
            { x: -92, z: -74 },
            { x: 36, z: 102 },
          ]
        : this.mapId === 'lembah-merah'
          ? [
              { x: 8, z: 6 },
              { x: -36, z: -64 },
              { x: 72, z: -22 },
              { x: -64, z: 24 },
            ]
          : [
              { x: 8, z: 6 },
              { x: -16, z: -8 },
            ];
    spots.forEach((s) => {
      const group = buildVendingMachine();
      const gy = groundHeightAt(s.x, s.z, this.mapId);
      group.position.set(s.x, gy, s.z);
      this.scene.add(group);
      this.vendings.push({ group, x: s.x, y: gy, z: s.z });
      this.colliders.push({ minX: s.x - 0.8, maxX: s.x + 0.8, minZ: s.z - 0.55, maxZ: s.z + 0.55, height: gy + 2.6 });
    });
  }

  private spawnZiplines() {
    if (this.isCs || this.mapId === 'iron-cage' || this.mapId === 'factory') return;
    const routes =
      this.mapId === 'pulau-api'
        ? [
            { ax: -18, az: -12, bx: 58, bz: -52 }, // Peak -> East ridge
            { ax: 24, az: 24, bx: 94, bz: 48 },   // Central -> Shipyard
            { ax: -46, az: -42, bx: -102, bz: -6 }, // Hill -> West town
            { ax: 6, az: -56, bx: 6, bz: 62 },    // North -> South spine
          ]
        : [
            { ax: -44, az: -46, bx: 48, bz: -28 }, // Canyon ridge A
            { ax: -52, az: 36, bx: 46, bz: 52 },   // Canyon ridge B
          ];

    const poleMat = new THREE.MeshStandardMaterial({ color: '#3b4250', roughness: 0.55, metalness: 0.72 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.4, metalness: 0.45, emissive: '#f5c400', emissiveIntensity: 0.35 });
    const cableMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45, metalness: 0.75 });
    const postGeo = new THREE.CylinderGeometry(0.16, 0.24, 6.8, 7);
    const capGeo = new THREE.BoxGeometry(0.75, 0.36, 0.75);
    const baseGeo = new THREE.CylinderGeometry(0.68, 0.88, 0.42, 7);
    const markerGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const up = new THREE.Vector3(0, 1, 0);

    routes.forEach((r) => {
      const agy = groundHeightAt(r.ax, r.az, this.mapId);
      const bgy = groundHeightAt(r.bx, r.bz, this.mapId);
      const ay = agy + 6.2;
      const by = bgy + 6.2;

      const buildPylon = (px: number, py: number, pz: number) => {
        const g = new THREE.Group();
        const post = new THREE.Mesh(postGeo, poleMat);
        post.position.y = 3.4;
        g.add(post);
        const cap = new THREE.Mesh(capGeo, accentMat);
        cap.position.y = 6.25;
        g.add(cap);
        const base = new THREE.Mesh(baseGeo, poleMat);
        base.position.y = 0.22;
        g.add(base);
        g.position.set(px, py, pz);
        this.scene.add(g);
      };
      buildPylon(r.ax, agy, r.az);
      buildPylon(r.bx, bgy, r.bz);

      _v1.set(r.ax, ay, r.az);
      _v2.set(r.bx, by, r.bz);
      _v3.subVectors(_v2, _v1);
      const len = _v3.length();
      const cableGeo = new THREE.CylinderGeometry(0.026, 0.026, len, 5);
      const cable = new THREE.Mesh(cableGeo, cableMat);
      cable.position.copy(_v1).addScaledVector(_v3, 0.5);

      [0.12, 0.5, 0.88].forEach((f) => {
        const marker = new THREE.Mesh(markerGeo, accentMat);
        marker.position.copy(_v1).addScaledVector(_v3, f);
        this.scene.add(marker);
      });

      _v3.normalize();
      cable.quaternion.setFromUnitVectors(up, _v3);
      this.scene.add(cable);

      this.ziplines.push({ ax: r.ax, ay, az: r.az, bx: r.bx, by, bz: r.bz, len });
    });
  }

  public toggleZipline() {
    if (this.finished || this.paused || this.phase !== 'combat' || this.activeVehicle) return;
    if (this.activeZiplineIdx >= 0) {
      this.activeZiplineIdx = -1;
      this.pvy = 4.2;
      this.grounded = false;
      audio.click(540);
      return;
    }
    if (this.nearbyZipline) {
      this.activeZiplineIdx = this.nearbyZipline.idx;
      this.ziplineDir = this.nearbyZipline.fromEnd === 'a' ? 1 : -1;
      this.ziplineT = this.nearbyZipline.fromEnd === 'a' ? 0.02 : 0.98;
      this.crouching = false;
      this.prone = false;
      this.sliding = false;
      this.grounded = false;
      this.healing = false;
      audio.click(780);
    }
  }

  public sendQuickCallout(text: string) {
    if (this.finished) return;
    this.streakBanner = {
      text: text.toUpperCase(),
      sub: `RADIO · ${this.playerNickname}`,
      color: '#38bdf8',
      life: 2.0,
    };
    this.addKillFeed(this.playerNickname, text, 'RADIO', false, true);
    audio.click(920);
  }

  private updateZiplines() {
    if (this.ziplines.length === 0 || this.phase !== 'combat' || this.activeVehicle || this.activeZiplineIdx >= 0) {
      this.nearbyZipline = null;
      return;
    }
    let best: { idx: number; fromEnd: 'a' | 'b'; d: number } | null = null;
    for (let i = 0; i < this.ziplines.length; i++) {
      const z = this.ziplines[i];
      const da = Math.hypot(this.px - z.ax, this.pz - z.az);
      const db = Math.hypot(this.px - z.bx, this.pz - z.bz);
      if (da < 5.0 && (!best || da < best.d)) best = { idx: i, fromEnd: 'a', d: da };
      if (db < 5.0 && (!best || db < best.d)) best = { idx: i, fromEnd: 'b', d: db };
    }
    this.nearbyZipline = best ? { idx: best.idx, fromEnd: best.fromEnd } : null;
  }

  private updateRedZone(dt: number) {
    if (this.isCs || this.mode.id === 'training' || this.phase !== 'combat') return;

    for (let i = this.redZoneStrikes.length - 1; i >= 0; i--) {
      const st = this.redZoneStrikes[i];
      st.timer -= dt;
      const pct = Math.max(0.08, st.timer / st.maxTimer);
      st.ring.scale.set(pct, pct, 1);
      (st.beam.material as THREE.MeshBasicMaterial).opacity = 0.22 + (1 - pct) * 0.45;
      if (st.timer <= 0) {
        this.scene.remove(st.ring);
        this.scene.remove(st.beam);
        (st.ring.material as THREE.Material).dispose();
        (st.beam.material as THREE.Material).dispose();
        this.redZoneStrikes.splice(i, 1);
        this.createExplosion(st.x, st.y + 0.6, st.z, 82, 8.4, 'REDZONE', false, 'world');
        for (const g of this.gloos) {
          if (Math.hypot(g.x - st.x, g.z - st.z) < 8.4) {
            g.hp -= 120;
          }
        }
      }
    }

    if (!this.redZoneActive) {
      this.redZoneNextCooldown -= dt;
      if (this.redZoneNextCooldown <= 0 && this.zoneRadius > 42) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * Math.max(8, this.zoneRadius * 0.48);
        this.redZoneX = Math.max(-this.arenaHalf * 0.72, Math.min(this.arenaHalf * 0.72, this.zoneX + Math.cos(ang) * rad));
        this.redZoneZ = Math.max(-this.arenaHalf * 0.72, Math.min(this.arenaHalf * 0.72, this.zoneZ + Math.sin(ang) * rad));
        this.redZoneRadius = this.mapId === 'pulau-api' ? 38 : 30;
        this.redZoneTimer = 18;
        this.redZoneShellTimer = 0.85;
        this.redZoneActive = true;

        if (!this.redZoneRingMesh) {
          const geo = new THREE.CylinderGeometry(1, 1, 24, 32, 1, true);
          const mat = new THREE.MeshBasicMaterial({
            color: '#ef4444',
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          this.redZoneRingMesh = new THREE.Mesh(geo, mat);
          this.scene.add(this.redZoneRingMesh);
        }
        this.redZoneRingMesh.visible = true;
        this.redZoneRingMesh.position.set(this.redZoneX, groundHeightAt(this.redZoneX, this.redZoneZ, this.mapId) + 10, this.redZoneZ);
        this.redZoneRingMesh.scale.set(this.redZoneRadius, 1, this.redZoneRadius);
        const isId = this.settings.language === 'id';
        this.streakBanner = {
          text: isId ? 'ZONA BAHAYA!' : 'RED ZONE!',
          sub: isId ? 'ARTILERI AKTIF — CARI PERLINDUNGAN' : 'ARTILLERY INCOMING — TAKE COVER',
          color: '#ff3b3b',
          life: 2.8,
        };
        this.addKillFeed('REDZONE', isId ? 'Zona Bahaya Muncul!' : 'Danger Zone Active!', 'ALERT', false, false);
      }
      return;
    }

    this.redZoneTimer -= dt;
    this.redZoneShellTimer -= dt;
    if (this.redZoneRingMesh) {
      (this.redZoneRingMesh.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(this.elapsed * 5.2) * 0.08;
    }

    if (this.redZoneShellTimer <= 0 && this.redZoneTimer > 1.2) {
      this.redZoneShellTimer = 0.95 + Math.random() * 0.65;
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * this.redZoneRadius * 0.9;
      const sx = this.redZoneX + Math.cos(a) * d;
      const sz = this.redZoneZ + Math.sin(a) * d;
      const sy = groundHeightAt(sx, sz, this.mapId);
      const ring = new THREE.Mesh(
        this.strikeRingGeo,
        new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sx, sy + 0.35, sz);
      this.scene.add(ring);

      const beam = new THREE.Mesh(
        this.strikeBeamGeo,
        new THREE.MeshBasicMaterial({ color: '#ff5252', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }),
      );
      beam.position.set(sx, sy + 11, sz);
      this.scene.add(beam);

      this.redZoneStrikes.push({ ring, beam, x: sx, y: sy, z: sz, timer: 1.15, maxTimer: 1.15 });
    }

    if (this.redZoneTimer <= 0) {
      this.redZoneActive = false;
      this.redZoneNextCooldown = 30 + Math.random() * 14;
      if (this.redZoneRingMesh) this.redZoneRingMesh.visible = false;
    }
  }

  public buyVendingItem(id: string): boolean {
    if (this.isCs || this.finished || this.paused || this.phase !== 'combat') return false;
    const item = FF_VENDING_ITEMS.find((x) => x.id === id);
    if (!item || this.coins < item.cost) return false;
    this.coins -= item.cost;
    if (item.kind === 'gloo') this.glooWalls += 3;
    else if (item.kind === 'medkit') this.medkits += 2;
    else if (item.kind === 'frag') this.frags += 2;
    else if (item.kind === 'supermed') {
      this.hp = this.maxHp;
      this.ep = Math.min(this.maxEp, this.ep + 50);
    } else if (item.kind === 'uav') {
      this.uavTimeLeft = 12;
      audio.radarPing();
    } else if (item.kind === 'vest3') {
      this.armorLv = 3;
      this.maxArmor = 120;
      this.armor = 120;
    } else if (item.kind === 'helm3') {
      this.helmetLv = 3;
    } else if (item.kind === 'chip') {
      const slot = this.slots[this.activeSlot];
      const nextLv = Math.min(3, (slot.chipLv || 0) + 1) as 0 | 1 | 2 | 3;
      slot.chipLv = nextLv;
      this.spawnParticles(this.px, this.py + 1.4, this.pz, 'spark', 10);
      this.streakBanner = { text: `CHIP LV.${nextLv}`, sub: `${WEAPONS[slot.weapon].name} UPGRADED!`, color: '#facc15', life: 1.8 };
    } else if (item.kind === 'revive') {
      this.reviveCards++;
    } else if (item.kind === 'bounty') {
      let nearest: BotActor | null = null;
      let bestDSq = Infinity;
      for (const b of this.bots) {
        if (!b.alive || b.team !== 'enemy') continue;
        const dx = b.x - this.px;
        const dz = b.z - this.pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDSq) {
          bestDSq = dSq;
          nearest = b;
        }
      }
      if (!nearest) {
        this.coins += item.cost;
        return false;
      }
      this.bountyBotId = nearest.id;
      this.bountyTimer = 60;
      const isId = this.settings.language === 'id';
      this.streakBanner = {
        text: isId ? 'HITLIST AKTIF!' : 'BOUNTY ACTIVE!',
        sub: isId ? `ELIMINASI ${nearest.name} (${Math.round(Math.sqrt(bestDSq))}m)` : `ELIMINATE ${nearest.name} (${Math.round(Math.sqrt(bestDSq))}m)`,
        color: '#ff3b3b',
        life: 2.6,
      };
      audio.radarPing();
    } else if (item.kind === 'mine') {
      this.mines += 2;
    } else if (item.kind === 'bonfire') {
      this.bonfiresCount += 1;
    } else if (item.kind === 'jumpshoes') {
      this.jumpShoesLeft = 90;
      this.streakBanner = {
        text: this.settings.language === 'id' ? 'SEPATU LOMPAT!' : 'JUMP SHOES!',
        sub: '+65% JUMP BOOST · 90s',
        color: '#38bdf8',
        life: 2.0,
      };
      this.spawnParticles(this.px, this.py + 0.3, this.pz, 'gloo', 12);
    } else if (item.kind === 'awm') {
      this.slots[this.activeSlot] = this.makeSlot('awm', this.slots[this.activeSlot].skin);
      this.slots[this.activeSlot].attachments.scope = 8;
      this.playerRig.setWeapon('awm', this.slots[this.activeSlot].skin);
    }
    audio.coinPickup();
    this.addKillFeed('SHOP', item.label, 'COIN', false, true);
    return true;
  }

  private spawnBlueZone() {
    if (this.isCs || this.mode.id === 'training' || this.mapId === 'iron-cage' || this.mapId === 'factory') return;
    const pois = MAP_POIS[this.mapId];
    if (!pois || pois.length === 0) return;
    const pick = pois[Math.floor(Math.random() * pois.length)];
    const bx = pick.x;
    const bz = pick.z;
    const br = this.mapId === 'pulau-api' ? 34 : 26;
    this.blueZonePos = { x: bx, z: bz, r: br };

    const ringGeo = new THREE.CylinderGeometry(1, 1, 18, 32, 1, true);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.position.set(bx, groundHeightAt(bx, bz, this.mapId) + 7.5, bz);
    mesh.scale.set(br, 1, br);
    this.scene.add(mesh);
    this.blueZoneRingMesh = mesh;

    // Seed high-tier Blue Zone loot!
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const d = 4 + Math.random() * (br * 0.55);
      const lx = bx + Math.cos(a) * d;
      const lz = bz + Math.sin(a) * d;
      if (i === 0) this.spawnLootItem(lx, lz, 'chip', 'Upgrade Chip');
      else if (i === 1) this.spawnLootItem(lx, lz, 'key', 'Arsenal Key');
      else if (i === 2) this.spawnLootItem(lx, lz, 'vest', 'Vest Lv.3', undefined, 3);
      else if (i === 3) this.spawnLootItem(lx, lz, 'helmet', 'Helm Lv.3', undefined, 3);
      else if (i === 4) this.spawnLootItem(lx, lz, 'jumpshoes', 'Jump Shoes');
      else this.spawnLootItem(lx, lz, 'mine', 'Landmine');
    }
  }

  private spawnWarChests() {
    if (this.isCs || this.mapId === 'iron-cage' || this.mapId === 'factory') return;
    const count = this.mapId === 'pulau-api' ? 8 : 5;
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#a855f7', roughness: 0.3, metalness: 0.45, emissive: '#9333ea', emissiveIntensity: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35, metalness: 0.72 });
    const baseGeo = new THREE.BoxGeometry(1.55, 0.72, 1.05);
    const lidGeo = new THREE.BoxGeometry(1.62, 0.34, 1.12);
    const claspGeo = new THREE.BoxGeometry(0.28, 0.24, 0.16);
    const glowGeo = new THREE.RingGeometry(1.1, 1.4, 20);
    const glowMat = new THREE.MeshBasicMaterial({ color: '#c084fc', side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false });

    for (let i = 0; i < count; i++) {
      const pt = this.findSafeSpot(16, this.arenaHalf * 0.74);
      const gy = groundHeightAt(pt.x, pt.z, this.mapId);
      const g = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, bodyMat);
      base.position.y = 0.36;
      base.castShadow = true;
      g.add(base);
      const lid = new THREE.Mesh(lidGeo, trimMat);
      lid.position.y = 0.85;
      lid.castShadow = true;
      g.add(lid);
      const clasp = new THREE.Mesh(claspGeo, goldMat);
      clasp.position.set(0, 0.68, 0.56);
      g.add(clasp);
      const glowRing = new THREE.Mesh(glowGeo, glowMat);
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.08;
      g.add(glowRing);
      g.position.set(pt.x, gy, pt.z);
      this.scene.add(g);
      this.warChests.push({ group: g, lid, x: pt.x, y: gy, z: pt.z, opened: false });
    }
  }

  private spawnArsenalVault() {
    if (this.isCs || this.mapId === 'iron-cage' || this.mapId === 'factory') return;
    const vx = this.mapId === 'pulau-api' ? 42 : 28;
    const vz = this.mapId === 'pulau-api' ? -24 : -18;
    const gy = groundHeightAt(vx, vz, this.mapId);

    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: '#272b36', roughness: 0.58, metalness: 0.62 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.32, metalness: 0.68, emissive: '#f5c400', emissiveIntensity: 0.28 });
    const doorMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4, metalness: 0.85, emissive: '#f59e0b', emissiveIntensity: 0.22 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.8, 5.2), wallMat);
    body.position.y = 1.9;
    body.castShadow = true;
    g.add(body);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 5.6), goldMat);
    roofTrim.position.y = 3.92;
    g.add(roofTrim);
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.75, 0.28), doorMat);
    door.position.set(0, 1.38, 2.66);
    g.add(door);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 22, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
    );
    beacon.position.y = 14.5;
    g.add(beacon);

    g.position.set(vx, gy, vz);
    this.scene.add(g);
    this.colliders.push({ minX: vx - 3.5, maxX: vx + 3.5, minZ: vz - 2.6, maxZ: vz + 2.6, height: gy + 4.1 });
    this.arsenalVault = { group: g, door, beacon, x: vx, y: gy, z: vz, opened: false };
  }

  private spawnInfoBoxes() {
    if (this.isCs || this.mode.id === 'training' || this.mapId === 'iron-cage' || this.mapId === 'factory') return;
    const spots =
      this.mapId === 'pulau-api'
        ? [
            { x: -16, z: -26 },
            { x: 64, z: 30 },
            { x: -78, z: 38 },
            { x: 18, z: -86 },
          ]
        : [
            { x: -24, z: -22 },
            { x: 42, z: 28 },
            { x: 12, z: -56 },
          ];
    spots.forEach((s) => {
      const { group, screen, ring } = buildInfoBox();
      const gy = groundHeightAt(s.x, s.z, this.mapId);
      group.position.set(s.x, gy, s.z);
      this.scene.add(group);
      this.infoBoxes.push({ group, screen, ring, x: s.x, y: gy, z: s.z, used: false });
      this.colliders.push({ minX: s.x - 0.72, maxX: s.x + 0.72, minZ: s.z - 0.56, maxZ: s.z + 0.56, height: gy + 2.1 });
    });
  }

  private spawnCyberMushrooms() {
    if (this.mapId === 'iron-cage') return;
    const count = this.mapId === 'pulau-api' ? 6 : this.mapId === 'lembah-merah' ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const pt = this.findSafeSpot(14, this.arenaHalf * 0.75);
      const { group, ring } = buildCyberMushroom();
      const gy = groundHeightAt(pt.x, pt.z, this.mapId);
      group.position.set(pt.x, gy, pt.z);
      this.scene.add(group);
      this.cyberMushrooms.push({ group, ring, x: pt.x, y: gy, z: pt.z, used: false });
    }
  }

  private triggerCyberMushroom(cm: { group: THREE.Group; ring: THREE.Mesh; x: number; y: number; z: number; used: boolean }) {
    if (cm.used) return;
    cm.used = true;
    cm.group.visible = false;
    this.spawnShockwave(cm.x, cm.y, cm.z, '#22d3ee', 12);
    this.spawnParticles(cm.x, cm.y + 1.0, cm.z, 'gloo', 18);
    audio.mushroom();
    const dx = this.px - cm.x;
    const dz = this.pz - cm.z;
    if (dx * dx + dz * dz < 14 * 14) {
      this.ep = Math.min(this.maxEp, this.ep + 80);
      this.speedSurgeLeft = Math.max(this.speedSurgeLeft, 5.5);
      this.streakBanner = {
        text: this.settings.language === 'id' ? 'JAMUR SIBER!' : 'CYBER SURGE!',
        sub: '+80 EP · +18% SPEED (5s)',
        color: '#22d3ee',
        life: 2.0,
      };
    }
    this.addKillFeed('CYBER', this.settings.language === 'id' ? 'Pulsa Jamur Siber!' : 'Cyber EP Pulse!', 'LV.4', false, true);
  }

  private spawnSupplyDrones() {
    if (this.isCs || this.mode.id === 'training' || this.mapId === 'iron-cage' || this.mapId === 'factory') return;
    const count = this.mapId === 'pulau-api' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const { group, crate, rotors, beam } = buildSupplyDrone();
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.8;
      const startX = Math.cos(ang) * this.arenaHalf * 0.55;
      const startZ = Math.sin(ang) * this.arenaHalf * 0.55;
      const y = 26 + i * 3;
      const speed = 7.5;
      const dirX = -Math.cos(ang) + (Math.random() - 0.5) * 0.4;
      const dirZ = -Math.sin(ang) + (Math.random() - 0.5) * 0.4;
      const dLen = Math.hypot(dirX, dirZ) || 1;
      group.position.set(startX, y, startZ);
      this.scene.add(group);
      this.supplyDrones.push({
        group,
        crate,
        rotors,
        beam,
        x: startX,
        y,
        z: startZ,
        vx: (dirX / dLen) * speed,
        vz: (dirZ / dLen) * speed,
        hp: 95,
        state: 'flying',
        crateY: y - 1.55,
        crateOpened: false,
      });
    }
  }

  private spawnHelipads() {
    if (this.mapId === 'iron-cage' || this.mapId === 'factory') return;
    const spots =
      this.mapId === 'pulau-api'
        ? [
            { x: 54, z: -62 },
            { x: -64, z: 72 },
          ]
        : [{ x: 36, z: -42 }];
    spots.forEach((s) => {
      const pad = buildHelipad();
      const gy = groundHeightAt(s.x, s.z, this.mapId);
      pad.position.set(s.x, gy, s.z);
      this.scene.add(pad);
    });
  }

  public plantLandmine() {
    if (this.finished || this.paused || this.phase !== 'combat' || this.activeVehicle || this.mines <= 0) return;
    this.mines--;
    const mx = this.px + Math.sin(this.yaw) * 1.4;
    const mz = this.pz + Math.cos(this.yaw) * 1.4;
    const my = groundHeightAt(mx, mz, this.mapId);
    const { group, led } = buildLandmine();
    group.position.set(mx, my, mz);
    this.scene.add(group);
    this.landmines.push({ group, led, x: mx, y: my, z: mz, ownerId: 'player', armed: false, armTimer: 1.1 });
    audio.click(360);
    this.addKillFeed('TRAP', this.settings.language === 'id' ? 'Ranjau Dipasang!' : 'Landmine Planted!', 'MINE', false, true);
    this.emitHud();
  }

  public deployBonfire() {
    if (this.finished || this.paused || this.phase !== 'combat' || this.activeVehicle || this.bonfiresCount <= 0) return;
    this.bonfiresCount--;
    const bx = this.px + Math.sin(this.yaw) * 2.1;
    const bz = this.pz + Math.cos(this.yaw) * 2.1;
    const by = groundHeightAt(bx, bz, this.mapId);
    const { group, flame, ring } = buildBonfire();
    group.position.set(bx, by, bz);
    this.scene.add(group);
    this.bonfires.push({ group, flame, ring, x: bx, y: by, z: bz, life: 14 });
    this.spawnParticles(bx, by + 0.4, bz, 'fire', 10);
    audio.heal();
    this.addKillFeed('HEAL', this.settings.language === 'id' ? 'Api Unggun Aktif (14s)' : 'Bonfire Active (14s)', 'FIRE', false, true);
    this.emitHud();
  }

  private updateSupplyDrones(dt: number) {
    for (let i = 0; i < this.supplyDrones.length; i++) {
      const d = this.supplyDrones[i];
      if (d.state === 'looted') continue;
      if (d.state === 'flying') {
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        const bound = this.arenaHalf * 0.72;
        if (Math.abs(d.x) > bound) d.vx = -d.vx;
        if (Math.abs(d.z) > bound) d.vz = -d.vz;
        d.y = 26 + Math.sin(this.elapsed * 1.4 + i) * 1.2;
        d.group.position.set(d.x, d.y, d.z);
        for (const r of d.rotors) r.rotation.z += dt * 24;
      } else if (d.state === 'falling') {
        d.crateY -= 11 * dt;
        const gy = groundHeightAt(d.x, d.z, this.mapId);
        if (d.crateY <= gy + 0.55) {
          d.crateY = gy + 0.55;
          d.state = 'landed';
          const landBeacon = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.42, 22, 10, 1, true),
            new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
          );
          landBeacon.position.y = 11;
          d.crate.add(landBeacon);
          this.spawnShockwave(d.x, gy, d.z, '#facc15', 6);
          audio.crateOpen();
        }
        d.crate.position.set(d.x, d.crateY, d.z);
      } else if (d.state === 'landed' && !d.crateOpened) {
        d.crate.rotation.y += dt * 0.85;
        const dx = this.px - d.x;
        const dz = this.pz - d.z;
        if (this.phase === 'combat' && dx * dx + dz * dz < 3.2 * 3.2) {
          d.crateOpened = true;
          d.state = 'looted';
          this.scene.remove(d.crate);
          const gift: WeaponId = Math.random() > 0.5 ? 'groza' : 'awm';
          this.slots[2] = this.makeSlot(gift, 1);
          this.slots[2].chipLv = Math.min(3, (this.slots[2].chipLv || 0) + 1) as 0 | 1 | 2 | 3;
          this.armorLv = 3;
          this.helmetLv = 3;
          this.maxArmor = 120;
          this.armor = 120;
          this.glooWalls += 2;
          this.mines += 1;
          this.coins += 300;
          this.spawnParticles(d.x, d.crateY + 0.5, d.z, 'spark', 18);
          audio.victory();
          this.streakBanner = {
            text: this.settings.language === 'id' ? 'SUPLAI DRONE!' : 'DRONE CRATE!',
            sub: `${WEAPONS[gift].name} · VEST/HELM 3 · +300c`,
            color: '#facc15',
            life: 2.6,
          };
          this.addKillFeed('DRONE', this.settings.language === 'id' ? 'Crate Drone Diambil!' : 'Supply Drone Looted!', 'GOLD', false, true);
        }
      }
    }
  }

  private updateLandmines(dt: number) {
    for (let i = this.landmines.length - 1; i >= 0; i--) {
      const lm = this.landmines[i];
      if (!lm.armed) {
        lm.armTimer -= dt;
        if (lm.armTimer <= 0) lm.armed = true;
      }
      lm.led.visible = lm.armed ? Math.sin(this.elapsed * 12) > 0 : Math.sin(this.elapsed * 4) > 0;
      if (!lm.armed) continue;

      let triggered = false;
      for (let bi = 0; bi < this.bots.length; bi++) {
        const bot = this.bots[bi];
        if (!bot.alive || (this.isCs && bot.team === 'ally')) continue;
        const dx = bot.x - lm.x;
        const dz = bot.z - lm.z;
        if (dx * dx + dz * dz < 2.6 * 2.6) {
          triggered = true;
          break;
        }
      }
      if (triggered) {
        this.scene.remove(lm.group);
        disposeSafe(lm.group);
        this.landmines.splice(i, 1);
        this.createExplosion(lm.x, lm.y + 0.35, lm.z, 125, 6.2, 'LANDMINE', true, 'player');
      }
    }
  }

  private updateBonfires(dt: number) {
    for (let i = this.bonfires.length - 1; i >= 0; i--) {
      const bf = this.bonfires[i];
      bf.life -= dt;
      bf.flame.scale.set(
        0.92 + Math.sin(this.elapsed * 14 + i) * 0.14,
        0.85 + Math.cos(this.elapsed * 18 + i) * 0.2,
        0.92 + Math.sin(this.elapsed * 12 + i) * 0.14,
      );
      if (this.phase === 'combat' && !this.playerDownedInCs) {
        const dx = this.px - bf.x;
        const dz = this.pz - bf.z;
        if (dx * dx + dz * dz < 6.0 * 6.0) {
          this.hp = Math.min(this.maxHp, this.hp + 12 * dt);
          this.ep = Math.min(this.maxEp, this.ep + 14 * dt);
        }
      }
      if (bf.life <= 0) {
        this.scene.remove(bf.group);
        disposeSafe(bf.group);
        this.bonfires.splice(i, 1);
      }
    }
  }

  private updateCyberMushrooms() {
    const cullSq = 110 * 110;
    const touchSq = 2.2 * 2.2;
    const pulse = 0.9 + Math.sin(this.elapsed * 4.5) * 0.14;
    for (let i = 0; i < this.cyberMushrooms.length; i++) {
      const cm = this.cyberMushrooms[i];
      if (cm.used) continue;
      const dx = this.px - cm.x;
      const dz = this.pz - cm.z;
      const dSq = dx * dx + dz * dz;
      const vis = dSq < cullSq;
      if (cm.group.visible !== vis) cm.group.visible = vis;
      if (!vis) continue;
      cm.ring.scale.setScalar(pulse);
      if (this.phase === 'combat' && !this.activeVehicle && dSq < touchSq) {
        this.triggerCyberMushroom(cm);
      }
    }
  }

  public interactSpecial() {
    if (this.finished || this.paused || this.phase !== 'combat' || !this.nearbySpecial) return;
    const isId = this.settings.language === 'id';
    if (this.nearbySpecial.kind === 'chest') {
      const ch = this.warChests[this.nearbySpecial.idx];
      if (!ch || ch.opened) return;
      ch.opened = true;
      ch.lid.rotation.x = -Math.PI * 0.6;
      ch.lid.position.y = 1.15;
      ch.lid.position.z = -0.35;
      this.spawnParticles(ch.x, ch.y + 1.1, ch.z, 'spark', 16);
      this.spawnShockwave(ch.x, ch.y, ch.z, '#c084fc', 5.5);
      audio.coinPickup();
      this.coins += 250;
      this.glooWalls += 2;
      this.medkits += 1;
      const cur = this.slots[this.activeSlot];
      if ((cur.chipLv || 0) < 3) {
        cur.chipLv = Math.min(3, (cur.chipLv || 0) + 1) as 0 | 1 | 2 | 3;
      }
      if (this.armorLv < 3) {
        this.armorLv = Math.min(3, this.armorLv + 1);
        this.maxArmor = this.armorLv === 3 ? 120 : 90;
        this.armor = this.maxArmor;
      }
      this.streakBanner = {
        text: isId ? 'WAR CHEST TERBUKA!' : 'WAR CHEST OPENED!',
        sub: '+250 COIN · +2 GLOO · CHIP UP!',
        color: '#c084fc',
        life: 2.2,
      };
      this.addKillFeed('CHEST', isId ? 'War Chest Dibuka!' : 'War Chest Opened!', 'LOOT', false, true);
      this.nearbySpecial = null;
      return;
    }

    if (this.nearbySpecial.kind === 'arsenal' && this.arsenalVault && !this.arsenalVault.opened) {
      if (this.arsenalKeys > 0) {
        this.arsenalKeys--;
      } else if (this.coins >= 400) {
        this.coins -= 400;
      } else {
        this.streakBanner = {
          text: isId ? 'BUTUH KUNCI / 400 KOIN' : 'NEED KEY / 400 COINS',
          sub: isId ? 'Kumpulkan FF Coins atau Arsenal Key' : 'Find Arsenal Key or 400 Coins',
          color: '#f59e0b',
          life: 1.8,
        };
        return;
      }
      const av = this.arsenalVault;
      av.opened = true;
      av.door.position.y = 3.9;
      av.beacon.visible = false;
      this.spawnParticles(av.x, av.y + 1.8, av.z + 2.8, 'spark', 24);
      this.spawnShockwave(av.x, av.y, av.z + 2.8, '#facc15', 8.5);
      audio.victory();
      this.slots[this.activeSlot] = this.makeSlot('groza', this.slots[this.activeSlot].skin);
      this.slots[this.activeSlot].chipLv = 2;
      this.playerRig.setWeapon('groza', this.slots[this.activeSlot].skin);
      this.armorLv = 3;
      this.maxArmor = 120;
      this.armor = 120;
      this.helmetLv = 3;
      this.glooWalls += 4;
      this.reviveCards += 1;
      this.streakBanner = {
        text: isId ? 'ARSENAL TERBUKA!' : 'ARSENAL UNLOCKED!',
        sub: 'GROZA LV.2 · VEST/HELM 3 · REVIVE CARD',
        color: '#facc15',
        life: 3.0,
      };
      this.addKillFeed('VAULT', isId ? 'Gudang Arsenal Dibuka!' : 'Arsenal Unlocked!', 'GOLD', false, true);
      this.nearbySpecial = null;
      return;
    }

    if (this.nearbySpecial.kind === 'infobox') {
      const ib = this.infoBoxes[this.nearbySpecial.idx];
      if (!ib || ib.used) return;
      ib.used = true;
      (ib.screen.material as THREE.MeshBasicMaterial).color.set('#22c55e');
      ib.ring.visible = false;
      const canForecast = this.zoneTargetRadius > this.mode.zoneEndRadius * 1.15;
      if (canForecast) {
        this.uavTimeLeft = Math.max(this.uavTimeLeft, 10);
        this.coins += 150;
        const nextR = Math.max(this.mode.zoneEndRadius, this.zoneTargetRadius * 0.56);
        const shiftAng = Math.atan2(this.zoneTargetZ - this.zoneZ, this.zoneTargetX - this.zoneX) + (Math.random() - 0.5) * 0.6;
        const shiftD = Math.max(0, this.zoneTargetRadius - nextR) * 0.35;
        this.zoneForecastPos = {
          x: Math.max(-this.arenaHalf * 0.5, Math.min(this.arenaHalf * 0.5, this.zoneTargetX + Math.cos(shiftAng) * shiftD)),
          z: Math.max(-this.arenaHalf * 0.5, Math.min(this.arenaHalf * 0.5, this.zoneTargetZ + Math.sin(shiftAng) * shiftD)),
          r: nextR,
        };
        this.streakBanner = {
          text: isId ? 'INFO BOX TERDEKRIPSI!' : 'SAFE ZONE FORECAST!',
          sub: isId ? 'ZONA BERIKUTNYA + RADAR 10s + 150c' : 'NEXT ZONE REVEALED · RADAR 10s · +150c',
          color: '#fbbf24',
          life: 2.8,
        };
        this.addKillFeed('INFO', isId ? 'Zona Berikutnya Terungkap!' : 'Next Zone Forecasted!', 'SCAN', false, true);
      } else {
        this.uavTimeLeft = Math.max(this.uavTimeLeft, 15);
        this.coins += 200;
        this.zoneForecastPos = null;
        this.streakBanner = {
          text: isId ? 'ZONA AKHIR!' : 'FINAL ZONE!',
          sub: isId ? 'RADAR 15s + 200 KOIN' : 'RADAR 15s · +200 COINS',
          color: '#fbbf24',
          life: 2.6,
        };
        this.addKillFeed('INFO', isId ? 'Info Box: Zona Akhir!' : 'Info Box: Final Zone!', 'SCAN', false, true);
      }
      this.spawnShockwave(ib.x, ib.y, ib.z, '#fbbf24', 8);
      audio.radarPing();
      this.nearbySpecial = null;
    }
  }

  private updateSpecialInteractables() {
    if (this.phase !== 'combat' || this.activeVehicle || this.isCs) {
      this.nearbySpecial = null;
      return;
    }
    const chestReachSq = 4.2 * 4.2;
    for (let i = 0; i < this.warChests.length; i++) {
      const ch = this.warChests[i];
      if (ch.opened) continue;
      const dx = this.px - ch.x;
      const dz = this.pz - ch.z;
      if (dx * dx + dz * dz < chestReachSq) {
        this.nearbySpecial = { kind: 'chest', idx: i };
        return;
      }
    }
    for (let i = 0; i < this.infoBoxes.length; i++) {
      const ib = this.infoBoxes[i];
      if (ib.used) continue;
      const dx = this.px - ib.x;
      const dz = this.pz - ib.z;
      if (dx * dx + dz * dz < 4.5 * 4.5) {
        this.nearbySpecial = { kind: 'infobox', idx: i };
        return;
      }
    }
    if (this.arsenalVault && !this.arsenalVault.opened) {
      const dx = this.px - this.arsenalVault.x;
      const dz = this.pz - this.arsenalVault.z;
      if (dx * dx + dz * dz < 6.4 * 6.4) {
        this.nearbySpecial = { kind: 'arsenal' };
        return;
      }
    }
    this.nearbySpecial = null;
    if (this.blueZoneRingMesh) {
      (this.blueZoneRingMesh.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(this.elapsed * 2.5) * 0.05;
    }
  }

  public triggerEmote(emoteId = 0) {
    if (this.finished || this.paused || this.phase !== 'combat' || this.activeVehicle) return;
    this.activeEmoteId = emoteId;
    this.activeEmoteTimer = 2.8;
    audio.click(920);
  }

  private spawnLootItem(
    x: number,
    z: number,
    type: LootDrop['type'],
    label: string,
    weaponId?: WeaponId,
    level?: number,
  ) {
    const g = buildLootPickup(type, weaponId, level);
    const gy = groundHeightAt(x, z, this.mapId);
    g.position.set(x, gy, z);
    this.scene.add(g);

    this.loots.push({
      id: this.nextId++,
      group: g,
      x,
      y: gy,
      z,
      type,
      weaponId,
      level,
      label,
      bobPhase: Math.random() * Math.PI * 2,
      isDeathBox: type === 'deathbox',
    });
  }

  private spawnBots() {
    this.botById.clear();
    const botWeapons: WeaponId[] = ['m4a1', 'ak47', 'scar', 'famas', 'mp40', 'p90', 'm1887', 'm1014'];
    const isCs4v4 = this.isCs && this.mode.id !== 'lone-wolf';
    const isLoneWolf = this.mode.id === 'lone-wolf';
    const botCount = this.mode.botCount;

    for (let i = 0; i < botCount; i++) {
      // In 4v4 Clash Squad: first 3 bots are player's allies, remaining 4 are enemies
      const team: 'ally' | 'enemy' = isCs4v4 && i < 3 ? 'ally' : 'enemy';
      const allyIdx = i;
      const enemyIdx = isCs4v4 ? i - 3 : i;

      const look: CharacterLook = team === 'ally'
        ? {
            hair: '#1a1f2e',
            jacket: '#1e3a8a',
            scarf: '#38bdf8',
            pants: '#172554',
            boots: '#0f172a',
            glasses: '#0ea5e9',
            outfitStyle: 'tactical',
            headgear: 'helmet',
            mask: 'half',
          }
        : isCs4v4
          ? {
              hair: '#2b1215',
              jacket: '#7f1d1d',
              scarf: '#ef4444',
              pants: '#1f1417',
              boots: '#111114',
              glasses: '#111418',
              outfitStyle: 'tactical',
              headgear: 'helmet',
              mask: 'half',
            }
          : {
              hair: ['#1a1a1f', '#522026', '#3e2c20', '#e6e8f0'][i % 4],
              jacket: ['#382428', '#22332a', '#2b3042', '#4c3e26'][i % 4],
              scarf: ['#e0202a', '#f2721a', '#8b4be2', '#2b8ed0'][i % 4],
              pants: '#22262e',
              boots: '#15161a',
              glasses: i % 3 === 0 ? '#111418' : 'none',
            };

      const w: WeaponId = isLoneWolf
        ? LONE_WOLF_LOADOUTS[0][0]
        : isCs4v4
          ? (['deagle', 'mp40', 'm4a1', 'scar'][enemyIdx % 4] as WeaponId)
          : botWeapons[i % botWeapons.length];

      // Bots use grounded contact shadows instead of expensive dynamic shadow maps (huge Android FPS boost!)
      const rig = createCharacterRig(look, team === 'enemy', false);
      rig.setWeapon(w, 0);

      let spot: { x: number; z: number };
      if (isLoneWolf) {
        spot = { x: 0, z: -24 };
      } else if (isCs4v4) {
        if (team === 'ally') {
          spot = { x: (allyIdx - 1) * 5.5 + (allyIdx >= 1 ? 3.5 : -3.5), z: 28 + (allyIdx % 2) * 3 };
        } else {
          spot = { x: (enemyIdx - 1.5) * 5.2, z: -28 + (enemyIdx % 2) * 3.5 };
        }
      } else {
        spot = this.findSafeSpot(24, this.arenaHalf * 0.8);
      }

      const gy = groundHeightAt(spot.x, spot.z, this.mapId);
      rig.root.position.set(spot.x, gy, spot.z);
      rig.root.rotation.y = team === 'ally' ? Math.PI : 0;
      this.scene.add(rig.root);

      const patrol = this.findSafeSpot(8, this.arenaHalf * 0.65);
      const botArmorLv: 1 | 2 | 3 = isCs4v4 ? 2 : isLoneWolf ? 2 : (i % 5 === 0 ? 2 : 1);
      const botMaxArmor = ({ 1: 55, 2: 85, 3: 120 })[botArmorLv];
      const bot: BotActor = {
        id: (team === 'ally' ? 'ally-' : 'bot-') + (i + 1),
        name: team === 'ally' ? `SQ-${['RYU', 'REX', 'KAI'][allyIdx % 3]}` : `${BOT_NAMES[enemyIdx % BOT_NAMES.length]}${enemyIdx >= BOT_NAMES.length ? `_${enemyIdx + 1}` : ''}`,
        rig,
        x: spot.x,
        y: gy,
        z: spot.z,
        vx: 0,
        vz: 0,
        yaw: team === 'ally' ? Math.PI : 0,
        hp: this.isCs ? 200 : 180,
        maxHp: this.isCs ? 200 : 180,
        armor: botMaxArmor,
        maxArmor: botMaxArmor,
        armorLv: botArmorLv,
        helmetLv: botArmorLv,
        weapon: w,
        targetX: patrol.x,
        targetZ: patrol.z,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.5 + Math.random() * 2,
        fireCooldown: 0.7 + Math.random() * 0.8,
        lastFiredTime: -10,
        hitFlash: 0,
        alive: true,
        respawnTimer: 0,
        team,
        vy: 0,
        grounded: true,
        glooWalls: this.mode.id === 'training' ? 1 : isLoneWolf ? 3 : isCs4v4 ? 2 : 2,
        glooCooldown: 1.5 + Math.random() * 2,
        frags: this.mode.id === 'training' ? 0 : isLoneWolf ? 1 : isCs4v4 ? 1 : 2,
        smokes: this.mode.id === 'training' ? 0 : 1,
        grenadeCooldown: 3.5 + Math.random() * 4,
        medkits: this.mode.id === 'training' ? 0 : 2,
        healTimer: 0,
        jumpCooldown: 1.2 + Math.random() * 2,
        crouching: false,
        burstLeft: 0,
        burstCooldown: 0.4 + Math.random() * 0.5,
        aiState: 'patrol',
        lastHitTime: -10,
        lastThreatX: spot.x,
        lastThreatZ: spot.z,
        stuckTimer: 0,
        targetScanTimer: (i % 10) * 0.04,
        cachedTargetId: null,
        cachedTargetIsPlayer: false,
        unstuckYawOffset: 0,
        unstuckTimer: 0,
      };
      this.bots.push(bot);
      this.botById.set(bot.id, bot);
    }
  }

  private spawnAirdrop() {
    const spot = this.findSafeSpot(this.zoneRadius * 0.1, this.zoneRadius * 0.5);
    const x = this.zoneX + spot.x;
    const z = this.zoneZ + spot.z;
    const g = new THREE.Group();

    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.45, 1.75),
      new THREE.MeshStandardMaterial({ color: '#e0202a', roughness: 0.45, metalness: 0.35 }),
    );
    crate.castShadow = !this.isSoftwareGl;
    g.add(crate);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 0.35, 1.82),
      new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.3, metalness: 0.6 }),
    );
    g.add(stripe);

    const chute = new THREE.Mesh(
      new THREE.SphereGeometry(2.7, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', side: THREE.DoubleSide, roughness: 0.8 }),
    );
    chute.position.y = 3.8;
    g.add(chute);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 28, 10),
      new THREE.MeshBasicMaterial({ color: '#f5c400', transparent: true, opacity: 0.3, depthWrite: false }),
    );
    beacon.position.y = 14;
    g.add(beacon);

    g.position.set(x, 42, z);
    this.scene.add(g);

    this.airdrops.push({ group: g, chute, beacon, x, y: 42, z, landed: false, opened: false });
    const isId = this.settings.language === 'id';
    this.addKillFeed('AIRDROP', isId ? 'Suplai Emas turun!' : 'Gold Supply incoming!', 'DROP', false, true);
  }

  /* ================= PUBLIC CONTROLS ================= */
  public updateSettings(s: GameSettings) {
    this.settings = { ...s };
    audio.setVolume(s.sfxVolume);
    this.targetFpsCap = s.highFps === 'normal' ? 1 / 61 : 0;
    const dprCap = s.graphics === 'max' ? 1.75 : s.graphics === 'high' ? 1.5 : s.graphics === 'medium' ? 1.2 : 1;
    this.baseDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap);
    this.dynScale = 1;
    this.renderer.setPixelRatio(this.baseDpr);
    const wantShadows = !this.isSoftwareGl && s.graphics !== 'low' && s.shadows;
    this.renderer.shadowMap.enabled = wantShadows;
    if (this.sunLight) this.sunLight.castShadow = wantShadows;
    this.renderer.shadowMap.needsUpdate = true;
  }

  public setWaypoint(normX: number, normZ: number) {
    this.waypointPos = { x: normX * this.arenaHalf, z: normZ * this.arenaHalf };
    audio.click(900);
  }

  public clearWaypoint() {
    this.waypointPos = null;
  }

  public skipBuyPhase() {
    if (this.phase === 'buy') {
      this.csBuyTimer = 0;
      this.phase = 'combat';
      audio.matchStart();
    }
  }

  public buyCsItem(itemId: string): boolean {
    if (!this.isCs || this.phase !== 'buy') return false;
    const item = CS_BUY_ITEMS.find((x) => x.id === itemId);
    if (!item || this.csCash < item.cost) return false;
    this.csCash -= item.cost;
    if (item.weaponId) {
      const cat = WEAPONS[item.weaponId].category;
      const targetSlot = cat === 'pistol' || cat === 'smg' ? 1 : 0;
      const skin = this.slots[targetSlot]?.skin ?? 0;
      this.slots[targetSlot] = this.makeSlot(item.weaponId, skin);
      this.activeSlot = targetSlot;
      this.playerRig.setWeapon(item.weaponId, skin);
    }
    if (item.armorLv) {
      this.armorLv = Math.max(this.armorLv, item.armorLv);
      this.maxArmor = this.armorLv === 3 ? 120 : this.armorLv === 2 ? 90 : 60;
      this.armor = this.maxArmor;
    }
    if (item.helmetLv) {
      this.helmetLv = Math.max(this.helmetLv, item.helmetLv);
    }
    if (item.gloo) this.glooWalls += item.gloo;
    if (item.frag) this.frags += item.frag;
    if (item.smoke) this.smokes += item.smoke;
    if (item.mine) this.mines += item.mine;
    if (item.bonfire) this.bonfiresCount += item.bonfire;
    if (item.medkit) this.medkits += item.medkit;
    if (item.inhaler) this.inhalers += item.inhaler;
    audio.pickup();
    return true;
  }

  public pickupNearbyLoot() {
    const lt = this.pendingLootNearby;
    if (!lt) return;
    this.consumeLoot(lt);
    const idx = this.loots.indexOf(lt);
    if (idx !== -1) this.loots.splice(idx, 1);
    this.scene.remove(lt.group);
    disposeSafe(lt.group);
    this.pendingLootNearby = null;
  }

  public toggleVehicle() {
    if (this.finished || this.paused) return;
    if (this.activeVehicle) {
      // Safe exit: try right side, then left side, then back, always clamped inside arena
      const v = this.activeVehicle;
      const b = this.arenaHalf - 3;
      const candidates: Array<[number, number]> = [
        [v.x + Math.cos(v.yaw) * 2.6, v.z - Math.sin(v.yaw) * 2.6],
        [v.x - Math.cos(v.yaw) * 2.6, v.z + Math.sin(v.yaw) * 2.6],
        [v.x - Math.sin(v.yaw) * 3.1, v.z - Math.cos(v.yaw) * 3.1],
      ];
      let ex = Math.max(-b, Math.min(b, candidates[0][0]));
      let ez = Math.max(-b, Math.min(b, candidates[0][1]));
      for (const [cx, cz] of candidates) {
        const clampedX = Math.max(-b, Math.min(b, cx));
        const clampedZ = Math.max(-b, Math.min(b, cz));
        if (!this.collidesWithWorld(clampedX, clampedZ, 0.5, groundHeightAt(clampedX, clampedZ, this.mapId))) {
          ex = clampedX;
          ez = clampedZ;
          break;
        }
      }
      this.px = ex;
      this.pz = ez;
      this.py = groundHeightAt(this.px, this.pz, this.mapId);
      this.playerRig.root.visible = true;
      this.activeVehicle = null;
      audio.click(520);
      return;
    }
    if (this.nearbyVehicle && !this.nearbyVehicle.destroyed && !this.playerDownedInCs) {
      this.activeVehicle = this.nearbyVehicle;
      this.playerRig.root.visible = false;
      this.crouching = false;
      this.prone = false;
      this.ads = false;
      this.healing = false;
      audio.click(760);
    }
  }

  public activateOperatorSkill() {
    if (this.finished || this.paused || this.skillCooldown > 0 || this.phase === 'plane' || this.phase === 'buy' || this.playerDownedInCs) return;
    // Bolt (Rocky) Pet cuts Operator Skill cooldown by 18%
    const cdMult = this.equippedPet === 'rocky' ? 0.82 : 1.0;
    this.skillCooldown = Math.round(this.operator.cooldownSec * cdMult);
    this.skillActiveLeft = this.operator.durationSec;
    audio.skillActivate();

    const isId = this.settings.language === 'id';
    const tag = this.operator.name.toUpperCase();
    if (this.operator.id === 'kira') {
      this.ep = Math.min(this.maxEp, this.ep + 35);
      this.addKillFeed('SKILL', isId ? `${this.operator.skillName} aktif!` : `${this.operator.codename} active!`, tag, false, true);
    } else if (this.operator.id === 'aegis') {
      this.armor = Math.min(this.maxArmor, this.armor + 45);
      this.addKillFeed('SKILL', isId ? `${this.operator.skillName} aktif!` : `${this.operator.codename} active!`, tag, false, true);
    } else if (this.operator.id === 'alvaro') {
      this.addKillFeed('SKILL', isId ? `Overcharge Ledakan +35%!` : `Blast Overcharge +35%!`, tag, false, true);
    } else if (this.operator.id === 'vex') {
      this.addKillFeed('SKILL', isId ? `Pulsa Radar — Musuh Terdeteksi!` : `Radar Pulse — Hostiles Marked!`, tag, false, true);
    }
    this.spawnShockwave(this.px, this.py + 0.4, this.pz, this.operator.color, 9);
  }

  public throwGrenade(kind: 'frag' | 'smoke') {
    if (this.finished || this.paused || this.playerDownedInCs || this.activeVehicle || this.phase !== 'combat') return;
    if (kind === 'frag' && this.frags <= 0) return;
    if (kind === 'smoke' && this.smokes <= 0) return;
    if (kind === 'frag') this.frags--;
    else this.smokes--;

    const dirX = Math.sin(this.yaw) * Math.cos(this.pitch);
    const dirY = -Math.sin(this.pitch) + 0.42;
    const dirZ = Math.cos(this.yaw) * Math.cos(this.pitch);
    const speed = 22;

    const mesh = new THREE.Mesh(this.grenadeGeo, kind === 'frag' ? this.fragMat : this.smokeCanMat);
    mesh.position.set(this.px, this.py + 1.5, this.pz);
    this.scene.add(mesh);

    this.throwables.push({
      mesh,
      kind,
      x: mesh.position.x,
      y: mesh.position.y,
      z: mesh.position.z,
      vx: dirX * speed,
      vy: dirY * speed,
      vz: dirZ * speed,
      fuse: kind === 'frag' ? 2.1 : 1.1,
      ownerId: 'player',
      isPlayer: true,
      damageMult: this.operator.id === 'alvaro' && this.skillActiveLeft > 0 ? 1.35 : 1.0,
    });
    audio.click(kind === 'frag' ? 620 : 880);
    this.throwAnimTimer = 0.28;
  }

  public deployGlooWall() {
    if (this.finished || this.paused || this.playerDownedInCs || this.activeVehicle || this.glooWalls <= 0 || this.phase !== 'combat') return;
    this.glooWalls--;
    this.throwAnimTimer = 0.24;
    audio.glooWall();

    let dist = 3.2;
    let x = this.px + Math.sin(this.yaw) * dist;
    let z = this.pz + Math.cos(this.yaw) * dist;
    if (this.collidesWithWorld(x, z, 0.35, this.py)) {
      for (const tryDist of [2.4, 1.9, 1.55]) {
        const tx = this.px + Math.sin(this.yaw) * tryDist;
        const tz = this.pz + Math.cos(this.yaw) * tryDist;
        if (!this.collidesWithWorld(tx, tz, 0.35, this.py)) {
          dist = tryDist;
          x = tx;
          z = tz;
          break;
        }
      }
    }
    const gy = groundHeightAt(x, z, this.mapId);

    // Reuse shared Gloo Wall geometry (zero GPU buffer leak)
    const mesh = new THREE.Mesh(this.glooGeo, this.glooMat);
    mesh.position.set(x, gy + 1.28, z);
    mesh.rotation.y = this.yaw;
    this.scene.add(mesh);

    const hw = Math.abs(Math.cos(this.yaw)) * 2.2 + Math.abs(Math.sin(this.yaw)) * 0.45;
    const hd = Math.abs(Math.sin(this.yaw)) * 2.2 + Math.abs(Math.cos(this.yaw)) * 0.45;
    const collider: Collider = {
      minX: x - hw,
      maxX: x + hw,
      minZ: z - hd,
      maxZ: z + hd,
      height: gy + 2.6,
      isGloo: true,
    };
    const gloo: GlooWall = { mesh, x, y: gy, z, yaw: this.yaw, hp: 200, maxHp: 200, collider };
    collider.glooRef = gloo;
    this.gloos.push(gloo);
    this.colliders.push(collider);
    this.spawnParticles(x, gy + 1.2, z, 'gloo', 12);
    this.onLocalCombatEvent?.({
      senderName: this.playerNickname,
      kind: 'gloo',
      x,
      y: gy,
      z,
      yaw: this.yaw,
    });
  }

  public syncRemotePlayers(players: RemotePlayerState[], selfUid: string) {
    const aliveIds = new Set<string>();
    for (const p of players) {
      if (!p.uid || p.uid === selfUid) continue;
      aliveIds.add(p.uid);
      let actor = this.remoteActors.get(p.uid);
      if (!actor) {
        const rig = createCharacterRig(p.look, p.team === 'enemy', false);
        rig.setWeapon(p.weapon, p.skin);
        rig.root.position.set(p.x, p.y, p.z);
        rig.root.rotation.y = p.yaw;
        this.scene.add(rig.root);
        actor = {
          uid: p.uid,
          name: p.name,
          rig,
          x: p.x,
          y: p.y,
          z: p.z,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          yaw: p.yaw,
          targetYaw: p.yaw,
          hp: p.hp,
          weapon: p.weapon,
          skin: p.skin,
          crouching: p.crouching,
          prone: p.prone,
          alive: p.alive,
          team: p.team,
          hitFlash: 0,
        };
        this.remoteActors.set(p.uid, actor);
      } else {
        actor.name = p.name;
        actor.targetX = p.x;
        actor.targetY = p.y;
        actor.targetZ = p.z;
        actor.targetYaw = p.yaw;
        actor.hp = p.hp;
        actor.crouching = p.crouching;
        actor.prone = p.prone;
        actor.alive = p.alive;
        if (actor.weapon !== p.weapon || actor.skin !== p.skin) {
          actor.weapon = p.weapon;
          actor.skin = p.skin;
          actor.rig.setWeapon(p.weapon, p.skin);
        }
        actor.rig.root.visible = p.alive;
      }
    }
    for (const [uid, actor] of this.remoteActors.entries()) {
      if (!aliveIds.has(uid)) {
        this.scene.remove(actor.rig.root);
        actor.rig.dispose();
        this.remoteActors.delete(uid);
      }
    }
  }

  public applyRemoteEvent(evt: CombatEventPayload, selfUid: string) {
    if (this.finished || this.disposed) return;
    if (evt.kind === 'gloo') {
      const mesh = new THREE.Mesh(this.glooGeo, this.glooMat);
      const gy = evt.y || groundHeightAt(evt.x, evt.z, this.mapId);
      const yaw = evt.yaw || 0;
      mesh.position.set(evt.x, gy + 1.28, evt.z);
      mesh.rotation.y = yaw;
      this.scene.add(mesh);
      const hw = Math.abs(Math.cos(yaw)) * 2.2 + Math.abs(Math.sin(yaw)) * 0.45;
      const hd = Math.abs(Math.sin(yaw)) * 2.2 + Math.abs(Math.cos(yaw)) * 0.45;
      const collider: Collider = {
        minX: evt.x - hw,
        maxX: evt.x + hw,
        minZ: evt.z - hd,
        maxZ: evt.z + hd,
        height: gy + 2.6,
        isGloo: true,
      };
      const gloo: GlooWall = { mesh, x: evt.x, y: gy, z: evt.z, yaw, hp: 200, maxHp: 200, collider };
      collider.glooRef = gloo;
      this.gloos.push(gloo);
      this.colliders.push(collider);
      this.spawnParticles(evt.x, gy + 1.2, evt.z, 'gloo', 8);
    } else if (evt.kind === 'fire') {
      const dx = (evt.tx ?? evt.x) - evt.x;
      const dy = (evt.ty ?? evt.y) - evt.y;
      const dz = (evt.tz ?? evt.z) - evt.z;
      const len = Math.max(Math.hypot(dx, dy, dz), 0.001);
      const spd = 165;
      const mesh = this.enemyBulletPool.pop() || new THREE.Mesh(this.bulletGeo, this.bulletEnemyMat);
      mesh.visible = true;
      if (!mesh.parent) this.scene.add(mesh);
      mesh.position.set(evt.x, evt.y, evt.z);
      mesh.lookAt(evt.x + dx, evt.y + dy, evt.z + dz);
      this.bullets.push({
        mesh,
        x: evt.x,
        y: evt.y,
        z: evt.z,
        vx: (dx / len) * spd,
        vy: (dy / len) * spd,
        vz: (dz / len) * spd,
        damage: 0, // visual tracer only; real damage arrives via authoritative 'hit' event
        headshotMult: 1,
        falloffStart: 40,
        minDamageRatio: 1,
        armorPen: 0,
        dist: 0,
        maxRange: 140,
        isPlayer: false,
        ownerId: evt.senderUid,
        ownerName: evt.senderName,
        ownerTeam: 'enemy',
        weaponName: evt.weapon || 'RIFLE',
      });
    } else if (evt.kind === 'hit' && evt.targetUid === selfUid && this.phase === 'combat') {
      const dmg = Math.max(1, Math.min(200, Math.round(evt.damage || 10)));
      const srcAngle = Math.atan2(evt.x - this.px, evt.z - this.pz);
      this.damagePlayer(dmg, srcAngle);
    } else if (evt.kind === 'kill') {
      this.addKillFeed(evt.senderName, evt.targetUid || 'PLAYER', evt.weapon || 'RIFLE', Boolean(evt.isHead), false);
    }
  }

  public getLocalSyncState() {
    const slot = this.slots[this.activeSlot];
    return {
      name: this.playerNickname,
      look: this.playerLook,
      weapon: slot.weapon,
      skin: slot.skin,
      x: this.px,
      y: this.py,
      z: this.pz,
      yaw: this.yaw,
      hp: this.hp,
      crouching: this.crouching,
      prone: this.prone,
      alive: !this.finished && !this.playerDownedInCs && this.hp > 0,
      kills: this.kills,
    };
  }

  private updateRemoteActors(dt: number) {
    if (this.remoteActors.size === 0) return;
    for (const actor of this.remoteActors.values()) {
      if (!actor.alive) {
        actor.rig.root.visible = false;
        continue;
      }
      const prevX = actor.x;
      const prevZ = actor.z;
      actor.x = THREE.MathUtils.damp(actor.x, actor.targetX, 12, dt);
      actor.y = THREE.MathUtils.damp(actor.y, actor.targetY, 12, dt);
      actor.z = THREE.MathUtils.damp(actor.z, actor.targetZ, 12, dt);
      let dYaw = actor.targetYaw - actor.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      actor.yaw += dYaw * Math.min(1, dt * 12);

      const moveSpd = Math.hypot(actor.x - prevX, actor.z - prevZ) / Math.max(dt, 0.001);
      actor.rig.root.visible = true;
      actor.rig.root.position.set(actor.x, actor.y, actor.z);
      actor.rig.root.rotation.y = actor.yaw;
      if (actor.hitFlash > 0) actor.hitFlash = Math.max(0, actor.hitFlash - dt);
      actor.rig.updateAnimation({
        dt,
        time: this.elapsed,
        speed: moveSpd,
        aiming: true,
        hasWeapon: true,
        crouching: actor.crouching,
        prone: actor.prone,
        hurtFlash: actor.hitFlash,
      });
    }
  }

  public useMedkit() {
    if (this.finished || this.paused || this.playerDownedInCs || this.activeVehicle || this.phase !== 'combat' || this.healing || this.medkits <= 0 || this.hp >= this.maxHp) return;
    this.healing = true;
    this.healKind = 'medkit';
    this.healDuration = 2.4;
    this.healTimer = 2.4;
    audio.click(540);
  }

  public useInhaler() {
    if (this.finished || this.paused || this.playerDownedInCs || this.activeVehicle || this.phase !== 'combat' || this.healing || this.inhalers <= 0) return;
    if (this.hp >= this.maxHp && this.ep >= this.maxEp) return;
    this.healing = true;
    this.healKind = 'inhaler';
    this.healDuration = 1.05;
    this.healTimer = 1.05;
    audio.click(720);
  }

  public useRepairKit() {
    if (this.finished || this.paused || this.playerDownedInCs || this.activeVehicle || this.phase !== 'combat' || this.healing || this.repairKits <= 0 || this.armor >= this.maxArmor) return;
    this.healing = true;
    this.healKind = 'repair';
    this.healDuration = 1.75;
    this.healTimer = 1.75;
    audio.click(480);
  }

  public startReload() {
    const slot = this.slots[this.activeSlot];
    const def = WEAPONS[slot.weapon];
    const maxMag = this.effectiveMagSize(slot);
    if (this.reloading || slot.ammo >= maxMag || slot.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = def.reloadMs / 1000;
    audio.reload();
  }

  public switchWeapon(index: number) {
    if (index < 0 || index >= this.slots.length || index === this.activeSlot) return;
    this.activeSlot = index;
    this.reloading = false;
    this.ads = false;
    const slot = this.slots[index];
    this.playerRig.setWeapon(slot.weapon, slot.skin);
    audio.click(640);
  }

  private rayHitsAabb(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxT: number,
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
  ): number | null {
    let tMin = 0;
    let tMax = maxT;

    if (Math.abs(dx) < 1e-6) {
      if (ox < minX || ox > maxX) return null;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - ox) * inv;
      let t2 = (maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    if (Math.abs(dy) < 1e-6) {
      if (oy < minY || oy > maxY) return null;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - oy) * inv;
      let t2 = (maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    if (Math.abs(dz) < 1e-6) {
      if (oz < minZ || oz > maxZ) return null;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - oz) * inv;
      let t2 = (maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }

    return tMin >= 0 && tMin <= maxT ? tMin : null;
  }

  private rayHitsVerticalCylinder(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxT: number,
    cx: number,
    cz: number,
    yMin: number,
    yMax: number,
    r: number,
  ): number | null {
    const rx = ox - cx;
    const rz = oz - cz;
    const a = dx * dx + dz * dz;
    const rSq = r * r;

    if (a < 1e-8) {
      if (rx * rx + rz * rz > rSq) return null;
      if (oy >= yMin && oy <= yMax) return 0;
      if (Math.abs(dy) < 1e-6) return null;
      const tTop = (yMax - oy) / dy;
      const tBot = (yMin - oy) / dy;
      const t = Math.min(tTop >= 0 ? tTop : Infinity, tBot >= 0 ? tBot : Infinity);
      return t <= maxT ? t : null;
    }

    const b = 2 * (rx * dx + rz * dz);
    const c = rx * rx + rz * rz - rSq;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;

    const sqrtDisc = Math.sqrt(disc);
    const tEntry = (-b - sqrtDisc) / (2 * a);
    const tExit = (-b + sqrtDisc) / (2 * a);
    if (tExit < 0 || tEntry > maxT) return null;

    const tStart = Math.max(0, tEntry);
    const tEnd = Math.min(maxT, tExit);

    // Entry on cylinder wall
    const yStart = oy + dy * tStart;
    if (yStart >= yMin && yStart <= yMax) return tStart;

    // Check top/bottom cap crossing when shooting downward or upward
    if (Math.abs(dy) > 1e-6) {
      const capY = yStart > yMax ? yMax : yMin;
      const tCap = (capY - oy) / dy;
      if (tCap >= tStart && tCap <= tEnd) return tCap;
    }

    return null;
  }

  private hasLineOfSight(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
  ): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (this.rayHitsAabb(ax, ay, az, dx, dy, dz, 0.99, c.minX, -2, c.minZ, c.maxX, c.height, c.maxZ) !== null) {
        return false;
      }
    }
    return true;
  }

  private raycastWallDistance(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxT: number,
  ): number | null {
    let best: number | null = null;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const t = this.rayHitsAabb(ox, oy, oz, dx, dy, dz, best ?? maxT, c.minX, -2, c.minZ, c.maxX, c.height + 0.08, c.maxZ);
      if (t !== null && t > 0.001 && (best === null || t < best)) {
        best = t;
      }
    }
    return best;
  }

  private raycastCenter(maxRange: number): {
    x: number;
    y: number;
    z: number;
    dist: number;
    bot: BotActor | null;
    hasTarget: boolean;
    isHead: boolean;
    barrel: BarrelObj | null;
  } {
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    const camDir = _v2.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const dx = camDir.x;
    const dy = camDir.y;
    const dz = camDir.z;

    let closestWallT = maxRange;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const t = this.rayHitsAabb(ox, oy, oz, dx, dy, dz, closestWallT, c.minX, -2, c.minZ, c.maxX, c.height, c.maxZ);
      if (t !== null && t > 0.25 && t < closestWallT) {
        closestWallT = t;
      }
    }

    // Also clamp against rough ground plane along ray so shooting dirt stops accurately
    if (dy < -0.02) {
      const approxG = groundHeightAt(this.px + dx * 12, this.pz + dz * 12, this.mapId);
      const tG = (approxG - oy) / dy;
      if (tG > 0.5 && tG < closestWallT) {
        closestWallT = tG;
      }
    }

    let hitBot: BotActor | null = null;
    let hitRemote = false;
    let hitHead = false;
    let hitT = closestWallT;
    const minSelfDist = this.ads ? 0.45 : 1.6;

    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      if (!bot.alive || (this.isCs && bot.team === 'ally')) continue;
      // Head hitbox matches sculpted cranium (y + 1.50..1.90, r = 0.34)
      const th = this.rayHitsVerticalCylinder(ox, oy, oz, dx, dy, dz, hitT, bot.x, bot.z, bot.y + 1.5, bot.y + 1.9, 0.34);
      if (th !== null && th >= minSelfDist && th < hitT) {
        hitT = th;
        hitBot = bot;
        hitRemote = false;
        hitHead = true;
      }
      // Body hitbox matches sculpted torso/legs (y + 0..1.52, r = 0.48)
      const tb = this.rayHitsVerticalCylinder(ox, oy, oz, dx, dy, dz, hitT, bot.x, bot.z, bot.y, bot.y + 1.52, 0.48);
      if (tb !== null && tb >= minSelfDist && tb < hitT) {
        hitT = tb;
        hitBot = bot;
        hitRemote = false;
        hitHead = false;
      }
    }

    if (this.remoteActors.size > 0) {
      for (const actor of this.remoteActors.values()) {
        if (!actor.alive || (this.isCs && actor.team === 'ally')) continue;
        const maxH = actor.prone ? 0.72 : actor.crouching ? 1.4 : 1.9;
        const th = this.rayHitsVerticalCylinder(ox, oy, oz, dx, dy, dz, hitT, actor.x, actor.z, actor.y + maxH - 0.4, actor.y + maxH, 0.36);
        if (th !== null && th >= minSelfDist && th < hitT) {
          hitT = th;
          hitBot = null;
          hitRemote = true;
          hitHead = true;
        }
        const tb = this.rayHitsVerticalCylinder(ox, oy, oz, dx, dy, dz, hitT, actor.x, actor.z, actor.y, actor.y + maxH - 0.38, 0.5);
        if (tb !== null && tb >= minSelfDist && tb < hitT) {
          hitT = tb;
          hitBot = null;
          hitRemote = true;
          hitHead = false;
        }
      }
    }

    let hitBarrel: BarrelObj | null = null;
    for (let i = 0; i < this.barrels.length; i++) {
      const bar = this.barrels[i];
      if (bar.exploded) continue;
      const tBar = this.rayHitsVerticalCylinder(ox, oy, oz, dx, dy, dz, hitT, bar.x, bar.z, bar.y, bar.y + 1.45, 0.56);
      if (tBar !== null && tBar >= minSelfDist && tBar < hitT) {
        hitT = tBar;
        hitBarrel = bar;
        hitBot = null;
        hitRemote = false;
        hitHead = false;
      }
    }

    return {
      x: ox + dx * hitT,
      y: oy + dy * hitT,
      z: oz + dz * hitT,
      dist: hitT,
      bot: hitBot,
      hasTarget: Boolean(hitBot || hitRemote),
      isHead: hitHead,
      barrel: hitBarrel,
    };
  }

  private getAimPrecision(): 'default' | 'scope' | 'full' {
    if (this.settings.aimPrecision) return this.settings.aimPrecision;
    return this.settings.aimAssist ? 'default' : 'full';
  }

  private findAimAssistTarget(range: number, minDot: number, targetYOffset = 1.28) {
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const camDir = _v2.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    let bestCos = minDot;
    let best: { bot: BotActor; dist: number; tx: number; ty: number; tz: number } | null = null;
    for (const bot of this.bots) {
      if (!bot.alive || (this.isCs && bot.team === 'ally')) continue;
      const tyWorld = bot.y + targetYOffset;
      const dx = bot.x - camX;
      const dy = tyWorld - camY;
      const dz = bot.z - camZ;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1.5 || dist > range) continue;
      const dot = (dx * camDir.x + dy * camDir.y + dz * camDir.z) / dist;
      if (dot > bestCos && this.hasLineOfSight(camX, camY, camZ, bot.x, tyWorld, bot.z)) {
        bestCos = dot;
        best = { bot, dist, tx: bot.x, ty: tyWorld, tz: bot.z };
      }
    }
    return best;
  }

  private computeAimAnglesToPoint(tx: number, ty: number, tz: number): { yaw: number; pitch: number } {
    const shoulder = this.ads ? 0.34 : 0.78;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const pivotX = this.px + -cosY * shoulder;
    const pivotY = this.py + (this.prone ? 0.56 : this.crouching || this.sliding ? 1.15 : 1.56);
    const pivotZ = this.pz + sinY * shoulder;
    const dx = tx - pivotX;
    const dy = ty - pivotY;
    const dz = tz - pivotZ;
    const horiz = Math.max(Math.hypot(dx, dz), 0.1);
    return {
      yaw: Math.atan2(dx, dz),
      pitch: THREE.MathUtils.clamp(-Math.atan2(dy, horiz), -0.58, 0.72),
    };
  }

  public toggleAds() {
    this.ads = !this.ads;
    // Free Fire ADS Snap: cleanly aligns camera ray onto visible enemy chest within tight ~11° cone
    if (this.ads && this.getAimPrecision() !== 'full' && !this.activeVehicle) {
      const slot = this.slots[this.activeSlot];
      const def = WEAPONS[slot.weapon];
      const target = this.findAimAssistTarget(def.range, 0.981, 1.28);
      if (target) {
        const ang = this.computeAimAnglesToPoint(target.tx, target.ty, target.tz);
        let diffYaw = ang.yaw - this.yaw;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        this.yaw += diffYaw * 0.85;
        this.pitch = THREE.MathUtils.lerp(this.pitch, ang.pitch, 0.82);
      }
    }
    audio.click(820);
  }

  public toggleCrouch() {
    if (this.activeVehicle) return;
    if (this.sprinting && this.grounded && !this.sliding && this.slideCooldown <= 0 && !this.crouching) {
      // Tactical Blood Strike slide!
      this.sliding = true;
      this.slideTimer = 0.58;
      this.slideCooldown = this.operator.id === 'kira' ? 1.15 : 1.55;
      this.slideDirX = Math.sin(this.yaw);
      this.slideDirZ = Math.cos(this.yaw);
      audio.slide();
      this.spawnParticles(this.px, this.py + 0.15, this.pz, 'dust', 9);
      return;
    }
    this.prone = false;
    this.crouching = !this.crouching;
    audio.click(480);
  }

  public toggleProne() {
    if (this.activeVehicle || this.phase !== 'combat' || this.finished || this.paused) return;
    if (!this.grounded) return;
    this.sliding = false;
    this.crouching = false;
    this.sprinting = false;
    this.prone = !this.prone;
    audio.click(this.prone ? 340 : 520);
  }

  public triggerJump() {
    if (this.phase === 'plane' || this.phase === 'skydive') {
      this.jumpFromPlane();
      return;
    }
    if (this.activeVehicle || this.finished || this.paused) return;
    if (this.activeZiplineIdx >= 0) {
      this.toggleZipline();
      return;
    }
    if (this.prone) {
      this.prone = false;
      audio.click(520);
      return;
    }
    if (this.grounded || this.coyoteTimer > 0) {
      this.executePlayerJump();
    } else {
      // Input buffering so tapping jump slightly before touchdown feels ultra-responsive
      this.jumpBufferTimer = 0.14;
    }
  }

  private executePlayerJump() {
    const wasSliding = this.sliding;
    const shoeMult = this.jumpShoesLeft > 0 ? 1.38 : 1.0;
    this.pvy = (wasSliding ? 8.95 : 8.55) * shoeMult;
    if (this.jumpShoesLeft > 0) this.spawnParticles(this.px, this.py + 0.15, this.pz, 'gloo', 6);
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.crouching = false;
    this.sliding = false;
    if (wasSliding) {
      // Slide-jump cancel keeps crisp forward momentum burst
      this.pvx += this.slideDirX * 2.6;
      this.pvz += this.slideDirZ * 2.6;
      this.spawnParticles(this.px, this.py + 0.15, this.pz, 'dust', 6);
    }
    audio.step();
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  public addAimDelta(dx: number, dy: number) {
    const sensMult = this.ads ? 0.002 * this.settings.adsSensitivity : 0.0033 * this.settings.sensitivity;
    this.yaw -= dx * sensMult;
    this.pitch = Math.max(-0.55, Math.min(0.68, this.pitch + dy * sensMult));
    // Track fast upward swipe velocity for authentic Free Fire Drag Headshot!
    if (dy < -1.2) {
      this.dragUpVel = Math.min(1.0, this.dragUpVel + (-dy) * 0.055);
    }
  }

  public setFiring(active: boolean) {
    if (active && (this.phase !== 'combat' || this.playerDownedInCs || this.activeVehicle)) return;
    if (active && this.healing && this.healKind !== 'inhaler') {
      this.healing = false;
    }
    this.firingHeld = active;
  }

  public togglePause() {
    if (this.finished) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.firingHeld = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHud();
  }

  /* ================= EVENTS ================= */
  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onContextRestored = () => {
    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.add(code);
    if (this.finished || this.paused) {
      if (code === 'Escape' && !this.finished) this.togglePause();
      return;
    }
    if (code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'KeyR') this.startReload();
    else if (code === 'KeyG') this.deployGlooWall();
    else if (code === 'KeyH') this.useInhaler();
    else if (code === 'KeyJ') this.useRepairKit();
    else if (code === 'KeyE') {
      if (this.nearbySpecial) this.interactSpecial();
      else if (this.activeZiplineIdx >= 0 || this.nearbyZipline) this.toggleZipline();
      else if (this.nearbyVehicle || this.activeVehicle) this.toggleVehicle();
      else if (this.pendingLootNearby) this.pickupNearbyLoot();
    } else if (code === 'KeyV') this.activateOperatorSkill();
    else if (code === 'KeyM') this.useMedkit();
    else if (code === 'KeyC') this.toggleCrouch();
    else if (code === 'KeyZ') this.toggleProne();
    else if (code === 'KeyQ') this.toggleAds();
    else if (code === 'KeyF') {
      if (this.pendingLootNearby) this.pickupNearbyLoot();
      else this.firingHeld = true;
    } else if (code === 'Digit1') this.switchWeapon(0);
    else if (code === 'Digit2') this.switchWeapon(1);
    else if (code === 'Digit3') this.switchWeapon(2);
    else if (code === 'Digit4') this.throwGrenade('frag');
    else if (code === 'Digit5') this.throwGrenade('smoke');
    else if (code === 'Digit6') this.plantLandmine();
    else if (code === 'Digit7') this.deployBonfire();
    else if (code === 'Escape') this.togglePause();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF') this.firingHeld = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.finished || this.paused || this.activeVehicle) return;
    const next = (this.activeSlot + (e.deltaY > 0 ? 1 : -1) + this.slots.length) % this.slots.length;
    this.switchWeapon(next);
  };

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.finished || this.paused) return;
    audio.unlock();
    if (e.button === 2) {
      this.ads = true;
      return;
    }
    if (e.button === 0) {
      if (this.phase === 'combat' && !this.activeVehicle) this.firingHeld = true;
      this.aimDragging = true;
      this.lastAimX = e.clientX;
      this.lastAimY = e.clientY;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.finished || this.paused) return;
    if (this.pointerLocked) {
      this.addAimDelta(e.movementX, e.movementY);
    } else if (this.aimDragging) {
      this.addAimDelta(e.clientX - this.lastAimX, e.clientY - this.lastAimY);
      this.lastAimX = e.clientX;
      this.lastAimY = e.clientY;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) this.ads = false;
    if (e.button === 0) {
      this.firingHeld = false;
      this.aimDragging = false;
    }
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.firingHeld = false;
    this.aimDragging = false;
    this.ads = false;
  };

  public requestLock() {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // safe in sandboxed iframes
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /* ================= MAIN LOOP ================= */
  private loop = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    if (this.targetFpsCap > 0) {
      this.frameAccum += rawDt;
      if (this.frameAccum < this.targetFpsCap) {
        this.frameId = requestAnimationFrame(this.loop);
        return;
      }
    }
    const dt = Math.min(this.targetFpsCap > 0 ? this.frameAccum : rawDt, 0.05);
    this.frameAccum = 0;
    this.elapsed += dt;

    this.fpsFrames++;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.45) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;

      // Adaptive Dynamic Resolution with sharper 0.85 floor (never blurry Vaseline!)
      if (this.settings.autoResolution && !this.paused && !this.finished) {
        if (this.currentFps < 34) {
          this.slowFrames++;
          this.fastFrames = 0;
          if (this.slowFrames >= 3 && this.dynScale > 0.85) {
            this.dynScale = Math.max(0.85, this.dynScale - 0.08);
            this.renderer.setPixelRatio(Math.max(0.85, this.baseDpr * this.dynScale));
            this.slowFrames = 0;
          }
        } else if (this.currentFps > 54) {
          this.fastFrames++;
          this.slowFrames = 0;
          if (this.fastFrames >= 4 && this.dynScale < 1) {
            this.dynScale = Math.min(1, this.dynScale + 0.08);
            this.renderer.setPixelRatio(this.baseDpr * this.dynScale);
            this.fastFrames = 0;
          }
        }
      }
    }

    if (!this.paused && !this.finished) {
      this.update(dt);
      // Keep shadow frustum tightly centered around the player & throttle updates for smooth FPS
      if (this.renderer.shadowMap.enabled && this.sunLight) {
        this.sunLight.position.set(this.px + 42, this.py + 62, this.pz + 34);
        this.sunLight.target.position.set(this.px, this.py, this.pz);
        this.shadowAccum += dt;
        if (this.shadowAccum >= 0.5) {
          this.shadowAccum = 0;
          this.renderer.shadowMap.needsUpdate = true;
        }
      }
    } else if (this.finished && this.booyahSlowMoTimer > 0) {
      // Dramatic Free Fire Booyah slow-motion orbit celebration
      this.booyahSlowMoTimer = Math.max(0, this.booyahSlowMoTimer - dt);
      this.booyahOrbitAngle += dt * 0.72;
      this.booyahBurstTimer -= dt;
      if (this.booyahBurstTimer <= 0) {
        this.booyahBurstTimer = 0.24;
        this.spawnParticles(
          this.px + (Math.random() - 0.5) * 4,
          this.py + 2.1 + Math.random() * 1.4,
          this.pz + (Math.random() - 0.5) * 4,
          'spark',
          7,
        );
      }
      this.updateParticles(dt * 0.35);
      this.updateShockwaves(dt * 0.35);
    }
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    // Emit HUD snapshot ~12-13 Hz, or immediately when crosshair target lock toggles for instant red/gold feedback
    if (!this.paused) {
      this.hudEmitAccum += dt;
      const lockChanged =
        this.aimLocked !== this.prevAimLocked || this.aimLockHead !== this.prevAimLockHead;
      if (lockChanged || this.hudEmitAccum >= 0.06) {
        this.hudEmitAccum = 0;
        this.prevAimLocked = this.aimLocked;
        this.prevAimLockHead = this.aimLockHead;
        this.emitHud();
      }
    }

    if (this.isSoftwareGl) {
      this.frameId = afterDraw(this.renderer, this.loop, () => this.disposed);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private update(dt: number) {
    this.survivalSec += dt;

    // Frosty (Waggor) Pet auto-generates Gloo Wall every 28s up to 4
    if (this.equippedPet === 'waggor' && this.phase === 'combat' && this.glooWalls < 4) {
      this.waggorTimer -= dt;
      if (this.waggorTimer <= 0) {
        this.waggorTimer = 28;
        this.glooWalls++;
        this.addKillFeed('PET', 'Frosty +1 Gloo Wall!', 'PET', false, true);
      }
    }

    // Cooldowns & timers
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.skillActiveLeft > 0) {
      this.skillActiveLeft = Math.max(0, this.skillActiveLeft - dt);
      if (this.operator.id === 'aegis' && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 5 * dt);
      }
    }
    if (this.slideCooldown > 0) this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    if (this.multiKillTimer > 0) {
      this.multiKillTimer -= dt;
      if (this.multiKillTimer <= 0) this.multiKillCount = 0;
    }
    if (this.cloudsMesh) {
      this.cloudsMesh.rotation.y += dt * 0.008;
    }
    if (this.towerBeacon) {
      this.towerBeacon.visible = Math.sin(this.elapsed * 3.8) > -0.2;
    }
    if (this.uavTimeLeft > 0) this.uavTimeLeft = Math.max(0, this.uavTimeLeft - dt);
    if (this.bountyTimer > 0) {
      this.bountyTimer = Math.max(0, this.bountyTimer - dt);
      const bTarget = this.bountyBotId ? this.botById.get(this.bountyBotId) : null;
      if (!bTarget || !bTarget.alive || this.bountyTimer <= 0) {
        this.bountyBotId = null;
        this.bountyTimer = 0;
      }
    }
    if (this.activeEmoteTimer > 0) {
      this.activeEmoteTimer = Math.max(0, this.activeEmoteTimer - dt);
      if (this.activeEmoteTimer <= 0) this.activeEmoteId = -1;
    }
    if (this.streakBanner) {
      this.streakBanner.life -= dt;
      if (this.streakBanner.life <= 0) this.streakBanner = null;
    }

    // CS Buy Phase
    if (this.phase === 'buy') {
      this.firingHeld = false;
      this.csBuyTimer -= dt;
      if (this.csBuyTimer <= 0) {
        this.phase = 'combat';
        this.csRoundTimer = 90;
        audio.matchStart();
        this.streakBanner = {
          text: `ROUND ${this.csRound}`,
          sub: 'ELIMINATE THE ENEMY SQUAD',
          color: '#f5c400',
          life: 2.0,
        };
      }
      this.playerRig.updateAnimation({ dt, time: this.elapsed, speed: 0, aiming: false, hasWeapon: true });
      return;
    }

    // Drop Plane / Skydive / Parachute
    if (this.phase === 'plane' && this.planeRig) {
      this.planeT += dt * 0.068;
      this.planeRig.props.forEach((p) => {
        p.rotation.z += dt * 28;
      });
      const px = THREE.MathUtils.lerp(this.planeStart.x, this.planeEnd.x, this.planeT);
      const pz = THREE.MathUtils.lerp(this.planeStart.y, this.planeEnd.y, this.planeT);
      this.planeRig.group.position.set(px, 62, pz);
      this.px = px;
      this.py = 62;
      this.pz = pz;
      if (this.planeT >= 0.92) {
        this.jumpFromPlane();
      }
      return;
    }

    if (this.phase === 'skydive' || this.phase === 'parachute') {
      this.updateAirDropPlayer(dt);
      this.updateZone(dt);
      if (this.planeRig) {
        this.planeT += dt * 0.068;
        this.planeRig.props.forEach((p) => {
          p.rotation.z += dt * 28;
        });
        const px = THREE.MathUtils.lerp(this.planeStart.x, this.planeEnd.x, Math.min(1.5, this.planeT));
        const pz = THREE.MathUtils.lerp(this.planeStart.y, this.planeEnd.y, Math.min(1.5, this.planeT));
        this.planeRig.group.position.set(px, 62, pz);
      }
      return;
    }

    // Active Combat Update
    if (this.mode.id !== 'training' && !this.isCs) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
    }

    // EP passive regen
    if (this.ep > 0 && this.hp < this.maxHp && !this.playerDownedInCs) {
      const conv = Math.min(this.ep, 2.2 * dt);
      this.ep -= conv;
      this.hp = Math.min(this.maxHp, this.hp + conv);
    }

    if (!this.playerDownedInCs) {
      if (this.activeZiplineIdx >= 0 && this.ziplines[this.activeZiplineIdx]) {
        const z = this.ziplines[this.activeZiplineIdx];
        this.ziplineT += (this.ziplineDir * 19.5 * dt) / Math.max(1, z.len);
        const clampedT = Math.max(0, Math.min(1, this.ziplineT));
        this.px = THREE.MathUtils.lerp(z.ax, z.bx, clampedT);
        this.py = THREE.MathUtils.lerp(z.ay, z.by, clampedT) - 1.55;
        this.pz = THREE.MathUtils.lerp(z.az, z.bz, clampedT);
        this.yaw = Math.atan2((z.bx - z.ax) * this.ziplineDir, (z.bz - z.az) * this.ziplineDir);
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        this.playerRig.root.rotation.y = this.yaw;
        this.playerRig.updateAnimation({
          dt,
          time: this.elapsed,
          speed: 0.25,
          airborne: true,
          onZipline: true,
          aiming: false,
          hasWeapon: false,
          velY: (z.by - z.ay) * this.ziplineDir * 0.25,
          aimPitch: this.pitch,
        });
        if ((this.ziplineDir === 1 && this.ziplineT >= 1) || (this.ziplineDir === -1 && this.ziplineT <= 0)) {
          this.activeZiplineIdx = -1;
          this.pvy = 3.2;
          this.grounded = false;
        }
      } else if (this.activeVehicle) {
        this.updateVehicleDrive(dt);
      } else {
        this.updatePlayerMovement(dt);
        this.updatePlayerCombat(dt);
      }
    }

    if (this.jumpShoesLeft > 0) this.jumpShoesLeft = Math.max(0, this.jumpShoesLeft - dt);
    if (this.speedSurgeLeft > 0) this.speedSurgeLeft = Math.max(0, this.speedSurgeLeft - dt);
    this.updateZone(dt);
    this.updateRedZone(dt);
    this.updateBots(dt);
    this.updateRemoteActors(dt);
    this.updateBullets(dt);
    this.updateThrowables(dt);
    this.updateSmokeClouds(dt);
    this.updateShockwaves(dt);
    this.updateParticles(dt);
    this.updateLoots(dt);
    this.updateLaunchPads(dt);
    this.updateZiplines();
    this.updateSpecialInteractables();
    this.updateMushrooms();
    this.updateCyberMushrooms();
    this.updateSupplyDrones(dt);
    this.updateLandmines(dt);
    this.updateBonfires(dt);
    this.updateVendingProximity();
    this.updateAirdrops(dt);
    this.updateFloatingFeedback(dt);

    // CS Round Reset Timer & Round Rules
    if (this.csResetTimer > 0) {
      this.csResetTimer -= dt;
      if (this.csResetTimer <= 0) {
        this.startNextCsRound();
      }
      return;
    }

    if (this.isCs) {
      this.csRoundTimer = Math.max(0, this.csRoundTimer - dt);
      const aliveEnemies = this.bots.filter((b) => b.alive && b.team === 'enemy').length;
      const aliveAllies = this.bots.filter((b) => b.alive && b.team === 'ally').length + (this.playerDownedInCs ? 0 : 1);

      if (aliveEnemies === 0) {
        this.resolveCsRound(true);
      } else if (aliveAllies === 0) {
        this.resolveCsRound(false);
      } else if (this.csRoundTimer <= 0) {
        // Time expired: team with more survivors wins
        this.resolveCsRound(aliveAllies >= aliveEnemies);
      }
    } else if (this.mode.id !== 'training') {
      const aliveEnemies = this.bots.filter((b) => b.alive && b.team === 'enemy').length;
      if (aliveEnemies === 0 || this.timeLeft <= 0) {
        this.finishMatch(true);
      }
    }
  }

  private resolveCsRound(playerWon: boolean) {
    if (this.csResetTimer > 0 || this.finished) return;
    this.firingHeld = false;
    if (playerWon) {
      this.csPlayerWins++;
      this.csLossStreak = 0;
      this.csCash += 1600;
      this.csRoundResult = 'ROUND WON!';
      audio.victory();
      if (this.csPlayerWins >= this.csRoundsToWin) {
        this.finishMatch(true);
        return;
      }
    } else {
      this.csEnemyWins++;
      this.csLossStreak = Math.min(3, this.csLossStreak + 1);
      const bonus = 1100 + (this.csLossStreak - 1) * 300;
      this.csCash += bonus;
      this.csRoundResult = 'ROUND LOST';
      audio.defeat();
      if (this.csEnemyWins >= this.csRoundsToWin) {
        this.finishMatch(false);
        return;
      }
    }
    this.csResetTimer = 2.6;
  }

  private updateAirDropPlayer(dt: number) {
    // Exact right-handed basis: forward=(sin,0,cos), right=forward×up=(-cos,0,sin)
    let moveX = this.touchMoveX;
    let moveZ = -this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;

    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const rightX = -Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);

    // Skywing (Falco) Pet boosts skydive & parachute speed by +35%
    const dropBoost = this.equippedPet === 'falco' ? 1.35 : 1.0;
    const hSpeed = (this.phase === 'skydive' ? 20 : 12) * dropBoost;
    this.px += (fwdX * moveZ + rightX * moveX) * hSpeed * dt;
    this.pz += (fwdZ * moveZ + rightZ * moveX) * hSpeed * dt;

    const bound = this.arenaHalf - 8;
    this.px = Math.max(-bound, Math.min(bound, this.px));
    this.pz = Math.max(-bound, Math.min(bound, this.pz));

    const vSpeed = (this.phase === 'skydive' ? -15 : -5.8) * dropBoost;
    this.py += vSpeed * dt;
    this.dropSpeed = Math.round(Math.abs(vSpeed) * 3.6);

    const gy = groundHeightAt(this.px, this.pz, this.mapId);
    if (this.phase === 'skydive' && this.py - gy <= 20) {
      this.deployParachute();
    }
    if (this.py <= gy) {
      this.py = gy;
      this.phase = 'combat';
      this.grounded = true;
      if (this.chuteMesh) {
        this.playerRig.root.remove(this.chuteMesh);
        this.chuteMesh = null;
      }
      if (this.planeRig) {
        this.scene.remove(this.planeRig.group);
        this.planeRig = null;
      }
      this.spawnParticles(this.px, gy + 0.15, this.pz, 'dust', 10);
      audio.step();
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.yaw;
    if (this.chuteMesh) {
      this.chuteMesh.rotation.z = Math.sin(this.elapsed * 2.5) * 0.08;
    }
    this.playerRig.updateAnimation({ dt, time: this.elapsed, speed: 0.4, airborne: true, hasWeapon: true });
  }

  private updateVehicleDrive(dt: number) {
    const v = this.activeVehicle!;
    let throttle = -this.touchMoveY;
    let steer = this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const maxSpd = boost ? 26 : 19;
    const accel = boost ? 22 : 14;
    if (throttle !== 0) {
      v.speed = THREE.MathUtils.clamp(v.speed + throttle * accel * dt, -9, maxSpd);
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 2.8, dt);
    }

    if (Math.abs(v.speed) > 0.6) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      // Right steer decreases yaw (clockwise from above)
      v.yaw -= steer * 2.15 * dirSign * Math.min(1, Math.abs(v.speed) / 8) * dt;
    }

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    if (!this.collidesWithWorld(nx, nz, 1.45, v.y)) {
      v.x = nx;
      v.z = nz;
    } else {
      v.speed *= -0.3;
      this.cameraShake = 0.2;
    }

    const b = this.arenaHalf - 4;
    v.x = Math.max(-b, Math.min(b, v.x));
    v.z = Math.max(-b, Math.min(b, v.z));
    v.y = groundHeightAt(v.x, v.z, this.mapId);

    v.rig.group.position.set(v.x, v.y, v.z);
    v.rig.group.rotation.y = v.yaw;
    v.rig.wheels.forEach((w) => {
      w.rotation.x += v.speed * dt * 2.1;
    });

    this.px = v.x;
    this.py = v.y;
    this.pz = v.z;
    this.yaw = v.yaw;

    // Ram enemies for massive impact damage (allies are immune!)
    if (Math.abs(v.speed) > 6.5 && this.csResetTimer <= 0) {
      const isId = this.settings.language === 'id';
      for (const bot of this.bots) {
        if (!bot.alive || bot.team === 'ally') continue;
        if (Math.hypot(bot.x - v.x, bot.z - v.z) < 2.4) {
          this.damageBot(bot, 85, false, isId ? 'TABRAKAN' : 'ROADKILL');
          bot.x += Math.sin(v.yaw) * 4;
          bot.z += Math.cos(v.yaw) * 4;
          this.cameraShake = 0.28;
          audio.armorBreak();
        }
      }
    }
  }

  private updatePlayerMovement(dt: number) {
    let fwdInput = -this.touchMoveY;
    let rightInput = this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwdInput += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwdInput -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rightInput += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rightInput -= 1;

    let moveX = 0;
    let moveZ = 0;

    if (this.sliding) {
      this.slideTimer -= dt;
      const slideSpd = 12.2;
      moveX = this.slideDirX * slideSpd;
      moveZ = this.slideDirZ * slideSpd;
      if (Math.random() < 0.35) this.spawnParticles(this.px, this.py + 0.12, this.pz, 'dust', 1);
      if (this.slideTimer <= 0) this.sliding = false;
    } else {
      const mag = Math.hypot(fwdInput, rightInput);
      if (mag > 0.05) {
        const nf = fwdInput / Math.max(1, mag);
        const nr = rightInput / Math.max(1, mag);
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        // Exact right-handed basis: forward=(sinY,0,cosY), right=forward×up=(-cosY,0,sinY)
        moveX = sinY * nf - cosY * nr;
        moveZ = cosY * nf + sinY * nr;
      }

      const touchAutoSprint = this.settings.autoSprint && this.touchMoveY < -0.82 && Math.abs(this.touchMoveX) < 0.65;
      const wantSprint =
        ((this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) || touchAutoSprint) &&
        fwdInput > 0.2 &&
        !this.ads &&
        !this.crouching &&
        !this.prone;
      this.sprinting = wantSprint;
      if (wantSprint && this.healing && this.healKind !== 'inhaler') {
        this.healing = false;
      }

      const kiraBoost = (this.operator.id === 'kira' && this.skillActiveLeft > 0 ? 1.32 : 1.0) * (this.speedSurgeLeft > 0 ? 1.18 : 1.0);
      const mobMult = (WEAPONS[this.slots[this.activeSlot].weapon].stats.mobility / 100) * 0.18 + 0.88;
      const speed =
        (this.prone
          ? 2.2
          : this.crouching
            ? 4.2
            : this.ads
              ? 4.5
              : this.healing && this.healKind !== 'inhaler'
                ? 3.5
                : wantSprint
                  ? 10.6
                  : 7.4) *
        mobMult *
        kiraBoost;
      moveX *= speed;
      moveZ *= speed;
    }

    const hasInput = Math.hypot(moveX, moveZ) > 0.15;
    const accelRate = this.grounded ? (hasInput ? 19.5 : 16) : hasInput ? 7.8 : 2.8;
    this.pvx = THREE.MathUtils.damp(this.pvx, moveX, accelRate, dt);
    this.pvz = THREE.MathUtils.damp(this.pvz, moveZ, accelRate, dt);

    // Smooth wall-sliding + EXACT destination-checked corner nudge (zero wall clipping!)
    const slideNudge = Math.min(0.28, dt * 7);
    const nextX = this.px + this.pvx * dt;
    if (!this.collidesWithWorld(nextX, this.pz, 0.42, this.py)) {
      this.px = nextX;
    } else if (!this.collidesWithWorld(nextX, this.pz + slideNudge, 0.42, this.py)) {
      this.px = nextX;
      this.pz += slideNudge;
    } else if (!this.collidesWithWorld(nextX, this.pz - slideNudge, 0.42, this.py)) {
      this.px = nextX;
      this.pz -= slideNudge;
    } else {
      this.pvx = 0;
    }

    const nextZ = this.pz + this.pvz * dt;
    if (!this.collidesWithWorld(this.px, nextZ, 0.42, this.py)) {
      this.pz = nextZ;
    } else if (!this.collidesWithWorld(this.px + slideNudge, nextZ, 0.42, this.py)) {
      this.pz = nextZ;
      this.px += slideNudge;
    } else if (!this.collidesWithWorld(this.px - slideNudge, nextZ, 0.42, this.py)) {
      this.pz = nextZ;
      this.px -= slideNudge;
    } else {
      this.pvz = 0;
    }

    const bound = this.arenaHalf - 3;
    if (!Number.isFinite(this.px) || !Number.isFinite(this.pz)) {
      this.px = 0;
      this.pz = 0;
      this.pvx = 0;
      this.pvz = 0;
    }
    this.px = Math.max(-bound, Math.min(bound, this.px));
    this.pz = Math.max(-bound, Math.min(bound, this.pz));

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    const gy = groundHeightAt(this.px, this.pz, this.mapId);
    if (!this.grounded) {
      const fallingVel = this.pvy;
      this.pvy -= 22.5 * dt;
      this.py += this.pvy * dt;
      if (this.py <= gy) {
        this.py = gy;
        this.pvy = 0;
        this.grounded = true;
        if (fallingVel < -3.6) {
          const impact = Math.min(1, (-fallingVel - 3.0) / 11.0);
          this.landImpact = Math.max(this.landImpact, impact);
          this.spawnParticles(this.px, this.py + 0.08, this.pz, 'dust', impact > 0.55 ? 6 : 3);
          audio.step();
        }
        if (this.jumpBufferTimer > 0) {
          this.executePlayerJump();
        }
      }
    } else {
      if (this.py - gy > 0.35) {
        // Stepped off a ledge: give forgiving coyote time
        this.grounded = false;
        this.coyoteTimer = 0.12;
      } else {
        this.py = gy;
        this.coyoteTimer = 0.12;
        if (this.jumpBufferTimer > 0) {
          this.executePlayerJump();
        }
      }
    }

    // Decay transient animation impulses & compute local directional/turn velocities
    if (this.landImpact > 0) this.landImpact = Math.max(0, this.landImpact - dt * 3.8);
    if (this.hurtAnim > 0) this.hurtAnim = Math.max(0, this.hurtAnim - dt * 4.5);
    if (this.throwAnimTimer > 0) this.throwAnimTimer = Math.max(0, this.throwAnimTimer - dt);

    let dYawFrame = this.yaw - this.prevYaw;
    while (dYawFrame > Math.PI) dYawFrame -= Math.PI * 2;
    while (dYawFrame < -Math.PI) dYawFrame += Math.PI * 2;
    this.prevYaw = this.yaw;
    const rawTurnVel = dYawFrame / Math.max(dt, 0.008);
    this.smoothedTurnVel = THREE.MathUtils.damp(this.smoothedTurnVel, THREE.MathUtils.clamp(rawTurnVel, -6.5, 6.5), 14, dt);

    const curSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.grounded && curSpeed > 2.2 && !this.sliding) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.sprinting ? 0.27 : 0.42;
        audio.step();
      }
    }

    // Project world velocity into player's local forward/right basis for authentic strafe & backpedal cycles
    const sinYLocal = Math.sin(this.yaw);
    const cosYLocal = Math.cos(this.yaw);
    const localFwd = (this.pvx * sinYLocal + this.pvz * cosYLocal) / 9.2;
    const localRight = (this.pvx * -cosYLocal + this.pvz * sinYLocal) / 9.2;

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.yaw;
    const activeWpDef = WEAPONS[this.slots[this.activeSlot].weapon];
    if (curSpeed > 1.2 || this.firingHeld || this.reloading || !this.grounded) {
      this.activeEmoteId = -1;
      this.activeEmoteTimer = 0;
    }
    this.playerRig.updateAnimation({
      dt,
      time: this.elapsed,
      speed: curSpeed / 10,
      moveFwd: localFwd,
      moveRight: localRight,
      sprinting: this.sprinting,
      crouching: this.crouching,
      sliding: this.sliding,
      prone: this.prone,
      aiming: this.ads || this.firingHeld,
      airborne: !this.grounded,
      velY: this.pvy,
      turnVel: this.smoothedTurnVel,
      landImpact: this.landImpact,
      recoil: this.recoilAmt,
      reloading: this.reloading,
      reloadProgress: this.reloading ? Math.min(1, 1 - this.reloadTimer / (activeWpDef.reloadMs / 1000)) : 0,
      healing: this.healing,
      throwing: this.throwAnimTimer > 0,
      hurtFlash: this.hurtAnim,
      emoteId: this.activeEmoteId,
      emoteTime: this.activeEmoteId >= 0 ? Math.max(0, 2.8 - this.activeEmoteTimer) : 0,
      emoteDuration: 2.8,
      lobbyPose: false,
      hasWeapon: true,
      aimPitch: this.pitch,
    });

    // Nearby vehicle prompt
    this.nearbyVehicle = null;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      if (Math.hypot(v.x - this.px, v.z - this.pz) < 3.6) {
        this.nearbyVehicle = v;
        break;
      }
    }
  }

  private updatePlayerCombat(dt: number) {
    if (this.fireTimer > 0) this.fireTimer -= dt;
    this.recoilAmt = THREE.MathUtils.damp(this.recoilAmt, 0, 12, dt);
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 10, dt);
    this.damageFlash = THREE.MathUtils.damp(this.damageFlash, 0, 5, dt);

    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.hitmarker = 'none';
    }

    if (this.muzzleLightLife > 0) {
      this.muzzleLightLife -= dt;
      this.muzzleLight.intensity = Math.max(0, this.muzzleLightLife * 60);
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const slot = this.slots[this.activeSlot];
        const maxMag = this.effectiveMagSize(slot);
        const needed = maxMag - slot.ammo;
        if (this.mode.id === 'training') {
          slot.ammo = maxMag;
        } else {
          const load = Math.min(needed, slot.reserve);
          slot.ammo += load;
          slot.reserve -= load;
        }
        this.reloading = false;
      }
    }

    if (this.healing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healing = false;
        if (this.healKind === 'medkit' && this.medkits > 0) {
          this.medkits--;
          const medBonus = this.equippedPet === 'fox' ? 25 : 0;
          this.hp = Math.min(this.maxHp, this.hp + 75 + medBonus);
          if (this.equippedPet === 'ottero') this.ep = Math.min(this.maxEp, this.ep + 25);
        } else if (this.healKind === 'inhaler' && this.inhalers > 0) {
          this.inhalers--;
          this.hp = Math.min(this.maxHp, this.hp + 25);
          this.ep = Math.min(this.maxEp, this.ep + 45 + (this.equippedPet === 'ottero' ? 25 : 0));
        } else if (this.healKind === 'repair' && this.repairKits > 0) {
          this.repairKits--;
          this.armor = Math.min(this.maxArmor, this.armor + 60);
        }
        audio.heal();
      }
    }

    if (this.firingHeld && !this.reloading && this.fireTimer <= 0) {
      const slot = this.slots[this.activeSlot];
      if (slot.ammo <= 0) {
        this.startReload();
      } else {
        this.firePlayerWeapon();
      }
    }

    // 100% WYSIWYG Center-Crosshair Raycast (works honestly in ALL aim modes including Full Ctrl)
    this.dragUpVel = Math.max(0, this.dragUpVel - dt * 2.6);
    const activeDef = WEAPONS[this.slots[this.activeSlot].weapon];
    const prec = this.getAimPrecision();
    const canAimCheck = !this.activeVehicle && !this.finished && this.phase === 'combat';

    if (canAimCheck) {
      const centerHit = this.raycastCenter(activeDef.range);
      this.aimLocked = centerHit.hasTarget;
      this.aimLockHead = centerHit.hasTarget && centerHit.isHead;

      // Gentle Free Fire Sticky Auto-Aim (line-of-sight verified, tight cone, never locks through walls)
      const magnetOn = prec === 'default' || (prec === 'scope' && this.ads);
      if (magnetOn) {
        const useHead = this.dragUpVel > 0.25 && (this.firingHeld || this.ads);
        const targetYOff = useHead ? 1.67 : 1.28;
        const minDot = this.ads ? 0.985 : 0.988;
        const lock = this.findAimAssistTarget(activeDef.range, minDot, targetYOff);
        if (lock) {
          const pullStrength = this.firingHeld ? 7.5 : this.ads ? 5.8 : 2.1;
          const ang = this.computeAimAnglesToPoint(lock.tx, lock.ty, lock.tz);
          let dYaw = ang.yaw - this.yaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          this.yaw += dYaw * Math.min(1, pullStrength * dt);
          this.pitch = THREE.MathUtils.clamp(
            this.pitch + (ang.pitch - this.pitch) * Math.min(1, pullStrength * 0.9 * dt),
            -0.58,
            0.72,
          );
        }
      }
    } else {
      this.aimLocked = false;
      this.aimLockHead = false;
    }
  }

  private firePlayerWeapon() {
    const slot = this.slots[this.activeSlot];
    const def = WEAPONS[slot.weapon];
    const chipLv = slot.chipLv || 0;
    const chipRateMult = 1 - chipLv * 0.07; // faster fire rate per Upgrade Chip level
    slot.ammo--;
    this.fireTimer = (def.fireRateMs / 1000) * chipRateMult;

    const compMult = slot.attachments.muzzle === 'compensator' ? 0.62 : 1.0;
    const gripMult = slot.attachments.grip === 'foregrip' ? 0.72 : slot.attachments.grip === 'angled' ? 0.85 : 1.0;
    const silenced = slot.attachments.muzzle === 'silencer';

    // 100% True Crosshair Raycast BEFORE applying recoil kick so the fired shot goes EXACTLY where the crosshair was
    const centerHit = this.raycastCenter(def.range);
    let aimX = centerHit.x;
    let aimY = centerHit.y;
    let aimZ = centerHit.z;

    // Gentle bullet magnetism only when crosshair is nearly on a visible target in assist modes
    const prec = this.getAimPrecision();
    const assistActive = prec === 'default' || (prec === 'scope' && this.ads);
    if (assistActive && !centerHit.bot) {
      const targetYOff = this.dragUpVel > 0.25 ? 1.67 : 1.28;
      const lock = this.findAimAssistTarget(def.range, this.ads ? 0.992 : 0.99, targetYOff);
      if (lock) {
        aimX = lock.tx;
        aimY = lock.ty;
        aimZ = lock.tz;
      }
    }

    this.recoilAmt = Math.min(1, this.recoilAmt + def.recoilKick * 24 * compMult);
    this.cameraShake = Math.min(0.32, this.cameraShake + def.recoilKick * 3.6 * compMult);
    this.pitch = Math.max(-0.58, this.pitch - def.recoilKick * 0.32 * compMult);
    audio.gunShot(def.soundFreq, def.category === 'shotgun', def.category === 'sniper', 0.25, silenced);

    const origin = this.playerRig.getMuzzleWorldPos(_v1);
    if (origin.lengthSq() < 0.01) {
      origin.set(this.px, this.py + 1.45, this.pz);
    }

    this.muzzleLight.position.copy(origin);
    this.muzzleLightLife = 0.055;

    // Close-range parallax guard: when target is within 4m or weapon muzzle is clipped inside cover,
    // fire from the exact camera-pivot forward point so bullets never shoot past a close enemy.
    const camDistToTarget = centerHit.dist;
    const muzzleDistToTarget = Math.hypot(aimX - origin.x, aimY - origin.y, aimZ - origin.z);
    let fireOriginX = origin.x;
    let fireOriginY = origin.y;
    let fireOriginZ = origin.z;
    if (camDistToTarget < 4.5 || muzzleDistToTarget < 1.2 || !this.hasLineOfSight(origin.x, origin.y, origin.z, aimX, aimY, aimZ)) {
      const camDir = _v2.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      fireOriginX = this.camera.position.x + camDir.x * 1.2;
      fireOriginY = this.camera.position.y + camDir.y * 1.2;
      fireOriginZ = this.camera.position.z + camDir.z * 1.2;
    }

    const baseDirX = aimX - fireOriginX;
    const baseDirY = aimY - fireOriginY;
    const baseDirZ = aimZ - fireOriginZ;
    const len = Math.max(Math.hypot(baseDirX, baseDirY, baseDirZ), 0.001);

    const stanceMult = this.prone ? 0.55 : this.crouching ? 0.78 : 1.0;
    // Pinpoint accuracy when ADS or locked cleanly on target (no unfair RNG misses!)
    const lockPrecisionMult = centerHit.bot ? (this.ads ? 0.12 : 0.28) : this.ads ? 0.42 : 0.72;
    const spread = (this.ads ? def.adsSpread : def.spread) * gripMult * stanceMult * lockPrecisionMult;

    for (let i = 0; i < def.pellets; i++) {
      const sx = baseDirX / len + (Math.random() - 0.5) * spread * 2;
      const sy = baseDirY / len + (Math.random() - 0.5) * spread * 2;
      const sz = baseDirZ / len + (Math.random() - 0.5) * spread * 2;
      const sl = Math.max(Math.hypot(sx, sy, sz), 0.001);

      const vx = (sx / sl) * def.bulletSpeed;
      const vy = (sy / sl) * def.bulletSpeed;
      const vz = (sz / sl) * def.bulletSpeed;

      const mesh = this.playerBulletPool.pop() || new THREE.Mesh(this.bulletGeo, this.bulletPlayerMat);
      mesh.visible = true;
      if (!mesh.parent) this.scene.add(mesh);
      mesh.position.set(fireOriginX, fireOriginY, fireOriginZ);
      mesh.lookAt(fireOriginX + vx, fireOriginY + vy, fireOriginZ + vz);

      this.bullets.push({
        mesh,
        x: fireOriginX,
        y: fireOriginY,
        z: fireOriginZ,
        vx,
        vy,
        vz,
        damage: Math.round(def.damage * (1 + chipLv * 0.1)),
        headshotMult: def.headshotMult,
        falloffStart: def.falloffStart,
        minDamageRatio: def.minDamageRatio,
        armorPen: def.armorPen || 0,
        dist: 0,
        maxRange: def.range,
        isPlayer: true,
        ownerId: 'player',
        ownerName: this.playerNickname,
        ownerTeam: 'player',
        weaponName: def.name,
      });
    }

    // Broadcast shot tracer to real multiplayer teammates/opponents (throttled ~10Hz)
    if (this.onLocalCombatEvent && this.elapsed - this.lastFireEvtTime >= 0.095) {
      this.lastFireEvtTime = this.elapsed;
      this.onLocalCombatEvent({
        senderName: this.playerNickname,
        kind: 'fire',
        x: fireOriginX,
        y: fireOriginY,
        z: fireOriginZ,
        tx: aimX,
        ty: aimY,
        tz: aimZ,
        weapon: def.name,
      });
    }

    if (slot.ammo === 0 && slot.reserve > 0) {
      this.startReload();
    }
  }

  private updateZone(dt: number) {
    if (this.mode.id === 'training') return;

    this.zonePhaseTimer -= dt;
    if (!this.zoneShrinking) {
      if (this.zonePhaseTimer <= 0) {
        const p = ZONE_PHASES[Math.min(this.zonePhaseIdx, ZONE_PHASES.length - 1)];
        this.zoneShrinking = true;
        this.zonePhaseTimer = p.shrink;
        this.zoneStartX = this.zoneX;
        this.zoneStartZ = this.zoneZ;
        this.zoneStartR = this.zoneRadius;
        audio.zoneWarning();
        this.addKillFeed('ZONA', `Zona ${this.zonePhaseIdx + 1} mulai mengecil!`, 'SAFE ZONE', false, true);
      }
    } else {
      const p = ZONE_PHASES[Math.min(this.zonePhaseIdx, ZONE_PHASES.length - 1)];
      const t = 1 - Math.max(0, this.zonePhaseTimer / p.shrink);
      this.zoneX = THREE.MathUtils.lerp(this.zoneStartX, this.zoneTargetX, t);
      this.zoneZ = THREE.MathUtils.lerp(this.zoneStartZ, this.zoneTargetZ, t);
      this.zoneRadius = THREE.MathUtils.lerp(this.zoneStartR, this.zoneTargetRadius, t);

      if (this.zonePhaseTimer <= 0) {
        this.zonePhaseIdx = Math.min(ZONE_PHASES.length - 1, this.zonePhaseIdx + 1);
        this.initNextZoneTarget();
      }
    }

    this.zoneMesh.position.set(this.zoneX, 38, this.zoneZ);
    this.zoneMesh.scale.set(Math.max(1, this.zoneRadius), 1, Math.max(1, this.zoneRadius));
    if (this.targetZoneRingMesh) {
      this.targetZoneRingMesh.visible = true;
      this.targetZoneRingMesh.position.set(this.zoneTargetX, groundHeightAt(this.zoneTargetX, this.zoneTargetZ, this.mapId) + 0.9, this.zoneTargetZ);
      this.targetZoneRingMesh.scale.set(Math.max(1, this.zoneTargetRadius), 1, Math.max(1, this.zoneTargetRadius));
    }

    const dist = Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ);
    if (dist > this.zoneRadius && this.phase === 'combat') {
      this.zoneTickTimer -= dt;
      if (this.zoneTickTimer <= 0) {
        this.zoneTickTimer = 0.85;
        this.damagePlayer(this.zoneDamageDps * 0.85, undefined);
      }
    }
  }

  private collidesWithWorld(x: number, z: number, radius: number, footY: number): boolean {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (footY > c.height - 0.15) continue;
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private isLineBlockedBySmoke(ax: number, az: number, bx: number, bz: number): boolean {
    for (const s of this.smokeClouds) {
      const dx = bx - ax;
      const dz = bz - az;
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 0.01) continue;
      const t = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.z - az) * dz) / lenSq));
      const cx = ax + t * dx;
      const cz = az + t * dz;
      if (Math.hypot(cx - s.x, cz - s.z) < s.radius) return true;
    }
    return false;
  }

  private botDeployGloo(bot: BotActor, faceYaw: number) {
    if (bot.glooWalls <= 0 || bot.glooCooldown > 0 || this.gloos.length >= 26) return;
    const dist = 2.85;
    let x = bot.x + Math.sin(faceYaw) * dist;
    let z = bot.z + Math.cos(faceYaw) * dist;
    if (this.collidesWithWorld(x, z, 0.35, bot.y)) {
      const tx = bot.x + Math.sin(faceYaw) * 2.0;
      const tz = bot.z + Math.cos(faceYaw) * 2.0;
      if (this.collidesWithWorld(tx, tz, 0.35, bot.y)) return;
      x = tx;
      z = tz;
    }
    const gy = groundHeightAt(x, z, this.mapId);
    const mesh = new THREE.Mesh(this.glooGeo, this.glooMat);
    mesh.position.set(x, gy + 1.28, z);
    mesh.rotation.y = faceYaw;
    this.scene.add(mesh);

    const hw = Math.abs(Math.cos(faceYaw)) * 2.2 + Math.abs(Math.sin(faceYaw)) * 0.45;
    const hd = Math.abs(Math.sin(faceYaw)) * 2.2 + Math.abs(Math.cos(faceYaw)) * 0.45;
    const collider: Collider = {
      minX: x - hw,
      maxX: x + hw,
      minZ: z - hd,
      maxZ: z + hd,
      height: gy + 2.6,
      isGloo: true,
    };
    const gloo: GlooWall = { mesh, x, y: gy, z, yaw: faceYaw, hp: 180, maxHp: 180, collider };
    collider.glooRef = gloo;
    this.gloos.push(gloo);
    this.colliders.push(collider);
    bot.glooWalls--;
    bot.glooCooldown = 5.5 + Math.random() * 2.5;
    this.spawnParticles(x, gy + 1.2, z, 'gloo', 10);
    if (Math.hypot(bot.x - this.px, bot.z - this.pz) < 42) {
      audio.glooWall();
    }
  }

  private botThrowGrenade(bot: BotActor, kind: 'frag' | 'smoke', targetX: number, targetZ: number) {
    if (kind === 'frag' && bot.frags <= 0) return;
    if (kind === 'smoke' && bot.smokes <= 0) return;
    if (bot.grenadeCooldown > 0) return;

    const dx = targetX - bot.x + (Math.random() - 0.5) * (kind === 'frag' ? 2.4 : 1.0);
    const dz = targetZ - bot.z + (Math.random() - 0.5) * (kind === 'frag' ? 2.4 : 1.0);
    const dist = Math.hypot(dx, dz);
    const flight = kind === 'smoke' ? 0.55 : Math.max(0.75, Math.min(1.55, dist / 18));
    const vx = dist > 0.2 ? dx / flight : 0;
    const vz = dist > 0.2 ? dz / flight : 0;
    const vy = kind === 'smoke' ? 4.8 : 0.5 * 22 * flight - 0.2;

    const mesh = new THREE.Mesh(this.grenadeGeo, kind === 'frag' ? this.fragMat : this.smokeCanMat);
    mesh.position.set(bot.x, bot.y + 1.55, bot.z);
    this.scene.add(mesh);

    this.throwables.push({
      mesh,
      kind,
      x: mesh.position.x,
      y: mesh.position.y,
      z: mesh.position.z,
      vx,
      vy,
      vz,
      fuse: kind === 'frag' ? 2.35 : 0.85,
      ownerId: bot.id,
      isPlayer: false,
      damageMult: 0.62,
    });

    if (kind === 'frag') bot.frags--;
    else bot.smokes--;
    bot.grenadeCooldown = kind === 'frag' ? 9.5 + Math.random() * 4.5 : 11 + Math.random() * 4;
    if (Math.hypot(bot.x - this.px, bot.z - this.pz) < 40) {
      audio.click(kind === 'frag' ? 620 : 880);
    }
  }

  private angleLerp(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }

  private updateBots(dt: number) {
    for (const bot of this.bots) {
      if (!bot.alive) {
        if (this.mode.id === 'training') {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            const pt = this.findSafeSpot(16, this.arenaHalf * 0.6);
            bot.x = pt.x;
            bot.z = pt.z;
            bot.y = groundHeightAt(pt.x, pt.z, this.mapId);
            bot.vy = 0;
            bot.grounded = true;
            bot.hp = bot.maxHp;
            bot.glooWalls = 1;
            bot.healTimer = 0;
            bot.crouching = false;
            bot.alive = true;
            bot.rig.root.visible = true;
          }
        }
        continue;
      }

      if (this.phase === 'buy' || this.csResetTimer > 0) continue;

      const prevBotYaw = bot.yaw;
      if (bot.glooCooldown > 0) bot.glooCooldown -= dt;
      if (bot.grenadeCooldown > 0) bot.grenadeCooldown -= dt;
      if (bot.jumpCooldown > 0) bot.jumpCooldown -= dt;
      if (bot.burstCooldown > 0) bot.burstCooldown -= dt;

      if (bot.hitFlash > 0) {
        bot.hitFlash = Math.max(0, bot.hitFlash - dt);
        const fl = 1 + (bot.hitFlash / 0.25) * 0.075;
        bot.rig.root.scale.set(fl, 1 - (fl - 1) * 0.45, fl);
      } else if (bot.rig.root.scale.x !== 1) {
        bot.rig.root.scale.set(1, 1, 1);
      }

      // Zone damage for bots (scaled for 180-200 HP)
      if (this.mode.id !== 'training' && Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ) > this.zoneRadius) {
        bot.hp -= this.zoneDamageDps * 0.72 * dt;
        if (bot.hp <= 0) {
          this.killBot(bot, 'STORM', 'ZONE', false, false);
          continue;
        }
      }

      // Staggered target scanning (~85% CPU savings with 50 bots!)
      const isAlly = bot.team === 'ally';
      if (bot.targetScanTimer > 0) bot.targetScanTimer -= dt;
      let targetX = this.px;
      let targetZ = this.pz;
      let targetDist = !isAlly && !this.playerDownedInCs && this.phase === 'combat'
        ? Math.hypot(this.px - bot.x, this.pz - bot.z)
        : 9999;
      let targetIsPlayer = !isAlly && !this.playerDownedInCs && this.phase === 'combat';
      let targetBot: BotActor | null = null;

      if (this.mode.id !== 'training') {
        if (bot.targetScanTimer <= 0) {
          bot.targetScanTimer = 0.28 + Math.random() * 0.22;
          bot.cachedTargetId = null;
          bot.cachedTargetIsPlayer = targetIsPlayer;
          let bestDist = targetDist * (isAlly ? 1.0 : 0.92);
          for (let oi = 0; oi < this.bots.length; oi++) {
            const other = this.bots[oi];
            if (!other.alive || other === bot) continue;
            if (this.isCs && other.team === bot.team) continue;
            const d = Math.hypot(other.x - bot.x, other.z - bot.z);
            if (d < bestDist) {
              bestDist = d;
              targetBot = other;
              bot.cachedTargetId = other.id;
              bot.cachedTargetIsPlayer = false;
            }
          }
        } else if (bot.cachedTargetId) {
          const cached = this.botById.get(bot.cachedTargetId);
          if (cached && cached.alive && !(this.isCs && cached.team === bot.team)) {
            targetBot = cached;
          } else {
            bot.cachedTargetId = null;
            bot.targetScanTimer = 0;
          }
        }

        if (targetBot) {
          targetDist = Math.hypot(targetBot.x - bot.x, targetBot.z - bot.z);
          targetX = targetBot.x;
          targetZ = targetBot.z;
          targetIsPlayer = false;
        }
      }

      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeTimer = 1.15 + Math.random() * 1.9;
        bot.strafeDir = Math.random() > 0.5 ? 1 : -1;
      }

      if (bot.unstuckTimer > 0) bot.unstuckTimer -= dt;

      const distFromPlayer = Math.hypot(bot.x - this.px, bot.z - this.pz);
      const distFromZone = Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ);
      const hasTarget = targetDist < 9000;
      const blockedBySmoke = hasTarget && targetDist < 54 && this.isLineBlockedBySmoke(bot.x, bot.z, targetX, targetZ);
      const losRange = distFromPlayer > 110 ? 34 : 52;
      const hasLos = hasTarget && targetDist < losRange && !blockedBySmoke
        ? this.hasLineOfSight(bot.x, bot.y + 1.4, bot.z, targetX, (targetIsPlayer ? this.py : targetBot ? targetBot.y : bot.y) + 1.3, targetZ)
        : false;
      const recentlyHit = this.elapsed - bot.lastHitTime < 1.35;
      const toAng = hasTarget ? Math.atan2(targetX - bot.x, targetZ - bot.z) : bot.yaw;
      const threatAng = recentlyHit ? Math.atan2(bot.lastThreatX - bot.x, bot.lastThreatZ - bot.z) : toAng;

      // Instant defensive Gloo Wall reaction like a skilled Free Fire player
      if (
        this.mode.id !== 'training' &&
        recentlyHit &&
        bot.hp < bot.maxHp * 0.72 &&
        bot.glooWalls > 0 &&
        bot.glooCooldown <= 0 &&
        (bot.hp < bot.maxHp * 0.45 || Math.random() < 0.045)
      ) {
        this.botDeployGloo(bot, threatAng);
      }

      let desiredVx = 0;
      let desiredVz = 0;
      let sprinting = false;
      bot.crouching = false;

      // Priority 1: Rotate safely into zone
      if (this.mode.id !== 'training' && distFromZone > this.zoneRadius * 0.85) {
        bot.aiState = 'zone';
        bot.healTimer = 0;
        const ang = Math.atan2(this.zoneTargetX - bot.x, this.zoneTargetZ - bot.z);
        desiredVx = Math.sin(ang) * 6.6;
        desiredVz = Math.cos(ang) * 6.6;
        bot.yaw = this.angleLerp(bot.yaw, ang, dt * 8);
        sprinting = true;
      }
      // Priority 2: Low HP -> Deploy smoke / Gloo & pop Medkit behind cover
      else if (bot.medkits > 0 && (bot.healTimer > 0 || (bot.hp < bot.maxHp * 0.42 && !recentlyHit) || (bot.hp < bot.maxHp * 0.34 && bot.glooWalls === 0))) {
        bot.aiState = 'heal';
        bot.crouching = true;
        if (bot.healTimer <= 0) {
          if (hasTarget && targetDist < 34 && bot.glooWalls > 0 && bot.glooCooldown <= 0) {
            this.botDeployGloo(bot, threatAng);
          } else if (hasTarget && targetDist < 28 && bot.smokes > 0 && bot.grenadeCooldown <= 0) {
            this.botThrowGrenade(bot, 'smoke', bot.x, bot.z);
          }
          bot.healTimer = 2.6;
        }
        bot.healTimer -= dt;
        desiredVx = -Math.sin(threatAng) * 1.9;
        desiredVz = -Math.cos(threatAng) * 1.9;
        bot.yaw = this.angleLerp(bot.yaw, threatAng, dt * 6);
        if (distFromPlayer < 55 && Math.random() < 0.14) this.spawnParticles(bot.x, bot.y + 1.0, bot.z, 'gloo', 1);
        if (bot.healTimer <= 0) {
          bot.medkits--;
          bot.hp = Math.min(bot.maxHp, bot.hp + 95);
          bot.healTimer = 0;
          bot.aiState = 'engage';
        }
      }
      // Priority 3: Active engagement / tactical grenade / flanking
      else if (hasTarget && targetDist < 52 && !blockedBySmoke) {
        bot.yaw = this.angleLerp(bot.yaw, toAng, dt * 9.5);
        const strafeAng = toAng + (Math.PI / 2) * bot.strafeDir;

        if (
          this.mode.id !== 'training' &&
          !hasLos &&
          targetDist > 9 &&
          targetDist < 34 &&
          bot.frags > 0 &&
          bot.grenadeCooldown <= 0 &&
          Math.random() < 0.03
        ) {
          this.botThrowGrenade(bot, 'frag', targetX, targetZ);
        }

        if (!hasLos) {
          bot.aiState = 'flank';
          desiredVx = Math.sin(strafeAng) * 5.2 + Math.sin(toAng) * 2.2;
          desiredVz = Math.cos(strafeAng) * 5.2 + Math.cos(toAng) * 2.2;
          sprinting = true;
        } else if (bot.hp < bot.maxHp * 0.45 && recentlyHit) {
          bot.aiState = 'retreat';
          desiredVx = -Math.sin(toAng) * 3.8 + Math.sin(strafeAng) * 3.2;
          desiredVz = -Math.cos(toAng) * 3.8 + Math.cos(strafeAng) * 3.2;
        } else {
          bot.aiState = 'engage';
          if (targetDist > 26) {
            bot.crouching = Math.sin(this.elapsed * 1.9 + bot.x) > 0.35;
            desiredVx = Math.sin(toAng) * (bot.crouching ? 1.8 : 4.1) + Math.sin(strafeAng) * 2.4;
            desiredVz = Math.cos(toAng) * (bot.crouching ? 1.8 : 4.1) + Math.cos(strafeAng) * 2.4;
          } else if (targetDist < 9.5) {
            desiredVx = -Math.sin(toAng) * 2.4 + Math.sin(strafeAng) * 4.4;
            desiredVz = -Math.cos(toAng) * 2.4 + Math.cos(strafeAng) * 4.4;
            if (bot.grounded && bot.jumpCooldown <= 0 && Math.random() < 0.045) {
              bot.vy = 7.4;
              bot.grounded = false;
              bot.jumpCooldown = 2.6 + Math.random() * 2.4;
            }
          } else {
            desiredVx = Math.sin(strafeAng) * 3.8 + Math.sin(toAng) * 0.8;
            desiredVz = Math.cos(strafeAng) * 3.8 + Math.cos(toAng) * 0.8;
          }
        }

        // Realistic burst-fire shooting (3–5 rounds with human pause)
        if (hasLos) {
          bot.fireCooldown -= dt;
          if (bot.fireCooldown <= 0 && bot.burstCooldown <= 0) {
            const wDef = WEAPONS[bot.weapon];
            if (bot.burstLeft <= 0) {
              bot.burstLeft = wDef.category === 'shotgun' || wDef.category === 'sniper' ? 1 : 3 + Math.floor(Math.random() * 3);
            }
            bot.burstLeft--;
            bot.fireCooldown = Math.max(0.11, wDef.fireRateMs / 1000 * 1.45);
            if (bot.burstLeft <= 0) {
              bot.burstCooldown = (targetIsPlayer ? 0.58 : 0.78) + Math.random() * 0.55;
            }
            bot.lastFiredTime = this.elapsed;

            const distFactor = Math.min(1, targetDist / 42);
            const spread = (targetIsPlayer ? 0.072 : 0.115) + distFactor * 0.048;
            const aimX = Math.sin(toAng) + (Math.random() - 0.5) * spread;
            const aimZ = Math.cos(toAng) + (Math.random() - 0.5) * spread;
            const al = Math.max(Math.hypot(aimX, aimZ), 0.001);

            const bullet = this.enemyBulletPool.pop() || new THREE.Mesh(this.bulletGeo, this.bulletEnemyMat);
            bullet.visible = true;
            if (!bullet.parent) this.scene.add(bullet);
            const muzzleY = bot.y + (bot.crouching ? 1.05 : 1.4);
            bullet.position.set(bot.x, muzzleY, bot.z);
            const bvx = (aimX / al) * 108;
            const bvy = (Math.random() - 0.5) * 1.4;
            const bvz = (aimZ / al) * 108;
            bullet.lookAt(bot.x + bvx, muzzleY + bvy, bot.z + bvz);

            this.bullets.push({
              mesh: bullet,
              x: bot.x,
              y: muzzleY,
              z: bot.z,
              vx: bvx,
              vy: bvy,
              vz: bvz,
              damage: Math.max(7, Math.round(wDef.damage * 0.36)),
              headshotMult: 1.35,
              falloffStart: wDef.falloffStart,
              minDamageRatio: wDef.minDamageRatio,
              armorPen: (wDef.armorPen || 0) * 0.7,
              dist: 0,
              maxRange: Math.min(92, wDef.range),
              isPlayer: false,
              ownerId: bot.id,
              ownerName: bot.name,
              ownerTeam: bot.team,
              weaponName: wDef.name,
            });

            if (distFromPlayer < 58) {
              audio.gunShot(wDef.soundFreq, wDef.category === 'shotgun', wDef.category === 'sniper', Math.max(0.03, 0.14 * (1 - distFromPlayer / 64)));
            }
          }
        }
      }
      // Priority 4: Smart patrol centered cleanly inside safe zone
      else {
        bot.aiState = 'patrol';
        const pd = Math.hypot(bot.targetX - bot.x, bot.targetZ - bot.z);
        if (pd < 5 || bot.stuckTimer > 1.1) {
          const zR = Math.max(12, this.zoneRadius * 0.76);
          const angP = Math.random() * Math.PI * 2;
          const distP = Math.random() * zR;
          const pb = this.arenaHalf - 8;
          bot.targetX = Math.max(-pb, Math.min(pb, this.zoneX + Math.cos(angP) * distP));
          bot.targetZ = Math.max(-pb, Math.min(pb, this.zoneZ + Math.sin(angP) * distP));
          bot.stuckTimer = 0;
        }
        const ang = Math.atan2(bot.targetX - bot.x, bot.targetZ - bot.z);
        bot.yaw = this.angleLerp(bot.yaw, ang, dt * 6);
        desiredVx = Math.sin(ang) * 5.2;
        desiredVz = Math.cos(ang) * 5.2;
        sprinting = pd > 16;
      }

      // Universal unstuck tangent detour override (works in ALL AI states!)
      if (bot.unstuckTimer > 0) {
        const dAng = bot.yaw + bot.unstuckYawOffset;
        desiredVx = Math.sin(dAng) * 5.6;
        desiredVz = Math.cos(dAng) * 5.6;
        sprinting = true;
      }

      bot.vx = THREE.MathUtils.damp(bot.vx, desiredVx, 9.5, dt);
      bot.vz = THREE.MathUtils.damp(bot.vz, desiredVz, 9.5, dt);
      const slideNudge = Math.min(0.24, dt * 5.5);
      const nx = bot.x + bot.vx * dt;
      const nz = bot.z + bot.vz * dt;
      let moved = false;
      if (!this.collidesWithWorld(nx, bot.z, 0.45, bot.y)) {
        bot.x = nx;
        moved = true;
      } else {
        const nudgeZ = bot.z + slideNudge * bot.strafeDir;
        if (!this.collidesWithWorld(nx, nudgeZ, 0.45, bot.y)) {
          bot.x = nx;
          bot.z = nudgeZ;
          moved = true;
        } else {
          bot.strafeDir *= -1;
        }
      }
      if (!this.collidesWithWorld(bot.x, nz, 0.45, bot.y)) {
        bot.z = nz;
        moved = true;
      } else {
        const nudgeX = bot.x + slideNudge * bot.strafeDir;
        if (!this.collidesWithWorld(nudgeX, nz, 0.45, bot.y)) {
          bot.x = nudgeX;
          bot.z = nz;
          moved = true;
        } else {
          bot.strafeDir *= -1;
        }
      }
      if (!moved && Math.hypot(desiredVx, desiredVz) > 2) {
        bot.stuckTimer += dt;
        if (bot.stuckTimer > 0.72 && bot.unstuckTimer <= 0) {
          bot.unstuckYawOffset = (Math.random() > 0.5 ? 1 : -1) * (Math.PI * 0.65);
          bot.unstuckTimer = 0.85;
          bot.strafeDir *= -1;
          if (bot.grounded && bot.jumpCooldown <= 0) {
            bot.vy = 6.8;
            bot.grounded = false;
            bot.jumpCooldown = 2.0;
          }
        }
      } else {
        bot.stuckTimer = Math.max(0, bot.stuckTimer - dt * 0.6);
      }

      const b = this.arenaHalf - 4;
      if (!Number.isFinite(bot.x) || !Number.isFinite(bot.z)) {
        bot.x = this.zoneX;
        bot.z = this.zoneZ;
        bot.vx = 0;
        bot.vz = 0;
      }
      bot.x = Math.max(-b, Math.min(b, bot.x));
      bot.z = Math.max(-b, Math.min(b, bot.z));

      const gy = groundHeightAt(bot.x, bot.z, this.mapId);
      if (!bot.grounded) {
        bot.vy -= 21 * dt;
        bot.y += bot.vy * dt;
        if (bot.y <= gy) {
          bot.y = gy;
          bot.vy = 0;
          bot.grounded = true;
        }
      } else {
        bot.y = gy;
      }

      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;
      // Aggressive distance-based animation LOD keeps 50-bot BR silky smooth
      const distSq = (bot.x - this.px) ** 2 + (bot.z - this.pz) ** 2;
      const tick = this.botAnimTick++;
      const doAnim =
        distSq < 1800
          ? true
          : distSq < 4900
            ? (tick & 3) === 0
            : distSq < 13200
              ? tick % 8 === 0
              : false;
      if (doAnim) {
        const bSin = Math.sin(bot.yaw);
        const bCos = Math.cos(bot.yaw);
        const bFwd = (bot.vx * bSin + bot.vz * bCos) / 7.5;
        const bRight = (bot.vx * -bCos + bot.vz * bSin) / 7.5;
        let bDy = bot.yaw - prevBotYaw;
        while (bDy > Math.PI) bDy -= Math.PI * 2;
        while (bDy < -Math.PI) bDy += Math.PI * 2;
        const bTurnVel = THREE.MathUtils.clamp(bDy / Math.max(dt, 0.008), -5, 5);
        bot.rig.updateAnimation({
          dt: distSq < 1800 ? dt : distSq < 4900 ? dt * 3 : dt * 6,
          time: this.elapsed,
          speed: Math.hypot(bot.vx, bot.vz) / 8,
          moveFwd: bFwd,
          moveRight: bRight,
          velY: bot.vy,
          turnVel: bTurnVel,
          hurtFlash: bot.hitFlash > 0 ? Math.min(1, bot.hitFlash * 4) : 0,
          sprinting,
          crouching: bot.crouching,
          aiming: hasLos && targetDist < 42,
          airborne: !bot.grounded,
          healing: bot.healTimer > 0,
          hasWeapon: true,
        });
      }

      if (targetBot && targetBot.hp <= 0) continue;
    }
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const prevX = b.x;
      const prevY = b.y;
      const prevZ = b.z;
      const stepX = b.vx * dt;
      const stepY = b.vy * dt;
      const stepZ = b.vz * dt;
      b.x += stepX;
      b.y += stepY;
      b.z += stepZ;
      b.dist += Math.hypot(stepX, stepY, stepZ);

      // Swept segment collision: find the EARLIEST hit in [0, 1] so high-velocity bullets NEVER tunnel
      let bestT = 2;
      let hitKind: 'none' | 'wall' | 'barrel' | 'bot' | 'vehicle' | 'player' = 'none';
      let hitColliderIdx = -1;
      let hitBarrel: BarrelObj | null = null;
      let hitBot: BotActor | null = null;
      let hitRemote: RemoteActor | null = null;
      let hitHead = false;

      // 1. Buildings & Gloo Walls
      for (let cIdx = this.colliders.length - 1; cIdx >= 0; cIdx--) {
        const c = this.colliders[cIdx];
        const t = this.rayHitsAabb(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), c.minX, -2, c.minZ, c.maxX, c.height + 0.1, c.maxZ);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'wall';
          hitColliderIdx = cIdx;
        }
      }

      // 2. Explosive barrels
      for (let bi = 0; bi < this.barrels.length; bi++) {
        const bar = this.barrels[bi];
        if (bar.exploded) continue;
        const t = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), bar.x, bar.z, bar.y, bar.y + 1.45, 0.56);
        if (t !== null && t < bestT) {
          bestT = t;
          hitKind = 'barrel';
          hitBarrel = bar;
        }
      }

      // 2b. Player shots can pop Cyber Mushrooms & knock down flying Supply Drones (stops bullet cleanly!)
      if (b.isPlayer) {
        let hitWorldSpecial = false;
        for (let ci = 0; ci < this.cyberMushrooms.length; ci++) {
          const cm = this.cyberMushrooms[ci];
          if (cm.used) continue;
          const tc = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), cm.x, cm.z, cm.y, cm.y + 1.85, 0.95);
          if (tc !== null && tc < bestT) {
            bestT = tc;
            hitWorldSpecial = true;
            this.triggerCyberMushroom(cm);
            this.hitmarker = 'body';
            this.hitmarkerTimer = 0.14;
            audio.hitmarker(false, false);
            break;
          }
        }
        if (!hitWorldSpecial) {
          for (let di = 0; di < this.supplyDrones.length; di++) {
            const dr = this.supplyDrones[di];
            if (dr.state !== 'flying') continue;
            const td = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), dr.x, dr.z, dr.y - 2.3, dr.y + 0.9, 1.9);
            if (td !== null && td < bestT) {
              bestT = td;
              hitWorldSpecial = true;
              dr.hp -= b.damage;
              this.spawnParticles(dr.x, dr.y - 1.0, dr.z, 'spark', 6);
              this.hitmarker = dr.hp <= 0 ? 'kill' : 'body';
              this.hitmarkerTimer = 0.18;
              audio.hitmarker(false, dr.hp <= 0);
              if (dr.hp <= 0) {
                dr.state = 'falling';
                dr.crateY = dr.y - 1.55;
                dr.group.remove(dr.crate);
                dr.crate.position.set(dr.x, dr.crateY, dr.z);
                this.scene.add(dr.crate);
                dr.beam.visible = false;
                this.scene.remove(dr.group);
                this.spawnParticles(dr.x, dr.y, dr.z, 'fire', 18);
                audio.explosion(0.32);
                this.addKillFeed('DRONE', this.settings.language === 'id' ? 'Drone Suplai Jatuh!' : 'Supply Drone Downed!', 'DROP', false, true);
              }
              break;
            }
          }
        }
        if (hitWorldSpecial) {
          b.mesh.visible = false;
          if (this.playerBulletPool.length < 36) this.playerBulletPool.push(b.mesh);
          else this.scene.remove(b.mesh);
          this.bullets.splice(i, 1);
          continue;
        }
      }

      // 3. Bots — exact hitbox dimensions matching raycastCenter() (head: r=0.34, body: r=0.48)
      if (this.csResetTimer <= 0) {
        for (let bi = 0; bi < this.bots.length; bi++) {
          const bot = this.bots[bi];
          if (!bot.alive || bot.id === b.ownerId) continue;
          if (this.isCs && bot.team === 'ally' && b.isPlayer) continue;
          if (this.isCs && b.ownerTeam === bot.team) continue;

          const th = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), bot.x, bot.z, bot.y + 1.5, bot.y + 1.9, 0.34);
          if (th !== null && th < bestT) {
            bestT = th;
            hitKind = 'bot';
            hitBot = bot;
            hitHead = true;
          }
          const tb = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), bot.x, bot.z, bot.y, bot.y + 1.52, 0.48);
          if (tb !== null && tb < bestT) {
            bestT = tb;
            hitKind = 'bot';
            hitBot = bot;
            hitHead = false;
          }
        }

        // 3b. Real Multiplayer Remote Players
        if (b.isPlayer && this.remoteActors.size > 0) {
          for (const actor of this.remoteActors.values()) {
            if (!actor.alive || (this.isCs && actor.team === 'ally')) continue;
            const maxH = actor.prone ? 0.72 : actor.crouching ? 1.4 : 1.9;
            const th = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), actor.x, actor.z, actor.y + maxH - 0.4, actor.y + maxH, 0.36);
            if (th !== null && th < bestT) {
              bestT = th;
              hitKind = 'bot';
              hitBot = null;
              hitRemote = actor;
              hitHead = true;
            }
            const tb = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), actor.x, actor.z, actor.y, actor.y + maxH - 0.38, 0.5);
            if (tb !== null && tb < bestT) {
              bestT = tb;
              hitKind = 'bot';
              hitBot = null;
              hitRemote = actor;
              hitHead = false;
            }
          }
        }
      }

      // 4. Player (or active vehicle)
      if (!b.isPlayer && !this.playerDownedInCs && this.csResetTimer <= 0 && this.phase === 'combat') {
        if (!(this.isCs && b.ownerTeam === 'ally')) {
          if (this.activeVehicle) {
            const tv = this.rayHitsVerticalCylinder(
              prevX,
              prevY,
              prevZ,
              stepX,
              stepY,
              stepZ,
              Math.min(1, bestT),
              this.activeVehicle.x,
              this.activeVehicle.z,
              this.activeVehicle.y,
              this.activeVehicle.y + 2.2,
              1.8,
            );
            if (tv !== null && tv < bestT) {
              bestT = tv;
              hitKind = 'vehicle';
            }
          } else {
            const maxH = this.prone ? 0.72 : this.crouching || this.sliding ? 1.4 : 1.9;
            const tp = this.rayHitsVerticalCylinder(prevX, prevY, prevZ, stepX, stepY, stepZ, Math.min(1, bestT), this.px, this.pz, this.py, this.py + maxH, 0.46);
            if (tp !== null && tp < bestT) {
              bestT = tp;
              hitKind = 'player';
              hitHead = prevY + stepY * tp - this.py >= maxH * 0.78;
            }
          }
        }
      }

      let remove = false;
      if (hitKind !== 'none') {
        const hx = prevX + stepX * bestT;
        const hy = prevY + stepY * bestT;
        const hz = prevZ + stepZ * bestT;
        remove = true;

        if (hitKind === 'wall' && hitColliderIdx >= 0) {
          const c = this.colliders[hitColliderIdx];
          if (c?.isGloo && c.glooRef) {
            c.glooRef.hp -= b.damage;
            this.spawnParticles(hx, hy, hz, 'gloo', 4);
            if (c.glooRef.hp <= 0) {
              this.scene.remove(c.glooRef.mesh);
              const gIdx = this.gloos.indexOf(c.glooRef);
              if (gIdx !== -1) this.gloos.splice(gIdx, 1);
              this.colliders.splice(hitColliderIdx, 1);
            }
          } else {
            this.spawnParticles(hx, hy, hz, 'spark', 3);
          }
        } else if (hitKind === 'barrel' && hitBarrel) {
          hitBarrel.hp -= b.damage;
          this.spawnParticles(hx, hy, hz, 'spark', 4);
          if (hitBarrel.hp <= 0) this.explodeBarrel(hitBarrel, b.isPlayer ? 'player' : b.ownerId, b.isPlayer);
        } else if (hitKind === 'bot' && hitRemote) {
          const calc = computeBallisticDamage(
            b.damage,
            b.headshotMult,
            hitHead,
            b.dist,
            b.falloffStart,
            b.maxRange,
            b.minDamageRatio,
            b.armorPen,
            1,
            100,
            1,
          );
          const dmg = calc.finalDmg;
          hitRemote.hitFlash = 0.22;
          hitRemote.hp = Math.max(0, hitRemote.hp - dmg);
          this.damageDealt += dmg;
          if (hitHead) this.headshots++;
          this.spawnParticles(hitRemote.x, hitRemote.y + (hitHead ? 1.7 : 1.1), hitRemote.z, 'blood', hitHead ? 9 : 5);
          this.spawnFloatingDamage(hitRemote.x, hitRemote.y + (hitHead ? 2.15 : 1.65), hitRemote.z, dmg, hitHead);
          const killed = hitRemote.hp <= 0;
          this.hitmarker = killed ? 'kill' : hitHead ? 'head' : 'body';
          this.hitmarkerTimer = killed ? 0.26 : 0.14;
          audio.hitmarker(hitHead, killed);
          this.onLocalCombatEvent?.({
            senderName: this.playerNickname,
            kind: 'hit',
            targetUid: hitRemote.uid,
            damage: dmg,
            isHead: hitHead,
            x: this.px,
            y: this.py + 1.2,
            z: this.pz,
            weapon: b.weaponName,
          });
          if (killed) {
            this.kills++;
            this.addKillFeed(this.playerNickname, hitRemote.name, b.weaponName, hitHead, true);
            this.onLocalCombatEvent?.({
              senderName: this.playerNickname,
              kind: 'kill',
              targetUid: hitRemote.name,
              isHead: hitHead,
              x: hitRemote.x,
              y: hitRemote.y,
              z: hitRemote.z,
              weapon: b.weaponName,
            });
          }
        } else if (hitKind === 'bot' && hitBot) {
          const calc = computeBallisticDamage(
            b.damage,
            b.headshotMult,
            hitHead,
            b.dist,
            b.falloffStart,
            b.maxRange,
            b.minDamageRatio,
            b.armorPen,
            hitBot.armorLv,
            hitBot.armor,
            hitBot.helmetLv,
          );
          const prevBotArmor = hitBot.armor;
          if (calc.armorAbsorbed > 0) {
            hitBot.armor = Math.max(0, hitBot.armor - calc.armorAbsorbed);
          }
          const dmg = calc.finalDmg;
          if (b.isPlayer) {
            if (prevBotArmor > 0 && hitBot.armor <= 0) {
              audio.armorBreak();
              this.spawnParticles(hitBot.x, hitBot.y + 1.25, hitBot.z, 'spark', 12);
              this.addKillFeed(
                this.playerNickname,
                this.settings.language === 'id' ? `Vest ${hitBot.name} Hancur!` : `${hitBot.name} Vest Cracked!`,
                'BREAK',
                false,
                true,
              );
            }
            this.damageBot(hitBot, dmg, hitHead, b.weaponName);
          } else {
            hitBot.hp -= dmg;
            hitBot.hitFlash = 0.2;
            hitBot.lastHitTime = this.elapsed;
            const shooter = this.botById.get(b.ownerId);
            if (shooter) {
              hitBot.lastThreatX = shooter.x;
              hitBot.lastThreatZ = shooter.z;
            }
            if (hitBot.hp <= 0) {
              this.killBot(hitBot, b.ownerName, b.weaponName, hitHead, false);
            }
          }
        } else if (hitKind === 'vehicle' && this.activeVehicle) {
          this.activeVehicle.hp -= b.damage;
          this.spawnParticles(hx, hy, hz, 'spark', 4);
          if (this.activeVehicle.hp <= 0) {
            this.activeVehicle.destroyed = true;
            const v = this.activeVehicle;
            this.toggleVehicle();
            this.createExplosion(v.x, v.y + 1, v.z, 65, 8, 'EXPLOSION', false, 'world');
          }
        } else if (hitKind === 'player') {
          const calc = computeBallisticDamage(
            b.damage,
            1.0,
            false,
            b.dist,
            b.falloffStart,
            b.maxRange,
            b.minDamageRatio,
            b.armorPen,
            0,
            0,
            0,
          );
          const shooter = this.botById.get(b.ownerId);
          const fromAngle = shooter ? Math.atan2(shooter.x - this.px, shooter.z - this.pz) : undefined;
          this.damagePlayer(calc.finalDmg, fromAngle, hitHead, b.armorPen);
        }
      } else {
        b.mesh.position.set(b.x, b.y, b.z);
        if (b.dist > b.maxRange || b.y < groundHeightAt(b.x, b.z, this.mapId) - 0.1) {
          remove = true;
        }
      }

      if (remove) {
        b.mesh.visible = false;
        const pool = b.isPlayer ? this.playerBulletPool : this.enemyBulletPool;
        if (pool.length < 36) pool.push(b.mesh);
        else this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }
  }

  private damageBot(bot: BotActor, dmg: number, isHead: boolean, weaponName: string) {
    bot.hp -= dmg;
    bot.hitFlash = 0.25;
    bot.lastHitTime = this.elapsed;
    bot.lastThreatX = this.px;
    bot.lastThreatZ = this.pz;
    this.damageDealt += dmg;
    if (isHead) this.headshots++;

    this.spawnParticles(bot.x, bot.y + (isHead ? 1.7 : 1.1), bot.z, 'blood', isHead ? 9 : 5);
    this.spawnFloatingDamage(bot.x, bot.y + (isHead ? 2.15 : 1.65), bot.z, dmg, isHead);

    const killed = bot.hp <= 0;
    this.hitmarker = killed ? 'kill' : isHead ? 'head' : 'body';
    this.hitmarkerTimer = killed ? 0.26 : 0.14;
    audio.hitmarker(isHead, killed);

    if (killed) {
      this.killBot(bot, this.playerNickname, weaponName, isHead, true);
    }
  }

  private killBot(bot: BotActor, killer: string, weapon: string, headshot: boolean, isPlayer: boolean) {
    bot.alive = false;
    bot.rig.root.visible = false;
    bot.respawnTimer = 4.0;

    // Drop glowing Death Loot Box!
    if (this.mode.id !== 'training') {
      this.spawnLootItem(bot.x, bot.z, 'deathbox', `Loot ${bot.name}`, bot.weapon);
    }

    if (isPlayer) {
      this.kills++;
      // Free Fire Jota-style Elimination Syphon: instant HP + EP burst per kill
      this.hp = Math.min(this.maxHp, this.hp + (headshot ? 35 : 25));
      this.ep = Math.min(this.maxEp, this.ep + 25);

      if (this.isCs) this.csCash += this.equippedLoadout === 'bounty' ? 550 : 350;
      else this.coins += headshot ? 300 : 200;
      this.multiKillCount++;
      this.multiKillTimer = 6.5;

      if (this.bountyBotId === bot.id) {
        this.bountyBotId = null;
        this.bountyTimer = 0;
        this.coins += 500;
        const curSlot = this.slots[this.activeSlot];
        curSlot.chipLv = Math.min(3, (curSlot.chipLv || 0) + 1) as 0 | 1 | 2 | 3;
        this.armor = this.maxArmor;
        this.streakBanner = {
          text: 'BOUNTY CLAIMED!',
          sub: '+500 COIN · +1 CHIP · ARMOR FULL',
          color: '#facc15',
          life: 2.8,
        };
        audio.victory();
      } else if (!this.firstBloodDone) {
        this.firstBloodDone = true;
        const isId = this.settings.language === 'id';
        this.streakBanner = { text: 'FIRST BLOOD', sub: isId ? `${bot.name} dieliminasi` : `${bot.name} eliminated`, color: '#ef4444', life: 2.3 };
        audio.killStreak(2);
      } else if (this.multiKillCount >= 2) {
        const labels = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUADRA KILL', 'RAMPAGE!'];
        const label = labels[Math.min(5, this.multiKillCount)];
        this.streakBanner = { text: label, sub: headshot ? 'HEADSHOT!' : weapon, color: '#f5c400', life: 2.4 };
        audio.killStreak(this.multiKillCount);
      } else if (headshot) {
        this.streakBanner = { text: 'HEADSHOT!', sub: bot.name, color: '#ff3b3b', life: 1.8 };
      }
    }

    this.addKillFeed(killer, bot.name, weapon, headshot, isPlayer);
  }

  private explodeBarrel(bar: BarrelObj, ownerId: string, isPlayer: boolean) {
    bar.exploded = true;
    bar.mesh.visible = false;
    const mult = isPlayer && this.operator.id === 'alvaro' && this.skillActiveLeft > 0 ? 1.35 : 1.0;
    this.createExplosion(bar.x, bar.y + 0.8, bar.z, 95 * mult, 9.5, 'BAREL', isPlayer, ownerId);
  }

  private createExplosion(x: number, y: number, z: number, maxDmg: number, radius: number, label: string, isPlayer: boolean, ownerId: string) {
    audio.explosion(0.42);
    this.spawnParticles(x, y, z, 'fire', 22);
    this.spawnParticles(x, y + 0.4, z, 'dust', 12);
    this.spawnShockwave(x, y, z, '#ff6a1a', radius);

    const pDist = Math.hypot(this.px - x, this.pz - z);
    if (pDist < 22) {
      this.cameraShake = Math.max(this.cameraShake, (1 - pDist / 22) * 0.6);
    }
    if (pDist < radius && this.phase === 'combat') {
      const falloff = 1 - pDist / radius;
      this.damagePlayer(Math.round(maxDmg * falloff * (isPlayer ? 0.45 : 1)), Math.atan2(x - this.px, z - this.pz));
    }

    const ownerBot = isPlayer ? null : this.botById.get(ownerId) || null;
    const ownerName = isPlayer ? this.playerNickname : ownerBot?.name || (ownerId === 'world' ? 'BLAST' : ownerId);

    for (const bot of this.bots) {
      if (!bot.alive) continue;
      // Respect friendly-fire immunity in CS team modes
      if (this.isCs && bot.team === 'ally' && isPlayer) continue;
      if (this.isCs && ownerBot && ownerBot.team === bot.team) continue;
      const bd = Math.hypot(bot.x - x, bot.z - z);
      if (bd < radius) {
        const dmg = Math.round(maxDmg * (1 - bd / radius));
        if (isPlayer) this.damageBot(bot, dmg, false, label);
        else {
          bot.hp -= dmg;
          if (bot.hp <= 0) this.killBot(bot, ownerName, label, false, false);
        }
      }
    }

    for (const b of this.barrels) {
      if (!b.exploded && Math.hypot(b.x - x, b.z - z) < radius) {
        b.hp = 0;
        this.explodeBarrel(b, ownerId, isPlayer);
      }
    }
  }

  private updateThrowables(dt: number) {
    for (let i = this.throwables.length - 1; i >= 0; i--) {
      const t = this.throwables[i];
      t.fuse -= dt;
      t.vy -= 22 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.z += t.vz * dt;

      const gy = groundHeightAt(t.x, t.z, this.mapId);
      if (t.y <= gy + 0.18) {
        t.y = gy + 0.18;
        t.vy = -t.vy * 0.38;
        t.vx *= 0.62;
        t.vz *= 0.62;
      }
      t.mesh.position.set(t.x, t.y, t.z);
      t.mesh.rotation.x += dt * 7;

      if (t.fuse <= 0) {
        this.scene.remove(t.mesh);
        this.throwables.splice(i, 1);
        if (t.kind === 'frag') {
          this.createExplosion(t.x, t.y + 0.3, t.z, 115 * t.damageMult, 10.5 * t.damageMult, 'FRAG', t.isPlayer, t.ownerId);
        } else {
          this.spawnSmokeCloud(t.x, t.y, t.z);
        }
      }
    }
  }

  private spawnSmokeCloud(x: number, y: number, z: number) {
    audio.smokeHiss();
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: '#cfd6e0',
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(this.smokePuffGeo, mat);
      const puffScale = 0.85 + (i % 3) * 0.34;
      puff.scale.setScalar(puffScale);
      const a = (i / 6) * Math.PI * 2;
      puff.position.set(Math.cos(a) * 1.6, 1.4 + (i % 2) * 0.9, Math.sin(a) * 1.6);
      g.add(puff);
    }
    g.position.set(x, y, z);
    this.scene.add(g);
    this.smokeClouds.push({ group: g, x, y, z, radius: 5.5, life: 11, maxLife: 11 });
  }

  private updateSmokeClouds(dt: number) {
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const s = this.smokeClouds[i];
      s.life -= dt;
      s.group.rotation.y += dt * 0.25;
      if (s.life <= 0) {
        this.scene.remove(s.group);
        disposeSafe(s.group);
        this.smokeClouds.splice(i, 1);
      }
    }
  }

  private spawnShockwave(x: number, y: number, z: number, color: string, maxScale: number) {
    let mesh = this.shockwavePool.pop();
    if (!mesh) {
      mesh = new THREE.Mesh(
        this.shockwaveGeo,
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
      );
      mesh.rotation.x = -Math.PI / 2;
      this.scene.add(mesh);
    } else {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity = 0.85;
      mesh.visible = true;
      mesh.scale.set(1, 1, 1);
    }
    mesh.position.set(x, y + 0.12, z);
    this.shockwaves.push({ mesh, life: 0.55, maxLife: 0.55, maxScale });
  }

  private updateShockwaves(dt: number) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const t = 1 - s.life / s.maxLife;
      const sc = 1 + t * s.maxScale;
      s.mesh.scale.set(sc, sc, 1);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.85);
      if (s.life <= 0) {
        s.mesh.visible = false;
        if (this.shockwavePool.length < 16) {
          this.shockwavePool.push(s.mesh);
        } else {
          this.scene.remove(s.mesh);
          (s.mesh.material as THREE.Material).dispose();
        }
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private damagePlayer(dmg: number, fromAngleRad?: number, isHead = false, armorPen = 0) {
    if (this.finished || this.mode.id === 'training' || this.playerDownedInCs || this.csResetTimer > 0) return;

    // Armor & Helmet mitigation (partially pierced by weapon armorPen)
    let mult = 1.0;
    const prevArmor = this.armor;
    if (isHead) {
      const base = this.helmetLv === 3 ? 0.55 : this.helmetLv === 2 ? 0.7 : this.helmetLv === 1 ? 0.85 : 1.0;
      mult = Math.min(1.0, base + (1 - base) * armorPen);
    } else if (this.armor > 0) {
      const base = this.armorLv === 3 ? 0.52 : this.armorLv === 2 ? 0.65 : 0.8;
      mult = Math.min(1.0, base + (1 - base) * armorPen);
      this.armor = Math.max(0, this.armor - dmg * 0.34);
      if (prevArmor > 0 && this.armor <= 0) {
        this.spawnParticles(this.px, this.py + 1.2, this.pz, 'spark', 10);
        audio.armorBreak();
        this.addKillFeed('ARMOR', this.settings.language === 'id' ? 'Vest Hancur!' : 'Vest Destroyed!', 'BREAK', false, true);
      }
    }

    const actual = Math.max(1, Math.round(dmg * mult));
    this.hp = Math.max(0, this.hp - actual);
    this.damageFlash = 1;
    this.hurtAnim = Math.max(this.hurtAnim, 0.85);
    this.cameraShake = Math.max(this.cameraShake, 0.22);

    if (fromAngleRad !== undefined) {
      const rel = this.yaw - fromAngleRad;
      this.damageIndicators.push({ id: this.nextId++, angleRad: rel, life: 0.95 });
    }

    if (this.hp <= 0) {
      if (this.isCs) {
        this.playerDownedInCs = true;
        this.firingHeld = false;
        const aliveAllies = this.bots.filter((b) => b.alive && b.team === 'ally').length;
        if (aliveAllies === 0) {
          this.resolveCsRound(false);
        } else {
          this.streakBanner = {
            text: 'ELIMINATED',
            sub: `${aliveAllies} SQUAD ALIVE`,
            color: '#ef4444',
            life: 2.2,
          };
          audio.defeat();
        }
      } else if (this.reviveCards > 0) {
        // Free Fire Self-Revive Card Surge!
        this.reviveCards--;
        this.hp = 120;
        this.armor = Math.min(this.maxArmor, Math.max(this.armor, 55));
        this.ep = Math.min(this.maxEp, this.ep + 40);
        this.damageFlash = 0;
        this.spawnShockwave(this.px, this.py, this.pz, '#f43f5e', 7.5);
        this.spawnParticles(this.px, this.py + 1.2, this.pz, 'spark', 22);
        audio.victory();
        const isId = this.settings.language === 'id';
        this.streakBanner = {
          text: isId ? 'BANGKIT KEMBALI!' : 'SELF REVIVED!',
          sub: isId ? 'REVIVE CARD TERPAKAI (+120 HP)' : 'REVIVE CARD USED (+120 HP)',
          color: '#f43f5e',
          life: 2.8,
        };
        this.addKillFeed('REVIVE', isId ? `${this.playerNickname} Bangkit!` : `${this.playerNickname} Self-Revived!`, 'CARD', false, true);
      } else {
        this.finishMatch(false);
      }
    }
  }

  private startNextCsRound() {
    this.csRound++;
    this.csRoundResult = null;
    this.playerDownedInCs = false;
    this.reloading = false;
    this.healing = false;
    this.firingHeld = false;
    this.crouching = false;
    this.sliding = false;
    this.prone = false;
    this.ads = false;
    this.damageFlash = 0;

    // Clear leftover bullets, throwables, gloo walls, and smokes cleanly
    for (const b of this.bullets) this.scene.remove(b.mesh);
    this.bullets = [];
    for (const th of this.throwables) this.scene.remove(th.mesh);
    this.throwables = [];
    for (const sm of this.smokeClouds) {
      this.scene.remove(sm.group);
      sm.group.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    }
    this.smokeClouds = [];
    for (const lm of this.landmines) {
      this.scene.remove(lm.group);
      disposeSafe(lm.group);
    }
    this.landmines = [];
    for (const bf of this.bonfires) {
      this.scene.remove(bf.group);
      disposeSafe(bf.group);
    }
    this.bonfires = [];
    this.bountyBotId = null;
    this.bountyTimer = 0;
    this.jumpShoesLeft = 0;
    this.speedSurgeLeft = 0;
    this.zoneForecastPos = null;
    for (let i = this.colliders.length - 1; i >= 0; i--) {
      if (this.colliders[i].isGloo) {
        const g = this.colliders[i].glooRef;
        if (g) this.scene.remove(g.mesh);
        this.colliders.splice(i, 1);
      }
    }
    this.gloos = [];

    // Reset safe zone back to arena center so next round starts fair
    this.zonePhaseIdx = 0;
    this.zoneX = 0;
    this.zoneZ = 0;
    this.zoneRadius = this.mode.zoneStartRadius;
    this.initNextZoneTarget();
    this.zoneMesh.position.set(0, 32, 0);
    this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);

    const isLoneWolf = this.mode.id === 'lone-wolf';
    this.phase = isLoneWolf ? 'combat' : 'buy';
    this.csBuyTimer = isLoneWolf ? 0 : 14;
    this.csRoundTimer = isLoneWolf ? 60 : 90;
    this.hp = this.maxHp;
    this.ep = Math.max(this.ep, 40);
    this.armorLv = isLoneWolf ? 2 : this.armorLv;
    this.helmetLv = isLoneWolf ? 2 : this.helmetLv;
    this.maxArmor = this.armorLv === 3 ? 120 : this.armorLv === 2 ? 90 : 60;
    this.armor = this.armorLv > 0 ? this.maxArmor : 0;
    this.px = 0;
    this.pz = isLoneWolf ? 24 : 28;
    this.py = groundHeightAt(this.px, this.pz, this.mapId);
    this.yaw = Math.PI;
    this.pitch = 0.05;

    let loneWolfPair: [WeaponId, WeaponId] | null = null;
    if (isLoneWolf) {
      loneWolfPair = LONE_WOLF_LOADOUTS[Math.floor((this.csRound - 1) / 2) % LONE_WOLF_LOADOUTS.length];
      this.slots[0] = this.makeSlot(loneWolfPair[0], this.slots[0].skin);
      this.slots[1] = this.makeSlot(loneWolfPair[1], 0);
      this.csWeaponPairLabel = `${WEAPONS[loneWolfPair[0]].name} + ${WEAPONS[loneWolfPair[1]].name}`;
      this.activeSlot = 0;
      this.playerRig.setWeapon(loneWolfPair[0], this.slots[0].skin);
      this.glooWalls = 3;
      this.medkits = 2;
      this.streakBanner = {
        text: `ROUND ${this.csRound}`,
        sub: this.csWeaponPairLabel,
        color: '#f97316',
        life: 2.3,
      };
    }

    this.slots.forEach((s) => {
      if (s.reserve > 0 || s.ammo > 0 || isLoneWolf) {
        s.ammo = this.effectiveMagSize(s);
        s.reserve = WEAPONS[s.weapon].reserveMax;
      }
    });

    const allies = this.bots.filter((b) => b.team === 'ally');
    const enemies = this.bots.filter((b) => b.team === 'enemy');

    allies.forEach((b, i) => {
      b.alive = true;
      b.hp = b.maxHp;
      b.vy = 0;
      b.grounded = true;
      b.glooWalls = 2;
      b.glooCooldown = 1.5;
      b.frags = 1;
      b.smokes = 1;
      b.grenadeCooldown = 3.5;
      b.medkits = 2;
      b.healTimer = 0;
      b.crouching = false;
      b.burstLeft = 0;
      b.burstCooldown = 0.4;
      b.lastHitTime = -10;
      b.stuckTimer = 0;
      b.x = (i - 1) * 5.5 + (i >= 1 ? 3.5 : -3.5);
      b.z = 28 + (i % 2) * 3;
      b.y = groundHeightAt(b.x, b.z, this.mapId);
      b.yaw = Math.PI;
      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.rotation.y = b.yaw;
      b.rig.root.visible = true;
    });

    enemies.forEach((b, i) => {
      b.alive = true;
      b.hp = b.maxHp;
      b.vy = 0;
      b.grounded = true;
      b.glooWalls = isLoneWolf ? 3 : 2;
      b.glooCooldown = 1.5;
      b.frags = 1;
      b.smokes = 1;
      b.grenadeCooldown = 3.5;
      b.medkits = 2;
      b.healTimer = 0;
      b.crouching = false;
      b.burstLeft = 0;
      b.burstCooldown = 0.4;
      b.lastHitTime = -10;
      b.stuckTimer = 0;
      if (loneWolfPair) {
        b.weapon = loneWolfPair[0];
        b.rig.setWeapon(loneWolfPair[0], 0);
      }
      b.x = isLoneWolf ? 0 : (i - (enemies.length - 1) / 2) * 5.2;
      b.z = isLoneWolf ? -24 : -28 + (i % 2) * 3.5;
      b.y = groundHeightAt(b.x, b.z, this.mapId);
      b.yaw = 0;
      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.rotation.y = b.yaw;
      b.rig.root.visible = true;
    });
    this.emitHud();
  }

  private updateLoots(dt: number) {
    this.pendingLootNearby = null;
    const nearestDist = this.operator.id === 'vex' ? 3.5 : 2.8;
    let nearestDistSq = nearestDist * nearestDist;
    const cullSq = 95 * 95;
    const autoPickupSq = 1.9 * 1.9;

    for (let i = this.loots.length - 1; i >= 0; i--) {
      const lt = this.loots[i];
      const dx = this.px - lt.x;
      const dz = this.pz - lt.z;
      const dSq = dx * dx + dz * dz;
      const isVisible = dSq < cullSq;
      if (lt.group.visible !== isVisible) lt.group.visible = isVisible;
      if (!isVisible) continue;

      lt.bobPhase += dt * 2.8;
      if (!lt.isDeathBox) {
        lt.group.rotation.y += dt * 1.4;
        lt.group.position.y = lt.y + Math.sin(lt.bobPhase) * 0.14;
      }

      if (dSq < autoPickupSq && this.settings.autoLoot && !lt.isDeathBox && lt.type !== 'weapon') {
        this.consumeLoot(lt);
        this.scene.remove(lt.group);
        disposeSafe(lt.group);
        this.loots.splice(i, 1);
      } else if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        this.pendingLootNearby = lt;
      }
    }
  }

  private consumeLoot(lt: LootDrop) {
    audio.pickup();
    if (lt.type === 'medkit') this.medkits++;
    else if (lt.type === 'inhaler') this.inhalers++;
    else if (lt.type === 'repair') this.repairKits++;
    else if (lt.type === 'gloo') this.glooWalls++;
    else if (lt.type === 'frag') this.frags++;
    else if (lt.type === 'smoke') this.smokes++;
    else if (lt.type === 'vest') {
      this.armorLv = Math.max(this.armorLv, lt.level || 2);
      this.maxArmor = this.armorLv === 3 ? 120 : this.armorLv === 2 ? 90 : 60;
      this.armor = this.maxArmor;
    } else if (lt.type === 'helmet') {
      this.helmetLv = Math.max(this.helmetLv, lt.level || 2);
    } else if (lt.type === 'att-silencer') {
      this.slots[this.activeSlot].attachments.muzzle = 'silencer';
    } else if (lt.type === 'att-comp') {
      this.slots[this.activeSlot].attachments.muzzle = 'compensator';
    } else if (lt.type === 'att-scope') {
      this.slots[this.activeSlot].attachments.scope = (lt.level as ScopeLevel) || 4;
    } else if (lt.type === 'att-mag') {
      this.slots[this.activeSlot].attachments.mag = Math.max(this.slots[this.activeSlot].attachments.mag, (lt.level as 2 | 3) || 2) as 1 | 2 | 3;
    } else if (lt.type === 'att-grip') {
      this.slots[this.activeSlot].attachments.grip = 'foregrip';
    } else if (lt.type === 'ammo') {
      const cur = this.slots[this.activeSlot];
      cur.reserve = Math.min(WEAPONS[cur.weapon].reserveMax, cur.reserve + WEAPONS[cur.weapon].magSize);
    } else if (lt.type === 'coin') {
      this.coins += 150;
      audio.coinPickup();
    } else if (lt.type === 'chip') {
      const slot = this.slots[this.activeSlot];
      const nextLv = Math.min(3, (slot.chipLv || 0) + 1) as 0 | 1 | 2 | 3;
      slot.chipLv = nextLv;
      this.spawnParticles(this.px, this.py + 1.3, this.pz, 'spark', 10);
      this.streakBanner = { text: `CHIP LV.${nextLv}`, sub: `${WEAPONS[slot.weapon].name} UPGRADED!`, color: '#facc15', life: 1.7 };
    } else if (lt.type === 'key') {
      this.arsenalKeys++;
      audio.coinPickup();
    } else if (lt.type === 'mine') {
      this.mines++;
    } else if (lt.type === 'bonfire') {
      this.bonfiresCount++;
    } else if (lt.type === 'jumpshoes') {
      this.jumpShoesLeft = Math.max(this.jumpShoesLeft, 90);
      this.spawnParticles(this.px, this.py + 0.3, this.pz, 'gloo', 10);
    } else if (lt.type === 'deathbox') {
      this.medkits++;
      this.glooWalls++;
      this.frags += 1;
      if (Math.random() < 0.45) this.mines += 1;
      this.coins += 150;
      const cur = this.slots[this.activeSlot];
      cur.reserve = Math.min(WEAPONS[cur.weapon].reserveMax, cur.reserve + WEAPONS[cur.weapon].magSize);
      if (this.armor < this.maxArmor) this.armor = Math.min(this.maxArmor, this.armor + 35);
    } else if (lt.type === 'weapon' && lt.weaponId) {
      this.slots[this.activeSlot] = this.makeSlot(lt.weaponId, this.slots[this.activeSlot].skin);
      this.playerRig.setWeapon(lt.weaponId, this.slots[this.activeSlot].skin);
    }
    const isId = this.settings.language === 'id';
    this.addKillFeed('LOOT', isId ? `Ambil ${lt.label}` : `Picked ${lt.label}`, 'ITEM', false, true);
  }

  private updateLaunchPads(dt: number) {
    const pulseCullSq = 110 * 110;
    const triggerSq = 2.1 * 2.1;
    const pulse = 0.88 + Math.sin(this.elapsed * 5) * 0.14;
    for (const lp of this.launchPads) {
      if (lp.cooldown > 0) lp.cooldown = Math.max(0, lp.cooldown - dt);
      const dx = this.px - lp.x;
      const dz = this.pz - lp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < pulseCullSq) lp.ring.scale.setScalar(pulse);
      if (
        !this.activeVehicle &&
        !this.playerDownedInCs &&
        lp.cooldown <= 0 &&
        dSq < triggerSq &&
        Math.abs(this.py - lp.y) < 1.8
      ) {
        lp.cooldown = 1.6;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.pvy = 19.5;
        this.pvx = Math.sin(this.yaw) * 24;
        this.pvz = Math.cos(this.yaw) * 24;
        this.activeEmoteId = -1;
        this.spawnParticles(lp.x, lp.y + 0.5, lp.z, 'gloo', 14);
        audio.launchPad();
      }
    }
  }

  private updateMushrooms() {
    const cullSq = 105 * 105;
    const eatSq = 1.85 * 1.85;
    for (const m of this.mushrooms) {
      if (m.eaten) {
        if (m.group.visible) m.group.visible = false;
        continue;
      }
      const dx = this.px - m.x;
      const dz = this.pz - m.z;
      const dSq = dx * dx + dz * dz;
      const vis = dSq < cullSq;
      if (m.group.visible !== vis) m.group.visible = vis;
      if (!vis) continue;
      if (
        !this.activeVehicle &&
        !this.playerDownedInCs &&
        this.ep < this.maxEp &&
        dSq < eatSq
      ) {
        m.eaten = true;
        m.group.visible = false;
        this.ep = Math.min(this.maxEp, this.ep + m.epGain);
        audio.mushroom();
        this.addKillFeed('EP', `Jamur Lv.${m.level} +${m.epGain} EP`, 'ITEM', false, true);
      }
    }
  }

  private updateVendingProximity() {
    let near = false;
    const reachSq = 4.2 * 4.2;
    for (const vm of this.vendings) {
      const dx = this.px - vm.x;
      const dz = this.pz - vm.z;
      if (dx * dx + dz * dz < reachSq) {
        near = true;
        break;
      }
    }
    this.vendingNearby = near;
  }

  private updateAirdrops(dt: number) {
    if (this.mode.id === 'training' || this.isCs) return;
    this.airdropTimer -= dt;
    if (this.airdropTimer <= 0 && this.airdrops.length < 3) {
      this.airdropTimer = 36;
      this.spawnAirdrop();
    }

    for (const ad of this.airdrops) {
      if (!ad.landed) {
        ad.y -= 7.2 * dt;
        const gy = groundHeightAt(ad.x, ad.z, this.mapId);
        if (ad.y <= gy + 0.72) {
          ad.y = gy + 0.72;
          ad.landed = true;
          ad.chute.visible = false;
        }
        ad.group.position.set(ad.x, ad.y, ad.z);
      } else if (!ad.opened) {
        ad.beacon.visible = Math.sin(this.elapsed * 4) > -0.3;
        if (this.phase === 'combat' && Math.hypot(this.px - ad.x, this.pz - ad.z) < 3.0) {
          ad.opened = true;
          ad.beacon.visible = false;
          const gift: WeaponId = Math.random() > 0.5 ? 'groza' : 'awm';
          this.slots[2] = this.makeSlot(gift, 1);
          this.slots[2].attachments = { muzzle: 'silencer', scope: gift === 'awm' ? 8 : 4, mag: 3, grip: 'foregrip' };
          this.armorLv = 3;
          this.helmetLv = 3;
          this.maxArmor = 120;
          this.armor = this.maxArmor;
          this.medkits += 2;
          this.glooWalls += 3;
          this.frags += 2;
          this.coins += 250;
          audio.crateOpen();
          this.addKillFeed('AIRDROP', `${WEAPONS[gift].name} + Armor Lv.3 +250C!`, 'DROP', false, true);
        }
      }
    }
  }

  private spawnParticles(x: number, y: number, z: number, type: 'spark' | 'blood' | 'gloo' | 'fire' | 'dust', count: number) {
    const mat =
      type === 'blood'
        ? this.bloodMat
        : type === 'gloo'
          ? this.glooSparkMat
          : type === 'fire'
            ? this.fireMat
            : type === 'dust'
              ? this.dustMat
              : this.sparkMat;
    const budget = Math.max(0, 42 - this.particles.length);
    const useCount = Math.min(count, budget);
    for (let i = 0; i < useCount; i++) {
      const m = this.particlePool.pop() || new THREE.Mesh(this.particleGeo, mat);
      m.material = mat;
      m.scale.setScalar(1);
      m.visible = true;
      if (!m.parent) this.scene.add(m);
      m.position.set(x, y, z);
      const life = 0.22 + Math.random() * 0.28;
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * (type === 'fire' ? 14 : 7),
        vy: 1.5 + Math.random() * (type === 'fire' ? 11 : 5),
        vz: (Math.random() - 0.5) * (type === 'fire' ? 14 : 7),
        life,
        maxLife: life,
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const sc = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.set(sc, sc, sc);
      if (p.life <= 0) {
        p.mesh.visible = false;
        if (this.particlePool.length < 52) this.particlePool.push(p.mesh);
        else this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private spawnFloatingDamage(x: number, y: number, z: number, value: number, headshot: boolean) {
    _proj.set(x, y, z).project(this.camera);
    if (_proj.z > 1) return;
    const sx = (_proj.x * 0.5 + 0.5) * 100;
    const sy = (-_proj.y * 0.5 + 0.5) * 100;
    this.floatingDamages.push({ id: this.nextId++, x: sx, y: sy, value, headshot, life: 0.72 });
  }

  private updateFloatingFeedback(dt: number) {
    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const f = this.floatingDamages[i];
      f.y -= dt * 14;
      f.life -= dt;
      if (f.life <= 0) this.floatingDamages.splice(i, 1);
    }
    for (let i = this.damageIndicators.length - 1; i >= 0; i--) {
      this.damageIndicators[i].life -= dt;
      if (this.damageIndicators[i].life <= 0) this.damageIndicators.splice(i, 1);
    }
  }

  private addKillFeed(killer: string, victim: string, weapon: string, headshot: boolean, isPlayer: boolean) {
    // Keep feed spotless like real Free Fire — suppress noisy loot/EP/minor status text spam
    const silentTags = ['LOOT', 'EP', 'SHOP', 'ARMOR', 'PET', 'TRAP', 'HEAL', 'CYBER', 'INFO', 'CHEST'];
    if (silentTags.includes(killer)) return;
    this.killFeed.unshift({ id: this.nextId++, killer, victim, weapon, headshot, isPlayer, time: this.elapsed });
    if (this.killFeed.length > 3) this.killFeed.pop();
  }

  private updateCamera(dt: number) {
    const scope = this.slots[this.activeSlot].attachments.scope;
    let targetFov = 62;
    let targetPos: THREE.Vector3;
    let targetLook: THREE.Vector3;

    if (this.finished && this.booyahSlowMoTimer > 0) {
      const orbitR = 5.4;
      targetPos = _v1.set(
        this.px + Math.sin(this.booyahOrbitAngle) * orbitR,
        this.py + 2.35,
        this.pz + Math.cos(this.booyahOrbitAngle) * orbitR,
      );
      targetLook = _v2.set(this.px, this.py + 1.3, this.pz);
      targetFov = 54;
    } else if (this.phase === 'plane') {
      const back = 26;
      targetPos = _v1.set(
        this.px - Math.sin(this.yaw) * back,
        this.py + 12,
        this.pz - Math.cos(this.yaw) * back,
      );
      targetLook = _v2.set(this.px, this.py, this.pz);
      targetFov = 64;
    } else if (this.phase === 'skydive' || this.phase === 'parachute') {
      const dist = this.phase === 'parachute' ? 9.5 : 8;
      targetPos = _v1.set(
        this.px - Math.sin(this.yaw) * dist,
        this.py + 5.5,
        this.pz - Math.cos(this.yaw) * dist,
      );
      targetLook = _v2.set(this.px, this.py + 0.5, this.pz);
      targetFov = this.phase === 'skydive' ? 74 : 64;
    } else if (this.activeVehicle) {
      const back = 9.5;
      targetPos = _v1.set(
        this.px - Math.sin(this.yaw) * back,
        this.py + 4.4,
        this.pz - Math.cos(this.yaw) * back,
      );
      targetLook = _v2.set(
        this.px + Math.sin(this.yaw) * 8,
        this.py + 1.5,
        this.pz + Math.cos(this.yaw) * 8,
      );
      targetFov = 68;
    } else {
      const shoulder = this.ads ? 0.34 : 0.78;
      const dist = this.ads ? (scope >= 4 ? 0.25 : 1.95) : this.sprinting ? 5.6 : 4.85;
      const landDip = this.landImpact * 0.24;
      const pivotY = this.py + (this.prone ? 0.56 : this.crouching || this.sliding ? 1.15 : 1.56) - landDip;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);
      // Right over-the-shoulder vector: forward×up = (-cosY, 0, sinY)
      const rightX = -cosY;
      const rightZ = sinY;

      // Guard right-shoulder offset so pivot itself never sits inside a wall when hugging cover
      let safePivotX = this.px;
      let safePivotZ = this.pz;
      const shoulderRayT = this.raycastWallDistance(this.px, pivotY, this.pz, rightX * shoulder, 0, rightZ * shoulder, 1);
      const safeShoulder = shoulderRayT !== null ? Math.max(0, shoulderRayT - 0.18) * shoulder : shoulder;
      safePivotX = this.px + rightX * safeShoulder;
      safePivotZ = this.pz + rightZ * safeShoulder;

      // Pure spherical forward vector so camera ray ALWAYS matches (yaw, pitch) exactly
      const fwdX = sinY * cosP;
      const fwdY = -sinP;
      const fwdZ = cosY * cosP;

      // Pull camera forward if any building wall or Gloo Wall sits between pivot and desired camera
      const backDx = -fwdX;
      const backDy = -fwdY;
      const backDz = -fwdZ;
      const wallHitDist = this.raycastWallDistance(safePivotX, pivotY, safePivotZ, backDx, backDy, backDz, dist);
      const safeDist = wallHitDist !== null ? Math.max(0.32, wallHitDist - 0.34) : dist;

      targetPos = _v1.set(
        safePivotX + backDx * safeDist,
        pivotY + backDy * safeDist,
        safePivotZ + backDz * safeDist,
      );
      const camGround = groundHeightAt(targetPos.x, targetPos.z, this.mapId) + 0.45;
      if (targetPos.y < camGround) targetPos.y = camGround;
      const maxCamXZ = this.arenaHalf + 1.5;
      targetPos.x = Math.max(-maxCamXZ, Math.min(maxCamXZ, targetPos.x));
      targetPos.z = Math.max(-maxCamXZ, Math.min(maxCamXZ, targetPos.z));

      targetLook = _v2.set(
        safePivotX + fwdX * 45,
        pivotY + fwdY * 45,
        safePivotZ + fwdZ * 45,
      );

      if (this.ads) {
        targetFov = scope === 8 ? 14 : scope === 4 ? 22 : scope === 2 ? 34 : 46;
      } else if (this.activeZiplineIdx >= 0) {
        targetFov = 70;
      } else if (this.sprinting) {
        targetFov = 68;
      } else if (this.sliding) {
        targetFov = 72;
      }
    }

    if (this.cameraShake > 0.005) {
      targetPos.x += (Math.random() - 0.5) * this.cameraShake;
      targetPos.y += (Math.random() - 0.5) * this.cameraShake;
    }

    const posDamp = this.ads || this.firingHeld ? 34 : 24;
    const lookDamp = this.ads || this.firingHeld ? 38 : 26;
    this.camCurPos.x = THREE.MathUtils.damp(this.camCurPos.x, targetPos.x, posDamp, dt);
    this.camCurPos.y = THREE.MathUtils.damp(this.camCurPos.y, targetPos.y, posDamp, dt);
    this.camCurPos.z = THREE.MathUtils.damp(this.camCurPos.z, targetPos.z, posDamp, dt);
    this.camCurLook.x = THREE.MathUtils.damp(this.camCurLook.x, targetLook.x, lookDamp, dt);
    this.camCurLook.y = THREE.MathUtils.damp(this.camCurLook.y, targetLook.y, lookDamp, dt);
    this.camCurLook.z = THREE.MathUtils.damp(this.camCurLook.z, targetLook.z, lookDamp, dt);

    this.camera.position.copy(this.camCurPos);
    this.camera.lookAt(this.camCurLook);

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 13, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private finishMatch(booyah: boolean) {
    if (this.finished) return;
    this.finished = true;
    this.firingHeld = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    const aliveEnemies = this.bots.filter((b) => b.alive && b.team === 'enemy').length;
    const placement = booyah ? 1 : aliveEnemies + 1;
    const rawGold = this.mode.id === 'training' ? 50 : (booyah ? 520 : 100) + this.kills * 75 + Math.round(this.damageDealt * 0.12);
    const goldEarned = this.equippedLoadout === 'bounty' ? Math.round(rawGold * 1.5) : rawGold;
    const rubyEarned = this.mode.id === 'training' ? 0 : booyah ? 28 : Math.min(12, this.kills * 2);
    const expEarned = this.mode.id === 'training' ? 20 : (booyah ? 200 : 50) + this.kills * 32;
    const rankDelta = this.mode.ranked ? (booyah ? 48 : Math.max(-24, Math.round(14 - placement * 2.5 + this.kills * 7))) : 0;

    this.matchResult = {
      booyah,
      placement,
      totalPlayers: this.totalPlayers,
      kills: this.kills,
      damage: this.damageDealt,
      headshots: this.headshots,
      goldEarned,
      rubyEarned,
      expEarned,
      rankDelta,
      survivalSec: Math.round(this.survivalSec),
    };

    if (booyah) {
      audio.victory();
      this.booyahSlowMoTimer = 6.0;
      this.booyahOrbitAngle = this.yaw + Math.PI;
      this.booyahBurstTimer = 0.05;
      this.activeZiplineIdx = -1;
    } else {
      audio.defeat();
    }

    this.onMatchEnd?.(this.matchResult);
    this.emitHud();
  }

  private emitHud() {
    const aliveEnemies = this.bots.filter((b) => b.alive && b.team === 'enemy').length;
    const aliveAllies = this.bots.filter((b) => b.alive && b.team === 'ally').length + (this.playerDownedInCs ? 0 : 1);
    const entities: MinimapEntity[] = [];
    const scanActive = (this.operator.id === 'vex' && this.skillActiveLeft > 0) || this.uavTimeLeft > 0;

    let bountyTarget: { name: string; distanceM: number; timeLeft: number } | null = null;
    this.bots.forEach((b) => {
      if (!b.alive) return;
      if (b.team === 'ally') {
        entities.push({
          x: b.x / this.arenaHalf,
          z: b.z / this.arenaHalf,
          type: 'ally',
        });
        return;
      }
      const dist = Math.hypot(b.x - this.px, b.z - this.pz);
      if (this.bountyBotId === b.id && this.bountyTimer > 0) {
        entities.push({
          x: b.x / this.arenaHalf,
          z: b.z / this.arenaHalf,
          type: 'bounty',
        });
        bountyTarget = {
          name: b.name,
          distanceM: Math.round(dist),
          timeLeft: Math.ceil(this.bountyTimer),
        };
        return;
      }
      const isFiring = this.elapsed - b.lastFiredTime < 1.2;
      const isMovingClose = dist < 24 && Math.hypot(b.vx, b.vz) > 2.2;
      if (isFiring || this.uavTimeLeft > 0 || (scanActive && dist < 88) || isMovingClose || dist < 34 || this.mode.id === 'training') {
        entities.push({
          x: b.x / this.arenaHalf,
          z: b.z / this.arenaHalf,
          type: isFiring ? 'firing' : scanActive ? 'scan' : isMovingClose ? 'footstep' : 'bot',
        });
      }
    });

    this.airdrops.forEach((ad) => {
      if (!ad.opened) entities.push({ x: ad.x / this.arenaHalf, z: ad.z / this.arenaHalf, type: 'airdrop' });
    });
    this.vehicles.forEach((v) => {
      if (!v.destroyed && v !== this.activeVehicle) entities.push({ x: v.x / this.arenaHalf, z: v.z / this.arenaHalf, type: 'vehicle' });
    });
    this.vendings.forEach((vm) => {
      entities.push({ x: vm.x / this.arenaHalf, z: vm.z / this.arenaHalf, type: 'vending' });
    });
    this.launchPads.forEach((lp) => {
      entities.push({ x: lp.x / this.arenaHalf, z: lp.z / this.arenaHalf, type: 'launchpad' });
    });
    this.mushrooms.forEach((m) => {
      if (!m.eaten) entities.push({ x: m.x / this.arenaHalf, z: m.z / this.arenaHalf, type: 'mushroom' });
    });
    this.warChests.forEach((ch) => {
      if (!ch.opened) entities.push({ x: ch.x / this.arenaHalf, z: ch.z / this.arenaHalf, type: 'chest' });
    });
    this.infoBoxes.forEach((ib) => {
      if (!ib.used) entities.push({ x: ib.x / this.arenaHalf, z: ib.z / this.arenaHalf, type: 'infobox' });
    });
    this.cyberMushrooms.forEach((cm) => {
      if (!cm.used) entities.push({ x: cm.x / this.arenaHalf, z: cm.z / this.arenaHalf, type: 'cyber' });
    });
    this.supplyDrones.forEach((dr) => {
      if (dr.state !== 'looted') entities.push({ x: dr.x / this.arenaHalf, z: dr.z / this.arenaHalf, type: 'drone' });
    });
    this.landmines.forEach((lm) => {
      entities.push({ x: lm.x / this.arenaHalf, z: lm.z / this.arenaHalf, type: 'mine' });
    });
    this.bonfires.forEach((bf) => {
      entities.push({ x: bf.x / this.arenaHalf, z: bf.z / this.arenaHalf, type: 'bonfire' });
    });
    if (this.arsenalVault && !this.arsenalVault.opened) {
      entities.push({ x: this.arsenalVault.x / this.arenaHalf, z: this.arsenalVault.z / this.arenaHalf, type: 'arsenal' });
    }
    this.loots.forEach((l) => {
      if (l.isDeathBox) entities.push({ x: l.x / this.arenaHalf, z: l.z / this.arenaHalf, type: 'deathbox' });
    });
    this.gloos.forEach((g) => {
      entities.push({ x: g.x / this.arenaHalf, z: g.z / this.arenaHalf, type: 'gloo' });
    });

    let waypoint: MapWaypoint | null = null;
    if (this.waypointPos) {
      const dx = this.waypointPos.x - this.px;
      const dz = this.waypointPos.z - this.pz;
      waypoint = {
        normX: this.waypointPos.x / this.arenaHalf,
        normZ: this.waypointPos.z / this.arenaHalf,
        distanceM: Math.round(Math.hypot(dx, dz)),
        // Positive angle = waypoint is to the player's RIGHT on screen
        angleRel: this.yaw - Math.atan2(dx, dz),
      };
    }

    const activeSlot = this.slots[this.activeSlot];
    const activeDef = WEAPONS[activeSlot.weapon];
    const gy = groundHeightAt(this.px, this.pz, this.mapId);
    const inSmoke = this.smokeClouds.some((s) => Math.hypot(this.px - s.x, this.pz - s.z) < s.radius);

    const isId = this.settings.language === 'id';
    const healLabel =
      this.healKind === 'medkit'
        ? (isId ? 'MEMAKAI MEDKIT...' : 'USING MEDKIT...')
        : this.healKind === 'inhaler'
          ? (isId ? 'MEMAKAI INHALER...' : 'USING INHALER...')
          : (isId ? 'REPAIR ARMOR...' : 'REPAIRING ARMOR...');

    const state: MatchHudState = {
      active: !this.finished,
      modeId: this.mode.id,
      modeTitle: this.mode.title,
      mapId: this.mapId,
      mapName: MAP_LABELS[this.mapId],
      arenaHalf: this.arenaHalf,
      phase: this.phase,
      altitude: Math.max(0, Math.round(this.py - gy)),
      dropSpeed: this.dropSpeed,
      planeNormPath: this.mode.hasDropPlane
        ? {
            x1: this.planeStart.x / this.arenaHalf,
            z1: this.planeStart.y / this.arenaHalf,
            x2: this.planeEnd.x / this.arenaHalf,
            z2: this.planeEnd.y / this.arenaHalf,
          }
        : null,
      pois: MAP_POIS[this.mapId].map((p) => ({
        name: p.name,
        normX: p.x / this.arenaHalf,
        normZ: p.z / this.arenaHalf,
        tier: p.tier,
      })),
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      ep: Math.round(this.ep),
      maxEp: this.maxEp,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      armorLv: this.armorLv,
      helmetLv: this.helmetLv,
      medkits: this.medkits,
      inhalers: this.inhalers,
      repairKits: this.repairKits,
      glooWalls: this.glooWalls,
      frags: this.frags,
      smokes: this.smokes,
      kills: this.kills,
      damage: this.damageDealt,
      headshots: this.headshots,
      alive: this.isCs ? aliveEnemies + aliveAllies : aliveEnemies + (this.hp > 0 ? 1 : 0),
      totalPlayers: this.totalPlayers,
      timeLeft: Math.ceil(this.timeLeft),
      zonePhase: this.zonePhaseIdx + 1,
      zoneShrinking: this.zoneShrinking,
      zoneTimer: Math.max(0, Math.ceil(this.zonePhaseTimer)),
      zoneDamageDps: this.zoneDamageDps,
      zoneRadius: Math.round(this.zoneRadius),
      zoneTargetRadius: Math.round(this.zoneTargetRadius),
      zoneNormX: this.zoneX / this.arenaHalf,
      zoneNormZ: this.zoneZ / this.arenaHalf,
      zoneNormR: this.zoneRadius / this.arenaHalf,
      targetZoneNormX: this.zoneTargetX / this.arenaHalf,
      targetZoneNormZ: this.zoneTargetZ / this.arenaHalf,
      targetZoneNormR: this.zoneTargetRadius / this.arenaHalf,
      inZone: Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ) <= this.zoneRadius,
      activeSlot: this.activeSlot,
      slots: this.slots.map((s) => ({
        weapon: s.weapon,
        skin: s.skin,
        name: WEAPONS[s.weapon].name,
        ammo: s.ammo,
        magSize: this.effectiveMagSize(s),
        reserve: s.reserve,
        chipLv: s.chipLv || 0,
        attachments: { ...s.attachments },
      })),
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - this.reloadTimer / (activeDef.reloadMs / 1000) : 0,
      healing: this.healing,
      healLabel,
      healProgress: this.healing ? 1 - this.healTimer / this.healDuration : 0,
      ads: this.ads,
      activeScope: activeSlot.attachments.scope,
      crouching: this.crouching,
      prone: this.prone,
      sliding: this.sliding,
      sprinting: this.sprinting,
      pointerLocked: this.pointerLocked,
      aimLocked: this.aimLocked,
      aimLockHead: this.aimLockHead,
      hitmarker: this.hitmarker,
      damageFlash: this.damageFlash,
      damageIndicators: [...this.damageIndicators],
      streakBanner: this.streakBanner ? { ...this.streakBanner } : null,
      playerNormX: this.px / this.arenaHalf,
      playerNormZ: this.pz / this.arenaHalf,
      playerYaw: this.yaw,
      minimapEntities: entities,
      waypoint,
      killFeed: [...this.killFeed],
      floatingDamages: [...this.floatingDamages],
      lootPrompt: this.pendingLootNearby ? this.pendingLootNearby.label : null,
      vehiclePrompt: !this.activeVehicle && this.nearbyVehicle ? (isId ? `Masuk ${this.nearbyVehicle.name} (E)` : `Drive ${this.nearbyVehicle.name} (E)`) : null,
      ziplinePrompt: this.activeZiplineIdx >= 0
        ? (isId ? 'Turun Zipline (Space)' : 'Exit Zipline (Space)')
        : this.nearbyZipline
          ? (isId ? 'Naik Zipline (E)' : 'Ride Zipline (E)')
          : null,
      interactPrompt: this.nearbySpecial
        ? this.nearbySpecial.kind === 'chest'
          ? (isId ? 'Buka War Chest (E)' : 'Open War Chest (E)')
          : this.nearbySpecial.kind === 'infobox'
            ? (isId ? 'Scan Info Box (E)' : 'Scan Info Box (E)')
            : this.arsenalKeys > 0
              ? (isId ? 'Buka Arsenal [KUNCI] (E)' : 'Unlock Arsenal [KEY] (E)')
              : (isId ? 'Buka Arsenal [400 Koin] (E)' : 'Unlock Arsenal [400c] (E)')
        : null,
      onZipline: this.activeZiplineIdx >= 0,
      mines: this.mines,
      bonfires: this.bonfiresCount,
      jumpShoesLeft: Math.ceil(this.jumpShoesLeft),
      speedSurgeLeft: Math.ceil(this.speedSurgeLeft),
      bonfireActive: this.bonfires.some((bf) => (this.px - bf.x) ** 2 + (this.pz - bf.z) ** 2 < 36),
      forecastZone: this.zoneForecastPos
        ? {
            x: this.zoneForecastPos.x / this.arenaHalf,
            z: this.zoneForecastPos.z / this.arenaHalf,
            r: this.zoneForecastPos.r / this.arenaHalf,
          }
        : null,
      reviveCards: this.reviveCards,
      arsenalKeys: this.arsenalKeys,
      redZone: this.redZoneActive
        ? {
            x: this.redZoneX / this.arenaHalf,
            z: this.redZoneZ / this.arenaHalf,
            r: this.redZoneRadius / this.arenaHalf,
          }
        : null,
      blueZone: this.blueZonePos
        ? {
            x: this.blueZonePos.x / this.arenaHalf,
            z: this.blueZonePos.z / this.arenaHalf,
            r: this.blueZonePos.r / this.arenaHalf,
          }
        : null,
      vehicle: this.activeVehicle
        ? {
            inVehicle: true,
            name: this.activeVehicle.name,
            speedKmh: Math.round(Math.abs(this.activeVehicle.speed) * 3.8),
            hp: Math.round(this.activeVehicle.hp),
            maxHp: this.activeVehicle.maxHp,
            boosting: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
          }
        : null,
      operatorSkill: {
        id: this.operator.id,
        name: this.operator.name,
        skillName: this.operator.skillName,
        cooldownLeft: Math.ceil(this.skillCooldown),
        cooldownMax: this.operator.cooldownSec,
        activeLeft: Math.ceil(this.skillActiveLeft),
        color: this.operator.color,
      },
      scanActive,
      uavTimeLeft: Math.ceil(this.uavTimeLeft),
      bountyTarget,
      coins: this.coins,
      vendingNearby: this.vendingNearby,
      inSmoke,
      csState: this.isCs
        ? {
            round: this.csRound,
            playerWins: this.csPlayerWins,
            enemyWins: this.csEnemyWins,
            roundsToWin: this.csRoundsToWin,
            cash: this.csCash,
            buyTimeLeft: Math.max(0, Math.ceil(this.csBuyTimer)),
            roundTimer: Math.max(0, Math.ceil(this.csRoundTimer)),
            aliveAllies,
            aliveEnemies,
            lossStreak: this.csLossStreak,
            weaponPairLabel: this.csWeaponPairLabel,
            roundResult: this.csRoundResult,
          }
        : null,
      fps: this.currentFps,
      paused: this.paused,
      finished: this.finished,
      result: this.matchResult,
    };

    this.onHudUpdate(state);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDown);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    if (document.pointerLockElement === dom) {
      document.exitPointerLock?.();
    }
    this.playerRig.dispose();
    this.bots.forEach((b) => b.rig.dispose());
    this.remoteActors.forEach((a) => a.rig.dispose());
    this.remoteActors.clear();
    this.smokeClouds.forEach((s) => disposeSafe(s.group));
    disposeSafe(this.scene);
    this.bulletGeo.dispose();
    this.bulletPlayerMat.dispose();
    this.bulletEnemyMat.dispose();
    this.grenadeGeo.dispose();
    this.fragMat.dispose();
    this.smokeCanMat.dispose();
    this.particleGeo.dispose();
    this.shockwaveGeo.dispose();
    this.strikeRingGeo.dispose();
    this.strikeBeamGeo.dispose();
    this.glooGeo.dispose();
    this.smokePuffGeo.dispose();
    this.sparkMat.dispose();
    this.fireMat.dispose();
    this.bloodMat.dispose();
    this.glooSparkMat.dispose();
    this.dustMat.dispose();
    this.glooMat.dispose();
    this.botById.clear();
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    this.renderer.dispose();
  }
}
