// Точка входу. mountLab(container) вбудовує лабораторну в будь-який елемент сторінки,
// тож її можна буде підключити до спільного сайту з вибором лабораторних.
import './ui/styles.css';
import './start/start.css';
import { App } from './start/app.js';

/**
 * Вбудувати лабораторну роботу №1 у контейнер. Спершу показується стартове меню.
 * @param {HTMLElement} container елемент, який лабораторна займе повністю
 * @param {{screen?: 'menu'|'guide'|'lab'}} [options] з якого екрана почати
 * @returns {{dispose: () => void, app: App}}
 */
export function mountLab(container, options) {
  const app = new App(container, options);
  return {
    app,
    dispose: () => app.dispose(),
  };
}

export default mountLab;
