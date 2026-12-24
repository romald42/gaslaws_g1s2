import { t } from '../i18n/index.js';

/** Режим 3. Закон Шарля: V = const (l тримаємо за покажчиком), змінюємо температуру. */
export default {
  id: 'charles',
  get title() {
    return t('modes.charles');
  },
  get subtitle() {
    return t('modes.charlesShort');
  },
  get steps() {
    return [...t('tasks.common'), ...t('tasks.charles')];
  },
  columns: ['series', 'l', 'T', 'h', 'V', 'P'],
  charts: [
    { id: 'PTzero', label: () => t('chart.toZero'), x: 'TK', y: 'P', toZero: true },
    { id: 'PT', label: () => t('chart.zoom'), x: 'TK', y: 'P' },
  ],
  seriesLabel: (rows) => {
    const l = rows.find((r) => Number.isFinite(r.l))?.l;
    return Number.isFinite(l) ? `l ≈ ${String(l).replace('.', ',')} ${t('units.mm')}` : '';
  },
};
