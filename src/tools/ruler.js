import * as THREE from 'three';
import { LAYOUT as L } from '../scene/layout.js';
import { rulerTexture, labelTexture } from '../scene/textures.js';

const MARK_COLORS = ['#1a56c4', '#c4261a'];

/**
 * Металева лінійка 50 см. Стоїть вертикально за 1–2 см перед трубкою (або резервуаром),
 * тому, якщо дивитися не на рівні очей, виникає справжній паралакс.
 * Локальні координати: x = 0 — робочий (правий) край зі штрихами, y = 0 — позначка «0».
 */
export function buildRuler() {
  const group = new THREE.Group();
  group.name = 'ruler';
  const W = L.rulerWidth;
  const H = L.rulerLength;
  const T = 0.0008;

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshStandardMaterial({ map: rulerTexture(H, W), metalness: 0.35, roughness: 0.42 }),
  );
  face.position.set(-W / 2, H / 2, T / 2 + 0.0001);
  group.add(face);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(W, H, T),
    new THREE.MeshStandardMaterial({ color: 0xaeb4ba, metalness: 0.85, roughness: 0.3 }),
  );
  body.position.set(-W / 2, H / 2, 0);
  body.castShadow = true;
  group.add(body);
  // підставка-тримач унизу
  const foot = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.006, 0.012, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x33363a, metalness: 0.5, roughness: 0.5 }),
  );
  foot.position.set(-W / 2, -0.004, -0.003);
  group.add(foot);
  [face, body, foot].forEach((m) => {
    m.userData.interactive = 'ruler';
    m.userData.part = 'ruler';
  });

  // Мітки студента: риска впоперек лінійки + підпис
  const marks = [0, 1].map((i) => {
    const g = new THREE.Group();
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 0.012, 0.00035),
      new THREE.MeshBasicMaterial({ color: MARK_COLORS[i], depthTest: true }),
    );
    line.position.set(-W / 2 + 0.006, 0, 0.0007);
    g.add(line);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.012, 0.006),
      new THREE.MeshBasicMaterial({ map: labelTexture(`М${i + 1}`, MARK_COLORS[i]), transparent: true }),
    );
    label.position.set(-W - 0.007, 0.0035, 0.0007);
    g.add(label);
    g.visible = false;
    group.add(g);
    return g;
  });

  const state = {
    side: 'tube',
    bottomY: 1.0,
    visible: false,
    marks: [null, null], // відліки в мм за шкалою лінійки
  };
  group.visible = false;

  function place() {
    const edgeX = state.side === 'tube' ? L.rulerEdgeAtTube : L.rulerEdgeAtReservoir;
    group.position.set(edgeX, state.bottomY, L.rulerZ);
  }
  place();

  const api = {
    group,
    state,
    get visible() {
      return state.visible;
    },
    setVisible(v) {
      state.visible = v;
      group.visible = v;
    },
    setSide(side) {
      state.side = side;
      place();
    },
    setBottom(y) {
      state.bottomY = Math.min(1.75 - H + 0.3, Math.max(0.35, y));
      place();
    },
    move(dy) {
      api.setBottom(state.bottomY + dy);
    },
    /** Відлік за лінійкою (мм) для світової висоти y. */
    readingAt(y) {
      return (y - state.bottomY) * 1000;
    },
    worldYOf(readingMm) {
      return state.bottomY + readingMm / 1000;
    },
    /**
     * Перетин променя зору з площиною шкали лінійки.
     * Влучання зараховується й трохи правіше робочого краю: туди студент клікає,
     * суміщаючи поглядом меніск зі штрихами.
     * @returns {number|null} відлік у мм
     */
    hitReading(ray) {
      if (!state.visible) return null;
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(L.rulerZ + 0.0005));
      const p = new THREE.Vector3();
      if (!ray.intersectPlane(plane, p)) return null;
      const lx = p.x - group.position.x;
      const ly = p.y - group.position.y;
      if (lx < -W - 0.005 || lx > 0.035) return null;
      if (ly < 0 || ly > H) return null;
      return ly * 1000;
    },
    setMark(i, readingMm) {
      state.marks[i] = readingMm;
      marks[i].visible = readingMm !== null;
      if (readingMm !== null) marks[i].position.set(0, readingMm / 1000, 0);
    },
  };
  return api;
}
