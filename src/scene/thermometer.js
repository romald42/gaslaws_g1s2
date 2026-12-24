import * as THREE from 'three';
import { LAYOUT as L } from './layout.js';
import { materials } from './materials.js';
import { thermometerScaleTexture } from './textures.js';

const Y_ZERO = 0.93; // висота позначки 0 °C
const M_PER_K = 0.002; // 2 мм на градус: поділка 0,5 °C = 1 мм

/** Лабораторний скляний термометр 0–100 °C, занурений у ванну термостата. */
export function buildThermometer() {
  const group = new THREE.Group();
  group.name = 'thermometer';
  group.position.set(L.thermometerX, 0, L.thermometerZ);
  const yBottom = 0.79;
  const yTop = 1.15;

  // Тонке прозоре скло, щоб шкала читалася
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.07,
    roughness: 0.03,
    envMapIntensity: 0.9,
    depthWrite: false,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, yTop - yBottom, 24), glass);
  body.position.y = (yTop + yBottom) / 2;
  group.add(body);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  cap.position.y = yTop;
  group.add(cap);

  // резервуар термометра (кулька) з підфарбованою рідиною
  const liquidMat = new THREE.MeshStandardMaterial({ color: 0xc0182a, roughness: 0.3, emissive: 0x300006 });
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0028, 0.03, 16), liquidMat);
  bulb.position.y = yBottom + 0.018;
  group.add(bulb);

  // шкала — молочна пластинка за капіляром
  const tex = thermometerScaleTexture();
  const { H, W } = tex.userData;
  const plateH = H / 20000; // 20 px на мм
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(W / 20000, plateH),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, envMapIntensity: 0.4 }),
  );
  plate.position.set(0.0012, Y_ZERO - 0.004 + plateH / 2, -0.0012);
  group.add(plate);

  // капіляр
  const capillary = new THREE.Mesh(new THREE.CylinderGeometry(0.00045, 0.00045, 1, 8), liquidMat);
  capillary.position.set(-0.0029, 0, 0.0004);
  group.add(capillary);

  // затискач на стінці ванни
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.02), materials.darkMetal);
  clip.position.set(0, 0.935, -0.012);
  group.add(clip);

  group.traverse((o) => {
    if (o.isMesh) {
      o.userData.part = 'thermometer';
      o.userData.interactive = 'thermometer';
    }
  });

  /** Показ у °C (уже із систематичною похибкою термометра). */
  function setReading(tC) {
    const yTopLiquid = Math.min(Y_ZERO + tC * M_PER_K, yTop - 0.006);
    const yFrom = yBottom + 0.03;
    const h = Math.max(yTopLiquid - yFrom, 0.001);
    capillary.scale.y = h;
    capillary.position.y = yFrom + h / 2;
  }
  setReading(20);

  const focus = new THREE.Vector3(L.thermometerX, Y_ZERO + 0.05, L.thermometerZ);
  return { group, setReading, focus, yForTemp: (tC) => Y_ZERO + tC * M_PER_K };
}
