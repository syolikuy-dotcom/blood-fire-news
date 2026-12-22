import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DEFAULT_LOOK, EMOTES } from '../data/catalog';
import type { CharacterLook, EquippedWeapon, GameSettings, TeamMember, WeaponId, WeaponSkinId } from '../types/game';
import { createCharacterRig, type CharacterRig } from './character';
import {
  createContactShadowTexture,
  createLobbyFloorTexture,
  createSkyGradientTexture,
  detectSoftwareWebGL,
} from './textures';
import { buildWeaponMesh } from './weapons';

export type LobbyCameraMode = 'choice' | 'auth' | 'lobby' | 'profile' | 'vault' | 'armory' | 'redeem';

interface CameraPreset {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

const CAMERA_PRESETS: Record<LobbyCameraMode, CameraPreset> = {
  choice: { pos: [1.3, 1.48, 4.1], look: [0.4, 1.1, 0], fov: 42 },
  auth: { pos: [1.65, 1.52, 3.85], look: [0.85, 1.12, 0], fov: 40 },
  lobby: { pos: [0.0, 1.55, 4.6], look: [0.0, 1.15, 0], fov: 42 },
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
  private mateRigs: CharacterRig[] = [];
  private matesGroup: THREE.Group;
  private weaponStageGroup: THREE.Group;
  private currentShowcaseWeapon: THREE.Group | null = null;
  private showcaseKey = '';
  private ringOuter: THREE.Mesh;
  private ringInner: THREE.Mesh;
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
    this.renderer.toneMappingExposure = 1.15;
    const dprCap = gfx === 'max' ? 2 : gfx === 'high' ? 1.5 : gfx === 'medium' ? 1.25 : 1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.shadowMap.enabled = wantShadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = createSkyGradientTexture('#0b1019', '#1b2638', '#2a1216');
    this.scene.fog = new THREE.FogExp2('#141822', 0.042);

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.renderer.setSize(w, h);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 80);
    this.camera.position.set(...CAMERA_PRESETS.choice.pos);
    this.camera.lookAt(...CAMERA_PRESETS.choice.look);

    if (!this.isSoftwareGl && gfx !== 'low') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    // 3-Point Warm/Cool Tactical Lighting
    const hemi = new THREE.HemisphereLight('#9ec5eb', '#3b181b', gfx === 'low' ? 1.25 : 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff0d8', 2.35);
    keyLight.position.set(3.5, 6.2, 4.5);
    keyLight.castShadow = wantShadows;
    const shSize = gfx === 'max' || gfx === 'high' ? 1024 : 512;
    keyLight.shadow.mapSize.set(shSize, shSize);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    const d = 4.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.keyLight = keyLight;
    this.scene.add(keyLight);

    const rimRed = new THREE.DirectionalLight('#ff3b3b', 1.65);
    rimRed.position.set(-4.2, 3.2, -3.5);
    this.scene.add(rimRed);

    const rimCool = new THREE.DirectionalLight('#5aaeff', 0.85);
    rimCool.position.set(4.5, 2.5, -3.8);
    this.scene.add(rimCool);

    // Floor & glowing tactical pedestal
    const floorTex = createLobbyFloorTexture();
    floorTex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 36),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.48,
        metalness: 0.42,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#19202b',
      roughness: 0.32,
      metalness: 0.65,
    });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.7, 0.14, 48), pedestalMat);
    pedestal.position.y = 0.07;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    const outerMat = new THREE.MeshBasicMaterial({ color: '#f5b800', transparent: true, opacity: 0.72 });
    this.ringOuter = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.7, 64), outerMat);
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringOuter.position.y = 0.02;
    this.scene.add(this.ringOuter);

    const innerMat = new THREE.MeshBasicMaterial({ color: '#e0202a', transparent: true, opacity: 0.65 });
    this.ringInner = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.24, 64), innerMat);
    this.ringInner.rotation.x = -Math.PI / 2;
    this.ringInner.position.y = 0.145;
    this.scene.add(this.ringInner);

    // Soft contact shadow directly under hero
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.9),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.146;
    this.scene.add(shadowPlane);

    // Architectural tactical backdrop arches & mountain silhouettes
    this.buildBackdrop();

    // Rising fire ember particles (lightweight pool)
    const emberCount = 36;
    const positions = new Float32Array(emberCount * 3);
    this.emberSpeeds = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = Math.random() * 5.5;
      positions[i * 3 + 2] = -1.5 - Math.random() * 10;
      this.emberSpeeds[i] = 0.35 + Math.random() * 0.75;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const eMat = new THREE.PointsMaterial({
      color: '#ff6e24',
      size: 0.085,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(eGeo, eMat);
    this.scene.add(this.emberPoints);

    // Hero character rig
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.set(0, 0.14, 0);
    this.heroRig = createCharacterRig(DEFAULT_LOOK);
    this.heroRig.setWeapon('m4a1', 0);
    this.heroGroup.add(this.heroRig.root);
    this.scene.add(this.heroGroup);

    // Teammates group
    this.matesGroup = new THREE.Group();
    this.scene.add(this.matesGroup);

    // Armory floating 3D weapon pedestal group
    this.weaponStageGroup = new THREE.Group();
    this.weaponStageGroup.position.set(0, 0.9, 0.25);
    this.weaponStageGroup.visible = false;
    this.scene.add(this.weaponStageGroup);
    this.setShowcaseWeapon('m4a1', 0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.startLoop();
  }

  private buildBackdrop() {
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#141a24', roughness: 0.7, metalness: 0.35 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#e0202a', transparent: true, opacity: 0.7 });
    const amberMat = new THREE.MeshBasicMaterial({ color: '#f5b800', transparent: true, opacity: 0.55 });

    // Angled tactical hangar pillars framing the window
    [-5.5, -2.8, 2.8, 5.5].forEach((x, idx) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.8, 0.55), pillarMat);
      p.position.set(x, 3.2, -5.8);
      p.rotation.z = idx < 2 ? -0.06 : 0.06;
      this.scene.add(p);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.4, 0.06), idx === 1 || idx === 2 ? glowMat : amberMat);
      strip.position.set(x + (idx < 2 ? 0.22 : -0.22), 2.5, -5.45);
      this.scene.add(strip);
    });

    // Overhead beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.55, 0.75), pillarMat);
    beam.position.set(0, 6.1, -5.8);
    this.scene.add(beam);

    // Distant jagged mountains silhouette behind hangar window
    const mMat = new THREE.MeshStandardMaterial({ color: '#1f2b3d', roughness: 0.95, metalness: 0.05 });
    const peaks: Array<[number, number, number, number]> = [
      [-12, 0, -20, 7.5],
      [-5.5, 0, -22, 10.5],
      [1.2, 0, -23, 8.2],
      [7.8, 0, -21, 11.2],
      [14, 0, -19, 7.0],
    ];
    peaks.forEach(([x, y, z, h]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(h * 0.78, h, 5), mMat);
      cone.position.set(x, y + h * 0.45, z);
      cone.rotation.y = x * 0.3;
      this.scene.add(cone);
    });

    // Background glowing horizon line
    const horizon = new THREE.Mesh(new THREE.PlaneGeometry(46, 0.14), new THREE.MeshBasicMaterial({ color: '#ff422e', transparent: true, opacity: 0.4 }));
    horizon.position.set(0, 0.08, -11);
    this.scene.add(horizon);
  }

  public setCameraMode(mode: LobbyCameraMode) {
    this.cameraMode = mode;
    const isArmory = mode === 'armory';
    this.heroGroup.visible = !isArmory;
    this.matesGroup.visible = mode === 'lobby';
    this.weaponStageGroup.visible = isArmory;
    if (mode === 'vault') {
      this.targetAngle = 0.25;
    } else if (mode === 'lobby') {
      this.targetAngle = 0;
    }
  }

  public applySettings(settings: GameSettings) {
    const dprCap = settings.graphics === 'max' ? 2 : settings.graphics === 'high' ? 1.5 : settings.graphics === 'medium' ? 1.25 : 1;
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

  public setHeroWeapon(weapon: EquippedWeapon | null) {
    this.heroRig.setWeapon(weapon ? weapon.weapon : null, weapon ? weapon.skin : 0);
  }

  public setShowcaseWeapon(weaponId: WeaponId, skinId: WeaponSkinId) {
    const key = `${weaponId}:${skinId}`;
    if (key === this.showcaseKey && this.currentShowcaseWeapon) return;
    this.showcaseKey = key;
    if (this.currentShowcaseWeapon) {
      this.weaponStageGroup.remove(this.currentShowcaseWeapon);
      this.currentShowcaseWeapon.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    }
    const mesh = buildWeaponMesh(weaponId, skinId);
    // Rotate so gun faces nicely side-on with slight depth
    mesh.rotation.y = Math.PI / 2;
    mesh.scale.setScalar(1.78);
    // Center around receiver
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
      const rig = createCharacterRig(m.look);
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
      if (hits.length > 0) {
        this.onTapCharacter();
      }
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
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

      // Inertial rotation damping
      if (!this.dragging) {
        if (this.cameraMode === 'armory') {
          this.weaponAngle += this.weaponAngVel + dt * 0.25;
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
        this.weaponStageGroup.position.y = 0.88 + Math.sin(this.elapsed * 1.8) * 0.035;
      }

      if (this.activeEmoteId >= 0) {
        this.emoteTime += dt;
        if (this.emoteTime >= this.emoteDuration) this.activeEmoteId = -1;
      }

      this.heroRig.updateAnimation({
        dt,
        time: this.elapsed,
        speed: 0,
        emoteId: this.activeEmoteId,
        emoteTime: this.emoteTime,
        emoteDuration: this.emoteDuration,
      });

      this.mateRigs.forEach((m, idx) => {
        m.updateAnimation({ dt, time: this.elapsed + idx * 1.3, speed: 0 });
      });

      this.ringInner.rotation.z = this.elapsed * 0.25;
      this.ringOuter.rotation.z = -this.elapsed * 0.12;
      (this.ringOuter.material as THREE.MeshBasicMaterial).opacity = 0.52 + Math.sin(this.elapsed * 2) * 0.16;

      const posAttr = this.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < this.emberSpeeds.length; i++) {
        arr[i * 3 + 1] += this.emberSpeeds[i] * dt;
        arr[i * 3] += Math.sin(this.elapsed * 1.5 + i) * 0.16 * dt;
        if (arr[i * 3 + 1] > 5.8) {
          arr[i * 3 + 1] = 0.1;
          arr[i * 3] = (Math.random() - 0.5) * 14;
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
      this.frameId = requestAnimationFrame(tick);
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
    this.heroRig.dispose();
    this.mateRigs.forEach((m) => m.dispose());
    this.renderer.dispose();
  }
}
