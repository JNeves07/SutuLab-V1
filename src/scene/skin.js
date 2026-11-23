import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAD, PAD_TOP, WOUND, plannedStitchPositions } from './config.js';
import {
  makePunctureTexture,
  makeSkinSet,
  makeThreadTexture,
  makeWoundBedTexture,
  makeWoundWallTexture,
} from './textures.js';
import { addContactShadow, skinMaterial } from './materials.js';

/**
 * Modelo anatômico de treino em camadas.
 *
 * Duas metades de pele com bordas arredondadas, parede da ferida com
 * epiderme, derme e tecido subcutâneo, leito com coágulo, poros, pelos e
 * fios trançados. Tudo procedural, com a mesma leitura métrica da V1.
 */
export class Skin {
  constructor({ anisotropy = 4, shadows = false, stitchCount = 4, detail = 1 } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'skin-pad';
    this.group.position.set(0, PAD_TOP, PAD.z);

    this.enabled = false;
    this.onSelect = null;
    this.stitchCount = stitchCount;
    this.planned = plannedStitchPositions(stitchCount);
    this.closure = 0;
    this.closureTarget = 0;
    this.stitches = [];
    this.time = 0;

    const skinMaps = makeSkinSet(anisotropy);
    this.skinMaps = skinMaps;
    const topMaterial = skinMaterial(skinMaps, { roughness: 0.6 });
    topMaterial.polygonOffset = true;
    topMaterial.polygonOffsetFactor = -1;
    topMaterial.polygonOffsetUnits = -1;
    this.topMaterial = topMaterial;

    const bodyMaterial = skinMaterial({}, { color: 0xd29a77, roughness: 0.66 });
    bodyMaterial.sheen = 0.35;
    this.bodyMaterial = bodyMaterial;

    const edgeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xc07f66,
      roughness: 0.48,
      metalness: 0,
      sheen: 0.5,
      sheenColor: new THREE.Color(0xffc0a6),
      sheenRoughness: 0.6,
      envMapIntensity: 0.6,
    });

    const wallMaterial = new THREE.MeshPhysicalMaterial({
      map: makeWoundWallTexture(anisotropy),
      roughness: 0.36,
      metalness: 0,
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.8,
    });

    const bedMaterial = new THREE.MeshPhysicalMaterial({
      map: makeWoundBedTexture(anisotropy),
      roughness: 0.32,
      metalness: 0,
      clearcoat: 0.4,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.7,
    });

    const halfWidth = PAD.width / 2;
    const halfDepth = PAD.depth / 2;
    const thickness = PAD.thickness;
    const slabDepth = halfDepth - WOUND.lip;
    const wallHeight = 0.013;

    this.slabs = [];
    this.topPlanes = [];

    const hairGeo = new THREE.CylinderGeometry(0.00005, 0.00007, 1, 3);
    hairGeo.translate(0, 0.5, 0);
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.82, metalness: 0 });
    const hairCount = Math.round(46 * detail);

    const rand = seeded(4417);

    for (const side of ['left', 'right']) {
      const sign = side === 'left' ? 1 : -1;
      const slabGroup = new THREE.Group();

      // Corpo da metade da pele, com cantos arredondados.
      const slab = new THREE.Mesh(
        new RoundedBoxGeometry(PAD.width, thickness, slabDepth, 6, 0.0055),
        bodyMaterial
      );
      slab.position.set(0, -thickness / 2, sign * (WOUND.lip + slabDepth / 2));
      slab.castShadow = shadows;
      slab.receiveShadow = shadows;
      slabGroup.add(slab);

      // Superfície superior com microrrelevo, poros, veias e pelos.
      const topGeo = new THREE.PlaneGeometry(PAD.width, slabDepth, 48, 32);
      const topPos = topGeo.attributes.position;
      for (let i = 0; i < topPos.count; i += 1) {
        const u = topPos.getX(i);
        const v = topPos.getY(i);
        const edge = Math.min(slabDepth / 2 - Math.abs(v), PAD.width / 2 - Math.abs(u));
        const fade = Math.min(1, edge / 0.012);
        const relief =
          (Math.sin(u * 420 + v * 260) * 0.5 + Math.sin(u * 170 - v * 380) * 0.5) *
          0.00008 *
          fade;
        topPos.setZ(i, relief);
      }
      topPos.needsUpdate = true;
      topGeo.computeVertexNormals();

      const top = new THREE.Mesh(topGeo, topMaterial);
      top.rotation.x = -Math.PI / 2;
      top.position.set(0, 0.00055, sign * (WOUND.lip + slabDepth / 2));
      top.receiveShadow = shadows;
      top.userData.handler = this;
      top.userData.side = side;
      slabGroup.add(top);
      this.topPlanes.push(top);

      // Borda enrolada da ferida (eversão discreta).
      const edgePoints = [];
      const segments = 34;
      for (let i = 0; i <= segments; i += 1) {
        const x = -WOUND.length / 2 - 0.0012 + (WOUND.length + 0.0024) * (i / segments);
        const wave = Math.sin(i * 1.7) * 0.00012;
        edgePoints.push(new THREE.Vector3(x, 0.0003, sign * (WOUND.lip + wave)));
      }
      const edgeCurve = new THREE.CatmullRomCurve3(edgePoints);
      const rolled = new THREE.Mesh(
        new THREE.TubeGeometry(edgeCurve, 56, 0.0011, 10, false),
        edgeMaterial
      );
      rolled.castShadow = false;
      rolled.receiveShadow = shadows;
      slabGroup.add(rolled);

      // Parede interna da ferida, em camadas.
      const wall = new THREE.Mesh(
        new THREE.PlaneGeometry(WOUND.length + 0.0016, wallHeight, 32, 6),
        wallMaterial
      );
      wall.position.set(0, -wallHeight / 2 + 0.0002, sign * (WOUND.lip - 0.00035));
      if (sign > 0) wall.rotation.y = Math.PI;
      wall.receiveShadow = shadows;
      slabGroup.add(wall);

      // Pelos curtos, distribuídos só na área visível da metade.
      if (hairCount > 0) {
        const hairs = new THREE.InstancedMesh(hairGeo, hairMat, hairCount);
        hairs.castShadow = false;
        const dummy = new THREE.Object3D();
        for (let i = 0; i < hairCount; i += 1) {
          const x = (rand() - 0.5) * (PAD.width - 0.02);
          const z = WOUND.lip + 0.006 + rand() * (slabDepth - 0.012);
          const len = 0.0035 + rand() * 0.006;
          const tilt = (rand() - 0.5) * 0.5;
          dummy.position.set(x, 0.0008, sign * z);
          dummy.rotation.set(Math.PI / 2 + tilt, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
          dummy.scale.set(1, len, 1);
          dummy.updateMatrix();
          hairs.setMatrixAt(i, dummy.matrix);
        }
        hairs.instanceMatrix.needsUpdate = true;
        slabGroup.add(hairs);
      }

      slabGroup.userData.side = side;
      slabGroup.userData.baseZ = sign * (WOUND.lip + slabDepth / 2);
      this.group.add(slabGroup);
      this.slabs.push(slabGroup);
    }

    // Leito da ferida, mais raso que a espessura do modelo.
    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(WOUND.length + 0.0015, WOUND.gap + 0.0035, 40, 10),
      bedMaterial
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(0, -wallHeight + 0.0002, 0);
    bed.receiveShadow = shadows;
    this.group.add(bed);
    this.bed = bed;

    // Base de apoio (fica embutida na mesa, serve de acabamento).
    const base = new THREE.Mesh(
      new RoundedBoxGeometry(PAD.width + 0.01, 0.007, PAD.depth + 0.01, 3, 0.002),
      new THREE.MeshStandardMaterial({ color: 0xe8e1d5, roughness: 0.9 })
    );
    base.position.set(0, -thickness - 0.0035, 0);
    base.receiveShadow = shadows;
    this.group.add(base);

    // Sombra de contato na mesa.
    addContactShadow(this.group, PAD.width + 0.075, PAD.depth + 0.075, {
      opacity: 0.5,
      y: -thickness + 0.0004,
    });

    // Guias de referência
    this.guides = new THREE.Group();
    const guideMaterial = (color) => new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const entryMat = guideMaterial(0x0b7a70);
    const exitMat = guideMaterial(0x2568a8);
    const ringGeo = new THREE.RingGeometry(0.0022, 0.0036, 24);
    this.planned.forEach((x) => {
      for (const side of ['entry', 'exit']) {
        const ring = new THREE.Mesh(ringGeo, side === 'entry' ? entryMat : exitMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.0018, side === 'entry' ? WOUND.lip + 0.005 : -(WOUND.lip + 0.005));
        ring.visible = false;
        this.guides.add(ring);
      }
    });
    this.group.add(this.guides);

    // Linha central virtual da ferida
    const axis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-WOUND.length / 2 - 0.01, 0.002, 0),
        new THREE.Vector3(WOUND.length / 2 + 0.01, 0.002, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0x2568a8, transparent: true, opacity: 0.3 })
    );
    axis.visible = false;
    this.axis = axis;
    this.group.add(axis);

    this.stitchGroup = new THREE.Group();
    this.group.add(this.stitchGroup);

    this.threadTexture = makeThreadTexture(anisotropy);
    this.punctureTexture = makePunctureTexture(anisotropy);

    this.raycastables = [...this.topPlanes];
  }

  get origin() {
    return this.group.position;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  setOnSelect(fn) {
    this.onSelect = fn;
  }

  onHover() {}

  onDown() {
    // O clique é resolvido no pointerUp (onUp) para evitar seleção acidental.
    this._down = true;
  }

  onMove() {}

  onUp(hit) {
    if (!this.enabled || !hit?.point) return;
    if (!this._down) return;
    this._down = null;
    const local = this.group.worldToLocal(hit.point.clone());
    const measurement = this.measure(local);
    if (!measurement.inBounds) return;
    this.onSelect?.(measurement, hit);
  }

  /** Converte um ponto local em medidas clínicas. */
  measure(local) {
    const halfWidth = PAD.width / 2;
    const halfDepth = PAD.depth / 2;
    const side = local.z >= 0 ? 'entry' : 'exit';
    const edgeDistanceMm = (Math.abs(local.z) - WOUND.lip) * 1000;
    const inBounds = Math.abs(local.x) <= halfWidth - 0.004 && Math.abs(local.z) <= halfDepth - 0.004;
    return {
      side,
      xMm: local.x * 1000,
      zMm: local.z * 1000,
      edgeDistanceMm,
      inBounds,
      local: local.clone(),
    };
  }

  setGuides(visible, planned = this.planned) {
    this.planned = planned;
    this.guides.children.forEach((ring, index) => {
      const x = planned[Math.floor(index / 2)] ?? 0;
      ring.position.x = x;
      ring.visible = visible;
    });
    this.axis.visible = visible;
  }

  /** Posição mundial do alvo ideal (entrada/saída) de um ponto. */
  guideWorld(index, side = 'entry') {
    const x = this.planned[index] ?? 0;
    const z = side === 'entry' ? WOUND.lip + 0.005 : -(WOUND.lip + 0.005);
    return this.group.localToWorld(new THREE.Vector3(x, 0.0018, z));
  }

  setClosure(value) {
    this.closureTarget = Math.min(1, Math.max(0, value));
  }

  /** Registra visualmente um ponto concluído (fio, orifícios e nó). */
  addStitchVisual({ entry, exit, tension = 0.6 }) {
    const color = tension > 0.9 ? 0x9d3b38 : 0x2f4f8f;
    const threadMat = new THREE.MeshPhysicalMaterial({
      color,
      map: this.threadTexture,
      roughness: 0.38,
      metalness: 0,
      sheen: 0.4,
      sheenColor: new THREE.Color(0xcfe0ff),
      sheenRoughness: 0.6,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.6,
      side: THREE.DoubleSide,
    });

    const zEntry = WOUND.lip + Math.max(0.0022, entry?.edgeDistanceMm / 1000 || 0.005);
    const zExit = -(WOUND.lip + Math.max(0.0022, exit?.edgeDistanceMm / 1000 || 0.005));
    const xEntry = (entry?.xMm ?? 0) / 1000;
    const xExit = (exit?.xMm ?? 0) / 1000;

    const lift = 0.0045 + tension * 0.0035;
    const midX = (xEntry + xExit) / 2;
    const midZ = (zEntry + zExit) / 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xEntry, 0.0011, zEntry),
      new THREE.Vector3(xEntry + (midX - xEntry) * 0.4, lift * 0.75, zEntry + (midZ - zEntry) * 0.55),
      new THREE.Vector3(midX, lift, midZ + 0.0025),
      new THREE.Vector3(xExit + (midX - xExit) * 0.4, lift * 0.72, zExit + (midZ - zExit) * 0.55),
      new THREE.Vector3(xExit, 0.0011, zExit),
    ]);

    // Geometrias com o mesmo material são fundidas para reduzir draw calls no
    // Quest 3S: cada ponto vira três objetos (fio, orifícios e bordas).
    const threadParts = [new THREE.TubeGeometry(curve, 36, 0.00042, 6, false)];
    const punctureParts = [];
    const rimParts = [];
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();

    for (const [x, z] of [[xEntry, zEntry], [xExit, zExit]]) {
      const puncture = new THREE.PlaneGeometry(0.0042, 0.0042);
      quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      matrix.compose(new THREE.Vector3(x, 0.00105, z), quaternion, new THREE.Vector3(1, 1, 1));
      puncture.applyMatrix4(matrix);
      punctureParts.push(puncture);

      const rim = new THREE.TorusGeometry(0.00135, 0.00022, 6, 16);
      quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
      matrix.compose(new THREE.Vector3(x, 0.0011, z), quaternion, new THREE.Vector3(1, 1, 1));
      rim.applyMatrix4(matrix);
      rimParts.push(rim);
    }

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xEntry, 0.0014, zEntry),
      new THREE.Vector3(xEntry + 0.0025, 0.0022, zEntry + 0.0012),
      new THREE.Vector3(xEntry + 0.0055, 0.0012, zEntry + 0.0018),
    ]);
    threadParts.push(new THREE.TubeGeometry(tailCurve, 8, 0.00032, 4, false));

    for (const [rot, scale] of [[0.3, 1], [1.5, 0.86]]) {
      const loop = new THREE.TorusGeometry(0.0015 * scale, 0.00034, 6, 16);
      quaternion.setFromEuler(new THREE.Euler(Math.PI / 2 + rot * 0.4, 0, rot));
      matrix.compose(
        new THREE.Vector3(xEntry, 0.0014 + rot * 0.0003, zEntry),
        quaternion,
        new THREE.Vector3(1, 1, 1)
      );
      loop.applyMatrix4(matrix);
      threadParts.push(loop);
    }

    const threadMesh = new THREE.Mesh(mergeGeometries(threadParts), threadMat);
    const punctures = new THREE.Mesh(mergeGeometries(punctureParts), new THREE.MeshBasicMaterial({
      map: this.punctureTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }));
    punctures.renderOrder = 3;
    const rims = new THREE.Mesh(mergeGeometries(rimParts), new THREE.MeshStandardMaterial({
      color: 0xb4705a,
      roughness: 0.5,
    }));
    this.stitchGroup.add(threadMesh, punctures, rims);
    for (const geometry of [...threadParts, ...punctureParts, ...rimParts]) geometry.dispose();

    this.stitches.push({ tube: threadMesh, tension });
  }

  reset() {
    while (this.stitchGroup.children.length) {
      const child = this.stitchGroup.children.pop();
      child.traverse?.((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (obj.material && obj.material !== this.topMaterial) obj.material.dispose();
        }
      });
      child.geometry?.dispose();
    }
    this.stitches = [];
    this.closure = 0;
    this.closureTarget = 0;
    this.slabs.forEach((slab) => {
      slab.position.z = 0;
    });
    this.setGuides(false);
    this.setEnabled(false);
  }

  update(dt) {
    this.time += dt;
    const diff = this.closureTarget - this.closure;
    if (Math.abs(diff) > 0.0005) {
      this.closure += diff * Math.min(1, dt * 4.5);
      const shift = this.closure * (WOUND.gap / 2);
      for (const slab of this.slabs) {
        const sign = slab.userData.side === 'left' ? -1 : 1;
        slab.position.z = sign * shift;
      }
    }

    // Pulso das guias
    if (this.guides.visible) {
      const pulse = 1 + Math.sin(this.time * 3.6) * 0.12;
      this.guides.children.forEach((ring) => {
        if (ring.visible) ring.scale.setScalar(pulse);
      });
    }
  }
}

function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
