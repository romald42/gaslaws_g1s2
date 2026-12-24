// Розташування частин установки в кімнаті (метри). Висоти беруться з physics/apparatus.js.
// Вісь x — праворуч, y — вгору, z — до глядача. Стійка стоїть на підлозі в точці x = 0, z = 0.

export const LAYOUT = {
  wallZ: -0.45, // задня стіна
  leftWallX: -2.2,
  rightWallX: 2.2,
  ceilingY: 2.8,

  standHeight: 1.78,
  scaleBottom: 0.7, // жовта шкала стійки: 0 см на цій висоті
  scaleLength: 1.0,

  tubeX: -0.058,
  tubeZ: 0.042,
  resX: 0.085,
  resZ: 0.048,
  carriageOffsetBelowBottom: 0.0, // каретка охоплює колбу за висотою

  // Лінійка стоїть перед трубкою; z — площина шкали
  rulerZ: 0.082,
  rulerLength: 0.5,
  rulerWidth: 0.03,
  rulerEdgeAtTube: -0.058 - 0.001, // правий (робочий) край лінійки біля трубки
  rulerEdgeAtReservoir: 0.085 - 0.012,

  // Стіл і термостат
  tableX: -0.78,
  tableZ: -0.02,
  tableW: 1.0,
  tableD: 0.62,
  tableH: 0.75,
  bathX: -0.62,
  bathZ: 0.0,
  bathW: 0.34,
  bathD: 0.22,
  bathH: 0.18,
  bathWaterH: 0.15,

  thermometerX: -0.73,
  thermometerZ: 0.05,

  barometerX: 0.62,
  barometerY: 1.58,
};
