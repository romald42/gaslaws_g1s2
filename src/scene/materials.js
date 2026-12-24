import * as THREE from 'three';

// Спільні матеріали. Скло буває «реалістичним» (transmission) і «простим» (прозорість):
// перемикається в налаштуваннях, якщо бракує продуктивності.

const glassTransmission = new THREE.MeshPhysicalMaterial({
  color: 0xe4f1ee,
  metalness: 0,
  // Нульова шорсткість: інакше ртуть і шкала за склом виглядають розмитими
  roughness: 0,
  transmission: 1,
  thickness: 0.004,
  ior: 1.5,
  specularIntensity: 1,
  envMapIntensity: 1.8,
  side: THREE.FrontSide,
  // Не пишемо глибину, щоб вода й частинки всередині посудин залишалися видимими
  depthWrite: false,
});

const glassSimple = new THREE.MeshPhysicalMaterial({
  color: 0xe8f4f2,
  metalness: 0,
  roughness: 0.05,
  transparent: true,
  opacity: 0.22,
  clearcoat: 1,
  envMapIntensity: 1.8,
  specularIntensity: 1,
  depthWrite: false,
  side: THREE.DoubleSide,
});

export const materials = {
  glass: glassTransmission,
  glassSimple,
  mercury: new THREE.MeshPhysicalMaterial({
    color: 0xc4c8cc,
    metalness: 1,
    roughness: 0.1,
    envMapIntensity: 1.1,
  }),
  water: new THREE.MeshPhysicalMaterial({
    color: 0xcfe9f2,
    metalness: 0,
    roughness: 0.1,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    envMapIntensity: 0.8,
  }),
  aluminium: new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 0.75, roughness: 0.38 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x4a4d52, metalness: 0.6, roughness: 0.45 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.85, roughness: 0.3 }),
  castIron: new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.3, roughness: 0.7 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0xc48c7e, metalness: 0, roughness: 0.62 }),
  blackRubber: new THREE.MeshStandardMaterial({ color: 0x26272a, metalness: 0, roughness: 0.8 }),
  redPlastic: new THREE.MeshStandardMaterial({ color: 0xd8312a, metalness: 0, roughness: 0.4 }),
  greyPlastic: new THREE.MeshStandardMaterial({ color: 0xd8d6cf, metalness: 0, roughness: 0.55 }),
  blackPlastic: new THREE.MeshStandardMaterial({ color: 0x1d1e20, metalness: 0.1, roughness: 0.5 }),
  greenSwitch: new THREE.MeshStandardMaterial({ color: 0x1e9a4c, metalness: 0, roughness: 0.35 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xc9a77a, metalness: 0, roughness: 0.6 }),
};

/** Перемкнути все скло між реалістичним і простим. */
export function setGlassQuality(root, realistic) {
  root.traverse((o) => {
    if (!o.isMesh || !o.userData.glass) return;
    o.material = realistic ? glassTransmission : glassSimple;
  });
}

/** Позначити меш як скляний (щоб перемикати якість). */
export function glassMesh(geometry) {
  const m = new THREE.Mesh(geometry, glassTransmission);
  m.userData.glass = true;
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
