import * as THREE from 'three';
import { Y_MIN, Y_MAX } from './physics/apparatus.js';
import { THERMAL } from './physics/thermal.js';

function isShown(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

/**
 * Миша й коліщатко над 3D-виглядом: каретка, лінійка, покажчик, ручки та клавіша термостата,
 * кліки по приладах, підписи частин. Обробники ставляться у фазі перехоплення на контейнер,
 * тому OrbitControls не отримує подій, які вже оброблено тут.
 */
export function createInteraction(lab) {
  const { viewport, camera, sceneParts } = lab;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointer = { x: 0, y: 0, inside: false };

  let interactive = [];
  let labeled = [];
  function collect() {
    interactive = [];
    labeled = [];
    sceneParts.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.interactive) interactive.push(o);
      if (o.userData.part) labeled.push(o);
    });
  }
  collect();

  function setRay(e) {
    const r = viewport.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    ndc.set((pointer.x / r.width) * 2 - 1, -(pointer.y / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray;
  }

  function pick(list) {
    const hits = raycaster.intersectObjects(list, false);
    for (const h of hits) if (isShown(h.object)) return h;
    return null;
  }

  let drag = null;

  function verticalPlaneThrough(point) {
    const n = new THREE.Vector3();
    camera.getWorldDirection(n);
    n.y = 0;
    if (n.lengthSq() < 1e-6) n.set(0, 0, -1);
    n.normalize();
    return new THREE.Plane().setFromNormalAndCoplanarPoint(n, point);
  }

  function startDrag(kind, hit, e) {
    const plane = verticalPlaneThrough(hit.point);
    drag = { kind, plane, startY: hit.point.y, startClientY: e.clientY, moved: false };
    if (kind === 'carriage') drag.v0 = lab.controls.y;
    if (kind === 'ruler') drag.v0 = lab.ruler.state.bottomY;
    if (kind === 'cursor') drag.v0 = sceneParts.stand.cursor.position.y;
    if (kind === 'setKnob') drag.v0 = lab.controls.setpointC;
    if (kind === 'relayKnob') drag.v0 = lab.controls.relayLimitC;
    viewport.setPointerCapture?.(e.pointerId);
    viewport.style.cursor = 'grabbing';
  }

  const snapHalf = (v) => Math.round(v * 2) / 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const onCanvas = (e) => e.target === lab.canvas;

  function onDown(e) {
    if (e.button !== 0 || !onCanvas(e)) return;
    const ray = setRay(e);
    // ставимо мітку на лінійці
    if (lab.markers.state.placing !== null) {
      if (lab.markers.placeAt(ray)) {
        lab.onMarkPlaced();
        e.stopPropagation();
        e.preventDefault();
        return;
      }
    }
    const hit = pick(interactive);
    if (!hit) return;
    const kind = hit.object.userData.interactive;
    e.stopPropagation();
    e.preventDefault();
    if (kind === 'switch') {
      lab.togglePower();
      return;
    }
    if (kind === 'thermometer' || kind === 'barometer') {
      drag = { kind, click: true, x: e.clientX, y: e.clientY };
      return;
    }
    startDrag(kind, hit, e);
  }

  function onMove(e) {
    const ray = setRay(e);
    pointer.inside = true;
    if (drag && !drag.click) {
      e.stopPropagation();
      drag.moved = true;
      if (drag.kind === 'setKnob' || drag.kind === 'relayKnob') {
        const dv = (drag.startClientY - e.clientY) * 0.1; // 0,1 °C на піксель
        if (drag.kind === 'setKnob') {
          lab.controls.setpointC = clamp(snapHalf(drag.v0 + dv), THERMAL.SETPOINT_MIN_C, THERMAL.SETPOINT_MAX_C);
        } else {
          lab.controls.relayLimitC = clamp(Math.round(drag.v0 + dv), THERMAL.RELAY_MIN_C, THERMAL.RELAY_MAX_C);
        }
        return;
      }
      const p = new THREE.Vector3();
      if (!ray.intersectPlane(drag.plane, p)) return;
      const dy = p.y - drag.startY;
      if (drag.kind === 'carriage') lab.controls.y = clamp(drag.v0 + dy, Y_MIN, Y_MAX);
      if (drag.kind === 'ruler') lab.ruler.setBottom(drag.v0 + dy);
      if (drag.kind === 'cursor') sceneParts.stand.setCursor(drag.v0 + dy);
      return;
    }
    if (onCanvas(e)) hover(e);
    else lab.tooltip.hide();
  }

  function onUp(e) {
    if (!drag) return;
    if (drag.click) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) lab.closeUp(drag.kind);
    }
    drag = null;
    viewport.style.cursor = '';
  }

  function onWheel(e) {
    if (!onCanvas(e)) return;
    setRay(e);
    const hit = pick(interactive);
    if (!hit) return;
    const kind = hit.object.userData.interactive;
    const dir = e.deltaY < 0 ? 1 : -1;
    const fine = e.shiftKey ? 10 : 1;
    let handled = true;
    if (kind === 'carriage') lab.controls.y = clamp(lab.controls.y + dir * 0.001 * fine, Y_MIN, Y_MAX);
    else if (kind === 'ruler') lab.ruler.move(dir * 0.0005 * fine);
    else if (kind === 'cursor') sceneParts.stand.setCursor(sceneParts.stand.cursor.position.y + dir * 0.0005 * fine);
    else if (kind === 'setKnob')
      lab.controls.setpointC = clamp(lab.controls.setpointC + dir * 0.5, THERMAL.SETPOINT_MIN_C, THERMAL.SETPOINT_MAX_C);
    else if (kind === 'relayKnob')
      lab.controls.relayLimitC = clamp(lab.controls.relayLimitC + dir, THERMAL.RELAY_MIN_C, THERMAL.RELAY_MAX_C);
    else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  let hoverTimer = 0;
  function hover(e) {
    const now = performance.now();
    if (now - hoverTimer < 40) return;
    hoverTimer = now;
    const hit = pick(interactive);
    if (lab.markers.state.placing !== null) viewport.style.cursor = 'crosshair';
    else if (hit) {
      const k = hit.object.userData.interactive;
      viewport.style.cursor = k === 'switch' || k === 'thermometer' || k === 'barometer' ? 'pointer' : 'grab';
    } else viewport.style.cursor = '';
    if (!lab.settings.labels) {
      lab.tooltip.hide();
      return;
    }
    const lh = hit ?? pick(labeled);
    if (lh) lab.tooltip.show(lh.object.userData.part, e.clientX, e.clientY);
    else lab.tooltip.hide();
  }

  function onLeave() {
    pointer.inside = false;
    lab.tooltip.hide();
  }

  viewport.addEventListener('pointerdown', onDown, { capture: true });
  viewport.addEventListener('pointermove', onMove, { capture: true });
  viewport.addEventListener('pointerup', onUp, { capture: true });
  viewport.addEventListener('pointercancel', onUp, { capture: true });
  viewport.addEventListener('wheel', onWheel, { capture: true, passive: false });
  viewport.addEventListener('pointerleave', onLeave);

  return {
    pointer,
    collect,
    get dragging() {
      return drag !== null;
    },
    dispose() {
      viewport.removeEventListener('pointerdown', onDown, { capture: true });
      viewport.removeEventListener('pointermove', onMove, { capture: true });
      viewport.removeEventListener('pointerup', onUp, { capture: true });
      viewport.removeEventListener('pointercancel', onUp, { capture: true });
      viewport.removeEventListener('wheel', onWheel, { capture: true });
      viewport.removeEventListener('pointerleave', onLeave);
    },
  };
}
