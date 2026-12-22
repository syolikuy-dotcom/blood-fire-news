import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BOT_NAMES,
  CS_BUY_ITEMS,
  DEFAULT_SETTINGS,
  GAME_MODES,
  LONE_WOLF_LOADOUTS,
  MAP_LABELS,
  MAP_POIS,
  OPERATORS,
  WEAPONS,
} from '../data/catalog';
import { audio } from '../services/audio';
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
  createConcreteTexture,
  createContactShadowTexture,
  createContainerTexture,
  createCrateTexture,
  createSkyGradientTexture,
  createTerrainTexture,
  detectSoftwareWebGL,
} from './textures';
import {
  buildDeathBox,
  buildExplosiveBarrel,
  buildParachuteCanopy,
  buildSandbagWall,
  buildTacticalBuggy,
  buildTransportPlane,
  buildWatchtower,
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
  dist: number;
  maxRange: number;
  isPlayer: boolean;
  ownerId: string;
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
  if (mapId === 'pulau-api') return 125;
  if (mapId === 'iron-cage') return 42;
  return 86;
}

function groundHeightAt(x: number, z: number, mapId: MapId): number {
  if (mapId === 'factory' || mapId === 'iron-cage') {
    return 0;
  }
  const dist = Math.hypot(x, z);
  const edgeBoost = Math.max(0, (dist - 92) * 0.09);
  if (mapId === 'lembah-merah') {
    return Math.sin(x * 0.045) * Math.cos(z * 0.045) * 1.45 + Math.sin((x + z) * 0.025) * 0.9 + edgeBoost;
  }
  return Math.sin(x * 0.036) * Math.cos(z * 0.036) * 1.2 + Math.cos(x * 0.075 - z * 0.04) * 0.45 + edgeBoost;
}

const ZONE_PHASES = [
  { wait: 26, shrink: 28, ratio: 0.65, dps: 2 },
  { wait: 22, shrink: 26, ratio: 0.42, dps: 5 },
  { wait: 18, shrink: 24, ratio: 0.25, dps: 9 },
  { wait: 14, shrink: 22, ratio: 0.13, dps: 14 },
  { wait: 10, shrink: 18, ratio: 0.06, dps: 22 },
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

  // CS Mode Economy
  private isCs = false;
  private csRound = 1;
  private csPlayerWins = 0;
  private csEnemyWins = 0;
  private csRoundsToWin = 3;
  private csCash = 900;
  private csBuyTimer = 12;
  private csRoundResult: string | null = null;
  private csResetTimer = 0;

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
  private hp = 100;
  private maxHp = 100;
  private ep = 65;
  private maxEp = 100;
  private armor = 60;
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

  // 5-Phase Safe Zone state
  private zonePhaseIdx = 0;
  private zoneShrinking = false;
  private zonePhaseTimer = 26;
  private zoneX = 0;
  private zoneZ = 0;
  private zoneRadius = 122;
  private zoneStartX = 0;
  private zoneStartZ = 0;
  private zoneStartR = 122;
  private zoneTargetX = 0;
  private zoneTargetZ = 0;
  private zoneTargetRadius = 80;
  private zoneDamageDps = 2;
  private zoneMesh!: THREE.Mesh;
  private zoneTickTimer = 0;
  private timeLeft = 240;
  private survivalSec = 0;
  private airdropTimer = 26;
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
  private bulletGeo = new THREE.SphereGeometry(0.11, 6, 6);
  private bulletPlayerMat = new THREE.MeshBasicMaterial({ color: '#ffea5c' });
  private bulletEnemyMat = new THREE.MeshBasicMaterial({ color: '#ff4238' });
  private grenadeGeo = new THREE.SphereGeometry(0.18, 10, 10);
  private fragMat = new THREE.MeshStandardMaterial({ color: '#2b3d2c', roughness: 0.45, metalness: 0.55 });
  private smokeCanMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4, metalness: 0.65 });
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private sparkMat = new THREE.MeshBasicMaterial({ color: '#ffd066' });
  private fireMat = new THREE.MeshBasicMaterial({ color: '#ff6a1a' });
  private bloodMat = new THREE.MeshBasicMaterial({ color: '#e0202a' });
  private glooSparkMat = new THREE.MeshBasicMaterial({ color: '#38e8ff' });
  private dustMat = new THREE.MeshBasicMaterial({ color: '#b8a990' });
  private glooMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#0891b2',
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.18,
    transparent: true,
    opacity: 0.84,
  });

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
      operatorSkill?: OperatorSkillId;
      equippedPet?: PetId;
      equippedLoadout?: LoadoutPerkId;
      settings?: GameSettings;
      onHudUpdate: (state: MatchHudState) => void;
      onMatchEnd?: (result: NonNullable<MatchHudState['result']>) => void;
    },
  ) {
    this.container = container;
    this.mode = GAME_MODES.find((m) => m.id === opts.modeId) || GAME_MODES[0];
    this.mapId = this.mode.mapId;
    this.arenaHalf = mapSizeFor(this.mapId);
    this.playerLook = opts.playerLook;
    this.playerNickname = opts.playerNickname;
    this.operator = OPERATORS.find((o) => o.id === (opts.operatorSkill || 'kira')) || OPERATORS[0];
    this.equippedPet = opts.equippedPet || 'falco';
    this.equippedLoadout = opts.equippedLoadout || 'armor-crate';
    this.settings = opts.settings || { ...DEFAULT_SETTINGS };
    this.onHudUpdate = opts.onHudUpdate;
    this.onMatchEnd = opts.onMatchEnd;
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
    this.slots = [
      this.makeSlot(primary.weapon, primary.skin),
      this.makeSlot(secondary, 0),
      this.makeSlot(this.isCs ? 'mp40' : 'kar98k', 0),
    ];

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
    this.renderer.toneMappingExposure = 1.1;
    const dprCap = gfx === 'max' ? 2 : gfx === 'high' ? 1.5 : gfx === 'medium' ? 1.25 : 1;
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
        ? { top: '#2c4f82', mid: '#8cb3d9', horiz: '#f0b68a', fog: '#c7a994' }
        : this.mapId === 'lembah-merah'
          ? { top: '#3c1e2a', mid: '#a84f3a', horiz: '#e59a62', fog: '#b87654' }
          : this.mapId === 'iron-cage'
            ? { top: '#181c28', mid: '#38222c', horiz: '#73383f', fog: '#482d38' }
            : { top: '#2c3545', mid: '#566478', horiz: '#9ca8b5', fog: '#7c8796' };

    this.scene.background = createSkyGradientTexture(skyColors.top, skyColors.mid, skyColors.horiz);
    this.scene.fog = new THREE.Fog(skyColors.fog, 68, gfx === 'low' ? 195 : 260);

    this.camera = new THREE.PerspectiveCamera(
      62,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.25,
      gfx === 'low' ? 300 : 420,
    );

    if (!this.isSoftwareGl && gfx !== 'low') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    this.setupLighting(skyColors.horiz);
    this.buildWorld();
    this.buildZoneWall();
    this.initNextZoneTarget();

    const isLoneWolf = this.mode.id === 'lone-wolf';
    if (isLoneWolf) {
      const pair = LONE_WOLF_LOADOUTS[0];
      this.slots = [this.makeSlot(pair[0], primary.skin), this.makeSlot(pair[1], 0)];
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
    this.spawnBots();

    // Start in Drop Plane for BR modes, Buy Phase for CS modes, Instant Combat for Lone Wolf / Training
    if (this.mode.hasDropPlane) {
      this.startDropPlane();
    } else if (isLoneWolf) {
      this.phase = 'combat';
      this.csBuyTimer = 0;
    } else if (this.isCs) {
      this.phase = 'buy';
      this.csBuyTimer = 12;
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
    return {
      weapon,
      skin,
      ammo: def.magSize,
      reserve: Math.round(def.reserveMax * reserveMult),
      attachments: {
        muzzle: 'none',
        scope: def.defaultScope || 1,
        mag: 1,
        grip: 'none',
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
    const hemi = new THREE.HemisphereLight('#c4dcf5', '#4a3d31', gfx === 'low' ? 1.35 : 1.08);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff0d2', gfx === 'low' ? 2.1 : 2.4);
    sun.position.set(68, 92, 54);
    const wantShadows = !this.isSoftwareGl && gfx !== 'low' && this.settings.shadows;
    if (wantShadows) {
      sun.castShadow = true;
      const shSize = gfx === 'max' ? 1024 : 512;
      sun.shadow.mapSize.set(shSize, shSize);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 240;
      const d = this.arenaHalf * 0.78;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0008;
      sun.shadow.normalBias = 0.04;
    }
    this.sunLight = sun;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(horizColor, 0.5);
    fill.position.set(-50, 26, -40);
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

    // Horizon ocean ring on Pulau Api
    if (this.mapId === 'pulau-api') {
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(360, 48),
        new THREE.MeshStandardMaterial({ color: '#1a4966', roughness: 0.18, metalness: 0.35 }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = -2.2;
      this.scene.add(water);
    }

    const concreteTex = createConcreteTexture();
    concreteTex.anisotropy = maxAniso;
    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.85,
      metalness: 0.08,
    });
    const crateTex = createCrateTexture();
    crateTex.anisotropy = maxAniso;
    const crateMat = new THREE.MeshStandardMaterial({
      map: crateTex,
      roughness: 0.82,
      metalness: 0.06,
    });
    const cRedTex = createContainerTexture('#8c2824');
    cRedTex.anisotropy = maxAniso;
    const cBlueTex = createContainerTexture('#214a6b');
    cBlueTex.anisotropy = maxAniso;
    const cGreenTex = createContainerTexture('#2e4f34');
    cGreenTex.anisotropy = maxAniso;
    const contRed = new THREE.MeshStandardMaterial({ map: cRedTex, roughness: 0.58, metalness: 0.45 });
    const contBlue = new THREE.MeshStandardMaterial({ map: cBlueTex, roughness: 0.58, metalness: 0.45 });
    const contGreen = new THREE.MeshStandardMaterial({ map: cGreenTex, roughness: 0.6, metalness: 0.42 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#2b2f38', roughness: 0.65, metalness: 0.32 });

    const addBuilding = (x: number, z: number, w: number, h: number, d: number, mat: THREE.Material, hasRoof = false) => {
      const gy = groundHeightAt(x, z, this.mapId);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, gy + h / 2, z);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      if (hasRoof) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.38, d + 0.55), roofMat);
        roof.position.set(x, gy + h + 0.19, z);
        roof.castShadow = !this.isSoftwareGl;
        roof.receiveShadow = true;
        this.scene.add(roof);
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
      addBuilding(0, -16, 14, 5.8, 8, concreteMat, true);
      addBuilding(-28, -22, 10, 4.5, 7, concreteMat, true);
      addBuilding(26, -8, 9, 4.2, 4, contRed);
      addBuilding(-22, 22, 10, 4.2, 4, contBlue);
      addBuilding(24, 26, 12, 5.5, 8, concreteMat, true);
      addTower(-10, 8);
      addTower(32, -26);
      addSandbags(0, 12, 0);
      addSandbags(-14, -4, Math.PI / 2);
      addSandbags(14, 14, -0.4);
      [[-10, -2], [12, 4], [-2, 18], [8, -28], [-34, -4], [34, 8], [-12, 34]].forEach(([x, z]) =>
        addBuilding(x, z, 2.4, 2.0, 2.4, crateMat),
      );
    } else {
      // Solara Island — sprawling iconic Battle Royale island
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
      // Lookout watchtowers at POIs
      addTower(-14, -64);
      addTower(56, -34);
      addTower(-58, 28);
      addTower(16, 4);
      // Sandbag lines
      addSandbags(-10, 6, 0.3);
      addSandbags(10, -2, -0.4);
      addSandbags(36, 20, Math.PI / 2);
      addSandbags(-36, 6, 0.15);
      addSandbags(2, 28, 0);
      // Scattered tactical cover crates
      [
        [-12, -2], [10, 6], [-6, 28], [16, -24], [-28, -4], [32, -8],
        [4, 46], [-48, -6], [52, -40], [-42, 34], [22, 36], [-8, -36],
        [40, 42], [-22, -42],
      ].forEach(([x, z]) => addBuilding(x, z, 2.5, 2.1, 2.5, crateMat));
    }

    // Instanced trees (skip on indoor/industrial maps)
    if (this.mapId !== 'factory' && this.mapId !== 'iron-cage') {
      const baseCount = this.mapId === 'pulau-api' ? 62 : 40;
      const treeCount = this.settings.graphics === 'low' ? Math.round(baseCount * 0.65) : baseCount;
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.4, 5);
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3624', roughness: 0.94 });
      const foliageGeo = new THREE.ConeGeometry(1.9, 4.8, 6);
      const foliageMat = new THREE.MeshStandardMaterial({
        color: this.mapId === 'lembah-merah' ? '#6d4a30' : '#2e5932',
        roughness: 0.88,
      });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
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
        const sc = 0.85 + Math.random() * 0.48;
        dummy.position.set(x, gy + 1.6 * sc, z);
        dummy.scale.set(sc, sc, sc);
        dummy.rotation.y = Math.random() * Math.PI * 2;
        dummy.updateMatrix();
        trunks.setMatrixAt(placed, dummy.matrix);

        dummy.position.set(x, gy + 4.3 * sc, z);
        dummy.scale.set(sc, sc * (0.9 + Math.random() * 0.25), sc);
        dummy.updateMatrix();
        foliage.setMatrixAt(placed, dummy.matrix);

        tint.setHSL(this.mapId === 'lembah-merah' ? 0.08 : 0.31, 0.34, 0.32 + Math.random() * 0.14);
        foliage.setColorAt(placed, tint);

        this.colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55, height: gy + 4 });
        placed++;
      }
      trunks.count = placed;
      foliage.count = placed;
      trunks.computeBoundingSphere();
      foliage.computeBoundingSphere();
      if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
      this.scene.add(trunks, foliage);
    }

    // Perimeter cliffs / rocks
    const rockCount = 46;
    const rockGeo = new THREE.DodecahedronGeometry(4.5, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: this.mapId === 'lembah-merah' ? '#6b4232' : '#4a4e57',
      roughness: 0.94,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dRock = new THREE.Object3D();
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2;
      const dist = this.arenaHalf + 14 + Math.random() * 14;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const gy = groundHeightAt(x, z, this.mapId);
      dRock.position.set(x, gy + 2.5, z);
      dRock.scale.set(1.5 + Math.random() * 1.4, 1.1 + Math.random() * 1.8, 1.4 + Math.random() * 1.2);
      dRock.rotation.set(Math.random() * 0.5, a, Math.random() * 0.4);
      dRock.updateMatrix();
      rocks.setMatrixAt(i, dRock.matrix);
    }
    rocks.computeBoundingSphere();
    this.scene.add(rocks);
  }

  private buildZoneWall() {
    const geo = new THREE.CylinderGeometry(1, 1, 80, 48, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: '#19d8ff',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneMesh = new THREE.Mesh(geo, mat);
    this.zoneMesh.position.set(this.zoneX, 32, this.zoneZ);
    this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
    this.scene.add(this.zoneMesh);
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
      this.addKillFeed('PESAWAT', `${this.playerNickname} terjun!`, 'DROP', false, true);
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
            { x: 42, z: -8, c: '#3d5266' },
            { x: -16, z: -34, c: '#5c5433' },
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
        hp: 260,
        maxHp: 260,
        destroyed: false,
      });
    });
  }

  private spawnBarrels() {
    const count = this.mapId === 'pulau-api' ? 14 : 8;
    for (let i = 0; i < count; i++) {
      const pt = this.findSafeSpot(8, this.arenaHalf * 0.72);
      const mesh = buildExplosiveBarrel();
      const gy = groundHeightAt(pt.x, pt.z, this.mapId);
      mesh.position.set(pt.x, gy, pt.z);
      this.scene.add(mesh);
      this.barrels.push({ id: this.nextId++, mesh, x: pt.x, y: gy, z: pt.z, hp: 40, exploded: false });
    }
  }

  private spawnInitialLoots() {
    const count = this.mapId === 'pulau-api' ? 36 : 20;
    const pool: WeaponId[] = ['m4a1', 'ak47', 'scar', 'mp40', 'p90', 'm1887', 'kar98k', 'deagle'];
    for (let i = 0; i < count; i++) {
      const pt = this.findSafeSpot(8, this.arenaHalf * 0.78);
      const roll = Math.random();
      if (roll < 0.24) {
        const w = pool[Math.floor(Math.random() * pool.length)];
        this.spawnLootItem(pt.x, pt.z, 'weapon', WEAPONS[w].name, w);
      } else if (roll < 0.36) {
        this.spawnLootItem(pt.x, pt.z, 'medkit', 'Medkit');
      } else if (roll < 0.45) {
        this.spawnLootItem(pt.x, pt.z, 'inhaler', 'EP Inhaler');
      } else if (roll < 0.55) {
        this.spawnLootItem(pt.x, pt.z, 'gloo', 'Gloo Wall');
      } else if (roll < 0.63) {
        this.spawnLootItem(pt.x, pt.z, 'frag', 'Frag Grenade');
      } else if (roll < 0.69) {
        this.spawnLootItem(pt.x, pt.z, 'smoke', 'Smoke Grenade');
      } else if (roll < 0.77) {
        const lv = Math.random() > 0.62 ? 3 : 2;
        this.spawnLootItem(pt.x, pt.z, 'vest', `Vest Lv.${lv}`, undefined, lv);
      } else if (roll < 0.84) {
        const lv = Math.random() > 0.62 ? 3 : 2;
        this.spawnLootItem(pt.x, pt.z, 'helmet', `Helm Lv.${lv}`, undefined, lv);
      } else if (roll < 0.9) {
        this.spawnLootItem(pt.x, pt.z, 'att-silencer', 'Silencer');
      } else if (roll < 0.95) {
        this.spawnLootItem(pt.x, pt.z, 'att-mag', 'Extended Mag Lv.2', undefined, 2);
      } else {
        this.spawnLootItem(pt.x, pt.z, 'att-scope', 'Scope 4x', undefined, 4);
      }
    }
  }

  private spawnLootItem(
    x: number,
    z: number,
    type: LootDrop['type'],
    label: string,
    weaponId?: WeaponId,
    level?: number,
  ) {
    const g = type === 'deathbox' ? buildDeathBox() : new THREE.Group();
    if (type !== 'deathbox') {
      const color =
        type === 'medkit'
          ? '#22c55e'
          : type === 'inhaler'
            ? '#eab308'
            : type === 'repair'
              ? '#60a5fa'
              : type === 'gloo'
                ? '#22d3ee'
                : type === 'frag'
                  ? '#f97316'
                  : type === 'smoke'
                    ? '#cbd5e1'
                    : type === 'vest' || type === 'helmet'
                      ? '#38bdf8'
                      : type.startsWith('att-')
                        ? '#a855f7'
                        : '#f5c400';

      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.42, 0.68),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.45, metalness: 0.28 }),
      );
      crate.position.y = 0.25;
      crate.castShadow = !this.isSoftwareGl;
      g.add(crate);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.56, 16),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.05;
      g.add(halo);
    }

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
    const botWeapons: WeaponId[] = ['m4a1', 'ak47', 'scar', 'mp40', 'p90', 'm1887'];
    const botCount = this.mode.botCount;

    for (let i = 0; i < botCount; i++) {
      const look: CharacterLook = {
        hair: ['#1a1a1f', '#522026', '#3e2c20', '#e6e8f0'][i % 4],
        jacket: ['#382428', '#22332a', '#2b3042', '#4c3e26'][i % 4],
        scarf: ['#e0202a', '#f2721a', '#8b4be2', '#2b8ed0'][i % 4],
        pants: '#22262e',
        boots: '#15161a',
        glasses: i % 3 === 0 ? '#111418' : 'none',
      };
      const w = botWeapons[i % botWeapons.length];
      const rig = createCharacterRig(look, true);
      rig.setWeapon(w, 0);

      const spot = this.isCs
        ? { x: (i - (botCount - 1) / 2) * 5.2, z: this.mode.id === 'lone-wolf' ? -24 : -28 + (i % 2) * 4 }
        : this.findSafeSpot(24, this.arenaHalf * 0.8);
      const gy = groundHeightAt(spot.x, spot.z, this.mapId);
      rig.root.position.set(spot.x, gy, spot.z);
      this.scene.add(rig.root);

      const patrol = this.findSafeSpot(8, this.arenaHalf * 0.65);
      this.bots.push({
        id: 'bot-' + (i + 1),
        name: BOT_NAMES[i % BOT_NAMES.length],
        rig,
        x: spot.x,
        y: gy,
        z: spot.z,
        vx: 0,
        vz: 0,
        yaw: 0,
        hp: this.mode.id === 'training' ? 100 : 100,
        maxHp: 100,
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
        team: 'enemy',
      });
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
    this.addKillFeed('AIRDROP', 'Suplai Emas turun!', 'DROP', false, true);
  }

  /* ================= PUBLIC CONTROLS ================= */
  public updateSettings(s: GameSettings) {
    this.settings = { ...s };
    audio.setVolume(s.sfxVolume);
    this.targetFpsCap = s.highFps === 'normal' ? 1 / 61 : 0;
    const dprCap = s.graphics === 'max' ? 2 : s.graphics === 'high' ? 1.5 : s.graphics === 'medium' ? 1.25 : 1;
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
      this.slots[0] = this.makeSlot(item.weaponId, this.slots[0].skin);
      this.activeSlot = 0;
      this.playerRig.setWeapon(item.weaponId, this.slots[0].skin);
    }
    if (item.armorLv) {
      this.armorLv = Math.max(this.armorLv, item.armorLv);
      this.armor = this.maxArmor;
    }
    if (item.helmetLv) {
      this.helmetLv = Math.max(this.helmetLv, item.helmetLv);
    }
    if (item.gloo) this.glooWalls += item.gloo;
    if (item.frag) this.frags += item.frag;
    if (item.smoke) this.smokes += item.smoke;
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
    this.pendingLootNearby = null;
  }

  public toggleVehicle() {
    if (this.finished || this.paused) return;
    if (this.activeVehicle) {
      // Exit cleanly beside vehicle
      this.px = this.activeVehicle.x + Math.cos(this.activeVehicle.yaw) * 2.5;
      this.pz = this.activeVehicle.z - Math.sin(this.activeVehicle.yaw) * 2.5;
      this.py = groundHeightAt(this.px, this.pz, this.mapId);
      this.playerRig.root.visible = true;
      this.activeVehicle = null;
      audio.click(520);
      return;
    }
    if (this.nearbyVehicle && !this.nearbyVehicle.destroyed) {
      this.activeVehicle = this.nearbyVehicle;
      this.playerRig.root.visible = false;
      this.crouching = false;
      this.ads = false;
      audio.click(760);
    }
  }

  public activateOperatorSkill() {
    if (this.finished || this.paused || this.skillCooldown > 0 || this.phase === 'plane') return;
    // Bolt (Rocky) Pet cuts Operator Skill cooldown by 18%
    const cdMult = this.equippedPet === 'rocky' ? 0.82 : 1.0;
    this.skillCooldown = Math.round(this.operator.cooldownSec * cdMult);
    this.skillActiveLeft = this.operator.durationSec;
    audio.skillActivate();

    if (this.operator.id === 'kira') {
      this.ep = Math.min(this.maxEp, this.ep + 35);
      this.addKillFeed('SKILL', `${this.operator.skillName} aktif!`, 'KIRA', false, true);
    } else if (this.operator.id === 'aegis') {
      this.armor = Math.min(this.maxArmor, this.armor + 45);
      this.addKillFeed('SKILL', `${this.operator.skillName} aktif!`, 'AEGIS', false, true);
    } else if (this.operator.id === 'alvaro') {
      this.addKillFeed('SKILL', `Overcharge Ledakan +35%!`, 'ALVARO', false, true);
    } else if (this.operator.id === 'vex') {
      this.addKillFeed('SKILL', `Pulsa Radar — Musuh Terdeteksi!`, 'VEX', false, true);
    }
    this.spawnShockwave(this.px, this.py + 0.4, this.pz, this.operator.color, 9);
  }

  public throwGrenade(kind: 'frag' | 'smoke') {
    if (this.finished || this.paused || this.phase === 'plane' || this.phase === 'buy') return;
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
  }

  public deployGlooWall() {
    if (this.finished || this.paused || this.glooWalls <= 0 || this.phase !== 'combat') return;
    this.glooWalls--;
    audio.glooWall();

    const dist = 3.2;
    const x = this.px + Math.sin(this.yaw) * dist;
    const z = this.pz + Math.cos(this.yaw) * dist;
    const gy = groundHeightAt(x, z, this.mapId);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.55, 0.48), this.glooMat);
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
  }

  public useMedkit() {
    if (this.finished || this.paused || this.healing || this.medkits <= 0 || this.hp >= this.maxHp) return;
    this.healing = true;
    this.healKind = 'medkit';
    this.healDuration = 2.4;
    this.healTimer = 2.4;
    audio.click(540);
  }

  public useInhaler() {
    if (this.finished || this.paused || this.healing || this.inhalers <= 0) return;
    if (this.hp >= this.maxHp && this.ep >= this.maxEp) return;
    this.healing = true;
    this.healKind = 'inhaler';
    this.healDuration = 1.05;
    this.healTimer = 1.05;
    audio.click(720);
  }

  public useRepairKit() {
    if (this.finished || this.paused || this.healing || this.repairKits <= 0 || this.armor >= this.maxArmor) return;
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

  public toggleAds() {
    this.ads = !this.ads;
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
    if (this.activeVehicle) return;
    if (this.prone) {
      this.prone = false;
      audio.click(520);
      return;
    }
    if (this.grounded && !this.finished && !this.paused) {
      this.pvy = 8.4;
      this.grounded = false;
      this.crouching = false;
      this.sliding = false;
      audio.step();
    }
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  public addAimDelta(dx: number, dy: number) {
    const sensMult = this.ads ? 0.002 * this.settings.adsSensitivity : 0.0033 * this.settings.sensitivity;
    this.yaw -= dx * sensMult;
    this.pitch = Math.max(-0.55, Math.min(0.68, this.pitch + dy * sensMult));
  }

  public setFiring(active: boolean) {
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
  }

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
      if (this.nearbyVehicle || this.activeVehicle) this.toggleVehicle();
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

      // Adaptive Dynamic Resolution keeps gameplay responsive on weaker GPUs
      if (this.settings.autoResolution && !this.paused && !this.finished) {
        if (this.currentFps < 40) {
          this.slowFrames++;
          this.fastFrames = 0;
          if (this.slowFrames >= 2 && this.dynScale > 0.65) {
            this.dynScale = Math.max(0.65, this.dynScale - 0.12);
            this.renderer.setPixelRatio(Math.max(0.65, this.baseDpr * this.dynScale));
            this.slowFrames = 0;
          }
        } else if (this.currentFps > 58) {
          this.fastFrames++;
          this.slowFrames = 0;
          if (this.fastFrames >= 5 && this.dynScale < 1) {
            this.dynScale = Math.min(1, this.dynScale + 0.08);
            this.renderer.setPixelRatio(this.baseDpr * this.dynScale);
            this.fastFrames = 0;
          }
        }
      }
    }

    if (!this.paused && !this.finished) {
      this.update(dt);
      // Throttle shadow map rebuilds so static scene shadows don't stall every frame
      if (this.renderer.shadowMap.enabled) {
        this.shadowAccum += dt;
        if (this.shadowAccum >= 0.22) {
          this.shadowAccum = 0;
          this.renderer.shadowMap.needsUpdate = true;
        }
      }
    }
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    // Emit HUD snapshot ~12-13 Hz so React never chokes 60/120Hz WebGL rendering
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.frameId = requestAnimationFrame(this.loop);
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
    if (this.streakBanner) {
      this.streakBanner.life -= dt;
      if (this.streakBanner.life <= 0) this.streakBanner = null;
    }

    // Buy phase (CS modes)
    if (this.phase === 'buy') {
      this.csBuyTimer -= dt;
      if (this.csBuyTimer <= 0) {
        this.phase = 'combat';
        audio.matchStart();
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
    if (this.ep > 0 && this.hp < this.maxHp) {
      const conv = Math.min(this.ep, 2.2 * dt);
      this.ep -= conv;
      this.hp = Math.min(this.maxHp, this.hp + conv);
    }

    if (this.activeVehicle) {
      this.updateVehicleDrive(dt);
    } else {
      this.updatePlayerMovement(dt);
      this.updatePlayerCombat(dt);
    }

    this.updateZone(dt);
    this.updateBots(dt);
    this.updateBullets(dt);
    this.updateThrowables(dt);
    this.updateSmokeClouds(dt);
    this.updateShockwaves(dt);
    this.updateParticles(dt);
    this.updateLoots(dt);
    this.updateAirdrops(dt);
    this.updateFloatingFeedback(dt);

    // CS Round Reset Timer
    if (this.csResetTimer > 0) {
      this.csResetTimer -= dt;
      if (this.csResetTimer <= 0) {
        this.startNextCsRound();
      }
    }

    // Victory check
    const aliveBots = this.bots.filter((b) => b.alive).length;
    if (this.isCs) {
      if (aliveBots === 0 && this.csResetTimer <= 0) {
        this.csPlayerWins++;
        this.csRoundResult = 'RONDE MENANG!';
        this.csCash += 1400;
        audio.victory();
        if (this.csPlayerWins >= this.csRoundsToWin) {
          this.finishMatch(true);
        } else {
          this.csResetTimer = 2.6;
        }
      }
    } else if (this.mode.id !== 'training' && aliveBots === 0) {
      this.finishMatch(true);
    } else if (this.mode.id !== 'training' && this.timeLeft <= 0) {
      this.finishMatch(true);
    }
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

    // Ram enemies for massive impact damage!
    if (Math.abs(v.speed) > 6.5) {
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        if (Math.hypot(bot.x - v.x, bot.z - v.z) < 2.4) {
          this.damageBot(bot, 85, false, 'TABRAKAN');
          bot.x += Math.sin(v.yaw) * 4;
          bot.z += Math.cos(v.yaw) * 4;
          this.cameraShake = 0.28;
          audio.explosion(0.28);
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

      const kiraBoost = this.operator.id === 'kira' && this.skillActiveLeft > 0 ? 1.32 : 1.0;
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

    this.pvx = THREE.MathUtils.damp(this.pvx, moveX, 13, dt);
    this.pvz = THREE.MathUtils.damp(this.pvz, moveZ, 13, dt);

    const nextX = this.px + this.pvx * dt;
    if (!this.collidesWithWorld(nextX, this.pz, 0.42, this.py)) this.px = nextX;
    else this.pvx = 0;

    const nextZ = this.pz + this.pvz * dt;
    if (!this.collidesWithWorld(this.px, nextZ, 0.42, this.py)) this.pz = nextZ;
    else this.pvz = 0;

    const bound = this.arenaHalf - 3;
    this.px = Math.max(-bound, Math.min(bound, this.px));
    this.pz = Math.max(-bound, Math.min(bound, this.pz));

    const gy = groundHeightAt(this.px, this.pz, this.mapId);
    if (!this.grounded) {
      this.pvy -= 22 * dt;
      this.py += this.pvy * dt;
      if (this.py <= gy) {
        this.py = gy;
        this.pvy = 0;
        this.grounded = true;
      }
    } else {
      this.py = gy;
    }

    const curSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.grounded && curSpeed > 2.2 && !this.sliding) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.sprinting ? 0.27 : 0.42;
        audio.step();
      }
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.yaw;
    this.playerRig.updateAnimation({
      dt,
      time: this.elapsed,
      speed: curSpeed / 10,
      sprinting: this.sprinting,
      crouching: this.crouching || this.sliding,
      prone: this.prone,
      aiming: this.ads || this.firingHeld,
      airborne: !this.grounded,
      recoil: this.recoilAmt,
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
        const load = Math.min(needed, slot.reserve);
        slot.ammo += load;
        slot.reserve -= load;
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
  }

  private firePlayerWeapon() {
    const slot = this.slots[this.activeSlot];
    const def = WEAPONS[slot.weapon];
    slot.ammo--;
    this.fireTimer = def.fireRateMs / 1000;

    const compMult = slot.attachments.muzzle === 'compensator' ? 0.62 : 1.0;
    const gripMult = slot.attachments.grip === 'foregrip' ? 0.72 : slot.attachments.grip === 'angled' ? 0.85 : 1.0;
    const silenced = slot.attachments.muzzle === 'silencer';

    this.recoilAmt = Math.min(1, this.recoilAmt + def.recoilKick * 24 * compMult);
    this.cameraShake = Math.min(0.35, this.cameraShake + def.recoilKick * 4.2 * compMult);
    this.pitch = Math.max(-0.55, this.pitch - def.recoilKick * 0.45 * compMult);
    audio.gunShot(def.soundFreq, def.category === 'shotgun', def.category === 'sniper', 0.25, silenced);

    const origin = this.playerRig.getMuzzleWorldPos(_v1);
    if (origin.lengthSq() < 0.01) {
      origin.set(this.px, this.py + 1.45, this.pz);
    }

    this.muzzleLight.position.copy(origin);
    this.muzzleLightLife = 0.055;

    const camDir = _v2.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const aimPoint = _v3.copy(this.camera.position).addScaledVector(camDir, def.range * 0.6);

    const baseDirX = aimPoint.x - origin.x;
    const baseDirY = aimPoint.y - origin.y;
    const baseDirZ = aimPoint.z - origin.z;
    const len = Math.max(Math.hypot(baseDirX, baseDirY, baseDirZ), 0.001);

    const stanceMult = this.prone ? 0.62 : this.crouching ? 0.82 : 1.0;
    const spread = (this.ads ? def.adsSpread : def.spread) * gripMult * stanceMult;

    for (let i = 0; i < def.pellets; i++) {
      const sx = baseDirX / len + (Math.random() - 0.5) * spread * 2;
      const sy = baseDirY / len + (Math.random() - 0.5) * spread * 2;
      const sz = baseDirZ / len + (Math.random() - 0.5) * spread * 2;
      const sl = Math.max(Math.hypot(sx, sy, sz), 0.001);

      const mesh = new THREE.Mesh(this.bulletGeo, this.bulletPlayerMat);
      mesh.position.copy(origin);
      this.scene.add(mesh);

      this.bullets.push({
        mesh,
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: (sx / sl) * def.bulletSpeed,
        vy: (sy / sl) * def.bulletSpeed,
        vz: (sz / sl) * def.bulletSpeed,
        damage: def.damage,
        headshotMult: def.headshotMult,
        dist: 0,
        maxRange: def.range,
        isPlayer: true,
        ownerId: 'player',
        weaponName: def.name,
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

    this.zoneMesh.position.set(this.zoneX, 32, this.zoneZ);
    this.zoneMesh.scale.set(Math.max(1, this.zoneRadius), 1, Math.max(1, this.zoneRadius));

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
            bot.hp = bot.maxHp;
            bot.alive = true;
            bot.rig.root.visible = true;
          }
        }
        continue;
      }

      if (this.phase === 'buy') continue;

      if (bot.hitFlash > 0) bot.hitFlash -= dt;

      // Zone damage for bots
      if (this.mode.id !== 'training' && Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ) > this.zoneRadius) {
        bot.hp -= this.zoneDamageDps * 0.55 * dt;
        if (bot.hp <= 0) {
          this.killBot(bot, 'ZONA', 'STORM', false, false);
          continue;
        }
      }

      // Find nearest target (player or another bot)
      let targetX = this.px;
      let targetZ = this.pz;
      let targetDist = this.phase === 'combat' ? Math.hypot(this.px - bot.x, this.pz - bot.z) : 9999;
      let targetIsPlayer = true;
      let targetBot: BotActor | null = null;

      if (this.mode.id !== 'training') {
        for (const other of this.bots) {
          if (!other.alive || other === bot) continue;
          const d = Math.hypot(other.x - bot.x, other.z - bot.z);
          if (d < targetDist * 0.9) {
            targetDist = d;
            targetX = other.x;
            targetZ = other.z;
            targetIsPlayer = false;
            targetBot = other;
          }
        }
      }

      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeTimer = 1.4 + Math.random() * 2.2;
        bot.strafeDir = Math.random() > 0.5 ? 1 : -1;
      }

      let desiredVx = 0;
      let desiredVz = 0;
      const distFromZone = Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ);
      const blockedBySmoke = this.isLineBlockedBySmoke(bot.x, bot.z, targetX, targetZ);

      if (this.mode.id !== 'training' && distFromZone > this.zoneRadius * 0.85) {
        const ang = Math.atan2(this.zoneTargetX - bot.x, this.zoneTargetZ - bot.z);
        desiredVx = Math.sin(ang) * 5.8;
        desiredVz = Math.cos(ang) * 5.8;
        bot.yaw = ang;
      } else if (targetDist < 42 && !blockedBySmoke) {
        const toAng = Math.atan2(targetX - bot.x, targetZ - bot.z);
        bot.yaw = toAng;
        const strafeAng = toAng + (Math.PI / 2) * bot.strafeDir;
        if (targetDist > 20) {
          desiredVx = Math.sin(toAng) * 3.8 + Math.sin(strafeAng) * 1.9;
          desiredVz = Math.cos(toAng) * 3.8 + Math.cos(strafeAng) * 1.9;
        } else if (targetDist < 9) {
          desiredVx = -Math.sin(toAng) * 2.8 + Math.sin(strafeAng) * 2.2;
          desiredVz = -Math.cos(toAng) * 2.8 + Math.cos(strafeAng) * 2.2;
        } else {
          desiredVx = Math.sin(strafeAng) * 2.8;
          desiredVz = Math.cos(strafeAng) * 2.8;
        }

        bot.fireCooldown -= dt;
        if (bot.fireCooldown <= 0) {
          const wDef = WEAPONS[bot.weapon];
          bot.fireCooldown = targetIsPlayer ? 0.58 + Math.random() * 0.55 : 0.72 + Math.random() * 0.65;
          bot.lastFiredTime = this.elapsed;

          const spread = targetIsPlayer ? 0.088 : 0.125;
          const aimX = Math.sin(toAng) + (Math.random() - 0.5) * spread;
          const aimZ = Math.cos(toAng) + (Math.random() - 0.5) * spread;
          const al = Math.max(Math.hypot(aimX, aimZ), 0.001);

          const bullet = new THREE.Mesh(this.bulletGeo, this.bulletEnemyMat);
          bullet.position.set(bot.x, bot.y + 1.4, bot.z);
          this.scene.add(bullet);

          this.bullets.push({
            mesh: bullet,
            x: bot.x,
            y: bot.y + 1.4,
            z: bot.z,
            vx: (aimX / al) * 98,
            vy: (Math.random() - 0.5) * 1.8,
            vz: (aimZ / al) * 98,
            damage: Math.max(6, Math.round(wDef.damage * 0.25)),
            headshotMult: 1.2,
            dist: 0,
            maxRange: 75,
            isPlayer: false,
            ownerId: bot.id,
            weaponName: wDef.name,
          });

          if (targetDist < 55) {
            audio.gunShot(wDef.soundFreq, wDef.category === 'shotgun', wDef.category === 'sniper', Math.max(0.03, 0.14 * (1 - targetDist / 60)));
          }
        }
      } else {
        const pd = Math.hypot(bot.targetX - bot.x, bot.targetZ - bot.z);
        if (pd < 4) {
          const np = this.findSafeSpot(6, Math.max(18, this.zoneRadius * 0.75));
          bot.targetX = np.x + this.zoneX * 0.5;
          bot.targetZ = np.z + this.zoneZ * 0.5;
        }
        const ang = Math.atan2(bot.targetX - bot.x, bot.targetZ - bot.z);
        bot.yaw = ang;
        desiredVx = Math.sin(ang) * 4.4;
        desiredVz = Math.cos(ang) * 4.4;
      }

      bot.vx = THREE.MathUtils.damp(bot.vx, desiredVx, 8, dt);
      bot.vz = THREE.MathUtils.damp(bot.vz, desiredVz, 8, dt);
      const nx = bot.x + bot.vx * dt;
      const nz = bot.z + bot.vz * dt;
      if (!this.collidesWithWorld(nx, bot.z, 0.45, bot.y)) bot.x = nx;
      else bot.strafeDir *= -1;
      if (!this.collidesWithWorld(bot.x, nz, 0.45, bot.y)) bot.z = nz;
      else bot.strafeDir *= -1;

      const b = this.arenaHalf - 4;
      bot.x = Math.max(-b, Math.min(b, bot.x));
      bot.z = Math.max(-b, Math.min(b, bot.z));
      bot.y = groundHeightAt(bot.x, bot.z, this.mapId);

      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;
      // Distance-based animation LOD keeps FPS high when many bots are alive
      const distToPlayer = Math.hypot(bot.x - this.px, bot.z - this.pz);
      if (distToPlayer < 48 || (this.botAnimTick++ & 3) === 0) {
        bot.rig.updateAnimation({
          dt: distToPlayer < 48 ? dt : dt * 3,
          time: this.elapsed,
          speed: Math.hypot(bot.vx, bot.vz) / 8,
          crouching: bot.hp < 35,
          aiming: targetDist < 36 && !blockedBySmoke,
          hasWeapon: true,
        });
      }

      if (targetBot && targetBot.hp <= 0) continue;
    }
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const stepX = b.vx * dt;
      const stepY = b.vy * dt;
      const stepZ = b.vz * dt;
      b.x += stepX;
      b.y += stepY;
      b.z += stepZ;
      b.dist += Math.hypot(stepX, stepY, stepZ);
      b.mesh.position.set(b.x, b.y, b.z);

      let remove = b.dist > b.maxRange || b.y < groundHeightAt(b.x, b.z, this.mapId) - 0.1;

      // Explosive barrels
      if (!remove) {
        for (const bar of this.barrels) {
          if (bar.exploded) continue;
          if (Math.hypot(b.x - bar.x, b.z - bar.z) < 0.72 && b.y >= bar.y && b.y <= bar.y + 1.5) {
            bar.hp -= b.damage;
            this.spawnParticles(b.x, b.y, b.z, 'spark', 4);
            remove = true;
            if (bar.hp <= 0) this.explodeBarrel(bar, b.isPlayer ? 'player' : b.ownerId, b.isPlayer);
            break;
          }
        }
      }

      // Collide with buildings & Gloo Walls
      if (!remove) {
        for (let cIdx = this.colliders.length - 1; cIdx >= 0; cIdx--) {
          const c = this.colliders[cIdx];
          if (b.y > c.height + 0.1) continue;
          if (b.x > c.minX && b.x < c.maxX && b.z > c.minZ && b.z < c.maxZ) {
            if (c.isGloo && c.glooRef) {
              c.glooRef.hp -= b.damage;
              this.spawnParticles(b.x, b.y, b.z, 'gloo', 4);
              if (c.glooRef.hp <= 0) {
                this.scene.remove(c.glooRef.mesh);
                this.gloos = this.gloos.filter((g) => g !== c.glooRef);
                this.colliders.splice(cIdx, 1);
              }
            } else {
              this.spawnParticles(b.x, b.y, b.z, 'spark', 3);
            }
            remove = true;
            break;
          }
        }
      }

      // Hit bots
      if (!remove) {
        for (const bot of this.bots) {
          if (!bot.alive || bot.id === b.ownerId) continue;
          const dx = b.x - bot.x;
          const dz = b.z - bot.z;
          const dy = b.y - bot.y;
          if (Math.hypot(dx, dz) < 0.72 && dy >= 0 && dy <= 2.15) {
            const isHead = dy >= 1.48;
            const dmg = Math.round(b.damage * (isHead ? b.headshotMult : 1));
            if (b.isPlayer) {
              this.damageBot(bot, dmg, isHead, b.weaponName);
            } else {
              bot.hp -= dmg;
              if (bot.hp <= 0) this.killBot(bot, 'Bot', b.weaponName, isHead, false);
            }
            remove = true;
            break;
          }
        }
      }

      // Hit player (or vehicle)
      if (!remove && !b.isPlayer && this.phase === 'combat') {
        if (this.activeVehicle) {
          if (Math.hypot(b.x - this.activeVehicle.x, b.z - this.activeVehicle.z) < 1.8 && b.y < this.activeVehicle.y + 2.2) {
            this.activeVehicle.hp -= b.damage;
            this.spawnParticles(b.x, b.y, b.z, 'spark', 4);
            if (this.activeVehicle.hp <= 0) {
              this.activeVehicle.destroyed = true;
              const v = this.activeVehicle;
              this.toggleVehicle();
              this.createExplosion(v.x, v.y + 1, v.z, 65, 8, 'LEDAKAN', false, 'world');
            }
            remove = true;
          }
        } else {
          const dx = b.x - this.px;
          const dz = b.z - this.pz;
          const dy = b.y - this.py;
          const maxH = this.prone ? 0.72 : this.crouching || this.sliding ? 1.45 : 2.1;
          if (Math.hypot(dx, dz) < 0.6 && dy >= 0 && dy <= maxH) {
            const shooter = this.bots.find((x) => x.id === b.ownerId);
            const fromAngle = shooter ? Math.atan2(shooter.x - this.px, shooter.z - this.pz) : undefined;
            this.damagePlayer(b.damage, fromAngle, dy >= maxH * 0.72);
            remove = true;
          }
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }
  }

  private damageBot(bot: BotActor, dmg: number, isHead: boolean, weaponName: string) {
    bot.hp -= dmg;
    bot.hitFlash = 0.25;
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
      if (this.isCs) this.csCash += this.equippedLoadout === 'bounty' ? 550 : 350;
      this.multiKillCount++;
      this.multiKillTimer = 6.5;

      if (!this.firstBloodDone) {
        this.firstBloodDone = true;
        this.streakBanner = { text: 'FIRST BLOOD', sub: `${bot.name} dieliminasi`, color: '#ef4444', life: 2.3 };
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

    for (const bot of this.bots) {
      if (!bot.alive) continue;
      const bd = Math.hypot(bot.x - x, bot.z - z);
      if (bd < radius) {
        const dmg = Math.round(maxDmg * (1 - bd / radius));
        if (isPlayer) this.damageBot(bot, dmg, false, label);
        else {
          bot.hp -= dmg;
          if (bot.hp <= 0) this.killBot(bot, ownerId, label, false, false);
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
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (i % 3) * 0.9, 10, 8), mat);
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
        this.smokeClouds.splice(i, 1);
      }
    }
  }

  private spawnShockwave(x: number, y: number, z: number, color: string, maxScale: number) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.72, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + 0.12, z);
    this.scene.add(mesh);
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
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private damagePlayer(dmg: number, fromAngleRad?: number, isHead = false) {
    if (this.finished || this.mode.id === 'training') return;

    // Armor & Helmet mitigation
    let mult = 1.0;
    if (isHead) {
      mult = this.helmetLv === 3 ? 0.55 : this.helmetLv === 2 ? 0.7 : this.helmetLv === 1 ? 0.85 : 1.0;
    } else if (this.armor > 0) {
      mult = this.armorLv === 3 ? 0.52 : this.armorLv === 2 ? 0.65 : 0.8;
      this.armor = Math.max(0, this.armor - dmg * 0.35);
    }

    const actual = Math.max(1, Math.round(dmg * mult));
    this.hp = Math.max(0, this.hp - actual);
    this.damageFlash = 1;
    this.cameraShake = Math.max(this.cameraShake, 0.22);

    if (fromAngleRad !== undefined) {
      // Positive angle = target is to the player's RIGHT on screen
      const rel = this.yaw - fromAngleRad;
      this.damageIndicators.push({ id: this.nextId++, angleRad: rel, life: 0.95 });
    }

    if (this.hp <= 0) {
      if (this.isCs && this.csResetTimer <= 0) {
        this.csEnemyWins++;
        this.csRoundResult = 'RONDE KALAH';
        this.csCash += 900;
        audio.defeat();
        if (this.csEnemyWins >= this.csRoundsToWin) {
          this.finishMatch(false);
        } else {
          this.csResetTimer = 2.6;
        }
      } else {
        this.finishMatch(false);
      }
    }
  }

  private startNextCsRound() {
    this.csRound++;
    this.csRoundResult = null;
    const isLoneWolf = this.mode.id === 'lone-wolf';
    this.phase = isLoneWolf ? 'combat' : 'buy';
    this.csBuyTimer = isLoneWolf ? 0 : 12;
    this.hp = this.maxHp;
    this.armorLv = isLoneWolf ? 2 : this.armorLv;
    this.helmetLv = isLoneWolf ? 2 : this.helmetLv;
    this.maxArmor = this.armorLv === 3 ? 120 : this.armorLv === 2 ? 90 : 60;
    this.armor = this.armorLv > 0 ? this.maxArmor : 0;
    this.px = 0;
    this.pz = isLoneWolf ? 24 : 28;
    this.py = groundHeightAt(this.px, this.pz, this.mapId);
    this.yaw = Math.PI;

    if (isLoneWolf) {
      const pair = LONE_WOLF_LOADOUTS[Math.floor((this.csRound - 1) / 2) % LONE_WOLF_LOADOUTS.length];
      this.slots[0] = this.makeSlot(pair[0], this.slots[0].skin);
      this.slots[1] = this.makeSlot(pair[1], 0);
      this.activeSlot = 0;
      this.playerRig.setWeapon(pair[0], this.slots[0].skin);
      this.glooWalls = 3;
      this.medkits = 2;
    }

    this.slots.forEach((s) => {
      s.ammo = this.effectiveMagSize(s);
      s.reserve = WEAPONS[s.weapon].reserveMax;
    });

    const botCount = this.bots.length;
    this.bots.forEach((b, i) => {
      b.alive = true;
      b.hp = b.maxHp;
      b.x = (i - (botCount - 1) / 2) * 5.2;
      b.z = isLoneWolf ? -24 : -28 + (i % 2) * 4;
      b.y = groundHeightAt(b.x, b.z, this.mapId);
      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.visible = true;
    });
    this.emitHud();
  }

  private updateLoots(dt: number) {
    this.pendingLootNearby = null;
    let nearestDist = this.operator.id === 'vex' ? 3.5 : 2.8;

    for (let i = this.loots.length - 1; i >= 0; i--) {
      const lt = this.loots[i];
      lt.bobPhase += dt * 2.8;
      if (!lt.isDeathBox) {
        lt.group.rotation.y += dt * 1.4;
        lt.group.position.y = lt.y + Math.sin(lt.bobPhase) * 0.14;
      }

      const d = Math.hypot(this.px - lt.x, this.pz - lt.z);
      if (d < 1.9 && this.settings.autoLoot && !lt.isDeathBox && lt.type !== 'weapon') {
        this.consumeLoot(lt);
        this.scene.remove(lt.group);
        this.loots.splice(i, 1);
      } else if (d < nearestDist) {
        nearestDist = d;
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
    } else if (lt.type === 'deathbox') {
      this.medkits++;
      this.glooWalls++;
      this.frags += 1;
      const cur = this.slots[this.activeSlot];
      cur.reserve = Math.min(WEAPONS[cur.weapon].reserveMax, cur.reserve + WEAPONS[cur.weapon].magSize);
      if (this.armor < this.maxArmor) this.armor = Math.min(this.maxArmor, this.armor + 35);
    } else if (lt.type === 'weapon' && lt.weaponId) {
      this.slots[this.activeSlot] = this.makeSlot(lt.weaponId, this.slots[this.activeSlot].skin);
      this.playerRig.setWeapon(lt.weaponId, this.slots[this.activeSlot].skin);
    }
    this.addKillFeed('LOOT', `Ambil ${lt.label}`, 'ITEM', false, true);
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
        if (Math.hypot(this.px - ad.x, this.pz - ad.z) < 3.0) {
          ad.opened = true;
          ad.beacon.visible = false;
          const gift: WeaponId = Math.random() > 0.5 ? 'groza' : 'awm';
          this.slots[2] = this.makeSlot(gift, 1);
          this.slots[2].attachments = { muzzle: 'silencer', scope: gift === 'awm' ? 8 : 4, mag: 3, grip: 'foregrip' };
          this.armorLv = 3;
          this.helmetLv = 3;
          this.armor = this.maxArmor;
          this.medkits += 2;
          this.glooWalls += 3;
          this.frags += 2;
          audio.victory();
          this.addKillFeed('AIRDROP', `${WEAPONS[gift].name} + Armor Lv.3!`, 'DROP', false, true);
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
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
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
        this.scene.remove(p.mesh);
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
    this.killFeed.unshift({ id: this.nextId++, killer, victim, weapon, headshot, isPlayer, time: this.elapsed });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private updateCamera(dt: number) {
    const scope = this.slots[this.activeSlot].attachments.scope;
    let targetFov = 62;
    let targetPos: THREE.Vector3;
    let targetLook: THREE.Vector3;

    if (this.phase === 'plane') {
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
      const shoulder = this.ads ? 0.36 : 0.85;
      const dist = this.ads ? (scope >= 4 ? 0.15 : 2.15) : this.sprinting ? 5.9 : 5.1;
      const height = this.prone ? 0.78 : this.crouching || this.sliding ? 1.45 : this.ads ? 1.72 : 2.42;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      // Right over-the-shoulder vector: forward×up = (-cosY, 0, sinY)
      const rightX = -cosY;
      const rightZ = sinY;

      targetPos = _v1.set(
        this.px - sinY * dist + rightX * shoulder,
        this.py + height + Math.sin(this.pitch) * dist * 0.65,
        this.pz - cosY * dist + rightZ * shoulder,
      );
      const camGround = groundHeightAt(targetPos.x, targetPos.z, this.mapId) + 0.5;
      if (targetPos.y < camGround) targetPos.y = camGround;

      targetLook = _v2.set(
        this.px + sinY * 26,
        this.py + (this.prone ? 0.48 : this.crouching || this.sliding ? 1.05 : 1.5) - Math.sin(this.pitch) * 20,
        this.pz + cosY * 26,
      );

      if (this.ads) {
        targetFov = scope === 8 ? 14 : scope === 4 ? 22 : scope === 2 ? 34 : 46;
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

    this.camCurPos.x = THREE.MathUtils.damp(this.camCurPos.x, targetPos.x, 14, dt);
    this.camCurPos.y = THREE.MathUtils.damp(this.camCurPos.y, targetPos.y, 14, dt);
    this.camCurPos.z = THREE.MathUtils.damp(this.camCurPos.z, targetPos.z, 14, dt);
    this.camCurLook.x = THREE.MathUtils.damp(this.camCurLook.x, targetLook.x, 18, dt);
    this.camCurLook.y = THREE.MathUtils.damp(this.camCurLook.y, targetLook.y, 18, dt);
    this.camCurLook.z = THREE.MathUtils.damp(this.camCurLook.z, targetLook.z, 18, dt);

    this.camera.position.copy(this.camCurPos);
    this.camera.lookAt(this.camCurLook);

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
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

    const aliveEnemies = this.bots.filter((b) => b.alive).length;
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

    if (booyah) audio.victory();
    else audio.defeat();

    this.onMatchEnd?.(this.matchResult);
    this.emitHud();
  }

  private emitHud() {
    const aliveEnemies = this.bots.filter((b) => b.alive).length;
    const entities: MinimapEntity[] = [];
    const scanActive = this.operator.id === 'vex' && this.skillActiveLeft > 0;

    this.bots.forEach((b) => {
      if (!b.alive) return;
      const dist = Math.hypot(b.x - this.px, b.z - this.pz);
      const isFiring = this.elapsed - b.lastFiredTime < 1.2;
      if (isFiring || (scanActive && dist < 78) || dist < 32 || this.mode.id === 'training') {
        entities.push({
          x: b.x / this.arenaHalf,
          z: b.z / this.arenaHalf,
          type: isFiring ? 'firing' : scanActive ? 'scan' : 'bot',
        });
      }
    });

    this.airdrops.forEach((ad) => {
      if (!ad.opened) entities.push({ x: ad.x / this.arenaHalf, z: ad.z / this.arenaHalf, type: 'airdrop' });
    });
    this.vehicles.forEach((v) => {
      if (!v.destroyed && v !== this.activeVehicle) entities.push({ x: v.x / this.arenaHalf, z: v.z / this.arenaHalf, type: 'vehicle' });
    });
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

    const healLabel =
      this.healKind === 'medkit' ? 'MEMAKAI MEDKIT...' : this.healKind === 'inhaler' ? 'MEMAKAI INHALER...' : 'REPAIR ARMOR...';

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
      alive: aliveEnemies + (this.hp > 0 ? 1 : 0),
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
      vehiclePrompt: !this.activeVehicle && this.nearbyVehicle ? `Masuk ${this.nearbyVehicle.name} (E)` : null,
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
      inSmoke,
      csState: this.isCs
        ? {
            round: this.csRound,
            playerWins: this.csPlayerWins,
            enemyWins: this.csEnemyWins,
            roundsToWin: this.csRoundsToWin,
            cash: this.csCash,
            buyTimeLeft: Math.max(0, Math.ceil(this.csBuyTimer)),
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
    if (document.pointerLockElement === dom) {
      document.exitPointerLock?.();
    }
    this.playerRig.dispose();
    this.bots.forEach((b) => b.rig.dispose());
    this.renderer.dispose();
  }
}
