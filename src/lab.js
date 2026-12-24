import * as THREE from 'three';
import { t } from './i18n/index.js';
import { el, fmt } from './ui/dom.js';
import { createSession, createState, defaultControls, step, observe } from './physics/index.js';
import { buildScene } from './scene/index.js';
import { createCameraRig } from './scene/cameraRig.js';
import { setGlassQuality } from './scene/materials.js';
import { setMaxAnisotropy } from './scene/textures.js';
import { LAYOUT as L } from './scene/layout.js';
import { buildRuler } from './tools/ruler.js';
import { Magnifier } from './tools/magnifier.js';
import { createMarkers } from './tools/markers.js';
import { modeById } from './modes/index.js';
import { createTopbar } from './ui/topbar.js';
import { createJournal } from './ui/journal.js';
import { createChart } from './ui/chart.js';
import { createTaskPanel, createToasts, createStatusBar } from './ui/hints.js';
import { createSettings, createTeacherPanel } from './ui/settings.js';
import { createToolbar, createMarksPanel } from './ui/toolbar.js';
import { createInteraction } from './interaction.js';

const SETTINGS_KEY = 'lab01:settings';
const MODE_KEY = 'lab01:mode';

function loadSettings() {
  const defaults = { indicator: true, expansion: true, glass: true, shadows: true, labels: false, magnifier: true };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') };
  } catch {
    return defaults;
  }
}

/** Вібрація від насоса: меніск ледь тремтить (±0,2 мм), лише коли насос працює. */
function pumpJitter(time, amp) {
  return amp * (0.6 * Math.sin(time * 2 * Math.PI * 9.3) + 0.4 * Math.sin(time * 2 * Math.PI * 13.1 + 1.3));
}

export class Lab {
  /**
   * @param {HTMLElement} container
   * @param {{onMenu?: () => void}} [options] onMenu — перехід до стартового меню
   */
  constructor(container, { onMenu } = {}) {
    this.container = container;
    this.onMenu = onMenu;
    this.paused = false;
    this.settings = loadSettings();
    this.speed = 1;
    this.realTime = 0;
    this.jitterAmp = 0;
    this.lastMove = 0;
    this.lastLens = 0;
    this.lastRender = 0;
    this.fpsTime = 0;
    this.fpsFrames = 0;
    this.reachedSetpoint = false;
    this.buildDom();
    this.buildThree();
    this.newSetup(false);
    this.buildUi();
    this.interaction = createInteraction(this);
    this.bindKeys();
    this.setMode(localStorage.getItem(MODE_KEY) ?? 'boyle');
    this.setView('all', true);
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
    this.toasts.show(t('hints.controls'), 9000);
  }

  // ---------- побудова ----------

  buildDom() {
    this.root = el('div', { class: 'lab01' });
    this.viewport = el('div', { class: 'viewport' });
    this.sidebar = el('aside', { class: 'sidebar' });
    this.main = el('div', { class: 'main' }, this.viewport, this.sidebar);
    this.container.append(this.root);
    this.topbarHost = el('div');
    this.root.append(this.topbarHost, this.main);
    this.tooltipEl = el('div', { class: 'tooltip hidden' });
    this.viewport.append(this.tooltipEl);
    this.tooltip = {
      show: (part, x, y) => {
        const r = this.viewport.getBoundingClientRect();
        this.tooltipEl.textContent = t(`parts.${part}`);
        this.tooltipEl.style.left = `${x - r.left + 14}px`;
        this.tooltipEl.style.top = `${y - r.top + 14}px`;
        this.tooltipEl.classList.remove('hidden');
      },
      hide: () => this.tooltipEl.classList.add('hidden'),
    };
  }

  buildThree() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Роздільність залежить від того, що відбувається на екрані (див. updateQuality)
    this.resetRatios();
    this.pixelRatio = this.fullRatio;
    renderer.setPixelRatio(this.pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = this.settings.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // Тіні перераховуємо лише тоді, коли щось зсунулося (каретка, лінійка, покажчик)
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    this.viewport.prepend(this.canvas);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.01, 30);
    this.sceneParts = buildScene(renderer);
    this.scene = this.sceneParts.scene;
    this.rig = createCameraRig(this.camera, this.canvas);

    this.ruler = buildRuler();
    this.scene.add(this.ruler.group);
    this.markers = createMarkers(this.ruler);
    this.magnifier = new Magnifier(renderer);
    this.magnifier.enabled = this.settings.magnifier;

    setGlassQuality(this.scene, this.settings.glass);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.viewport);
    this.resize();
  }

  buildUi() {
    this.topbar = createTopbar(this.topbarHost, {
      onMenu: this.onMenu,
      onMode: (id) => this.setMode(id),
      onSettings: () => this.settingsPanel.toggle(),
    });
    this.toolbar = createToolbar(this.viewport, {
      viewAll: () => this.setView('all'),
      viewTube: () => this.setView('tube'),
      viewReservoir: () => this.setView('reservoir'),
      viewThermostat: () => this.setView('thermostat'),
      ruler: () => this.toggleRuler(),
      rulerSide: () => this.toggleRulerSide(),
      mark1: () => this.startMark(0),
      mark2: () => this.startMark(1),
      eyeLevel: () => this.eyeLevel(),
      magnifier: () => this.setSetting('magnifier', !this.settings.magnifier),
      labels: () => this.setSetting('labels', !this.settings.labels),
    });
    this.toasts = createToasts(this.viewport);
    this.settingsPanel = createSettings(this.viewport, this.settings, {
      onChange: (k, v) => this.setSetting(k, v),
      onNewSetup: () => this.newSetup(true),
    });
    this.teacher = createTeacherPanel(this.viewport);

    this.taskPanel = createTaskPanel(this.sidebar);
    this.marksPanel = createMarksPanel(this.sidebar, {
      onMark: (i) => this.startMark(i),
      onClear: () => this.markers.clear(),
      onToL: () => this.writeDiff('l'),
      onToH: () => this.writeDiff('h'),
    });
    const jSection = el('section', { class: 'section' }, el('div', { class: 'section-head static' }, t('journal.title')));
    const jBody = el('div', { class: 'section-body' });
    jSection.append(jBody);
    const cSection = el('section', { class: 'section' }, el('div', { class: 'section-head static' }, t('chart.title')));
    const cBody = el('div', { class: 'section-body' });
    cSection.append(cBody);
    this.sidebar.append(jSection, cSection);
    this.chart = createChart(cBody);
    this.journal = createJournal(jBody, { onChange: (j) => this.chart.setRows(j.computedRows()) });

    this.status = createStatusBar(this.root, { onSpeed: (s) => this.setSpeed(s) });
    this.setSpeed(1);

    this.markers.onChange((m) => {
      this.marksPanel.update(m);
      this.toolbar.setActive('mark1', m.state.placing === 0);
      this.toolbar.setActive('mark2', m.state.placing === 1);
      this.marksPanel.setHint(
        m.state.placing !== null ? t('marks.placing', { mark: `М${m.state.placing + 1}` }) : '',
      );
    });
    this.markers.refresh();
    this.syncToolbar();
  }

  // ---------- фізика та сесія ----------

  newSetup(keepControls) {
    const session = createSession();
    const prev = this.controls;
    this.controls = defaultControls(session);
    this.controls.expansion = this.settings.expansion;
    if (keepControls && prev) {
      this.controls.y = 0;
    }
    this.state = createState(session, this.controls);
    this.reachedSetpoint = false;
    this.lastTripped = false;
  }

  togglePower() {
    this.controls.power = !this.controls.power;
    this.reachedSetpoint = false;
  }

  setSpeed(s) {
    this.speed = s;
    this.status?.setSpeed(s);
  }

  // ---------- режими ----------

  setMode(id) {
    this.mode = modeById(id);
    localStorage.setItem(MODE_KEY, this.mode.id);
    this.topbar.setMode(this.mode.id);
    this.taskPanel.setMode(this.mode);
    this.chart.setMode(this.mode);
    this.journal.setMode(this.mode);
  }

  setSetting(key, value) {
    this.settings[key] = value;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    if (key === 'expansion') this.controls.expansion = value;
    if (key === 'glass') {
      this.autoSimpleGlass = false;
      setGlassQuality(this.scene, value);
    }
    if (key === 'shadows') {
      this.renderer.shadowMap.enabled = value;
      this.renderer.shadowMap.needsUpdate = true;
      this.scene.traverse((o) => {
        if (o.material) o.material.needsUpdate = true;
      });
    }
    if (key === 'magnifier') this.magnifier.enabled = value;
    if (key === 'labels' && !value) this.tooltip.hide();
    this.syncToolbar();
  }

  syncToolbar() {
    if (!this.toolbar) return;
    this.toolbar.setActive('ruler', this.ruler.visible);
    this.toolbar.setActive('magnifier', this.settings.magnifier);
    this.toolbar.setActive('labels', this.settings.labels);
    this.toolbar.setText(
      'rulerSide',
      this.ruler.state.side === 'tube' ? t('tools.rulerToReservoir') : t('tools.rulerToTube'),
    );
    for (const k of ['rulerSide', 'mark1', 'mark2', 'eyeLevel', 'magnifier']) {
      this.toolbar.setDisabled(k, !this.ruler.visible);
    }
  }

  // ---------- інструменти ----------

  toggleRuler() {
    const v = !this.ruler.visible;
    if (v && this.ruler.state.bottomY === 1.0) {
      // поставити лінійку так, щоб було видно і верх трубки, і меніск
      const obs = observe(this.state, this.controls);
      this.ruler.setBottom(Math.round((obs.zt - 0.2) * 100) / 100);
    }
    this.ruler.setVisible(v);
    if (!v) this.markers.cancel();
    if (v) this.toasts.once('meniscus', 9000);
    this.syncToolbar();
  }

  toggleRulerSide() {
    if (!this.ruler.visible) return;
    this.ruler.setSide(this.ruler.state.side === 'tube' ? 'reservoir' : 'tube');
    this.syncToolbar();
  }

  startMark(i) {
    if (!this.ruler.visible) {
      this.toasts.show(t('marks.needRuler'));
      return;
    }
    this.markers.startPlacing(i);
  }

  onMarkPlaced() {
    // Якщо дивилися помітно згори або знизу — підказати про паралакс
    const y = this.markers.lastMarkWorldY();
    if (y !== null && Math.abs(this.camera.position.y - y) > 0.03) this.toasts.once('parallax', 10000);
  }

  writeDiff(key) {
    const d = this.markers.diff;
    if (d === null) {
      this.toasts.show(t('marks.noBoth'));
      return;
    }
    this.journal.setDraft(key, fmt(d, 1));
  }

  /** Камера на висоту мітки, погляд горизонтально на лінійку: прибираємо паралакс. */
  eyeLevel() {
    const y = this.markers.lastMarkWorldY();
    if (y === null) {
      this.toasts.show(t('marks.needMark'));
      return;
    }
    const target = new THREE.Vector3(this.ruler.group.position.x + 0.004, y, L.rulerZ - 0.035);
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.rig.controls.target);
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    const dist = Math.min(0.45, Math.max(0.2, dir.length()));
    dir.normalize().multiplyScalar(dist);
    this.rig.flyTo(target.clone().add(dir), target, 0.8);
  }

  // ---------- вигляди ----------

  setView(name, instant = false) {
    const obs = observe(this.state, this.controls);
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const views = {
      all: [V(0.42, 1.28, 2.35), V(-0.2, 0.92, 0)],
      tube: [V(L.tubeX + 0.06, obs.zt + 0.03, L.tubeZ + 0.36), V(L.tubeX, obs.zt + 0.02, L.tubeZ)],
      reservoir: [V(L.resX + 0.07, obs.zr + 0.03, L.resZ + 0.36), V(L.resX, obs.zr, L.resZ)],
      thermostat: [V(L.bathX + 0.2, 1.2, 0.85), V(L.bathX + 0.05, 0.92, 0)],
    };
    const [p, tg] = views[name];
    if (instant) this.rig.jumpTo(p, tg);
    else this.rig.flyTo(p, tg);
  }

  closeUp(kind) {
    if (kind === 'thermometer') {
      const th = this.sceneParts.thermometer;
      const reading = this.state.Tth + this.state.session.thermometerOffset - 273.15;
      const y = th.yForTemp(reading);
      const tg = new THREE.Vector3(L.thermometerX, y, L.thermometerZ);
      this.rig.flyTo(tg.clone().add(new THREE.Vector3(0.0, 0.005, 0.13)), tg);
    } else if (kind === 'barometer') {
      const f = this.sceneParts.barometer.focus;
      this.rig.flyTo(f.clone().add(new THREE.Vector3(0, 0, 0.34)), f);
    }
  }

  // ---------- клавіатура ----------

  bindKeys() {
    this.onKey = (e) => {
      if (this.paused) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.shiftKey && (e.code === 'KeyT')) {
        const on = this.teacher.toggle();
        this.toasts.show(on ? t('hints.teacherOn') : t('hints.teacherOff'), 2000);
        return;
      }
      if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) this.toggleRuler();
      else if (e.code === 'Escape') this.markers.cancel();
      else if ((e.code === 'ArrowUp' || e.code === 'ArrowDown') && this.ruler.visible) {
        this.ruler.move((e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 0.005 : 0.0005));
        e.preventDefault();
      } else return;
    };
    window.addEventListener('keydown', this.onKey);
  }

  // ---------- пауза ----------

  /** Зупинити час і малювання, поки відкрито меню або підготовку. */
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.renderer.setAnimationLoop(null);
    this.tooltip.hide();
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.clock.getDelta(); // час паузи не потрапляє в дослід
    this.fpsTime = 0;
    this.fpsFrames = 0;
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- кадр ----------

  resize() {
    const w = this.viewport.clientWidth || 1;
    const h = this.viewport.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.frameKey = null;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.chart?.redraw();
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.realTime += dt;
    const { state, controls, sceneParts: P } = this;

    step(state, controls, dt * this.speed);
    const obs = observe(state, controls);

    // підказки під час досліду
    if (state.tripped && !this.lastTripped) this.toasts.show(t('hints.relay'), 9000);
    this.lastTripped = state.tripped;
    if (controls.power && !this.reachedSetpoint && Math.abs(state.Tw - 273.15 - controls.setpointC) < 0.15) {
      this.reachedSetpoint = true;
      if (Math.abs(state.Tg - state.Tw) > 0.5) this.toasts.once('gasLag', 10000);
    }

    // візуалізація: тремтіння меніска від насоса (±0,2 мм)
    this.jitterAmp += ((controls.power ? 0.00018 : 0) - this.jitterAmp) * Math.min(1, dt * 2);
    const jt = pumpJitter(this.realTime, this.jitterAmp);
    P.tube.setLevel(obs.zt + jt);
    P.reservoir.setY(controls.y);
    P.reservoir.setLevel(obs.zr + jt * 0.3);
    P.hose.update(P.reservoir.bottomAnchor());
    P.tube.update(dt, controls.power);
    P.thermostat.update(state, controls, this.realTime, dt);
    P.thermometer.setReading(obs.thermometer - 273.15);
    P.barometer.setPressure(obs.P_atm);

    this.statusTimer = (this.statusTimer ?? 0) - dt;
    if (this.statusTimer <= 0) {
      this.statusTimer = 0.2;
      this.status.update({
        t: state.t,
        settled: obs.settled,
        thermalSettled: obs.thermalSettled,
        indicator: this.settings.indicator,
      });
    }
    this.teacher.update(dt, state, controls, obs);

    this.rig.controls.enabled = !this.interaction.dragging;
    this.rig.update(dt);

    const shadowKey = `${controls.y.toFixed(4)}|${this.ruler.visible}|${this.ruler.state.bottomY.toFixed(4)}|${this.ruler.state.side}|${P.stand.cursor.position.y.toFixed(4)}`;
    if (shadowKey !== this.shadowKey) {
      this.shadowKey = shadowKey;
      this.renderer.shadowMap.needsUpdate = true;
    }
    const ptr = this.interaction.pointer;
    this.magnifier.active = this.ruler.visible && ptr.inside && !this.rig.flying;
    this.updateQuality(dt, obs, ptr);
    if (!this.needsRender(obs, shadowKey, ptr)) return;
    this.renderer.render(this.scene, this.camera);
    this.magnifier.setPointer(ptr.x, ptr.y);
    this.magnifier.render(this.scene, this.camera, this.viewport.clientWidth, this.viewport.clientHeight);
  }

  /**
   * Чи змінилося щось на екрані. Нерухому сцену не перемальовуємо: це береже батарею,
   * а готовий кадр лишається чітким. Раз на пів секунди малюємо про всяк випадок.
   */
  needsRender(obs, shadowKey, ptr) {
    const { state, controls } = this;
    const key = [
      shadowKey,
      ...this.camera.position.toArray().map((v) => v.toFixed(5)),
      ...this.camera.quaternion.toArray().map((v) => v.toFixed(6)),
      obs.zt.toFixed(6),
      obs.thermometer.toFixed(2),
      (obs.P_atm / 10).toFixed(0),
      controls.setpointC,
      controls.relayLimitC,
      state.tripped,
      this.ruler.state.marks.join(),
      this.settings.glass,
      this.settings.shadows,
      this.magnifier.enabled && this.magnifier.active ? `${ptr.x},${ptr.y}` : '',
    ].join('|');
    const same = this.activity === 'still' && key === this.frameKey && this.realTime - this.lastRender < 0.5;
    if (same) return false;
    this.frameKey = key;
    this.lastRender = this.realTime;
    return true;
  }

  setPixelRatio(ratio) {
    if (Math.abs(ratio - this.pixelRatio) < 1e-3) return;
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.frameKey = null;
  }

  resetRatios() {
    this.fullRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.liveRatio = this.fullRatio;
    this.moveRatio = Math.min(this.fullRatio, 1.5);
  }

  /**
   * Що відбувається на екрані:
   * move — рухається камера або деталь; live — камера стоїть, але тече вода, коливається ртуть
   * або їздить лупа; still — нічого не змінюється.
   */
  currentActivity(obs, ptr) {
    const now = this.realTime;
    const pose = `${this.camera.position.toArray().map((v) => v.toFixed(4))}|${this.camera.quaternion.toArray().map((v) => v.toFixed(5))}`;
    if (pose !== this.cameraPose || this.interaction.dragging) this.lastMove = now;
    this.cameraPose = pose;
    if (now - this.lastMove < 0.15) return 'move';

    const lens = this.magnifier.enabled && this.magnifier.active ? `${ptr.x},${ptr.y}` : '';
    if (lens !== this.lensPose) this.lastLens = now;
    this.lensPose = lens;
    const animated = this.controls.power || this.sceneParts.tube.flowing || !obs.settled;
    return animated || now - this.lastLens < 0.15 ? 'live' : 'still';
  }

  /**
   * Роздільність кадру. still — повна роздільність екрана, щоб поділки читалися і здалеку;
   * live і move підлаштовуються під частоту кадрів цього комп’ютера.
   */
  updateQuality(dt, obs, ptr) {
    if (Math.min(window.devicePixelRatio || 1, 2) !== this.fullRatio) this.resetRatios(); // інший екран
    const activity = this.currentActivity(obs, ptr);
    if (activity !== this.activity) {
      this.activity = activity;
      this.fpsTime = 0;
      this.fpsFrames = 0;
    } else if (activity !== 'still' && !document.hidden) {
      this.fpsTime += dt;
      this.fpsFrames += 1;
      if (this.fpsTime >= 0.5) {
        this.fps = this.fpsFrames / this.fpsTime;
        this.fpsTime = 0;
        this.fpsFrames = 0;
        if (activity === 'move') this.tuneMove();
        else this.tuneLive();
      }
    }
    // Прохід заломлення у склі найдорожчий: повна роздільність лише для нерухомого кадру
    this.renderer.transmissionResolutionScale = activity === 'still' ? 1 : 0.5;
    this.setPixelRatio({ still: this.fullRatio, live: this.liveRatio, move: this.moveRatio }[activity]);
  }

  tuneMove() {
    if (this.fps < 40 && this.moveRatio > 1) this.moveRatio = Math.max(1, this.moveRatio - 0.25);
    else if (this.fps > 57 && this.moveRatio < this.fullRatio) this.moveRatio = Math.min(this.fullRatio, this.moveRatio + 0.1);
    else if (this.fps < 30 && this.settings.glass && !this.autoSimpleGlass) {
      // Останній крок: якщо навіть за мінімальної роздільності повільно — спростити скло
      this.autoSimpleGlass = true;
      setGlassQuality(this.scene, false);
    }
  }

  /** Камера стоїть, тож чіткість важливіша за плавність: знижуємо роздільність лише нижче 22 кадрів. */
  tuneLive() {
    if (this.fps < 22) this.liveRatio = Math.max(Math.min(1.25, this.fullRatio), this.liveRatio - 0.25);
    else if (this.fps > 45 && this.liveRatio < this.fullRatio) this.liveRatio = Math.min(this.fullRatio, this.liveRatio + 0.25);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.interaction.dispose();
    window.removeEventListener('keydown', this.onKey);
    this.resizeObserver.disconnect();
    this.rig.controls.dispose();
    this.magnifier.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    });
    this.renderer.dispose();
    this.root.remove();
  }
}
