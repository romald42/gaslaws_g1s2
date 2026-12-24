// Ртуть у сполучених посудинах: рівновага та динаміка.
// Позначення як у завданні:
//   z_t — рівень ртуті в трубці (вершина меніска), z_r — рівень у резервуарі,
//   y — зміщення каретки резервуара, l = Z_TOP − z_t — довжина стовпчика повітря,
//   h = z_r − z_t — різниця рівнів (h > 0, коли резервуар вище).

import {
  S,
  S_R,
  S_HOSE,
  L_HOSE,
  G,
  R_GAS,
  Z_TOP,
  Z_TUBE_BOTTOM,
  Z_JACKET_BOTTOM,
  Z_RES_BOTTOM0,
  MERCURY_CONST,
  DAMPING_RATE,
  L_MIN,
  NU_DEFAULT,
  rhoHg,
} from './apparatus.js';

/**
 * Параметри, від яких залежить гідростатика.
 * @typedef {object} HydroParams
 * @property {number} [nu]        кількість речовини газу, моль
 * @property {number} [C]         стала збереження ртуті, м³
 * @property {number} [T_tube]    температура ртуті в сорочці, К (типово = T_gas)
 * @property {number} [T_room]    температура ртуті в гнучкій трубці та резервуарі, К
 * @property {boolean} [expansion] враховувати теплове розширення ртуті
 */

function densities(T_tube, T_room, expansion) {
  const rho_r = rhoHg(T_room);
  const rho_t = expansion ? rhoHg(T_tube) : rho_r;
  return { rho_r, rho_t };
}

/** Рівень у резервуарі за рівнем у трубці (збереження об’єму ртуті). */
export function reservoirLevel(zt, y, C = MERCURY_CONST) {
  return y + (C - S * zt) / S_R;
}

/** Об’єм ртуті «в сенсі збереження» (для тестів): S·z_t + S_R·(z_r − y). */
export function mercuryInvariant(zt, zr, y) {
  return S * zt + S_R * (zr - y);
}

/** Тиск газу за рівнянням стану. */
export function gasPressure(zt, T_gas, nu = NU_DEFAULT) {
  const l = Math.max(Z_TOP - zt, L_MIN);
  return (nu * R_GAS * T_gas) / (S * l);
}

/**
 * Тиск, з яким ртуть тисне на газ знизу (біля вершини меніска в трубці).
 * Ртуть у трубці вище низу сорочки має температуру сорочки, решта — кімнатну:
 *   P = P_atm + ρ_r·g·(z_r − z_j) − ρ_t·g·(z_t − z_j)
 */
export function mercuryPressure(zt, y, P_atm, T_tube, T_room, expansion, C = MERCURY_CONST) {
  const { rho_r, rho_t } = densities(T_tube, T_room, expansion);
  const zr = reservoirLevel(zt, y, C);
  return P_atm + rho_r * G * (zr - Z_JACKET_BOTTOM) - rho_t * G * (zt - Z_JACKET_BOTTOM);
}

/**
 * Рівновага за положення каретки y, температури газу T_gas і атмосферного тиску P_atm.
 * З P_gas = νRT/(S·l) та гідростатики виходить квадратне рівняння a·l² + b·l − c = 0.
 * @param {number} y
 * @param {number} T_gas К
 * @param {number} P_atm Па
 * @param {HydroParams} [p]
 * @returns {{zt:number, zr:number, l:number, h:number, P:number}}
 */
export function equilibrium(y, T_gas, P_atm, p = {}) {
  const nu = p.nu ?? NU_DEFAULT;
  const C = p.C ?? MERCURY_CONST;
  const T_tube = p.T_tube ?? T_gas;
  const T_room = p.T_room ?? 293.15;
  const expansion = p.expansion ?? true;
  const { rho_r, rho_t } = densities(T_tube, T_room, expansion);
  const D = rho_r - rho_t;
  const k = 1 + S / S_R;
  const A = y + (C - S * Z_TOP) / S_R - Z_TOP; // z_r − z_t = A + k·l
  const a = G * (rho_r * k - D);
  const b = P_atm + rho_r * G * A + D * G * (Z_TOP - Z_JACKET_BOTTOM);
  const c = (nu * R_GAS * T_gas) / S;
  // Стійка форма додатного кореня
  const l = (2 * c) / (b + Math.sqrt(b * b + 4 * a * c));
  const zt = Z_TOP - l;
  const zr = reservoirLevel(zt, y, C);
  return { zt, zr, l, h: zr - zt, P: c / l };
}

/**
 * Положення каретки, за якого в рівновазі різниця рівнів дорівнює h.
 * Потрібне для тестів і режиму викладача. Шукаємо діленням відрізка навпіл:
 * h монотонно зростає з y.
 */
export function carriageForH(hTarget, T_gas, P_atm, p = {}) {
  let lo = -2;
  let hi = 2;
  for (let i = 0; i < 100; i++) {
    const mid = 0.5 * (lo + hi);
    if (equilibrium(mid, T_gas, P_atm, p).h < hTarget) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Ефективна маса стовпа ртуті на одиницю площі трубки, кг/м².
 * Ртуть у гнучкій трубці та резервуарі рухається зі швидкістю v·S/S_x, тому її внесок
 * у кінетичну енергію масштабується відношенням перерізів.
 */
export function effectiveMassPerArea(zt, zr, y, rho) {
  const L_t = Math.max(zt - Z_TUBE_BOTTOM, 0);
  const d_r = Math.max(zr - (Z_RES_BOTTOM0 + y), 0);
  return rho * (L_t + L_HOSE * (S / S_HOSE) + d_r * (S / S_R));
}

/**
 * Один підкрок динаміки ртуті (напівнеявний Ейлер). Газ під час коливань ізотермічний.
 * Ртуть — U-подібна трубка з газовою пружиною та лінійним (пуазейлівським) тертям у гнучкій трубці.
 * @param {{zt:number, vt:number}} m стан ртуті, змінюється на місці
 * @param {object} env {y, P_atm, T_gas, T_tube, T_room, nu, expansion, C}
 * @param {number} dt крок, с
 */
export function mercurySubstep(m, env, dt) {
  const C = env.C ?? MERCURY_CONST;
  const P_up = mercuryPressure(m.zt, env.y, env.P_atm, env.T_tube, env.T_room, env.expansion, C);
  const P_gas = gasPressure(m.zt, env.T_gas, env.nu);
  const zr = reservoirLevel(m.zt, env.y, C);
  const mass = effectiveMassPerArea(m.zt, zr, env.y, rhoHg(env.T_room));
  const accel = (P_up - P_gas) / mass - 2 * DAMPING_RATE * m.vt;
  m.vt += accel * dt;
  m.zt += m.vt * dt;
  // Газ не може стиснутися в нуль (фізично ртуть уперлася б у запаяний кінець)
  if (Z_TOP - m.zt < L_MIN) {
    m.zt = Z_TOP - L_MIN;
    m.vt = Math.min(m.vt, 0);
  }
}
