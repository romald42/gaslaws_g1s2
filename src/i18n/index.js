import uk from './uk.js';

const dictionaries = { uk };
let current = uk;

/** Змінити мову. Спершу словник треба додати через registerLanguage. */
export function setLanguage(lang) {
  if (dictionaries[lang]) current = dictionaries[lang];
}

export function registerLanguage(lang, dict) {
  dictionaries[lang] = dict;
}

/**
 * Рядок за шляхом 'section.key'. Підстановки: t('marks.placing', { mark: 'М1' }).
 * Масиви повертаються як є.
 */
export function t(path, params) {
  let v = current;
  for (const p of path.split('.')) v = v?.[p];
  if (v === undefined) return path;
  if (typeof v === 'string' && params) {
    return v.replace(/\{(\w+)\}/g, (_, k) => (k in params ? params[k] : `{${k}}`));
  }
  return v;
}
