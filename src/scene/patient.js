import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PATIENT_POS } from './config.js';
import {
  makeEmbroideryTexture,
  makeFaceTexture,
  makeMaskTexture,
  makeScrubCapTexture,
} from './textures.js';

const SKIN = 0xd9a37e;
const SCRUB = 0x22374d;
const SCRUB_DARK = 0x16283a;
const PANTS = 0x2b3644;

/**
 * Profissional de enfermagem com uniforme cirúrgico, touca e máscara.
 * O rosto usa um decalque curvo sobre a cabeça, a touca cobre o cabelo e a
 * máscara se apoia no nariz com pregas desenhadas na textura. Tudo procedural.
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
    const scrubMat = new THREE.MeshStandardMaterial({
      color: SCRUB,
      roughness: 0.88,
      metalness: 0,
      envMapIntensity: 0.35,
    });
    const scrubDarkMat = new THREE.MeshStandardMaterial({
      color: SCRUB_DARK,
      roughness: 0.9,
      metalness: 0,
      envMapIntensity: 0.3,
    });
    const pantsMat = new THREE.MeshStandardMaterial({ color: PANTS, roughness: 0.92, metalness: 0 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x22303c, roughness: 0.7, metalness: 0.05 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd8b25a,
      roughness: 0.32,
      metalness: 0.65,
      envMapIntensity: 0.9,
    });

    // Tronco: cápsula achatada, com caimento de malha cirúrgica.
    this.torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.26, 10, 32), scrubMat);
    this.torso.scale.set(1.38, 1, 0.82);
    this.torso.position.set(0, 0.84, 0);
    this.torso.castShadow = shadows;
    this.torso.receiveShadow = shadows;
    this.group.add(this.torso);

    // Decote em V desenhado sobre a malha, acompanhando a curvatura do peito.
    for (const sign of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sign * 0.052, 1.064, 0.072),
        new THREE.Vector3(sign * 0.03, 1.041, 0.086),
        new THREE.Vector3(0, 1.012, 0.0975),
      ]);
      const trim = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 14, 0.0034, 7, false),
        scrubDarkMat
      );
      this.group.add(trim);
    }

    // Bolso de peito e bordado do nome.
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.05, 0.005, 4, 0.003), scrubDarkMat);
    pocket.position.set(0.062, 0.9, 0.1005);
    pocket.rotation.x = -0.06;
    this.group.add(pocket);

    const embroidery = new THREE.Mesh(
      new THREE.PlaneGeometry(0.058, 0.0335),
      new THREE.MeshStandardMaterial({
        map: makeEmbroideryTexture(4),
        transparent: true,
        roughness: 0.62,
        metalness: 0.25,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    embroidery.position.set(0.062, 0.9, 0.1036);
    embroidery.rotation.x = -0.06;
    this.group.add(embroidery);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.047, 0.085, 24), skinMat);
    neck.position.set(0, 1.105, 0.002);
    neck.castShadow = shadows;
    this.group.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.215, 0.004);
    this.group.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 40, 28), skinMat);
    head.scale.set(0.94, 1.05, 0.92);
    head.castShadow = shadows;
    head.receiveShadow = shadows;
    this.headGroup.add(head);

    // Decalque facial curvo, ajustado à curvatura do crânio.
    const face = new THREE.Mesh(
      curvedPatch(0.113, 0.118, 0.0987, 0.1103, 0.0966, 20),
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

    // Máscara cirúrgica com pregas, arame e alças.
    const mask = new THREE.Mesh(
      curvedPatch(0.142, 0.092, 0.1115, 0.112, 0.0985, 22),
      new THREE.MeshStandardMaterial({
        map: makeMaskTexture(4),
        color: 0xffffff,
        roughness: 0.84,
        metalness: 0,
        side: THREE.DoubleSide,
      })
    );
    mask.position.set(0, -0.026, 0.1008);
    mask.castShadow = shadows;
    this.headGroup.add(mask);

    const maskNose = new THREE.Mesh(new THREE.SphereGeometry(0.017, 18, 14), new THREE.MeshStandardMaterial({
      color: 0xf4f8fb,
      roughness: 0.86,
      metalness: 0,
    }));
    maskNose.scale.set(1, 0.78, 0.5);
    maskNose.position.set(0, -0.012, 0.104);
    this.headGroup.add(maskNose);

    for (const sign of [-1, 1]) {
      const loop = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(sign * 0.068, -0.024, 0.074),
            new THREE.Vector3(sign * 0.092, -0.02, 0.05),
            new THREE.Vector3(sign * 0.099, -0.006, 0.008),
          ]),
          12,
          0.0018,
          5,
          false
        ),
        new THREE.MeshStandardMaterial({ color: 0xdde8ef, roughness: 0.9, metalness: 0 })
      );
      this.headGroup.add(loop);
    }

    for (const x of [-0.094, 0.094]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 18, 14), skinMat);
      ear.scale.set(0.42, 1, 0.72);
      ear.position.set(x, -0.003, 0);
      this.headGroup.add(ear);
      const concha = new THREE.Mesh(new THREE.SphereGeometry(0.01, 14, 10), new THREE.MeshStandardMaterial({
        color: 0xc08a6c,
        roughness: 0.75,
      }));
      concha.scale.set(0.35, 0.9, 0.6);
      concha.position.set(x + Math.sign(x) * 0.004, -0.004, 0.004);
      this.headGroup.add(concha);
    }

    // Touca cirúrgica: calota na frente e aba que cobre a nuca.
    const capMat = new THREE.MeshStandardMaterial({
      map: makeScrubCapTexture(4),
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0,
      envMapIntensity: 0.25,
    });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.114, 40, 22, 0, Math.PI * 2, 0, Math.PI * 0.45),
      capMat
    );
    cap.scale.set(0.98, 1.04, 0.98);
    cap.position.set(0, 0.002, -0.002);
    cap.castShadow = shadows;
    this.headGroup.add(cap);

    const capBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 40, 26, Math.PI, Math.PI, 0, Math.PI * 0.64),
      capMat
    );
    capBack.scale.set(0.99, 1.03, 1);
    capBack.position.set(0, 0.002, -0.002);
    capBack.castShadow = shadows;
    this.headGroup.add(capBack);

    const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.1105, 0.0055, 10, 40), scrubDarkMat);
    capBand.rotation.x = Math.PI / 2;
    capBand.scale.set(0.99, 0.99, 1);
    capBand.position.set(0, 0.026, -0.002);
    this.headGroup.add(capBand);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.0022, 20), goldMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(0.072, 0.058, 0.076);
    this.headGroup.add(pin);

    // Braços: manga curta, antebraço e mão com dedos.
    this.arms = [];
    for (const sign of [-1, 1]) {
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 8, 24), scrubMat);
      upper.position.set(sign * 0.205, 0.895, -0.004);
      upper.rotation.z = sign * 0.12;
      upper.castShadow = shadows;
      this.group.add(upper);
      this.arms.push(upper);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.0535, 0.0535, 0.012, 24), scrubDarkMat);
      cuff.position.set(sign * 0.211, 0.836, -0.003);
      cuff.rotation.z = sign * 0.12;
      this.group.add(cuff);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.047, 20, 14), skinMat);
      elbow.position.set(sign * 0.225, 0.79, 0.004);
      elbow.castShadow = shadows;
      this.group.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.039, 0.15, 8, 20), skinMat);
      forearm.position.set(sign * 0.235, 0.7, 0.026);
      forearm.rotation.x = -0.22;
      forearm.rotation.z = sign * -0.04;
      forearm.castShadow = shadows;
      this.group.add(forearm);

      const bracelet = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.014, 20), new THREE.MeshStandardMaterial({
        color: 0xe8f2f8,
        roughness: 0.6,
      }));
      bracelet.rotation.x = -0.22;
      bracelet.position.set(sign * 0.236, 0.626, 0.043);
      this.group.add(bracelet);

      const hand = new THREE.Group();
      const palm = new THREE.Mesh(new RoundedBoxGeometry(0.048, 0.062, 0.02, 4, 0.009), skinMat);
      palm.castShadow = shadows;
      hand.add(palm);
      for (let i = 0; i < 4; i += 1) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.026, 5, 10), skinMat);
        finger.position.set(-0.016 + i * 0.0105, -0.043, 0.002);
        finger.rotation.x = 0.2;
        hand.add(finger);
      }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.018, 5, 10), skinMat);
      thumb.position.set(sign * -0.027, -0.014, 0.004);
      thumb.rotation.z = sign * 0.7;
      hand.add(thumb);
      hand.position.set(sign * 0.238, 0.56, 0.05);
      hand.rotation.x = -0.1;
      this.group.add(hand);
    }

    // Pernas e sapatos, com volume arredondado.
    for (const sign of [-1, 1]) {
      const thigh = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.2, 0.18, 4, 0.045), pantsMat);
      thigh.position.set(sign * 0.1, 0.47, 0.08);
      thigh.castShadow = shadows;
      this.group.add(thigh);

      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.26, 8, 18), pantsMat);
      calf.position.set(sign * 0.1, 0.24, 0.17);
      calf.castShadow = shadows;
      this.group.add(calf);

      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.07, 0.23, 4, 0.03), shoeMat);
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
 * recuam acompanhando o crânio, o que mantém o rosto e a máscara colados.
 */
function curvedPatch(width, height, rx, ry, rz, segments = 18) {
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
