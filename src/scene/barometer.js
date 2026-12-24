import * as THREE from 'three';
import { LAYOUT as L } from './layout.js';
import { materials } from './materials.js';
import { barometerDialTexture, BAROMETER_DIAL } from './textures.js';
import { MMHG } from '../physics/apparatus.js';

/** Барометр-анероїд на стіні, шкала в мм рт. ст., ціна поділки 1 мм. */
export function buildBarometer() {
  const group = new THREE.Group();
  group.name = 'barometer';
  const R = 0.11;
  group.position.set(L.barometerX, L.barometerY, L.wallZ + 0.0);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.018, R + 0.02, 0.035, 64), materials.wood);
  rim.rotation.x = Math.PI / 2;
  rim.position.z = 0.0175;
  rim.castShadow = true;
  group.add(rim);
  const brass = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.004, 0.005, 12, 64),
    new THREE.MeshStandardMaterial({ color: 0xc8a45a, metalness: 0.9, roughness: 0.3 }),
  );
  brass.position.z = 0.036;
  group.add(brass);
  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(R, 96),
    new THREE.MeshStandardMaterial({ map: barometerDialTexture(), roughness: 0.6 }),
  );
  dial.position.z = 0.0355;
  group.add(dial);

  // стрілка
  const needle = new THREE.Group();
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x101010, metalness: 0.4, roughness: 0.4 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.0022, R * 0.92, 0.0012), needleMat);
  blade.position.y = R * 0.32;
  needle.add(blade);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.004, R * 0.25, 0.0012), needleMat);
  tail.position.y = -R * 0.1;
  needle.add(tail);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 20), needleMat);
  hub.rotation.x = Math.PI / 2;
  needle.add(hub);
  needle.position.z = 0.039;
  group.add(needle);

  // скло
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(R + 0.003, 64),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.02, depthWrite: false }),
  );
  glass.position.z = 0.043;
  group.add(glass);

  group.traverse((o) => {
    if (o.isMesh) {
      o.userData.part = 'barometer';
      o.userData.interactive = 'barometer';
    }
  });

  function setPressure(P) {
    const mm = P / MMHG;
    const { min, max, startDeg, sweepDeg } = BAROMETER_DIAL;
    const deg = startDeg + ((mm - min) / (max - min)) * sweepDeg;
    needle.rotation.z = -(deg * Math.PI) / 180;
  }

  const focus = new THREE.Vector3(L.barometerX, L.barometerY, L.wallZ + 0.04);
  return { group, setPressure, focus };
}
