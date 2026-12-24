// Теплообмін: вода термостата → сорочка → газ; термометр у ванні.
// Усі температури в кельвінах, час у секундах.

export const THERMAL = {
  HEATER_RATE: 0.021, // К/с за повної потужності (≈ 1,25 К/хв біля кімнатної, ≈ 0,7 К/хв біля 60 °C)
  HEATER_LAG: 40, // с, інерція нагрівача (звідси невелике перерегулювання)
  KP: 1.6, // 1/К, П-регулятор: повна потужність за недогріву ≈ 0,6 К
  BATH_LOSS: 1 / 3600, // 1/с, охолодження ванни за Ньютоном
  JACKET_TAU_PUMP: 40, // с, сорочка наздоганяє воду ванни, коли насос працює
  JACKET_TAU_STILL: 1500, // с, без насоса сорочка повільно охолоджується до кімнатної
  JACKET_LOSS: 0.006, // частка перепаду «ванна − кімната», що втрачається у шлангах
  GAS_TAU: 75, // с, газ у трубці наздоганяє сорочку
  THERMOMETER_TAU: 8, // с, інерція лабораторного термометра
  RIPPLE: 0.003, // К/с, дрібні коливання теплового балансу ванни (перемішування)
  SETPOINT_MIN_C: 15,
  SETPOINT_MAX_C: 70,
  RELAY_MIN_C: 30,
  RELAY_MAX_C: 90,
};

/**
 * Підкрок теплової моделі. Змінює state на місці.
 * @param {object} s стан (Tw, Tj, Tg, Tth, q, tripped, t)
 * @param {object} c керування (power, setpointC, relayLimitC)
 * @param {number} T_room К
 * @param {number} dt с
 */
export function thermalSubstep(s, c, T_room, dt) {
  const P = THERMAL;
  const Tset = c.setpointC + 273.15;
  const Tlimit = c.relayLimitC + 273.15;

  // Захисне реле: спрацьовує в разі перегріву води, тримається до вимкнення термостата
  if (!c.power) s.tripped = false;
  else if (s.Tw >= Tlimit) s.tripped = true;

  // П-регулятор із прямою подачею на компенсацію втрат
  let u = 0;
  if (c.power && !s.tripped) {
    const feedForward = (P.BATH_LOSS * (Tset - T_room)) / P.HEATER_RATE;
    u = Math.min(1, Math.max(0, P.KP * (Tset - s.Tw) + feedForward));
  }
  s.u = u;
  s.q += ((u - s.q) / P.HEATER_LAG) * dt;

  const ripple = c.power
    ? P.RIPPLE * (Math.sin(s.t * 0.13 + 1.1) + 0.6 * Math.sin(s.t * 0.47 + 2.3))
    : 0;
  s.Tw += (s.q * P.HEATER_RATE - P.BATH_LOSS * (s.Tw - T_room) + ripple) * dt;

  // Сорочка: насос увімкнено разом із термостатом
  if (c.power) {
    const target = s.Tw - P.JACKET_LOSS * (s.Tw - T_room);
    s.Tj += ((target - s.Tj) / P.JACKET_TAU_PUMP) * dt;
  } else {
    s.Tj += ((T_room - s.Tj) / P.JACKET_TAU_STILL) * dt;
  }

  s.Tg += ((s.Tj - s.Tg) / P.GAS_TAU) * dt;
  s.Tth += ((s.Tw - s.Tth) / P.THERMOMETER_TAU) * dt;
}
