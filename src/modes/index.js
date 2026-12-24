import boyle from './boyle.js';
import gayLussac from './gayLussac.js';
import charles from './charles.js';

export const MODES = [boyle, gayLussac, charles];
export const modeById = (id) => MODES.find((m) => m.id === id) ?? boyle;
