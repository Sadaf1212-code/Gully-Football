import * as THREE from 'three';
import { STREET_BUILDINGS, STREET_COLORS, STREET_SPECTATORS } from '../../config/streetField';

const windowFrameGeo = new THREE.BoxGeometry(1.4, 1.5, 0.14);
const windowGlassGeo = new THREE.BoxGeometry(1.1, 1.2, 0.16);
const shutterGeo = new THREE.BoxGeometry(3.4, 2.5, 0.18);
const potGeo = new THREE.CylinderGeometry(0.26, 0.18, 0.42, 8);
const bushGeo = new THREE.DodecahedronGeometry(0.36, 0);
const wheelGeo = new THREE.TorusGeometry(0.32, 0.04, 6, 14);
const scooterWheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10);

const frameMat = new THREE.MeshStandardMaterial({ color: STREET_COLORS.windowFrame, roughness: 0.7 });
const glassMat = new THREE.MeshStandardMaterial({ color: STREET_COLORS.windowGlass, roughness: 0.3 });
const shutterMat = new THREE.MeshStandardMaterial({ color: STREET_COLORS.shutter, roughness: 0.6 });
const railMat = new THREE.MeshStandardMaterial({ color: STREET_COLORS.balconyRail, roughness: 0.6 });
const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

/** Adds colourful low-poly buildings with windows, balconies, clothes, shutters and awnings. */
export function addBuildings(group: THREE.Group, farEdgeZ: number): void {
  const baseZ = farEdgeZ - 2.4;

  for (const spec of STREET_BUILDINGS) {
    const bldg = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: spec.wallColor, roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height, spec.depth), wallMat);
    body.position.set(0, spec.height / 2, -spec.depth / 2);
    body.castShadow = true;
    body.receiveShadow = true;
    bldg.add(body);

    for (const wx of [-spec.width * 0.26, spec.width * 0.26]) {
      for (const wy of [4.8, 7.0]) {
        if (wy + 1.0 > spec.height) continue;
        addWindow(bldg, wx, wy);
      }
    }

    if (spec.hasShutter) {
      const shutter = new THREE.Mesh(shutterGeo, shutterMat);
      shutter.position.set(0, 1.35, 0.04);
      shutter.receiveShadow = true;
      bldg.add(shutter);

      if (spec.awningColor !== null) {
        const awningMat = new THREE.MeshStandardMaterial({ color: spec.awningColor, roughness: 0.7 });
        const awning = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.1), awningMat);
        awning.position.set(0, 2.75, 0.52);
        awning.rotation.x = 0.24;
        awning.castShadow = true;
        bldg.add(awning);
      }
    } else {
      addWindow(bldg, -spec.width * 0.24, 1.7);
      addWindow(bldg, spec.width * 0.24, 1.7);
    }

    if (spec.hasBalcony) {
      addBalcony(bldg, spec.clothesColors);
    }

    bldg.position.set(spec.x, 0, baseZ);
    group.add(bldg);
  }
}

/** Adds scooter, bicycle, bench, plant pots, electric pole, and spectators along the far path. */
export function addStreetProps(group: THREE.Group, farEdgeZ: number): void {
  const pathZ = farEdgeZ - 1.1;

  addBicycle(group, -16.8, pathZ);
  addScooter(group, -7.0, pathZ + 0.1);
  addBench(group, -0.75, pathZ - 0.35);

  for (const px of [-11.5, 4.2, 15.2]) {
    addPlantPot(group, px, pathZ - 0.1);
  }

  addElectricPole(group, 5.4, pathZ - 0.4);

  for (const [x, z, shirtColor, isChild] of STREET_SPECTATORS) {
    addSpectator(group, x, z, shirtColor, isChild);
  }
}

function addWindow(parent: THREE.Group, x: number, y: number): void {
  const frame = new THREE.Mesh(windowFrameGeo, frameMat);
  frame.position.set(x, y, 0.03);
  const glass = new THREE.Mesh(windowGlassGeo, glassMat);
  glass.position.set(x, y, 0.05);
  parent.add(frame, glass);
}

function addBalcony(parent: THREE.Group, clothesColors: readonly number[]): void {
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.14, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 }),
  );
  slab.position.set(0, 3.85, 0.45);
  slab.castShadow = true;
  parent.add(slab);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.06), railMat);
  rail.position.set(0, 4.55, 0.86);
  parent.add(rail);

  for (const px of [-1.25, 0, 1.25]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.05), railMat);
    post.position.set(px, 4.2, 0.86);
    parent.add(post);
  }

  clothesColors.forEach((color, idx) => {
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
    );
    cloth.position.set(-0.6 + idx * 0.6, 4.25, 0.88);
    cloth.castShadow = true;
    parent.add(cloth);
  });
}

function addScooter(group: THREE.Group, x: number, z: number): void {
  const scooter = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.42), bodyMat);
  base.position.set(0, 0.34, 0);
  base.castShadow = true;
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.36), bodyMat);
  front.position.set(0.45, 0.65, 0);
  front.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.32), darkMetalMat);
  seat.position.set(-0.18, 0.54, 0);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.56), darkMetalMat);
  bar.position.set(0.46, 1.02, 0);

  for (const wx of [-0.42, 0.42]) {
    const w = new THREE.Mesh(scooterWheelGeo, darkMetalMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.2, 0);
    scooter.add(w);
  }

  scooter.add(base, front, seat, bar);
  scooter.position.set(x, 0.1, z);
  scooter.rotation.y = 0.2;
  group.add(scooter);
}

function addBicycle(group: THREE.Group, x: number, z: number): void {
  const bike = new THREE.Group();
  const framePaint = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

  for (const wx of [-0.48, 0.48]) {
    const wheel = new THREE.Mesh(wheelGeo, darkMetalMat);
    wheel.position.set(wx, 0.34, 0);
    wheel.castShadow = true;
    bike.add(wheel);
  }

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.05), framePaint);
  topBar.position.set(0, 0.62, 0);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), framePaint);
  stem.position.set(0.36, 0.58, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.44), darkMetalMat);
  handle.position.set(0.36, 0.8, 0);

  bike.add(topBar, stem, handle);
  bike.position.set(x, 0.1, z);
  bike.rotation.y = -0.15;
  group.add(bike);
}

function addBench(group: THREE.Group, x: number, z: number): void {
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.85 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.55), woodMat);
  seat.position.set(x, 0.52, z);
  seat.castShadow = true;
  group.add(seat);

  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.45), darkMetalMat);
    leg.position.set(x + lx, 0.3, z);
    leg.castShadow = true;
    group.add(leg);
  }
}

function addPlantPot(group: THREE.Group, x: number, z: number): void {
  const potMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 });

  const pot = new THREE.Mesh(potGeo, potMat);
  pot.position.set(x, 0.31, z);
  pot.castShadow = true;
  const bush = new THREE.Mesh(bushGeo, leafMat);
  bush.position.set(x, 0.72, z);
  bush.castShadow = true;
  group.add(pot, bush);
}

function addElectricPole(group: THREE.Group, x: number, z: number): void {
  const poleMat = new THREE.MeshStandardMaterial({ color: STREET_COLORS.pole, roughness: 0.8 });
  const wireMat = new THREE.LineBasicMaterial({ color: STREET_COLORS.wire });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 9.5, 8), poleMat);
  pole.position.set(x, 4.75, z);
  pole.castShadow = true;
  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), poleMat);
  cross.position.set(x, 8.9, z);
  group.add(pole, cross);

  const wirePts = [
    new THREE.Vector3(-21, 8.6, z - 0.8),
    new THREE.Vector3(x, 8.9, z),
    new THREE.Vector3(21, 8.5, z - 0.8),
  ];
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePts), wireMat));
}

function addSpectator(
  group: THREE.Group,
  x: number,
  z: number,
  shirtColor: number,
  isChild: boolean,
): void {
  const scale = isChild ? 0.75 : 1;
  const person = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb47b56, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.2), pantsMat);
  legs.position.y = 0.325;
  legs.castShadow = true;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.52, 0.22), shirtMat);
  torso.position.y = 0.91;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skinMat);
  head.position.y = 1.32;
  head.castShadow = true;

  person.add(legs, torso, head);
  person.scale.setScalar(scale);
  person.position.set(x, 0.1, z);
  group.add(person);
}
