import { describe, it, expect } from 'vitest';
import {
  S,
  S_R,
  G,
  R_GAS,
  Z_TOP,
  Z_TUBE_BOTTOM,
  Z_RES_BOTTOM0,
  NU_DEFAULT,
  MMHG,
  MERCURY_CONST,
  rhoHg,
  equilibrium,
  carriageForH,
  reservoirLevel,
  createSession,
  createState,
  defaultControls,
  step,
  observe,
} from '../src/physics/index.js';

const P_ATM = 760 * MMHG;
const T = 290;

/** Об’єм ртуті, обчислений за геометрією (трубка + резервуар; гнучка трубка стала). */
function mercuryVolume(zt, zr, y) {
  return S * (zt - Z_TUBE_BOTTOM) + S_R * (zr - (Z_RES_BOTTOM0 + y));
}

/** Незалежний розв’язок: бісекція за l прямо з означень, без квадратного рівняння. */
function analytic(y, T_gas, P_atm, nu = NU_DEFAULT) {
  const rho = rhoHg(T); // розширення ртуті вимкнено, усе за однієї температури
  const C = MERCURY_CONST;
  const f = (l) => {
    const zt = Z_TOP - l;
    const zr = y + (C - S * zt) / S_R;
    return (nu * R_GAS * T_gas) / (S * l) - (P_atm + rho * G * (zr - zt));
  };
  let lo = 0.001;
  let hi = 1;
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi);
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  const l = 0.5 * (lo + hi);
  const zt = Z_TOP - l;
  return { l, h: y + (C - S * zt) / S_R - zt };
}

describe('рівновага', () => {
  it('P·V = ν·R·T і P = P_atm + ρgh (без розширення ртуті)', () => {
    for (const y of [-0.35, -0.1, 0, 0.12, 0.38]) {
      for (const Tg of [280, 290, 320, 343]) {
        const eq = equilibrium(y, Tg, P_ATM, { expansion: false, T_room: 293 });
        const PV = eq.P * S * eq.l;
        expect(Math.abs(PV / (NU_DEFAULT * R_GAS * Tg) - 1)).toBeLessThan(1e-6);
        const P_hydro = P_ATM + rhoHg(293) * G * eq.h;
        expect(Math.abs(eq.P / P_hydro - 1)).toBeLessThan(1e-6);
      }
    }
  });

  it('з розширенням ртуті тиск відрізняється від P_atm + ρ_room·g·h на поправку за стовпчиком у сорочці', () => {
    const eq = equilibrium(0.1, 330, P_ATM, { expansion: true, T_tube: 330, T_room: 293 });
    expect(Math.abs((eq.P * S * eq.l) / (NU_DEFAULT * R_GAS * 330) - 1)).toBeLessThan(1e-6);
    const naive = P_ATM + rhoHg(293) * G * eq.h;
    const rel = Math.abs(eq.P / naive - 1);
    expect(rel).toBeGreaterThan(1e-5); // ефект є
    expect(rel).toBeLessThan(5e-3); // і він малий
  });

  it('за 17 °C, 760 мм рт. ст. і типового ν l ≈ 11,7 см, h ≈ 0', () => {
    const eq = equilibrium(0, 290.15, P_ATM, { expansion: false, T_room: 290.15 });
    expect(eq.l).toBeCloseTo(0.117, 2);
    expect(Math.abs(eq.h)).toBeLessThan(1e-6);
  });
});

describe('збереження ртуті', () => {
  it('об’єм ртуті сталий під час переміщень резервуара та кроків динаміки (< 1e-9 м³)', () => {
    const session = createSession(7);
    const c = defaultControls(session);
    const s = createState(session, c);
    const V0 = mercuryVolume(s.zt, reservoirLevel(s.zt, c.y), c.y);
    const moves = [0.2, -0.3, 0.05, 0.4, -0.4, 0];
    for (const y of moves) {
      c.y = y;
      for (let k = 0; k < 200; k++) {
        step(s, c, 1 / 60);
        const o = observe(s, c);
        expect(Math.abs(mercuryVolume(o.zt, o.zr, c.y) - V0)).toBeLessThan(1e-9);
      }
    }
  });
});

describe('Бойль–Маріотт: переміщення резервуара', () => {
  const opts = { expansion: false, T_room: T };
  const base = equilibrium(0, T, P_ATM, opts);

  it('підйом на 20 см зменшує l, h > 0; збігається з аналітичним розв’язком', () => {
    const up = equilibrium(0.2, T, P_ATM, opts);
    expect(up.l).toBeLessThan(base.l);
    expect(up.h).toBeGreaterThan(0);
    const a = analytic(0.2, T, P_ATM);
    expect(up.l).toBeCloseTo(a.l, 7);
    expect(up.h).toBeCloseTo(a.h, 7);
  });

  it('опускання на 20 см збільшує l, h < 0; збігається з аналітичним розв’язком', () => {
    const down = equilibrium(-0.2, T, P_ATM, opts);
    expect(down.l).toBeGreaterThan(base.l);
    expect(down.h).toBeLessThan(0);
    const a = analytic(-0.2, T, P_ATM);
    expect(down.l).toBeCloseTo(a.l, 7);
    expect(down.h).toBeCloseTo(a.h, 7);
  });
});

describe('динаміка ртуті', () => {
  for (const fps of [30, 60, 144, 240]) {
    it(`після стрибка резервуара коливання згасають швидше ніж за 15 с (dt = 1/${fps} с)`, () => {
      const session = createSession(3);
      const c = defaultControls(session);
      const s = createState(session, c);
      c.y = 0.25; // різкий підйом
      const dt = 1 / fps;
      let maxDev = 0;
      let lastBig = 0;
      for (let t = 0; t < 20; t += dt) {
        step(s, c, dt);
        const o = observe(s, c);
        const dev = Math.abs(o.zt - o.eq.zt);
        maxDev = Math.max(maxDev, dev);
        if (dev > 2e-4) lastBig = t;
        expect(Number.isFinite(s.zt)).toBe(true);
      }
      expect(maxDev).toBeGreaterThan(0.005); // коливання були помітні
      expect(maxDev).toBeLessThan(0.1); // і не розбіглися
      expect(lastBig).toBeLessThan(15);
      expect(observe(s, c).settled).toBe(true);
    });
  }

  it('видно 3–5 помітних коливань із періодом 1–1,5 с', () => {
    const session = createSession(3);
    const c = defaultControls(session);
    const s = createState(session, c);
    c.y = 0.2;
    const crossings = [];
    let prev = null;
    for (let t = 0; t < 12; t += 0.001) {
      step(s, c, 0.001);
      const o = observe(s, c);
      const d = o.zt - o.eq.zt;
      if (prev !== null && Math.sign(d) !== Math.sign(prev) && Math.abs(d - prev) > 1e-6) {
        crossings.push({ t });
      }
      prev = d;
    }
    const period = crossings[4].t - crossings[2].t; // два півперіоди
    expect(period).toBeGreaterThan(1);
    expect(period).toBeLessThan(1.5);
  });
});

describe('Гей-Люссак: нагрівання за сталого h', () => {
  it('V(330 К) / V(290 К) = 330/290 з точністю 0,5 %', () => {
    const h = 0.05;
    const T_room = 293;
    const p1 = { expansion: true, T_tube: 290, T_room };
    const p2 = { expansion: true, T_tube: 330, T_room };
    const y1 = carriageForH(h, 290, P_ATM, p1);
    const y2 = carriageForH(h, 330, P_ATM, p2);
    const e1 = equilibrium(y1, 290, P_ATM, p1);
    const e2 = equilibrium(y2, 330, P_ATM, p2);
    expect(e1.h).toBeCloseTo(h, 8);
    expect(e2.h).toBeCloseTo(h, 8);
    const ratio = e2.l / e1.l;
    expect(Math.abs(ratio / (330 / 290) - 1)).toBeLessThan(0.005);
  });
});

describe('термостат', () => {
  it('гріє приблизно 1 К/хв, тримає задану температуру з перерегулюванням не більш як 0,3 К', () => {
    const session = createSession(11);
    const c = defaultControls(session);
    const s = createState(session, c);
    c.power = true;
    c.setpointC = 53;
    const T0 = s.Tw;
    step(s, c, 600);
    const rate = (s.Tw - T0) / 10; // К/хв за перші 10 хвилин
    expect(rate).toBeGreaterThan(0.8);
    expect(rate).toBeLessThan(1.6);
    let max = 0;
    for (let k = 0; k < 4800; k++) {
      step(s, c, 1);
      max = Math.max(max, s.Tw - 273.15);
    }
    expect(max).toBeGreaterThan(53);
    expect(max).toBeLessThan(53.3);
    expect(Math.abs(s.Tg - 273.15 - 53)).toBeLessThan(0.5);
  });

  it('газ відстає: щойно вода досягла заданої температури, газ ще холодніший', () => {
    const session = createSession(11);
    const c = defaultControls(session);
    const s = createState(session, c);
    c.power = true;
    c.setpointC = 45;
    while (s.Tw - 273.15 < 44.9) step(s, c, 1);
    expect(45 - (s.Tg - 273.15)).toBeGreaterThan(0.8);
  });

  it('реле спрацьовує, якщо задана температура вища за поріг', () => {
    const session = createSession(5);
    const c = defaultControls(session);
    const s = createState(session, c);
    c.power = true;
    c.setpointC = 60;
    c.relayLimitC = 40;
    step(s, c, 3600);
    expect(s.tripped).toBe(true);
    expect(s.Tw - 273.15).toBeLessThan(41);
  });
});
