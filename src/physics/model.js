// Повна модель установки: ртуть + теплообмін + атмосфера.
// step(state, controls, dt) — єдина функція кроку; усередині фіксований підкрок 1 мс,
// тому результат не залежить від FPS і прискорення часу.

import { SUBSTEP, Z_TOP, MERCURY_CONST } from './apparatus.js';
import { equilibrium, mercurySubstep, reservoirLevel, gasPressure } from './mercury.js';
import { thermalSubstep } from './thermal.js';
import { createSession, atmosphericPressure } from './session.js';

/** Типове керування (те, що студент крутить руками). */
export function defaultControls(session) {
  return {
    y: 0, // м, положення каретки резервуара
    power: false, // вимикач термостата
    setpointC: Math.round((session.T_room - 273.15) * 2) / 2, // °C
    relayLimitC: 60, // °C, поріг термічного захисного реле
    expansion: true, // враховувати теплове розширення ртуті
  };
}

/** Початковий стан: усе за кімнатної температури та в рівновазі. */
export function createState(session = createSession(), controls = defaultControls(session)) {
  const T = session.T_room;
  const P_atm = atmosphericPressure(session, 0);
  const eq = equilibrium(controls.y, T, P_atm, {
    nu: session.nu,
    T_tube: T,
    T_room: T,
    expansion: controls.expansion,
  });
  return {
    session,
    t: 0,
    zt: eq.zt,
    vt: 0,
    Tw: T,
    Tj: T,
    Tg: T,
    Tth: T,
    q: 0,
    u: 0,
    tripped: false,
    P_atm,
    C: MERCURY_CONST,
  };
}

function envFor(state, controls) {
  return {
    y: controls.y,
    P_atm: state.P_atm,
    T_gas: state.Tg,
    T_tube: state.Tj,
    T_room: state.session.T_room,
    nu: state.session.nu,
    expansion: controls.expansion,
    C: state.C,
  };
}

/**
 * Просунути модель на dt секунд модельного часу.
 * @param {object} state
 * @param {object} controls
 * @param {number} dt
 */
export function step(state, controls, dt) {
  const n = Math.max(1, Math.ceil(dt / SUBSTEP - 1e-9));
  const h = dt / n;
  const env = envFor(state, controls);
  for (let i = 0; i < n; i++) {
    state.t += h;
    thermalSubstep(state, controls, state.session.T_room, h);
    // Атмосфера змінюється повільно: оновлюємо раз на підкрок без зайвих витрат
    state.P_atm = atmosphericPressure(state.session, state.t);
    env.P_atm = state.P_atm;
    env.T_gas = state.Tg;
    env.T_tube = state.Tj;
    mercurySubstep(state, env, h);
  }
  return state;
}

/** Істинні значення (лише для режиму викладача й тестів). */
export function observe(state, controls) {
  const zr = reservoirLevel(state.zt, controls.y, state.C);
  const eq = equilibrium(controls.y, state.Tg, state.P_atm, {
    nu: state.session.nu,
    T_tube: state.Tj,
    T_room: state.session.T_room,
    expansion: controls.expansion,
    C: state.C,
  });
  return {
    zt: state.zt,
    zr,
    l: Z_TOP - state.zt,
    h: zr - state.zt,
    P_gas: gasPressure(state.zt, state.Tg, state.session.nu),
    P_atm: state.P_atm,
    Tw: state.Tw,
    Tj: state.Tj,
    Tg: state.Tg,
    thermometer: state.Tth + state.session.thermometerOffset,
    eq,
    // Ртуть «заспокоїлася»: відхилення від рівноваги < 0,2 мм і швидкість < 0,5 мм/с
    settled: Math.abs(state.zt - eq.zt) < 2e-4 && Math.abs(state.vt) < 5e-4,
    // Газ «прогрівся»: відстає від сорочки та ванни менш ніж на 0,1 К
    thermalSettled: Math.abs(state.Tg - state.Tj) < 0.1 && Math.abs(state.Tj - state.Tw) < 0.6,
  };
}
