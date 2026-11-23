import * as THREE from 'three';
import { plasticMaterial, steelMaterial } from '../scene/materials.js';
import { makeThreadTexture } from '../scene/textures.js';

/**
 * Instrumentos presos ao controle no VR.
 *
 * O eixo -Z local do controle é a direção de inserção. Isso deixa a leitura
 * clínica natural: apontar a agulha para baixo = 90° em relação à pele. A ponta
 * fica 12 cm à frente do controle, que é uma distância confortável de trabalho
 * para o Touch Plus do Quest 3S.
 */

const STEEL = steelMaterial({ color: 0xe9f0f6, roughness: 0.16 });
const STEEL_MATTE = steelMaterial({ color: 0xb4c2ce, roughness: 0.34 });
const GRIP = plasticMaterial({ color: 0x273540, roughness: 0.58 });
const RING = steelMaterial({ color: 0xc8a65c, roughness: 0.28 });

function cylinder(radiusTop, radiusBottom, height, material, segments = 12) {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material
  );
}

function box(w, h, d, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
}

function addAt(group, mesh, x, y, z) {
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

export class InstrumentTool {
  constructor(kind = 'holder') {
    this.kind = kind;
    this.group = new THREE.Group();
    this.group.name = `vr-tool-${kind}`;

    // Ponta de trabalho usada para medir entrada, saída e profundidade.
    this.tip = new THREE.Object3D();
    this.tip.position.set(0, 0, -0.12);
    this.group.add(this.tip);
    this.insertAxis = new THREE.Vector3(0, 0, -1);

    if (kind === 'holder') this.buildHolder();
    else this.buildForceps();
  }

  buildHolder() {
    const handle = cylinder(0.0065, 0.0075, 0.086, GRIP);
    handle.rotation.x = -Math.PI / 2;
    addAt(this.group, handle, 0, 0, -0.045);

    const collar = cylinder(0.0042, 0.0042, 0.012, RING, 16);
    collar.rotation.x = -Math.PI / 2;
    addAt(this.group, collar, 0, 0, -0.088);

    const shaft = cylinder(0.0026, 0.003, 0.028, STEEL_MATTE, 10);
    shaft.rotation.x = -Math.PI / 2;
    addAt(this.group, shaft, 0, 0, -0.099);

    for (const sign of [-1, 1]) {
      const jaw = box(0.0015, 0.0016, 0.016, STEEL);
      addAt(this.group, jaw, sign * 0.0016, 0, -0.106);
    }

    // Agulha curva presa nas mandíbulas: arco no plano YZ, ponta em -Z.
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.009, 0.00062, 8, 40, Math.PI * 0.75),
      STEEL
    );
    arc.rotation.y = Math.PI / 2;
    addAt(this.group, arc, 0, 0, -0.111);

    const point = new THREE.Mesh(new THREE.ConeGeometry(0.00065, 0.0032, 10), STEEL);
    point.rotation.x = -Math.PI / 2;
    addAt(this.group, point, 0, 0, -0.1205);

    const threadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.004, -0.11),
      new THREE.Vector3(0.004, 0.008, -0.085),
      new THREE.Vector3(0.012, 0.01, -0.06),
      new THREE.Vector3(0.02, 0.006, -0.035),
    ]);
    const thread = new THREE.Mesh(
      new THREE.TubeGeometry(threadCurve, 20, 0.00032, 6, false),
      new THREE.MeshPhysicalMaterial({
        color: 0x2f4f8f,
        map: makeThreadTexture(2),
        roughness: 0.45,
        metalness: 0,
        sheen: 0.3,
        toneMapped: true,
      })
    );
    this.group.add(thread);
    this.thread = thread;
  }

  buildForceps() {
    const handle = cylinder(0.0055, 0.0065, 0.07, GRIP);
    handle.rotation.x = -Math.PI / 2;
    addAt(this.group, handle, 0, 0, -0.04);

    for (const sign of [-1, 1]) {
      const arm = box(0.0014, 0.0016, 0.055, STEEL);
      arm.rotation.y = sign * 0.012;
      addAt(this.group, arm, sign * 0.0022, 0, -0.087);
    }

    const grippingTip = box(0.006, 0.002, 0.006, STEEL_MATTE);
    addAt(this.group, grippingTip, 0, 0, -0.116);
  }

  /** Direção de inserção no mundo (aponta para onde a agulha entra na pele). */
  worldAxis(target = new THREE.Vector3()) {
    return target.copy(this.insertAxis).applyQuaternion(
      this.group.getWorldQuaternion(new THREE.Quaternion())
    );
  }

  worldTip(target = new THREE.Vector3()) {
    return this.tip.getWorldPosition(target);
  }

  dispose() {
    this.group.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry?.dispose();
      if (child.material && child.material !== STEEL && child.material !== STEEL_MATTE &&
          child.material !== GRIP && child.material !== RING) {
        child.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
