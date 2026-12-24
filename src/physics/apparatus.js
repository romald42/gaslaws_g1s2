// Геометрія та сталі установки. Лише числа, без Three.js:
// цей файл використовують і фізика, і сцена, щоб вони збігалися.
// Усі величини в СІ (метри, секунди, кельвіни, паскалі).
// Висоти z відлічуються від підлоги лабораторії.

export const R_GAS = 8.314; // Дж/(моль·К)
export const G = 9.81; // м/с²
export const T0_C = 273.15; // К

// --- Вимірювальна трубка (1) ---
export const S = 1.02e-4; // м², внутрішній переріз (за методичкою)
export const TUBE_R_IN = Math.sqrt(S / Math.PI); // ≈ 5,70 мм
export const TUBE_WALL = 0.0015;
export const Z_TOP = 1.4; // внутрішній верх запаяного кінця
export const Z_TUBE_BOTTOM = 0.95; // низ трубки, далі починається гнучка трубка

// --- Термостатуюча сорочка (4) ---
export const JACKET_R = 0.019;
export const Z_JACKET_BOTTOM = 1.05;
export const Z_JACKET_TOP = 1.425;

// --- Резервуар (3) на каретці ---
export const S_R = 12 * S; // ≈ 12,2 см², внутрішній діаметр ≈ 3,9 см
export const RES_R_IN = Math.sqrt(S_R / Math.PI);
export const Z_RES_BOTTOM0 = 1.22; // внутрішнє дно колби за y = 0
export const RES_INNER_HEIGHT = 0.12;
export const Y_MIN = -0.4; // хід каретки
export const Y_MAX = 0.4;

// --- Гнучка трубка (2) ---
export const S_HOSE = 5.0e-5; // внутрішній канал ≈ 8 мм
export const L_HOSE = 1.6; // довжина, м (входить лише в ефективну масу)

// --- Газ ---
export const NU_DEFAULT = 5.0e-4; // моль; за 17 °C і 760 мм рт. ст. дає l ≈ 11,7 см

// --- Ртуть ---
export const RHO_HG_0 = 13595; // кг/м³ за 0 °C
export const BETA_HG = 1.82e-4; // 1/К, об’ємне розширення
export const MMHG = 133.322; // Па в 1 мм рт. ст.

/** Густина ртуті за температури T (К). */
export function rhoHg(T) {
  return RHO_HG_0 / (1 + BETA_HG * (T - T0_C));
}

// Кількість ртуті в системі задає стала збереження
//   S·z_t + S_R·(z_r − y) = MERCURY_CONST
// Підібрано так, щоб за типового ν, 17 °C, 760 мм рт. ст. і y = 0
// рівні в трубці та резервуарі збігалися (h = 0).
const P_REF = 760 * MMHG;
const L_REF = (NU_DEFAULT * R_GAS * (T0_C + 17)) / (P_REF * S);
const Z_REF = Z_TOP - L_REF;
export const MERCURY_CONST = S * Z_REF + S_R * Z_REF;

// --- Динаміка ртуті (див. mercury.js) ---
// Логарифмічний декремент: γ — швидкість згасання амплітуди, 1/с.
// За γ = 0,55 1/с і періоду ≈ 1,2 с видно 4–5 коливань, за ~8 с усе заспокоюється.
export const DAMPING_RATE = 0.55;
export const SUBSTEP = 0.001; // с, фіксований підкрок інтегратора
export const L_MIN = 0.01; // м, газ не стискається до нуля
