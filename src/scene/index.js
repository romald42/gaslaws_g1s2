import * as THREE from 'three';
import { buildRoom } from './room.js';
import { buildStand } from './stand.js';
import { buildTube } from './tube.js';
import { buildReservoir } from './reservoir.js';
import { buildMainHose } from './hose.js';
import { buildThermostat } from './thermostat.js';
import { buildThermometer } from './thermometer.js';
import { buildBarometer } from './barometer.js';

/** Зібрати всю сцену лабораторії. */
export function buildScene(renderer) {
  const scene = new THREE.Scene();
  const room = buildRoom(scene, renderer);

  const apparatus = new THREE.Group();
  apparatus.name = 'apparatus';
  const stand = buildStand();
  const tube = buildTube();
  const reservoir = buildReservoir();
  const hose = buildMainHose(tube.anchors.bottom);
  const thermostat = buildThermostat(tube.anchors);
  const thermometer = buildThermometer();
  const barometer = buildBarometer();
  apparatus.add(stand.group, tube.group, reservoir.group, hose.group, thermostat.group, thermometer.group);
  scene.add(apparatus, barometer.group);

  // Тіні відкидають непрозорі частини установки, а приймають лише підлога, стіни, столи
  // та основа стійки: так дешевше для вбудованої графіки, а різниця непомітна.
  apparatus.traverse((o) => {
    if (o.isMesh && !o.userData.glass && o.material?.transparent !== true) {
      o.castShadow = true;
      o.receiveShadow = false;
    }
  });
  stand.group.children[0].receiveShadow = true;

  return { scene, room, apparatus, stand, tube, reservoir, hose, thermostat, thermometer, barometer };
}
