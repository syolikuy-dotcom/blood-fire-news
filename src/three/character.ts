import * as THREE from 'three';
import { DEFAULT_LOOK } from '../data/catalog';
import type { CharacterLook, WeaponId, WeaponSkinId } from '../types/game';
import { buildWeaponMesh } from './weapons';

export interface CharacterRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  scarfTail: THREE.Group;
  weaponMount: THREE.Group;
  muzzleRef: THREE.Object3D | null;
  eyesGroup: THREE.Group;
  glassesGroup: THREE.Group;
  mats: {
    hair: THREE.MeshStandardMaterial;
    jacket: THREE.MeshStandardMaterial;
    scarf: THREE.MeshStandardMaterial;
    pants: THREE.MeshStandardMaterial;
    boots: THREE.MeshStandardMaterial;
    glasses: THREE.MeshStandardMaterial;
    vest: THREE.MeshStandardMaterial;
    skin: THREE.MeshStandardMaterial;
  };
  applyLook: (look: CharacterLook) => void;
  setWeapon: (weaponId: WeaponId | null, skinId?: WeaponSkinId) => void;
  updateAnimation: (params: CharacterAnimParams) => void;
  getMuzzleWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

export interface CharacterAnimParams {
  dt: number;
  time: number;
  speed: number; // 0 idle, 0..1 walk/run
  sprinting?: boolean;
  crouching?: boolean;
  prone?: boolean;
  airborne?: boolean;
  aiming?: boolean;
  recoil?: number; // 0..1
  emoteId?: number; // -1 none, 0..7 emote
  emoteTime?: number;
  emoteDuration?: number;
  hasWeapon?: boolean;
  aimPitch?: number;
}

export function createCharacterRig(initialLook: CharacterLook = DEFAULT_LOOK, isEnemy = false): CharacterRig {
  const root = new THREE.Group();

  const mats = {
    hair: new THREE.MeshStandardMaterial({ color: initialLook.hair, roughness: 0.65, metalness: 0.08 }),
    jacket: new THREE.MeshStandardMaterial({ color: initialLook.jacket, roughness: 0.72, metalness: 0.08 }),
    scarf: new THREE.MeshStandardMaterial({ color: initialLook.scarf, roughness: 0.78, metalness: 0.04 }),
    pants: new THREE.MeshStandardMaterial({ color: initialLook.pants, roughness: 0.8, metalness: 0.05 }),
    boots: new THREE.MeshStandardMaterial({ color: initialLook.boots, roughness: 0.45, metalness: 0.2 }),
    glasses: new THREE.MeshStandardMaterial({
      color: initialLook.glasses === 'none' ? '#111418' : initialLook.glasses,
      metalness: 0.55,
      roughness: 0.14,
      transparent: true,
      opacity: 0.85,
    }),
    vest: new THREE.MeshStandardMaterial({ color: isEnemy ? '#4a1b1f' : '#2f3642', roughness: 0.48, metalness: 0.32 }),
    skin: new THREE.MeshStandardMaterial({ color: '#e2ae88', roughness: 0.62, metalness: 0.02 }),
  };

  const darkMat = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.5, metalness: 0.25 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#9c141c', roughness: 0.55, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e6b82e', roughness: 0.28, metalness: 0.88 });
  const maskMat = new THREE.MeshStandardMaterial({ color: isEnemy ? '#331015' : '#1b1e25', roughness: 0.82, metalness: 0.05 });

  // Grounded pivot at y = 0 (feet touch y = 0)
  const hips = new THREE.Group();
  hips.position.set(0, 0.94, 0);
  root.add(hips);

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.21), mats.pants);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  hips.add(pelvis);

  // Belt & buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.23), darkMat);
  belt.position.set(0, 0.06, 0);
  hips.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.058, 0.03), goldMat);
  buckle.position.set(0, 0.06, 0.12);
  hips.add(buckle);

  // Torso group
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.23), mats.jacket);
  chest.position.set(0, 0.22, 0);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Armored tactical vest
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.32, 0.26), mats.vest);
  vest.position.set(0, 0.21, 0);
  vest.castShadow = true;
  torso.add(vest);

  // Shoulder pads
  [-1, 1].forEach((s) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.22), darkMat);
    pad.position.set(s * 0.22, 0.4, 0);
    pad.rotation.z = s * -0.18;
    pad.castShadow = true;
    torso.add(pad);
  });

  // Mag pouches on vest front
  [-0.1, 0, 0.1].forEach((x) => {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.045), darkMat);
    pouch.position.set(x, 0.14, 0.14);
    torso.add(pouch);
  });
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.025), mats.scarf);
  badge.position.set(0.1, 0.3, 0.135);
  torso.add(badge);

  // Back tactical pack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.1), darkMat);
  pack.position.set(0, 0.24, -0.17);
  pack.castShadow = true;
  torso.add(pack);
  const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.02), soleMat);
  packTrim.position.set(0, 0.33, -0.22);
  torso.add(packTrim);

  // Collar scarf + animated scarf tail
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.046, 8, 14), mats.scarf);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.45, 0);
  torso.add(collar);

  const scarfTail = new THREE.Group();
  scarfTail.position.set(0.05, 0.45, -0.14);
  torso.add(scarfTail);
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.028), mats.scarf);
  tail1.position.set(0.02, -0.13, -0.04);
  tail1.rotation.x = 0.24;
  scarfTail.add(tail1);
  const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.024), mats.scarf);
  tail2.position.set(0.04, -0.32, -0.09);
  tail2.rotation.x = 0.38;
  tail2.castShadow = true;
  scarfTail.add(tail2);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.5, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.1, 12), mats.skin);
  neck.position.set(0, -0.01, 0);
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), mats.skin);
  cranium.position.set(0, 0.14, 0);
  cranium.castShadow = true;
  head.add(cranium);

  // Ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.07, 0.048), mats.skin);
    ear.position.set(s * 0.13, 0.13, 0);
    head.add(ear);
  });

  // Tactical face mask
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.252, 0.115, 0.14), maskMat);
  mask.position.set(0, 0.068, 0.06);
  head.add(mask);
  const maskBand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.02), soleMat);
  maskBand.position.set(0, 0.08, 0.132);
  head.add(maskBand);

  // Eyes group (supports blink scaleY)
  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.155, 0.123);
  head.add(eyesGroup);
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#f3f1ec' });
  const irisMat = new THREE.MeshBasicMaterial({ color: isEnemy ? '#ff2b2b' : '#42261a' });
  [-1, 1].forEach((s) => {
    const eyeW = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.036, 0.008), eyeWhiteMat);
    eyeW.position.set(s * 0.056, 0, 0);
    eyesGroup.add(eyeW);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.01), irisMat);
    iris.position.set(s * 0.056, 0, 0.002);
    eyesGroup.add(iris);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.014), mats.hair);
    brow.position.set(s * 0.056, 0.03, 0.003);
    brow.rotation.z = s * -0.14;
    eyesGroup.add(brow);
  });

  // Glasses group
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.155, 0.134);
  glassesGroup.visible = initialLook.glasses !== 'none';
  head.add(glassesGroup);
  [-1, 1].forEach((s) => {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.052, 0.016), mats.glasses);
    lens.position.set(s * 0.058, 0, 0);
    glassesGroup.add(lens);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.014), darkMat);
  glassesGroup.add(bridge);

  // Layered hair
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.11, 0.28), mats.hair);
  hairTop.position.set(0, 0.26, -0.01);
  hairTop.castShadow = true;
  head.add(hairTop);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.21, 0.09), mats.hair);
  hairBack.position.set(0, 0.16, -0.11);
  hairBack.castShadow = true;
  head.add(hairBack);
  // Stylized front spikes
  [-0.08, -0.02, 0.04, 0.095].forEach((x, idx) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.12 + (idx % 2) * 0.03, 5), mats.hair);
    spike.position.set(x, 0.295, 0.06 + (idx % 2) * 0.025);
    spike.rotation.x = 0.72;
    spike.rotation.z = (idx - 1.5) * -0.15;
    head.add(spike);
  });
  // Side locks
  [-1, 1].forEach((s) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.075), mats.hair);
    side.position.set(s * 0.125, 0.16, 0.06);
    head.add(side);
  });

  // Arms helper
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, 0.37, 0);
    torso.add(arm);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.28, 0.125), mats.jacket);
    upper.position.set(0, -0.12, 0);
    upper.castShadow = true;
    arm.add(upper);

    if (side === 1) {
      const armband = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.045, 0.135), mats.scarf);
      armband.position.set(0, -0.12, 0);
      arm.add(armband);
    }

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.26, 0);
    arm.add(forearm);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.26, 0.105), mats.jacket);
    lower.position.set(0, -0.11, 0);
    lower.castShadow = true;
    forearm.add(lower);

    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.095), darkMat);
    glove.position.set(0, -0.26, 0);
    glove.castShadow = true;
    forearm.add(glove);

    return { arm, forearm };
  };

  const leftA = makeArm(-1);
  const rightA = makeArm(1);

  // Weapon mount on right hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.02, -0.28, 0.1);
  rightA.forearm.add(weaponMount);

  // Legs helper
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, -0.06, 0);
    hips.add(leg);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.42, 0.155), mats.pants);
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    // Cargo pocket
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.11), darkMat);
    pocket.position.set(side * 0.075, -0.19, 0);
    leg.add(pocket);

    const shin = new THREE.Group();
    shin.position.set(0, -0.42, 0);
    leg.add(shin);

    const calf = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.36, 0.135), mats.pants);
    calf.position.set(0, -0.18, 0);
    calf.castShadow = true;
    shin.add(calf);

    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.09, 0.04), darkMat);
    knee.position.set(0, -0.03, 0.07);
    shin.add(knee);

    // Boot
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.12, 0.24), mats.boots);
    boot.position.set(0, -0.4, 0.05);
    boot.castShadow = true;
    shin.add(boot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.144, 0.03, 0.25), soleMat);
    sole.position.set(0, -0.455, 0.05);
    shin.add(sole);

    return { leg, shin };
  };

  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);

  let currentWeaponMesh: THREE.Group | null = null;
  let muzzleRef: THREE.Object3D | null = null;
  let activeWeaponId: WeaponId | null = null;
  let activeSkinId: WeaponSkinId = 0;

  const applyLook = (look: CharacterLook) => {
    mats.hair.color.set(look.hair);
    mats.jacket.color.set(look.jacket);
    mats.scarf.color.set(look.scarf);
    mats.pants.color.set(look.pants);
    mats.boots.color.set(look.boots);
    if (look.glasses === 'none') {
      glassesGroup.visible = false;
    } else {
      glassesGroup.visible = true;
      mats.glasses.color.set(look.glasses);
    }
  };

  const setWeapon = (weaponId: WeaponId | null, skinId: WeaponSkinId = 0) => {
    if (weaponId === activeWeaponId && skinId === activeSkinId && currentWeaponMesh) return;
    activeWeaponId = weaponId;
    activeSkinId = skinId;
    if (currentWeaponMesh) {
      weaponMount.remove(currentWeaponMesh);
      currentWeaponMesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
      currentWeaponMesh = null;
      muzzleRef = null;
    }
    if (weaponId) {
      currentWeaponMesh = buildWeaponMesh(weaponId, skinId);
      weaponMount.add(currentWeaponMesh);
      muzzleRef = currentWeaponMesh.getObjectByName('muzzle') || null;
    }
  };

  // Smooth damped pose state
  let walkPhase = 0;
  let smoothCrouch = 0;
  let smoothProne = 0;
  let smoothAim = 0;
  let smoothSpeed = 0;

  const damp = THREE.MathUtils.damp;

  const updateAnimation = (p: CharacterAnimParams) => {
    const dt = Math.min(p.dt, 0.05);
    const t = p.time;
    const hasWp = p.hasWeapon ?? Boolean(currentWeaponMesh);

    smoothSpeed = damp(smoothSpeed, p.speed, 10, dt);
    smoothCrouch = damp(smoothCrouch, p.crouching && !p.prone ? 1 : 0, 11, dt);
    smoothProne = damp(smoothProne, p.prone ? 1 : 0, 10, dt);
    smoothAim = damp(smoothAim, p.aiming ? 1 : 0, 14, dt);

    const breathe = Math.sin(t * 2.2);
    const blinkCycle = t % 4.3;
    eyesGroup.scale.y = blinkCycle > 4.18 ? 0.12 : 1;

    // Default neutral targets
    let hipsY = 0.94 + breathe * 0.014;
    let hipsRotY = 0;
    let torsoRotX = 0.02 + breathe * 0.012;
    let torsoRotZ = 0;
    let headRotX = -breathe * 0.01;
    let headRotY = Math.sin(t * 0.7) * 0.08;

    let lArmX = -0.05;
    let lArmZ = -0.14;
    let lForeX = -0.16;
    let rArmX = -0.05;
    let rArmZ = 0.14;
    let rForeX = -0.16;

    let lLegX = -0.04;
    let lShinX = 0.06;
    let rLegX = 0.04;
    let rShinX = 0.06;

    let wpRotX = 0;
    let wpRotY = 0;
    let wpRotZ = 0;
    let wpPosX = -0.02;
    let wpPosY = -0.26;
    let wpPosZ = 0.12;

    if (hasWp) {
      // Tactical weapon hold pose
      rArmX = -1.12 - smoothAim * 0.36;
      rArmZ = 0.14;
      rForeX = -0.35 + smoothAim * 0.28;

      lArmX = -1.18 - smoothAim * 0.28;
      lArmZ = -0.38;
      lForeX = -0.58 + smoothAim * 0.18;

      wpRotX = 1.48 - smoothAim * 0.08;
      wpRotY = 0.0;
      wpRotZ = 0.0;
      wpPosX = -0.06;
      wpPosY = -0.24;
      wpPosZ = 0.12;

      if (p.aiming && p.aimPitch !== undefined) {
        torsoRotX = -p.aimPitch * 0.45;
        rArmX += -p.aimPitch * 0.55;
        lArmX += -p.aimPitch * 0.55;
      }
      if (p.recoil && p.recoil > 0.001) {
        rArmX -= p.recoil * 0.16;
        lArmX -= p.recoil * 0.12;
        wpPosZ -= p.recoil * 0.06;
        torsoRotX -= p.recoil * 0.04;
      }
    }

    // Walk / Sprint locomotion
    if (smoothSpeed > 0.04 && !p.airborne) {
      const freq = p.sprinting ? 13.5 : 9.5;
      walkPhase += dt * freq * Math.max(0.45, smoothSpeed);
      const s = Math.sin(walkPhase);
      const c = Math.cos(walkPhase);
      const amp = smoothSpeed * (p.sprinting ? 0.92 : 0.62);

      hipsY = 0.94 + Math.abs(c) * 0.055 * smoothSpeed - smoothCrouch * 0.26;
      torsoRotX += (p.sprinting ? 0.22 : 0.08) * smoothSpeed;
      torsoRotZ += s * 0.045 * smoothSpeed;

      lLegX = s * amp;
      lShinX = Math.max(0.05, -c * 0.72 * smoothSpeed + 0.14);
      rLegX = -s * amp;
      rShinX = Math.max(0.05, c * 0.72 * smoothSpeed + 0.14);

      if (!hasWp) {
        lArmX = -s * amp * 0.78;
        lForeX = -0.25 - Math.abs(s) * 0.38;
        rArmX = s * amp * 0.78;
        rForeX = -0.25 - Math.abs(s) * 0.38;
      } else if (!p.aiming) {
        rArmX += s * 0.07 * smoothSpeed;
        lArmX += -s * 0.06 * smoothSpeed;
      }
    } else if (smoothCrouch > 0.02) {
      hipsY = 0.94 - smoothCrouch * 0.28;
      torsoRotX += 0.24 * smoothCrouch;
      lLegX = -0.58 * smoothCrouch;
      lShinX = 1.05 * smoothCrouch;
      rLegX = -0.35 * smoothCrouch;
      rShinX = 0.85 * smoothCrouch;
    }

    // Jump / Airborne
    if (p.airborne) {
      lLegX = -0.42;
      lShinX = 0.68;
      rLegX = 0.25;
      rShinX = 0.52;
      if (!hasWp) {
        lArmX = -1.2;
        rArmX = -1.2;
      }
    }

    // Emote overrides (8 smooth emotes!)
    if (p.emoteId !== undefined && p.emoteId >= 0 && p.emoteTime !== undefined && p.emoteDuration) {
      const u = Math.min(1, p.emoteTime / p.emoteDuration);
      const env = Math.min(1, Math.min(u, 1 - u) / 0.14);
      const w = env * env * (3 - 2 * env);
      const et = p.emoteTime;

      if (p.emoteId === 0) {
        // SALAM
        rArmX = THREE.MathUtils.lerp(rArmX, -2.55, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, 0.3 + Math.sin(et * 12) * 0.32, w);
        rForeX = THREE.MathUtils.lerp(rForeX, -0.35 + Math.sin(et * 12) * 0.22, w);
        headRotZ_safe(head, Math.sin(et * 5) * 0.08 * w);
      } else if (p.emoteId === 1) {
        // HORMAT
        rArmX = THREE.MathUtils.lerp(rArmX, -2.15, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, 0.55, w);
        rForeX = THREE.MathUtils.lerp(rForeX, -1.65, w);
        torsoRotX = THREE.MathUtils.lerp(torsoRotX, -0.05, w);
      } else if (p.emoteId === 2) {
        // JOGET
        const p2 = et * 9.5;
        hipsY += Math.abs(Math.sin(p2)) * 0.08 * w;
        torsoRotZ = Math.sin(p2 * 0.5) * 0.22 * w;
        hipsRotY = Math.sin(p2 * 0.5) * 0.26 * w;
        lArmX = THREE.MathUtils.lerp(lArmX, -1.4 + Math.sin(p2) * 0.9, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -1.4 - Math.sin(p2) * 0.9, w);
        lArmZ = -0.55 * w;
        rArmZ = 0.55 * w;
        lLegX = Math.sin(p2) * 0.32 * w;
        rLegX = -Math.sin(p2) * 0.32 * w;
      } else if (p.emoteId === 3) {
        // LOMPAT
        const hop = Math.abs(Math.sin(u * Math.PI * 3));
        hipsY += hop * 0.52 * w;
        lArmX = THREE.MathUtils.lerp(lArmX, -2.7 * hop, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -2.7 * hop, w);
        lShinX = 0.55 * hop * w;
        rShinX = 0.55 * hop * w;
      } else if (p.emoteId === 4) {
        // PUTAR
        hipsRotY = u * Math.PI * 2;
        hipsY += Math.sin(u * Math.PI) * 0.16;
        lArmZ = -1.4 * w;
        rArmZ = 1.4 * w;
      } else if (p.emoteId === 5) {
        // OTOT
        lArmX = THREE.MathUtils.lerp(lArmX, -1.45, w);
        lArmZ = THREE.MathUtils.lerp(lArmZ, -1.25, w);
        lForeX = THREE.MathUtils.lerp(lForeX, -1.9 + Math.sin(et * 8) * 0.18, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -1.45, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, 1.25, w);
        rForeX = THREE.MathUtils.lerp(rForeX, -1.9 + Math.sin(et * 8) * 0.18, w);
      } else if (p.emoteId === 6) {
        // TEPUK
        const clap = 0.5 + 0.5 * Math.cos(et * 14);
        lArmX = THREE.MathUtils.lerp(lArmX, -1.25, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -1.25, w);
        lArmZ = THREE.MathUtils.lerp(lArmZ, 0.25 - clap * 0.35, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, -0.25 + clap * 0.35, w);
        lForeX = -0.7;
        rForeX = -0.7;
      } else if (p.emoteId === 7) {
        // JONGKOK
        hipsY = THREE.MathUtils.lerp(hipsY, 0.52, w);
        torsoRotX = THREE.MathUtils.lerp(torsoRotX, 0.32, w);
        lLegX = THREE.MathUtils.lerp(lLegX, -1.05, w);
        lShinX = THREE.MathUtils.lerp(lShinX, 1.65, w);
        rLegX = THREE.MathUtils.lerp(rLegX, -1.05, w);
        rShinX = THREE.MathUtils.lerp(rShinX, 1.65, w);
      }
      if (hasWp && currentWeaponMesh) {
        currentWeaponMesh.visible = w < 0.25;
      }
    } else {
      head.rotation.z = damp(head.rotation.z, 0, 8, dt);
      if (currentWeaponMesh) currentWeaponMesh.visible = true;
    }

    // Prone lying override (PUBG / Free Fire tactical crawl)
    let hipsRotX = 0;
    if (smoothProne > 0.02) {
      const crawl = smoothSpeed > 0.05 ? Math.sin(t * 7.5) : 0;
      hipsY = THREE.MathUtils.lerp(hipsY, 0.22, smoothProne);
      hipsRotX = THREE.MathUtils.lerp(0, 1.38, smoothProne);
      torsoRotX = THREE.MathUtils.lerp(torsoRotX, -0.18, smoothProne);
      headRotX = THREE.MathUtils.lerp(headRotX, -1.05, smoothProne);
      lArmX = THREE.MathUtils.lerp(lArmX, -1.45 + crawl * 0.25, smoothProne);
      rArmX = THREE.MathUtils.lerp(rArmX, -1.45 - crawl * 0.25, smoothProne);
      lLegX = THREE.MathUtils.lerp(lLegX, 0.08 + crawl * 0.14, smoothProne);
      rLegX = THREE.MathUtils.lerp(rLegX, 0.08 - crawl * 0.14, smoothProne);
      lShinX = THREE.MathUtils.lerp(lShinX, 0.15, smoothProne);
      rShinX = THREE.MathUtils.lerp(rShinX, 0.15, smoothProne);
    }

    // Apply silky smooth damping
    hips.position.y = damp(hips.position.y, hipsY, 14, dt);
    hips.rotation.x = damp(hips.rotation.x, hipsRotX, 12, dt);
    hips.rotation.y = damp(hips.rotation.y, hipsRotY, 14, dt);
    torso.rotation.x = damp(torso.rotation.x, torsoRotX, 12, dt);
    torso.rotation.z = damp(torso.rotation.z, torsoRotZ, 12, dt);
    head.rotation.x = damp(head.rotation.x, headRotX, 10, dt);
    head.rotation.y = damp(head.rotation.y, headRotY, 10, dt);

    leftA.arm.rotation.x = damp(leftA.arm.rotation.x, lArmX, 14, dt);
    leftA.arm.rotation.z = damp(leftA.arm.rotation.z, lArmZ, 14, dt);
    leftA.forearm.rotation.x = damp(leftA.forearm.rotation.x, lForeX, 14, dt);

    rightA.arm.rotation.x = damp(rightA.arm.rotation.x, rArmX, 14, dt);
    rightA.arm.rotation.z = damp(rightA.arm.rotation.z, rArmZ, 14, dt);
    rightA.forearm.rotation.x = damp(rightA.forearm.rotation.x, rForeX, 14, dt);

    leftL.leg.rotation.x = damp(leftL.leg.rotation.x, lLegX, 14, dt);
    leftL.shin.rotation.x = damp(leftL.shin.rotation.x, lShinX, 14, dt);
    rightL.leg.rotation.x = damp(rightL.leg.rotation.x, rLegX, 14, dt);
    rightL.shin.rotation.x = damp(rightL.shin.rotation.x, rShinX, 14, dt);

    // Scarf physics sway
    scarfTail.rotation.x = damp(scarfTail.rotation.x, 0.08 + smoothSpeed * 0.55 + Math.sin(t * 3.8) * 0.08, 9, dt);
    scarfTail.rotation.z = damp(scarfTail.rotation.z, Math.sin(t * 2.5) * 0.12, 9, dt);

    // Weapon mount alignment
    weaponMount.position.set(wpPosX, wpPosY, wpPosZ);
    weaponMount.rotation.set(wpRotX, wpRotY, wpRotZ);
  };

  function headRotZ_safe(h: THREE.Group, v: number) {
    h.rotation.z = v;
  }

  const getMuzzleWorldPos = (out: THREE.Vector3) => {
    if (muzzleRef) {
      muzzleRef.getWorldPosition(out);
      return out;
    }
    root.getWorldPosition(out);
    out.y += 1.3;
    return out;
  };

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material.dispose();
      }
    });
  };

  return {
    root,
    hips,
    torso,
    head,
    leftArm: leftA.arm,
    leftForearm: leftA.forearm,
    rightArm: rightA.arm,
    rightForearm: rightA.forearm,
    leftLeg: leftL.leg,
    leftShin: leftL.shin,
    rightLeg: rightL.leg,
    rightShin: rightL.shin,
    scarfTail,
    weaponMount,
    muzzleRef,
    eyesGroup,
    glassesGroup,
    mats,
    applyLook,
    setWeapon,
    updateAnimation,
    getMuzzleWorldPos,
    dispose,
  };
}
