import { t } from '../i18n/index.js';
import { el } from './dom.js';

/** Панель завдання: коротка покрокова інструкція, згортається. */
export function createTaskPanel(container) {
  const list = el('ol', { class: 'steps' });
  const body = el('div', { class: 'section-body' }, list);
  const head = el(
    'button',
    { class: 'section-head', onClick: () => root.classList.toggle('collapsed') },
    el('span', {}, t('tasks.title')),
    el('span', { class: 'chev' }, '▾'),
  );
  const root = el('section', { class: 'section task' }, head, body);
  container.append(root);
  return {
    setMode(mode) {
      list.innerHTML = '';
      for (const s of mode.steps) list.append(el('li', {}, s));
    },
  };
}

/** Спливні підказки. Кожна «одноразова» підказка показується один раз за сесію. */
export function createToasts(container) {
  const box = el('div', { class: 'toasts' });
  container.append(box);
  const shown = new Set();
  function show(text, ms = 6500) {
    const n = el('div', { class: 'toast' }, text, el('button', { class: 'icon', onClick: () => n.remove() }, '×'));
    box.append(n);
    setTimeout(() => n.classList.add('out'), ms);
    setTimeout(() => n.remove(), ms + 400);
  }
  return {
    show,
    once(key, ms) {
      if (shown.has(key)) return;
      shown.add(key);
      show(t(`hints.${key}`), ms);
    },
  };
}

/** Рядок стану внизу: час досліду, прискорення, індикатори рівноваги. */
export function createStatusBar(container, { onSpeed }) {
  const time = el('span', { class: 'time' });
  const speeds = [1, 5, 20, 60].map((s) =>
    el('button', { class: 'speed', 'data-s': s, onClick: () => onSpeed(s) }, `×${s}`),
  );
  const mercury = el('span', { class: 'ind' });
  const gas = el('span', { class: 'ind' });
  const bar = el(
    'footer',
    { class: 'statusbar' },
    el('span', { class: 'label' }, t('status.time')),
    time,
    el('span', { class: 'label' }, t('status.speed')),
    el('span', { class: 'speeds' }, speeds),
    el('span', { class: 'spacer' }),
    mercury,
    gas,
  );
  container.append(bar);

  function setInd(node, ok, text) {
    node.className = `ind ${ok === null ? 'off' : ok ? 'ok' : 'wait'}`;
    node.textContent = text;
  }

  return {
    setSpeed(s) {
      speeds.forEach((b) => b.classList.toggle('active', Number(b.dataset.s) === s));
    },
    update({ t: simT, settled, thermalSettled, indicator }) {
      const s = Math.floor(simT);
      const hh = String(Math.floor(s / 3600)).padStart(2, '0');
      const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const ss = String(s % 60).padStart(2, '0');
      time.textContent = `${hh}:${mm}:${ss}`;
      if (!indicator) {
        setInd(mercury, null, t('status.indicatorOff'));
        gas.style.display = 'none';
        return;
      }
      gas.style.display = '';
      setInd(mercury, settled, settled ? t('status.settled') : t('status.oscillating'));
      setInd(gas, thermalSettled, thermalSettled ? t('status.gasSettled') : t('status.gasSettling'));
    },
  };
}
