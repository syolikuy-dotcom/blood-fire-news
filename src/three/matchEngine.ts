import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BOT_NAMES, GAME_MODES, MAP_LABELS, WEAPONS } from '../data/catalog';
import { audio } from '../services/audio';
import type {
  CharacterLook,
  EquippedWeapon,
  FloatingDamage,
  GameModeDef,
  GameModeId,
  KillFeedEntry,
  MapId,
  MatchHudState,
  MinimapEntity,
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
  createSkyGradientTexture,
  createTerrainTexture,
  detectSoftwareWebGL,
} from './textures';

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
  type: 'weapon' | 'medkit' | 'gloo' | 'vest' | 'ammo';
  weaponId?: WeaponId;
  label: string;
  bobPhase: number;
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

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _proj = new THREE.Vector3();

function mapSizeFor(mapId: MapId): number {
  return mapId === 'pulau-api' ? 120 : 84;
}

function groundHeightAt(x: number, z: number, mapId: MapId): number {
  if (mapId === 'factory') {
    return 0;
  }
  const dist = Math.hypot(x, z);
  const edgeBoost = Math.max(0, (dist - 88) * 0.09);
  if (mapId === 'lembah-merah') {
    return Math.sin(x * 0.045) * Math.cos(z * 0.045) * 1.45 + Math.sin((x + z) * 0.025) * 0.9 + edgeBoost;
  }
  // Pulau Api gentle rolling hills
  return Math.sin(x * 0.036) * Math.cos(z * 0.036) * 1.2 + Math.cos(x * 0.075 - z * 0.04) * 0.45 + edgeBoost;
}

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
  private onHudUpdate: (state: MatchHudState) => void;
  private onMatchEnd?: (result: NonNullable<MatchHudState['result']>) => void;

  private colliders: Collider[] = [];
  private bots: BotActor[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private loots: LootDrop[] = [];
  private gloos: GlooWall[] = [];
  private airdrops: Airdrop[] = [];
  private killFeed: KillFeedEntry[] = [];
  private floatingDamages: FloatingDamage[] = [];
  private nextId = 1;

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
  private helmet = 100;
  private medkits = 3;
  private glooWalls = 4;
  private kills = 0;
  private damageDealt = 0;
  private headshots = 0;
  private totalPlayers = 16;

  private slots: WeaponSlotState[] = [];
  private activeSlot = 0;
  private fireTimer = 0;
  private recoilAmt = 0;
  private cameraShake = 0;
  private reloading = false;
  private reloadTimer = 0;
  private healing = false;
  private healTimer = 0;
  private ads = false;
  private crouching = false;
  private sprinting = false;
  private hitmarker: MatchHudState['hitmarker'] = 'none';
  private hitmarkerTimer = 0;
  private damageFlash = 0;
  private stepTimer = 0;

  // Zone state
  private zoneX = 0;
  private zoneZ = 0;
  private zoneRadius = 110;
  private zoneTargetRadius = 12;
  private zoneShrinkRate = 0.55;
  private zoneMesh!: THREE.Mesh;
  private zoneTickTimer = 0;
  private timeLeft = 180;
  private survivalSec = 0;
  private airdropTimer = 28;
  private paused = false;
  private finished = false;
  private matchResult: MatchHudState['result'] = null;

  // Camera smoothing
  private camCurPos = new THREE.Vector3(0, 4, 24);
  private camCurLook = new THREE.Vector3(0, 1.4, 14);
  private muzzleLight: THREE.PointLight;
  private muzzleLightLife = 0;

  // Shared Geometries & Materials
  private bulletGeo = new THREE.SphereGeometry(0.11, 6, 6);
  private bulletPlayerMat = new THREE.MeshBasicMaterial({ color: '#ffea5c' });
  private bulletEnemyMat = new THREE.MeshBasicMaterial({ color: '#ff4238' });
  private particleGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  private sparkMat = new THREE.MeshBasicMaterial({ color: '#ffd066' });
  private bloodMat = new THREE.MeshBasicMaterial({ color: '#e0202a' });
  private glooSparkMat = new THREE.MeshBasicMaterial({ color: '#38e8ff' });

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

  constructor(
    container: HTMLElement,
    opts: {
      modeId: GameModeId;
      playerLook: CharacterLook;
      playerNickname: string;
      equippedWeapon: EquippedWeapon | null;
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
    this.onHudUpdate = opts.onHudUpdate;
    this.onMatchEnd = opts.onMatchEnd;

    this.timeLeft = this.mode.durationSec;
    this.zoneRadius = this.mode.zoneStartRadius;
    this.zoneTargetRadius = this.mode.zoneEndRadius;
    this.zoneShrinkRate = this.mode.id === 'training' ? 0 : (this.zoneRadius - this.zoneTargetRadius) / Math.max(this.timeLeft * 0.85, 1);
    this.totalPlayers = this.mode.botCount + 1;

    // Initial weapon loadout (3 slots)
    const primary: EquippedWeapon = opts.equippedWeapon || { weapon: 'm4a1', skin: 0 };
    const secondary: WeaponId = primary.weapon === 'm1887' ? 'mp40' : primary.weapon === 'mp40' ? 'scar' : 'm1887';
    this.slots = [
      {
        weapon: primary.weapon,
        skin: primary.skin,
        ammo: WEAPONS[primary.weapon].magSize,
        reserve: WEAPONS[primary.weapon].reserveMax,
      },
      {
        weapon: secondary,
        skin: 0,
        ammo: WEAPONS[secondary].magSize,
        reserve: WEAPONS[secondary].reserveMax,
      },
      {
        weapon: 'awm',
        skin: 0,
        ammo: WEAPONS.awm.magSize,
        reserve: WEAPONS.awm.reserveMax,
      },
    ];

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.8));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.renderer.setSize(w, h);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.15, 360);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.muzzleLight = new THREE.PointLight('#ffbb55', 0, 14, 2);
    this.scene.add(this.muzzleLight);

    this.setupEnvironment();
    this.buildArena();
    this.zoneMesh = this.createZoneWall();
    this.scene.add(this.zoneMesh);

    // Spawn player rig
    this.playerRig = createCharacterRig(this.playerLook);
    this.playerRig.setWeapon(this.slots[0].weapon, this.slots[0].skin);
    this.py = groundHeightAt(this.px, this.pz, this.mapId);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.yaw;
    this.scene.add(this.playerRig.root);

    // Player contact shadow
    const pShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.55 }),
    );
    pShadow.rotation.x = -Math.PI / 2;
    pShadow.position.y = 0.03;
    this.playerRig.root.add(pShadow);

    this.spawnBots();
    this.spawnInitialLoot();

    // Prime camera behind player
    this.camCurPos.set(this.px, this.py + 3.2, this.pz + 6.5);
    this.camCurLook.set(this.px, this.py + 1.5, this.pz - 6);
    this.camera.position.copy(this.camCurPos);
    this.camera.lookAt(this.camCurLook);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.emitHud();
    this.startLoop();
  }

  private setupEnvironment() {
    if (this.mapId === 'pulau-api') {
      this.scene.background = createSkyGradientTexture('#245a8c', '#69a7d4', '#cfe2ef');
      this.scene.fog = new THREE.FogExp2('#9dc2db', 0.0052);
      this.scene.add(new THREE.HemisphereLight('#d6eeff', '#4b5a34', 0.95));
      const sun = new THREE.DirectionalLight('#fff2d2', 2.2);
      sun.position.set(60, 95, 50);
      this.configureSunShadow(sun);
      this.scene.add(sun);
    } else if (this.mapId === 'lembah-merah') {
      this.scene.background = createSkyGradientTexture('#2b1a28', '#8a3c2e', '#d67e52');
      this.scene.fog = new THREE.FogExp2('#9e543e', 0.0062);
      this.scene.add(new THREE.HemisphereLight('#ffb899', '#4a2620', 0.9));
      const sun = new THREE.DirectionalLight('#ffd09a', 2.4);
      sun.position.set(-70, 58, -45);
      this.configureSunShadow(sun);
      this.scene.add(sun);
    } else {
      this.scene.background = createSkyGradientTexture('#161f2c', '#2c3d52', '#4c5b6e');
      this.scene.fog = new THREE.FogExp2('#2c3a4c', 0.0075);
      this.scene.add(new THREE.HemisphereLight('#9ec0e6', '#2a2e36', 0.92));
      const sun = new THREE.DirectionalLight('#ffe8cc', 2.15);
      sun.position.set(45, 72, 35);
      this.configureSunShadow(sun);
      this.scene.add(sun);
    }
  }

  private configureSunShadow(sun: THREE.DirectionalLight) {
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    const d = 58;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 220;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
  }

  private buildArena() {
    const terrainSize = this.arenaHalf * 2.8;
    const segs = 48;
    const geo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, groundHeightAt(vx, vz, this.mapId));
    }
    geo.computeVertexNormals();

    const terrainTex = createTerrainTexture(this.mapId, this.mapId === 'factory' ? 22 : 16);
    terrainTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: terrainTex,
        roughness: this.mapId === 'factory' ? 0.78 : 0.94,
        metalness: this.mapId === 'factory' ? 0.1 : 0.02,
      }),
    );
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Distant ocean plane around Pulau Api
    if (this.mapId === 'pulau-api') {
      const sea = new THREE.Mesh(
        new THREE.PlaneGeometry(650, 650),
        new THREE.MeshStandardMaterial({ color: '#1b6d96', roughness: 0.25, metalness: 0.4 }),
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -1.6;
      this.scene.add(sea);
    }

    // Shared obstacle materials
    const crateMat = new THREE.MeshStandardMaterial({ map: createCrateTexture(), roughness: 0.8, metalness: 0.08 });
    const concreteMat = new THREE.MeshStandardMaterial({ map: createConcreteTexture('#747982'), roughness: 0.88, metalness: 0.05 });
    const darkConcreteMat = new THREE.MeshStandardMaterial({ map: createConcreteTexture('#474d56'), roughness: 0.85, metalness: 0.1 });
    const redContainerMat = new THREE.MeshStandardMaterial({ map: createContainerTexture('#9b2727'), roughness: 0.52, metalness: 0.45 });
    const blueContainerMat = new THREE.MeshStandardMaterial({ map: createContainerTexture('#21557a'), roughness: 0.52, metalness: 0.45 });
    const goldContainerMat = new THREE.MeshStandardMaterial({ map: createContainerTexture('#a87922'), roughness: 0.55, metalness: 0.4 });
    const rockMat = new THREE.MeshStandardMaterial({
      color: this.mapId === 'lembah-merah' ? '#6d3e34' : '#64696e',
      roughness: 0.95,
      metalness: 0.02,
    });

    const addBoxCover = (
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      addRoof = false,
    ) => {
      const gy = groundHeightAt(x, z, this.mapId);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, gy + h * 0.5 - 0.15, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      if (addRoof) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.35, d + 0.7), darkConcreteMat);
        roof.position.set(x, gy + h + 0.05, z);
        roof.castShadow = true;
        roof.receiveShadow = true;
        this.scene.add(roof);
      }

      this.colliders.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
        height: gy + h,
      });
    };

    // Structured landmarks around center
    const landmarks: Array<[number, number, number, number, number, THREE.Material, boolean?]> =
      this.mapId === 'factory'
        ? [
            // Symmetrical tactical Clash Factory arena
            [-18, -14, 9, 4.2, 4, redContainerMat, false],
            [18, 14, 9, 4.2, 4, blueContainerMat, false],
            [16, -18, 4, 4.2, 9, goldContainerMat, false],
            [-16, 18, 4, 4.2, 9, redContainerMat, false],
            [0, 0, 10, 3.6, 5, concreteMat, true],
            [-32, 0, 5, 5.4, 14, concreteMat, true],
            [32, 0, 5, 5.4, 14, concreteMat, true],
            [0, -34, 16, 4.8, 6, darkConcreteMat, true],
            [0, 34, 16, 4.8, 6, darkConcreteMat, true],
            [-9, 9, 2.4, 2.0, 2.4, crateMat],
            [9, -9, 2.4, 2.0, 2.4, crateMat],
            [-12, -2, 2.6, 1.8, 2.6, crateMat],
            [12, 2, 2.6, 1.8, 2.6, crateMat],
            [-28, -28, 7, 4, 4, blueContainerMat],
            [28, 28, 7, 4, 4, redContainerMat],
            [28, -28, 7, 4, 4, goldContainerMat],
            [-28, 28, 7, 4, 4, blueContainerMat],
          ]
        : [
            // Open Battle Royale compound + cover
            [0, -6, 11, 4.5, 6, concreteMat, true],
            [-24, -18, 10, 4.0, 4.2, redContainerMat],
            [26, -14, 10, 4.0, 4.2, blueContainerMat],
            [-22, 24, 9, 4.4, 6, concreteMat, true],
            [24, 26, 4.2, 4.0, 10, goldContainerMat],
            [-48, -4, 12, 5.2, 7, darkConcreteMat, true],
            [50, 8, 12, 5.2, 7, concreteMat, true],
            [-6, -46, 11, 4.4, 6, redContainerMat],
            [14, 48, 10, 4.4, 5, blueContainerMat],
            [-44, -44, 10, 4.2, 10, concreteMat, true],
            [46, -42, 9, 4.2, 9, darkConcreteMat, true],
            [-42, 48, 10, 4.0, 4.2, goldContainerMat],
            [44, 46, 10, 4.0, 4.2, redContainerMat],
            [-12, 10, 2.4, 1.9, 2.4, crateMat],
            [14, 12, 2.4, 1.9, 2.4, crateMat],
            [-14, -22, 2.6, 2.2, 2.6, crateMat],
            [18, -24, 2.6, 2.2, 2.6, crateMat],
            [4, 24, 3.2, 1.6, 2.0, crateMat],
            [-32, 6, 2.8, 2.0, 2.8, crateMat],
            [34, -2, 2.8, 2.0, 2.8, crateMat],
          ];

    landmarks.forEach(([x, z, w, h, d, mat, roof]) => addBoxCover(x, z, w, h, d, mat, roof));

    // Additional scattered wooden crates
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.3;
      const rad = 18 + (i % 4) * 18;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (Math.hypot(x - this.px, z - this.pz) < 8) continue;
      addBoxCover(x, z, 2.2, 1.8, 2.2, crateMat, false);
    }

    // Instanced Trees (Pulau Api / Lembah Merah)
    if (this.mapId !== 'factory') {
      const treeCount = 65;
      const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 4.4, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3626', roughness: 0.92 });
      const crownGeo = new THREE.ConeGeometry(2.4, 5.2, 7);
      const crownMat = new THREE.MeshStandardMaterial({
        color: this.mapId === 'lembah-merah' ? '#8c2c24' : '#2d6230',
        roughness: 0.88,
      });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
      trunks.castShadow = !this.isSoftwareGl;
      crowns.castShadow = !this.isSoftwareGl;

      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      let placed = 0;
      for (let i = 0; i < treeCount * 3 && placed < treeCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 24 + Math.random() * (this.arenaHalf - 10);
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        if (this.isPointInCollider(x, z, 2.2)) continue;
        const gy = groundHeightAt(x, z, this.mapId);
        const sc = 0.85 + Math.random() * 0.45;
        dummy.position.set(x, gy + 2.1 * sc, z);
        dummy.scale.set(sc, sc, sc);
        dummy.rotation.y = Math.random() * Math.PI * 2;
        dummy.updateMatrix();
        trunks.setMatrixAt(placed, dummy.matrix);

        dummy.position.set(x, gy + 5.1 * sc, z);
        dummy.updateMatrix();
        crowns.setMatrixAt(placed, dummy.matrix);

        tint.setHSL(
          this.mapId === 'lembah-merah' ? 0.01 + Math.random() * 0.04 : 0.28 + Math.random() * 0.06,
          0.45,
          0.32 + Math.random() * 0.14,
        );
        crowns.setColorAt(placed, tint);

        this.colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.55, maxZ: z + 0.55, height: gy + 4 });
        placed++;
      }
      trunks.count = placed;
      crowns.count = placed;
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      this.scene.add(trunks, crowns);
    }

    // Perimeter rocky cliffs / barriers so arena feels naturally bounded
    const rockCount = 42;
    const rockGeo = new THREE.DodecahedronGeometry(4.2, 0);
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const rd = new THREE.Object3D();
    for (let i = 0; i < rockCount; i++) {
      const ang = (i / rockCount) * Math.PI * 2;
      const dist = this.arenaHalf + 12 + Math.random() * 14;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const gy = groundHeightAt(x, z, this.mapId);
      rd.position.set(x, gy + 1.4, z);
      rd.scale.set(1.2 + Math.random() * 1.1, 0.9 + Math.random() * 1.4, 1.2 + Math.random() * 0.9);
      rd.rotation.set(Math.random(), Math.random(), Math.random());
      rd.updateMatrix();
      rocks.setMatrixAt(i, rd.matrix);
    }
    rocks.computeBoundingSphere();
    this.scene.add(rocks);
  }

  private createZoneWall(): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(1, 1, 56, 64, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: '#19d8ff',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(this.zoneX, 24, this.zoneZ);
    m.scale.set(this.zoneRadius, 1, this.zoneRadius);
    return m;
  }

  private isPointInCollider(x: number, z: number, pad = 0.65): boolean {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x + pad > c.minX && x - pad < c.maxX && z + pad > c.minZ && z - pad < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private spawnBots() {
    const weaponsPool: WeaponId[] = ['m4a1', 'ak47', 'scar', 'mp40', 'm1887'];
    const looks: CharacterLook[] = [
      { hair: '#18181f', jacket: '#522026', scarf: '#e0202a', pants: '#1a1c20', boots: '#16181e', glasses: '#c8242c' },
      { hair: '#3e2c20', jacket: '#3d3428', scarf: '#f2721a', pants: '#2a2622', boots: '#16181e', glasses: 'none' },
      { hair: '#d8b44c', jacket: '#233245', scarf: '#2b8ed0', pants: '#1a1f28', boots: '#16181e', glasses: '#111418' },
      { hair: '#282c34', jacket: '#2b3d2b', scarf: '#f2bd14', pants: '#242920', boots: '#16181e', glasses: 'none' },
    ];

    for (let i = 0; i < this.mode.botCount; i++) {
      const ang = (i / this.mode.botCount) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 24 + Math.random() * (this.arenaHalf - 30);
      let bx = Math.cos(ang) * dist;
      let bz = Math.sin(ang) * dist;
      if (this.isPointInCollider(bx, bz, 1.4)) {
        bx += 4;
        bz += 4;
      }
      const by = groundHeightAt(bx, bz, this.mapId);
      const rig = createCharacterRig(looks[i % looks.length], true);
      const wp = weaponsPool[i % weaponsPool.length];
      rig.setWeapon(wp, 0);
      rig.root.position.set(bx, by, bz);
      this.scene.add(rig.root);

      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 1.4),
        new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.5 }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.03;
      rig.root.add(shadow);

      // Subtle red health pip above bot head
      const barBg = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.1), new THREE.MeshBasicMaterial({ color: '#000', side: THREE.DoubleSide }));
      barBg.position.set(0, 2.08, 0);
      barBg.name = 'hpBg';
      rig.root.add(barBg);

      const barFill = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.068), new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide }));
      barFill.position.set(0, 2.08, 0.01);
      barFill.name = 'hpFill';
      rig.root.add(barFill);

      this.bots.push({
        id: 'bot-' + i,
        name: BOT_NAMES[i % BOT_NAMES.length],
        rig,
        x: bx,
        y: by,
        z: bz,
        vx: 0,
        vz: 0,
        yaw: Math.random() * Math.PI * 2,
        hp: 100,
        maxHp: 100,
        weapon: wp,
        targetX: (Math.random() - 0.5) * this.arenaHalf,
        targetZ: (Math.random() - 0.5) * this.arenaHalf,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1 + Math.random() * 2,
        fireCooldown: 1 + Math.random() * 1.5,
        lastFiredTime: -10,
        hitFlash: 0,
        alive: true,
        respawnTimer: 0,
      });
    }
  }

  private spawnInitialLoot() {
    const types: Array<LootDrop['type']> = ['medkit', 'gloo', 'vest', 'ammo', 'weapon'];
    const weapons: WeaponId[] = ['m4a1', 'ak47', 'scar', 'mp40', 'awm', 'm1887'];
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * (this.arenaHalf - 16);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      if (this.isPointInCollider(x, z, 1.4)) continue;
      const type = types[i % types.length];
      this.spawnLootAt(x, z, type, type === 'weapon' ? weapons[i % weapons.length] : undefined);
    }
  }

  private spawnLootAt(x: number, z: number, type: LootDrop['type'], weaponId?: WeaponId) {
    const gy = groundHeightAt(x, z, this.mapId);
    const group = new THREE.Group();
    const color =
      type === 'medkit' ? '#22c55e' : type === 'gloo' ? '#06b6d4' : type === 'vest' ? '#3b82f6' : type === 'ammo' ? '#f59e0b' : '#f5c400';

    const core = new THREE.Mesh(
      type === 'medkit' ? new THREE.BoxGeometry(0.55, 0.36, 0.42) : new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.55 }),
    );
    core.position.y = 0.55;
    group.add(core);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.28, 3.2, 8, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.y = 1.6;
    group.add(beam);

    group.position.set(x, gy, z);
    this.scene.add(group);

    const label =
      type === 'medkit' ? 'MEDKIT' : type === 'gloo' ? 'GLOO WALL' : type === 'vest' ? 'VEST LV.3' : type === 'ammo' ? 'AMUNISI' : WEAPONS[weaponId || 'm4a1'].name;

    this.loots.push({
      id: this.nextId++,
      group,
      x,
      y: gy,
      z,
      type,
      weaponId,
      label,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnAirdrop() {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * Math.max(12, this.zoneRadius * 0.65);
    const x = this.zoneX + Math.cos(ang) * dist;
    const z = this.zoneZ + Math.sin(ang) * dist;

    const group = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 1.5, 1.7),
      new THREE.MeshStandardMaterial({ color: '#e0202a', roughness: 0.42, metalness: 0.4 }),
    );
    crate.position.y = 0.75;
    crate.castShadow = true;
    group.add(crate);

    const topLid = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.28, 1.78),
      new THREE.MeshStandardMaterial({ color: '#2b59a8', roughness: 0.45, metalness: 0.35 }),
    );
    topLid.position.y = 1.55;
    group.add(topLid);

    const chute = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.75, side: THREE.DoubleSide }),
    );
    chute.position.y = 4.2;
    group.add(chute);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.5, 45, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#f5c400', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    );
    beacon.position.y = 23;
    group.add(beacon);

    group.position.set(x, 38, z);
    this.scene.add(group);
    this.airdrops.push({ group, chute, beacon, x, y: 38, z, landed: false, opened: false });
  }

  public deployGlooWall() {
    if (this.finished || this.paused || this.glooWalls <= 0) return;
    this.glooWalls--;
    audio.glooWall();
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const gx = this.px + fwdX * 3.1;
    const gz = this.pz + fwdZ * 3.1;
    const gy = groundHeightAt(gx, gz, this.mapId);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 2.35, 0.48),
      new THREE.MeshPhysicalMaterial({
        color: '#22d3ee',
        emissive: '#0c6078',
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.84,
      }),
    );
    mesh.position.set(gx, gy + 1.15, gz);
    mesh.rotation.y = this.yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    const cos = Math.abs(Math.cos(this.yaw));
    const sin = Math.abs(Math.sin(this.yaw));
    const halfX = 1.9 * cos + 0.3 * sin;
    const halfZ = 1.9 * sin + 0.3 * cos;

    const collider: Collider = {
      minX: gx - halfX,
      maxX: gx + halfX,
      minZ: gz - halfZ,
      maxZ: gz + halfZ,
      height: gy + 2.35,
      isGloo: true,
    };
    const gloo: GlooWall = { mesh, x: gx, y: gy, z: gz, yaw: this.yaw, hp: 320, maxHp: 320, collider };
    collider.glooRef = gloo;
    this.colliders.push(collider);
    this.gloos.push(gloo);
    this.spawnParticles(gx, gy + 1.2, gz, 10, this.glooSparkMat);
  }

  public useMedkit() {
    if (this.finished || this.paused || this.healing || this.medkits <= 0 || this.hp >= this.maxHp) return;
    this.healing = true;
    this.healTimer = 1.8;
    audio.click(540);
  }

  public startReload() {
    const slot = this.slots[this.activeSlot];
    const def = WEAPONS[slot.weapon];
    if (this.reloading || slot.ammo >= def.magSize || slot.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = def.reloadMs / 1000;
    audio.reload();
  }

  public switchWeapon(slotIndex: number) {
    if (slotIndex < 0 || slotIndex >= this.slots.length || slotIndex === this.activeSlot) return;
    this.activeSlot = slotIndex;
    this.reloading = false;
    const slot = this.slots[this.activeSlot];
    this.playerRig.setWeapon(slot.weapon, slot.skin);
    audio.click(640);
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addAimDelta(dx: number, dy: number) {
    const sens = this.ads ? 0.0028 : 0.0052;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -0.58, 0.62);
  }

  public setFiring(active: boolean) {
    this.firingHeld = active;
  }

  public toggleAds() {
    this.ads = !this.ads;
    audio.click(this.ads ? 820 : 520);
  }

  public setAds(active: boolean) {
    this.ads = active;
  }

  public toggleCrouch() {
    this.crouching = !this.crouching;
    audio.click(420);
  }

  public triggerJump() {
    if (this.grounded && !this.finished && !this.paused) {
      this.pvy = 8.4;
      this.grounded = false;
      this.crouching = false;
      audio.click(320);
    }
  }

  public togglePause() {
    if (this.finished) return;
    this.paused = !this.paused;
    if (this.paused && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public forceExit() {
    if (!this.finished) {
      this.finishMatch(false);
    }
  }

  private firePlayerWeapon() {
    const slot = this.slots[this.activeSlot];
    const def = WEAPONS[slot.weapon];
    if (this.reloading || this.fireTimer > 0) return;
    if (slot.ammo <= 0) {
      this.startReload();
      return;
    }

    slot.ammo--;
    this.fireTimer = def.fireRateMs / 1000;
    this.healing = false;
    this.recoilAmt = Math.min(1, this.recoilAmt + 0.72);
    this.cameraShake = Math.min(0.28, this.cameraShake + def.recoilKick * 2.8);
    this.pitch = Math.min(0.68, this.pitch + def.recoilKick * 0.45);

    audio.gunShot(def.soundFreq, def.category === 'shotgun', def.category === 'sniper', 0.28);

    const origin = this.playerRig.getMuzzleWorldPos(_v1);
    this.muzzleLight.position.copy(origin);
    this.muzzleLight.intensity = 6;
    this.muzzleLightLife = 0.06;

    // Aim ray from camera center straight into world for ultra-accurate shooting!
    _v2.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const aimPoint = _v3.copy(this.camera.position).addScaledVector(_v2, 95);

    // Check if camera center line hits a bot first (snappy aim target)
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      const toBotX = bot.x - this.camera.position.x;
      const toBotY = bot.y + 1.15 - this.camera.position.y;
      const toBotZ = bot.z - this.camera.position.z;
      const proj = toBotX * _v2.x + toBotY * _v2.y + toBotZ * _v2.z;
      if (proj > 2 && proj < def.range) {
        const perpSq = toBotX * toBotX + toBotY * toBotY + toBotZ * toBotZ - proj * proj;
        if (perpSq < 1.2) {
          aimPoint.set(this.camera.position.x + _v2.x * proj, this.camera.position.y + _v2.y * proj, this.camera.position.z + _v2.z * proj);
        }
      }
    }

    const baseDir = aimPoint.sub(origin).normalize();
    const spread = this.ads ? def.adsSpread : def.spread;

    for (let i = 0; i < def.pellets; i++) {
      const dx = baseDir.x + (Math.random() - 0.5) * spread * 2;
      const dy = baseDir.y + (Math.random() - 0.5) * spread * 1.6;
      const dz = baseDir.z + (Math.random() - 0.5) * spread * 2;
      const len = Math.hypot(dx, dy, dz) || 1;
      const mesh = new THREE.Mesh(this.bulletGeo, this.bulletPlayerMat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.bullets.push({
        mesh,
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: (dx / len) * def.bulletSpeed,
        vy: (dy / len) * def.bulletSpeed,
        vz: (dz / len) * def.bulletSpeed,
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

  private fireBotWeapon(bot: BotActor, tx: number, ty: number, tz: number, dist: number) {
    const def = WEAPONS[bot.weapon];
    bot.lastFiredTime = this.elapsed;
    const origin = bot.rig.getMuzzleWorldPos(_v1);
    const dx = tx - origin.x + (Math.random() - 0.5) * 1.8;
    const dy = ty - origin.y + (Math.random() - 0.5) * 1.1;
    const dz = tz - origin.z + (Math.random() - 0.5) * 1.8;
    const len = Math.hypot(dx, dy, dz) || 1;
    const mesh = new THREE.Mesh(this.bulletGeo, this.bulletEnemyMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.bullets.push({
      mesh,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx: (dx / len) * 68,
      vy: (dy / len) * 68,
      vz: (dz / len) * 68,
      damage: this.mode.id === 'training' ? 2 : 9,
      headshotMult: 1.3,
      dist: 0,
      maxRange: 95,
      isPlayer: false,
      ownerId: bot.id,
      weaponName: def.name,
    });
    if (dist < 42) {
      audio.gunShot(def.soundFreq * 0.9, false, false, Math.max(0.03, (1 - dist / 42) * 0.14));
    }
  }

  private spawnParticles(x: number, y: number, z: number, count: number, mat: THREE.Material) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 90) break;
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const s = 0.5 + Math.random() * 0.8;
      m.scale.setScalar(s);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 9,
        vy: 1.5 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 9,
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.5,
      });
    }
  }

  private addKillFeed(killer: string, victim: string, weapon: string, headshot: boolean, isPlayer: boolean) {
    this.killFeed.unshift({
      id: this.nextId++,
      killer,
      victim,
      weapon,
      headshot,
      isPlayer,
      time: this.elapsed,
    });
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private addFloatingDamage(worldX: number, worldY: number, worldZ: number, value: number, headshot: boolean) {
    _proj.set(worldX, worldY, worldZ).project(this.camera);
    if (_proj.z > 1) return;
    const sx = (_proj.x * 0.5 + 0.5) * 100;
    const sy = (-_proj.y * 0.5 + 0.5) * 100;
    this.floatingDamages.push({
      id: this.nextId++,
      x: sx + (Math.random() - 0.5) * 2.5,
      y: sy,
      value: Math.round(value),
      headshot,
      life: 0.72,
    });
    if (this.floatingDamages.length > 10) this.floatingDamages.shift();
  }

  private resolveHorizontalCollision(x: number, z: number, radius: number): [number, number] {
    let rx = x;
    let rz = z;
    const bound = this.arenaHalf + 2;
    rx = THREE.MathUtils.clamp(rx, -bound, bound);
    rz = THREE.MathUtils.clamp(rz, -bound, bound);

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq);
        if (d > 0.0001) {
          rx = closestX + (dx / d) * radius;
          rz = closestZ + (dz / d) * radius;
        } else {
          // push along shallowest axis
          const dl = Math.abs(rx - c.minX);
          const dr = Math.abs(c.maxX - rx);
          const dt = Math.abs(rz - c.minZ);
          const db = Math.abs(c.maxZ - rz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) rx = c.minX - radius;
          else if (m === dr) rx = c.maxX + radius;
          else if (m === dt) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }
    return [rx, rz];
  }

  private finishMatch(booyah: boolean) {
    if (this.finished) return;
    this.finished = true;
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    const aliveNow = this.bots.filter((b) => b.alive).length + (booyah ? 1 : 0);
    const placement = booyah ? 1 : Math.min(this.totalPlayers, aliveNow + 1);
    const goldEarned = (booyah ? 450 : 80) + this.kills * 75 + Math.round(this.damageDealt * 0.15);
    const rubyEarned = booyah ? 20 : this.kills >= 4 ? 10 : 3;
    const expEarned = (booyah ? 140 : 40) + this.kills * 28;
    const rankDelta = this.mode.ranked ? (booyah ? 42 + this.kills * 6 : placement <= 5 ? 16 + this.kills * 4 : Math.max(-18, -14 + this.kills * 5)) : 0;

    this.matchResult = {
      booyah,
      placement,
      totalPlayers: this.totalPlayers,
      kills: this.kills,
      damage: Math.round(this.damageDealt),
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
    else if (code === 'KeyM' || code === 'Digit4') this.useMedkit();
    else if (code === 'KeyC') this.toggleCrouch();
    else if (code === 'KeyQ') this.toggleAds();
    else if (code === 'KeyF') this.firingHeld = true;
    else if (code === 'Digit1') this.switchWeapon(0);
    else if (code === 'Digit2') this.switchWeapon(1);
    else if (code === 'Digit3') this.switchWeapon(2);
    else if (code === 'Escape') this.togglePause();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF') this.firingHeld = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.finished || this.paused) return;
    const next = (this.activeSlot + (e.deltaY > 0 ? 1 : -1) + this.slots.length) % this.slots.length;
    this.switchWeapon(next);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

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
      this.firingHeld = true;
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
      // safe inside sandboxed iframes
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

  private updatePlayer(dt: number) {
    // Combine keyboard + virtual joystick inputs
    let moveX = this.touchMoveX;
    let moveZ = this.touchMoveY; // +Y joystick is down/back, -Y is forward
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const inputMag = Math.min(1, Math.hypot(moveX, moveZ));
    if (inputMag > 0.05) {
      moveX /= Math.max(1, Math.hypot(moveX, moveZ));
      moveZ /= Math.max(1, Math.hypot(moveX, moveZ));
    }

    this.sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && inputMag > 0.3 && !this.crouching && !this.ads && moveZ < 0.2;
    const baseSpeed = this.crouching ? 4.4 : this.ads ? 5.1 : this.sprinting ? 10.6 : 7.8;

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const targetVx = (forwardX * -moveZ + rightX * moveX) * baseSpeed;
    const targetVz = (forwardZ * -moveZ + rightZ * moveX) * baseSpeed;

    this.pvx = THREE.MathUtils.damp(this.pvx, targetVx, 14, dt);
    this.pvz = THREE.MathUtils.damp(this.pvz, targetVz, 14, dt);

    const next = this.resolveHorizontalCollision(this.px + this.pvx * dt, this.pz + this.pvz * dt, 0.58);
    this.px = next[0];
    this.pz = next[1];

    // Vertical gravity & ground height
    const groundY = groundHeightAt(this.px, this.pz, this.mapId);
    this.pvy -= 22 * dt;
    this.py += this.pvy * dt;
    if (this.py <= groundY) {
      this.py = groundY;
      this.pvy = 0;
      this.grounded = true;
    }

    // Footstep sound rhythm
    const curSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.grounded && curSpeed > 1.8) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.sprinting ? 0.27 : 0.39;
        audio.step();
      }
    }

    // Orient character away from camera (over-the-shoulder aiming)
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.yaw + Math.PI;

    this.playerRig.updateAnimation({
      dt,
      time: this.elapsed,
      speed: Math.min(1, curSpeed / 9.5),
      sprinting: this.sprinting,
      crouching: this.crouching,
      airborne: !this.grounded,
      aiming: this.ads || this.firingHeld,
      recoil: this.recoilAmt,
      hasWeapon: true,
      aimPitch: this.pitch,
    });

    // Timers
    if (this.fireTimer > 0) this.fireTimer -= dt;
    this.recoilAmt = Math.max(0, this.recoilAmt - dt * 5.2);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.6);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.hitmarker = 'none';
    }
    if (this.muzzleLightLife > 0) {
      this.muzzleLightLife -= dt;
      if (this.muzzleLightLife <= 0) this.muzzleLight.intensity = 0;
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const slot = this.slots[this.activeSlot];
        const def = WEAPONS[slot.weapon];
        const need = def.magSize - slot.ammo;
        const take = Math.min(need, slot.reserve);
        slot.ammo += take;
        slot.reserve -= take;
        this.reloading = false;
      }
    }

    if (this.healing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healing = false;
        this.medkits--;
        this.hp = Math.min(this.maxHp, this.hp + 70);
        audio.heal();
      }
    }

    if (this.firingHeld) {
      this.firePlayerWeapon();
    }

    // Over-the-shoulder dynamic spring camera
    const shoulderDist = this.ads ? 1.85 : this.sprinting ? 4.95 : 4.25;
    const shoulderSide = this.ads ? 0.68 : 0.85;
    const shoulderUp = this.crouching ? 1.55 : this.ads ? 1.78 : 2.15;
    const desiredFov = this.ads ? 44 : this.sprinting ? 70 : 62;
    if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 11, dt);
      this.camera.updateProjectionMatrix();
    }

    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.4;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.4;

    const camBackX = Math.sin(this.yaw) * Math.cos(this.pitch) * shoulderDist;
    const camBackZ = Math.cos(this.yaw) * Math.cos(this.pitch) * shoulderDist;
    const camBackY = -Math.sin(this.pitch) * shoulderDist * 0.65;

    const targetCamX = this.px + rightX * shoulderSide + camBackX + shakeX;
    const targetCamZ = this.pz + rightZ * shoulderSide + camBackZ;
    const targetCamY = Math.max(groundHeightAt(targetCamX, targetCamZ, this.mapId) + 0.75, this.py + shoulderUp + camBackY + shakeY);

    const lookTargetX = this.px + rightX * shoulderSide + forwardX * 28;
    const lookTargetY = this.py + (this.crouching ? 1.15 : 1.52) + Math.sin(this.pitch) * 28;
    const lookTargetZ = this.pz + rightZ * shoulderSide + forwardZ * 28;

    this.camCurPos.x = THREE.MathUtils.damp(this.camCurPos.x, targetCamX, 16, dt);
    this.camCurPos.y = THREE.MathUtils.damp(this.camCurPos.y, targetCamY, 16, dt);
    this.camCurPos.z = THREE.MathUtils.damp(this.camCurPos.z, targetCamZ, 16, dt);
    this.camCurLook.x = THREE.MathUtils.damp(this.camCurLook.x, lookTargetX, 18, dt);
    this.camCurLook.y = THREE.MathUtils.damp(this.camCurLook.y, lookTargetY, 18, dt);
    this.camCurLook.z = THREE.MathUtils.damp(this.camCurLook.z, lookTargetZ, 18, dt);

    this.camera.position.copy(this.camCurPos);
    this.camera.lookAt(this.camCurLook);
  }

  private updateBots(dt: number) {
    for (const bot of this.bots) {
      if (!bot.alive) {
        if (this.mode.id === 'training') {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            bot.alive = true;
            bot.hp = bot.maxHp;
            bot.rig.root.visible = true;
          }
        }
        continue;
      }

      const distToPlayer = Math.hypot(this.px - bot.x, this.pz - bot.z);
      const distFromZone = Math.hypot(bot.x - this.zoneX, bot.z - this.zoneZ);
      let moveDirX = 0;
      let moveDirZ = 0;
      let speed = 3.9;
      let aiming = false;

      if (distFromZone > this.zoneRadius * 0.85) {
        const ang = Math.atan2(this.zoneZ - bot.z, this.zoneX - bot.x);
        moveDirX = Math.cos(ang);
        moveDirZ = Math.sin(ang);
        bot.yaw = Math.atan2(moveDirX, moveDirZ);
        speed = 5.4;
      } else if (distToPlayer < 42) {
        aiming = true;
        const dx = this.px - bot.x;
        const dz = this.pz - bot.z;
        bot.yaw = Math.atan2(dx, dz);

        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeTimer = 1.2 + Math.random() * 1.8;
          bot.strafeDir = -bot.strafeDir;
        }
        const inv = 1 / Math.max(distToPlayer, 0.1);
        const approach = distToPlayer > 16 ? 0.55 : distToPlayer < 9 ? -0.45 : 0;
        moveDirX = dx * inv * approach + -dz * inv * bot.strafeDir * 0.72;
        moveDirZ = dz * inv * approach + dx * inv * bot.strafeDir * 0.72;
        speed = 3.8;

        bot.fireCooldown -= dt;
        if (bot.fireCooldown <= 0) {
          bot.fireCooldown = (this.mode.id === 'training' ? 2.2 : 0.95) + Math.random() * 0.9;
          this.fireBotWeapon(bot, this.px, this.py + 1.2, this.pz, distToPlayer);
        }
      } else {
        const tdx = bot.targetX - bot.x;
        const tdz = bot.targetZ - bot.z;
        const td = Math.hypot(tdx, tdz);
        if (td < 4) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * Math.max(18, this.zoneRadius * 0.75);
          bot.targetX = this.zoneX + Math.cos(ang) * r;
          bot.targetZ = this.zoneZ + Math.sin(ang) * r;
        } else {
          moveDirX = tdx / td;
          moveDirZ = tdz / td;
          bot.yaw = Math.atan2(moveDirX, moveDirZ);
        }
      }

      if (this.mode.id !== 'training') {
        const n = this.resolveHorizontalCollision(bot.x + moveDirX * speed * dt, bot.z + moveDirZ * speed * dt, 0.58);
        bot.x = n[0];
        bot.z = n[1];
      }
      bot.y = groundHeightAt(bot.x, bot.z, this.mapId);
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;

      // Orient HP bar toward camera
      const hpBg = bot.rig.root.getObjectByName('hpBg');
      const hpFill = bot.rig.root.getObjectByName('hpFill') as THREE.Mesh | undefined;
      if (hpBg) hpBg.lookAt(this.camera.position);
      if (hpFill) {
        hpFill.lookAt(this.camera.position);
        const ratio = Math.max(0.02, bot.hp / bot.maxHp);
        hpFill.scale.x = ratio;
      }

      if (bot.hitFlash > 0) {
        bot.hitFlash -= dt;
        bot.rig.mats.vest.emissive.set(bot.hitFlash > 0 ? '#ffffff' : '#000000');
        bot.rig.mats.vest.emissiveIntensity = bot.hitFlash > 0 ? 0.55 : 0;
      }

      bot.rig.updateAnimation({
        dt,
        time: this.elapsed + bot.x * 0.1,
        speed: this.mode.id === 'training' ? 0 : Math.min(1, Math.hypot(moveDirX, moveDirZ) * (speed / 7)),
        aiming,
        hasWeapon: true,
      });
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

      let remove = false;

      if (b.dist > b.maxRange || b.y < groundHeightAt(b.x, b.z, this.mapId) - 0.1) {
        this.spawnParticles(b.x, b.y + 0.1, b.z, 3, this.sparkMat);
        remove = true;
      }

      // Collider / Gloo wall hits
      if (!remove) {
        for (let cIdx = this.colliders.length - 1; cIdx >= 0; cIdx--) {
          const c = this.colliders[cIdx];
          if (b.x > c.minX && b.x < c.maxX && b.z > c.minZ && b.z < c.maxZ && b.y < c.height) {
            if (c.isGloo && c.glooRef) {
              c.glooRef.hp -= b.damage;
              this.spawnParticles(b.x, b.y, b.z, 4, this.glooSparkMat);
              const ratio = Math.max(0.15, c.glooRef.hp / c.glooRef.maxHp);
              (c.glooRef.mesh.material as THREE.MeshPhysicalMaterial).opacity = 0.25 + ratio * 0.62;
              if (c.glooRef.hp <= 0) {
                this.scene.remove(c.glooRef.mesh);
                c.glooRef.mesh.geometry.dispose();
                this.gloos = this.gloos.filter((g) => g !== c.glooRef);
                this.colliders.splice(cIdx, 1);
              }
            } else {
              this.spawnParticles(b.x, b.y, b.z, 3, this.sparkMat);
            }
            remove = true;
            break;
          }
        }
      }

      // Bot hit detection
      if (!remove && b.isPlayer) {
        for (const bot of this.bots) {
          if (!bot.alive) continue;
          const dx = b.x - bot.x;
          const dz = b.z - bot.z;
          if (dx * dx + dz * dz < 0.72 && b.y >= bot.y && b.y <= bot.y + 2.02) {
            const isHead = b.y >= bot.y + 1.48;
            const dmg = b.damage * (isHead ? b.headshotMult : 1);
            bot.hp -= dmg;
            bot.hitFlash = 0.1;
            this.damageDealt += dmg;
            this.addFloatingDamage(bot.x, bot.y + (isHead ? 2.1 : 1.5), bot.z, dmg, isHead);
            this.spawnParticles(b.x, b.y, b.z, isHead ? 9 : 5, isHead ? this.bloodMat : this.sparkMat);
            if (isHead) this.headshots++;

            if (bot.hp <= 0) {
              bot.alive = false;
              bot.rig.root.visible = false;
              if (this.mode.id === 'training') {
                bot.respawnTimer = 2.8;
              } else {
                this.spawnLootAt(bot.x, bot.z, Math.random() > 0.5 ? 'medkit' : 'gloo');
              }
              this.kills++;
              this.hitmarker = 'kill';
              this.hitmarkerTimer = 0.28;
              audio.hitmarker(isHead, true);
              this.addKillFeed(this.playerNickname, bot.name, b.weaponName, isHead, true);

              const aliveBots = this.bots.filter((bt) => bt.alive).length;
              if (aliveBots === 0 && this.mode.id !== 'training') {
                this.finishMatch(true);
              }
            } else {
              this.hitmarker = isHead ? 'head' : 'body';
              this.hitmarkerTimer = 0.16;
              audio.hitmarker(isHead, false);
            }
            remove = true;
            break;
          }
        }
      }

      // Player hit detection
      if (!remove && !b.isPlayer && !this.finished) {
        const dx = b.x - this.px;
        const dz = b.z - this.pz;
        const top = this.crouching ? this.py + 1.35 : this.py + 1.85;
        if (dx * dx + dz * dz < 0.52 && b.y >= this.py && b.y <= top) {
          let dmg = b.damage;
          if (this.armor > 0) {
            const absorbed = Math.min(this.armor, dmg * 0.55);
            this.armor -= absorbed;
            dmg -= absorbed * 0.7;
          }
          this.hp = Math.max(0, this.hp - dmg);
          this.damageFlash = 0.85;
          this.cameraShake = Math.min(0.32, this.cameraShake + 0.18);
          this.spawnParticles(b.x, b.y, b.z, 4, this.bloodMat);
          remove = true;
          if (this.hp <= 0) {
            this.finishMatch(false);
          }
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }
  }

  private updateParticlesAndWorld(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    }

    // Loot pickups
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const lt = this.loots[i];
      lt.bobPhase += dt * 2.6;
      lt.group.children[0].position.y = 0.58 + Math.sin(lt.bobPhase) * 0.15;
      lt.group.children[0].rotation.y += dt * 1.8;

      if (Math.hypot(this.px - lt.x, this.pz - lt.z) < 2.05) {
        if (lt.type === 'medkit') this.medkits++;
        else if (lt.type === 'gloo') this.glooWalls++;
        else if (lt.type === 'vest') this.armor = this.maxArmor;
        else if (lt.type === 'ammo') {
          this.slots.forEach((s) => {
            s.reserve = Math.min(WEAPONS[s.weapon].reserveMax, s.reserve + WEAPONS[s.weapon].magSize);
          });
        } else if (lt.type === 'weapon' && lt.weaponId) {
          this.slots[this.activeSlot] = {
            weapon: lt.weaponId,
            skin: this.slots[this.activeSlot].weapon === lt.weaponId ? this.slots[this.activeSlot].skin : 0,
            ammo: WEAPONS[lt.weaponId].magSize,
            reserve: WEAPONS[lt.weaponId].reserveMax,
          };
          this.playerRig.setWeapon(lt.weaponId, this.slots[this.activeSlot].skin);
        }
        audio.click(960);
        this.scene.remove(lt.group);
        this.loots.splice(i, 1);
      }
    }

    // Airdrops
    this.airdropTimer -= dt;
    if (this.airdropTimer <= 0 && this.airdrops.length < 2 && this.mode.id !== 'training') {
      this.airdropTimer = 45;
      this.spawnAirdrop();
    }
    for (const ad of this.airdrops) {
      if (!ad.landed) {
        const gy = groundHeightAt(ad.x, ad.z, this.mapId);
        ad.y -= dt * 4.5;
        if (ad.y <= gy) {
          ad.y = gy;
          ad.landed = true;
          ad.chute.visible = false;
        }
        ad.group.position.set(ad.x, ad.y, ad.z);
      } else if (!ad.opened && Math.hypot(this.px - ad.x, this.pz - ad.z) < 3.0) {
        ad.opened = true;
        ad.beacon.visible = false;
        this.armor = 100;
        this.ep = 100;
        this.medkits += 2;
        this.glooWalls += 3;
        this.slots[0].weapon = 'awm';
        this.slots[0].ammo = WEAPONS.awm.magSize;
        this.slots[0].reserve = WEAPONS.awm.reserveMax;
        this.playerRig.setWeapon('awm', this.slots[0].skin);
        audio.heal();
      }
    }

    // Safe zone shrink & EP regen
    if (this.mode.id !== 'training') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.zoneRadius > this.zoneTargetRadius) {
        this.zoneRadius = Math.max(this.zoneTargetRadius, this.zoneRadius - this.zoneShrinkRate * dt);
      }
      this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
      if (this.timeLeft <= 0) {
        this.finishMatch(true);
      }
    }

    this.zoneTickTimer -= dt;
    if (this.zoneTickTimer <= 0) {
      this.zoneTickTimer = 1.0;
      if (this.hp < this.maxHp && this.ep > 0) {
        const heal = Math.min(2, this.ep, this.maxHp - this.hp);
        this.hp += heal;
        this.ep -= heal;
      }
      if (Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ) > this.zoneRadius) {
        this.hp = Math.max(0, this.hp - 4);
        this.damageFlash = 0.65;
        if (this.hp <= 0) this.finishMatch(false);
      }
    }

    // Floating damages decay
    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      this.floatingDamages[i].life -= dt;
      this.floatingDamages[i].y -= dt * 11;
      if (this.floatingDamages[i].life <= 0) this.floatingDamages.splice(i, 1);
    }

    // Expire old kill feed entries
    this.killFeed = this.killFeed.filter((k) => this.elapsed - k.time < 5.5);
  }

  private emitHud() {
    const aliveBots = this.bots.filter((b) => b.alive).length;
    const minimapEntities: MinimapEntity[] = [];
    for (const b of this.bots) {
      if (!b.alive) continue;
      minimapEntities.push({
        x: b.x / this.arenaHalf,
        z: b.z / this.arenaHalf,
        type: this.elapsed - b.lastFiredTime < 1.2 ? 'firing' : 'bot',
      });
    }
    for (const ad of this.airdrops) {
      if (!ad.opened) minimapEntities.push({ x: ad.x / this.arenaHalf, z: ad.z / this.arenaHalf, type: 'airdrop' });
    }
    for (const g of this.gloos) {
      minimapEntities.push({ x: g.x / this.arenaHalf, z: g.z / this.arenaHalf, type: 'gloo' });
    }

    let lootPrompt: string | null = null;
    for (const lt of this.loots) {
      if (Math.hypot(this.px - lt.x, this.pz - lt.z) < 4.5) {
        lootPrompt = lt.label;
        break;
      }
    }

    const activeDef = WEAPONS[this.slots[this.activeSlot].weapon];
    this.onHudUpdate({
      active: true,
      modeId: this.mode.id,
      modeTitle: this.mode.title,
      mapName: MAP_LABELS[this.mapId],
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      ep: Math.round(this.ep),
      maxEp: this.maxEp,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      helmet: this.helmet,
      medkits: this.medkits,
      glooWalls: this.glooWalls,
      kills: this.kills,
      damage: Math.round(this.damageDealt),
      headshots: this.headshots,
      alive: aliveBots + (this.hp > 0 ? 1 : 0),
      totalPlayers: this.totalPlayers,
      timeLeft: Math.ceil(this.timeLeft),
      zoneRadius: Math.round(this.zoneRadius),
      zoneTargetRadius: Math.round(this.zoneTargetRadius),
      zoneNormX: this.zoneX / this.arenaHalf,
      zoneNormZ: this.zoneZ / this.arenaHalf,
      zoneNormR: this.zoneRadius / this.arenaHalf,
      targetZoneNormX: this.zoneX / this.arenaHalf,
      targetZoneNormZ: this.zoneZ / this.arenaHalf,
      targetZoneNormR: this.zoneTargetRadius / this.arenaHalf,
      inZone: Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ) <= this.zoneRadius,
      activeSlot: this.activeSlot,
      slots: this.slots.map((s) => ({
        weapon: s.weapon,
        skin: s.skin,
        name: WEAPONS[s.weapon].name,
        ammo: s.ammo,
        magSize: WEAPONS[s.weapon].magSize,
        reserve: s.reserve,
      })),
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - this.reloadTimer / (activeDef.reloadMs / 1000) : 0,
      healing: this.healing,
      healProgress: this.healing ? 1 - this.healTimer / 1.8 : 0,
      ads: this.ads,
      crouching: this.crouching,
      sprinting: this.sprinting,
      pointerLocked: this.pointerLocked,
      hitmarker: this.hitmarker,
      damageFlash: this.damageFlash,
      playerNormX: this.px / this.arenaHalf,
      playerNormZ: this.pz / this.arenaHalf,
      playerYaw: this.yaw,
      minimapEntities,
      killFeed: [...this.killFeed],
      floatingDamages: [...this.floatingDamages],
      lootPrompt,
      paused: this.paused,
      finished: this.finished,
      result: this.matchResult,
    });
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      if (!this.paused && !this.finished) {
        this.elapsed += dt;
        this.survivalSec += dt;
        this.updatePlayer(dt);
        this.updateBots(dt);
        this.updateBullets(dt);
        this.updateParticlesAndWorld(dt);
      }

      this.renderer.render(this.scene, this.camera);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }

      if (this.isSoftwareGl) {
        this.frameId = afterDraw(this.renderer, tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = afterDraw(this.renderer, tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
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
