import * as THREE from 'three';

/**
 * Лупа ×4: кружок навколо курсора. Той самий кадр рендериться вдруге в маленьку текстуру
 * за допомогою setViewOffset (вирізаємо з повного кадру квадрат навколо курсора), а потім
 * текстура малюється круглим диском поверх основного кадру.
 */
export class Magnifier {
  constructor(renderer, { radius = 95, zoom = 4 } = {}) {
    this.renderer = renderer;
    this.radius = radius;
    this.zoom = zoom;
    this.enabled = true;
    this.active = false; // курсор над сценою та інструмент увімкнено
    this.x = 0;
    this.y = 0;
    const px = Math.ceil(radius * 2 * Math.min(window.devicePixelRatio || 1, 2));
    this.target = new THREE.WebGLRenderTarget(px, px, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.cam = new THREE.PerspectiveCamera();
    this.overlay = new THREE.Scene();
    this.ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    this.disc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 64),
      new THREE.MeshBasicMaterial({ map: this.target.texture, depthTest: false }),
    );
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1, 1.06, 64),
      new THREE.MeshBasicMaterial({ color: 0x2c2f33, depthTest: false }),
    );
    this.ring2 = new THREE.Mesh(
      new THREE.RingGeometry(1.06, 1.09, 64),
      new THREE.MeshBasicMaterial({ color: 0xd8dde2, depthTest: false }),
    );
    // перехрестя
    const crossMat = new THREE.MeshBasicMaterial({ color: 0x2b6fd6, transparent: true, opacity: 0.55, depthTest: false });
    this.crossH = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.008), crossMat);
    this.crossV = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.24), crossMat);
    this.overlay.add(this.disc, this.ring, this.ring2, this.crossH, this.crossV);
  }

  setPointer(x, y) {
    this.x = x;
    this.y = y;
  }

  /** Намалювати лупу поверх уже готового кадру. */
  render(scene, camera, width, height) {
    if (!this.enabled || !this.active) return;
    const r = this.renderer;
    const s = (this.radius * 2) / this.zoom;
    this.cam.copy(camera);
    this.cam.setViewOffset(width, height, this.x - s / 2, this.y - s / 2, s, s);
    this.cam.updateProjectionMatrix();
    const prevTarget = r.getRenderTarget();
    r.setRenderTarget(this.target);
    r.clear();
    r.render(scene, this.cam);
    r.setRenderTarget(prevTarget);

    this.ortho.left = 0;
    this.ortho.right = width;
    this.ortho.top = height;
    this.ortho.bottom = 0;
    this.ortho.updateProjectionMatrix();
    const cx = this.x;
    const cy = height - this.y;
    for (const m of [this.disc, this.ring, this.ring2]) {
      m.position.set(cx, cy, 0);
      m.scale.setScalar(this.radius);
    }
    for (const m of [this.crossH, this.crossV]) {
      m.position.set(cx, cy, 0);
      m.scale.setScalar(this.radius);
    }
    const auto = r.autoClear;
    r.autoClear = false;
    r.clearDepth();
    r.render(this.overlay, this.ortho);
    r.autoClear = auto;
  }

  dispose() {
    this.target.dispose();
  }
}
