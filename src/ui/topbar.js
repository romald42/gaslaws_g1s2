import { t } from '../i18n/index.js';
import { el } from './dom.js';
import { MODES } from '../modes/index.js';

/** Смуга вгорі: назва лабораторної та три вкладки режимів. */
export function createTopbar(container, { onMode, onSettings, onMenu }) {
  const tabs = MODES.map((m) =>
    el(
      'button',
      { class: 'mode-tab', 'data-mode': m.id, onClick: () => onMode(m.id) },
      el('span', { class: 'mode-name' }, m.title),
      el('span', { class: 'mode-sub' }, m.subtitle),
    ),
  );
  const bar = el(
    'header',
    { class: 'topbar' },
    onMenu ? el('button', { onClick: onMenu }, t('start.toMenu')) : null,
    el('div', { class: 'title' }, el('div', { class: 'num' }, t('lab.number')), el('div', { class: 'name' }, t('lab.title'))),
    el('nav', { class: 'modes' }, tabs),
    el('button', { class: 'icon settings-btn', title: t('settings.title'), onClick: onSettings }, '⚙'),
  );
  container.append(bar);
  return {
    setMode(id) {
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.mode === id));
    },
  };
}
