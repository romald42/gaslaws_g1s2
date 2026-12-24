import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LAYOUT as L } from './layout.js';

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/**
 * Камера з OrbitControls та обмеженнями (не під підлогу, не за стіни), плавні перельоти до виглядів.
 */
export function createCameraRig(camera, domElement) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 0.12; // можна підійти на 12–15 см, щоб роздивитися меніск
  controls.maxDistance = 3.2;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 1.1;
  controls.panSpeed = 0.8;

  const box = new THREE.Box3(
    new THREE.Vector3(L.leftWallX + 0.15, 0.12, L.wallZ + 0.08),
    new THREE.Vector3(L.rightWallX - 0.15, L.ceilingY - 0.15, 3.2),
  );
  const targetBox = new THREE.Box3(
    new THREE.Vector3(L.leftWallX + 0.2, 0.2, L.wallZ + 0.02),
    new THREE.Vector3(L.rightWallX - 0.2, 2.2, 1.5),
  );

  let fly = null;
  const tmp = new THREE.Vector3();

  function flyTo(pos, target, duration = 0.9) {
    fly = {
      p0: camera.position.clone(),
      t0: controls.target.clone(),
      p1: pos.clone(),
      t1: target.clone(),
      time: 0,
      duration,
    };
  }

  function jumpTo(pos, target) {
    fly = null;
    camera.position.copy(pos);
    controls.target.copy(target);
    controls.update();
  }

  function update(dt) {
    if (fly) {
      fly.time += dt;
      const k = ease(Math.min(1, fly.time / fly.duration));
      camera.position.lerpVectors(fly.p0, fly.p1, k);
      controls.target.lerpVectors(fly.t0, fly.t1, k);
      if (k >= 1) fly = null;
    }
    controls.update();
    targetBox.clampPoint(controls.target, controls.target);
    tmp.copy(camera.position);
    box.clampPoint(tmp, camera.position);
  }

  return {
    controls,
    flyTo,
    jumpTo,
    update,
    get flying() {
      return fly !== null;
    },
  };
}
