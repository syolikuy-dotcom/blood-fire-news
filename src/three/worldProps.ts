import * as THREE from 'three';
import type { PetId, WeaponId } from '../types/game';
import { disposeSafe } from './textures';
import { buildWeaponMesh } from './weapons';

// Shared geometry cache for loot pickups & world props (huge draw-call/buffer savings)
const _propGeoCache = new Map<string, THREE.BufferGeometry>();
function propGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = _propGeoCache.get(key) as T | undefined;
  if (!g) {
    g = make();
    g.userData.shared = true;
    _propGeoCache.set(key, g);
  }
  return g;
}

export interface PetCompanionRig {
  group: THREE.Group;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  tail?: THREE.Object3D;
  halo?: THREE.Object3D;
  dispose: () => void;
}

export interface TransportPlaneRig {
  group: THREE.Group;
  props: THREE.Object3D[];
}

export function buildTransportPlane(): TransportPlaneRig {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.45, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.32 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', metalness: 0.3, roughness: 0.38 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', metalness: 0.35, roughness: 0.32 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', metalness: 0.2, roughness: 0.08, clearcoat: 1 });
  const propMat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.52 });
  const navRed = new THREE.MeshBasicMaterial({ color: '#ff3b5c' });
  const navGreen = new THREE.MeshBasicMaterial({ color: '#22c55e' });

  // Sleek rounded capsule fuselage oriented along +Z
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.75, 12.2, 8, 16), hullMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  // Cockpit canopy dome
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.25, 14, 10), glassMat);
  cockpit.position.set(0, 0.95, 6.4);
  cockpit.scale.set(0.95, 0.72, 1.45);
  group.add(cockpit);

  // Vibrant racing livery stripe
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.81, 1.81, 11.2, 16), stripeMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.set(1, 1, 0.26);
  stripe.position.set(0, 0.15, 0);
  group.add(stripe);

  // Tail cone & swept vertical stabilizer
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.75, 5.2, 14), hullMat);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.48, -9.2);
  group.add(tailCone);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(-3.2, 0);
  finShape.lineTo(-1.4, 4.4);
  finShape.lineTo(0.2, 4.4);
  finShape.closePath();
  const tailFin = new THREE.Mesh(
    new THREE.ExtrudeGeometry(finShape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 }),
    stripeMat,
  );
  tailFin.rotation.y = Math.PI / 2;
  tailFin.position.set(-0.17, 1.1, -9.4);
  group.add(tailFin);

  const hStab = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 9.2, 4, 8), accentMat);
  hStab.rotation.z = Math.PI / 2;
  hStab.scale.set(1, 1, 3.8);
  hStab.position.set(0, 1.18, -10.6);
  group.add(hStab);

  // Swept rounded main wing
  const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 23.4, 5, 10), hullMat);
  wing.rotation.z = Math.PI / 2;
  wing.scale.set(1, 1, 4.2);
  wing.position.set(0, 1.65, 1.0);
  group.add(wing);

  // Nav lights
  const lTip = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), navRed);
  lTip.position.set(-12.2, 1.65, 1.0);
  group.add(lTip);
  const rTip = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), navGreen);
  rTip.position.set(12.2, 1.65, 1.0);
  group.add(rTip);

  // 4 turboprop engines + spinning props
  const props: THREE.Object3D[] = [];
  [-7.2, -3.9, 3.9, 7.2].forEach((x) => {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 2.2, 5, 10), darkMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(x, 1.25, 2.0);
    group.add(pod);

    const prop = new THREE.Group();
    prop.position.set(x, 1.25, 3.6);
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.25, 1.35, 16), propMat);
    prop.add(disc);
    const b1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 2.4, 2, 6), propMat);
    const b2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 2.4, 2, 6), propMat);
    b2.rotation.z = Math.PI / 2;
    prop.add(b1, b2);
    group.add(prop);
    props.push(prop);
  });

  // Glowing golden jump bay beacon
  const ramp = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.35, 12), new THREE.MeshBasicMaterial({ color: '#facc15' }));
  ramp.position.set(0, -0.5, -7.2);
  ramp.rotation.x = Math.PI / 2;
  group.add(ramp);

  return { group, props };
}

export function buildParachuteCanopy(): THREE.Group {
  const g = new THREE.Group();
  const colors = ['#f43f5e', '#facc15', '#38bdf8', '#facc15', '#f43f5e'];
  const mats = colors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.58, metalness: 0.08, side: THREE.DoubleSide }),
  );
  const cordMat = new THREE.LineBasicMaterial({ color: '#f8fafc' });

  for (let i = 0; i < 5; i++) {
    const offset = (i - 2) * 0.9;
    const archY = 3.7 - Math.abs(i - 2) * 0.22;
    const cell = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.4, 5, 8), mats[i]);
    cell.rotation.x = Math.PI / 2;
    cell.scale.set(1.05, 1.0, 0.42);
    cell.position.set(offset, archY, 0);
    cell.rotation.z = -(i - 2) * 0.16;
    g.add(cell);
  }

  const pts: THREE.Vector3[] = [];
  [-2.0, -0.9, 0.9, 2.0].forEach((x) => {
    const yTop = 3.6 - Math.abs(x) * 0.16;
    pts.push(new THREE.Vector3(x, yTop, -0.8), new THREE.Vector3(x * 0.14, 1.35, 0));
    pts.push(new THREE.Vector3(x, yTop, 0.8), new THREE.Vector3(x * 0.14, 1.35, 0));
  });
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), cordMat));

  return g;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
}

export function buildTacticalBuggy(colorHex = '#10b981'): VehicleRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.36, metalness: 0.38 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.38, metalness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#14171f', roughness: 0.9, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.22, metalness: 0.86 });
  const lightMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ff3b5c' });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
    transparent: true,
    opacity: 0.62,
  });

  // Rounded chassis pan
  const chassis = new THREE.Mesh(propGeo('bug:chassis', () => new THREE.CapsuleGeometry(0.45, 2.8, 4, 8)), frameMat);
  chassis.rotation.x = Math.PI / 2;
  chassis.scale.set(2.2, 1.0, 0.48);
  chassis.position.set(0, 0.62, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // Sculpted angled hood & rear spoiler deck
  const hood = new THREE.Mesh(propGeo('bug:hood', () => new THREE.CapsuleGeometry(0.6, 0.9, 4, 10)), bodyMat);
  hood.rotation.x = Math.PI / 2 + 0.08;
  hood.scale.set(1.55, 1, 0.42);
  hood.position.set(0, 0.96, 1.15);
  hood.castShadow = true;
  group.add(hood);

  const rear = new THREE.Mesh(propGeo('bug:rear', () => new THREE.CapsuleGeometry(0.65, 0.78, 4, 10)), bodyMat);
  rear.rotation.x = Math.PI / 2;
  rear.scale.set(1.52, 1, 0.5);
  rear.position.set(0, 1.02, -1.2);
  rear.castShadow = true;
  group.add(rear);

  // Sporty rear wing spoiler
  const wing = new THREE.Mesh(propGeo('bug:wing', () => new THREE.CapsuleGeometry(0.08, 1.8, 3, 8)), accentMat);
  wing.rotation.z = Math.PI / 2;
  wing.scale.set(1, 1, 3.0);
  wing.position.set(0, 1.52, -1.72);
  group.add(wing);

  // Roll cage tubes
  const roof = new THREE.Mesh(propGeo('bug:roof', () => new THREE.CapsuleGeometry(0.45, 1.1, 4, 8)), frameMat);
  roof.rotation.x = Math.PI / 2;
  roof.scale.set(1.82, 1, 0.16);
  roof.position.set(0, 1.98, -0.18);
  group.add(roof);

  [
    [-0.8, 1.48, 0.55, 0.25],
    [0.8, 1.48, 0.55, 0.25],
    [-0.8, 1.48, -0.92, -0.12],
    [0.8, 1.48, -0.92, -0.12],
  ].forEach(([x, y, z, rx]) => {
    const p = new THREE.Mesh(propGeo('bug:pillar', () => new THREE.CylinderGeometry(0.055, 0.055, 1.12, 8)), frameMat);
    p.position.set(x, y, z);
    p.rotation.x = rx;
    group.add(p);
  });

  const windshield = new THREE.Mesh(propGeo('bug:glass', () => new THREE.PlaneGeometry(1.54, 0.7)), glassMat);
  windshield.position.set(0, 1.48, 0.62);
  windshield.rotation.x = -0.35;
  group.add(windshield);

  // Glowing LED round headlights & taillights
  [-0.65, 0.65].forEach((x) => {
    const hl = new THREE.Mesh(propGeo('bug:hl', () => new THREE.SphereGeometry(0.14, 10, 8)), lightMat);
    hl.position.set(x, 0.96, 1.88);
    hl.scale.set(1.2, 0.75, 0.4);
    group.add(hl);
    const tl = new THREE.Mesh(propGeo('bug:tl', () => new THREE.CapsuleGeometry(0.07, 0.24, 3, 6)), tailMat);
    tl.rotation.z = Math.PI / 2;
    tl.position.set(x, 1.0, -1.86);
    group.add(tl);
  });

  // 4 chunky treaded torus+rim spinning wheels grounded at y=0
  const wheels: THREE.Object3D[] = [];
  const tireGeo = propGeo('bug:tire', () => new THREE.TorusGeometry(0.36, 0.16, 10, 16));
  const rimGeo = propGeo('bug:rim', () => new THREE.CylinderGeometry(0.24, 0.24, 0.28, 10));
  const wheelCoords: Array<[number, number, number]> = [
    [-1.12, 0.48, 1.24],
    [1.12, 0.48, 1.24],
    [-1.12, 0.48, -1.24],
    [1.12, 0.48, -1.24],
  ];
  wheelCoords.forEach(([x, y, z]) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    group.add(wg);
    wheels.push(wg);
  });

  return { group, wheels };
}

export function buildExplosiveBarrel(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.36, metalness: 0.5 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.42, metalness: 0.3, emissive: '#ca8a04', emissiveIntensity: 0.2 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.32, metalness: 0.82 });

  const cyl = new THREE.Mesh(propGeo('bar:body', () => new THREE.CylinderGeometry(0.48, 0.48, 1.38, 14)), redMat);
  cyl.position.y = 0.69;
  g.add(cyl);

  const ringGeo = propGeo('bar:ring', () => new THREE.TorusGeometry(0.49, 0.045, 6, 16));
  [0.14, 0.69, 1.26].forEach((y) => {
    const ring = new THREE.Mesh(ringGeo, rimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  });

  const hazard = new THREE.Mesh(propGeo('bar:haz', () => new THREE.CylinderGeometry(0.492, 0.492, 0.24, 14)), stripeMat);
  hazard.position.y = 0.96;
  g.add(hazard);

  const cap = new THREE.Mesh(propGeo('bar:cap', () => new THREE.CylinderGeometry(0.11, 0.11, 0.09, 10)), new THREE.MeshBasicMaterial({ color: '#fde047' }));
  cap.position.set(0.16, 1.4, 0.12);
  g.add(cap);

  return g;
}

export function buildDeathBox(): THREE.Group {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.62 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#f59e0b',
    emissiveIntensity: 0.72,
    roughness: 0.24,
    metalness: 0.85,
  });

  const base = new THREE.Mesh(propGeo('dbox:base', () => new THREE.CapsuleGeometry(0.32, 0.42, 4, 8)), boxMat);
  base.rotation.z = Math.PI / 2;
  base.scale.set(0.75, 1.0, 1.05);
  base.position.y = 0.26;
  g.add(base);

  const ring = new THREE.Mesh(propGeo('dbox:ring', () => new THREE.RingGeometry(0.55, 0.72, 24)), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);

  const gem = new THREE.Mesh(propGeo('dbox:gem', () => new THREE.OctahedronGeometry(0.2, 0)), trimMat);
  gem.position.y = 0.95;
  g.add(gem);

  const beacon = new THREE.Mesh(
    propGeo('dbox:beam', () => new THREE.CylinderGeometry(0.06, 0.24, 3.2, 10, 1, true)),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
  );
  beacon.position.y = 1.65;
  g.add(beacon);

  return g;
}

/**
 * Iconic, colorful, non-boxy 3D loot pickups with glowing rarity rings & vertical beams!
 */
export function buildLootPickup(
  type:
    | 'weapon'
    | 'ammo'
    | 'medkit'
    | 'inhaler'
    | 'repair'
    | 'gloo'
    | 'frag'
    | 'smoke'
    | 'vest'
    | 'helmet'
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
    | 'deathbox',
  weaponId?: WeaponId,
  level?: number,
): THREE.Group {
  if (type === 'deathbox') return buildDeathBox();

  const g = new THREE.Group();
  const color =
    type === 'ammo' || type === 'coin'
      ? '#facc15'
      : type === 'medkit'
      ? '#22c55e'
      : type === 'inhaler'
        ? '#facc15'
        : type === 'repair'
          ? '#60a5fa'
          : type === 'gloo'
            ? '#22d3ee'
            : type === 'frag' || type === 'bonfire'
              ? '#fb923c'
              : type === 'mine'
                ? '#f43f5e'
                : type === 'jumpshoes'
                  ? '#38bdf8'
                  : type === 'smoke'
                    ? '#e2e8f0'
                    : type === 'vest' || type === 'helmet'
                      ? level === 3
                        ? '#f59e0b'
                        : '#38bdf8'
                      : type.startsWith('att-') || type === 'key'
                        ? '#c084fc'
                    : '#facc15';

  // Glowing ground rarity ring + light beam
  const halo = new THREE.Mesh(
    propGeo('loot:halo', () => new THREE.RingGeometry(0.42, 0.56, 20)),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.05;
  g.add(halo);

  const beam = new THREE.Mesh(
    propGeo('loot:beam', () => new THREE.CylinderGeometry(0.08, 0.24, 1.85, 8, 1, true)),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.y = 0.95;
  g.add(beam);

  const mainMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.38,
    roughness: 0.28,
    metalness: 0.42,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.15 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.78 });

  if (type === 'weapon' && weaponId) {
    const wp = buildWeaponMesh(weaponId, 0);
    wp.scale.setScalar(1.05);
    wp.rotation.set(0.18, Math.PI / 2, 0.22);
    wp.position.y = 0.58;
    g.add(wp);
  } else if (type === 'ammo') {
    const pack = new THREE.Mesh(propGeo('lt:ammo', () => new THREE.CapsuleGeometry(0.16, 0.28, 4, 8)), darkMat);
    pack.rotation.z = Math.PI / 2;
    pack.position.y = 0.44;
    const band = new THREE.Mesh(propGeo('lt:ammoB', () => new THREE.TorusGeometry(0.165, 0.025, 6, 12)), mainMat);
    band.rotation.y = Math.PI / 2;
    band.position.y = 0.44;
    g.add(pack, band);
  } else if (type === 'medkit') {
    const bag = new THREE.Mesh(propGeo('lt:med', () => new THREE.CapsuleGeometry(0.2, 0.28, 4, 8)), whiteMat);
    bag.rotation.z = Math.PI / 2;
    bag.scale.set(0.95, 1, 0.62);
    bag.position.y = 0.44;
    g.add(bag);
    const crossV = new THREE.Mesh(propGeo('lt:cv', () => new THREE.CapsuleGeometry(0.04, 0.18, 2, 4)), mainMat);
    crossV.position.set(0, 0.44, 0.14);
    const crossH = new THREE.Mesh(propGeo('lt:cv', () => new THREE.CapsuleGeometry(0.04, 0.18, 2, 4)), mainMat);
    crossH.rotation.z = Math.PI / 2;
    crossH.position.set(0, 0.44, 0.14);
    g.add(crossV, crossH);
  } else if (type === 'inhaler') {
    const can = new THREE.Mesh(propGeo('lt:inh', () => new THREE.CapsuleGeometry(0.13, 0.34, 4, 10)), mainMat);
    can.position.y = 0.48;
    const cap = new THREE.Mesh(propGeo('lt:cap', () => new THREE.CylinderGeometry(0.09, 0.11, 0.12, 10)), darkMat);
    cap.position.y = 0.74;
    g.add(can, cap);
  } else if (type === 'gloo') {
    const crystal = new THREE.Mesh(propGeo('lt:gloo', () => new THREE.OctahedronGeometry(0.32, 0)), mainMat);
    crystal.scale.set(1.2, 1.15, 0.45);
    crystal.position.y = 0.54;
    const ring = new THREE.Mesh(propGeo('lt:glooR', () => new THREE.TorusGeometry(0.32, 0.032, 6, 12)), whiteMat);
    ring.position.y = 0.54;
    g.add(crystal, ring);
  } else if (type === 'frag') {
    const body = new THREE.Mesh(propGeo('lt:frag', () => new THREE.SphereGeometry(0.22, 12, 10)), mainMat);
    body.scale.set(0.92, 1.15, 0.92);
    body.position.y = 0.46;
    const neck = new THREE.Mesh(propGeo('lt:fneck', () => new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8)), darkMat);
    neck.position.y = 0.72;
    const pin = new THREE.Mesh(propGeo('lt:fpin', () => new THREE.TorusGeometry(0.075, 0.015, 5, 10)), whiteMat);
    pin.position.set(0.11, 0.72, 0);
    g.add(body, neck, pin);
  } else if (type === 'smoke') {
    const can = new THREE.Mesh(propGeo('lt:smk', () => new THREE.CylinderGeometry(0.13, 0.13, 0.5, 12)), mainMat);
    can.position.y = 0.48;
    const band = new THREE.Mesh(propGeo('lt:smkB', () => new THREE.CylinderGeometry(0.138, 0.138, 0.1, 12)), darkMat);
    band.position.y = 0.5;
    g.add(can, band);
  } else if (type === 'vest') {
    const chest = new THREE.Mesh(propGeo('lt:vest', () => new THREE.CapsuleGeometry(0.24, 0.24, 4, 8)), mainMat);
    chest.scale.set(1.08, 1, 0.52);
    chest.position.y = 0.5;
    const trim = new THREE.Mesh(propGeo('lt:vestT', () => new THREE.TorusGeometry(0.22, 0.032, 6, 12)), darkMat);
    trim.position.y = 0.5;
    trim.scale.set(1.0, 1.15, 1);
    g.add(chest, trim);
  } else if (type === 'helmet') {
    const dome = new THREE.Mesh(propGeo('lt:helm', () => new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)), mainMat);
    dome.position.y = 0.42;
    const rim = new THREE.Mesh(propGeo('lt:helmR', () => new THREE.TorusGeometry(0.28, 0.03, 6, 14)), darkMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.44;
    g.add(dome, rim);
  } else if (type === 'att-scope') {
    const tube = new THREE.Mesh(propGeo('lt:scT', () => new THREE.CylinderGeometry(0.11, 0.1, 0.52, 12)), darkMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.y = 0.5;
    const lens = new THREE.Mesh(propGeo('lt:scL', () => new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12)), mainMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.5, 0.26);
    g.add(tube, lens);
  } else if (type === 'coin') {
    const disc = new THREE.Mesh(propGeo('lt:coin', () => new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16)), mainMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.56;
    const rim = new THREE.Mesh(propGeo('lt:coinR', () => new THREE.TorusGeometry(0.24, 0.03, 6, 16)), whiteMat);
    rim.position.y = 0.56;
    g.add(disc, rim);
  } else if (type === 'chip') {
    const plate = new THREE.Mesh(propGeo('lt:chipP', () => new THREE.BoxGeometry(0.36, 0.08, 0.36)), darkMat);
    plate.position.y = 0.56;
    plate.rotation.y = Math.PI / 4;
    const core = new THREE.Mesh(propGeo('lt:chipC', () => new THREE.OctahedronGeometry(0.16, 0)), mainMat);
    core.position.y = 0.66;
    const orbit = new THREE.Mesh(propGeo('lt:chipR', () => new THREE.TorusGeometry(0.28, 0.025, 6, 14)), mainMat);
    orbit.rotation.x = Math.PI / 2;
    orbit.position.y = 0.56;
    g.add(plate, core, orbit);
  } else if (type === 'key') {
    const card = new THREE.Mesh(propGeo('lt:keyC', () => new THREE.BoxGeometry(0.42, 0.26, 0.06)), mainMat);
    card.position.y = 0.58;
    const stripe = new THREE.Mesh(propGeo('lt:keyS', () => new THREE.BoxGeometry(0.42, 0.06, 0.075)), whiteMat);
    stripe.position.set(0, 0.62, 0);
    g.add(card, stripe);
  } else if (type === 'mine') {
    const disc = new THREE.Mesh(propGeo('lt:mineD', () => new THREE.CylinderGeometry(0.26, 0.3, 0.1, 12)), darkMat);
    disc.position.y = 0.48;
    const led = new THREE.Mesh(propGeo('lt:mineL', () => new THREE.SphereGeometry(0.08, 8, 8)), mainMat);
    led.position.y = 0.55;
    g.add(disc, led);
  } else if (type === 'bonfire') {
    const base = new THREE.Mesh(propGeo('lt:bfB', () => new THREE.CylinderGeometry(0.26, 0.3, 0.1, 10)), darkMat);
    base.position.y = 0.46;
    const fl = new THREE.Mesh(propGeo('lt:bfF', () => new THREE.ConeGeometry(0.18, 0.42, 8)), mainMat);
    fl.position.y = 0.7;
    g.add(base, fl);
  } else if (type === 'jumpshoes') {
    const sole = new THREE.Mesh(propGeo('lt:jsS', () => new THREE.BoxGeometry(0.24, 0.1, 0.44)), whiteMat);
    sole.position.y = 0.46;
    const upper = new THREE.Mesh(propGeo('lt:jsU', () => new THREE.BoxGeometry(0.22, 0.22, 0.26)), mainMat);
    upper.position.set(0, 0.6, -0.05);
    g.add(sole, upper);
  } else {
    // Silencer / Mag / Repair / Grip: sleek glowing core module
    const core = new THREE.Mesh(propGeo('lt:mod', () => new THREE.CapsuleGeometry(0.12, 0.38, 4, 10)), mainMat);
    core.rotation.z = Math.PI / 3;
    core.position.y = 0.5;
    const r = new THREE.Mesh(propGeo('lt:modR', () => new THREE.TorusGeometry(0.22, 0.025, 6, 12)), darkMat);
    r.position.y = 0.5;
    g.add(core, r);
  }

  return g;
}

export function buildWatchtower(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.48, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#b4743c', roughness: 0.72, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.52, metalness: 0.25 });

  const posts: Array<[number, number]> = [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7],
  ];
  const postGeo = propGeo('tw:post', () => new THREE.CylinderGeometry(0.16, 0.18, 6.2, 8));
  posts.forEach(([x, z]) => {
    const p = new THREE.Mesh(postGeo, steelMat);
    p.position.set(x, 3.1, z);
    p.castShadow = true;
    g.add(p);
  });

  const deck = new THREE.Mesh(propGeo('tw:deck', () => new THREE.BoxGeometry(4.1, 0.32, 4.1)), woodMat);
  deck.position.y = 4.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  [
    [0, 4.95, 1.9, 3.9, 0.85, 0.18],
    [0, 4.95, -1.9, 3.9, 0.85, 0.18],
    [1.9, 4.95, 0, 0.18, 0.85, 3.9],
    [-1.9, 4.95, 0, 0.18, 0.85, 3.9],
  ].forEach(([x, y, z, w, h, d]) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    rail.position.set(x, y, z);
    g.add(rail);
  });

  // Vibrant pyramid island watchtower roof
  const roof = new THREE.Mesh(propGeo('tw:roof', () => new THREE.ConeGeometry(3.75, 1.65, 4)), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 7.05;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

export function buildSandbagWall(): THREE.Group {
  const g = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({ color: '#d6b47c', roughness: 0.86, metalness: 0.04 });
  const bagGeo = propGeo('sb:bag', () => new THREE.CapsuleGeometry(0.2, 0.62, 4, 8));
  for (let row = 0; row < 3; row++) {
    const count = row === 2 ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const bag = new THREE.Mesh(bagGeo, bagMat);
      bag.rotation.z = Math.PI / 2;
      bag.scale.set(0.92, 1.0, 1.3);
      bag.position.set((i - (count - 1) / 2) * 0.96, 0.18 + row * 0.31, (row % 2) * 0.05);
      bag.castShadow = false;
      bag.receiveShadow = true;
      g.add(bag);
    }
  }
  return g;
}

/**
 * Upgraded sculpted non-boxy 3D Pet Companions with glowing eyes, smooth wings, and rotating halo rings!
 */
export function buildPetCompanion(petId: PetId): PetCompanionRig {
  const group = new THREE.Group();
  const palette: Record<PetId, { body: string; accent: string; glow: string }> = {
    falco: { body: '#0284c7', accent: '#38bdf8', glow: '#7dd3fc' },
    waggor: { body: '#1e3a8a', accent: '#22d3ee', glow: '#a5f3fc' },
    ottero: { body: '#059669', accent: '#34d399', glow: '#6ee7b7' },
    fox: { body: '#ea580c', accent: '#fb923c', glow: '#fde047' },
    rocky: { body: '#7c3aed', accent: '#c084fc', glow: '#f0abfc' },
  };
  const pal = palette[petId] || palette.falco;

  const bodyMat = new THREE.MeshStandardMaterial({ color: pal.body, roughness: 0.32, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    roughness: 0.25,
    metalness: 0.58,
    emissive: pal.accent,
    emissiveIntensity: 0.22,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: pal.glow });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.42, metalness: 0.72 });

  let wingL: THREE.Object3D | undefined;
  let wingR: THREE.Object3D | undefined;
  let tail: THREE.Object3D | undefined;

  if (petId === 'falco') {
    // Sleek Aerodynamic Cyber Falcon
    const core = new THREE.Mesh(propGeo('pet:fCore', () => new THREE.CapsuleGeometry(0.14, 0.26, 6, 12)), bodyMat);
    core.rotation.x = Math.PI / 2;
    core.scale.set(0.95, 1, 0.82);
    core.castShadow = true;
    group.add(core);

    const visor = new THREE.Mesh(propGeo('pet:fVisor', () => new THREE.SphereGeometry(0.1, 10, 8)), glowMat);
    visor.position.set(0, 0.05, 0.16);
    visor.scale.set(1.1, 0.42, 0.75);
    group.add(visor);

    const beak = new THREE.Mesh(propGeo('pet:fBeak', () => new THREE.ConeGeometry(0.052, 0.14, 6)), new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.6 }));
    beak.rotation.x = Math.PI / 2 + 0.12;
    beak.position.set(0, 0.0, 0.28);
    group.add(beak);

    const wShape = new THREE.Shape();
    wShape.moveTo(0, 0);
    wShape.lineTo(0.36, 0.1);
    wShape.lineTo(0.46, 0.02);
    wShape.lineTo(0.28, -0.14);
    wShape.lineTo(0, -0.1);
    wShape.closePath();
    const wGeo = propGeo('pet:fWing', () => new THREE.ExtrudeGeometry(wShape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }));

    wingL = new THREE.Group();
    wingL.position.set(-0.12, 0.04, 0);
    const wl = new THREE.Mesh(wGeo, accentMat);
    wl.scale.set(-1, 1, 1);
    wl.rotation.x = Math.PI / 2;
    wingL.add(wl);
    group.add(wingL);

    wingR = new THREE.Group();
    wingR.position.set(0.12, 0.04, 0);
    const wr = new THREE.Mesh(wGeo, accentMat);
    wr.rotation.x = Math.PI / 2;
    wingR.add(wr);
    group.add(wingR);

    tail = new THREE.Group();
    tail.position.set(0, 0.02, -0.22);
    const tMesh = new THREE.Mesh(propGeo('pet:fTail', () => new THREE.ConeGeometry(0.12, 0.24, 5)), accentMat);
    tMesh.rotation.x = -Math.PI / 2;
    tMesh.scale.set(1.2, 1, 0.28);
    tail.add(tMesh);
    group.add(tail);
  } else {
    // Smooth sculpted round companion mascot
    const body = new THREE.Mesh(propGeo('pet:body', () => new THREE.CapsuleGeometry(0.15, 0.16, 6, 12)), bodyMat);
    body.castShadow = true;
    group.add(body);

    const belly = new THREE.Mesh(propGeo('pet:belly', () => new THREE.SphereGeometry(0.125, 10, 8)), accentMat);
    belly.position.set(0, -0.02, 0.085);
    belly.scale.set(0.9, 1.0, 0.55);
    group.add(belly);

    const head = new THREE.Mesh(propGeo('pet:head', () => new THREE.SphereGeometry(0.15, 14, 12)), bodyMat);
    head.position.set(0, 0.24, 0.01);
    head.castShadow = true;
    group.add(head);

    const visor = new THREE.Mesh(propGeo('pet:visor', () => new THREE.CapsuleGeometry(0.036, 0.1, 3, 8)), glowMat);
    visor.rotation.z = Math.PI / 2;
    visor.position.set(0, 0.25, 0.13);
    visor.scale.set(0.82, 1, 0.45);
    group.add(visor);

    if (petId === 'fox' || petId === 'rocky') {
      [-0.085, 0.085].forEach((x) => {
        const ear = new THREE.Mesh(propGeo('pet:ear', () => new THREE.ConeGeometry(0.056, 0.14, 6)), accentMat);
        ear.position.set(x, 0.39, 0);
        ear.rotation.z = x < 0 ? 0.22 : -0.22;
        group.add(ear);
      });
      tail = new THREE.Group();
      tail.position.set(0, -0.06, -0.14);
      const t = new THREE.Mesh(propGeo('pet:tail', () => new THREE.CapsuleGeometry(0.06, 0.16, 4, 8)), accentMat);
      t.rotation.x = -0.8;
      t.position.set(0, 0.05, -0.09);
      tail.add(t);
      group.add(tail);
    } else if (petId === 'ottero') {
      const tank = new THREE.Mesh(propGeo('pet:tank', () => new THREE.CapsuleGeometry(0.068, 0.15, 4, 8)), accentMat);
      tank.position.set(0, 0.03, -0.17);
      group.add(tank);
    } else if (petId === 'waggor') {
      const beak = new THREE.Mesh(propGeo('pet:beak', () => new THREE.ConeGeometry(0.048, 0.11, 6)), new THREE.MeshBasicMaterial({ color: '#facc15' }));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.2, 0.17);
      group.add(beak);
    }

    const jet = new THREE.Mesh(propGeo('pet:jet', () => new THREE.CylinderGeometry(0.1, 0.06, 0.1, 10)), darkMat);
    jet.position.set(0, -0.2, 0);
    group.add(jet);
  }

  // Dual glowing orbital hover halo
  const halo = new THREE.Mesh(
    propGeo('pet:halo', () => new THREE.TorusGeometry(0.27, 0.016, 6, 24)),
    new THREE.MeshBasicMaterial({ color: pal.glow, transparent: true, opacity: 0.72 }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.25;
  group.add(halo);

  const dispose = () => disposeSafe(group);

  return { group, wingL, wingR, tail, halo, dispose };
}

/**
 * Curved beveled ice-crystal shield geometry for iconic Free Fire Gloo Walls.
 */
export function createGlooWallGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.25, -1.28);
  shape.lineTo(2.25, -1.28);
  shape.lineTo(2.42, 0.55);
  shape.quadraticCurveTo(2.35, 1.15, 1.45, 1.28);
  shape.quadraticCurveTo(0, 1.44, -1.45, 1.28);
  shape.quadraticCurveTo(-2.35, 1.15, -2.42, 0.55);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.09,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.17);
  return geo;
}

/**
 * Iconic Free Fire Launch Pad (Pelontar) with angled steel base, glowing cyan jump ring, and spring chevrons.
 */
export function buildLaunchPad(): { group: THREE.Group; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.72 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.36, metalness: 0.52 });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.85, side: THREE.DoubleSide });

  const padBase = new THREE.Mesh(propGeo('lp:base', () => new THREE.CylinderGeometry(1.75, 2.05, 0.36, 12)), baseMat);
  padBase.position.y = 0.18;
  padBase.castShadow = true;
  padBase.receiveShadow = true;
  group.add(padBase);

  const rim = new THREE.Mesh(propGeo('lp:rim', () => new THREE.TorusGeometry(1.62, 0.12, 8, 24)), yellowMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.38;
  group.add(rim);

  const ring = new THREE.Mesh(propGeo('lp:ring', () => new THREE.RingGeometry(0.6, 1.38, 24)), cyanGlow);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.41;
  group.add(ring);

  const core = new THREE.Mesh(
    propGeo('lp:core', () => new THREE.SphereGeometry(0.45, 12, 8)),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 }),
  );
  core.scale.set(1.2, 0.35, 1.2);
  core.position.y = 0.42;
  group.add(core);

  // Directional launch rails hinting jump trajectory along +Z
  [-0.85, 0.85].forEach((x) => {
    const rail = new THREE.Mesh(propGeo('lp:rail', () => new THREE.CapsuleGeometry(0.08, 1.25, 3, 8)), yellowMat);
    rail.position.set(x, 0.55, 0.3);
    rail.rotation.x = Math.PI / 2 - 0.32;
    group.add(rail);
  });

  return { group, ring };
}

/**
 * Iconic Free Fire EP Mushroom (Jamur Lv.1 Green, Lv.2 Yellow, Lv.3 Orange) with glowing cap & spots.
 */
export function buildMushroomProp(level: 1 | 2 | 3): THREE.Group {
  const g = new THREE.Group();
  const capColor = level === 3 ? '#f97316' : level === 2 ? '#facc15' : '#22c55e';
  const emissive = level === 3 ? '#ea580c' : level === 2 ? '#ca8a04' : '#16a34a';
  const scale = level === 3 ? 1.18 : level === 2 ? 1.0 : 0.86;

  const stemMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65, metalness: 0.05 });
  const capMat = new THREE.MeshStandardMaterial({ color: capColor, emissive, emissiveIntensity: 0.32, roughness: 0.38, metalness: 0.08 });
  const spotMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });

  const stem = new THREE.Mesh(propGeo('mush:stem', () => new THREE.CylinderGeometry(0.16, 0.24, 0.54, 10)), stemMat);
  stem.position.y = 0.27;
  g.add(stem);

  const cap = new THREE.Mesh(propGeo('mush:cap', () => new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)), capMat);
  cap.position.y = 0.48;
  cap.scale.set(1.08, 0.84, 1.08);
  g.add(cap);

  const spotGeo = propGeo('mush:spot', () => new THREE.SphereGeometry(0.075, 6, 6));
  [[0, 0.84, 0], [0.24, 0.69, 0.2], [-0.26, 0.68, 0.14], [0.1, 0.68, -0.28]].forEach(([sx, sy, sz]) => {
    const sp = new THREE.Mesh(spotGeo, spotMat);
    sp.position.set(sx, sy, sz);
    g.add(sp);
  });

  const ring = new THREE.Mesh(
    propGeo('mush:ring', () => new THREE.RingGeometry(0.48, 0.62, 18)),
    new THREE.MeshBasicMaterial({ color: capColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Iconic Free Fire Arsenal Vending Machine (Toko Koin) with cyan/gold trim & holographic screen.
 */
export function buildVendingMachine(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.36, metalness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.28, metalness: 0.8 });
  const screenMat = new THREE.MeshBasicMaterial({ color: '#22d3ee' });

  const cabinet = new THREE.Mesh(propGeo('vm:cab', () => new THREE.BoxGeometry(1.45, 2.55, 0.96)), bodyMat);
  cabinet.position.y = 1.28;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  g.add(cabinet);

  const canopy = new THREE.Mesh(propGeo('vm:top', () => new THREE.BoxGeometry(1.68, 0.24, 1.2)), trimMat);
  canopy.position.set(0, 2.58, 0.08);
  g.add(canopy);

  const screen = new THREE.Mesh(propGeo('vm:scr', () => new THREE.PlaneGeometry(1.06, 1.1)), screenMat);
  screen.position.set(0, 1.68, 0.495);
  g.add(screen);

  const slot = new THREE.Mesh(propGeo('vm:slot', () => new THREE.BoxGeometry(0.95, 0.36, 0.1)), trimMat);
  slot.position.set(0, 0.56, 0.48);
  g.add(slot);

  // Subtle vertical sky beacon so players can spot Vending Machines from afar
  const beacon = new THREE.Mesh(
    propGeo('vm:beam', () => new THREE.CylinderGeometry(0.08, 0.34, 14, 10, 1, true)),
    new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
  );
  beacon.position.y = 7.4;
  g.add(beacon);

  const halo = new THREE.Mesh(
    propGeo('vm:halo', () => new THREE.RingGeometry(1.2, 1.48, 24)),
    new THREE.MeshBasicMaterial({ color: '#f5c400', transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);

  return g;
}

/**
 * Tall iconic island Radio / Peak Landmark Tower with blinking aviation light.
 */
export function buildRadioTower(): { group: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, metalness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.55 });

  for (let tier = 0; tier < 5; tier++) {
    const h = 4.2;
    const rBot = 2.6 - tier * 0.42;
    const rTop = 2.6 - (tier + 1) * 0.42;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 4, 1, true),
      tier % 2 === 0 ? redMat : whiteMat,
    );
    seg.position.y = h / 2 + tier * h;
    group.add(seg);
  }

  const spire = new THREE.Mesh(propGeo('rt:spire', () => new THREE.CylinderGeometry(0.08, 0.22, 6, 8)), whiteMat);
  spire.position.y = 24;
  group.add(spire);

  const dish = new THREE.Mesh(propGeo('rt:dish', () => new THREE.SphereGeometry(1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45)), whiteMat);
  dish.rotation.x = Math.PI * 0.68;
  dish.position.set(1.2, 16.5, 0.5);
  group.add(dish);

  const beacon = new THREE.Mesh(
    propGeo('rt:bcn', () => new THREE.SphereGeometry(0.45, 10, 8)),
    new THREE.MeshBasicMaterial({ color: '#ff3b3b' }),
  );
  beacon.position.y = 27.2;
  group.add(beacon);

  return { group, beacon };
}

export function buildStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.78 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

  const pole = new THREE.Mesh(propGeo('sl:pole', () => new THREE.CylinderGeometry(0.09, 0.13, 5.4, 8)), poleMat);
  pole.position.y = 2.7;
  g.add(pole);

  const arm = new THREE.Mesh(propGeo('sl:arm', () => new THREE.BoxGeometry(1.25, 0.12, 0.14)), poleMat);
  arm.position.set(0.55, 5.32, 0);
  g.add(arm);

  const lamp = new THREE.Mesh(propGeo('sl:lamp', () => new THREE.SphereGeometry(0.24, 10, 8)), glowMat);
  lamp.position.set(1.05, 5.14, 0);
  g.add(lamp);

  return g;
}

/**
 * Free Fire Info Box (Kotak Info) — reveals the next Safe Zone & sweeps radar.
 */
export function buildInfoBox(): { group: THREE.Group; screen: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.7 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.32, metalness: 0.55 });
  const screenMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const plinth = new THREE.Mesh(propGeo('ib:plinth', () => new THREE.BoxGeometry(1.4, 0.32, 1.1)), baseMat);
  plinth.position.y = 0.16;
  plinth.castShadow = true;
  group.add(plinth);

  const stand = new THREE.Mesh(propGeo('ib:stand', () => new THREE.BoxGeometry(0.92, 1.55, 0.62)), yellowMat);
  stand.position.y = 1.05;
  stand.castShadow = true;
  group.add(stand);

  const visor = new THREE.Mesh(propGeo('ib:visor', () => new THREE.BoxGeometry(1.02, 0.18, 0.78)), baseMat);
  visor.position.set(0, 1.9, 0.06);
  group.add(visor);

  const screen = new THREE.Mesh(propGeo('ib:scr', () => new THREE.PlaneGeometry(0.7, 0.48)), screenMat);
  screen.position.set(0, 1.38, 0.32);
  group.add(screen);

  const antenna = new THREE.Mesh(propGeo('ib:ant', () => new THREE.CylinderGeometry(0.035, 0.055, 1.35, 6)), baseMat);
  antenna.position.set(0.32, 2.6, -0.15);
  group.add(antenna);

  const tip = new THREE.Mesh(propGeo('ib:tip', () => new THREE.SphereGeometry(0.11, 8, 8)), new THREE.MeshBasicMaterial({ color: '#facc15' }));
  tip.position.set(0.32, 3.3, -0.15);
  group.add(tip);

  const ring = new THREE.Mesh(propGeo('ib:ring', () => new THREE.RingGeometry(1.2, 1.48, 22)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  return { group, screen, ring };
}

/**
 * Free Fire Cyber Mushroom (Jamur Siber Lv.4) — shoot or touch for 12m EP healing pulse + speed surge.
 */
export function buildCyberMushroom(): { group: THREE.Group; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3, metalness: 0.75 });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#06b6d4',
    emissive: '#22d3ee',
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshBasicMaterial({ color: '#e879f9' });

  const stem = new THREE.Mesh(propGeo('cm:stem', () => new THREE.CylinderGeometry(0.24, 0.38, 1.05, 10)), stemMat);
  stem.position.y = 0.52;
  stem.castShadow = true;
  group.add(stem);

  const cap = new THREE.Mesh(
    propGeo('cm:cap', () => new THREE.SphereGeometry(0.88, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    capMat,
  );
  cap.position.y = 0.96;
  cap.castShadow = true;
  group.add(cap);

  const band = new THREE.Mesh(propGeo('cm:band', () => new THREE.TorusGeometry(0.68, 0.06, 6, 18)), trimMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.04;
  group.add(band);

  const ring = new THREE.Mesh(
    propGeo('cm:ring', () => new THREE.RingGeometry(1.15, 1.45, 22)),
    new THREE.MeshBasicMaterial({ color: '#22d3ee', side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  return { group, ring };
}

/**
 * Free Fire Flying Supply Drone carrying a golden drop crate.
 */
export function buildSupplyDrone(): { group: THREE.Group; crate: THREE.Group; rotors: THREE.Object3D[]; beam: THREE.Mesh } {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.78 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#f59e0b',
    emissiveIntensity: 0.42,
    roughness: 0.3,
    metalness: 0.55,
  });
  const rotorMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.55, side: THREE.DoubleSide });

  const body = new THREE.Mesh(propGeo('dr:body', () => new THREE.BoxGeometry(2.2, 0.65, 2.2)), hullMat);
  group.add(body);

  const core = new THREE.Mesh(propGeo('dr:core', () => new THREE.SphereGeometry(0.45, 10, 8)), glowMat);
  core.position.y = 0.35;
  group.add(core);

  const rotors: THREE.Object3D[] = [];
  const corners = [
    [-1.45, -1.45],
    [1.45, -1.45],
    [-1.45, 1.45],
    [1.45, 1.45],
  ];
  corners.forEach(([rx, rz]) => {
    const arm = new THREE.Mesh(propGeo('dr:arm', () => new THREE.BoxGeometry(0.24, 0.16, 1.45)), hullMat);
    arm.position.set(rx * 0.55, 0.12, rz * 0.55);
    arm.rotation.y = Math.atan2(rx, rz);
    group.add(arm);

    const disc = new THREE.Mesh(propGeo('dr:rot', () => new THREE.RingGeometry(0.18, 0.72, 12)), rotorMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(rx, 0.3, rz);
    group.add(disc);
    rotors.push(disc);
  });

  const crate = new THREE.Group();
  const cBox = new THREE.Mesh(propGeo('dr:crate', () => new THREE.BoxGeometry(1.35, 1.1, 1.35)), goldMat);
  crate.add(cBox);
  const strap = new THREE.Mesh(propGeo('dr:strap', () => new THREE.BoxGeometry(1.42, 0.24, 1.42)), hullMat);
  crate.add(strap);
  crate.position.y = -1.55;
  group.add(crate);

  const beam = new THREE.Mesh(
    propGeo('dr:beam', () => new THREE.CylinderGeometry(0.22, 1.3, 24, 10, 1, true)),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = -13;
  group.add(beam);

  return { group, crate, rotors, beam };
}

/**
 * Free Fire Proximity Landmine (Ranjau Darat).
 */
export function buildLandmine(): { group: THREE.Group; led: THREE.Mesh } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.45, metalness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.4, metalness: 0.5 });

  const base = new THREE.Mesh(propGeo('lm:base', () => new THREE.CylinderGeometry(0.36, 0.44, 0.14, 12)), bodyMat);
  base.position.y = 0.07;
  group.add(base);

  const ring = new THREE.Mesh(propGeo('lm:ring', () => new THREE.TorusGeometry(0.26, 0.035, 6, 14)), trimMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.14;
  group.add(ring);

  const led = new THREE.Mesh(
    propGeo('lm:led', () => new THREE.SphereGeometry(0.08, 8, 8)),
    new THREE.MeshBasicMaterial({ color: '#ff2b2b' }),
  );
  led.position.y = 0.18;
  group.add(led);

  return { group, led };
}

/**
 * Free Fire Bonfire (Api Unggun) — deploys a warm 6m healing & EP campfire aura.
 */
export function buildBonfire(): { group: THREE.Group; flame: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#5c3416', roughness: 0.9, metalness: 0.04 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85, metalness: 0.08 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.92 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#22c55e',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(propGeo('bf:log', () => new THREE.CylinderGeometry(0.09, 0.11, 1.15, 7)), woodMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 4) * Math.PI;
    log.position.y = 0.12;
    group.add(log);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const stone = new THREE.Mesh(propGeo('bf:st', () => new THREE.DodecahedronGeometry(0.16, 0)), stoneMat);
    stone.position.set(Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62);
    group.add(stone);
  }

  const flame = new THREE.Mesh(propGeo('bf:fl', () => new THREE.ConeGeometry(0.36, 1.05, 8)), flameMat);
  flame.position.y = 0.56;
  group.add(flame);

  const ring = new THREE.Mesh(propGeo('bf:ring', () => new THREE.RingGeometry(5.55, 6.0, 28)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  group.add(ring);

  return { group, flame, ring };
}

/**
 * Iconic Tactical Helipad landmark for Solara Island / Red Canyon.
 */
export function buildHelipad(): THREE.Group {
  const g = new THREE.Group();
  const slabMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88, metalness: 0.15 });
  const paintMat = new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide });
  const lightMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  const pad = new THREE.Mesh(propGeo('hp:pad', () => new THREE.CylinderGeometry(7.2, 7.6, 0.36, 20)), slabMat);
  pad.position.y = 0.18;
  pad.receiveShadow = true;
  g.add(pad);

  const circle = new THREE.Mesh(propGeo('hp:cir', () => new THREE.RingGeometry(5.2, 5.7, 28)), paintMat);
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.38;
  g.add(circle);

  const barGeo = propGeo('hp:bar', () => new THREE.BoxGeometry(0.65, 0.04, 4.4));
  const left = new THREE.Mesh(barGeo, paintMat);
  left.position.set(-1.5, 0.38, 0);
  g.add(left);
  const right = new THREE.Mesh(barGeo, paintMat);
  right.position.set(1.5, 0.38, 0);
  g.add(right);
  const mid = new THREE.Mesh(propGeo('hp:mid', () => new THREE.BoxGeometry(3.2, 0.04, 0.65)), paintMat);
  mid.position.set(0, 0.38, 0);
  g.add(mid);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const beacon = new THREE.Mesh(propGeo('hp:bcn', () => new THREE.SphereGeometry(0.18, 6, 6)), lightMat);
    beacon.position.set(Math.cos(a) * 6.8, 0.42, Math.sin(a) * 6.8);
    g.add(beacon);
  }

  return g;
}

