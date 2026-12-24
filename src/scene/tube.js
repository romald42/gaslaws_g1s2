import * as THREE from 'three';
import { LAYOUT as L } from './layout.js';
import { materials, glassMesh } from './materials.js';
import {
  TUBE_R_IN,
  TUBE_WALL,
  Z_TOP,
  Z_TUBE_BOTTOM,
  JACKET_R,
  Z_JACKET_BOTTOM,
  Z_JACKET_TOP,
} from '../physics/apparatus.js';

export const MENISCUS_TUBE_H = 0.001; // висота опуклого меніска в трубці, м

/** Опуклий меніск: чверть еліпса від стінки (r, 0) до осі (0, h). Вершина — в y = 0. */
export function domeGeometry(r, h, flatFraction = 0, segments = 24) {
  const pts = [];
  const n = 16;
  const rEdge = r * (1 - flatFraction); // радіус плоскої частини
  const rr = r - rEdge; // горизонтальна піввісь заокруглення
  if (flatFraction > 0) {
    // плоска середина й заокруглений край (широка посудина)
    pts.push(new THREE.Vector2(0, 0));
    pts.push(new THREE.Vector2(rEdge, 0));
    for (let i = 1; i <= n; i++) {
      const phi = (Math.PI / 2) * (i / n);
      pts.push(new THREE.Vector2(rEdge + rr * Math.sin(phi), -h + h * Math.cos(phi)));
    }
  } else {
    for (let i = 0; i <= n; i++) {
      const phi = (Math.PI / 2) * (i / n);
      pts.push(new THREE.Vector2(r * Math.sin(phi), -h + h * Math.cos(phi)));
    }
  }
  pts.push(new THREE.Vector2(r, -h - 0.0005));
  // Профіль знизу вгору — тоді нормалі дивляться назовні
  pts.reverse();
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Вимірювальна трубка (1) у термостатуючій сорочці (4) зі стовпчиком ртуті.
 */
export function buildTube() {
  const group = new THREE.Group();
  group.name = 'tube';
  group.position.set(L.tubeX, 0, L.tubeZ);
  const rOut = TUBE_R_IN + TUBE_WALL;

  // --- скляна трубка (всередині сорочки, тому просте прозоре скло) ---
  const tubeLen = Z_TOP - Z_TUBE_BOTTOM;
  const tubeGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(rOut, rOut, tubeLen, 32, 1, true),
    materials.glassSimple,
  );
  tubeGlass.position.y = Z_TUBE_BOTTOM + tubeLen / 2;
  tubeGlass.userData.part = 'tube';
  group.add(tubeGlass);
  // внутрішня поверхня (дає відблиск і видиму товщину стінки)
  const tubeInner = new THREE.Mesh(
    new THREE.CylinderGeometry(TUBE_R_IN, TUBE_R_IN, tubeLen, 32, 1, true),
    materials.glassSimple,
  );
  tubeInner.position.copy(tubeGlass.position);
  group.add(tubeInner);
  // запаяний кінець: товсте скляне денце й заокруглення
  const plug = new THREE.Mesh(
    new THREE.CylinderGeometry(rOut, rOut, 0.004, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xe8f4f2,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      depthWrite: false,
    }),
  );
  plug.position.y = Z_TOP + 0.002;
  plug.userData.part = 'tube';
  group.add(plug);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(rOut, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    materials.glassSimple,
  );
  dome.scale.y = 0.6;
  dome.position.y = Z_TOP + 0.004;
  group.add(dome);
  // тонка лінія внутрішнього верху (межа газу та скла)
  const topLine = new THREE.Mesh(
    new THREE.TorusGeometry(TUBE_R_IN, 0.00025, 6, 32),
    new THREE.MeshBasicMaterial({ color: 0x8aa0a0 }),
  );
  topLine.rotation.x = Math.PI / 2;
  topLine.position.y = Z_TOP;
  group.add(topLine);

  // металевий штуцер унизу трубки, на нього надіто гнучку трубку
  const fitting = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0065, 0.03, 16), materials.steel);
  fitting.position.y = Z_TUBE_BOTTOM - 0.012;
  group.add(fitting);

  // --- ртуть ---
  const rHg = TUBE_R_IN - 0.00008;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(rHg, rHg, 1, 24, 1, false), materials.mercury);
  column.userData.part = 'tube';
  group.add(column);
  const meniscus = new THREE.Mesh(domeGeometry(rHg, MENISCUS_TUBE_H), materials.mercury);
  meniscus.userData.part = 'tube';
  group.add(meniscus);

  // --- сорочка ---
  const jLen = Z_JACKET_TOP - Z_JACKET_BOTTOM;
  const jacket = glassMesh(new THREE.CylinderGeometry(JACKET_R + 0.0015, JACKET_R + 0.0015, jLen, 40, 1, true));
  jacket.position.y = Z_JACKET_BOTTOM + jLen / 2;
  jacket.userData.part = 'jacket';
  group.add(jacket);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(JACKET_R, JACKET_R, jLen - 0.002, 40, 1, true), materials.water);
  water.position.copy(jacket.position);
  water.userData.part = 'jacket';
  water.renderOrder = 2;
  group.add(water);
  for (const y of [Z_JACKET_BOTTOM - 0.006, Z_JACKET_TOP + 0.006]) {
    const stopper = new THREE.Mesh(new THREE.CylinderGeometry(JACKET_R + 0.0025, JACKET_R + 0.0015, 0.014, 32), materials.blackRubber);
    stopper.position.y = y;
    stopper.castShadow = true;
    stopper.userData.part = 'jacket';
    group.add(stopper);
  }
  // патрубки для води: вхід знизу, вихід згори (ліворуч, до термостата)
  const nozzleGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 16);
  const nozzleIn = glassMesh(nozzleGeo);
  nozzleIn.rotation.z = Math.PI / 2;
  nozzleIn.position.set(-JACKET_R - 0.012, Z_JACKET_BOTTOM + 0.025, 0);
  group.add(nozzleIn);
  const nozzleOut = glassMesh(nozzleGeo);
  nozzleOut.rotation.z = Math.PI / 2;
  nozzleOut.position.set(-JACKET_R - 0.012, Z_JACKET_TOP - 0.025, 0);
  group.add(nozzleOut);
  [nozzleIn, nozzleOut].forEach((n) => (n.userData.part = 'jacket'));

  // --- частинки у воді: видно, що вода тече знизу вгору ---
  const N = 140;
  const pos = new Float32Array(N * 3);
  const seeds = [];
  const rMin = rOut + 0.0015;
  const rMax = JACKET_R - 0.001;
  for (let i = 0; i < N; i++) {
    const s = {
      r: rMin + Math.random() * (rMax - rMin),
      a: Math.random() * Math.PI * 2,
      y: Z_JACKET_BOTTOM + Math.random() * jLen,
      v: 0.6 + Math.random() * 0.8,
      w: (Math.random() - 0.5) * 2,
    };
    seeds.push(s);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const particles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.0011, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  particles.renderOrder = 3;
  particles.frustumCulled = false;
  group.add(particles);

  let flow = 0; // 0..1 — наскільки швидко тече вода
  function updateParticles(dt, pumpOn) {
    flow += ((pumpOn ? 1 : 0) - flow) * Math.min(1, dt * 0.8);
    const speed = 0.025 * flow; // м/с
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      s.y += speed * s.v * dt;
      s.a += s.w * flow * dt * 0.6;
      if (s.y > Z_JACKET_TOP - 0.003) s.y = Z_JACKET_BOTTOM + 0.003;
      pos[i * 3] = Math.cos(s.a) * s.r;
      pos[i * 3 + 1] = s.y;
      pos[i * 3 + 2] = Math.sin(s.a) * s.r;
    }
    pGeo.attributes.position.needsUpdate = true;
  }
  updateParticles(0, false);

  /** Рівень ртуті (вершина меніска), м. */
  function setLevel(zt) {
    const top = zt - MENISCUS_TUBE_H;
    const h = Math.max(top - (Z_TUBE_BOTTOM - 0.02), 0.001);
    column.scale.y = h;
    column.position.y = Z_TUBE_BOTTOM - 0.02 + h / 2;
    meniscus.position.y = zt;
  }

  const anchors = {
    // світові координати кінців для шлангів
    bottom: new THREE.Vector3(L.tubeX, Z_TUBE_BOTTOM - 0.026, L.tubeZ),
    jacketIn: new THREE.Vector3(L.tubeX - JACKET_R - 0.026, Z_JACKET_BOTTOM + 0.025, L.tubeZ),
    jacketOut: new THREE.Vector3(L.tubeX - JACKET_R - 0.026, Z_JACKET_TOP - 0.025, L.tubeZ),
  };

  return {
    group,
    setLevel,
    update: updateParticles,
    anchors,
    /** Чи видно рух води (після вимкнення насоса вона зупиняється не одразу). */
    get flowing() {
      return flow > 0.01;
    },
  };
}
