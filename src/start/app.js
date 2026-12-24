import { t } from '../i18n/index.js';
import { el } from '../ui/dom.js';
import { createMenu } from './menu.js';
import { createGuide } from './guide.js';

/**
 * Екрани лабораторної: стартове меню, підготовка та сама установка.
 * Установка створюється один раз; поки відкрито меню або підготовку, вона стоїть на паузі.
 */
export class App {
  constructor(container, { screen = 'menu' } = {}) {
    this.lab = null;
    this.disposed = false;
    this.root = el('div', { class: 'lab01-app' });
    container.append(this.root);

    this.menu = createMenu(this.root, {
      onReady: () => this.openLab(),
      onPrepare: () => this.show('guide'),
    });
    this.guide = createGuide(this.root, {
      onMenu: () => this.show('menu'),
      onReady: (modeId) => this.openLab(modeId),
    });
    this.labHost = el('div', { class: 'lab-host' });
    this.message = el('div', { class: 'screen loading' });
    this.root.append(this.labHost, this.message);

    if (screen === 'lab') this.openLab();
    else this.show(screen);
  }

  show(name) {
    this.screen = name;
    this.menu.root.hidden = name !== 'menu';
    this.guide.root.hidden = name !== 'guide';
    this.labHost.hidden = name !== 'lab';
    this.message.hidden = name !== 'loading';
    if (name === 'lab') this.lab?.resume();
    else this.lab?.pause();
    if (name === 'menu') this.menu.update({ started: this.lab !== null });
    if (name === 'guide') this.guide.focus();
  }

  /** Відкрити установку; modeId — дослід, з якого почати (або останній відкритий). */
  async openLab(modeId) {
    if (!this.lab) {
      this.message.replaceChildren(el('p', {}, t('start.loading')));
      this.show('loading');
      try {
        const { Lab } = await import('../lab.js');
        if (this.disposed) return;
        // контейнер має бути видимим, щоб установка одразу отримала правильний розмір
        this.labHost.hidden = false;
        this.lab = new Lab(this.labHost, { onMenu: () => this.show('menu') });
        // У режимі розробки лабораторну можна дослідити з консолі: __lab.state, __lab.controls
        if (import.meta.env?.DEV) window.__lab = this.lab;
      } catch (err) {
        console.error(err);
        this.labHost.replaceChildren();
        this.labHost.hidden = true;
        this.message.replaceChildren(
          el('p', {}, t('start.failed')),
          el('button', { class: 'btn', onClick: () => this.show('menu') }, t('start.toMenu')),
        );
        return;
      }
    }
    if (modeId) this.lab.setMode(modeId);
    this.show('lab');
  }

  dispose() {
    this.disposed = true;
    this.lab?.dispose();
    this.guide.dispose();
    this.root.remove();
  }
}
