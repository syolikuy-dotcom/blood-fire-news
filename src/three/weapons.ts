import * as THREE from 'three';
import { WEAPONS, WEAPON_SKINS } from '../data/catalog';
import type { WeaponId, WeaponSkinId } from '../types/game';

// Shared geometry cache so 20 bots + floating weapon loot share identical GPU buffers
const _wpGeoCache = new Map<string, THREE.BufferGeometry>();
function wpGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = _wpGeoCache.get(key) as T | undefined;
  if (!g) {
    g = make();
    g.userData.shared = true;
    _wpGeoCache.set(key, g);
  }
  return g;
}

function makeRoundedBarGeo(w: number, h: number, d: number, bevel = 0.008): THREE.ExtrudeGeometry {
  const key = `rbar:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${bevel.toFixed(3)}`;
  return wpGeo(key, () => {
    const s = new THREE.Shape();
    const r = Math.min(bevel * 1.4, w * 0.25, h * 0.25);
    const hw = w / 2;
    const hh = h / 2;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: Math.max(0.01, d - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: Math.min(bevel * 0.55, w * 0.14),
      bevelSegments: 2,
    });
    g.center();
    return g;
  });
}

function makeCurvedMagGeo(): THREE.ExtrudeGeometry {
  return wpGeo('curvmag:ak', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.032, 0.02);
    s.lineTo(0.038, 0.02);
    s.quadraticCurveTo(0.068, -0.09, 0.11, -0.18);
    s.lineTo(0.052, -0.2);
    s.quadraticCurveTo(0.012, -0.1, -0.032, 0.02);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.018);
    g.rotateY(Math.PI / 2);
    return g;
  });
}

function makeErgonomicStockGeo(len = 0.25, hRear = 0.12): THREE.ExtrudeGeometry {
  const key = `stock:${len.toFixed(2)}:${hRear.toFixed(2)}`;
  return wpGeo(key, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.04);
    s.lineTo(len, 0.03);
    s.lineTo(len, -hRear * 0.42);
    s.quadraticCurveTo(len * 0.5, -hRear * 0.15, 0, -hRear * 0.9);
    s.lineTo(0, 0.04);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    g.translate(-len / 2, 0, -0.021);
    g.rotateY(Math.PI / 2);
    return g;
  });
}

/**
 * Builds a sleek, beveled, non-boxy composite 3D weapon oriented along +Z (muzzle at +Z).
 * Uses shared cached geometries so equipping across many bots has zero buffer bloat.
 */
export function buildWeaponMesh(weaponId: WeaponId, skinId: WeaponSkinId = 0): THREE.Group {
  const group = new THREE.Group();
  const def = WEAPONS[weaponId];
  const skin = WEAPON_SKINS[skinId] || WEAPON_SKINS[0];

  const metalColor = skinId === 0 ? def.defaultColors.metal : skin.metal;
  const bodyColor = skinId === 0 ? def.defaultColors.wood : skin.wood;
  const accentColor = skinId === 0 ? def.defaultColors.accent : skin.accent;

  const metalMat = new THREE.MeshStandardMaterial({
    color: metalColor,
    metalness: Math.max(0.45, skin.metalness),
    roughness: Math.min(0.42, skin.roughness),
    emissive: skin.emissive ? new THREE.Color(skin.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: skin.emissive ? 0.42 : 0,
  });

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: skinId === 0 ? 0.25 : skin.metalness * 0.85,
    roughness: skinId === 0 ? 0.52 : skin.roughness + 0.08,
    emissive: skin.emissive ? new THREE.Color(skin.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: skin.emissive ? 0.52 : 0,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: skinId === 0 ? 0.62 : 0.92,
    roughness: skinId === 0 ? 0.28 : 0.16,
    emissive: new THREE.Color(skinId > 0 ? accentColor : '#22d3ee'),
    emissiveIntensity: skinId >= 2 ? 0.65 : skinId === 1 ? 0.35 : 0.12,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: '#1e2532',
    metalness: 0.72,
    roughness: 0.3,
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    metalness: 0.1,
    roughness: 0.05,
    clearcoat: 1,
    emissive: '#0ea5e9',
    emissiveIntensity: 0.85,
  });

  const addPart = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    group.add(m);
    return m;
  };

  const addBev = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rx = 0) =>
    addPart(makeRoundedBarGeo(w, h, d), mat, x, y, z, rx);

  const addCyl = (rt: number, rb: number, len: number, x: number, y: number, z: number, mat: THREE.Material, rotX = Math.PI / 2) =>
    addPart(
      wpGeo(`cyl:${rt.toFixed(3)}:${rb.toFixed(3)}:${len.toFixed(3)}`, () => new THREE.CylinderGeometry(rt, rb, len, 12)),
      mat,
      x,
      y,
      z,
      rotX,
    );

  const addHoloRing = (r: number, tube: number, x: number, y: number, z: number, mat: THREE.Material) =>
    addPart(wpGeo(`ring:${r.toFixed(3)}:${tube.toFixed(3)}`, () => new THREE.TorusGeometry(r, tube, 6, 16)), mat, x, y, z);

  const addGrip = (x: number, y: number, z: number, mat: THREE.Material, rx = 0.28) =>
    addPart(wpGeo('wp:grip', () => new THREE.CapsuleGeometry(0.024, 0.095, 3, 8)), mat, x, y, z, rx);

  let muzzleZ = 0.68;

  if (weaponId === 'm4a1' || weaponId === 'scar') {
    const isScar = weaponId === 'scar';
    addPart(makeErgonomicStockGeo(0.24, 0.12), bodyMat, 0, 0.015, -0.34);
    addBev(0.056, 0.14, 0.032, 0, -0.01, -0.46, darkMat);
    addBev(0.068, 0.098, 0.34, 0, 0.032, -0.04, metalMat);
    addBev(0.072, 0.024, 0.36, 0, 0.088, -0.02, accentMat);
    // Holographic sight housing + glowing ring lens
    addHoloRing(0.026, 0.006, 0, 0.128, -0.01, darkMat);
    addCyl(0.021, 0.021, 0.012, 0, 0.128, -0.008, lensMat);
    addBev(0.048, 0.02, 0.08, 0, 0.104, -0.01, darkMat);
    // Sculpted vented handguard
    addBev(isScar ? 0.076 : 0.064, isScar ? 0.086 : 0.074, 0.29, 0, 0.032, 0.26, bodyMat);
    addCyl(0.008, 0.008, 0.22, -0.039, 0.032, 0.26, accentMat);
    addCyl(0.008, 0.008, 0.22, 0.039, 0.032, 0.26, accentMat);
    // Fluted barrel + ported muzzle brake
    addCyl(0.015, 0.017, 0.35, 0, 0.036, 0.5, darkMat);
    addCyl(0.024, 0.021, 0.095, 0, 0.036, 0.67, accentMat);
    addHoloRing(0.024, 0.005, 0, 0.036, 0.65, metalMat);
    // Grips & curved mag
    addGrip(0, -0.072, -0.14, bodyMat, 0.3);
    addGrip(0, -0.052, 0.25, darkMat, -0.08);
    addPart(makeCurvedMagGeo(), bodyMat, 0, -0.01, 0.04);
    muzzleZ = 0.72;
  } else if (weaponId === 'ak47') {
    addPart(makeErgonomicStockGeo(0.28, 0.12), bodyMat, 0, 0.0, -0.35);
    addBev(0.054, 0.132, 0.028, 0, -0.025, -0.49, darkMat);
    addBev(0.066, 0.096, 0.36, 0, 0.028, -0.04, metalMat);
    addBev(0.056, 0.022, 0.34, 0, 0.082, -0.04, accentMat);
    addBev(0.062, 0.076, 0.26, 0, 0.026, 0.25, bodyMat);
    addCyl(0.016, 0.016, 0.24, 0, 0.076, 0.27, metalMat);
    addCyl(0.015, 0.017, 0.38, 0, 0.036, 0.52, darkMat);
    addPart(wpGeo('ak:fsight', () => new THREE.ConeGeometry(0.018, 0.06, 4)), darkMat, 0, 0.072, 0.63);
    addCyl(0.022, 0.018, 0.06, 0, 0.036, 0.71, accentMat);
    addGrip(0, -0.072, -0.15, bodyMat, 0.32);
    // Iconic smooth curved AK-47 magazine
    addPart(makeCurvedMagGeo(), accentMat, 0, -0.005, 0.03);
    muzzleZ = 0.74;
  } else if (weaponId === 'mp40') {
    addCyl(0.009, 0.009, 0.25, -0.018, 0.01, -0.25, darkMat);
    addCyl(0.009, 0.009, 0.25, 0.018, 0.01, -0.25, darkMat);
    addBev(0.052, 0.096, 0.024, 0, -0.008, -0.37, accentMat);
    addCyl(0.038, 0.036, 0.38, 0, 0.035, 0.02, metalMat);
    addBev(0.062, 0.052, 0.22, 0, 0.002, -0.02, bodyMat);
    addCyl(0.016, 0.016, 0.24, 0, 0.038, 0.3, darkMat);
    addCyl(0.024, 0.022, 0.06, 0, 0.038, 0.43, accentMat);
    addGrip(0, -0.068, -0.09, bodyMat, 0.22);
    addBev(0.036, 0.22, 0.052, 0, -0.115, 0.12, darkMat);
    addBev(0.04, 0.026, 0.058, 0, -0.215, 0.12, accentMat);
    addHoloRing(0.042, 0.006, 0, 0.035, 0.16, accentMat);
    muzzleZ = 0.46;
  } else if (weaponId === 'awm') {
    addPart(makeErgonomicStockGeo(0.35, 0.14), bodyMat, 0, 0.01, -0.38);
    addBev(0.064, 0.145, 0.032, 0, 0.0, -0.56, darkMat);
    addBev(0.072, 0.098, 0.42, 0, 0.035, 0.0, metalMat);
    // Glowing sniper energy rail
    addCyl(0.009, 0.009, 0.34, -0.038, 0.042, 0.08, accentMat);
    addCyl(0.009, 0.009, 0.34, 0.038, 0.042, 0.08, accentMat);
    // Multi-stage long-range optical scope
    addCyl(0.025, 0.025, 0.3, 0, 0.145, 0.02, darkMat);
    addCyl(0.04, 0.027, 0.1, 0, 0.145, 0.19, darkMat);
    addCyl(0.032, 0.025, 0.065, 0, 0.145, -0.14, darkMat);
    addCyl(0.035, 0.035, 0.012, 0, 0.145, 0.242, lensMat);
    addHoloRing(0.041, 0.006, 0, 0.145, 0.236, accentMat);
    // Heavy fluted barrel & chamfered brake
    addCyl(0.018, 0.022, 0.62, 0, 0.042, 0.5, darkMat);
    addBev(0.048, 0.048, 0.11, 0, 0.042, 0.84, accentMat);
    addGrip(0, -0.07, -0.14, bodyMat, 0.22);
    addBev(0.048, 0.11, 0.092, 0, -0.06, 0.04, darkMat);
    // Bipod legs
    addCyl(0.008, 0.008, 0.24, -0.03, -0.022, 0.38, metalMat, Math.PI / 2 - 0.1);
    addCyl(0.008, 0.008, 0.24, 0.03, -0.022, 0.38, metalMat, Math.PI / 2 - 0.1);
    muzzleZ = 0.9;
  } else if (weaponId === 'groza') {
    addBev(0.068, 0.112, 0.44, 0, 0.02, -0.08, metalMat);
    addBev(0.072, 0.026, 0.36, 0, 0.082, -0.02, accentMat);
    addBev(0.056, 0.125, 0.032, 0, 0.01, -0.31, darkMat);
    addHoloRing(0.026, 0.006, 0, 0.132, 0.08, darkMat);
    addCyl(0.022, 0.022, 0.012, 0, 0.132, 0.08, lensMat);
    addBev(0.06, 0.076, 0.19, 0, 0.02, 0.21, bodyMat);
    addGrip(0, -0.062, 0.14, bodyMat, 0.26);
    addGrip(0, -0.05, 0.27, darkMat, -0.08);
    addPart(makeCurvedMagGeo(), accentMat, 0, -0.01, -0.18);
    addCyl(0.017, 0.018, 0.18, 0, 0.04, 0.36, darkMat);
    addCyl(0.028, 0.028, 0.22, 0, 0.04, 0.54, accentMat);
    muzzleZ = 0.65;
  } else if (weaponId === 'p90') {
    addBev(0.066, 0.12, 0.42, 0, 0.012, -0.06, metalMat);
    addBev(0.068, 0.028, 0.34, 0, 0.082, 0.02, bodyMat);
    // Translucent top-mounted horizontal energy magazine
    addCyl(0.024, 0.024, 0.29, 0, 0.098, -0.05, accentMat);
    addGrip(0, -0.05, 0.1, darkMat, 0.24);
    addHoloRing(0.022, 0.006, 0, 0.134, 0.14, darkMat);
    addCyl(0.018, 0.018, 0.012, 0, 0.134, 0.14, lensMat);
    addCyl(0.017, 0.017, 0.14, 0, 0.04, 0.28, accentMat);
    muzzleZ = 0.37;
  } else if (weaponId === 'kar98k') {
    addPart(makeErgonomicStockGeo(0.36, 0.11), bodyMat, 0, 0.0, -0.34);
    addBev(0.054, 0.128, 0.028, 0, -0.025, -0.52, darkMat);
    addBev(0.056, 0.066, 0.56, 0, 0.016, 0.12, bodyMat);
    addCyl(0.024, 0.024, 0.32, 0, 0.052, -0.04, metalMat);
    addPart(wpGeo('kar:boltKnob', () => new THREE.SphereGeometry(0.016, 8, 6)), accentMat, 0.056, 0.05, -0.08);
    addCyl(0.02, 0.02, 0.24, 0, 0.122, -0.02, darkMat);
    addCyl(0.028, 0.021, 0.075, 0, 0.122, 0.11, darkMat);
    addCyl(0.026, 0.026, 0.01, 0, 0.122, 0.148, lensMat);
    addCyl(0.014, 0.016, 0.58, 0, 0.048, 0.48, darkMat);
    muzzleZ = 0.8;
  } else if (weaponId === 'famas') {
    // Sleek bullpup FAMAS with iconic raised carry handle & cyan rail
    addBev(0.068, 0.114, 0.46, 0, 0.022, -0.05, metalMat);
    addBev(0.052, 0.128, 0.032, 0, 0.012, -0.3, darkMat);
    // Raised carry handle arch
    addBev(0.044, 0.022, 0.34, 0, 0.132, 0.02, accentMat);
    addBev(0.04, 0.054, 0.036, 0, 0.102, -0.11, darkMat);
    addBev(0.04, 0.054, 0.036, 0, 0.102, 0.15, darkMat);
    addCyl(0.02, 0.02, 0.012, 0, 0.152, 0.04, lensMat);
    addGrip(0, -0.062, 0.11, bodyMat, 0.24);
    addPart(makeCurvedMagGeo(), accentMat, 0, -0.012, -0.16);
    addCyl(0.015, 0.017, 0.3, 0, 0.04, 0.33, darkMat);
    addCyl(0.022, 0.02, 0.08, 0, 0.04, 0.49, accentMat);
    // Folded side bipod accent rails
    addCyl(0.008, 0.008, 0.22, -0.042, 0.01, 0.18, metalMat);
    addCyl(0.008, 0.008, 0.22, 0.042, 0.01, 0.18, metalMat);
    muzzleZ = 0.54;
  } else if (weaponId === 'm1014') {
    // Semi-auto tactical shotgun with heavy dual tube & red shell rack
    addPart(makeErgonomicStockGeo(0.29, 0.13), bodyMat, 0, 0.008, -0.32);
    addBev(0.06, 0.134, 0.03, 0, -0.026, -0.47, darkMat);
    addBev(0.072, 0.098, 0.34, 0, 0.032, -0.01, metalMat);
    // Red tactical side shell rack
    addBev(0.086, 0.038, 0.15, 0, 0.036, -0.04, accentMat);
    addGrip(0, -0.066, -0.14, bodyMat, 0.28);
    // Wide vented forend
    addBev(0.07, 0.074, 0.26, 0, 0.016, 0.29, bodyMat);
    addCyl(0.024, 0.024, 0.56, 0, 0.056, 0.41, darkMat);
    addCyl(0.02, 0.02, 0.5, 0, 0.012, 0.38, metalMat);
    addHoloRing(0.024, 0.006, 0, 0.094, 0.12, accentMat);
    muzzleZ = 0.7;
  } else if (weaponId === 'deagle') {
    addBev(0.048, 0.068, 0.28, 0, 0.048, 0.05, accentMat);
    addBev(0.044, 0.026, 0.26, 0, 0.015, 0.06, metalMat);
    addCyl(0.018, 0.018, 0.09, 0, 0.05, 0.21, darkMat);
    addGrip(0, -0.058, -0.05, darkMat, 0.24);
    addHoloRing(0.024, 0.005, 0, -0.01, 0.025, metalMat);
    muzzleZ = 0.27;
  } else {
    // M1887 lever-action shotgun
    addPart(makeErgonomicStockGeo(0.28, 0.12), bodyMat, 0, 0.0, -0.32);
    addBev(0.06, 0.132, 0.026, 0, -0.03, -0.46, darkMat);
    addBev(0.07, 0.096, 0.27, 0, 0.032, -0.02, accentMat);
    addHoloRing(0.046, 0.008, 0, -0.062, -0.08, metalMat).rotation.y = Math.PI / 2;
    addCyl(0.023, 0.023, 0.56, 0, 0.052, 0.38, darkMat);
    addCyl(0.019, 0.019, 0.48, 0, 0.01, 0.34, metalMat);
    addBev(0.064, 0.068, 0.21, 0, 0.015, 0.24, bodyMat);
    muzzleZ = 0.67;
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, weaponId === 'mp40' ? 0.038 : weaponId === 'deagle' ? 0.05 : 0.04, muzzleZ);
  muzzle.name = 'muzzle';
  group.add(muzzle);

  return group;
}
