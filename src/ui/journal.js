import { t } from '../i18n/index.js';
import { el, parseNum, fmt } from './dom.js';
import { S, MMHG } from '../physics/apparatus.js';

// Сталі, якими студент обробляє дані (як у методичці, але ρ за 20 °C)
export const RHO_STUDENT = 13546; // кг/м³
export const G_STUDENT = 9.81;

const STORAGE_PREFIX = 'lab01:journal:';

function emptyDraft() {
  return { series: '1', T: '', h: '', l: '' };
}

function load(modeId) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + modeId);
    if (raw) {
      const d = JSON.parse(raw);
      return { patmMm: d.patmMm ?? '', rows: d.rows ?? [], draft: { ...emptyDraft(), ...(d.draft ?? {}) } };
    }
  } catch {
    /* пошкоджені дані — починаємо з порожнього журналу */
  }
  return { patmMm: '', rows: [], draft: emptyDraft() };
}

/** Обчислювані величини рядка: P, Па і V, м³ (та зручні для графіка). */
export function computeRow(row, patmMm) {
  const series = parseNum(row.series);
  const T = parseNum(row.T);
  const h = parseNum(row.h);
  const l = parseNum(row.l);
  const patm = parseNum(patmMm);
  const P = Number.isFinite(patm) && Number.isFinite(h) ? patm * MMHG + (RHO_STUDENT * G_STUDENT * h) / 1000 : NaN;
  const V = Number.isFinite(l) ? (S * l) / 1000 : NaN;
  return { series, T, h, l, P, V, TK: T + 273.15, lnP: Math.log(P), lnV: Math.log(V) };
}

const COLUMN_DEFS = {
  series: { label: () => t('journal.series'), input: true, width: '3.2em' },
  T: { label: () => t('journal.T'), input: true, width: '4.6em' },
  h: { label: () => t('journal.h'), input: true, width: '4.6em' },
  l: { label: () => t('journal.l'), input: true, width: '4.6em' },
  P: { label: () => t('journal.P'), input: false, value: (c) => fmt(c.P, 0) },
  V: { label: () => t('journal.V'), input: false, value: (c) => fmt(c.V * 1e6, 3) },
};

/**
 * Журнал вимірювань: таблиця з полями введення, зберігається в localStorage окремо для кожного режиму.
 */
export function createJournal(container, { onChange } = {}) {
  let mode = null;
  let data = null;

  const root = el('div', { class: 'journal' });
  container.append(root);

  function save() {
    localStorage.setItem(STORAGE_PREFIX + mode.id, JSON.stringify(data));
    onChange?.(api);
  }

  function input(value, onInput, extra = {}) {
    return el('input', {
      type: 'text',
      inputmode: 'decimal',
      value,
      onInput: (e) => onInput(e.target.value),
      ...extra,
    });
  }

  function render() {
    root.innerHTML = '';
    const cols = mode.columns;

    const patmRow = el(
      'label',
      { class: 'patm', title: t('journal.patmHint') },
      el('span', {}, t('journal.patm')),
      input(data.patmMm, (v) => {
        data.patmMm = v;
        save();
        refreshComputed();
      }, { class: 'big', placeholder: '7__' }),
    );
    root.append(patmRow);

    const table = el('table', { class: 'jtable' });
    const head = el('tr', {}, el('th', {}, '№'), ...cols.map((c) => el('th', {}, COLUMN_DEFS[c].label())), el('th'));
    table.append(el('thead', {}, head));
    const body = el('tbody');
    data.rows.forEach((row, i) => {
      const tr = el('tr', { 'data-i': i }, el('td', { class: 'num' }, String(i + 1)));
      for (const c of cols) {
        const def = COLUMN_DEFS[c];
        if (def.input) {
          tr.append(
            el('td', { class: `col-${c}` }, input(row[c], (v) => {
              row[c] = v;
              save();
              refreshComputed();
            })),
          );
        } else {
          tr.append(el('td', { class: 'calc', 'data-col': c }));
        }
      }
      tr.append(
        el('td', {}, el('button', {
          class: 'icon danger',
          title: t('journal.del'),
          onClick: () => {
            data.rows.splice(i, 1);
            save();
            render();
          },
        }, '×')),
      );
      body.append(tr);
    });
    if (data.rows.length === 0) {
      body.append(el('tr', {}, el('td', { colspan: cols.length + 2, class: 'empty' }, t('journal.empty'))));
    }
    // рядок-чернетка
    const draftTr = el('tr', { class: 'draft' }, el('td', { class: 'num' }, '+'));
    for (const c of cols) {
      const def = COLUMN_DEFS[c];
      if (def.input) {
        draftTr.append(
          el('td', { class: `col-${c}` }, input(data.draft[c], (v) => {
            data.draft[c] = v;
            save();
          }, { 'data-draft': c, placeholder: c === 'series' ? '' : '…' })),
        );
      } else {
        draftTr.append(el('td', { class: 'calc' }));
      }
    }
    draftTr.append(el('td'));
    body.append(draftTr);
    table.append(body);
    root.append(el('div', { class: 'jscroll' }, table));

    const msg = el('div', { class: 'jmsg' });
    root.append(
      el(
        'div',
        { class: 'jactions' },
        el('button', { class: 'primary', onClick: addRow }, t('journal.add')),
        el('button', { onClick: exportCsv }, t('journal.exportCsv')),
        el('button', {
          class: 'danger-text',
          onClick: () => {
            if (data.rows.length && confirm(t('journal.clearConfirm'))) {
              data.rows = [];
              save();
              render();
            }
          },
        }, t('journal.clear')),
      ),
      msg,
      el('div', { class: 'jnote' }, t('journal.rhoNote')),
    );
    refreshComputed();
  }

  function refreshComputed() {
    const rows = root.querySelectorAll('tbody tr[data-i]');
    rows.forEach((tr) => {
      const c = computeRow(data.rows[Number(tr.dataset.i)], data.patmMm);
      tr.querySelectorAll('td.calc').forEach((td) => {
        td.textContent = COLUMN_DEFS[td.dataset.col].value(c);
      });
    });
    const msg = root.querySelector('.jmsg');
    if (msg) msg.textContent = Number.isFinite(parseNum(data.patmMm)) ? '' : t('journal.needPatm');
  }

  function addRow() {
    const d = data.draft;
    const ok = ['T', 'h', 'l'].every((k) => Number.isFinite(parseNum(d[k])));
    const msg = root.querySelector('.jmsg');
    if (!ok) {
      msg.textContent = t('journal.invalid');
      return;
    }
    data.rows.push({ series: d.series || '1', T: d.T, h: d.h, l: d.l });
    // Серію й температуру залишаємо: зазвичай наступна точка з тієї самої серії
    const keep = mode.id === 'boyle' ? ['series', 'T'] : mode.id === 'gayLussac' ? ['series', 'h'] : ['series', 'l'];
    data.draft = { ...emptyDraft(), ...Object.fromEntries(keep.map((k) => [k, d[k]])) };
    save();
    render();
  }

  function csvNum(v, digits) {
    return Number.isFinite(v) ? v.toFixed(digits).replace('.', ',') : '';
  }

  function exportCsv() {
    const cols = mode.columns;
    const header = ['№', ...cols.map((c) => COLUMN_DEFS[c].label())];
    const lines = [`${t('journal.patm')};${data.patmMm}`, header.join(';')];
    data.rows.forEach((row, i) => {
      const c = computeRow(row, data.patmMm);
      const vals = cols.map((k) => {
        if (k === 'P') return csvNum(c.P, 0);
        if (k === 'V') return csvNum(c.V * 1e6, 4);
        return String(row[k] ?? '').replace('.', ',');
      });
      lines.push([i + 1, ...vals].join(';'));
    });
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `lab01_${mode.id}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const api = {
    setMode(m) {
      mode = m;
      data = load(m.id);
      render();
      onChange?.(api);
    },
    /** Підставити значення в рядок-чернетку (кнопки «Записати Δ в l / h»). */
    setDraft(key, value) {
      data.draft[key] = String(value).replace('.', ',');
      const inp = root.querySelector(`input[data-draft="${key}"]`);
      if (inp) {
        inp.value = data.draft[key];
        inp.classList.remove('flash');
        void inp.offsetWidth;
        inp.classList.add('flash');
      }
      save();
    },
    /** Рядки з обчисленими P і V — для графіка. */
    computedRows() {
      return data.rows.map((r) => computeRow(r, data.patmMm));
    },
  };
  return api;
}
