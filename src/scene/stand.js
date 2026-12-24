import * as THREE from 'three';
import { LAYOUT as L } from './layout.js';
import { materials } from './materials.js';
import { standScaleTexture } from './textures.js';
import { Z_JACKET_TOP } from '../physics/apparatus.js';

/**
 * Вертикальна стійка на важкій основі, жовта шкала, червоний покажчик.
 * @returns {{group: THREE.Group, cursor: THREE.Group, setCursor(y:number):void, cursorRange:[number,number]}}
 */
export function buildStand() {
  const group = new THREE.Group();
  group.name = 'stand';

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.3), materials.castIron);
  base.position.set(0.0, 0.0175, 0.02);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.012, 16), materials.blackRubber);
      foot.position.set(sx * 0.16, 0.006, 0.02 + sz * 0.12);
      group.add(foot);
    }
  }

  // Профіль стійки
  const profile = new THREE.Mesh(new THREE.BoxGeometry(0.05, L.standHeight, 0.04), materials.aluminium);
  profile.position.set(0, 0.035 + L.standHeight / 2, 0);
  profile.castShadow = true;
  profile.receiveShadow = true;
  group.add(profile);
  // Пази з боків профілю
  for (const sx of [-1, 1]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.004, L.standHeight - 0.02, 0.012), materials.darkMetal);
    slot.position.set(sx * 0.0245, profile.position.y, 0);
    group.add(slot);
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.012, 0.044), materials.blackPlastic);
  cap.position.set(0, 0.035 + L.standHeight + 0.006, 0);
  group.add(cap);

  // Жовта шкала 1 м на передній грані
  const scale = new THREE.Mesh(
    new THREE.PlaneGeometry(0.032, L.scaleLength),
    new THREE.MeshStandardMaterial({ map: standScaleTexture(L.scaleLength), roughness: 0.55 }),
  );
  scale.position.set(0, L.scaleBottom + L.scaleLength / 2, 0.0202);
  scale.receiveShadow = true;
  group.add(scale);

  // Тримачі трубки та сорочки
  const clampGeo = new THREE.BoxGeometry(0.04, 0.014, 0.012);
  for (const y of [0.985, Z_JACKET_TOP + 0.018]) {
    const arm = new THREE.Mesh(clampGeo, materials.darkMetal);
    arm.position.set(-0.04, y, 0.03);
    arm.castShadow = true;
    group.add(arm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(y < 1 ? 0.0085 : 0.012, 0.0025, 8, 24), materials.darkMetal);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(L.tubeX, y, L.tubeZ);
    group.add(ring);
  }
  const midArm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.012), materials.darkMetal);
  midArm.position.set(-0.033, 1.13, 0.03);
  group.add(midArm);

  // Червоний покажчик (курсор): повзунок на шкалі + горизонтальна стрілка до трубки
  const cursor = new THREE.Group();
  cursor.name = 'cursor';
  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.02, 0.05), materials.redPlastic);
  slider.position.set(0, 0, 0.003);
  slider.castShadow = true;
  cursor.add(slider);
  // віконце, крізь яке видно шкалу
  const windowMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.25,
    roughness: 0.05,
    depthWrite: false,
  });
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.003), windowMat);
  win.position.set(0, 0, 0.0285);
  cursor.add(win);
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0006, 0.0008), materials.redPlastic);
  hair.position.set(0, 0, 0.0305);
  cursor.add(hair);
  // стрілка-дротина до передньої поверхні сорочки
  const armLen = 0.0 - (L.tubeX + 0.004) - 0.029;
  const wire = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.0008, 0.0008), materials.redPlastic);
  wire.position.set(-0.029 - armLen / 2, 0, L.tubeZ + 0.024);
  cursor.add(wire);
  const wireBack = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.002, L.tubeZ + 0.024 - 0.0), materials.redPlastic);
  wireBack.position.set(-0.029, 0, (L.tubeZ + 0.024) / 2);
  cursor.add(wireBack);
  cursor.traverse((o) => {
    if (o.isMesh) {
      o.userData.interactive = 'cursor';
      o.userData.part = 'cursor';
    }
  });
  group.add(cursor);

  const cursorRange = [L.scaleBottom, L.scaleBottom + L.scaleLength];
  function setCursor(y) {
    cursor.position.y = Math.min(cursorRange[1], Math.max(cursorRange[0], y));
  }
  setCursor(1.25);

  [base, profile, scale].forEach((m) => (m.userData.part = 'stand'));

  return { group, cursor, setCursor, cursorRange };
}
