import * as THREE from 'three';
import { materials } from './materials.js';
import { L_HOSE } from '../physics/apparatus.js';

/** Шланг за точками (CatmullRom). */
export function makeHoseMesh(points, radius = 0.0075, material = materials.rubber, segments = 80) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 10, false), material);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Гнучка трубка (2) між низом вимірювальної трубки та низом резервуара.
 * Геометрія перебудовується за кожного переміщення каретки, щоб трубка провисала природно.
 */
export function buildMainHose(tubeBottom) {
  const group = new THREE.Group();
  group.name = 'hose';
  let mesh = null;
  let lastKey = null;

  function controlPoints(A, B) {
    // Довжина трубки стала: нижня точка петлі опускається, коли опускаються кінці
    const drop = L_HOSE * 0.84;
    const low = Math.max(0.12, (A.y + B.y - drop) / 2);
    return [
      A.clone(),
      new THREE.Vector3(A.x, A.y - 0.07, A.z + 0.005),
      new THREE.Vector3(A.x - 0.03, Math.min(A.y - 0.15, low + 0.18), A.z + 0.05),
      new THREE.Vector3(-0.005, low, 0.13),
      new THREE.Vector3(B.x + 0.035, Math.min(B.y - 0.15, low + 0.18), B.z + 0.05),
      new THREE.Vector3(B.x, B.y - 0.07, B.z + 0.005),
      B.clone(),
    ];
  }

  function update(reservoirBottom) {
    const key = reservoirBottom.y.toFixed(4);
    if (key === lastKey) return;
    lastKey = key;
    if (mesh) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    mesh = makeHoseMesh(controlPoints(tubeBottom, reservoirBottom), 0.0078);
    mesh.userData.part = 'hose';
    group.add(mesh);
  }

  return { group, update };
}
