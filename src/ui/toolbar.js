import { t } from '../i18n/index.js';
import { el, fmt } from './dom.js';

/** Плаваюча панель над 3D-виглядом: швидкі вигляди та інструменти. */
export function createToolbar(container, actions) {
  const btn = (key, label, title) => {
    const b = el('button', { 'data-k': key, title: title ?? label, onClick: () => actions[key]?.() }, label);
    return b;
  };
  const views = el(
    'div',
    { class: 'tgroup' },
    el('span', { class: 'tlabel' }, t('views.title')),
    btn('viewAll', t('views.all')),
    btn('viewTube', t('views.tube')),
    btn('viewReservoir', t('views.reservoir')),
    btn('viewThermostat', t('views.thermostat')),
  );
  const tools = el(
    'div',
    { class: 'tgroup' },
    el('span', { class: 'tlabel' }, t('tools.title')),
    btn('ruler', `${t('tools.ruler')} (${t('tools.rulerKey')})`),
    btn('rulerSide', t('tools.rulerToReservoir')),
    btn('mark1', t('tools.mark1')),
    btn('mark2', t('tools.mark2')),
    btn('eyeLevel', t('tools.eyeLevel')),
    btn('magnifier', t('tools.magnifier')),
    btn('labels', t('tools.labels')),
  );
  const bar = el('div', { class: 'toolbar' }, views, tools);
  container.append(bar);
  const get = (k) => bar.querySelector(`[data-k="${k}"]`);
  return {
    setActive(k, on) {
      get(k)?.classList.toggle('active', !!on);
    },
    setText(k, text) {
      const b = get(k);
      if (b) b.textContent = text;
    },
    setDisabled(k, off) {
      const b = get(k);
      if (b) b.disabled = !!off;
    },
  };
}

/** Блок «Відліки за лінійкою» в бічній панелі. */
export function createMarksPanel(container, { onToL, onToH, onClear, onMark }) {
  const m1 = el('span', { class: 'val' });
  const m2 = el('span', { class: 'val' });
  const d = el('span', { class: 'val big' });
  const hint = el('div', { class: 'muted small' });
  const root = el(
    'section',
    { class: 'section marks' },
    el('div', { class: 'section-head static' }, el('span', {}, t('marks.title'))),
    el(
      'div',
      { class: 'section-body' },
      el(
        'div',
        { class: 'mgrid' },
        el('button', { class: 'm1', onClick: () => onMark(0) }, t('tools.mark1')),
        el('span', { class: 'mlabel' }, t('marks.m1')),
        m1,
        el('button', { class: 'm2', onClick: () => onMark(1) }, t('tools.mark2')),
        el('span', { class: 'mlabel' }, t('marks.m2')),
        m2,
        el('span'),
        el('span', { class: 'mlabel strong' }, t('marks.diff')),
        d,
      ),
      el(
        'div',
        { class: 'row' },
        el('button', { class: 'primary', onClick: onToL }, t('marks.toL')),
        el('button', { class: 'primary', onClick: onToH }, t('marks.toH')),
        el('button', { onClick: onClear }, t('tools.clearMarks')),
      ),
      hint,
    ),
  );
  container.append(root);
  const show = (v) => (v === null || v === undefined ? t('marks.none') : `${fmt(v, 1)} ${t('units.mm')}`);
  return {
    update(markers) {
      m1.textContent = show(markers.m1);
      m2.textContent = show(markers.m2);
      d.textContent = show(markers.diff);
      root.querySelector('button.m1').classList.toggle('active', markers.state.placing === 0);
      root.querySelector('button.m2').classList.toggle('active', markers.state.placing === 1);
    },
    setHint(text) {
      hint.textContent = text ?? '';
    },
  };
}
