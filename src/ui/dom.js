/** Маленький помічник для створення DOM без фреймворку. */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') node.innerHTML = v;
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

/** Число з рядка, введеного студентом (допускається кома). */
export function parseNum(s) {
  if (s === null || s === undefined) return NaN;
  const v = String(s).trim().replace(',', '.').replace(/\s/g, '');
  if (v === '') return NaN;
  return Number(v);
}

/** Формат числа з десятковою комою. */
export function fmt(v, digits = 1) {
  if (!Number.isFinite(v)) return '—';
  return v.toFixed(digits).replace('.', ',');
}
