import { t } from '../i18n/index.js';
import { el, fmt } from './dom.js';
import { MMHG, T0_C } from '../physics/apparatus.js';

/** Вікно налаштувань. settings — об’єкт із прапорцями, onChange(key, value) викликається під час зміни. */
export function createSettings(container, settings, { onChange, onNewSetup }) {
  const items = [
    ['indicator', t('settings.indicator')],
    ['expansion', t('settings.expansion')],
    ['glass', t('settings.glass')],
    ['shadows', t('settings.shadows')],
  ];
  const panel = el(
    'div',
    { class: 'popover settings hidden' },
    el('h3', {}, t('settings.title')),
    ...items.map(([key, label]) =>
      el(
        'label',
        { class: 'check' },
        el('input', {
          type: 'checkbox',
          checked: settings[key],
          onChange: (e) => onChange(key, e.target.checked),
        }),
        label,
      ),
    ),
    el(
      'div',
      { class: 'row' },
      el('button', {
        onClick: () => {
          if (confirm(t('settings.newSetupConfirm'))) {
            onNewSetup();
            panel.classList.add('hidden');
          }
        },
      }, t('settings.newSetup')),
      el('button', { class: 'primary', onClick: () => panel.classList.add('hidden') }, t('settings.close')),
    ),
    el('p', { class: 'muted' }, t('hints.controls')),
  );
  container.append(panel);
  return {
    toggle() {
      panel.classList.toggle('hidden');
    },
  };
}

/** Панель викладача: істинні значення (Shift+T). */
export function createTeacherPanel(container) {
  const body = el('dl');
  const panel = el('div', { class: 'popover teacher hidden' }, el('h3', {}, t('teacher.title')), body);
  container.append(panel);
  let timer = 0;
  return {
    get visible() {
      return !panel.classList.contains('hidden');
    },
    toggle() {
      panel.classList.toggle('hidden');
      return this.visible;
    },
    update(dt, state, controls, obs) {
      if (!this.visible) return;
      timer -= dt;
      if (timer > 0) return;
      timer = 0.25;
      const s = state.session;
      const C = (T) => `${fmt(T - T0_C, 2)} °C`;
      const rows = [
        [t('teacher.seed'), String(s.seed)],
        [t('teacher.Patm'), `${fmt(obs.P_atm / MMHG, 2)} ${t('units.mmHg')} (${fmt(obs.P_atm, 0)} ${t('units.Pa')})`],
        [t('teacher.Troom'), C(s.T_room)],
        [t('teacher.nu'), `${(s.nu * 1e4).toFixed(4).replace('.', ',')}·10⁻⁴ ${t('teacher.mol')}`],
        [t('teacher.thermoOffset'), `${fmt(s.thermometerOffset, 2)} ${t('units.K')}`],
        [t('teacher.Tw'), C(obs.Tw)],
        [t('teacher.Tj'), C(obs.Tj)],
        [t('teacher.Tg'), C(obs.Tg)],
        [t('teacher.Tth'), `${fmt(obs.thermometer - T0_C, 2)} °C`],
        [t('teacher.l'), `${fmt(obs.l * 1000, 2)} ${t('units.mm')} (${t('teacher.equilibrium')} ${fmt(obs.eq.l * 1000, 2)})`],
        [t('teacher.h'), `${fmt(obs.h * 1000, 2)} ${t('units.mm')} (${t('teacher.equilibrium')} ${fmt(obs.eq.h * 1000, 2)})`],
        [t('teacher.Pgas'), `${fmt(obs.P_gas, 0)} ${t('units.Pa')}`],
        [t('teacher.y'), `${fmt(controls.y * 1000, 1)} ${t('units.mm')}`],
        [t('teacher.heater'), `${Math.round(state.q * 100)} %`],
        [t('teacher.relay'), state.tripped ? t('teacher.tripped') : t('teacher.ok')],
      ];
      body.innerHTML = '';
      for (const [k, v] of rows) body.append(el('dt', {}, k), el('dd', {}, v));
    },
  };
}
