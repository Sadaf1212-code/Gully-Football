import * as THREE from 'three';
import { PITCH } from '../../config/fields';
import { STREET_GOAL } from '../../config/streetField';
import { createGrassTexture } from './surfaceTextures';

/** Builds a neighbourhood grass field: striped turf, fence, trees, and small crowd. */
export function createGrassField(): THREE.Group {
  const root = new THREE.Group();
  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;

  const surround = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 18, PITCH.width + 16),
    new THREE.MeshStandardMaterial({ color: 0x164a28, roughness: 0.95 }),
  );
  surround.rotation.x = -Math.PI / 2;
  surround.position.y = -0.02;
  surround.receiveShadow = true;
  root.add(surround);

  // Alternating striped grass bands
  const stripeCount = 10;
  const stripeW = PITCH.length / stripeCount;
  const lightGrass = new THREE.MeshStandardMaterial({
    map: createGrassTexture(true),
    roughness: 0.9,
  });
  const darkGrass = new THREE.MeshStandardMaterial({
    map: createGrassTexture(false),
    roughness: 0.9,
  });

  for (let i = 0; i < stripeCount; i++) {
    const band = new THREE.Mesh(
      new THREE.PlaneGeometry(stripeW, PITCH.width),
      i % 2 === 0 ? lightGrass : darkGrass,
    );
    band.rotation.x = -Math.PI / 2;
    band.position.set(-halfL + stripeW * (i + 0.5), 0, 0);
    band.receiveShadow = true;
    root.add(band);
  }

  // Crisp white lines + penalty boxes
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const addLine = (x: number, z: number, w: number, h: number): void => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lineMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.015, z);
    root.add(strip);
  };
  addLine(0, -halfW + 0.05, PITCH.length, 0.1);
  addLine(0, halfW - 0.05, PITCH.length, 0.1);
  addLine(-halfL + 0.05, 0, 0.1, PITCH.width);
  addLine(halfL - 0.05, 0, 0.1, PITCH.width);
  addLine(0, 0, 0.1, PITCH.width);

  const circleGeo = new THREE.RingGeometry(3.85, 3.95, 40);
  circleGeo.rotateX(-Math.PI / 2);
  const circle = new THREE.Mesh(circleGeo, lineMat);
  circle.position.y = 0.015;
  root.add(circle);

  for (const side of [-1, 1] as const) {
    addLine(side * (halfL - 4.5), 0, 0.1, 10.4);
    addLine(side * (halfL - 2.25), -5.2, 4.5, 0.1);
    addLine(side * (halfL - 2.25), 5.2, 4.5, 0.1);
  }

  addGrassGoal(root, -halfL, -1);
  addGrassGoal(root, halfL, 1);
  addFence(root, halfL, halfW);

  const treeAssets = {
    trunkGeo: new THREE.CylinderGeometry(0.18, 0.24, 2.2, 6),
    crownGeo: new THREE.DodecahedronGeometry(1.4, 0),
    trunkMat: new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }),
    crownMat: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
  };
  for (const tx of [-17, -8, 2, 11, 18]) {
    addTree(root, tx, -halfW - 3.6, treeAssets);
  }

  const crowdColors = [0x38bdf8, 0xfacc15, 0xf43f5e, 0xa855f7, 0x35f2a0, 0xf97316];
  const crowdAssets = {
    bodyGeo: new THREE.BoxGeometry(0.36, 0.9, 0.24),
    headGeo: new THREE.SphereGeometry(0.15, 8, 6),
    headMat: new THREE.MeshStandardMaterial({ color: 0xc28b67, roughness: 0.8 }),
  };
  for (let i = 0; i < crowdColors.length; i++) {
    addCrowdPerson(root, -12 + i * 4.8, -halfW - 1.8, crowdColors[i], crowdAssets);
  }

  return root;
}

function addGrassGoal(group: THREE.Group, goalLineX: number, outwardDir: -1 | 1): void {
  const goal = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, STREET_GOAL.height, 8);
  const barGeo = new THREE.CylinderGeometry(0.06, 0.06, STREET_GOAL.width, 8);

  for (const zSign of [-1, 1] as const) {
    const post = new THREE.Mesh(postGeo, mat);
    post.position.set(0, STREET_GOAL.height / 2, zSign * (STREET_GOAL.width / 2));
    post.castShadow = true;
    goal.add(post);
  }

  const bar = new THREE.Mesh(barGeo, mat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, STREET_GOAL.height, 0);
  bar.castShadow = true;
  goal.add(bar);

  const net = new THREE.Mesh(
    new THREE.BoxGeometry(STREET_GOAL.depth, STREET_GOAL.height, STREET_GOAL.width),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, wireframe: true, transparent: true, opacity: 0.4 }),
  );
  net.position.set(outwardDir * (STREET_GOAL.depth / 2), STREET_GOAL.height / 2, 0);
  net.userData.goalSide = outwardDir < 0 ? 'home' : 'away';
  net.userData.baseX = net.position.x;
  net.userData.outwardDir = outwardDir;
  goal.add(net);

  goal.position.x = goalLineX;
  group.add(goal);
}

function addFence(group: THREE.Group, halfL: number, halfW: number): void {
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });
  const farRail = new THREE.Mesh(new THREE.BoxGeometry(PITCH.length + 4, 0.08, 0.08), fenceMat);
  farRail.position.set(0, 1.1, -halfW - 1.2);
  group.add(farRail);

  const postGeo = new THREE.BoxGeometry(0.1, 1.2, 0.1);
  for (let x = -halfL; x <= halfL; x += 4) {
    const post = new THREE.Mesh(postGeo, fenceMat);
    post.position.set(x, 0.6, -halfW - 1.2);
    group.add(post);
  }
}

interface TreeAssets {
  trunkGeo: THREE.CylinderGeometry;
  crownGeo: THREE.DodecahedronGeometry;
  trunkMat: THREE.MeshStandardMaterial;
  crownMat: THREE.MeshStandardMaterial;
}

interface CrowdAssets {
  bodyGeo: THREE.BoxGeometry;
  headGeo: THREE.SphereGeometry;
  headMat: THREE.MeshStandardMaterial;
}

function addTree(group: THREE.Group, x: number, z: number, assets: TreeAssets): void {
  const trunk = new THREE.Mesh(assets.trunkGeo, assets.trunkMat);
  trunk.position.set(x, 1.1, z);
  trunk.castShadow = true;
  const crown = new THREE.Mesh(assets.crownGeo, assets.crownMat);
  crown.position.set(x, 3.0, z);
  crown.castShadow = true;
  group.add(trunk, crown);
}

function addCrowdPerson(
  group: THREE.Group,
  x: number,
  z: number,
  color: number,
  assets: CrowdAssets,
): void {
  const person = new THREE.Group();
  const body = new THREE.Mesh(
    assets.bodyGeo,
    new THREE.MeshStandardMaterial({ color, roughness: 0.8 }),
  );
  body.position.y = 0.55;
  body.castShadow = true;
  const head = new THREE.Mesh(assets.headGeo, assets.headMat);
  head.position.y = 1.18;
  person.add(body, head);
  person.position.set(x, 0, z);
  group.add(person);
}
