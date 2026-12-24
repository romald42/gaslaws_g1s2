import { t } from '../i18n/index.js';

/** Режим 1. Закон Бойля–Маріотта: T = const, змінюємо положення резервуара. */
export default {
  id: 'boyle',
  get title() {
    return t('modes.boyle');
  },
  get subtitle() {
    return t('modes.boyleShort');
  },
  get steps() {
    return [...t('tasks.common'), ...t('tasks.boyle')];
  },
  // порядок колонок журналу: дані студента, потім обчислювані
  columns: ['series', 'T', 'h', 'l', 'P', 'V'],
  // серія = температура
  charts: [
    { id: 'PV', label: () => t('chart.PV'), x: 'V', y: 'P' },
    { id: 'lnPlnV', label: () => t('chart.lnPlnV'), x: 'lnV', y: 'lnP' },
  ],
  seriesLabel: (rows) => {
    const T = rows.find((r) => Number.isFinite(r.T))?.T;
    return Number.isFinite(T) ? `T ≈ ${String(T).replace('.', ',')} °C` : '';
  },
};
