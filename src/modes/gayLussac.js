import { t } from '../i18n/index.js';

/** Режим 2. Закон Гей-Люссака: P = const (h тримаємо сталим), змінюємо температуру. */
export default {
  id: 'gayLussac',
  get title() {
    return t('modes.gayLussac');
  },
  get subtitle() {
    return t('modes.gayLussacShort');
  },
  get steps() {
    return [...t('tasks.common'), ...t('tasks.gayLussac')];
  },
  columns: ['series', 'h', 'T', 'l', 'P', 'V'],
  charts: [
    { id: 'VTzero', label: () => t('chart.toZero'), x: 'TK', y: 'V', toZero: true },
    { id: 'VT', label: () => t('chart.zoom'), x: 'TK', y: 'V' },
  ],
  seriesLabel: (rows) => {
    const h = rows.find((r) => Number.isFinite(r.h))?.h;
    return Number.isFinite(h) ? `h ≈ ${String(h).replace('.', ',')} ${t('units.mm')}` : '';
  },
};
