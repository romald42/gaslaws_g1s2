import * as THREE from 'three';
import { LAYOUT as L } from './layout.js';
import { materials, glassMesh } from './materials.js';
import { domeGeometry } from './tube.js';
import { RES_R_IN, Z_RES_BOTTOM0, RES_INNER_HEIGHT } from '../physics/apparatus.js';

export const MENISCUS_RES_H = 0.0022; // заокруглення краю ртуті в широкій посудині, м

/**
 * Резервуар (3) на каретці. Каретка їздить по стійці; рівень ртуті задається у світових координатах.
 */
export function buildReservoir() {
  const group = new THREE.Group();
  group.name = 'reservoir';
  group.position.set(L.resX, 0, L.resZ);

  const zb = Z_RES_BOTTOM0;
  const zTop = zb + RES_INNER_HEIGHT;
  const rOut = RES_R_IN + 0.0022;

  // Колба: профіль зовні (знизу вгору)
  const outer = [
    [0.0055, zb - 0.045],
    [0.0055, zb - 0.02],
    [rOut * 0.6, zb - 0.01],
    [rOut, zb + 0.002],
    [rOut, zTop],
    [rOut * 0.75, zTop + 0.012],
    [0.0105, zTop + 0.02],
    [0.0105, zTop + 0.035],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const flask = glassMesh(new THREE.LatheGeometry(outer, 48));
  flask.userData.part = 'reservoir';
  flask.userData.interactive = 'carriage';
  group.add(flask);

  // Пробка з отвором (сполучення з атмосферою)
  const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0105, 0.022, 24), materials.blackRubber);
  stopper.position.y = zTop + 0.04;
  stopper.castShadow = true;
  group.add(stopper);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.03, 12), materials.blackPlastic);
  hole.position.y = zTop + 0.045;
  group.add(hole);

  // Ртуть: конус дна (завжди повний), стовпчик і плоский меніск із заокругленими краями
  const rHg = RES_R_IN - 0.0002;
  const bottomFill = new THREE.Mesh(new THREE.CylinderGeometry(rHg, 0.004, 0.022, 32), materials.mercury);
  bottomFill.position.y = zb - 0.011;
  group.add(bottomFill);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(rHg, rHg, 1, 40), materials.mercury);
  group.add(column);
  const meniscus = new THREE.Mesh(domeGeometry(rHg, MENISCUS_RES_H, 0.85, 48), materials.mercury);
  group.add(meniscus);
  [bottomFill, column, meniscus].forEach((m) => {
    m.userData.part = 'reservoir';
    m.userData.interactive = 'carriage';
  });

  // Каретка: охоплює профіль стійки, хомути тримають колбу, гвинт фіксації
  const carriage = new THREE.Group();
  const bodyX = 0.035 - L.resX; // центр каретки в локальних координатах (стійка праворуч від x = 0.025)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.058), materials.darkMetal);
  body.position.set(bodyX, zb + 0.05, 0.0);
  body.castShadow = true;
  carriage.add(body);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.004), materials.darkMetal);
  plate.position.set(bodyX + 0.03, zb + 0.05, -rOut - 0.004);
  carriage.add(plate);
  for (const y of [zb + 0.012, zb + 0.09]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(rOut + 0.0015, 0.0018, 8, 40), materials.steel);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    carriage.add(band);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.006, 0.006), materials.steel);
    strap.position.set(bodyX + 0.022, y, -0.004);
    carriage.add(strap);
  }
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 20), materials.blackPlastic);
  screw.rotation.x = Math.PI / 2;
  screw.position.set(bodyX, zb + 0.05, 0.036);
  carriage.add(screw);
  const screwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.012, 10), materials.steel);
  screwRod.rotation.x = Math.PI / 2;
  screwRod.position.set(bodyX, zb + 0.05, 0.029);
  carriage.add(screwRod);
  carriage.traverse((o) => {
    if (o.isMesh) {
      o.userData.part = 'carriage';
      o.userData.interactive = 'carriage';
    }
  });
  group.add(carriage);

  let currentY = 0;
  function setY(y) {
    currentY = y;
    group.position.y = y;
  }

  /** Рівень ртуті в резервуарі (світова висота плоскої частини меніска). */
  function setLevel(zr) {
    const local = zr - currentY;
    const top = local - MENISCUS_RES_H;
    const h = Math.max(top - zb, 0.0005);
    column.scale.y = h;
    column.position.y = zb + h / 2;
    meniscus.position.y = local;
  }

  /** Світова точка низу горлечка — до неї кріпиться гнучка трубка. */
  function bottomAnchor(target = new THREE.Vector3()) {
    return target.set(L.resX, zb - 0.045 + currentY, L.resZ);
  }

  return { group, setY, setLevel, bottomAnchor };
}
