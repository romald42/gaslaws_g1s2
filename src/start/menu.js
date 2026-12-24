import { t } from '../i18n/index.js';
import { el } from '../ui/dom.js';
import background from './img/menu.webp';

/** Стартове меню: «Я готовий» відкриває установку, «Підготовка» — навчальний розділ. */
export function createMenu(container, { onReady, onPrepare }) {
  const readyHint = el('span', { class: 'choice-hint' });
  const choice = (cls, title, hint, onClick) =>
    el('button', { class: `choice ${cls}`, type: 'button', onClick }, el('span', { class: 'choice-title' }, title), hint);

  const root = el(
    'div',
    { class: 'screen menu', style: { backgroundImage: `url("${background}")` } },
    el(
      'div',
      { class: 'menu-card' },
      el('p', { class: 'menu-num' }, t('lab.number')),
      el('h1', {}, t('lab.title')),
      el('p', { class: 'menu-lead' }, t('start.lead')),
      choice('primary', t('start.ready'), readyHint, onReady),
      choice('', t('start.prepare'), el('span', { class: 'choice-hint' }, t('start.prepareHint')), onPrepare),
    ),
  );
  container.append(root);
  return {
    root,
    /** started — установку вже зібрано, і вона чекає на паузі. */
    update({ started }) {
      readyHint.textContent = started ? t('start.readyHintPaused') : t('start.readyHint');
    },
  };
}
