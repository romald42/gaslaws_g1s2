// Заготовка для обробки результатів (наступне доопрацювання).
// Зараз реалізовано лише візуальну пряму для графіка; МНК з похибками та коефіцієнти — TODO.

/**
 * Пряма y = a·x + b через точки (прості суми), лише щоб намалювати продовження до T = 0.
 * Коефіцієнти студентові не показуються.
 * @param {{x:number,y:number}[]} pts
 * @returns {{a:number,b:number}|null}
 */
export function trendLine(pts) {
  const n = pts.length;
  if (n < 2) return null;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    sxy += p.x * p.y;
  }
  const d = n * sxx - sx * sx;
  if (Math.abs(d) < 1e-30) return null;
  const a = (n * sxy - sx * sy) / d;
  return { a, b: (sy - a * sx) / n };
}

/**
 * TODO: МНК з похибками σa, σb (формули (1.5)–(1.6) методички).
 * @returns {{a:number,b:number,sa:number,sb:number,r2:number}|null}
 */
export function leastSquares(/* pts */) {
  return null;
}

/** TODO: показник n у P = B·Vⁿ (закон Бойля–Маріотта, ln P = n·ln V + c). */
export function boyleExponent(/* rows */) {
  return null;
}

/** TODO: ізотермічний модуль всебічної стисливості K = −1/(n·P0). */
export function compressibility(/* n, P0 */) {
  return null;
}

/** TODO: коефіцієнт термічного розширення α = (1/V0)·(∂V/∂T)_P. */
export function thermalExpansion(/* rows */) {
  return null;
}

/** TODO: температурний коефіцієнт тиску β = (1/P0)·(∂P/∂T)_V. */
export function pressureCoefficient(/* rows */) {
  return null;
}
