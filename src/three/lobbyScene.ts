import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DEFAULT_LOOK, EMOTES } from '../data/catalog';
import type { CharacterLook, EquippedWeapon, GameSettings, PetId, TeamMember, WeaponId, WeaponSkinId } from '../types/game';
import { createCharacterRig, type CharacterRig } from './character';
import {
  afterDraw,
  createContactShadowTexture,
  createLobbyFloorTexture,
  createSkyGradientTexture,
  createSunGlowTexture,
  detectSoftwareWebGL,
  disposeSafe,
} from './textures';
import { buildWeaponMesh } from './weapons';
import { buildPetCompanion, type PetCompanionRig } from './worldProps';

export type LobbyCameraMode = 'choice' | 'auth' | 'lobby' | 'profile' | 'vault' | 'armory' | 'redeem';

interface CameraPreset {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

const CAMERA_PRESETS: Record<LobbyCameraMode, CameraPreset> = {
  choice: { pos: [1.3, 1.48, 4.1], look: [0.4, 1.1, 0], fov: 42 },
  auth: { pos: [1.65, 1.52, 3.85], look: [0.85, 1.12, 0], fov: 40 },
  lobby: { pos: [0.0, 1.55, 4.55], look: [0.0, 1.12, 0], fov: 42 },
  profile: { pos: [0.95, 1.42, 3.8], look: [0.72, 1.05, 0], fov: 40 },
  vault: { pos: [0.45, 1.38, 3.45], look: [0.28, 1.02, 0], fov: 39 },
  armory: { pos: [0.0, 0.95, 2.55], look: [0.0, 0.85, 0], fov: 38 },
  redeem: { pos: [-1.4, 1.55, 4.5], look: [0.0, 1.2, 0], fov: 45 },
};

const _vecTargetPos = new THREE.Vector3();
const _vecTargetLook = new THREE.Vector3();

export class LobbySceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;

  private heroRig: CharacterRig;
  private heroGroup: THREE.Group;
  private petRig: PetCompanionRig | null = null;
  private currentPetId: PetId | null = null;
  private mateRigs: CharacterRig[] = [];
  private matesGroup: THREE.Group;
  private weaponStageGroup: THREE.Group;
  private armoryHaloRing: THREE.Mesh | null = null;
  private armoryInnerRing: THREE.Mesh | null = null;
  private currentShowcaseWeapon: THREE.Group | null = null;
  private showcaseKey = '';
  private ringOuter: THREE.Mesh;
  private ringInner: THREE.Mesh;
  private ringMid: THREE.Mesh;
  private cloudsGroup: THREE.Group;
  private emberPoints: THREE.Points;
  private emberSpeeds: Float32Array;

  private cameraMode: LobbyCameraMode = 'choice';
  private curLook = new THREE.Vector3(0, 1.1, 0);
  private targetAngle = 0;
  private curAngle = 0;
  private angVel = 0;
  private weaponAngle = 0.45;
  private weaponAngVel = 0;
  private weaponPitch = 0.08;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerDownTime = 0;

  private activeEmoteId = -1;
  private emoteTime = 0;
  private emoteDuration = 0;

  private keyLight: THREE.DirectionalLight;
  private targetFpsCap = 0;
  private frameAccum = 0;

  private onTapCharacter?: () => void;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, onTapCharacter?: () => void, initialSettings?: GameSettings) {
    this.container = container;
    this.onTapCharacter = onTapCharacter;
    this.isSoftwareGl = detectSoftwareWebGL();
    const gfx = initialSettings?.graphics || 'medium';
    const wantShadows = !this.isSoftwareGl && gfx !== 'low' && (initialSettings?.shadows ?? true);
    this.targetFpsCap = initialSettings?.highFps === 'normal' ? 1 / 61 : 0;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && gfx !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    const dprCap = gfx === 'max' ? 1.75 : gfx === 'high' ? 1.5 : gfx === 'medium' ? 1.2 : 1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.shadowMap.enabled = wantShadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Vibrant sunset-cyber sky deck gradient!
    this.scene = new THREE.Scene();
    this.scene.background = createSkyGradientTexture('#123985', '#5a43d6', '#ff8b4a');
    this.scene.fog = new THREE.FogExp2('#3b3a78', 0.026);

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.renderer.setSize(w, h);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 90);
    this.camera.position.set(...CAMERA_PRESETS.choice.pos);
    this.camera.lookAt(...CAMERA_PRESETS.choice.look);

    if (!this.isSoftwareGl && gfx !== 'low') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    // Colorful 3-Point Warm-Sun / Electric-Cyan / Coral-Gold Studio Rig
    const hemi = new THREE.HemisphereLight('#a5d8ff', '#4b2a58', gfx === 'low' ? 1.5 : 1.22);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2cc', 2.45);
    keyLight.position.set(4.0, 6.8, 5.2);
    keyLight.castShadow = wantShadows;
    const shSize = gfx === 'max' ? 1024 : 512;
    keyLight.shadow.mapSize.set(shSize, shSize);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    const d = 4.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.keyLight = keyLight;
    this.scene.add(keyLight);

    const rimCyan = new THREE.DirectionalLight('#22d3ee', 1.6);
    rimCyan.position.set(-4.5, 3.6, -3.2);
    this.scene.add(rimCyan);

    const rimCoral = new THREE.DirectionalLight('#ff6b6b', 1.35);
    rimCoral.position.set(4.6, 2.8, -3.6);
    this.scene.add(rimCoral);

    // Sleek reflective hexagonal sky-deck floor
    const floorTex = createLobbyFloorTexture();
    floorTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 40),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.38,
        metalness: 0.48,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Multi-tiered futuristic hero pedestal
    const pedBaseMat = new THREE.MeshStandardMaterial({ color: '#1e2b4a', roughness: 0.3, metalness: 0.72 });
    const pedTopMat = new THREE.MeshStandardMaterial({ color: '#273a66', roughness: 0.24, metalness: 0.78 });
    const pedLower = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.98, 0.1, 48), pedBaseMat);
    pedLower.position.y = 0.05;
    pedLower.receiveShadow = true;
    this.scene.add(pedLower);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.62, 0.12, 48), pedTopMat);
    pedestal.position.y = 0.11;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    // Triple counter-rotating glowing energy rings
    this.ringOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.88, 1.98, 48),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringOuter.position.y = 0.02;
    this.scene.add(this.ringOuter);

    this.ringMid = new THREE.Mesh(
      new THREE.RingGeometry(1.52, 1.6, 36, 1, 0, Math.PI * 1.6),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.ringMid.rotation.x = -Math.PI / 2;
    this.ringMid.position.y = 0.105;
    this.scene.add(this.ringMid);

    this.ringInner = new THREE.Mesh(
      new THREE.RingGeometry(1.18, 1.24, 48),
      new THREE.MeshBasicMaterial({
        color: '#f43f5e',
        transparent: true,
        opacity: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.ringInner.rotation.x = -Math.PI / 2;
    this.ringInner.position.y = 0.175;
    this.scene.add(this.ringInner);

    // Soft ambient pedestal glow aura
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 2.0),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.174;
    this.scene.add(shadowPlane);

    this.cloudsGroup = new THREE.Group();
    this.scene.add(this.cloudsGroup);
    this.buildBackdrop();

    // Vibrant multi-color floating energy sparkles (gold, cyan, coral)
    const emberCount = 48;
    const positions = new Float32Array(emberCount * 3);
    const colors = new Float32Array(emberCount * 3);
    const palette = [new THREE.Color('#fde047'), new THREE.Color('#38bdf8'), new THREE.Color('#fb7185')];
    this.emberSpeeds = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = Math.random() * 5.8;
      positions[i * 3 + 2] = -1.2 - Math.random() * 11;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      this.emberSpeeds[i] = 0.35 + Math.random() * 0.75;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    eGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const eMat = new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(eGeo, eMat);
    this.scene.add(this.emberPoints);

    // Sculpted hero character rig (casts crisp key shadow)
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.set(0, 0.17, 0);
    this.heroRig = createCharacterRig(DEFAULT_LOOK, false, true);
    this.heroRig.setWeapon('m4a1', 0);
    this.heroGroup.add(this.heroRig.root);
    this.scene.add(this.heroGroup);

    // Teammates group
    this.matesGroup = new THREE.Group();
    this.scene.add(this.matesGroup);

    // Armory floating 3D weapon pedestal group
    this.weaponStageGroup = new THREE.Group();
    this.weaponStageGroup.position.set(0, 0.92, 0.25);
    this.weaponStageGroup.visible = false;
    this.scene.add(this.weaponStageGroup);

    this.armoryHaloRing = new THREE.Mesh(
      new THREE.RingGeometry(0.64, 0.72, 40, 1, 0, Math.PI * 1.7),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    this.armoryHaloRing.rotation.x = -Math.PI / 2;
    this.armoryHaloRing.position.set(0, 0.36, 0.25);
    this.armoryHaloRing.visible = false;
    this.scene.add(this.armoryHaloRing);

    this.armoryInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.48, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
    );
    this.armoryInnerRing.rotation.x = -Math.PI / 2;
    this.armoryInnerRing.position.set(0, 0.37, 0.25);
    this.armoryInnerRing.visible = false;
    this.scene.add(this.armoryInnerRing);

    this.setShowcaseWeapon('m4a1', 0);
    this.setHeroPet('falco');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.startLoop();
  }

  private buildBackdrop() {
    // Glowing golden sun disc on horizon
    const sunSprite = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({
        map: createSunGlowTexture('#ffe082'),
        transparent: true,
        depthWrite: false,
      }),
    );
    sunSprite.position.set(0, 4.2, -28);
    this.scene.add(sunSprite);

    // Sleek futuristic curved sky-arch frame
    const archMat = new THREE.MeshStandardMaterial({ color: '#1e2c4f', roughness: 0.4, metalness: 0.68 });
    const trimCyan = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 });
    const trimGold = new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.78 });

    const arch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.26, 10, 40, Math.PI), archMat);
    arch.position.set(0, 0, -6.5);
    this.scene.add(arch);

    const archGlow = new THREE.Mesh(new THREE.TorusGeometry(6.52, 0.045, 6, 40, Math.PI), trimCyan);
    archGlow.position.set(0, 0, -6.28);
    this.scene.add(archGlow);

    [-4.8, 4.8].forEach((x, idx) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 6.2, 8), archMat);
      p.position.set(x, 3.1, -6.1);
      p.rotation.z = idx === 0 ? -0.14 : 0.14;
      this.scene.add(p);

      const strip = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 3.6, 3, 6), idx === 0 ? trimGold : trimCyan);
      strip.position.set(x + (idx === 0 ? 0.22 : -0.22), 2.8, -5.85);
      strip.rotation.z = idx === 0 ? -0.14 : 0.14;
      this.scene.add(strip);
    });

    // Colorful layered distant sunset mountain peaks
    const mFarMat = new THREE.MeshStandardMaterial({ color: '#4c3575', roughness: 0.9, metalness: 0.05 });
    const mNearMat = new THREE.MeshStandardMaterial({ color: '#2b3a67', roughness: 0.85, metalness: 0.1 });
    const peaks: Array<[number, number, number, number, THREE.Material]> = [
      [-14, 0, -22, 8.2, mFarMat],
      [-6.5, 0, -24, 11.4, mFarMat],
      [1.8, 0, -25, 9.0, mFarMat],
      [8.5, 0, -23, 12.0, mFarMat],
      [15, 0, -21, 7.6, mFarMat],
      [-9.5, 0, -17, 5.2, mNearMat],
      [10.2, 0, -17, 5.8, mNearMat],
    ];
    peaks.forEach(([x, y, z, h, mat]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(h * 0.82, h, 7), mat);
      cone.position.set(x, y + h * 0.42, z);
      cone.rotation.y = x * 0.3;
      this.scene.add(cone);
    });

    // Stylized drifting fluffy sunset clouds
    const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffedd5', transparent: true, opacity: 0.65 });
    const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
    [
      [-9, 5.8, -19, 1.8],
      [-2.5, 7.2, -22, 2.2],
      [6.5, 6.2, -20, 2.0],
      [12, 5.4, -18, 1.5],
    ].forEach(([cx, cy, cz, sc]) => {
      const cluster = new THREE.Group();
      cluster.position.set(cx, cy, cz);
      [-1.0, 0, 1.0].forEach((ox, i) => {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        puff.position.set(ox * sc * 0.72, i === 1 ? sc * 0.25 : 0, 0);
        puff.scale.set(sc * (i === 1 ? 1.15 : 0.82), sc * (i === 1 ? 0.65 : 0.48), sc * 0.65);
        cluster.add(puff);
      });
      this.cloudsGroup.add(cluster);
    });

    // Vibrant horizon energy band
    const horizon = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 0.24),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.5 }),
    );
    horizon.position.set(0, 0.12, -12);
    this.scene.add(horizon);
  }

  public setCameraMode(mode: LobbyCameraMode) {
    this.cameraMode = mode;
    const isArmory = mode === 'armory';
    this.heroGroup.visible = !isArmory;
    this.matesGroup.visible = mode === 'lobby';
    this.weaponStageGroup.visible = isArmory;
    if (this.armoryHaloRing) this.armoryHaloRing.visible = isArmory;
    if (this.armoryInnerRing) this.armoryInnerRing.visible = isArmory;
    if (this.petRig) this.petRig.group.visible = !isArmory;
    if (mode === 'vault') {
      this.targetAngle = 0.25;
    } else if (mode === 'lobby') {
      this.targetAngle = 0;
    }
  }

  public applySettings(settings: GameSettings) {
    const dprCap = settings.graphics === 'max' ? 1.75 : settings.graphics === 'high' ? 1.5 : settings.graphics === 'medium' ? 1.2 : 1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap));
    const wantShadows = !this.isSoftwareGl && settings.graphics !== 'low' && settings.shadows;
    this.renderer.shadowMap.enabled = wantShadows;
    this.keyLight.castShadow = wantShadows;
    this.renderer.shadowMap.needsUpdate = true;
    this.targetFpsCap = settings.highFps === 'normal' ? 1 / 61 : 0;
  }

  public setHeroLook(look: CharacterLook) {
    this.heroRig.applyLook(look);
  }

  public setHeroPet(petId: PetId | null) {
    if (petId === this.currentPetId && this.petRig) return;
    if (this.petRig) {
      this.heroGroup.remove(this.petRig.group);
      this.petRig.dispose();
      this.petRig = null;
    }
    this.currentPetId = petId;
    if (!petId) return;
    const rig = buildPetCompanion(petId);
    rig.group.position.set(0.86, 1.52, -0.18);
    rig.group.visible = this.cameraMode !== 'armory';
    this.heroGroup.add(rig.group);
    this.petRig = rig;
  }

  public setHeroWeapon(weapon: EquippedWeapon | null) {
    this.heroRig.setWeapon(weapon ? weapon.weapon : null, weapon ? weapon.skin : 0);
  }

  public setShowcaseWeapon(weaponId: WeaponId, skinId: WeaponSkinId) {
    const key = `${weaponId}:${skinId}`;
    if (key === this.showcaseKey && this.currentShowcaseWeapon) return;
    this.showcaseKey = key;
    if (this.currentShowcaseWeapon) {
      this.weaponStageGroup.remove(this.currentShowcaseWeapon);
      disposeSafe(this.currentShowcaseWeapon);
    }
    const mesh = buildWeaponMesh(weaponId, skinId);
    mesh.rotation.y = Math.PI / 2;
    mesh.scale.setScalar(1.85);
    mesh.position.set(0.18, 0, 0);
    this.weaponStageGroup.add(mesh);
    this.currentShowcaseWeapon = mesh;
  }

  public setTeamMembers(members: TeamMember[]) {
    this.mateRigs.forEach((r) => {
      this.matesGroup.remove(r.root);
      r.dispose();
    });
    this.mateRigs = [];

    const slots: Array<[number, number, number, number]> = [
      [-1.35, 0.0, -0.85, 0.35],
      [1.35, 0.0, -0.85, -0.35],
      [-2.35, 0.0, -1.65, 0.45],
      [2.35, 0.0, -1.65, -0.45],
    ];

    members.slice(0, 4).forEach((m, i) => {
      // Mates skip shadow casting for fast Android lobby FPS (they have contact shadow discs)
      const rig = createCharacterRig(m.look, false, false);
      if (m.wp) {
        const [wid, sid] = m.wp.split(':');
        rig.setWeapon((wid || 'm4a1') as WeaponId, Number(sid || 0) as WeaponSkinId);
      } else {
        rig.setWeapon('scar', 0);
      }
      const [x, y, z, rotY] = slots[i];
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = rotY;
      this.matesGroup.add(rig.root);
      this.mateRigs.push(rig);
    });
  }

  public playEmote(emoteId: number) {
    const def = EMOTES.find((e) => e.id === emoteId);
    if (!def) return;
    this.activeEmoteId = emoteId;
    this.emoteTime = 0;
    this.emoteDuration = def.duration;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.pointerDownTime = performance.now();
    this.angVel = 0;
    this.weaponAngVel = 0;
    this.renderer.domElement.style.cursor = 'grabbing';
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.cameraMode === 'armory') {
      this.weaponAngle += dx * 0.011;
      this.weaponAngVel = dx * 0.011;
      this.weaponPitch = THREE.MathUtils.clamp(this.weaponPitch + dy * 0.006, -0.42, 0.42);
    } else {
      this.targetAngle += dx * 0.012;
      this.angVel = dx * 0.012;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;
    this.renderer.domElement.style.cursor = 'grab';
    const dist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    const dt = performance.now() - this.pointerDownTime;
    if (dist < 10 && dt < 420 && this.cameraMode === 'lobby' && this.onTapCharacter) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.heroGroup, true);
      if (hits.length > 0) this.onTapCharacter();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onContextRestored = () => {
    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
  };

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      if (this.targetFpsCap > 0) {
        this.frameAccum += rawDt;
        if (this.frameAccum < this.targetFpsCap) {
          this.frameId = requestAnimationFrame(tick);
          return;
        }
      }
      const dt = Math.min(this.targetFpsCap > 0 ? this.frameAccum : rawDt, 0.05);
      this.frameAccum = 0;
      this.elapsed += dt;

      if (!this.dragging) {
        if (this.cameraMode === 'armory') {
          this.weaponAngle += this.weaponAngVel + dt * 0.35;
          this.weaponAngVel *= Math.pow(0.92, dt * 60);
        } else {
          this.targetAngle += this.angVel;
          this.angVel *= Math.pow(0.92, dt * 60);
          if (Math.abs(this.angVel) < 0.0005) this.angVel = 0;
        }
      }

      this.curAngle = THREE.MathUtils.damp(this.curAngle, this.targetAngle, 10, dt);
      this.heroGroup.rotation.y = this.curAngle;

      if (this.weaponStageGroup.visible) {
        this.weaponStageGroup.rotation.y = this.weaponAngle;
        this.weaponStageGroup.rotation.x = THREE.MathUtils.damp(this.weaponStageGroup.rotation.x, this.weaponPitch, 8, dt);
        this.weaponStageGroup.position.y = 0.9 + Math.sin(this.elapsed * 2.0) * 0.04;
      }

      if (this.activeEmoteId >= 0) {
        this.emoteTime += dt;
        if (this.emoteTime >= this.emoteDuration) this.activeEmoteId = -1;
      }

      this.heroRig.updateAnimation({
        dt,
        time: this.elapsed,
        speed: 0,
        lobbyPose: true,
        emoteId: this.activeEmoteId,
        emoteTime: this.emoteTime,
        emoteDuration: this.emoteDuration,
      });

      this.mateRigs.forEach((m, idx) => {
        m.updateAnimation({ dt, time: this.elapsed + idx * 4.8 + 1.9, speed: 0, lobbyPose: true });
      });

      // Counter-rotating colorful pedestal holo-rings
      this.ringOuter.rotation.z = -this.elapsed * 0.2;
      this.ringMid.rotation.z = this.elapsed * 0.55;
      this.ringInner.rotation.z = this.elapsed * 0.34;
      (this.ringOuter.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(this.elapsed * 2.1) * 0.18;
      (this.ringInner.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.cos(this.elapsed * 2.6) * 0.18;

      if (this.armoryHaloRing && this.armoryHaloRing.visible) {
        this.armoryHaloRing.rotation.z = this.elapsed * 0.8;
      }
      if (this.armoryInnerRing && this.armoryInnerRing.visible) {
        this.armoryInnerRing.rotation.z = -this.elapsed * 0.5;
      }

      // Gentle drifting clouds
      this.cloudsGroup.children.forEach((c, idx) => {
        c.position.x += Math.sin(this.elapsed * 0.12 + idx) * dt * 0.12;
      });

      // Lively hovering pet companion animation
      if (this.petRig && this.petRig.group.visible) {
        this.petRig.group.position.y = 1.48 + Math.sin(this.elapsed * 2.8) * 0.095;
        this.petRig.group.position.x = 0.88 + Math.cos(this.elapsed * 1.5) * 0.065;
        this.petRig.group.rotation.y = Math.sin(this.elapsed * 1.35) * 0.32;
        if (this.petRig.wingL && this.petRig.wingR) {
          const flap = Math.sin(this.elapsed * 9.0) * 0.34;
          this.petRig.wingL.rotation.z = flap;
          this.petRig.wingR.rotation.z = -flap;
        }
        if (this.petRig.tail) {
          this.petRig.tail.rotation.y = Math.sin(this.elapsed * 6.5) * 0.3;
        }
        if (this.petRig.halo) {
          this.petRig.halo.rotation.z = this.elapsed * 2.4;
        }
      }

      const posAttr = this.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < this.emberSpeeds.length; i++) {
        arr[i * 3 + 1] += this.emberSpeeds[i] * dt;
        arr[i * 3] += Math.sin(this.elapsed * 1.6 + i) * 0.18 * dt;
        if (arr[i * 3 + 1] > 6.0) {
          arr[i * 3 + 1] = 0.1;
          arr[i * 3] = (Math.random() - 0.5) * 16;
        }
      }
      posAttr.needsUpdate = true;

      const preset = CAMERA_PRESETS[this.cameraMode];
      _vecTargetPos.set(...preset.pos);
      _vecTargetLook.set(...preset.look);
      if (this.cameraMode === 'choice') {
        _vecTargetPos.x += Math.sin(this.elapsed * 0.35) * 0.35;
      }

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _vecTargetPos.x, 5.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _vecTargetPos.y, 5.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _vecTargetPos.z, 5.5, dt);

      this.curLook.x = THREE.MathUtils.damp(this.curLook.x, _vecTargetLook.x, 6, dt);
      this.curLook.y = THREE.MathUtils.damp(this.curLook.y, _vecTargetLook.y, 6, dt);
      this.curLook.z = THREE.MathUtils.damp(this.curLook.z, _vecTargetLook.z, 6, dt);
      this.camera.lookAt(this.curLook);

      if (Math.abs(this.camera.fov - preset.fov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, preset.fov, 6, dt);
        this.camera.updateProjectionMatrix();
      }

      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.frameId = afterDraw(this.renderer, tick, () => this.disposed);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.heroRig.dispose();
    this.petRig?.dispose();
    this.mateRigs.forEach((m) => m.dispose());
    this.scene.remove(this.heroGroup);
    this.scene.remove(this.matesGroup);
    disposeSafe(this.scene);
    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }
    this.renderer.dispose();
  }
}
