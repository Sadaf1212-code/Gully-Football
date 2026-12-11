import * as THREE from 'three';
import { PITCH } from '../../config/fields';
import { STREET_GOAL } from '../../config/streetField';
import { createSandTexture } from './surfaceTextures';

/** Builds a low-poly beach field: sand, sea, palm trees, sunset backdrop, and goals. */
export function createBeachField(): THREE.Group {
  const root = new THREE.Group();
  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;

  const sandMat = new THREE.MeshStandardMaterial({
    map: createSandTexture(),
    roughness: 0.96,
  });
  const wetSandMat = new THREE.MeshStandardMaterial({ color: 0xc9a362, roughness: 0.9 });
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.25 });
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.7 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.7 });

  const beachApron = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 18, PITCH.width + 16),
    wetSandMat,
  );
  beachApron.rotation.x = -Math.PI / 2;
  beachApron.position.y = -0.02;
  beachApron.receiveShadow = true;
  root.add(beachApron);

  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.length, PITCH.width), sandMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  root.add(pitch);

  // Sea & shoreline along far side (-Z)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.length + 34, 18), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.04, -halfW - 12);
  root.add(sea);

  const foam = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.length + 28, 1.1), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -0.01, -halfW - 3.2);
  root.add(foam);

  // Pitch lines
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

  const circleGeo = new THREE.RingGeometry(3.85, 3.95, 36);
  circleGeo.rotateX(-Math.PI / 2);
  const circle = new THREE.Mesh(circleGeo, lineMat);
  circle.position.y = 0.015;
  root.add(circle);

  // Goals at both ends
  addBeachGoal(root, -halfL, -1);
  addBeachGoal(root, halfL, 1);

  // Sunset sun & horizon glow over the sea (-Z)
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 20),
    new THREE.MeshBasicMaterial({ color: 0xfb923c }),
  );
  sunDisc.position.set(0, 3.6, -halfW - 22);
  root.add(sunDisc);

  const horizonGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.length + 38, 4.2),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.25 }),
  );
  horizonGlow.position.set(0, 1.8, -halfW - 22.2);
  root.add(horizonGlow);

  // Palm trees along far shoreline (never blocking +Z camera)
  const palmAssets = createPalmAssets();
  for (const px of [-17, -9, 1, 10, 18]) {
    addPalmTree(root, px, -halfW - 1.6, palmAssets);
  }

  return root;
}

function addBeachGoal(group: THREE.Group, goalLineX: number, outwardDir: -1 | 1): void {
  const goal = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, STREET_GOAL.height, 8);
  const barGeo = new THREE.CylinderGeometry(0.06, 0.06, STREET_GOAL.width, 8);

  for (const zSign of [-1, 1] as const) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(0, STREET_GOAL.height / 2, zSign * (STREET_GOAL.width / 2));
    post.castShadow = true;
    goal.add(post);
  }

  const bar = new THREE.Mesh(barGeo, woodMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0, STREET_GOAL.height, 0);
  bar.castShadow = true;
  goal.add(bar);

  const net = new THREE.Mesh(
    new THREE.BoxGeometry(STREET_GOAL.depth, STREET_GOAL.height, STREET_GOAL.width),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.35 }),
  );
  net.position.set(outwardDir * (STREET_GOAL.depth / 2), STREET_GOAL.height / 2, 0);
  net.userData.goalSide = outwardDir < 0 ? 'home' : 'away';
  net.userData.baseX = net.position.x;
  net.userData.outwardDir = outwardDir;
  goal.add(net);

  goal.position.x = goalLineX;
  group.add(goal);
}

interface PalmAssets {
  trunkGeo: THREE.CylinderGeometry;
  frondGeo: THREE.ConeGeometry;
  trunkMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
}

function createPalmAssets(): PalmAssets {
  return {
    trunkGeo: new THREE.CylinderGeometry(0.14, 0.24, 5.2, 6),
    frondGeo: new THREE.ConeGeometry(0.9, 2.4, 5),
    trunkMat: new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.9 }),
    leafMat: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }),
  };
}

function addPalmTree(group: THREE.Group, x: number, z: number, assets: PalmAssets): void {
  const palm = new THREE.Group();

  const trunk = new THREE.Mesh(assets.trunkGeo, assets.trunkMat);
  trunk.position.y = 2.6;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  palm.add(trunk);

  for (let i = 0; i < 5; i++) {
    const frond = new THREE.Mesh(assets.frondGeo, assets.leafMat);
    const angle = (i / 5) * Math.PI * 2;
    frond.position.set(Math.cos(angle) * 0.9 - 0.15, 5.0, Math.sin(angle) * 0.9);
    frond.rotation.z = -Math.PI / 2.6;
    frond.rotation.y = -angle;
    frond.castShadow = true;
    palm.add(frond);
  }

  palm.position.set(x, 0, z);
  group.add(palm);
}
