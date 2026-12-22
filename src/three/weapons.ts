import * as THREE from 'three';
import { WEAPONS, WEAPON_SKINS } from '../data/catalog';
import type { WeaponId, WeaponSkinId } from '../types/game';

/**
 * Builds a high-detail composite procedural 3D weapon oriented along +Z (muzzle at +Z).
 * Pivot sits at the rear trigger grip area for natural hand mounting.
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
    metalness: skin.metalness,
    roughness: skin.roughness,
    emissive: skin.emissive ? new THREE.Color(skin.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: skin.emissive ? 0.45 : 0,
  });

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: skinId === 0 ? 0.25 : skin.metalness * 0.85,
    roughness: skinId === 0 ? 0.62 : skin.roughness + 0.08,
    emissive: skin.emissive ? new THREE.Color(skin.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: skin.emissive ? 0.65 : 0,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: skinId === 0 ? 0.55 : 0.9,
    roughness: skinId === 0 ? 0.35 : 0.18,
    emissive: skinId > 0 ? new THREE.Color(accentColor) : new THREE.Color(0x000000),
    emissiveIntensity: skinId >= 2 ? 0.5 : skinId === 1 ? 0.2 : 0,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: '#14161b',
    metalness: 0.72,
    roughness: 0.35,
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#1b9ae8',
    metalness: 0.1,
    roughness: 0.05,
    clearcoat: 1,
    emissive: '#0c5ea8',
    emissiveIntensity: 0.45,
  });

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    m.castShadow = true;
    group.add(m);
    return m;
  };

  const addCyl = (rt: number, rb: number, len: number, x: number, y: number, z: number, mat: THREE.Material, rotX = Math.PI / 2) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, 12), mat);
    m.position.set(x, y, z);
    m.rotation.x = rotX;
    m.castShadow = true;
    group.add(m);
    return m;
  };

  let muzzleZ = 0.65;

  if (weaponId === 'm4a1' || weaponId === 'scar') {
    const isScar = weaponId === 'scar';
    // Buttstock
    addBox(0.055, 0.12, 0.24, 0, 0.0, -0.34, bodyMat);
    addBox(0.06, 0.145, 0.03, 0, -0.01, -0.46, darkMat);
    addBox(0.038, 0.025, 0.14, 0, 0.065, -0.32, accentMat);
    // Receiver
    addBox(0.068, 0.1, 0.34, 0, 0.03, -0.04, metalMat);
    addBox(0.072, 0.022, 0.36, 0, 0.088, -0.02, accentMat);
    // Carry rail / holographic optic
    addBox(0.048, 0.05, 0.11, 0, 0.12, -0.04, darkMat);
    addBox(0.042, 0.034, 0.015, 0, 0.124, 0.015, lensMat);
    // Handguard
    addBox(isScar ? 0.076 : 0.062, isScar ? 0.088 : 0.076, 0.28, 0, 0.03, 0.26, bodyMat);
    addBox(0.068, 0.014, 0.24, 0, 0.074, 0.26, accentMat);
    // Side vents / rails
    addBox(0.082, 0.018, 0.18, 0, 0.03, 0.25, accentMat);
    // Barrel & suppressor/muzzle
    addCyl(0.014, 0.015, 0.34, 0, 0.036, 0.5, darkMat);
    addCyl(0.022, 0.02, 0.09, 0, 0.036, 0.67, metalMat);
    // Front sight
    addBox(0.018, 0.055, 0.03, 0, 0.072, 0.44, darkMat);
    // Pistol grip
    addBox(0.042, 0.13, 0.06, 0, -0.07, -0.14, bodyMat, 0.28);
    // Foregrip
    addBox(0.035, 0.09, 0.042, 0, -0.055, 0.26, darkMat);
    // Magazine
    addBox(0.044, 0.17, 0.085, 0, -0.095, 0.04, bodyMat, -0.18);
    addBox(0.048, 0.018, 0.088, 0, -0.165, 0.055, accentMat, -0.18);
    muzzleZ = 0.72;
  } else if (weaponId === 'ak47') {
    // Wood/themed buttstock
    addBox(0.052, 0.125, 0.28, 0, -0.01, -0.35, bodyMat, 0.1);
    addBox(0.056, 0.135, 0.025, 0, -0.025, -0.49, darkMat, 0.1);
    // Receiver
    addBox(0.068, 0.095, 0.36, 0, 0.028, -0.04, metalMat);
    addBox(0.058, 0.02, 0.32, 0, 0.082, -0.04, accentMat);
    // Handguard
    addBox(0.062, 0.078, 0.26, 0, 0.026, 0.25, bodyMat);
    // Gas tube
    addCyl(0.015, 0.015, 0.24, 0, 0.078, 0.27, metalMat);
    // Barrel
    addCyl(0.014, 0.016, 0.36, 0, 0.036, 0.52, darkMat);
    // Front sight triangle
    addBox(0.018, 0.06, 0.032, 0, 0.07, 0.62, darkMat);
    addBox(0.024, 0.032, 0.055, 0, 0.036, 0.7, accentMat);
    // Grip
    addBox(0.042, 0.13, 0.058, 0, -0.068, -0.15, bodyMat, 0.32);
    // Iconic curved magazine (2 segments)
    addBox(0.044, 0.12, 0.078, 0, -0.065, 0.05, bodyMat, -0.22);
    addBox(0.044, 0.12, 0.074, 0, -0.145, 0.1, accentMat, -0.52);
    muzzleZ = 0.74;
  } else if (weaponId === 'mp40') {
    // Wire folding stock
    addCyl(0.008, 0.008, 0.24, -0.016, 0.01, -0.25, darkMat);
    addCyl(0.008, 0.008, 0.24, 0.016, 0.01, -0.25, darkMat);
    addBox(0.052, 0.095, 0.022, 0, -0.008, -0.37, accentMat);
    // Compact receiver
    addCyl(0.036, 0.036, 0.36, 0, 0.035, 0.02, metalMat);
    addBox(0.064, 0.056, 0.22, 0, 0.0, -0.02, bodyMat);
    // Barrel
    addCyl(0.015, 0.015, 0.24, 0, 0.038, 0.3, darkMat);
    addCyl(0.022, 0.022, 0.05, 0, 0.038, 0.42, accentMat);
    // Grip
    addBox(0.04, 0.12, 0.055, 0, -0.068, -0.09, bodyMat, 0.22);
    // Vertical stick magazine
    addBox(0.036, 0.22, 0.052, 0, -0.12, 0.12, darkMat);
    addBox(0.04, 0.025, 0.056, 0, -0.215, 0.12, accentMat);
    // Accent stripe
    addBox(0.074, 0.018, 0.18, 0, 0.035, 0.04, accentMat);
    muzzleZ = 0.46;
  } else if (weaponId === 'awm') {
    // Thumbhole sniper stock
    addBox(0.062, 0.125, 0.36, 0, 0.0, -0.38, bodyMat);
    addBox(0.066, 0.145, 0.03, 0, 0.0, -0.56, darkMat);
    addBox(0.046, 0.035, 0.16, 0, 0.075, -0.36, accentMat);
    // Heavy receiver
    addBox(0.072, 0.095, 0.4, 0, 0.035, 0.0, metalMat);
    addBox(0.076, 0.024, 0.3, 0, 0.04, 0.08, accentMat);
    // Big long-range scope
    addCyl(0.024, 0.024, 0.28, 0, 0.145, 0.02, darkMat);
    addCyl(0.036, 0.026, 0.09, 0, 0.145, 0.18, darkMat);
    addCyl(0.03, 0.024, 0.06, 0, 0.145, -0.14, darkMat);
    addCyl(0.031, 0.031, 0.012, 0, 0.145, 0.222, lensMat);
    addBox(0.024, 0.05, 0.024, 0, 0.105, -0.04, metalMat);
    addBox(0.024, 0.05, 0.024, 0, 0.105, 0.08, metalMat);
    // Long fluted barrel & muzzle brake
    addCyl(0.018, 0.02, 0.62, 0, 0.042, 0.5, darkMat);
    addBox(0.048, 0.048, 0.1, 0, 0.042, 0.84, accentMat);
    // Grip & magazine
    addBox(0.044, 0.13, 0.06, 0, -0.07, -0.14, bodyMat, 0.22);
    addBox(0.048, 0.1, 0.095, 0, -0.06, 0.04, darkMat);
    // Folded bipod under barrel
    addCyl(0.008, 0.008, 0.22, -0.028, -0.02, 0.36, metalMat, Math.PI / 2 - 0.1);
    addCyl(0.008, 0.008, 0.22, 0.028, -0.02, 0.36, metalMat, Math.PI / 2 - 0.1);
    muzzleZ = 0.9;
  } else if (weaponId === 'groza') {
    // Bullpup compact assault rifle with heavy integrated suppressor feel
    addBox(0.068, 0.115, 0.44, 0, 0.02, -0.08, metalMat);
    addBox(0.072, 0.024, 0.36, 0, 0.082, -0.02, accentMat);
    addBox(0.056, 0.12, 0.03, 0, 0.01, -0.31, darkMat);
    // Carry handle / optic mount
    addBox(0.034, 0.055, 0.24, 0, 0.122, 0.0, darkMat);
    addBox(0.036, 0.032, 0.018, 0, 0.135, 0.09, lensMat);
    // Forward grip & handguard
    addBox(0.06, 0.078, 0.18, 0, 0.02, 0.21, bodyMat);
    addBox(0.038, 0.11, 0.05, 0, -0.06, 0.14, bodyMat, 0.25);
    addBox(0.032, 0.085, 0.04, 0, -0.05, 0.26, darkMat);
    // Rear bullpup magazine
    addBox(0.044, 0.175, 0.08, 0, -0.09, -0.17, accentMat, -0.22);
    // Barrel & thick suppressor
    addCyl(0.016, 0.017, 0.18, 0, 0.04, 0.36, darkMat);
    addCyl(0.026, 0.026, 0.2, 0, 0.04, 0.54, metalMat);
    muzzleZ = 0.65;
  } else if (weaponId === 'p90') {
    // Sleek futuristic bullpup SMG with top horizontal magazine
    addBox(0.066, 0.125, 0.42, 0, 0.01, -0.06, metalMat);
    addBox(0.068, 0.026, 0.34, 0, 0.082, 0.02, bodyMat);
    // Translucent top-mounted horizontal mag
    addBox(0.052, 0.034, 0.28, 0, 0.098, -0.06, accentMat);
    // Integrated thumbhole grip & nose shroud
    addBox(0.048, 0.12, 0.1, 0, -0.05, 0.1, darkMat, 0.22);
    addBox(0.058, 0.09, 0.1, 0, -0.03, 0.22, darkMat);
    // Top reflex sight
    addBox(0.034, 0.042, 0.08, 0, 0.128, 0.12, darkMat);
    addBox(0.03, 0.024, 0.014, 0, 0.132, 0.16, lensMat);
    // Compact stub barrel
    addCyl(0.016, 0.016, 0.14, 0, 0.04, 0.28, accentMat);
    muzzleZ = 0.37;
  } else if (weaponId === 'kar98k') {
    // Classic wooden-body bolt-action sniper rifle
    addBox(0.052, 0.11, 0.38, 0, -0.012, -0.34, bodyMat, 0.08);
    addBox(0.056, 0.128, 0.026, 0, -0.028, -0.52, darkMat, 0.08);
    addBox(0.058, 0.068, 0.56, 0, 0.016, 0.12, bodyMat);
    // Steel receiver & bolt handle
    addCyl(0.022, 0.022, 0.32, 0, 0.052, -0.04, metalMat);
    addBox(0.06, 0.014, 0.018, 0.035, 0.05, -0.08, accentMat);
    // Classic 4x scope
    addCyl(0.019, 0.019, 0.24, 0, 0.122, -0.02, darkMat);
    addCyl(0.026, 0.02, 0.07, 0, 0.122, 0.11, darkMat);
    addCyl(0.024, 0.024, 0.01, 0, 0.122, 0.146, lensMat);
    // Long barrel
    addCyl(0.013, 0.015, 0.58, 0, 0.048, 0.48, darkMat);
    addBox(0.022, 0.04, 0.025, 0, 0.072, 0.72, accentMat);
    muzzleZ = 0.8;
  } else if (weaponId === 'deagle') {
    // Heavy .50 cal pistol
    addBox(0.05, 0.072, 0.28, 0, 0.048, 0.05, accentMat);
    addBox(0.046, 0.024, 0.26, 0, 0.015, 0.06, metalMat);
    addBox(0.044, 0.018, 0.1, 0, 0.09, 0.12, darkMat);
    // Heavy grip
    addBox(0.042, 0.145, 0.07, 0, -0.055, -0.05, darkMat, 0.24);
    addBox(0.048, 0.02, 0.075, 0, -0.122, -0.07, accentMat, 0.24);
    // Trigger guard
    addBox(0.024, 0.042, 0.07, 0, -0.018, 0.03, metalMat);
    // Barrel muzzle tip
    addCyl(0.017, 0.017, 0.08, 0, 0.05, 0.21, darkMat);
    muzzleZ = 0.27;
  } else {
    // M1887 lever-action shotgun
    addBox(0.058, 0.118, 0.29, 0, -0.015, -0.32, bodyMat, 0.14);
    addBox(0.062, 0.132, 0.024, 0, -0.032, -0.46, darkMat, 0.14);
    // Heavy steel receiver
    addBox(0.072, 0.098, 0.26, 0, 0.032, -0.02, accentMat);
    // Lever loop
    addBox(0.026, 0.082, 0.14, 0, -0.052, -0.09, metalMat);
    addBox(0.028, 0.02, 0.15, 0, -0.092, -0.09, darkMat);
    // Double tube barrel + magazine tube
    addCyl(0.022, 0.022, 0.56, 0, 0.052, 0.38, darkMat);
    addCyl(0.018, 0.018, 0.48, 0, 0.01, 0.34, metalMat);
    // Wood handguard wrap
    addBox(0.064, 0.072, 0.2, 0, 0.015, 0.24, bodyMat);
    // Barrel clamp band
    addBox(0.056, 0.084, 0.032, 0, 0.032, 0.42, accentMat);
    muzzleZ = 0.67;
  }

  // Muzzle anchor node for muzzle flash & tracer origin
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, weaponId === 'mp40' ? 0.038 : weaponId === 'deagle' ? 0.05 : 0.04, muzzleZ);
  muzzle.name = 'muzzle';
  group.add(muzzle);

  return group;
}
