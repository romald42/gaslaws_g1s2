import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LAYOUT as L } from './layout.js';
import { floorTexture, wallTexture } from './textures.js';
import { materials } from './materials.js';

/** Стіл на металевих ніжках. Повертає групу, верх стільниці на висоті h. */
export function makeTable(w, d, h) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.025, d),
    new THREE.MeshStandardMaterial({ color: 0xd9c4a0, roughness: 0.55 }),
  );
  top.position.y = h - 0.0125;
  top.castShadow = true;
  top.receiveShadow = true;
  top.userData.shadowReceiver = true;
  g.add(top);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x8a5a3c, metalness: 0.3, roughness: 0.5 });
  const legGeo = new THREE.BoxGeometry(0.035, h - 0.025, 0.035);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(sx * (w / 2 - 0.04), (h - 0.025) / 2, sz * (d / 2 - 0.04));
      leg.castShadow = true;
      g.add(leg);
    }
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.06, 0.02), legMat);
  rail.position.set(0, h - 0.07, -d / 2 + 0.05);
  g.add(rail);
  return g;
}

/**
 * Матова поверхня для стін і підлоги. Вони займають більшість екрана, тому матеріал простий:
 * на вигляд різниці немає, а зекономлений час кадру йде на повну роздільність.
 */
function matte(map) {
  return new THREE.MeshLambertMaterial({ map });
}

/** Кімната, світло та HDR-оточення для відбиттів. */
export function buildRoom(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.75;
  pmrem.dispose();
  scene.background = new THREE.Color(0xe6ece6);

  const room = new THREE.Group();
  room.name = 'room';

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(L.rightWallX - L.leftWallX, 4),
    matte(floorTexture()),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, L.wallZ + 2);
  floor.receiveShadow = true;
  room.add(floor);

  const wallMap = wallTexture();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(L.rightWallX - L.leftWallX, L.ceilingY), matte(wallMap));
  back.position.set(0, L.ceilingY / 2, L.wallZ);
  back.receiveShadow = true;
  room.add(back);

  const left = new THREE.Mesh(new THREE.PlaneGeometry(4, L.ceilingY), matte(wallMap));
  left.rotation.y = Math.PI / 2;
  left.position.set(L.leftWallX, L.ceilingY / 2, L.wallZ + 2);
  left.receiveShadow = true;
  room.add(left);

  const right = new THREE.Mesh(new THREE.PlaneGeometry(4, L.ceilingY), matte(wallMap));
  right.rotation.y = -Math.PI / 2;
  right.position.set(L.rightWallX, L.ceilingY / 2, L.wallZ + 2);
  room.add(right);

  // Плінтус і світла панель на стіні (як у лабораторії)
  const skirting = new THREE.Mesh(
    new THREE.BoxGeometry(L.rightWallX - L.leftWallX, 0.08, 0.015),
    new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.6 }),
  );
  skirting.position.set(0, 0.04, L.wallZ + 0.0075);
  room.add(skirting);

  // Вертикальна труба опалення біля стіни (як на фото)
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, L.ceilingY, 16),
    new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4 }),
  );
  pipe.position.set(-1.55, L.ceilingY / 2, L.wallZ + 0.05);
  pipe.castShadow = true;
  room.add(pipe);

  // Стіл із термостатом і другий стіл праворуч
  const table = makeTable(L.tableW, L.tableD, L.tableH);
  table.position.set(L.tableX, 0, L.tableZ);
  room.add(table);
  const table2 = makeTable(0.9, 0.6, L.tableH);
  table2.position.set(0.95, 0, 0.0);
  room.add(table2);

  // Зошит на столі — для масштабу
  const book = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.012, 0.29),
    new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.8 }),
  );
  book.position.set(-1.06, L.tableH + 0.006, 0.1);
  book.rotation.y = 0.25;
  book.castShadow = true;
  room.add(book);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 8), materials.blackPlastic);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.6;
  pen.position.set(-1.02, L.tableH + 0.016, 0.15);
  room.add(pen);

  scene.add(room);

  // Світло: м’яке небо + сонце з вікна з тінями + слабке заповнювальне
  const hemi = new THREE.HemisphereLight(0xffffff, 0xcab89a, 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6e8, 1.6);
  sun.position.set(1.4, 2.6, 1.8);
  sun.target.position.set(-0.3, 0.9, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -1.6;
  sun.shadow.camera.right = 1.6;
  sun.shadow.camera.top = 1.6;
  sun.shadow.camera.bottom = -1.4;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.01;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xe8f0ff, 0.35);
  fill.position.set(-1.5, 1.8, 2);
  scene.add(fill);

  return { room, sun, envRT };
}
