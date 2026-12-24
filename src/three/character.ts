import * as THREE from 'three';
import { DEFAULT_LOOK } from '../data/catalog';
import type {
  BackpackStyle,
  BodyType,
  CharacterLook,
  HairStyle,
  HeadgearStyle,
  MaskStyle,
  OutfitStyle,
  ScarfStyle,
  WeaponId,
  WeaponSkinId,
} from '../types/game';
import { createContactShadowTexture, disposeSafe } from './textures';
import { buildWeaponMesh } from './weapons';

// Shared geometry cache so 20+ bots reuse identical GPU buffers (massive Android FPS boost)
const _geoCache = new Map<string, THREE.BufferGeometry>();
function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = _geoCache.get(key) as T | undefined;
  if (!g) {
    g = make();
    g.userData.shared = true;
    _geoCache.set(key, g);
  }
  return g;
}

let _contactShadowMat: THREE.MeshBasicMaterial | null = null;
function getContactShadowMat(): THREE.MeshBasicMaterial {
  if (!_contactShadowMat) {
    _contactShadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    });
    _contactShadowMat.userData.shared = true;
  }
  return _contactShadowMat;
}

function makeTaperedShape(wTop: number, wBot: number, h: number, r = 0.025): THREE.Shape {
  const s = new THREE.Shape();
  const ht = h / 2;
  const wt = wTop / 2;
  const wb = wBot / 2;
  s.moveTo(-wb + r, -ht);
  s.lineTo(wb - r, -ht);
  s.quadraticCurveTo(wb, -ht, wb, -ht + r);
  s.lineTo(wt, ht - r);
  s.quadraticCurveTo(wt, ht, wt - r, ht);
  s.lineTo(-wt + r, ht);
  s.quadraticCurveTo(-wt, ht, -wt, ht - r);
  s.lineTo(-wb, -ht + r);
  s.quadraticCurveTo(-wb, -ht, -wb + r, -ht);
  return s;
}

function makeWingShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.42, 0.24);
  s.lineTo(0.56, 0.2);
  s.lineTo(0.32, -0.02);
  s.lineTo(0.44, -0.1);
  s.lineTo(0.18, -0.12);
  s.lineTo(0, -0.08);
  s.closePath();
  return s;
}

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
  sliding?: boolean;
  prone?: boolean;
  airborne?: boolean;
  aiming?: boolean;
  recoil?: number; // 0..1
  emoteId?: number; // -1 none, 0..7 emote
  emoteTime?: number;
  emoteDuration?: number;
  hasWeapon?: boolean;
  aimPitch?: number;
  lobbyPose?: boolean;
  reloading?: boolean;
  reloadProgress?: number;
  healing?: boolean;
  throwing?: boolean;
  victory?: boolean;
  hurtFlash?: number;
}

export function createCharacterRig(
  initialLook: CharacterLook = DEFAULT_LOOK,
  isEnemy = false,
  castShadows = !isEnemy,
): CharacterRig {
  const root = new THREE.Group();

  // Vibrant stylized tactical PBR materials (brighter, cleaner contrast than muddy dark tones)
  const mats = {
    hair: new THREE.MeshStandardMaterial({ color: initialLook.hair, roughness: 0.5, metalness: 0.08 }),
    jacket: new THREE.MeshStandardMaterial({ color: initialLook.jacket, roughness: 0.52, metalness: 0.14 }),
    scarf: new THREE.MeshStandardMaterial({ color: initialLook.scarf, roughness: 0.55, metalness: 0.12 }),
    pants: new THREE.MeshStandardMaterial({ color: initialLook.pants, roughness: 0.66, metalness: 0.08 }),
    boots: new THREE.MeshStandardMaterial({ color: initialLook.boots, roughness: 0.34, metalness: 0.28 }),
    glasses: new THREE.MeshStandardMaterial({
      color: initialLook.glasses === 'none' ? '#0f172a' : initialLook.glasses,
      metalness: 0.72,
      roughness: 0.08,
      transparent: true,
      opacity: 0.88,
    }),
    vest: new THREE.MeshStandardMaterial({
      color: isEnemy ? '#6d1f2a' : '#2d3b52',
      roughness: 0.4,
      metalness: 0.4,
    }),
    skin: new THREE.MeshStandardMaterial({ color: '#f0bc96', roughness: 0.58, metalness: 0.02 }),
  };

  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b2230', roughness: 0.42, metalness: 0.36 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: '#4c5a70', roughness: 0.28, metalness: 0.78 });
  const soleMat = new THREE.MeshStandardMaterial({ color: isEnemy ? '#ff3b5c' : '#f43f5e', roughness: 0.42, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.22, metalness: 0.92 });
  const maskMat = new THREE.MeshStandardMaterial({ color: isEnemy ? '#3d121a' : '#1e2636', roughness: 0.68, metalness: 0.16 });
  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: initialLook.scarf,
    emissive: initialLook.scarf,
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.35,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#0c1526',
    emissive: initialLook.scarf,
    emissiveIntensity: 0.55,
    roughness: 0.08,
    metalness: 0.9,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#6c4830', roughness: 0.62, metalness: 0.12 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: '#3f5a40', roughness: 0.6, metalness: 0.14 });

  // Soft grounded contact shadow disc so nobody ever floats (even on low graphics)
  const contactShadow = new THREE.Mesh(
    geo('char:shadowDisc', () => new THREE.PlaneGeometry(1.15, 1.15)),
    getContactShadowMat(),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const addM = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    shadow = false,
  ) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    if (shadow && castShadows) m.castShadow = true;
    parent.add(m);
    return m;
  };

  // Grounded hips pivot (boots rest flush at y = 0)
  const hips = new THREE.Group();
  hips.position.set(0, 0.94, 0);
  root.add(hips);

  // Sculpted rounded pelvis + tactical belt ring
  const pelvisMesh = addM(
    hips,
    geo('char:pelvis', () => new THREE.CylinderGeometry(0.15, 0.145, 0.15, 10)),
    mats.pants,
    0,
    0.01,
    0,
    true,
  );
  pelvisMesh.scale.set(1.08, 1, 0.72);

  addM(
    hips,
    geo('char:belt', () => new THREE.TorusGeometry(0.152, 0.028, 6, 12)),
    darkMat,
    0,
    0.068,
    0,
  ).rotation.x = Math.PI / 2;
  hips.children[hips.children.length - 1].scale.set(1.1, 0.76, 1);

  addM(
    hips,
    geo('char:buckle', () => new THREE.CylinderGeometry(0.036, 0.036, 0.024, 6)),
    goldMat,
    0,
    0.068,
    0.125,
  ).rotation.x = Math.PI / 2;

  // Rounded utility hip pouches
  [-1, 1].forEach((s) => {
    const pouch = addM(
      hips,
      geo('char:hipPouch', () => new THREE.CapsuleGeometry(0.032, 0.055, 3, 6)),
      darkMat,
      s * 0.175,
      0.015,
      0,
    );
    pouch.scale.set(0.68, 1, 1.15);
  });

  // Dynamic trench lower coat flaps
  const trenchSkirtGroup = new THREE.Group();
  const trenchTailBack = new THREE.Group();
  trenchTailBack.position.set(0, 0.03, -0.115);
  const tBack = addM(
    trenchTailBack,
    geo('char:trenchBack', () => {
      const g = new THREE.ExtrudeGeometry(makeTaperedShape(0.32, 0.42, 0.44, 0.04), {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      });
      g.center();
      return g;
    }),
    mats.jacket,
    0,
    -0.21,
    -0.025,
    true,
  );
  tBack.rotation.x = 0.09;
  addM(
    trenchTailBack,
    geo('char:trenchTrim', () => new THREE.CapsuleGeometry(0.016, 0.36, 3, 6)),
    mats.scarf,
    0,
    -0.42,
    -0.042,
  ).rotation.z = Math.PI / 2;
  trenchSkirtGroup.add(trenchTailBack);
  [-1, 1].forEach((s) => {
    const flap = addM(
      trenchSkirtGroup,
      geo('char:trenchSide', () => new THREE.CapsuleGeometry(0.09, 0.24, 3, 8)),
      mats.jacket,
      s * 0.175,
      -0.18,
      -0.01,
    );
    flap.scale.set(0.24, 1, 1.05);
    flap.rotation.z = s * -0.12;
  });
  hips.add(trenchSkirtGroup);

  // Samurai armored tassets
  const samuraiSkirtGroup = new THREE.Group();
  [-1, 1].forEach((s) => {
    const tasset = addM(
      samuraiSkirtGroup,
      geo('char:tasset', () => {
        const g = new THREE.ExtrudeGeometry(makeTaperedShape(0.16, 0.2, 0.22, 0.025), {
          depth: 0.022,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.006,
          bevelSegments: 1,
        });
        g.center();
        return g;
      }),
      darkMat,
      s * 0.185,
      -0.09,
      0,
    );
    tasset.rotation.y = Math.PI / 2;
    tasset.rotation.x = s * -0.22;
    addM(
      samuraiSkirtGroup,
      geo('char:tassetTrim', () => new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6)),
      goldMat,
      s * 0.205,
      -0.18,
      0,
    ).rotation.x = Math.PI / 2;
  });
  const fTasset = addM(
    samuraiSkirtGroup,
    geo('char:fTasset', () => {
      const g = new THREE.ExtrudeGeometry(makeTaperedShape(0.22, 0.26, 0.18, 0.025), {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 1,
      });
      g.center();
      return g;
    }),
    darkMat,
    0,
    -0.075,
    0.115,
  );
  fTasset.rotation.x = -0.18;
  hips.add(samuraiSkirtGroup);

  // ---- TORSO (Athletic tapered V-shape capsule chest!) ----
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chestMesh = addM(
    torso,
    geo('char:chest', () => new THREE.CapsuleGeometry(0.17, 0.2, 5, 10)),
    mats.jacket,
    0,
    0.26,
    0,
    true,
  );
  chestMesh.scale.set(1.18, 1.0, 0.72);

  // Sculpted lower athletic waist
  const waistMesh = addM(
    torso,
    geo('char:waist', () => new THREE.CylinderGeometry(0.165, 0.14, 0.18, 10)),
    mats.jacket,
    0,
    0.09,
    0,
  );
  waistMesh.scale.set(1.06, 1, 0.72);

  // Contoured female upper chest accents (toggled via bodyType)
  const femChestGroup = new THREE.Group();
  [-1, 1].forEach((s) => {
    const bust = addM(
      femChestGroup,
      geo('char:femBust', () => new THREE.SphereGeometry(0.095, 10, 8)),
      mats.jacket,
      s * 0.072,
      0.305,
      0.068,
    );
    bust.scale.set(1.0, 0.9, 0.95);
  });
  femChestGroup.visible = false;
  torso.add(femChestGroup);

  // Rounded deltoid shoulder caps so arms join seamlessly at any angle
  [-1, 1].forEach((s) => {
    const delt = addM(
      torso,
      geo('char:deltoid', () => new THREE.SphereGeometry(0.088, 10, 8)),
      mats.jacket,
      s * 0.225,
      0.385,
      0,
    );
    delt.scale.set(1.06, 0.95, 0.98);
  });

  // ---- OUTFIT STYLES ----
  const outfitGroups: Record<OutfitStyle, THREE.Group> = {
    tactical: new THREE.Group(),
    hoodie: new THREE.Group(),
    trench: new THREE.Group(),
    exo: new THREE.Group(),
    samurai: new THREE.Group(),
  };

  // 1) Tactical Plate Carrier
  {
    const g = outfitGroups.tactical;
    const plate = addM(
      g,
      geo('char:tacPlate', () => {
        const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.32, 0.36, 0.28, 0.045), {
          depth: 0.21,
          bevelEnabled: true,
          bevelThickness: 0.026,
          bevelSize: 0.02,
          bevelSegments: 2,
        });
        gg.center();
        return gg;
      }),
      mats.vest,
      0,
      0.24,
      0,
      true,
    );
    plate.scale.set(1, 1, 1.04);
    [-1, 1].forEach((s) => {
      const strap = addM(
        g,
        geo('char:tacStrap', () => new THREE.TorusGeometry(0.115, 0.022, 6, 12, Math.PI)),
        darkMat,
        s * 0.12,
        0.34,
        0,
      );
      strap.rotation.y = Math.PI / 2;
      const pad = addM(
        g,
        geo('char:tacPad', () => new THREE.SphereGeometry(0.098, 10, 8)),
        darkMat,
        s * 0.235,
        0.395,
        0,
      );
      pad.scale.set(1.12, 0.56, 1.15);
    });
    [-0.1, 0, 0.1].forEach((x) => {
      addM(
        g,
        geo('char:magPouch', () => new THREE.CapsuleGeometry(0.028, 0.058, 3, 6)),
        darkMat,
        x,
        0.155,
        0.145,
      ).scale.set(1.1, 1, 0.65);
    });
    const radio = addM(
      g,
      geo('char:radio', () => new THREE.CapsuleGeometry(0.024, 0.075, 3, 6)),
      gunmetalMat,
      -0.13,
      0.32,
      0.138,
    );
    radio.scale.set(1, 1, 0.7);
    addM(
      g,
      geo('char:antenna', () => new THREE.CylinderGeometry(0.005, 0.008, 0.15, 6)),
      accentGlowMat,
      -0.13,
      0.43,
      0.138,
    );
    addM(
      g,
      geo('char:badge', () => new THREE.CylinderGeometry(0.032, 0.032, 0.018, 6)),
      goldMat,
      0.1,
      0.31,
      0.142,
    ).rotation.x = Math.PI / 2;
    torso.add(g);
  }

  // 2) Urban Street Hoodie
  {
    const g = outfitGroups.hoodie;
    const bulk = addM(
      g,
      geo('char:hoodieBulk', () => new THREE.CapsuleGeometry(0.185, 0.21, 5, 10)),
      mats.jacket,
      0,
      0.24,
      0,
      true,
    );
    bulk.scale.set(1.16, 1, 0.78);
    addM(
      g,
      geo('char:hoodieHem', () => new THREE.TorusGeometry(0.158, 0.028, 6, 12)),
      darkMat,
      0,
      0.06,
      0,
    ).rotation.x = Math.PI / 2;
    g.children[g.children.length - 1].scale.set(1.12, 0.76, 1);
    const pocket = addM(
      g,
      geo('char:hoodiePocket', () => {
        const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.2, 0.26, 0.12, 0.03), {
          depth: 0.03,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.01,
          bevelSegments: 2,
        });
        gg.center();
        return gg;
      }),
      darkMat,
      0,
      0.145,
      0.132,
    );
    pocket.scale.set(1, 1, 1);
    addM(
      g,
      geo('char:zip', () => new THREE.CylinderGeometry(0.009, 0.009, 0.34, 6)),
      accentGlowMat,
      0,
      0.27,
      0.148,
    );
    [-1, 1].forEach((s) => {
      addM(
        g,
        geo('char:cord', () => new THREE.CylinderGeometry(0.009, 0.011, 0.17, 6)),
        goldMat,
        s * 0.052,
        0.34,
        0.148,
      );
    });
    const foldedHood = addM(
      g,
      geo('char:foldedHood', () => new THREE.SphereGeometry(0.155, 10, 8)),
      mats.jacket,
      0,
      0.41,
      -0.12,
    );
    foldedHood.scale.set(1.22, 0.45, 0.85);
    torso.add(g);
  }

  // 3) Officer Trench Coat
  {
    const g = outfitGroups.trench;
    const coat = addM(
      g,
      geo('char:trenchCoat', () => new THREE.CapsuleGeometry(0.178, 0.22, 5, 10)),
      mats.jacket,
      0,
      0.25,
      0,
      true,
    );
    coat.scale.set(1.16, 1, 0.74);
    [-1, 1].forEach((s) => {
      const lapel = addM(
        g,
        geo('char:lapel', () => {
          const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.08, 0.04, 0.24, 0.012), {
            depth: 0.02,
            bevelEnabled: true,
            bevelThickness: 0.006,
            bevelSize: 0.006,
            bevelSegments: 1,
          });
          gg.center();
          return gg;
        }),
        mats.vest,
        s * 0.088,
        0.3,
        0.128,
      );
      lapel.rotation.z = s * 0.26;
      const epaulette = addM(
        g,
        geo('char:epaulette', () => new THREE.CapsuleGeometry(0.025, 0.095, 3, 6)),
        goldMat,
        s * 0.19,
        0.445,
        0,
      );
      epaulette.rotation.z = Math.PI / 2 - s * 0.12;
      [0.15, 0.24].forEach((y) => {
        addM(
          g,
          geo('char:btn', () => new THREE.SphereGeometry(0.014, 6, 6)),
          goldMat,
          s * 0.072,
          y,
          0.135,
        );
      });
    });
    const band = addM(
      g,
      geo('char:bandolier', () => new THREE.TorusGeometry(0.19, 0.022, 6, 14)),
      leatherMat,
      0,
      0.25,
      0,
    );
    band.rotation.z = 0.65;
    band.rotation.y = Math.PI / 2;
    band.scale.set(0.75, 1.18, 1);
    torso.add(g);
  }

  // 4) Cyber Exo Armor Suit
  {
    const g = outfitGroups.exo;
    const carapace = addM(
      g,
      geo('char:exoChest', () => {
        const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.4, 0.3, 0.29, 0.05), {
          depth: 0.22,
          bevelEnabled: true,
          bevelThickness: 0.032,
          bevelSize: 0.026,
          bevelSegments: 2,
        });
        gg.center();
        return gg;
      }),
      gunmetalMat,
      0,
      0.27,
      0,
      true,
    );
    carapace.scale.set(1, 1, 1);
    // Glowing chest energy arc reactor core
    addM(
      g,
      geo('char:coreRing', () => new THREE.TorusGeometry(0.055, 0.014, 6, 14)),
      darkMat,
      0,
      0.285,
      0.145,
    );
    addM(
      g,
      geo('char:coreGlow', () => new THREE.SphereGeometry(0.04, 10, 8)),
      accentGlowMat,
      0,
      0.285,
      0.148,
    );
    // Curved sleek exo pauldrons
    [-1, 1].forEach((s) => {
      const p = addM(
        g,
        geo('char:exoPauldron', () => new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
        mats.jacket,
        s * 0.25,
        0.39,
        0,
        true,
      );
      p.rotation.z = s * -0.48;
      p.scale.set(1.05, 0.85, 1.08);
      const trim = addM(
        g,
        geo('char:exoTrim', () => new THREE.TorusGeometry(0.115, 0.012, 6, 12)),
        accentGlowMat,
        s * 0.25,
        0.375,
        0,
      );
      trim.rotation.x = Math.PI / 2;
      trim.rotation.y = s * 0.48;
    });
    torso.add(g);
  }

  // 5) Samurai Lamellar Armor
  {
    const g = outfitGroups.samurai;
    addM(
      g,
      geo('char:samCuirass', () => new THREE.CylinderGeometry(0.195, 0.165, 0.34, 8)),
      darkMat,
      0,
      0.24,
      0,
      true,
    ).scale.set(1.12, 1, 0.78);
    [0.14, 0.22, 0.3].forEach((y, i) => {
      const band = addM(
        g,
        geo('char:samBand', () => new THREE.TorusGeometry(0.18, 0.02, 6, 12)),
        i === 1 ? mats.scarf : mats.jacket,
        0,
        y,
        0,
      );
      band.rotation.x = Math.PI / 2;
      band.scale.set(1.16, 0.8, 1);
    });
    addM(
      g,
      geo('char:samCrest', () => new THREE.OctahedronGeometry(0.048, 0)),
      goldMat,
      0,
      0.34,
      0.148,
    ).scale.set(1.2, 1.2, 0.45);
    [-1, 1].forEach((s) => {
      [0, 1, 2].forEach((layer) => {
        const sode = addM(
          g,
          geo('char:sode', () => new THREE.SphereGeometry(0.115, 8, 6, 0, Math.PI, 0, Math.PI * 0.48)),
          layer === 0 ? goldMat : layer === 1 ? mats.jacket : darkMat,
          s * (0.235 + layer * 0.02),
          0.42 - layer * 0.055,
          0,
        );
        sode.rotation.z = s * -0.58;
        sode.rotation.y = s * -Math.PI / 2;
      });
    });
    torso.add(g);
  }

  // ---- BACKPACK STYLES ----
  const backpackGroups: Record<BackpackStyle, THREE.Group> = {
    pack: new THREE.Group(),
    wings: new THREE.Group(),
    katana: new THREE.Group(),
    shield: new THREE.Group(),
    none: new THREE.Group(),
  };

  // 1) Sculpted Military Pack
  {
    const g = backpackGroups.pack;
    addM(
      g,
      geo('char:bag', () => new THREE.CapsuleGeometry(0.125, 0.14, 4, 8)),
      oliveMat,
      0,
      0.24,
      -0.175,
      true,
    ).scale.set(1.08, 1, 0.56);
    addM(
      g,
      geo('char:bedroll', () => new THREE.CylinderGeometry(0.048, 0.048, 0.28, 10)),
      leatherMat,
      0,
      0.41,
      -0.17,
    ).rotation.z = Math.PI / 2;
    addM(
      g,
      geo('char:packGlow', () => new THREE.CapsuleGeometry(0.015, 0.15, 3, 6)),
      accentGlowMat,
      0,
      0.28,
      -0.235,
    ).rotation.z = Math.PI / 2;
    torso.add(g);
  }

  // 2) Swept Cyber Thruster Wings (ExtrudeGeometry!)
  const wingLeftPivot = new THREE.Group();
  const wingRightPivot = new THREE.Group();
  {
    const g = backpackGroups.wings;
    addM(
      g,
      geo('char:wingCore', () => new THREE.CapsuleGeometry(0.088, 0.14, 4, 8)),
      gunmetalMat,
      0,
      0.27,
      -0.17,
    ).scale.set(1.15, 1, 0.58);
    const thruster = addM(
      g,
      geo('char:thruster', () => new THREE.CylinderGeometry(0.04, 0.06, 0.12, 10)),
      darkMat,
      0,
      0.13,
      -0.18,
    );
    thruster.rotation.x = 0.25;
    const tGlow = addM(
      g,
      geo('char:thrusterGlow', () => new THREE.ConeGeometry(0.042, 0.14, 8)),
      accentGlowMat,
      0,
      0.04,
      -0.2,
    );
    tGlow.rotation.x = Math.PI + 0.25;

    const wingGeo = geo('char:cyberWing', () => {
      const gg = new THREE.ExtrudeGeometry(makeWingShape(), {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      });
      gg.translate(0, 0, -0.01);
      return gg;
    });
    const buildWing = (pivot: THREE.Group, s: -1 | 1) => {
      pivot.position.set(s * 0.09, 0.3, -0.19);
      const blade = addM(pivot, wingGeo, gunmetalMat, 0, 0, 0);
      blade.scale.set(s, 1, 1);
      blade.rotation.y = s * -0.22;
      const edge = addM(
        pivot,
        geo('char:wingEdge', () => new THREE.CylinderGeometry(0.01, 0.014, 0.44, 6)),
        accentGlowMat,
        s * 0.22,
        0.13,
        -0.05,
      );
      edge.rotation.z = s * -1.04;
      g.add(pivot);
    };
    buildWing(wingLeftPivot, -1);
    buildWing(wingRightPivot, 1);
    torso.add(g);
  }

  // 3) Twin Crossed Katanas
  {
    const g = backpackGroups.katana;
    [-1, 1].forEach((s) => {
      const sword = new THREE.Group();
      sword.position.set(0, 0.25, -0.175);
      sword.rotation.z = s * 0.62;
      addM(
        sword,
        geo('char:scabbard', () => new THREE.CapsuleGeometry(0.018, 0.68, 3, 6)),
        darkMat,
        0,
        -0.05,
        s * 0.014,
      ).scale.set(1.15, 1, 0.68);
      addM(
        sword,
        geo('char:tsuba', () => new THREE.CylinderGeometry(0.052, 0.052, 0.014, 10)),
        goldMat,
        0,
        0.31,
        s * 0.014,
      );
      addM(
        sword,
        geo('char:hilt', () => new THREE.CylinderGeometry(0.018, 0.02, 0.21, 8)),
        mats.scarf,
        0,
        0.425,
        s * 0.014,
      );
      addM(
        sword,
        geo('char:pommel', () => new THREE.SphereGeometry(0.026, 8, 6)),
        goldMat,
        0,
        0.535,
        s * 0.014,
      );
      g.add(sword);
    });
    torso.add(g);
  }

  // 4) Sleek Beveled Energy Riot Shield
  {
    const g = backpackGroups.shield;
    addM(
      g,
      geo('char:shieldBody', () => {
        const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.36, 0.28, 0.56, 0.06), {
          depth: 0.032,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.01,
          bevelSegments: 2,
        });
        gg.center();
        return gg;
      }),
      gunmetalMat,
      0,
      0.2,
      -0.185,
    );
    addM(
      g,
      geo('char:shieldSlot', () => new THREE.CapsuleGeometry(0.026, 0.18, 3, 6)),
      visorMat,
      0,
      0.34,
      -0.205,
    ).rotation.z = Math.PI / 2;
    addM(
      g,
      geo('char:shieldGlow', () => new THREE.CapsuleGeometry(0.012, 0.2, 3, 6)),
      accentGlowMat,
      0,
      0.06,
      -0.205,
    ).rotation.z = Math.PI / 2;
    torso.add(g);
  }

  // ---- NECK / SCARF / CAPE STYLES ----
  const scarfGroups: Record<ScarfStyle, THREE.Group> = {
    scarf: new THREE.Group(),
    cape: new THREE.Group(),
    collar: new THREE.Group(),
  };

  const scarfTail = new THREE.Group();
  scarfTail.position.set(0, 0.45, -0.14);
  torso.add(scarfTail);

  const scarfTailMeshGroup = new THREE.Group();
  const tail1 = addM(
    scarfTailMeshGroup,
    geo('char:scarfTail1', () => {
      const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.095, 0.115, 0.28, 0.02), {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.005,
        bevelSegments: 1,
      });
      gg.center();
      return gg;
    }),
    mats.scarf,
    0.05,
    -0.13,
    -0.04,
  );
  tail1.rotation.x = 0.24;
  const tail2 = addM(
    scarfTailMeshGroup,
    geo('char:scarfTail2', () => {
      const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.11, 0.05, 0.22, 0.015), {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      });
      gg.center();
      return gg;
    }),
    mats.scarf,
    0.075,
    -0.34,
    -0.095,
  );
  tail2.rotation.x = 0.36;
  scarfTail.add(scarfTailMeshGroup);

  const capeTailMeshGroup = new THREE.Group();
  const capeUpper = addM(
    capeTailMeshGroup,
    geo('char:capeUpper', () => {
      const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.38, 0.46, 0.38, 0.03), {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.005,
        bevelSegments: 1,
      });
      gg.center();
      return gg;
    }),
    mats.scarf,
    0,
    -0.19,
    -0.05,
  );
  capeUpper.rotation.x = 0.14;
  const capeLowerPivot = new THREE.Group();
  capeLowerPivot.position.set(0, -0.37, -0.078);
  const capeLower = addM(
    capeLowerPivot,
    geo('char:capeLower', () => {
      const gg = new THREE.ExtrudeGeometry(makeTaperedShape(0.46, 0.52, 0.36, 0.03), {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      });
      gg.center();
      return gg;
    }),
    mats.scarf,
    0,
    -0.18,
    -0.02,
  );
  capeLower.rotation.x = 0.12;
  addM(
    capeLowerPivot,
    geo('char:capeTrim', () => new THREE.CapsuleGeometry(0.014, 0.46, 3, 6)),
    goldMat,
    0,
    -0.34,
    -0.04,
  ).rotation.z = Math.PI / 2;
  capeTailMeshGroup.add(capeLowerPivot);
  scarfTail.add(capeTailMeshGroup);

  // Scarf collar torus
  {
    const g = scarfGroups.scarf;
    const collar = addM(
      g,
      geo('char:scarfCollar', () => new THREE.TorusGeometry(0.132, 0.048, 8, 16)),
      mats.scarf,
      0,
      0.45,
      0,
    );
    collar.rotation.x = Math.PI / 2;
    torso.add(g);
  }

  // Cape mantle
  {
    const g = scarfGroups.cape;
    const mantle = addM(
      g,
      geo('char:mantle', () => new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)),
      mats.scarf,
      0,
      0.39,
      -0.02,
    );
    mantle.scale.set(1.06, 0.55, 0.85);
    [-1, 1].forEach((s) => {
      addM(
        g,
        geo('char:clasp', () => new THREE.CylinderGeometry(0.026, 0.026, 0.022, 8)),
        goldMat,
        s * 0.12,
        0.435,
        0.135,
      ).rotation.x = Math.PI / 2;
    });
    torso.add(g);
  }

  // Armored high collar
  {
    const g = scarfGroups.collar;
    const arc = addM(
      g,
      geo('char:hiCollar', () => new THREE.CylinderGeometry(0.165, 0.15, 0.13, 12, 1, true, Math.PI * 0.45, Math.PI * 1.1)),
      gunmetalMat,
      0,
      0.49,
      0,
    );
    arc.material = gunmetalMat.clone();
    (arc.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    const rim = addM(
      g,
      geo('char:hiCollarRim', () => new THREE.TorusGeometry(0.165, 0.014, 6, 14, Math.PI * 1.1)),
      accentGlowMat,
      0,
      0.555,
      0,
    );
    rim.rotation.x = Math.PI / 2;
    rim.rotation.z = Math.PI * 0.95;
    torso.add(g);
  }

  // ---- HEAD (Smooth sculpted oval head + neck + expressive eyes!) ----
  const head = new THREE.Group();
  head.position.set(0, 0.505, 0);
  torso.add(head);

  addM(
    head,
    geo('char:neck', () => new THREE.CylinderGeometry(0.056, 0.072, 0.12, 10)),
    mats.skin,
    0,
    -0.01,
    0,
  );

  // Smooth rounded oval cranium (NOT a Minecraft cube!)
  const cranium = addM(
    head,
    geo('char:cranium', () => new THREE.SphereGeometry(0.135, 16, 14)),
    mats.skin,
    0,
    0.145,
    0,
    true,
  );
  cranium.scale.set(0.95, 1.08, 0.98);

  // Sculpted ears
  [-1, 1].forEach((s) => {
    const ear = addM(
      head,
      geo('char:ear', () => new THREE.SphereGeometry(0.032, 8, 6)),
      mats.skin,
      s * 0.125,
      0.135,
      -0.008,
    );
    ear.scale.set(0.48, 1.05, 0.72);
  });

  // Subtle sculpted nose & mouth when unmasked
  const unmaskedDetail = new THREE.Group();
  const nose = addM(
    unmaskedDetail,
    geo('char:nose', () => new THREE.SphereGeometry(0.02, 8, 6)),
    mats.skin,
    0,
    0.125,
    0.132,
  );
  nose.scale.set(0.85, 1.15, 1.0);
  const mouthMat = new THREE.MeshBasicMaterial({ color: '#9c5244' });
  addM(
    unmaskedDetail,
    geo('char:mouth', () => new THREE.CapsuleGeometry(0.007, 0.042, 2, 4)),
    mouthMat,
    0,
    0.076,
    0.122,
  ).rotation.z = Math.PI / 2;
  head.add(unmaskedDetail);

  // ---- MASK STYLES (all contoured curved forms!) ----
  const maskGroups: Record<MaskStyle, THREE.Group> = {
    half: new THREE.Group(),
    cyber: new THREE.Group(),
    gasmask: new THREE.Group(),
    none: new THREE.Group(),
  };

  {
    const g = maskGroups.half;
    const face = addM(
      g,
      geo('char:halfMask', () => new THREE.CylinderGeometry(0.132, 0.118, 0.11, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84)),
      maskMat,
      0,
      0.082,
      0.014,
    );
    face.scale.set(1.02, 1, 1.02);
    const band = addM(
      g,
      geo('char:maskBand', () => new THREE.TorusGeometry(0.128, 0.012, 6, 14, Math.PI * 0.66)),
      soleMat,
      0,
      0.088,
      0.02,
    );
    band.rotation.x = Math.PI / 2;
    band.rotation.z = -Math.PI * 0.33 + Math.PI / 2;
    [-1, 1].forEach((s) => {
      addM(
        g,
        geo('char:maskVent', () => new THREE.CylinderGeometry(0.02, 0.02, 0.022, 8)),
        gunmetalMat,
        s * 0.072,
        0.068,
        0.118,
      ).rotation.x = Math.PI / 2;
    });
    head.add(g);
  }

  {
    const g = maskGroups.cyber;
    const plate = addM(
      g,
      geo('char:cyberVisor', () => new THREE.SphereGeometry(0.146, 14, 10, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.25, Math.PI * 0.36)),
      visorMat,
      0,
      0.14,
      0.008,
    );
    plate.rotation.y = Math.PI / 2;
    const led = addM(
      g,
      geo('char:cyberLed', () => new THREE.TorusGeometry(0.142, 0.01, 6, 16, Math.PI * 0.72)),
      accentGlowMat,
      0,
      0.16,
      0.014,
    );
    led.rotation.x = Math.PI / 2;
    led.rotation.z = Math.PI * 0.14;
    const jaw = addM(
      g,
      geo('char:cyberJaw', () => new THREE.CylinderGeometry(0.122, 0.105, 0.08, 12, 1, false, -Math.PI * 0.38, Math.PI * 0.76)),
      gunmetalMat,
      0,
      0.068,
      0.022,
    );
    jaw.scale.set(1, 1, 1.04);
    head.add(g);
  }

  {
    const g = maskGroups.gasmask;
    addM(
      g,
      geo('char:gasShell', () => new THREE.CylinderGeometry(0.135, 0.122, 0.12, 12, 1, false, -Math.PI * 0.44, Math.PI * 0.88)),
      darkMat,
      0,
      0.082,
      0.012,
    );
    addM(
      g,
      geo('char:gasSnout', () => new THREE.CylinderGeometry(0.036, 0.048, 0.08, 10)),
      gunmetalMat,
      0,
      0.072,
      0.148,
    ).rotation.x = Math.PI / 2;
    [-1, 1].forEach((s) => {
      const filter = addM(
        g,
        geo('char:gasFilter', () => new THREE.CylinderGeometry(0.038, 0.042, 0.07, 10)),
        gunmetalMat,
        s * 0.105,
        0.065,
        0.118,
      );
      filter.rotation.z = s * 1.1;
      filter.rotation.y = s * -0.4;
      const ring = addM(
        g,
        geo('char:gasRing', () => new THREE.TorusGeometry(0.036, 0.008, 6, 10)),
        mats.scarf,
        s * 0.132,
        0.052,
        0.134,
      );
      ring.rotation.y = s * -0.5;
    });
    head.add(g);
  }

  // Expressive anime-tactical eyes with bright iris + white specular sparkle
  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.16, 0.12);
  head.add(eyesGroup);
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const irisMat = new THREE.MeshBasicMaterial({ color: isEnemy ? '#ff2a55' : '#2563eb' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  [-1, 1].forEach((s) => {
    const ew = addM(
      eyesGroup,
      geo('char:eyeW', () => new THREE.SphereGeometry(0.026, 8, 6)),
      eyeWhiteMat,
      s * 0.048,
      0,
      0,
    );
    ew.scale.set(1.22, 0.72, 0.35);
    const ir = addM(
      eyesGroup,
      geo('char:iris', () => new THREE.SphereGeometry(0.016, 8, 6)),
      irisMat,
      s * 0.048,
      -0.001,
      0.008,
    );
    ir.scale.set(1, 0.96, 0.32);
    const pu = addM(
      eyesGroup,
      geo('char:pupil', () => new THREE.SphereGeometry(0.009, 6, 5)),
      pupilMat,
      s * 0.048,
      -0.001,
      0.013,
    );
    pu.scale.set(1, 1, 0.28);
    // Tiny specular catchlight
    addM(
      eyesGroup,
      geo('char:sparkle', () => new THREE.SphereGeometry(0.0048, 5, 4)),
      eyeWhiteMat,
      s * 0.048 + 0.006,
      0.006,
      0.015,
    );
    const brow = addM(
      eyesGroup,
      geo('char:brow', () => new THREE.CapsuleGeometry(0.007, 0.052, 2, 4)),
      mats.hair,
      s * 0.048,
      0.028,
      0.004,
    );
    brow.rotation.z = Math.PI / 2 + s * -0.14;
  });

  // Delicate eyelashes & soft blush for female operators
  const femFaceDetail = new THREE.Group();
  const blushMat = new THREE.MeshBasicMaterial({ color: '#f472b6', transparent: true, opacity: 0.34 });
  const lashMat = new THREE.MeshBasicMaterial({ color: '#111827' });
  [-1, 1].forEach((s) => {
    const lash = addM(
      femFaceDetail,
      geo('char:lash', () => new THREE.CapsuleGeometry(0.004, 0.046, 2, 4)),
      lashMat,
      s * 0.05,
      0.014,
      0.009,
    );
    lash.rotation.z = Math.PI / 2 + s * -0.22;
    const blush = addM(
      femFaceDetail,
      geo('char:blush', () => new THREE.SphereGeometry(0.019, 6, 5)),
      blushMat,
      s * 0.068,
      -0.028,
      0.002,
    );
    blush.scale.set(1.35, 0.65, 0.25);
  });
  femFaceDetail.visible = false;
  eyesGroup.add(femFaceDetail);

  // Sleek rounded aviator/tactical glasses
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.16, 0.135);
  glassesGroup.visible = initialLook.glasses !== 'none';
  head.add(glassesGroup);
  [-1, 1].forEach((s) => {
    const lens = addM(
      glassesGroup,
      geo('char:lens', () => new THREE.CapsuleGeometry(0.022, 0.032, 3, 8)),
      mats.glasses,
      s * 0.052,
      0,
      0,
    );
    lens.rotation.z = Math.PI / 2;
    lens.scale.set(1, 1, 0.35);
  });
  addM(
    glassesGroup,
    geo('char:bridge', () => new THREE.CylinderGeometry(0.006, 0.006, 0.038, 6)),
    goldMat,
    0,
    0.005,
    0.003,
  ).rotation.z = Math.PI / 2;

  // ---- HEADGEAR STYLES (Smooth stylized silhouettes!) ----
  const headgearGroups: Record<HeadgearStyle, THREE.Group> = {
    hair: new THREE.Group(),
    helmet: new THREE.Group(),
    cap: new THREE.Group(),
    beret: new THREE.Group(),
    hood: new THREE.Group(),
    crown: new THREE.Group(),
  };

  // 1) Stylized Swept Spiky Hair
  {
    const g = headgearGroups.hair;
    const crown = addM(
      g,
      geo('char:hairCrown', () => new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      mats.hair,
      0,
      0.165,
      -0.012,
      true,
    );
    crown.scale.set(1.0, 1.02, 1.06);
    const backHair = addM(
      g,
      geo('char:hairBack', () => new THREE.SphereGeometry(0.138, 12, 10)),
      mats.hair,
      0,
      0.125,
      -0.048,
    );
    backHair.scale.set(0.98, 0.96, 0.85);
    // Swept dynamic front bangs & crest spikes
    [-0.085, -0.032, 0.025, 0.082].forEach((x, idx) => {
      const spike = addM(
        g,
        geo('char:hairSpike', () => new THREE.ConeGeometry(0.042, 0.145, 7)),
        mats.hair,
        x,
        0.275 + (idx === 1 || idx === 2 ? 0.028 : 0),
        0.055 + (idx % 2) * 0.024,
      );
      spike.rotation.x = 0.85;
      spike.rotation.z = (idx - 1.5) * -0.22;
    });
    // Back swept flare spikes
    [-0.06, 0, 0.06].forEach((x, idx) => {
      const sp = addM(
        g,
        geo('char:hairBackSpike', () => new THREE.ConeGeometry(0.048, 0.15, 7)),
        mats.hair,
        x,
        0.22 + (idx === 1 ? 0.03 : 0),
        -0.13,
      );
      sp.rotation.x = -1.15;
    });
    [-1, 1].forEach((s) => {
      const lock = addM(
        g,
        geo('char:hairLock', () => new THREE.ConeGeometry(0.032, 0.15, 6)),
        mats.hair,
        s * 0.122,
        0.13,
        0.068,
      );
      lock.rotation.z = Math.PI + s * -0.18;
    });
    head.add(g);
  }

  // Animated female/styled hair variants nested inside headgearGroups.hair
  const hairSpikyGroup = new THREE.Group();
  while (headgearGroups.hair.children.length > 0) {
    hairSpikyGroup.add(headgearGroups.hair.children[0]);
  }
  headgearGroups.hair.add(hairSpikyGroup);

  const ponytailPivot = new THREE.Group();
  ponytailPivot.position.set(0, 0.215, -0.135);
  const hairPonytailGroup = new THREE.Group();
  {
    const baseCap = addM(
      hairPonytailGroup,
      geo('char:ptCap', () => new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      mats.hair,
      0,
      0.168,
      -0.01,
      true,
    );
    baseCap.scale.set(1.0, 1.0, 1.04);
    [-0.06, 0, 0.06].forEach((x, idx) => {
      const bang = addM(
        hairPonytailGroup,
        geo('char:ptBang', () => new THREE.CapsuleGeometry(0.024, 0.075, 3, 6)),
        mats.hair,
        x,
        0.215,
        0.108,
      );
      bang.rotation.z = (idx - 1) * -0.22;
      bang.rotation.x = 0.24;
    });
    // Hair scrunchie / glowing tie band
    addM(
      hairPonytailGroup,
      geo('char:ptBand', () => new THREE.TorusGeometry(0.044, 0.016, 6, 10)),
      accentGlowMat,
      0,
      0.215,
      -0.135,
    ).rotation.x = 0.45;
    // Flowing animated ponytail tail
    const tailUpper = addM(
      ponytailPivot,
      geo('char:ptUpper', () => new THREE.CapsuleGeometry(0.052, 0.16, 4, 8)),
      mats.hair,
      0,
      -0.07,
      -0.075,
    );
    tailUpper.rotation.x = 0.42;
    const tailTip = addM(
      ponytailPivot,
      geo('char:ptTip', () => new THREE.ConeGeometry(0.058, 0.24, 8)),
      mats.hair,
      0,
      -0.25,
      -0.14,
    );
    tailTip.rotation.x = Math.PI + 0.24;
    hairPonytailGroup.add(ponytailPivot);
    hairPonytailGroup.visible = false;
    headgearGroups.hair.add(hairPonytailGroup);
  }

  const twinLeftPivot = new THREE.Group();
  const twinRightPivot = new THREE.Group();
  const hairTwinGroup = new THREE.Group();
  {
    const baseCap = addM(
      hairTwinGroup,
      geo('char:twCap', () => new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      mats.hair,
      0,
      0.168,
      -0.01,
      true,
    );
    baseCap.scale.set(1.0, 1.0, 1.04);
    [-0.055, 0.055].forEach((x, idx) => {
      const bang = addM(
        hairTwinGroup,
        geo('char:twBang', () => new THREE.CapsuleGeometry(0.026, 0.08, 3, 6)),
        mats.hair,
        x,
        0.21,
        0.108,
      );
      bang.rotation.z = idx === 0 ? 0.22 : -0.22;
      bang.rotation.x = 0.24;
    });
    const buildTwin = (pivot: THREE.Group, s: -1 | 1) => {
      pivot.position.set(s * 0.145, 0.23, -0.025);
      addM(
        hairTwinGroup,
        geo('char:twTie', () => new THREE.TorusGeometry(0.036, 0.014, 6, 10)),
        accentGlowMat,
        s * 0.145,
        0.23,
        -0.025,
      ).rotation.y = Math.PI / 2;
      const puff = addM(
        pivot,
        geo('char:twPuff', () => new THREE.CapsuleGeometry(0.044, 0.17, 4, 8)),
        mats.hair,
        s * 0.048,
        -0.095,
        -0.02,
      );
      puff.rotation.z = s * 0.25;
      const tip = addM(
        pivot,
        geo('char:twTip', () => new THREE.ConeGeometry(0.05, 0.22, 8)),
        mats.hair,
        s * 0.082,
        -0.26,
        -0.04,
      );
      tip.rotation.x = Math.PI;
      tip.rotation.z = s * 0.16;
      hairTwinGroup.add(pivot);
    };
    buildTwin(twinLeftPivot, -1);
    buildTwin(twinRightPivot, 1);
    hairTwinGroup.visible = false;
    headgearGroups.hair.add(hairTwinGroup);
  }

  const hairBobGroup = new THREE.Group();
  {
    const baseCap = addM(
      hairBobGroup,
      geo('char:bobCap', () => new THREE.SphereGeometry(0.15, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.68)),
      mats.hair,
      0,
      0.162,
      -0.012,
      true,
    );
    baseCap.scale.set(1.04, 1.0, 1.05);
    [-1, 1].forEach((s) => {
      const side = addM(
        hairBobGroup,
        geo('char:bobSide', () => new THREE.CapsuleGeometry(0.052, 0.14, 4, 8)),
        mats.hair,
        s * 0.118,
        0.1,
        0.008,
      );
      side.rotation.z = s * -0.14;
      side.scale.set(0.75, 1, 1.25);
    });
    const backBob = addM(
      hairBobGroup,
      geo('char:bobBack', () => new THREE.CapsuleGeometry(0.105, 0.09, 4, 10)),
      mats.hair,
      0,
      0.095,
      -0.088,
    );
    backBob.scale.set(1.15, 1, 0.62);
    // Cute diagonal headband / hairpin accent
    addM(
      hairBobGroup,
      geo('char:bobBand', () => new THREE.TorusGeometry(0.148, 0.014, 6, 16, Math.PI * 0.85)),
      accentGlowMat,
      0,
      0.19,
      0.005,
    ).rotation.x = 0.25;
    hairBobGroup.visible = false;
    headgearGroups.hair.add(hairBobGroup);
  }

  // 2) Sleek Curved Ballistic Helmet
  {
    const g = headgearGroups.helmet;
    const dome = addM(
      g,
      geo('char:helmDome', () => new THREE.SphereGeometry(0.162, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      gunmetalMat,
      0,
      0.165,
      -0.01,
      true,
    );
    dome.scale.set(1.02, 0.98, 1.08);
    const rim = addM(
      g,
      geo('char:helmRim', () => new THREE.TorusGeometry(0.16, 0.016, 6, 16)),
      darkMat,
      0,
      0.185,
      -0.01,
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.0, 1.06, 1);
    addM(
      g,
      geo('char:nvgMount', () => new THREE.CapsuleGeometry(0.025, 0.038, 3, 6)),
      darkMat,
      0,
      0.23,
      0.152,
    ).rotation.z = Math.PI / 2;
    [-1, 1].forEach((s) => {
      addM(
        g,
        geo('char:helmStripe', () => new THREE.CapsuleGeometry(0.01, 0.11, 2, 6)),
        accentGlowMat,
        s * 0.162,
        0.21,
        -0.01,
      ).rotation.x = Math.PI / 2;
    });
    head.add(g);
  }

  // 3) Rounded Tactical Cap
  {
    const g = headgearGroups.cap;
    const dome = addM(
      g,
      geo('char:capDome', () => new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      mats.jacket,
      0,
      0.17,
      -0.006,
      true,
    );
    dome.scale.set(1.0, 0.92, 1.05);
    const brim = addM(
      g,
      geo('char:capBrim', () => new THREE.CylinderGeometry(0.135, 0.145, 0.018, 14, 1, false, -Math.PI * 0.36, Math.PI * 0.72)),
      darkMat,
      0,
      0.205,
      0.085,
    );
    brim.rotation.x = 0.15;
    brim.scale.set(1, 1, 1.35);
    addM(
      g,
      geo('char:capHair', () => new THREE.SphereGeometry(0.132, 10, 8)),
      mats.hair,
      0,
      0.125,
      -0.055,
    ).scale.set(0.95, 0.78, 0.7);
    addM(
      g,
      geo('char:capBadge', () => new THREE.SphereGeometry(0.024, 6, 6)),
      mats.scarf,
      0,
      0.248,
      0.132,
    ).scale.set(1.2, 0.9, 0.4);
    head.add(g);
  }

  // 4) Plush Spec-Ops Beret
  {
    const g = headgearGroups.beret;
    addM(
      g,
      geo('char:beretHair', () => new THREE.SphereGeometry(0.135, 10, 8)),
      mats.hair,
      0,
      0.125,
      -0.05,
    ).scale.set(0.96, 0.85, 0.75);
    const band = addM(
      g,
      geo('char:beretBand', () => new THREE.TorusGeometry(0.132, 0.022, 6, 16)),
      darkMat,
      0,
      0.215,
      0,
    );
    band.rotation.x = Math.PI / 2;
    const puff = addM(
      g,
      geo('char:beretPuff', () => new THREE.SphereGeometry(0.165, 14, 10)),
      mats.scarf,
      0.036,
      0.258,
      -0.01,
      true,
    );
    puff.scale.set(1.08, 0.44, 1.05);
    puff.rotation.z = -0.24;
    addM(
      g,
      geo('char:beretPin', () => new THREE.OctahedronGeometry(0.024, 0)),
      goldMat,
      -0.04,
      0.245,
      0.128,
    );
    head.add(g);
  }

  // 5) Rounded Urban Cowl Hood
  {
    const g = headgearGroups.hood;
    const cowl = addM(
      g,
      geo('char:hoodCowl', () => new THREE.SphereGeometry(0.172, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.78)),
      mats.jacket,
      0,
      0.155,
      -0.025,
      true,
    );
    cowl.rotation.x = -0.18;
    const trim = addM(
      g,
      geo('char:hoodTrim', () => new THREE.TorusGeometry(0.138, 0.018, 6, 14)),
      accentGlowMat,
      0,
      0.16,
      0.078,
    );
    trim.scale.set(1.0, 1.12, 1);
    head.add(g);
  }

  // 6) Samurai Kabuto Crown with sweeping curved golden horns!
  {
    const g = headgearGroups.crown;
    const shell = addM(
      g,
      geo('char:kabutoDome', () => new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      darkMat,
      0,
      0.175,
      -0.01,
      true,
    );
    shell.scale.set(1.04, 0.96, 1.08);
    const guard = addM(
      g,
      geo('char:kabutoGuard', () => new THREE.CylinderGeometry(0.145, 0.215, 0.14, 12, 1, true, Math.PI * 0.5, Math.PI)),
      darkMat,
      0,
      0.125,
      -0.03,
    );
    guard.material = darkMat.clone();
    (guard.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    // Sweeping crescent golden kuwagata horns
    const hornArc = addM(
      g,
      geo('char:kabutoHorns', () => new THREE.TorusGeometry(0.16, 0.018, 6, 14, Math.PI * 0.85)),
      goldMat,
      0,
      0.34,
      0.135,
    );
    hornArc.rotation.z = Math.PI + Math.PI * 0.075;
    addM(
      g,
      geo('char:kabutoGem', () => new THREE.OctahedronGeometry(0.036, 0)),
      accentGlowMat,
      0,
      0.245,
      0.158,
    );
    head.add(g);
  }

  // ---- SCULPTED ARMS (Seamless rounded capsules + gloves!) ----
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.245, 0.375, 0);
    torso.add(arm);

    addM(
      arm,
      geo('char:upperArm', () => new THREE.CapsuleGeometry(0.056, 0.17, 4, 8)),
      mats.jacket,
      0,
      -0.12,
      0,
      true,
    );

    if (side === 1) {
      const armband = addM(
        arm,
        geo('char:armband', () => new THREE.TorusGeometry(0.056, 0.014, 6, 10)),
        mats.scarf,
        0,
        -0.11,
        0,
      );
      armband.rotation.x = Math.PI / 2;
    }

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.255, 0);
    arm.add(forearm);

    // Rounded elbow joint
    addM(
      forearm,
      geo('char:elbow', () => new THREE.SphereGeometry(0.05, 8, 6)),
      darkMat,
      0,
      0,
      0,
    );

    addM(
      forearm,
      geo('char:lowerArm', () => new THREE.CapsuleGeometry(0.048, 0.155, 4, 8)),
      mats.jacket,
      0,
      -0.11,
      0,
      true,
    );

    // Sleek armored bracer cuff
    addM(
      forearm,
      geo('char:bracer', () => new THREE.CylinderGeometry(0.052, 0.048, 0.095, 10)),
      gunmetalMat,
      0,
      -0.165,
      0,
    );

    // Rounded gloved hand
    addM(
      forearm,
      geo('char:glove', () => new THREE.SphereGeometry(0.05, 8, 8)),
      darkMat,
      0,
      -0.25,
      0,
    ).scale.set(0.92, 1.08, 0.96);

    return { arm, forearm };
  };

  const leftA = makeArm(-1);
  const rightA = makeArm(1);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.02, -0.28, 0.1);
  rightA.forearm.add(weaponMount);

  // ---- SCULPTED LEGS (Athletic capsules + knee pads + sculpted boots!) ----
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, -0.05, 0);
    hips.add(leg);

    addM(
      leg,
      geo('char:thigh', () => new THREE.CapsuleGeometry(0.072, 0.275, 4, 10)),
      mats.pants,
      0,
      -0.2,
      0,
      true,
    ).scale.set(1, 1, 1.06);

    // Tactical rounded thigh strap & pocket
    const strap = addM(
      leg,
      geo('char:thighStrap', () => new THREE.TorusGeometry(0.072, 0.011, 5, 10)),
      darkMat,
      0,
      -0.19,
      0,
    );
    strap.rotation.x = Math.PI / 2;

    const shin = new THREE.Group();
    shin.position.set(0, -0.41, 0);
    leg.add(shin);

    // Sculpted rounded tactical knee armor
    addM(
      shin,
      geo('char:knee', () => new THREE.SphereGeometry(0.064, 8, 8)),
      gunmetalMat,
      0,
      -0.015,
      0.032,
    ).scale.set(1.0, 1.08, 0.85);

    addM(
      shin,
      geo('char:calf', () => new THREE.CapsuleGeometry(0.06, 0.24, 4, 10)),
      mats.pants,
      0,
      -0.19,
      0,
      true,
    ).scale.set(0.98, 1, 1.06);

    // Athletic sculpted combat boot (ankle collar + rounded toe + vibrant sole!)
    const bootUpper = addM(
      shin,
      geo('char:bootUpper', () => new THREE.CapsuleGeometry(0.064, 0.125, 4, 10)),
      mats.boots,
      0,
      -0.415,
      0.052,
      true,
    );
    bootUpper.rotation.x = Math.PI / 2;
    bootUpper.scale.set(1.02, 1, 0.78);

    addM(
      shin,
      geo('char:bootCollar', () => new THREE.CylinderGeometry(0.068, 0.064, 0.12, 10)),
      mats.boots,
      0,
      -0.365,
      0.006,
    );

    const sole = addM(
      shin,
      geo('char:bootSole', () => new THREE.CapsuleGeometry(0.068, 0.132, 3, 8)),
      soleMat,
      0,
      -0.455,
      0.054,
    );
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.06, 1, 0.34);

    return { leg, shin };
  };

  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);

  let currentWeaponMesh: THREE.Group | null = null;
  let muzzleRef: THREE.Object3D | null = null;
  let activeWeaponId: WeaponId | null = null;
  let activeSkinId: WeaponSkinId = 0;

  let activeScarfStyle: ScarfStyle = 'scarf';
  let activeOutfitStyle: OutfitStyle = 'tactical';
  let activeBackpackStyle: BackpackStyle = 'pack';
  let activeBodyType: BodyType = 'male';
  let activeHairStyle: HairStyle = 'spiky';

  const applyLook = (look: CharacterLook) => {
    mats.hair.color.set(look.hair);
    mats.jacket.color.set(look.jacket);
    mats.scarf.color.set(look.scarf);
    mats.pants.color.set(look.pants);
    mats.boots.color.set(look.boots);
    accentGlowMat.color.set(look.scarf);
    accentGlowMat.emissive.set(look.scarf);
    visorMat.emissive.set(look.scarf);

    if (look.glasses === 'none') {
      glassesGroup.visible = false;
    } else {
      glassesGroup.visible = true;
      mats.glasses.color.set(look.glasses);
    }

    const bodyType: BodyType = look.bodyType || 'male';
    const hairStyle: HairStyle = look.hairStyle || 'spiky';
    const outfitStyle: OutfitStyle = look.outfitStyle || 'tactical';
    const headgear: HeadgearStyle = look.headgear || 'hair';
    const maskStyle: MaskStyle = look.mask || 'half';
    const backpackStyle: BackpackStyle = look.backpack || 'pack';
    const scarfStyle: ScarfStyle = look.scarfStyle || 'scarf';

    activeBodyType = bodyType;
    activeHairStyle = hairStyle;
    activeOutfitStyle = outfitStyle;
    activeScarfStyle = scarfStyle;
    activeBackpackStyle = backpackStyle;

    // Female vs Male athletic body proportions
    const isFemale = bodyType === 'female';
    femChestGroup.visible = isFemale;
    femFaceDetail.visible = isFemale;
    waistMesh.scale.set(isFemale ? 0.84 : 1.06, 1, isFemale ? 0.64 : 0.72);
    pelvisMesh.scale.set(isFemale ? 1.18 : 1.08, 1, isFemale ? 0.82 : 0.72);
    torso.scale.set(isFemale ? 0.92 : 1.0, isFemale ? 0.98 : 1.0, isFemale ? 0.96 : 1.0);
    head.scale.setScalar(isFemale ? 1.04 : 1.0);
    leftA.arm.position.x = isFemale ? -0.222 : -0.245;
    rightA.arm.position.x = isFemale ? 0.222 : 0.245;

    // Hair style variant selector
    hairSpikyGroup.visible = hairStyle === 'spiky';
    hairPonytailGroup.visible = hairStyle === 'ponytail';
    hairTwinGroup.visible = hairStyle === 'twintails';
    hairBobGroup.visible = hairStyle === 'bob';

    (Object.keys(outfitGroups) as OutfitStyle[]).forEach((k) => {
      outfitGroups[k].visible = k === outfitStyle;
    });
    trenchSkirtGroup.visible = outfitStyle === 'trench';
    samuraiSkirtGroup.visible = outfitStyle === 'samurai';

    (Object.keys(headgearGroups) as HeadgearStyle[]).forEach((k) => {
      headgearGroups[k].visible = k === headgear;
    });

    (Object.keys(maskGroups) as MaskStyle[]).forEach((k) => {
      maskGroups[k].visible = k === maskStyle;
    });
    unmaskedDetail.visible = maskStyle === 'none';

    (Object.keys(backpackGroups) as BackpackStyle[]).forEach((k) => {
      backpackGroups[k].visible = k === backpackStyle;
    });

    (Object.keys(scarfGroups) as ScarfStyle[]).forEach((k) => {
      scarfGroups[k].visible = k === scarfStyle;
    });
    scarfTailMeshGroup.visible = scarfStyle === 'scarf';
    capeTailMeshGroup.visible = scarfStyle === 'cape';
  };

  applyLook(initialLook);

  const setWeapon = (weaponId: WeaponId | null, skinId: WeaponSkinId = 0) => {
    if (weaponId === activeWeaponId && skinId === activeSkinId && currentWeaponMesh) return;
    activeWeaponId = weaponId;
    activeSkinId = skinId;
    if (currentWeaponMesh) {
      weaponMount.remove(currentWeaponMesh);
      disposeSafe(currentWeaponMesh);
      currentWeaponMesh = null;
      muzzleRef = null;
    }
    if (weaponId) {
      currentWeaponMesh = buildWeaponMesh(weaponId, skinId);
      weaponMount.add(currentWeaponMesh);
      muzzleRef = currentWeaponMesh.getObjectByName('muzzle') || null;
    }
  };

  // Fluid damped skeletal pose state
  let walkPhase = 0;
  let smoothCrouch = 0;
  let smoothSlide = 0;
  let smoothProne = 0;
  let smoothAim = 0;
  let smoothSpeed = 0;
  let smoothRecoil = 0;

  const damp = THREE.MathUtils.damp;

  const updateAnimation = (p: CharacterAnimParams) => {
    const dt = Math.min(p.dt, 0.05);
    const t = p.time;
    const hasWp = p.hasWeapon ?? Boolean(currentWeaponMesh);

    smoothSpeed = damp(smoothSpeed, p.speed, 11, dt);
    smoothCrouch = damp(smoothCrouch, p.crouching && !p.prone && !p.sliding ? 1 : 0, 12, dt);
    smoothSlide = damp(smoothSlide, p.sliding ? 1 : 0, 15, dt);
    smoothProne = damp(smoothProne, p.prone ? 1 : 0, 10, dt);
    smoothAim = damp(smoothAim, p.aiming ? 1 : 0, 14, dt);
    smoothRecoil = damp(smoothRecoil, p.recoil ?? 0, 22, dt);

    const breathe = Math.sin(t * 2.3);
    const swaySlow = Math.sin(t * 1.05);
    const blinkCycle = t % 4.1;
    eyesGroup.scale.y = blinkCycle > 3.96 ? 0.08 : 1;

    // Subtle chest breathing expansion + glowing accent pulse
    const breathBaseX = activeBodyType === 'female' ? 1.04 : 1.18;
    const breathScale = 1 + breathe * 0.024;
    chestMesh.scale.set(breathBaseX * breathScale, 1.0, (activeBodyType === 'female' ? 0.68 : 0.72) * breathScale);
    accentGlowMat.emissiveIntensity = 0.85 + Math.sin(t * 3.4) * 0.25;

    // Dynamic organic idle stance (heroic contrapposto weight shift!)
    const femHipBoost = activeBodyType === 'female' ? 1.45 : 1.0;
    let hipsX = swaySlow * 0.028 * femHipBoost;
    let hipsY = 0.93 + breathe * 0.015;
    let hipsRotX = 0;
    let hipsRotY = -0.14 + swaySlow * 0.055;
    let torsoRotX = 0.022 + breathe * 0.02;
    let torsoRotY = 0.14 - swaySlow * 0.05;
    let torsoRotZ = -swaySlow * 0.028 * femHipBoost;
    let headRotX = -breathe * 0.018;
    let headRotY = Math.sin(t * 0.72) * 0.16;
    let headRotZ = Math.sin(t * 0.56) * 0.04;

    let lArmX = -0.08 + breathe * 0.03;
    let lArmZ = -0.2 - breathe * 0.02;
    let lForeX = -0.32;
    let rArmX = -0.08 + breathe * 0.03;
    let rArmZ = 0.2 + breathe * 0.02;
    let rForeX = -0.32;

    let lLegX = -0.08 + swaySlow * 0.022;
    let lShinX = 0.15;
    let rLegX = 0.07 - swaySlow * 0.022;
    let rShinX = 0.1;

    let wpRotX = 0;
    let wpRotY = 0;
    let wpRotZ = 0;
    let wpPosX = -0.02;
    let wpPosY = -0.26;
    let wpPosZ = 0.12;

    if (hasWp) {
      const sprintCarry = p.sprinting && smoothSpeed > 0.35 && !p.aiming ? 1 : 0;
      const inLobbyIdle = Boolean(p.lobbyPose) && smoothSpeed < 0.05 && !p.aiming && smoothRecoil < 0.01;

      if (inLobbyIdle) {
        // Lively 4-stance hero choreography cycling smoothly every ~4.5s (NO stiff arms straight forward!)
        const poseDur = 4.6;
        const phaseIdx = Math.floor(t / poseDur) % 4;
        const localU = (t % poseDur) / poseDur;
        const wave = Math.sin(localU * Math.PI); // smooth peak in middle of stance

        if (phaseIdx === 0) {
          // Stance 0: Confident Low-Ready Tactical Carry + scanning head look
          rArmX = -0.58 + breathe * 0.035;
          rArmZ = 0.22;
          rForeX = -0.92 + Math.sin(t * 1.4) * 0.05;
          lArmX = -0.45 + Math.sin(t * 1.1) * 0.05;
          lArmZ = -0.28;
          lForeX = -0.78;
          wpRotX = 0.95;
          wpRotY = 0.42;
          wpRotZ = -0.26;
          wpPosX = -0.04;
          wpPosY = -0.23;
          wpPosZ = 0.1;
          hipsRotY = -0.18 + swaySlow * 0.05;
          torsoRotY = 0.18;
          headRotY = Math.sin(t * 1.15) * 0.26;
        } else if (phaseIdx === 1) {
          // Stance 1: Hero Right-Shoulder Rest & Left Hand on Hip!
          rArmX = -0.35 - wave * 0.95;
          rArmZ = 0.38;
          rForeX = -1.65 - wave * 0.32;
          lArmX = -0.22 + wave * 0.12;
          lArmZ = -0.56;
          lForeX = -1.25;
          wpRotX = -0.35;
          wpRotY = 0.18;
          wpRotZ = 0.12;
          wpPosX = 0.02;
          wpPosY = -0.24;
          wpPosZ = 0.08;
          torsoRotY = -0.16;
          torsoRotZ = -0.05 * femHipBoost;
          headRotY = 0.18;
          headRotX = -0.06;
        } else if (phaseIdx === 2) {
          // Stance 2: Weapon Inspect Tilt (tilts gun sideways to admire skin!)
          const tilt = Math.sin(localU * Math.PI * 2) * 0.28;
          rArmX = -0.96;
          rArmZ = 0.14;
          rForeX = -0.98 + tilt * 0.35;
          lArmX = -1.04;
          lArmZ = -0.34;
          lForeX = -0.92;
          wpRotX = 0.72;
          wpRotY = -0.78 + tilt;
          wpRotZ = 0.88 + tilt * 0.5;
          wpPosX = -0.09;
          wpPosY = -0.22;
          wpPosZ = 0.16;
          headRotX = 0.16;
          headRotY = -0.16;
          headRotZ = 0.09;
        } else {
          // Stance 3: Relaxed Hip Carry & Energetic Stretch Look
          rArmX = -0.28 + breathe * 0.05;
          rArmZ = 0.26;
          rForeX = -0.68;
          lArmX = -0.18 + wave * -1.45; // waves/raises free hand toward visor/sky
          lArmZ = -0.25 - wave * 0.32;
          lForeX = -0.35 - wave * 0.9;
          wpRotX = 0.52;
          wpRotY = 0.12;
          wpRotZ = -0.08;
          wpPosX = 0.02;
          wpPosY = -0.25;
          wpPosZ = 0.09;
          hipsY += wave * 0.035;
          torsoRotX -= wave * 0.08;
          headRotY = Math.sin(t * 0.9) * 0.22;
        }
      } else {
        // Combat / Running ready stance
        rArmX = -1.08 - smoothAim * 0.38 + breathe * 0.02 + sprintCarry * 0.32;
        rArmZ = 0.14 - sprintCarry * 0.24;
        rForeX = -0.36 + smoothAim * 0.28 - sprintCarry * 0.3;

        lArmX = -1.16 - smoothAim * 0.3 + breathe * 0.02 + sprintCarry * 0.2;
        lArmZ = -0.38 + sprintCarry * 0.15;
        lForeX = -0.56 + smoothAim * 0.18 - sprintCarry * 0.2;

        wpRotX = 1.48 - smoothAim * 0.08 + sprintCarry * 0.14;
        wpRotY = sprintCarry * 0.55;
        wpRotZ = sprintCarry * 0.18;
        wpPosX = -0.055;
        wpPosY = -0.245;
        wpPosZ = 0.12;

        if (p.aiming && p.aimPitch !== undefined) {
          torsoRotX = -p.aimPitch * 0.45;
          rArmX += -p.aimPitch * 0.55;
          lArmX += -p.aimPitch * 0.55;
        }
      }

      if (smoothRecoil > 0.002) {
        rArmX -= smoothRecoil * 0.19;
        rForeX -= smoothRecoil * 0.14;
        lArmX -= smoothRecoil * 0.14;
        wpPosZ -= smoothRecoil * 0.08;
        wpRotX += smoothRecoil * 0.16;
        torsoRotX -= smoothRecoil * 0.06;
        headRotX -= smoothRecoil * 0.035;
      }

      // Expressive Reload animation (dip weapon + swap magazine + bolt rack)
      if (p.reloading) {
        const rp = p.reloadProgress ?? 0.5;
        const magDip = Math.sin(Math.min(1, rp) * Math.PI);
        rArmX = THREE.MathUtils.lerp(rArmX, -0.78, magDip);
        rForeX = THREE.MathUtils.lerp(rForeX, -0.72, magDip);
        lArmX = THREE.MathUtils.lerp(lArmX, -0.55 + Math.sin(rp * Math.PI * 3) * 0.28, magDip);
        lForeX = THREE.MathUtils.lerp(lForeX, -0.95, magDip);
        wpRotZ += magDip * 0.55;
        wpRotX -= magDip * 0.4;
        torsoRotX += magDip * 0.12;
        headRotX += magDip * 0.18;
      }
    }

    // Heal channel animation (medkit wrap posture)
    if (p.healing) {
      const pulse = Math.sin(t * 7.5);
      torsoRotX += 0.24;
      headRotX += 0.22;
      lArmX = THREE.MathUtils.lerp(lArmX, -0.95 + pulse * 0.1, 0.85);
      lForeX = THREE.MathUtils.lerp(lForeX, -1.25 + pulse * 0.15, 0.85);
      rArmX = THREE.MathUtils.lerp(rArmX, -0.75, 0.65);
    }

    // Quick grenade throw wind-up / follow-through
    if (p.throwing) {
      rArmX = -2.25;
      rForeX = -0.3;
      torsoRotY -= 0.45;
      torsoRotX += 0.12;
    }

    // Victory celebration stance
    if (p.victory) {
      const bounce = Math.abs(Math.sin(t * 5.2));
      hipsY += bounce * 0.12;
      lArmX = -2.45;
      lArmZ = -0.35;
      lForeX = -0.3;
      torsoRotX -= 0.1;
      headRotX -= 0.1;
    }

    // Energetic Walk / Sprint locomotion
    if (smoothSpeed > 0.04 && !p.airborne && smoothSlide < 0.25) {
      const freq = p.sprinting ? 14.2 : 9.8;
      walkPhase += dt * freq * Math.max(0.45, smoothSpeed);
      const s = Math.sin(walkPhase);
      const c = Math.cos(walkPhase);
      const amp = smoothSpeed * (p.sprinting ? 1.0 : 0.68);

      hipsX = s * 0.03 * smoothSpeed;
      hipsY = 0.93 + Math.abs(c) * 0.075 * smoothSpeed - smoothCrouch * 0.25;
      hipsRotY = -s * (p.sprinting ? 0.18 : 0.11) * smoothSpeed;
      torsoRotY = s * (p.sprinting ? 0.2 : 0.12) * smoothSpeed;
      torsoRotX += (p.sprinting ? 0.3 : 0.11) * smoothSpeed + Math.abs(c) * 0.03 * smoothSpeed;
      torsoRotZ = s * 0.06 * smoothSpeed;
      headRotX += (p.sprinting ? -0.22 : -0.07) * smoothSpeed;
      headRotY = -torsoRotY * 0.58;

      lLegX = s * amp;
      lShinX = Math.max(0.06, -c * 0.82 * smoothSpeed + 0.16);
      rLegX = -s * amp;
      rShinX = Math.max(0.06, c * 0.82 * smoothSpeed + 0.16);

      if (!hasWp) {
        lArmX = -s * amp * 0.88;
        lForeX = -0.3 - Math.abs(s) * 0.44 - (p.sprinting ? 0.36 : 0);
        rArmX = s * amp * 0.88;
        rForeX = -0.3 - Math.abs(s) * 0.44 - (p.sprinting ? 0.36 : 0);
      } else if (!p.aiming) {
        rArmX += s * 0.09 * smoothSpeed;
        lArmX += -s * 0.08 * smoothSpeed;
        rForeX += c * 0.06 * smoothSpeed;
      }
    } else if (smoothCrouch > 0.02) {
      hipsY = 0.93 - smoothCrouch * 0.27;
      torsoRotX += 0.24 * smoothCrouch;
      headRotX -= 0.18 * smoothCrouch;
      lLegX = -0.62 * smoothCrouch;
      lShinX = 1.1 * smoothCrouch;
      rLegX = -0.38 * smoothCrouch;
      rShinX = 0.92 * smoothCrouch;
    }

    // Power Slide
    if (smoothSlide > 0.02) {
      hipsY = THREE.MathUtils.lerp(hipsY, 0.42, smoothSlide);
      hipsRotX = THREE.MathUtils.lerp(hipsRotX, -0.58, smoothSlide);
      hipsRotY = THREE.MathUtils.lerp(hipsRotY, 0.28, smoothSlide);
      torsoRotX = THREE.MathUtils.lerp(torsoRotX, 0.32, smoothSlide);
      torsoRotY = THREE.MathUtils.lerp(torsoRotY, -0.25, smoothSlide);
      headRotX = THREE.MathUtils.lerp(headRotX, 0.24, smoothSlide);
      lLegX = THREE.MathUtils.lerp(lLegX, -0.95, smoothSlide);
      lShinX = THREE.MathUtils.lerp(lShinX, 0.12, smoothSlide);
      rLegX = THREE.MathUtils.lerp(rLegX, -0.15, smoothSlide);
      rShinX = THREE.MathUtils.lerp(rShinX, 1.55, smoothSlide);
      if (hasWp) {
        rArmX = THREE.MathUtils.lerp(rArmX, -0.95, smoothSlide);
        lArmX = THREE.MathUtils.lerp(lArmX, -1.02, smoothSlide);
      }
    }

    // Airborne / Jump
    if (p.airborne) {
      torsoRotX += 0.14;
      lLegX = -0.55;
      lShinX = 0.82;
      rLegX = 0.26;
      rShinX = 0.58;
      if (!hasWp) {
        lArmX = -1.25;
        rArmX = -1.25;
        lForeX = -0.45;
        rForeX = -0.45;
      }
    }

    // Expressive Emotes (0..7)
    if (p.emoteId !== undefined && p.emoteId >= 0 && p.emoteTime !== undefined && p.emoteDuration) {
      const u = Math.min(1, p.emoteTime / p.emoteDuration);
      const env = Math.min(1, Math.min(u, 1 - u) / 0.14);
      const w = env * env * (3 - 2 * env);
      const et = p.emoteTime;

      if (p.emoteId === 0) {
        rArmX = THREE.MathUtils.lerp(rArmX, -2.55, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, 0.34 + Math.sin(et * 12) * 0.35, w);
        rForeX = THREE.MathUtils.lerp(rForeX, -0.35 + Math.sin(et * 12) * 0.24, w);
        torsoRotZ = THREE.MathUtils.lerp(torsoRotZ, -0.06, w);
        headRotZ = THREE.MathUtils.lerp(headRotZ, Math.sin(et * 5) * 0.1, w);
      } else if (p.emoteId === 1) {
        rArmX = THREE.MathUtils.lerp(rArmX, -2.18, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, 0.56, w);
        rForeX = THREE.MathUtils.lerp(rForeX, -1.68, w);
        torsoRotX = THREE.MathUtils.lerp(torsoRotX, -0.06, w);
        headRotX = THREE.MathUtils.lerp(headRotX, -0.05, w);
      } else if (p.emoteId === 2) {
        const p2 = et * 9.5;
        hipsY += Math.abs(Math.sin(p2)) * 0.095 * w;
        hipsX += Math.sin(p2 * 0.5) * 0.06 * w;
        torsoRotZ = Math.sin(p2 * 0.5) * 0.24 * w;
        torsoRotY = -Math.sin(p2 * 0.5) * 0.28 * w;
        hipsRotY = Math.sin(p2 * 0.5) * 0.34 * w;
        lArmX = THREE.MathUtils.lerp(lArmX, -1.45 + Math.sin(p2) * 0.92, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -1.45 - Math.sin(p2) * 0.92, w);
        lArmZ = -0.58 * w;
        rArmZ = 0.58 * w;
        lLegX = Math.sin(p2) * 0.34 * w;
        rLegX = -Math.sin(p2) * 0.34 * w;
      } else if (p.emoteId === 3) {
        const hop = Math.abs(Math.sin(u * Math.PI * 3));
        hipsY += hop * 0.56 * w;
        lArmX = THREE.MathUtils.lerp(lArmX, -2.75 * hop, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -2.75 * hop, w);
        lShinX = 0.62 * hop * w;
        rShinX = 0.62 * hop * w;
      } else if (p.emoteId === 4) {
        hipsRotY = u * Math.PI * 2;
        hipsY += Math.sin(u * Math.PI) * 0.18;
        lArmZ = -1.45 * w;
        rArmZ = 1.45 * w;
        torsoRotX = 0.08 * w;
      } else if (p.emoteId === 5) {
        lArmX = THREE.MathUtils.lerp(lArmX, -1.45, w);
        lArmZ = THREE.MathUtils.lerp(lArmZ, -1.25, w);
        lForeX = THREE.MathUtils.lerp(lForeX, -1.9 + Math.sin(et * 8) * 0.2, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -1.45, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, 1.25, w);
        rForeX = THREE.MathUtils.lerp(rForeX, -1.9 + Math.sin(et * 8) * 0.2, w);
        torsoRotX = -0.1 * w;
      } else if (p.emoteId === 6) {
        const clap = 0.5 + 0.5 * Math.cos(et * 14);
        lArmX = THREE.MathUtils.lerp(lArmX, -1.25, w);
        rArmX = THREE.MathUtils.lerp(rArmX, -1.25, w);
        lArmZ = THREE.MathUtils.lerp(lArmZ, 0.26 - clap * 0.36, w);
        rArmZ = THREE.MathUtils.lerp(rArmZ, -0.26 + clap * 0.36, w);
        lForeX = -0.7;
        rForeX = -0.7;
      } else if (p.emoteId === 7) {
        hipsY = THREE.MathUtils.lerp(hipsY, 0.52, w);
        torsoRotX = THREE.MathUtils.lerp(torsoRotX, 0.32, w);
        lLegX = THREE.MathUtils.lerp(lLegX, -1.06, w);
        lShinX = THREE.MathUtils.lerp(lShinX, 1.66, w);
        rLegX = THREE.MathUtils.lerp(rLegX, -1.06, w);
        rShinX = THREE.MathUtils.lerp(rShinX, 1.66, w);
      }
      if (hasWp && currentWeaponMesh) {
        currentWeaponMesh.visible = w < 0.22;
      }
    } else if (currentWeaponMesh) {
      currentWeaponMesh.visible = true;
    }

    // Prone tactical crawl
    if (smoothProne > 0.02) {
      const crawl = smoothSpeed > 0.05 ? Math.sin(t * 7.8) : 0;
      hipsY = THREE.MathUtils.lerp(hipsY, 0.22, smoothProne);
      hipsRotX = THREE.MathUtils.lerp(hipsRotX, 1.38, smoothProne);
      torsoRotX = THREE.MathUtils.lerp(torsoRotX, -0.18, smoothProne);
      headRotX = THREE.MathUtils.lerp(headRotX, -1.05, smoothProne);
      lArmX = THREE.MathUtils.lerp(lArmX, -1.45 + crawl * 0.26, smoothProne);
      rArmX = THREE.MathUtils.lerp(rArmX, -1.45 - crawl * 0.26, smoothProne);
      lLegX = THREE.MathUtils.lerp(lLegX, 0.08 + crawl * 0.16, smoothProne);
      rLegX = THREE.MathUtils.lerp(rLegX, 0.08 - crawl * 0.16, smoothProne);
      lShinX = THREE.MathUtils.lerp(lShinX, 0.15, smoothProne);
      rShinX = THREE.MathUtils.lerp(rShinX, 0.15, smoothProne);
    }

    hips.position.x = damp(hips.position.x, hipsX, 12, dt);
    hips.position.y = damp(hips.position.y, hipsY, 15, dt);
    hips.rotation.x = damp(hips.rotation.x, hipsRotX, 13, dt);
    hips.rotation.y = damp(hips.rotation.y, hipsRotY, 14, dt);

    torso.rotation.x = damp(torso.rotation.x, torsoRotX, 13, dt);
    torso.rotation.y = damp(torso.rotation.y, torsoRotY, 13, dt);
    torso.rotation.z = damp(torso.rotation.z, torsoRotZ, 12, dt);

    head.rotation.x = damp(head.rotation.x, headRotX, 11, dt);
    head.rotation.y = damp(head.rotation.y, headRotY, 10, dt);
    head.rotation.z = damp(head.rotation.z, headRotZ, 10, dt);

    leftA.arm.rotation.x = damp(leftA.arm.rotation.x, lArmX, 15, dt);
    leftA.arm.rotation.z = damp(leftA.arm.rotation.z, lArmZ, 14, dt);
    leftA.forearm.rotation.x = damp(leftA.forearm.rotation.x, lForeX, 15, dt);

    rightA.arm.rotation.x = damp(rightA.arm.rotation.x, rArmX, 15, dt);
    rightA.arm.rotation.z = damp(rightA.arm.rotation.z, rArmZ, 14, dt);
    rightA.forearm.rotation.x = damp(rightA.forearm.rotation.x, rForeX, 15, dt);

    leftL.leg.rotation.x = damp(leftL.leg.rotation.x, lLegX, 15, dt);
    leftL.shin.rotation.x = damp(leftL.shin.rotation.x, lShinX, 15, dt);
    rightL.leg.rotation.x = damp(rightL.leg.rotation.x, rLegX, 15, dt);
    rightL.shin.rotation.x = damp(rightL.shin.rotation.x, rShinX, 15, dt);

    // Secondary cloth & wing physics sway
    const wind = 0.08 + smoothSpeed * 0.62 + smoothSlide * 0.5 + (p.airborne ? 0.4 : 0);
    if (activeScarfStyle === 'scarf' || activeScarfStyle === 'cape') {
      scarfTail.rotation.x = damp(
        scarfTail.rotation.x,
        wind + Math.sin(t * (3.8 + smoothSpeed * 4.5)) * (0.08 + smoothSpeed * 0.1),
        10,
        dt,
      );
      scarfTail.rotation.z = damp(scarfTail.rotation.z, Math.sin(t * 2.6) * 0.11 + torsoRotZ * 1.4, 9, dt);
      if (activeScarfStyle === 'cape') {
        capeLowerPivot.rotation.x = damp(
          capeLowerPivot.rotation.x,
          0.09 + smoothSpeed * 0.3 + Math.sin(t * 5.2 - 0.8) * 0.11,
          8,
          dt,
        );
      }
    }
    if (activeOutfitStyle === 'trench') {
      trenchTailBack.rotation.x = damp(
        trenchTailBack.rotation.x,
        0.04 + smoothSpeed * 0.44 + smoothSlide * 0.25 + Math.sin(t * 3.2) * 0.04,
        10,
        dt,
      );
    }
    if (activeBackpackStyle === 'wings') {
      const flap = Math.sin(t * 3.2) * 0.065 + smoothSpeed * 0.18 + (p.airborne ? 0.28 : 0);
      wingLeftPivot.rotation.y = damp(wingLeftPivot.rotation.y, flap, 10, dt);
      wingRightPivot.rotation.y = damp(wingRightPivot.rotation.y, -flap, 10, dt);
    }
    // Dynamic flowing ponytail / twin-tails secondary motion
    if (activeHairStyle === 'ponytail') {
      ponytailPivot.rotation.x = damp(
        ponytailPivot.rotation.x,
        smoothSpeed * 0.55 + Math.sin(t * (2.6 + smoothSpeed * 5.0)) * (0.09 + smoothSpeed * 0.1),
        10,
        dt,
      );
      ponytailPivot.rotation.z = damp(ponytailPivot.rotation.z, Math.sin(t * 1.9) * 0.12 + torsoRotZ * 1.6, 8, dt);
    } else if (activeHairStyle === 'twintails') {
      const swayT = Math.sin(t * (2.8 + smoothSpeed * 4.5)) * (0.1 + smoothSpeed * 0.14);
      twinLeftPivot.rotation.x = damp(twinLeftPivot.rotation.x, smoothSpeed * 0.45 + swayT * 0.5, 10, dt);
      twinRightPivot.rotation.x = damp(twinRightPivot.rotation.x, smoothSpeed * 0.45 - swayT * 0.5, 10, dt);
      twinLeftPivot.rotation.z = damp(twinLeftPivot.rotation.z, -0.08 - smoothSpeed * 0.22 + swayT * 0.6, 9, dt);
      twinRightPivot.rotation.z = damp(twinRightPivot.rotation.z, 0.08 + smoothSpeed * 0.22 + swayT * 0.6, 9, dt);
    }

    weaponMount.position.set(wpPosX, wpPosY, wpPosZ);
    weaponMount.rotation.set(wpRotX, wpRotY, wpRotZ);
  };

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
    disposeSafe(root);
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
