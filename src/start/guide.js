import { t } from '../i18n/index.js';
import { el } from '../ui/dom.js';

const images = import.meta.glob('./img/*.webp', { eager: true, import: 'default' });
const imageUrl = (name) => images[`./img/${name}.webp`];

/** Текст із виділенням: **жирне** → <strong>. */
function rich(text) {
  return text.split('**').map((part, i) => (i % 2 ? el('strong', {}, part) : part));
}

/** Номери на знімку: кружок, лінія від нього та крапка на самій деталі. Координати у відсотках. */
function pinLayer(pins) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  for (const { at, label } of pins) {
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', label[0]);
    line.setAttribute('y1', label[1]);
    line.setAttribute('x2', at[0]);
    line.setAttribute('y2', at[1]);
    svg.append(line);
  }
  const at = ([x, y]) => ({ left: `${x}%`, top: `${y}%` });
  return [
    svg,
    ...pins.map((p) => el('span', { class: 'pin-dot', style: at(p.at) })),
    ...pins.map((p, i) => el('span', { class: 'pin', style: at(p.label) }, String(i + 1))),
  ];
}

export function createGuide(container, { onMenu, onReady }) {
  const sections = t('guide.sections');
  let index = 0;

  // ---------- збільшення знімка ----------

  const zoom = el('div', { class: 'zoom', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('guide.zoomTitle') });
  zoom.hidden = true;
  let zoomOpener = null;
  function openZoom(fig, opener) {
    const close = el('button', { class: 'btn zoom-close', type: 'button', onClick: closeZoom }, t('guide.close'));
    zoom.replaceChildren(
      el('div', { class: 'shot' }, el('img', { src: imageUrl(fig.img), alt: fig.alt }), fig.pins ? pinLayer(fig.pins) : null),
      close,
    );
    zoom.hidden = false;
    zoomOpener = opener;
    close.focus();
  }
  function closeZoom() {
    if (zoom.hidden) return;
    zoom.hidden = true;
    zoom.replaceChildren();
    zoomOpener?.focus();
  }
  zoom.addEventListener('click', (e) => {
    if (!e.target.closest('.shot')) closeZoom();
  });

  // ---------- блоки сторінки ----------

  function figure(fig) {
    const btn = el(
      'button',
      { class: 'shot', type: 'button', title: t('guide.zoom'), onClick: () => openZoom(fig, btn) },
      el('img', { src: imageUrl(fig.img), alt: fig.alt }),
      fig.pins ? pinLayer(fig.pins) : null,
    );
    return el(
      'figure',
      { class: fig.size ? `fig ${fig.size}` : 'fig' },
      btn,
      fig.caption ? el('figcaption', {}, rich(fig.caption)) : null,
      fig.pins ? el('ol', { class: 'legend' }, fig.pins.map((p) => el('li', {}, rich(p.text)))) : null,
    );
  }

  const blocks = {
    p: (b) => el('p', {}, rich(b.text)),
    h: (b) => el('h3', {}, b.text),
    fig: (b) => figure(b),
    row: (b) => el('div', { class: 'fig-row' }, b.figs.map(figure)),
    list: (b) => el('ul', {}, b.items.map((i) => el('li', {}, rich(i)))),
    note: (b) => el('p', { class: 'note' }, rich(b.text)),
    facts: (b) =>
      el('dl', { class: 'facts' }, b.items.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, rich(v))])),
    formulas: (b) => el('div', { class: 'formulas' }, b.items.map((f) => el('div', {}, f))),
    steps: (b) =>
      el(
        'ol',
        { class: 'guide-steps' },
        b.items.map((s) =>
          el(
            'li',
            { class: s.fig ? 'with-fig' : '' },
            el('div', { class: 'step-text' }, el('h4', {}, s.title), s.text.map((p) => el('p', {}, rich(p)))),
            s.fig ? figure(s.fig) : null,
          ),
        ),
      ),
    start: (b) => el('button', { class: 'btn primary', type: 'button', onClick: () => onReady(b.mode) }, b.text),
  };

  // ---------- каркас ----------

  const navButtons = sections.map((s, i) =>
    el('button', { type: 'button', class: s.experiment ? 'nav-item experiment' : 'nav-item', onClick: () => open(i) }, s.nav),
  );
  const groups = t('guide.groups');
  const nav = el(
    'nav',
    { class: 'guide-nav', 'aria-label': t('guide.title') },
    el('p', { class: 'nav-group' }, groups.basics),
    navButtons.filter((_, i) => !sections[i].experiment),
    el('p', { class: 'nav-group' }, groups.experiments),
    navButtons.filter((_, i) => sections[i].experiment),
  );
  const article = el('article', { class: 'guide-article' });
  const scroller = el('div', { class: 'guide-scroll' }, article);
  const root = el(
    'div',
    { class: 'screen guide' },
    el(
      'header',
      { class: 'guide-head' },
      el('button', { class: 'btn', type: 'button', onClick: onMenu }, t('start.backToMenu')),
      el('div', { class: 'guide-title' }, t('guide.title')),
      el('button', { class: 'btn primary', type: 'button', onClick: () => onReady() }, t('start.ready')),
    ),
    el('div', { class: 'guide-body' }, nav, scroller),
    zoom,
  );
  container.append(root);

  function open(i, focus = true) {
    index = i;
    const s = sections[i];
    const title = el('h2', { tabindex: '-1' }, s.title);
    const prev = sections[i - 1];
    const next = sections[i + 1];
    article.replaceChildren(
      title,
      ...s.blocks.map((b) => blocks[b.type](b)),
      el(
        'footer',
        { class: 'guide-foot' },
        prev ? el('button', { class: 'btn', type: 'button', onClick: () => open(i - 1) }, `← ${prev.nav}`) : el('span'),
        next
          ? el('button', { class: 'btn', type: 'button', onClick: () => open(i + 1) }, `${next.nav} →`)
          : el('button', { class: 'btn primary', type: 'button', onClick: () => onReady() }, t('start.ready')),
      ),
    );
    navButtons.forEach((b, j) => {
      if (j === i) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    scroller.scrollTop = 0;
    if (focus) {
      title.focus({ preventScroll: true });
      navButtons[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  open(0, false);

  const onKey = (e) => {
    if (e.key === 'Escape') closeZoom();
  };
  window.addEventListener('keydown', onKey);

  return {
    root,
    focus: () => article.querySelector('h2').focus({ preventScroll: true }),
    get section() {
      return sections[index].id;
    },
    dispose: () => window.removeEventListener('keydown', onKey),
  };
}
