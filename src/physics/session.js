// Приховані параметри сесії: кожна «установка» трохи відрізняється.

import { NU_DEFAULT, MMHG, T0_C } from './apparatus.js';

/** Детермінований генератор (mulberry32), щоб сесію можна було повторити за seed. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {number} [seed]
 * @returns {{seed:number, P_atm0:number, T_room:number, nu:number, thermometerOffset:number, driftPhase:number, driftAmp:number}}
 */
export function createSession(seed = Math.floor(Math.random() * 2 ** 31)) {
  const rng = makeRng(seed);
  const between = (a, b) => a + (b - a) * rng();
  return {
    seed,
    P_atm0: between(745, 770) * MMHG, // Па
    T_room: T0_C + between(18, 23), // К
    nu: NU_DEFAULT * (1 + between(-0.03, 0.03)), // моль
    thermometerOffset: between(-0.3, 0.3), // К, зсув нуля термометра
    driftPhase: between(0, 2 * Math.PI),
    driftAmp: between(0.3, 0.8) * MMHG, // Па, повільний дрейф погоди
  };
}

/** Атмосферний тиск у момент часу t (повільний дрейф, період ~1,5 год). */
export function atmosphericPressure(session, t) {
  return session.P_atm0 + session.driftAmp * Math.sin((2 * Math.PI * t) / 5400 + session.driftPhase);
}
