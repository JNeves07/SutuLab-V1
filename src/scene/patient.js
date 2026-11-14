import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PATIENT_POS } from './config.js';
import { makeFaceTexture } from './textures.js';

const SKIN = 0xd9a37e;
const SHIRT = 0x2f5d7c;
const SHIRT_DARK = 0x24485f;
const PANTS = 0x2b3644;

/**
 * Paciente virtual com formas anatômicas arredondadas, respiração discreta e
 * balão de fala claro. O rosto usa um decalque curvo sobre a cabeça, o que
 * evita a aparência de adesivo plano.
 */
export class Patient {
  constructor({ shadows = false } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'patient';
    this.group.position.copy(PATIENT_POS);
    this.time = 0;

    const skinMat = new THREE.MeshPhysicalMaterial({
      color: SKIN,
      roughness: 0.66,
      metalness: 0,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffc4a8),
      sheenRoughness: 0.8,
      clearcoat: 0.04,
      clearcoatRoughness: 0.8,
      envMapIntensity: 0.5,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: SHIRT,
      roughness: 0.9,
      metalness: 0,
      envMapIntensity: 0.45,
    });
    const shirtDarkMat = new THREE.MeshStandardMaterial({
      color: SHIRT_DARK,
      roughness: 0.88,
      metalness: 0,
    });
    const pantsMat = new THREE.MeshStandardMaterial({ color: PANTS, roughness: 0.92, metalness: 0 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b221d, roughness: 0.94, metalness: 0 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x22303c, roughness: 0.7, metalness: 0.05 });

    // Tronco: cápsula achatada, com caimento de malha cirúrgica.
    this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.26, 8, 24), shirtMat);
    this.torso.scale.set(1.38, 1, 0.82);
    this.torso.position.set(0, 0.84, 0);
    this.torso.castShadow = shadows;
    this.torso.receiveShadow = shadows;
    this.group.add(this.torso);

    // Gola em V.
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0075, 8, 28), shirtDarkMat);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1, 0.88, 1);
    collar.position.set(0, 1.075, 0.004);
    this.group.add(collar);

    // Pequeno bolso de peito, comum em scrub.
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.05, 0.004, 2, 0.003), shirtDarkMat);
    pocket.position.set(0.068, 0.9, 0.108);
    pocket.rotation.x = -0.06;
    this.group.add(pocket);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.047, 0.085, 16), skinMat);
    neck.position.set(0, 1.105, 0.002);
    neck.castShadow = shadows;
    this.group.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.215, 0.004);
    this.group.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 32, 24), skinMat);
    head.scale.set(0.94, 1.05, 0.92);
    head.castShadow = shadows;
    head.receiveShadow = shadows;
    this.headGroup.add(head);

    // Decalque facial curvo, ajustado à curvatura do crânio.
    const face = new THREE.Mesh(
      facePatch(0.113, 0.118, 0.0987, 0.1103, 0.0966),
      new THREE.MeshStandardMaterial({
        map: makeFaceTexture(),
        color: 0xffffff,
        roughness: 0.7,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    face.position.set(0, -0.002, 0.0975);
    face.receiveShadow = shadows;
    this.headGroup.add(face);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 10), skinMat);
    nose.scale.set(0.72, 1, 0.85);
    nose.position.set(0, -0.006, 0.1);
    nose.castShadow = shadows;
    this.headGroup.add(nose);

    for (const x of [-0.094, 0.094]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), skinMat);
      ear.scale.set(0.42, 1, 0.72);
      ear.position.set(x, -0.003, 0);
      this.headGroup.add(ear);
      const concha = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), new THREE.MeshStandardMaterial({
        color: 0xc08a6c,
        roughness: 0.75,
      }));
      concha.scale.set(0.35, 0.9, 0.6);
      concha.position.set(x + Math.sign(x) * 0.004, -0.004, 0.004);
      this.headGroup.add(concha);
    }

    // Cabelo: coroa + nuca, deixando o rosto livre.
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.108, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.42),
      hairMat
    );
    crown.scale.set(0.98, 1.03, 0.98);
    crown.position.y = 0.003;
    crown.castShadow = shadows;
    this.headGroup.add(crown);

    const backHair = new THREE.Mesh(
      new THREE.SphereGeometry(
        0.107,
        28,
        18,
        Math.PI * 0.78,
        Math.PI * 1.44,
        Math.PI * 0.3,
        Math.PI * 0.4
      ),
      hairMat
    );
    backHair.scale.set(0.99, 1.02, 0.99);
    backHair.position.y = 0.002;
    this.headGroup.add(backHair);

    // Braços: manga curta, antebraço e mão com dedos.
    this.arms = [];
    for (const sign of [-1, 1]) {
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 6, 16), shirtMat);
      upper.position.set(sign * 0.205, 0.895, -0.004);
      upper.rotation.z = sign * 0.12;
      upper.castShadow = shadows;
      this.group.add(upper);
      this.arms.push(upper);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 10), skinMat);
      elbow.position.set(sign * 0.225, 0.79, 0.004);
      elbow.castShadow = shadows;
      this.group.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.039, 0.15, 6, 16), skinMat);
      forearm.position.set(sign * 0.235, 0.7, 0.026);
      forearm.rotation.x = -0.22;
      forearm.rotation.z = sign * -0.04;
      forearm.castShadow = shadows;
      this.group.add(forearm);

      const bracelet = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.014, 14), new THREE.MeshStandardMaterial({
        color: 0xe8f2f8,
        roughness: 0.6,
      }));
      bracelet.rotation.x = -0.22;
      bracelet.position.set(sign * 0.236, 0.626, 0.043);
      this.group.add(bracelet);

      const hand = new THREE.Group();
      const palm = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.062, 0.02, 3, 0.009), skinMat);
      palm.castShadow = shadows;
      hand.add(palm);
      for (let i = 0; i < 4; i += 1) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.026, 4, 8), skinMat);
        finger.position.set(-0.016 + i * 0.0105, -0.043, 0.002);
        finger.rotation.x = 0.2;
        hand.add(finger);
      }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.018, 4, 8), skinMat);
      thumb.position.set(sign * -0.027, -0.014, 0.004);
      thumb.rotation.z = sign * 0.7;
      hand.add(thumb);
      hand.position.set(sign * 0.238, 0.56, 0.05);
      hand.rotation.x = -0.1;
      this.group.add(hand);
    }

    // Pernas e sapatos, com volume arredondado.
    for (const sign of [-1, 1]) {
      const thigh = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.2, 0.18, 3, 0.045), pantsMat);
      thigh.position.set(sign * 0.1, 0.47, 0.08);
      thigh.castShadow = shadows;
      this.group.add(thigh);

      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.26, 6, 14), pantsMat);
      calf.position.set(sign * 0.1, 0.24, 0.17);
      calf.castShadow = shadows;
      this.group.add(calf);

      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.07, 0.23, 3, 0.03), shoeMat);
      shoe.position.set(sign * 0.1, 0.038, 0.22);
      shoe.castShadow = shadows;
      this.group.add(shoe);
    }

    // Balão de fala claro, com sombra suave.
    this.bubble = new THREE.Group();
    const { canvas, ctx } = (() => {
      const c = document.createElement('canvas');
      c.width = 680;
      c.height = 320;
      return { canvas: c, ctx: c.getContext('2d') };
    })();
    this.bubbleCanvas = canvas;
    this.bubbleCtx = ctx;
    this.bubbleTexture = new THREE.CanvasTexture(canvas);
    this.bubbleTexture.colorSpace = THREE.SRGBColorSpace;
    const bubbleMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.245),
      new THREE.MeshBasicMaterial({
        map: this.bubbleTexture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    );
    bubbleMesh.renderOrder = 15;
    this.bubble.add(bubbleMesh);
    this.bubble.position.set(0.3, 1.66, 0.08);
    this.bubble.visible = false;
    this.group.add(this.bubble);

    this.drawBubble('Bom dia!');
  }

  drawBubble(text) {
    const ctx = this.bubbleCtx;
    const W = this.bubbleCanvas.width;
    const H = this.bubbleCanvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = 'rgba(22, 50, 74, 0.18)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#2568a8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 12, W - 24, H - 98, 26);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#2568a8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 12, W - 24, H - 98, 26);
    ctx.stroke();

    // Rabicho
    ctx.beginPath();
    ctx.moveTo(66, H - 86);
    ctx.lineTo(38, H - 16);
    ctx.lineTo(116, H - 84);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#2568a8';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#16324a';
    ctx.font = '500 30px "Segoe UI", system-ui, sans-serif';
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > W - 96 && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 42, 82 + i * 42));

    this.bubbleTexture.needsUpdate = true;
  }

  say(text) {
    this.drawBubble(text);
    this.bubble.visible = true;
  }

  stopTalking() {
    this.bubble.visible = false;
  }

  update(dt, camera) {
    this.time += dt;
    const breath = 1 + Math.sin(this.time * 1.6) * 0.007;
    this.torso.scale.y = breath;
    this.headGroup.position.y = 1.215 + Math.sin(this.time * 1.6) * 0.0025;
    this.headGroup.rotation.y = Math.sin(this.time * 0.5) * 0.05;
    this.headGroup.rotation.z = Math.sin(this.time * 0.37) * 0.008;

    if (this.bubble.visible && camera) {
      this.bubble.quaternion.copy(camera.quaternion);
    }
  }
}

/**
 * Plano moldado sobre um elipsoide. O centro fica no plano z=0 e as bordas
 * recuam acompanhando o crânio, o que mantém o rosto colado à cabeça.
 */
function facePatch(width, height, rx, ry, rz, segments = 14) {
  const geometry = new THREE.PlaneGeometry(width, height, segments, segments);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const term = 1 - (x * x) / (rx * rx) - (y * y) / (ry * ry);
    const z = rz * Math.sqrt(Math.max(0, term)) - rz;
    position.setZ(i, z);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
