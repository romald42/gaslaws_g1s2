// Мітки студента на лінійці. Зберігають лише відліки за шкалою лінійки (мм),
// ніколи — істинні рівні ртуті.

/** Округлення відліку до половини поділки (0,5 мм), як читає око. */
export function roundReading(mm) {
  return Math.round(mm * 2) / 2;
}

export function createMarkers(ruler) {
  const listeners = new Set();
  const state = {
    placing: null, // 0 | 1 | null — яку мітку зараз ставимо
    last: null, // індекс останньої поставленої мітки
  };

  function emit() {
    for (const fn of listeners) fn(api);
  }

  const api = {
    state,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    get m1() {
      return ruler.state.marks[0];
    },
    get m2() {
      return ruler.state.marks[1];
    },
    /** Різниця відліків М2 − М1 за мітками студента, мм (або null). */
    get diff() {
      const [a, b] = ruler.state.marks;
      return a === null || b === null ? null : roundReading(b - a);
    },
    startPlacing(i) {
      state.placing = state.placing === i ? null : i;
      emit();
    },
    cancel() {
      if (state.placing !== null) {
        state.placing = null;
        emit();
      }
    },
    /** Поставити мітку, на яку вказує промінь. Повертає true, якщо влучили в лінійку. */
    placeAt(ray) {
      if (state.placing === null) return false;
      const r = ruler.hitReading(ray);
      if (r === null) return false;
      ruler.setMark(state.placing, roundReading(r));
      state.last = state.placing;
      state.placing = null;
      emit();
      return true;
    },
    clear() {
      ruler.setMark(0, null);
      ruler.setMark(1, null);
      state.last = null;
      emit();
    },
    /** Світова висота останньої мітки — для вигляду «на рівні очей». */
    lastMarkWorldY() {
      const i = state.last ?? (ruler.state.marks[1] !== null ? 1 : ruler.state.marks[0] !== null ? 0 : null);
      if (i === null || ruler.state.marks[i] === null) return null;
      return ruler.worldYOf(ruler.state.marks[i]);
    },
    refresh: emit,
  };
  return api;
}
