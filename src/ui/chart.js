import { t } from '../i18n/index.js';
import { el } from './dom.js';
import { trendLine } from '../analysis/index.js';

const COLORS = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#be185d'];

// Як перевести величини рядка в координати графіка (одиниці осей)
const AXES = {
  V: { get: (r) => r.V * 1e6, label: () => t('chart.axisV') },
  P: { get: (r) => r.P / 1000, label: () => t('chart.axisP') },
  lnV: { get: (r) => r.lnV, label: () => t('chart.axisLnV') },
  lnP: { get: (r) => r.lnP, label: () => t('chart.axisLnP') },
  TK: { get: (r) => r.TK, label: () => t('chart.axisT') },
};

/** «Гарний» крок поділок осі. */
function niceStep(range, target = 6) {
  const raw = range / target;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}

function fmtTick(v, step) {
  const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return v.toFixed(d).replace('.', ',').replace('-', '−');
}

/**
 * Графік за даними журналу на canvas (без бібліотек).
 */
export function createChart(container) {
  const root = el('div', { class: 'chart' });
  const tabs = el('div', { class: 'chart-tabs' });
  const canvas = el('canvas');
  const legend = el('div', { class: 'chart-legend' });
  root.append(tabs, canvas, legend);
  container.append(root);

  let mode = null;
  let chartIdx = 0;
  let rows = [];

  function renderTabs() {
    tabs.innerHTML = '';
    mode.charts.forEach((c, i) => {
      tabs.append(
        el('button', {
          class: i === chartIdx ? 'tab active' : 'tab',
          onClick: () => {
            chartIdx = i;
            renderTabs();
            draw();
          },
        }, c.label()),
      );
    });
  }

  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth || 380;
    const H = canvas.clientHeight || 260;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    legend.innerHTML = '';

    const def = mode.charts[chartIdx];
    const ax = AXES[def.x];
    const ay = AXES[def.y];
    // групування за серіями
    const groups = new Map();
    for (const r of rows) {
      const x = ax.get(r);
      const y = ay.get(r);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const s = Number.isFinite(r.series) ? r.series : 1;
      if (!groups.has(s)) groups.set(s, { pts: [], rows: [] });
      groups.get(s).pts.push({ x, y });
      groups.get(s).rows.push(r);
    }
    const all = [...groups.values()].flatMap((gr) => gr.pts);
    if (all.length < 2) {
      g.fillStyle = '#6b7280';
      g.font = '14px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(t('chart.noData'), W / 2, H / 2);
      return;
    }

    let xmin = Math.min(...all.map((p) => p.x));
    let xmax = Math.max(...all.map((p) => p.x));
    let ymin = Math.min(...all.map((p) => p.y));
    let ymax = Math.max(...all.map((p) => p.y));
    const lines = new Map();
    if (def.toZero) {
      xmin = 0;
      for (const [s, gr] of groups) {
        const tl = trendLine(gr.pts);
        if (tl) {
          lines.set(s, tl);
          ymin = Math.min(ymin, tl.b);
          ymax = Math.max(ymax, tl.b);
        }
      }
      ymin = Math.min(ymin, 0);
    }
    const padX = (xmax - xmin) * 0.06 || Math.abs(xmax) * 0.05 || 1;
    const padY = (ymax - ymin) * 0.08 || Math.abs(ymax) * 0.05 || 1;
    if (!def.toZero) xmin -= padX;
    xmax += padX;
    if (!def.toZero || ymin < 0) ymin -= padY;
    ymax += padY;

    const L = 58;
    const R = 12;
    const T = 12;
    const B = 40;
    const sx = (x) => L + ((x - xmin) / (xmax - xmin)) * (W - L - R);
    const sy = (y) => H - B - ((y - ymin) / (ymax - ymin)) * (H - T - B);

    // сітка й підписи
    g.font = '11px system-ui, sans-serif';
    g.strokeStyle = '#e5e7eb';
    g.fillStyle = '#4b5563';
    g.lineWidth = 1;
    const stx = niceStep(xmax - xmin);
    for (let x = Math.ceil(xmin / stx) * stx; x <= xmax; x += stx) {
      g.beginPath();
      g.moveTo(sx(x), T);
      g.lineTo(sx(x), H - B);
      g.stroke();
      g.textAlign = 'center';
      g.fillText(fmtTick(x, stx), sx(x), H - B + 14);
    }
    const sty = niceStep(ymax - ymin, 5);
    for (let y = Math.ceil(ymin / sty) * sty; y <= ymax; y += sty) {
      g.beginPath();
      g.moveTo(L, sy(y));
      g.lineTo(W - R, sy(y));
      g.stroke();
      g.textAlign = 'right';
      g.fillText(fmtTick(y, sty), L - 6, sy(y) + 4);
    }
    g.strokeStyle = '#9ca3af';
    g.strokeRect(L, T, W - L - R, H - T - B);
    if (ymin < 0 && ymax > 0) {
      g.strokeStyle = '#374151';
      g.beginPath();
      g.moveTo(L, sy(0));
      g.lineTo(W - R, sy(0));
      g.stroke();
    }
    g.fillStyle = '#111827';
    g.font = '12px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(ax.label(), L + (W - L - R) / 2, H - 8);
    g.save();
    g.translate(13, T + (H - T - B) / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(ay.label(), 0, 0);
    g.restore();

    // серії
    g.save();
    g.beginPath();
    g.rect(L, T, W - L - R, H - T - B);
    g.clip();
    let ci = 0;
    const sorted = [...groups.keys()].sort((a, b) => a - b);
    for (const s of sorted) {
      const gr = groups.get(s);
      const color = COLORS[ci++ % COLORS.length];
      const tl = lines.get(s);
      if (tl) {
        g.strokeStyle = color;
        g.setLineDash([5, 4]);
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(sx(0), sy(tl.b));
        g.lineTo(sx(xmax), sy(tl.a * xmax + tl.b));
        g.stroke();
        g.setLineDash([]);
      }
      g.fillStyle = color;
      for (const p of gr.pts) {
        g.beginPath();
        g.arc(sx(p.x), sy(p.y), 3.6, 0, Math.PI * 2);
        g.fill();
      }
      legend.append(
        el('span', { class: 'lg' }, el('i', { style: { background: color } }), `${t('chart.series')} ${s}`, ' ', mode.seriesLabel(gr.rows.map((r) => r)) ? `(${mode.seriesLabel(gr.rows)})` : ''),
      );
    }
    g.restore();
  }

  return {
    setMode(m) {
      mode = m;
      chartIdx = 0;
      renderTabs();
      draw();
    },
    setRows(r) {
      rows = r;
      draw();
    },
    redraw: draw,
  };
}
