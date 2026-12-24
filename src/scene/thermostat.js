import * as THREE from 'three';
import { t } from '../i18n/index.js';
import { LAYOUT as L } from './layout.js';
import { materials } from './materials.js';
import { toTexture, rippleNormalTexture } from './textures.js';
import { makeHoseMesh } from './hose.js';
import { THERMAL } from '../physics/thermal.js';

const KNOB_SWEEP = (270 * Math.PI) / 180;

function knobAngle(value, min, max) {
  return -KNOB_SWEEP / 2 + ((value - min) / (max - min)) * KNOB_SWEEP;
}

/** Лицьова панель блока керування (без бренду). */
function panelTexture() {
  const W = 840;
  const H = 1020;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#2b2d31';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#4a4d52';
  g.lineWidth = 6;
  g.strokeRect(14, 14, W - 28, H - 28);
  g.fillStyle = '#e8e8e8';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 38px Arial, sans-serif';
  g.fillText(t('devices.thermostat'), W / 2, 60);

  const px = (x) => ((x + 0.07) / 0.14) * W; // локальні метри → пікселі
  const py = (y) => ((0.085 - y) / 0.17) * H;

  function knobScale(cx, cy, r, min, max, step, labelStep) {
    g.strokeStyle = '#e8e8e8';
    g.fillStyle = '#e8e8e8';
    for (let v = min; v <= max + 1e-6; v += step) {
      const a = knobAngle(v, min, max);
      const big = Math.abs(v / labelStep - Math.round(v / labelStep)) < 1e-6;
      const r1 = r + 6;
      const r2 = r + (big ? 26 : 16);
      g.lineWidth = big ? 5 : 3;
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
      g.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2);
      g.stroke();
      if (big) {
        g.font = 'bold 26px Arial, sans-serif';
        g.fillText(String(v), cx + Math.sin(a) * (r + 48), cy - Math.cos(a) * (r + 48));
      }
    }
  }
  // регулятор температури
  knobScale(px(0.032), py(-0.004), 82, THERMAL.SETPOINT_MIN_C, THERMAL.SETPOINT_MAX_C, 5, 10);
  g.font = 'bold 30px Arial, sans-serif';
  g.fillText('°C', px(0.032), py(-0.004) + 150);
  // регулятор реле
  knobScale(px(-0.035), py(-0.052), 46, THERMAL.RELAY_MIN_C, THERMAL.RELAY_MAX_C, 10, 20);
  g.font = 'bold 24px Arial, sans-serif';
  g.fillText(t('devices.protection'), px(-0.035), py(-0.052) + 104);
  // індикатори
  g.font = 'bold 24px Arial, sans-serif';
  g.fillText(t('devices.heating'), px(-0.045), py(0.0) + 52);
  g.fillText(t('devices.relay'), px(-0.02), py(0.0) + 52);
  // вимикач
  g.fillText(t('devices.mains'), px(0.04), py(-0.052) + 84);
  g.fillText('0  I', px(0.04), py(-0.052) - 70);
  return toTexture(c);
}

function displayCanvas() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  return c;
}

/**
 * Імерсійний термостат (5): ванна, блок керування, нагрівач, насос, шланги до сорочки.
 * @param {{jacketIn: THREE.Vector3, jacketOut: THREE.Vector3}} anchors
 */
export function buildThermostat(anchors) {
  const group = new THREE.Group();
  group.name = 'thermostat';
  const baseY = L.tableH;
  const bx = L.bathX;
  const bz = L.bathZ;

  // --- ванна з оргскла ---
  const wallT = 0.004;
  const bath = new THREE.Group();
  const walls = [
    [L.bathW, L.bathH, wallT, 0, L.bathH / 2, L.bathD / 2],
    [L.bathW, L.bathH, wallT, 0, L.bathH / 2, -L.bathD / 2],
    [wallT, L.bathH, L.bathD, L.bathW / 2, L.bathH / 2, 0],
    [wallT, L.bathH, L.bathD, -L.bathW / 2, L.bathH / 2, 0],
    [L.bathW, wallT, L.bathD, 0, wallT / 2, 0],
  ];
  // Стінки ванни — оргскло: проста прозорість (великі площі із заломленням дорогі)
  const acrylic = new THREE.MeshPhysicalMaterial({
    color: 0xeef3e6,
    transparent: true,
    opacity: 0.2,
    roughness: 0.06,
    envMapIntensity: 1.5,
    depthWrite: false,
  });
  for (const [w, h, d, x, y, z] of walls) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), acrylic);
    m.position.set(x, y, z);
    m.userData.part = 'thermostat';
    bath.add(m);
  }
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9cfae, roughness: 0.4, transparent: true, opacity: 0.6 });
  const rim = new THREE.Mesh(new THREE.BoxGeometry(L.bathW + 0.012, 0.008, 0.012), rimMat);
  rim.position.set(0, L.bathH, L.bathD / 2);
  bath.add(rim);
  const rim2 = rim.clone();
  rim2.position.z = -L.bathD / 2;
  bath.add(rim2);
  // вода
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(L.bathW - 2 * wallT, L.bathWaterH, L.bathD - 2 * wallT),
    materials.water,
  );
  water.position.y = wallT + L.bathWaterH / 2;
  water.userData.part = 'thermostat';
  water.renderOrder = 2;
  bath.add(water);
  const ripples = rippleNormalTexture();
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(L.bathW - 2 * wallT, L.bathD - 2 * wallT),
    new THREE.MeshPhysicalMaterial({
      color: 0xdff2f7,
      transparent: true,
      opacity: 0.35,
      roughness: 0.02,
      normalMap: ripples,
      normalScale: new THREE.Vector2(0.25, 0.25),
      depthWrite: false,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = wallT + L.bathWaterH;
  surface.renderOrder = 3;
  bath.add(surface);
  bath.position.set(bx, baseY, bz);
  group.add(bath);

  // --- блок керування на містку над ванною ---
  const unit = new THREE.Group();
  const unitW = 0.14;
  const unitH = 0.17;
  const unitD = 0.13;
  const box = new THREE.Mesh(new THREE.BoxGeometry(unitW, unitH, unitD), materials.greyPlastic);
  box.castShadow = true;
  unit.add(box);
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(unitW - 0.004, unitH - 0.004),
    new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: 0.6 }),
  );
  front.position.z = unitD / 2 + 0.0006;
  unit.add(front);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(unitW + 0.02, 0.012, L.bathD + 0.02), materials.greyPlastic);
  bridge.position.set(0, -unitH / 2 - 0.006, -0.0);
  bridge.castShadow = true;
  unit.add(bridge);
  const fz = unitD / 2 + 0.001;

  // дисплей
  const dispCanvas = displayCanvas();
  const dispTex = toTexture(dispCanvas);
  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(0.07, 0.03),
    new THREE.MeshBasicMaterial({ map: dispTex, toneMapped: false }),
  );
  display.position.set(-0.025, 0.045, fz + 0.0005);
  unit.add(display);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.036, 0.003), materials.blackPlastic);
  bezel.position.set(-0.025, 0.045, fz - 0.001);
  unit.add(bezel);

  // індикатори
  const ledGeo = new THREE.SphereGeometry(0.0045, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const yellow = new THREE.MeshStandardMaterial({ color: 0x8a7a20, emissive: 0xffc400, emissiveIntensity: 0, roughness: 0.3 });
  const red = new THREE.MeshStandardMaterial({ color: 0x7a2020, emissive: 0xff2a10, emissiveIntensity: 0, roughness: 0.3 });
  const ledY = new THREE.Mesh(ledGeo, yellow);
  ledY.rotation.x = Math.PI / 2;
  ledY.position.set(-0.045, 0.0, fz);
  unit.add(ledY);
  const ledR = new THREE.Mesh(ledGeo, red);
  ledR.rotation.x = Math.PI / 2;
  ledR.position.set(-0.02, 0.0, fz);
  unit.add(ledR);

  // ручка заданої температури
  function makeKnob(r, depth) {
    const k = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, depth, 32), materials.blackPlastic);
    body.rotation.x = Math.PI / 2;
    body.position.z = depth / 2;
    k.add(body);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(r * 0.22, r * 1.6, depth * 0.4), materials.blackPlastic);
    ridge.position.z = depth + depth * 0.15;
    k.add(ridge);
    const mark = new THREE.Mesh(
      new THREE.BoxGeometry(r * 0.12, r * 0.7, 0.0008),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    mark.position.set(0, r * 0.45, depth + depth * 0.36);
    k.add(mark);
    return k;
  }
  const setKnob = makeKnob(0.0125, 0.014);
  setKnob.position.set(0.032, -0.004, fz);
  unit.add(setKnob);
  const relayKnob = makeKnob(0.0075, 0.01);
  relayKnob.position.set(-0.035, -0.052, fz);
  unit.add(relayKnob);

  // клавіша мережі
  const switchGroup = new THREE.Group();
  const swFrame = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 0.004), materials.blackPlastic);
  switchGroup.add(swFrame);
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.026, 0.008), materials.greenSwitch);
  rocker.position.z = 0.004;
  switchGroup.add(rocker);
  const swLight = new THREE.MeshStandardMaterial({ color: 0x1e9a4c, emissive: 0x20ff70, emissiveIntensity: 0, roughness: 0.35 });
  rocker.material = swLight;
  switchGroup.position.set(0.04, -0.052, fz + 0.001);
  unit.add(switchGroup);

  // інтерактивність
  setKnob.traverse((o) => o.isMesh && ((o.userData.interactive = 'setKnob'), (o.userData.part = 'setKnob')));
  relayKnob.traverse((o) => o.isMesh && ((o.userData.interactive = 'relayKnob'), (o.userData.part = 'relayKnob')));
  switchGroup.traverse((o) => o.isMesh && ((o.userData.interactive = 'switch'), (o.userData.part = 'switch')));
  [box, front, bridge, display, bezel, ledY, ledR].forEach((m) => (m.userData.part = 'thermostat'));

  // нагрівач і насос, занурені у воду
  const below = new THREE.Group();
  const pumpTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 20), materials.steel);
  pumpTube.position.set(0.035, -unitH / 2 - 0.075, 0.0);
  below.add(pumpTube);
  const helixPts = [];
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2 * 5;
    helixPts.push(new THREE.Vector3(-0.025 + Math.cos(a) * 0.022, -unitH / 2 - 0.02 - (i / 120) * 0.12, Math.sin(a) * 0.022));
  }
  const heater = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 240, 0.0028, 8),
    materials.steel,
  );
  below.add(heater);
  const heaterLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 8), materials.steel);
  heaterLegs.position.set(-0.025 + 0.022, -unitH / 2 - 0.01, 0);
  below.add(heaterLegs);
  below.traverse((o) => o.isMesh && (o.userData.part = 'thermostat'));
  unit.add(below);

  // патрубки праворуч
  const nozzles = [];
  for (const y of [-0.06, -0.035]) {
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 12), materials.steel);
    n.rotation.z = Math.PI / 2;
    n.position.set(unitW / 2 + 0.02, y, -0.02);
    unit.add(n);
    nozzles.push(n);
  }

  const unitY = baseY + L.bathH + 0.012 + unitH / 2;
  unit.position.set(bx + 0.03, unitY, bz - 0.0);
  group.add(unit);

  // --- шланги до сорочки ---
  const nIn = new THREE.Vector3(bx + 0.03 + unitW / 2 + 0.04, unitY - 0.06, bz - 0.02);
  const nOut = new THREE.Vector3(bx + 0.03 + unitW / 2 + 0.04, unitY - 0.035, bz - 0.02);
  const hoseIn = makeHoseMesh(
    [
      nIn,
      nIn.clone().add(new THREE.Vector3(0.06, -0.02, 0.0)),
      new THREE.Vector3(-0.32, 0.86, -0.02),
      new THREE.Vector3(-0.2, 0.98, 0.02),
      anchors.jacketIn.clone().add(new THREE.Vector3(-0.06, -0.03, 0.0)),
      anchors.jacketIn,
    ],
    0.0055,
  );
  const hoseOut = makeHoseMesh(
    [
      nOut,
      nOut.clone().add(new THREE.Vector3(0.07, 0.01, -0.01)),
      new THREE.Vector3(-0.3, 1.02, -0.06),
      new THREE.Vector3(-0.19, 1.25, -0.02),
      anchors.jacketOut.clone().add(new THREE.Vector3(-0.07, 0.02, 0.0)),
      anchors.jacketOut,
    ],
    0.0055,
  );
  [hoseIn, hoseOut].forEach((h) => {
    h.userData.part = 'thermostat';
    group.add(h);
  });

  // --- оновлення ---
  let dispTimer = 0;
  let lastText = '';
  let ripplePhase = 0;
  function drawDisplay(on, setC, waterC) {
    const text = on ? `${setC.toFixed(1)}|${waterC.toFixed(1)}` : 'off';
    if (text === lastText) return;
    lastText = text;
    const g = dispCanvas.getContext('2d');
    g.fillStyle = on ? '#0b1a10' : '#0c0d0d';
    g.fillRect(0, 0, 512, 224);
    if (on) {
      g.fillStyle = '#7dffa8';
      g.font = 'bold 40px "Courier New", monospace';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText('SET', 20, 56);
      g.fillText('H2O', 20, 160);
      g.textAlign = 'right';
      g.font = 'bold 88px "Courier New", monospace';
      g.fillText(setC.toFixed(1), 420, 60);
      g.fillStyle = '#ffd27d';
      g.fillText(waterC.toFixed(1), 420, 164);
      g.font = 'bold 40px "Courier New", monospace';
      g.fillText('°C', 500, 164);
      g.fillStyle = '#7dffa8';
      g.fillText('°C', 500, 60);
    }
    dispTex.needsUpdate = true;
  }

  /**
   * @param {object} state стан фізики (Tw, u, tripped)
   * @param {object} controls керування (power, setpointC, relayLimitC)
   * @param {number} realTime с, для блимання індикатора
   * @param {number} dt с реального часу
   */
  function update(state, controls, realTime, dt) {
    setKnob.rotation.z = -knobAngle(controls.setpointC, THERMAL.SETPOINT_MIN_C, THERMAL.SETPOINT_MAX_C);
    relayKnob.rotation.z = -knobAngle(controls.relayLimitC, THERMAL.RELAY_MIN_C, THERMAL.RELAY_MAX_C);
    rocker.rotation.x = controls.power ? -0.25 : 0.25;
    swLight.emissiveIntensity = controls.power ? 0.6 : 0;
    // жовтий: широтно-імпульсне вмикання нагрівача
    const heating = controls.power && !state.tripped && state.u > 0.01;
    const phase = (realTime / 2) % 1;
    yellow.emissiveIntensity = heating && (state.u > 0.97 || phase < state.u) ? 2.2 : 0;
    red.emissiveIntensity = controls.power && state.tripped ? 2.2 : 0;
    dispTimer -= dt;
    if (dispTimer <= 0) {
      dispTimer = 0.25;
      drawDisplay(controls.power, controls.setpointC, state.Tw - 273.15);
    }
    if (controls.power) {
      ripplePhase += dt;
      ripples.offset.set(ripplePhase * 0.05, ripplePhase * 0.031);
    }
  }

  return { group, update, unit };
}
