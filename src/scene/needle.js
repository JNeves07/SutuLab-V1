import * as THREE from 'three';
import { steelMaterial } from './materials.js';
import { makeThreadTexture } from './textures.js';

/**
 * Agulha curva de sutura com fio trançado. A geometria fica no plano vertical
 * (XY), com a ponta exatamente na origem do grupo: assim o guia apoia a ponta
 * no ponto de entrada medido na pele.
 */
export class Needle {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'needle';
    this.group.visible = false;

    const metal = steelMaterial({ color: 0xe8eff6, roughness: 0.16 });
    metal.envMapIntensity = 1.5;

    // Corpo curvo: 3/8 de círculo, ponta para baixo.
    const radius = 0.014;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.00062, 10, 96, Math.PI * 0.75),
      metal
    );
    arc.rotation.z = -Math.PI / 2;
    arc.position.y = radius;
    arc.castShadow = false;
    this.group.add(arc);

    // Ponta cortante, alinhada ao ponto de entrada.
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.00068, 0.0036, 12), metal);
    tip.rotation.z = Math.PI;
    tip.position.y = 0.0018;
    this.group.add(tip);

    // Haste (swage) na tangente do arco.
    const tangent = new THREE.Vector2(-Math.SQRT1_2, Math.SQRT1_2);
    const end = new THREE.Vector2(radius * Math.SQRT1_2, radius + radius * Math.SQRT1_2);
    const shankLength = 0.011;
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.00052, 0.0006, shankLength, 12), metal);
    shank.position.set(
      end.x + tangent.x * shankLength / 2,
      end.y + tangent.y * shankLength / 2,
      end.x * 0
    );
    shank.rotation.z = Math.PI / 4;
    this.group.add(shank);

    const threadStart = new THREE.Vector3(
      end.x + tangent.x * shankLength,
      end.y + tangent.y * shankLength,
      0
    );
    const threadCurve = new THREE.CatmullRomCurve3([
      threadStart,
      threadStart.clone().add(new THREE.Vector3(0.007, 0.011, 0)),
      threadStart.clone().add(new THREE.Vector3(0.024, 0.016, 0)),
      threadStart.clone().add(new THREE.Vector3(0.044, 0.012, 0.002)),
    ]);
    const thread = new THREE.Mesh(
      new THREE.TubeGeometry(threadCurve, 36, 0.00034, 7, false),
      new THREE.MeshPhysicalMaterial({
        color: 0x2f4f8f,
        map: makeThreadTexture(),
        roughness: 0.42,
        metalness: 0,
        sheen: 0.3,
        sheenColor: new THREE.Color(0xcfe0ff),
        clearcoat: 0.2,
        clearcoatRoughness: 0.5,
        envMapIntensity: 0.6,
      })
    );
    this.group.add(thread);

    this.arc = arc;
    this.animating = false;
    this._anim = null;
  }

  get object3d() {
    return this.group;
  }

  setGuide(position, angleDeg = 90) {
    this.group.position.copy(position);
    const tilt = (1 - Math.min(90, Math.max(15, angleDeg)) / 90) * (Math.PI / 2.2);
    this.group.rotation.set(tilt, 0, 0);
    this.group.visible = true;
    this.group.scale.setScalar(1);
  }

  hide() {
    this.group.visible = false;
    this.animating = false;
    this._anim = null;
  }

  /** Anima a passagem do ponto de entrada ao de saída. */
  animatePass(entryWorld, exitWorld, duration = 900) {
    const start = entryWorld.clone();
    const end = exitWorld.clone();
    const mid = start.clone().lerp(end, 0.5);
    mid.y += Math.min(0.05, Math.max(0.02, start.distanceTo(end) * 0.7));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

    this.group.visible = true;
    this.animating = true;
    this._anim = { curve, elapsed: 0, duration };

    return new Promise((resolve) => {
      this._resolve = resolve;
    });
  }

  update(dt) {
    if (!this.animating || !this._anim) return;
    this._anim.elapsed += dt * 1000;
    const t = Math.min(1, this._anim.elapsed / this._anim.duration);
    const pos = this._anim.curve.getPoint(t);
    const next = this._anim.curve.getPoint(Math.min(1, t + 0.02));
    this.group.position.copy(pos);
    this.group.lookAt(next);
    this.group.rotateZ(Math.PI / 2);

    if (t >= 1) {
      this.animating = false;
      this.group.visible = false;
      const resolve = this._resolve;
      this._resolve = null;
      this._anim = null;
      resolve?.();
    }
  }
}
