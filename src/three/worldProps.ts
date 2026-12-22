import * as THREE from 'three';

/**
 * Builds composite procedural 3D props for the Battle Royale world:
 * - C-130 Tactical Transport Plane with spinning propellers
 * - Parachute Canopy
 * - Drivable 3D Tactical Buggy / Jeep with spinning wheels
 * - Shootable Explosive Red Fuel Barrel
 * - Death Loot Box
 * - Watchtower & Sandbag Bunker
 */

export interface TransportPlaneRig {
  group: THREE.Group;
  props: THREE.Object3D[];
}

export function buildTransportPlane(): TransportPlaneRig {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#3b424c', metalness: 0.45, roughness: 0.52 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1e24', metalness: 0.6, roughness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#d61e2a', metalness: 0.3, roughness: 0.55 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0f2842', metalness: 0.2, roughness: 0.08, clearcoat: 1 });
  const propMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.55 });
  const navRed = new THREE.MeshBasicMaterial({ color: '#ff2b2b' });
  const navGreen = new THREE.MeshBasicMaterial({ color: '#22c55e' });

  // Fuselage oriented along +Z (nose at +Z)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 14, 14), hullMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  // Nose cone & cockpit
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.6, 14), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 8.8;
  group.add(nose);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 1.9), glassMat);
  cockpit.position.set(0, 1.05, 7.2);
  cockpit.rotation.x = 0.25;
  group.add(cockpit);

  // Crimson racing stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.42, 12.2), stripeMat);
  stripe.position.set(0, 0.1, 0);
  group.add(stripe);

  // Tail cone & stabilizer
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.9, 5.2, 12), hullMat);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.5, -9.4);
  group.add(tailCone);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.6, 3.4), stripeMat);
  tailFin.position.set(0, 3.0, -10.5);
  tailFin.rotation.x = -0.35;
  group.add(tailFin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.28, 2.2), hullMat);
  hStab.position.set(0, 1.2, -10.8);
  group.add(hStab);

  // High main wings
  const wing = new THREE.Mesh(new THREE.BoxGeometry(24, 0.45, 3.4), hullMat);
  wing.position.set(0, 1.65, 1.0);
  group.add(wing);

  // Nav lights on wingtips
  const lTip = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), navRed);
  lTip.position.set(-12.1, 1.65, 1.0);
  group.add(lTip);
  const rTip = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), navGreen);
  rTip.position.set(12.1, 1.65, 1.0);
  group.add(rTip);

  // 4 turboprop engines + spinning props
  const props: THREE.Object3D[] = [];
  [-7.2, -3.9, 3.9, 7.2].forEach((x) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 2.8, 10), darkMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(x, 1.25, 2.0);
    group.add(pod);

    const prop = new THREE.Group();
    prop.position.set(x, 1.25, 3.45);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.08), propMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.08), propMat);
    prop.add(blade1, blade2);
    group.add(prop);
    props.push(prop);
  });

  // Rear cargo ramp glow
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.4), new THREE.MeshBasicMaterial({ color: '#f5c400' }));
  ramp.position.set(0, -0.5, -7.2);
  group.add(ramp);

  return { group, props };
}

export function buildParachuteCanopy(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#e0202a', roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.68, metalness: 0.05, side: THREE.DoubleSide });
  const cordMat = new THREE.LineBasicMaterial({ color: '#cbd5e1' });

  // Segmented ram-air canopy arch
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const offset = (i - 2) * 0.92;
    const archY = 3.6 - Math.abs(i - 2) * 0.18;
    const cell = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.26, 2.2), i % 2 === 0 ? redMat : goldMat);
    cell.position.set(offset, archY, 0);
    cell.rotation.z = -(i - 2) * 0.14;
    cell.castShadow = true;
    g.add(cell);
  }

  // Riser cords connecting canopy corners to player shoulders
  const pts: THREE.Vector3[] = [];
  [-2.0, -0.9, 0.9, 2.0].forEach((x) => {
    const yTop = 3.6 - Math.abs(x) * 0.15;
    pts.push(new THREE.Vector3(x, yTop, -0.8), new THREE.Vector3(x * 0.15, 1.35, 0));
    pts.push(new THREE.Vector3(x, yTop, 0.8), new THREE.Vector3(x * 0.15, 1.35, 0));
  });
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
  g.add(new THREE.LineSegments(lineGeo, cordMat));

  return g;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
}

export function buildTacticalBuggy(colorHex = '#4b5537'): VehicleRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, metalness: 0.25 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.42, metalness: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.92, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#8f98a6', roughness: 0.28, metalness: 0.85 });
  const lightMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ff2b2b' });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#162c3d', roughness: 0.1, metalness: 0.1, clearcoat: 0.9, transparent: true, opacity: 0.72 });

  // Lower chassis (+Z is front)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 3.8), frameMat);
  chassis.position.set(0, 0.62, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Hood & rear deck
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 1.25), bodyMat);
  hood.position.set(0, 0.98, 1.22);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  group.add(hood);

  const rear = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.48, 1.1), bodyMat);
  rear.position.set(0, 1.02, -1.25);
  rear.castShadow = true;
  group.add(rear);

  // Side skirts
  [-0.96, 0.96].forEach((x) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 2.2), bodyMat);
    s.position.set(x, 0.9, 0.0);
    s.castShadow = true;
    group.add(s);
  });

  // Roll cage & windshield
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 1.55), frameMat);
  roof.position.set(0, 1.98, -0.18);
  roof.castShadow = true;
  group.add(roof);

  [
    [-0.8, 1.48, 0.55, 0.25],
    [0.8, 1.48, 0.55, 0.25],
    [-0.8, 1.48, -0.92, -0.12],
    [0.8, 1.48, -0.92, -0.12],
  ].forEach(([x, y, z, rx]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.12, 8), frameMat);
    p.position.set(x, y, z);
    p.rotation.x = rx;
    p.castShadow = true;
    group.add(p);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.68, 0.08), glassMat);
  windshield.position.set(0, 1.48, 0.6);
  windshield.rotation.x = -0.35;
  group.add(windshield);

  // Front bull bar & headlights
  const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.22), frameMat);
  bullBar.position.set(0, 0.72, 2.02);
  group.add(bullBar);

  [-0.65, 0.65].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), lightMat);
    hl.position.set(x, 0.98, 1.88);
    group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.08), tailMat);
    tl.position.set(x, 1.0, -1.82);
    group.add(tl);
  });

  // Interior twin seats
  [-0.42, 0.42].forEach((x) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 0.52), tireMat);
    seat.position.set(x, 1.06, -0.2);
    group.add(seat);
  });

  // 4 spinning wheels grounded at y=0 (radius 0.46)
  const wheels: THREE.Object3D[] = [];
  const wheelCoords: Array<[number, number, number]> = [
    [-1.12, 0.46, 1.24],
    [1.12, 0.46, 1.24],
    [-1.12, 0.46, -1.24],
    [1.12, 0.46, -1.24],
  ];
  wheelCoords.forEach(([x, y, z]) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 14), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    group.add(wg);
    wheels.push(wg);
  });

  return { group, wheels };
}

export function buildExplosiveBarrel(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#c81e22', roughness: 0.42, metalness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#f5c400', roughness: 0.5, metalness: 0.3 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#2b2d34', roughness: 0.38, metalness: 0.78 });

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.38, 14), redMat);
  cyl.position.y = 0.69;
  cyl.castShadow = true;
  cyl.receiveShadow = true;
  g.add(cyl);

  [0.12, 0.69, 1.26].forEach((y) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.08, 14), rimMat);
    ring.position.y = y;
    g.add(ring);
  });

  const hazard = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.22, 14), stripeMat);
  hazard.position.y = 0.96;
  g.add(hazard);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8), rimMat);
  cap.position.set(0.18, 1.4, 0.12);
  g.add(cap);

  return g;
}

export function buildDeathBox(): THREE.Group {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({ color: '#3b3328', roughness: 0.72, metalness: 0.28 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f5c400', emissive: '#a16207', emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.7 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.68), boxMat);
  base.position.y = 0.24;
  base.castShadow = true;
  g.add(base);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.72), trimMat);
  lid.position.y = 0.52;
  g.add(lid);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.18, 2.2, 8),
    new THREE.MeshBasicMaterial({ color: '#f5c400', transparent: true, opacity: 0.22, depthWrite: false }),
  );
  beacon.position.y = 1.65;
  g.add(beacon);

  return g;
}

export function buildWatchtower(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#3d434e', roughness: 0.55, metalness: 0.62 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4d32', roughness: 0.85, metalness: 0.06 });

  const posts: Array<[number, number]> = [
    [-1.7, -1.7],
    [1.7, -1.7],
    [-1.7, 1.7],
    [1.7, 1.7],
  ];
  posts.forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.2, 0.28), steelMat);
    p.position.set(x, 3.1, z);
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  });

  // Elevated platform
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 4.0), woodMat);
  deck.position.y = 4.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Guardrails
  [
    [0, 4.95, 1.88, 3.9, 0.85, 0.16],
    [0, 4.95, -1.88, 3.9, 0.85, 0.16],
    [1.88, 4.95, 0, 0.16, 0.85, 3.9],
    [-1.88, 4.95, 0, 0.16, 0.85, 3.9],
  ].forEach(([x, y, z, w, h, d]) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    rail.position.set(x, y, z);
    rail.castShadow = true;
    g.add(rail);
  });

  // Slanted roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 4.6), steelMat);
  roof.position.y = 6.35;
  roof.rotation.x = 0.08;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

export function buildSandbagWall(): THREE.Group {
  const g = new THREE.Group();
  const bagMat = new THREE.MeshStandardMaterial({ color: '#9c8660', roughness: 0.94, metalness: 0.02 });
  for (let row = 0; row < 3; row++) {
    const count = row === 2 ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.56), bagMat);
      bag.position.set((i - (count - 1) / 2) * 0.98, 0.17 + row * 0.32, (row % 2) * 0.05);
      bag.castShadow = true;
      bag.receiveShadow = true;
      g.add(bag);
    }
  }
  return g;
}
