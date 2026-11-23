import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TABLE, TRAY } from './config.js';
import {
  makeClothNormal,
  makeClothTexture,
  makeLabelTexture,
  makeMetalTexture,
} from './textures.js';
import {
  addContactShadow,
  brushedSteelMaterial,
  glassMaterial,
  plasticMaterial,
  steelMaterial,
} from './materials.js';

const STEEL = steelMaterial({ color: 0xe2e9f0, roughness: 0.2 });
const STEEL_MATTE = steelMaterial({ color: 0xb9c6d3, roughness: 0.34 });
const WHITE = plasticMaterial({ color: 0xf3f7fa, roughness: 0.4 });
const DARK = plasticMaterial({ color: 0x2d3a48, roughness: 0.55 });
const BLUE = plasticMaterial({ color: 0x2c6ea8, roughness: 0.42 });
const AMBER = new THREE.MeshPhysicalMaterial({
  color: 0xd8a13c,
  roughness: 0.18,
  metalness: 0,
  transparent: true,
  opacity: 0.78,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  envMapIntensity: 1.2,
});

const POSITIONS = [
  [-0.105, -0.075], [-0.035, -0.075], [0.035, -0.075], [0.105, -0.075],
  [-0.105, 0], [-0.035, 0], [0.035, 0], [0.105, 0],
  [-0.105, 0.075], [-0.035, 0.075], [0.035, 0.075], [0.105, 0.075],
];

function addOn(group, mesh, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function rounded(w, h, d, radius, material) {
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, radius), material);
}

function cylinder(radiusTop, radiusBottom, height, segments, material) {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, Math.round(segments * 1.35)),
    material
  );
}

function torus(radius, tube, material, segments = 10, tubular = 28) {
  return new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, Math.round(segments * 1.25), Math.round(tubular * 1.35)),
    material
  );
}

/* ------------------------------------------------------------------ kit */
function kitSutura() {
  const g = new THREE.Group();

  const tray = rounded(0.064, 0.004, 0.048, 0.0016, STEEL_MATTE);
  addOn(g, tray, 0, 0.003, 0);
  for (const [w, d, x, z] of [
    [0.064, 0.002, 0, 0.023],
    [0.064, 0.002, 0, -0.023],
    [0.002, 0.044, 0.031, 0],
    [0.002, 0.044, -0.031, 0],
  ]) {
    addOn(g, rounded(w, 0.006, d, 0.0008, STEEL), x, 0.005, z);
  }
  const liner = rounded(0.058, 0.0012, 0.042, 0.001, new THREE.MeshStandardMaterial({
    color: 0x9fb6c4,
    roughness: 0.86,
    metalness: 0,
  }));
  addOn(g, liner, 0, 0.0055, 0);

  // Tesoura de Mayo: duas hastes, pivô e argolas.
  const scissors = new THREE.Group();
  for (const sign of [-1, 1]) {
    const blade = rounded(0.03, 0.0012, 0.0022, 0.0005, STEEL);
    blade.rotation.y = sign * 0.12;
    addOn(scissors, blade, 0.006, 0, sign * 0.0022);
    const ring = torus(0.0052, 0.0009, STEEL, 8, 22);
    ring.rotation.x = Math.PI / 2;
    addOn(scissors, ring, -0.0155, 0, sign * 0.0054);
    const shank = rounded(0.016, 0.001, 0.0018, 0.0004, STEEL);
    shank.rotation.y = -sign * 0.2;
    addOn(scissors, shank, -0.009, 0, sign * 0.0038);
  }
  addOn(scissors, cylinder(0.0011, 0.0011, 0.0045, 10, STEEL), 0.002, 0.0018, 0);
  scissors.position.set(0.015, 0.0085, -0.009);
  scissors.rotation.y = 0.16;
  g.add(scissors);

  // Porta-agulhas com mandíbulas curtas.
  const holder = new THREE.Group();
  for (const sign of [-1, 1]) {
    const jaw = rounded(0.022, 0.0012, 0.0016, 0.0004, STEEL);
    addOn(holder, jaw, 0.012, sign * 0.0014, sign * 0.0014);
    const ring = torus(0.0044, 0.0008, STEEL, 8, 20);
    ring.rotation.x = Math.PI / 2;
    addOn(holder, ring, -0.012, sign * 0.0012, sign * 0.0046);
  }
  addOn(holder, cylinder(0.001, 0.001, 0.004, 10, STEEL), 0, 0.0012, 0);
  holder.position.set(-0.013, 0.009, 0.013);
  holder.rotation.y = -0.42;
  g.add(holder);

  // Pinça anatômica.
  const forceps = new THREE.Group();
  for (const sign of [-1, 1]) {
    const arm = rounded(0.026, 0.001, 0.0015, 0.0004, STEEL);
    arm.rotation.y = sign * 0.04;
    addOn(forceps, arm, 0, 0, sign * 0.0013);
  }
  addOn(forceps, rounded(0.004, 0.0016, 0.004, 0.0006, STEEL), -0.014, 0, 0);
  forceps.position.set(-0.014, 0.0085, -0.014);
  forceps.rotation.y = 0.5;
  g.add(forceps);

  // Pacote de fio agulhado.
  const pack = rounded(0.022, 0.0016, 0.012, 0.0007, new THREE.MeshStandardMaterial({
    color: 0x24467a,
    roughness: 0.55,
    metalness: 0.08,
  }));
  pack.rotation.y = -0.2;
  addOn(g, pack, 0.021, 0.0072, 0.015);

  return g;
}

/* ------------------------------------------------------------------ soro */
function soro() {
  const g = new THREE.Group();

  const liquid = cylinder(0.0102, 0.0102, 0.03, 20, new THREE.MeshPhysicalMaterial({
    color: 0xbfe6f2,
    roughness: 0.1,
    transparent: true,
    opacity: 0.55,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
  }));
  addOn(g, liquid, 0, 0.02, 0);

  const body = cylinder(0.0108, 0.0108, 0.036, 20, glassMaterial({ color: 0xe6f6ff, opacity: 0.28 }));
  addOn(g, body, 0, 0.021, 0);

  const shoulder = cylinder(0.0055, 0.0108, 0.008, 20, glassMaterial({ color: 0xe6f6ff, opacity: 0.28 }));
  addOn(g, shoulder, 0, 0.043, 0);

  addOn(g, cylinder(0.0052, 0.0052, 0.007, 16, glassMaterial({ color: 0xe6f6ff, opacity: 0.35 })), 0, 0.0495, 0);
  addOn(g, cylinder(0.0056, 0.0056, 0.005, 16, BLUE), 0, 0.0545, 0);

  const label = cylinder(0.0111, 0.0111, 0.019, 20, new THREE.MeshStandardMaterial({
    color: 0xf7fafc,
    roughness: 0.72,
    metalness: 0,
    side: THREE.DoubleSide,
  }));
  addOn(g, label, 0, 0.024, 0);

  const stripe = cylinder(0.0112, 0.0112, 0.0035, 20, new THREE.MeshStandardMaterial({
    color: 0x2c6ea8,
    roughness: 0.65,
    side: THREE.DoubleSide,
  }));
  addOn(g, stripe, 0, 0.0315, 0);

  // Alça de suspensão.
  const hanger = torus(0.008, 0.0008, STEEL_MATTE, 6, 18);
  hanger.rotation.x = Math.PI / 2;
  addOn(g, hanger, 0, 0.058, 0);

  // Frasco de 100 mL: escala para caber sob a etiqueta da bandeja.
  g.scale.setScalar(0.8);

  return g;
}

/* ------------------------------------------------------------------ gaze */
function gaze() {
  const g = new THREE.Group();
  const cloth = makeClothTexture('#f4f8fb', 4);
  const normal = makeClothNormal(4);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cloth,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.94,
    metalness: 0,
  });

  for (let i = 0; i < 4; i += 1) {
    const sheet = rounded(0.042 - i * 0.0012, 0.0026, 0.042 - i * 0.0012, 0.0011, material);
    sheet.rotation.y = (i % 2 ? -1 : 1) * (0.04 + i * 0.025);
    addOn(g, sheet, (i % 2 ? -1 : 1) * 0.0012, 0.0022 + i * 0.0026, (i % 3 - 1) * 0.0011);
  }

  const band = rounded(0.046, 0.0012, 0.012, 0.0006, new THREE.MeshStandardMaterial({
    color: 0xdfe9f2,
    roughness: 0.8,
  }));
  band.rotation.y = 0.18;
  addOn(g, band, 0, 0.0135, 0.008);

  return g;
}

/* --------------------------------------------------------------- seringa */
function seringa() {
  const g = new THREE.Group();

  const barrel = cylinder(0.0052, 0.0052, 0.046, 18, glassMaterial({ color: 0xe9f7ff, opacity: 0.3 }));
  barrel.rotation.z = Math.PI / 2;
  addOn(g, barrel, 0.004, 0.008, 0);

  const dose = cylinder(0.0044, 0.0044, 0.018, 16, new THREE.MeshPhysicalMaterial({
    color: 0xcfeaf6,
    roughness: 0.12,
    transparent: true,
    opacity: 0.6,
    clearcoat: 1,
    envMapIntensity: 1.1,
  }));
  dose.rotation.z = Math.PI / 2;
  addOn(g, dose, 0.013, 0.008, 0);

  // Graduação gravada no corpo.
  for (let i = 0; i < 7; i += 1) {
    const mark = torus(0.00525, 0.00016, DARK, 4, 16);
    mark.rotation.y = Math.PI / 2;
    addOn(g, mark, -0.012 + i * 0.005, 0.008, 0);
  }

  const flange = rounded(0.0025, 0.014, 0.014, 0.0008, WHITE);
  addOn(g, flange, -0.02, 0.008, 0);

  addOn(g, cylinder(0.0018, 0.0018, 0.022, 10, DARK), -0.031, 0.008, 0).rotation.z = Math.PI / 2;
  const thumb = rounded(0.003, 0.011, 0.011, 0.001, WHITE);
  addOn(g, thumb, -0.043, 0.008, 0);

  const hub = cylinder(0.0028, 0.0017, 0.007, 12, WHITE);
  hub.rotation.z = Math.PI / 2;
  addOn(g, hub, 0.0295, 0.008, 0);

  addOn(g, cylinder(0.00032, 0.00032, 0.016, 6, STEEL), 0.0405, 0.008, 0).rotation.z = Math.PI / 2;

  return g;
}

/* ------------------------------------------------------------ anestésico */
function anestesico() {
  const g = new THREE.Group();

  const liquid = cylinder(0.0052, 0.0052, 0.02, 16, AMBER);
  addOn(g, liquid, 0, 0.013, 0);

  const body = cylinder(0.0058, 0.0058, 0.026, 18, glassMaterial({ color: 0xfff0d4, opacity: 0.26 }));
  addOn(g, body, 0, 0.015, 0);

  const shoulder = cylinder(0.0034, 0.0058, 0.005, 18, glassMaterial({ color: 0xfff0d4, opacity: 0.3 }));
  addOn(g, shoulder, 0, 0.0305, 0);

  addOn(g, cylinder(0.0032, 0.0032, 0.005, 14, glassMaterial({ color: 0xfff0d4, opacity: 0.35 })), 0, 0.0355, 0);

  const cap = cylinder(0.0038, 0.0038, 0.0042, 14, STEEL);
  addOn(g, cap, 0, 0.0395, 0);

  const flip = cylinder(0.0028, 0.0028, 0.0022, 12, BLUE);
  addOn(g, flip, 0, 0.0425, 0);

  const label = cylinder(0.0059, 0.0059, 0.012, 18, new THREE.MeshStandardMaterial({
    color: 0xf8fbfd,
    roughness: 0.7,
    side: THREE.DoubleSide,
  }));
  addOn(g, label, 0, 0.016, 0);

  const line = cylinder(0.00595, 0.00595, 0.0018, 18, new THREE.MeshStandardMaterial({
    color: 0xb67a1f,
    roughness: 0.6,
    side: THREE.DoubleSide,
  }));
  addOn(g, line, 0, 0.0215, 0);

  return g;
}

/* ----------------------------------------------------------------- campo */
function campo() {
  const g = new THREE.Group();
  const cloth = makeClothTexture('#2f7f6e', 4);
  const normal = makeClothNormal(4);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cloth,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.96,
    metalness: 0,
  });

  const bottom = rounded(0.062, 0.012, 0.05, 0.004, material);
  addOn(g, bottom, 0, 0.006, 0);

  const top = rounded(0.058, 0.003, 0.045, 0.002, material);
  top.rotation.y = -0.04;
  addOn(g, top, 0.002, 0.0135, -0.001);

  const fold = cylinder(0.0065, 0.0065, 0.05, 14, material);
  fold.rotation.x = Math.PI / 2;
  fold.rotation.z = Math.PI / 2;
  addOn(g, fold, -0.025, 0.012, 0);

  return g;
}

/* -------------------------------------------------------------- curativo */
function curativo() {
  const g = new THREE.Group();

  const pouch = rounded(0.05, 0.005, 0.04, 0.002, new THREE.MeshStandardMaterial({
    color: 0xf6fafc,
    roughness: 0.62,
    metalness: 0.02,
  }));
  addOn(g, pouch, 0, 0.0035, 0);

  const window2 = rounded(0.026, 0.0012, 0.02, 0.001, new THREE.MeshPhysicalMaterial({
    color: 0xe8f4f8,
    roughness: 0.12,
    transparent: true,
    opacity: 0.5,
    clearcoat: 1,
    envMapIntensity: 1,
  }));
  addOn(g, window2, 0, 0.0065, 0);

  const pad = rounded(0.02, 0.0018, 0.014, 0.001, new THREE.MeshStandardMaterial({
    color: 0xf0e6d4,
    roughness: 0.95,
  }));
  addOn(g, pad, 0, 0.0072, 0);

  for (const z of [-0.015, 0.015]) {
    const tape = rounded(0.044, 0.0012, 0.006, 0.0006, new THREE.MeshStandardMaterial({
      color: 0xe6d7c2,
      roughness: 0.86,
      transparent: true,
      opacity: 0.94,
    }));
    addOn(g, tape, 0, 0.0068, z);
  }

  const notch = rounded(0.008, 0.0014, 0.003, 0.0005, new THREE.MeshStandardMaterial({
    color: 0xd8e4ec,
    roughness: 0.7,
  }));
  addOn(g, notch, 0.026, 0.0035, 0);

  return g;
}

/* ------------------------------------------------------------------ luva */
function gloveMesh(material) {
  const glove = new THREE.Group();

  const cuff = cylinder(0.009, 0.0105, 0.014, 14, material);
  cuff.rotation.x = Math.PI / 2;
  addOn(glove, cuff, 0, 0.0024, -0.017);

  const palm = rounded(0.022, 0.0032, 0.026, 0.0016, material);
  addOn(glove, palm, 0, 0.0024, 0.002);

  for (let i = 0; i < 4; i += 1) {
    const length = 0.016 - Math.abs(i - 1.2) * 0.002;
    const finger = cylinder(0.0017, 0.0016, length, 8, material);
    finger.rotation.x = Math.PI / 2;
    addOn(glove, finger, -0.0075 + i * 0.005, 0.0024, 0.016 + length / 2 - 0.004);
  }

  const thumb = cylinder(0.002, 0.0018, 0.013, 8, material);
  thumb.rotation.z = Math.PI / 2.6;
  thumb.rotation.x = Math.PI / 2.8;
  addOn(glove, thumb, 0.012, 0.0024, 0.006);

  return glove;
}

function luva(sterile) {
  const g = new THREE.Group();
  const pouchColor = sterile ? 0x2f6fa8 : 0xb98a92;

  const pouch = rounded(0.058, 0.006, 0.042, 0.0022, new THREE.MeshStandardMaterial({
    color: pouchColor,
    roughness: 0.55,
    metalness: 0.04,
  }));
  addOn(g, pouch, 0, 0.004, 0);

  const window2 = rounded(0.03, 0.001, 0.022, 0.001, new THREE.MeshPhysicalMaterial({
    color: 0xdfeef8,
    roughness: 0.14,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1,
    envMapIntensity: 1,
  }));
  addOn(g, window2, 0.006, 0.0072, 0);

  const gloveMat = new THREE.MeshPhysicalMaterial({
    color: sterile ? 0xf3ead8 : 0xd9b9a2,
    roughness: 0.62,
    metalness: 0,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xffffff),
    sheenRoughness: 0.9,
    clearcoat: 0.18,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.7,
  });
  const glove = gloveMesh(gloveMat);
  glove.position.set(0, 0.008, 0);
  glove.rotation.y = 0.22;
  g.add(glove);

  const fold = rounded(0.05, 0.0016, 0.008, 0.0007, new THREE.MeshStandardMaterial({
    color: sterile ? 0x2a5f90 : 0xa77882,
    roughness: 0.6,
  }));
  addOn(g, fold, 0, 0.0115, -0.014);

  return g;
}

/* ---------------------------------------------------------------- bisturi */
function bisturi() {
  const g = new THREE.Group();

  const handle = rounded(0.052, 0.0045, 0.009, 0.0018, new THREE.MeshStandardMaterial({
    color: 0x39414c,
    roughness: 0.42,
    metalness: 0.55,
    envMapIntensity: 0.9,
  }));
  addOn(g, handle, 0.002, 0.006, 0);

  // Faixas de aderência no cabo.
  for (let i = 0; i < 5; i += 1) {
    const grip = rounded(0.0012, 0.0047, 0.0092, 0.0004, STEEL_MATTE);
    addOn(g, grip, -0.014 + i * 0.004, 0.006, 0);
  }

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.004, 0.0036);
  shape.quadraticCurveTo(0.0135, 0.0034, 0.018, 0.0012);
  shape.lineTo(0.0185, -0.0004);
  shape.lineTo(0.005, -0.0016);
  shape.closePath();
  const blade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.0009,
      bevelEnabled: true,
      bevelThickness: 0.0002,
      bevelSize: 0.0002,
      bevelSegments: 1,
    }),
    STEEL
  );
  blade.rotation.x = -Math.PI / 2;
  blade.position.set(0.0185, 0.0081, 0.0004);
  g.add(blade);

  const ferrule = rounded(0.008, 0.0038, 0.007, 0.001, STEEL_MATTE);
  addOn(g, ferrule, 0.023, 0.006, 0);

  return g;
}

const BUILDERS = {
  kit_sutura: kitSutura,
  soro,
  gaze,
  seringa,
  anestesico,
  campo,
  curativo,
  luva_esteril: () => luva(true),
  luva_procedimento: () => luva(false),
  bisturi,
};

const LABELS = {
  kit_sutura: 'Kit de sutura',
  soro: 'SF 0,9%',
  gaze: 'Gaze estéril',
  seringa: 'Seringa',
  anestesico: 'Lidocaína 2%',
  campo: 'Campo estéril',
  curativo: 'Curativo',
  luva_esteril: 'Luva estéril',
  luva_procedimento: 'Luva comum',
  bisturi: 'Bisturi',
};

export class InstrumentTray {
  constructor({ anisotropy = 4 } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'instrument-tray';
    this.group.position.set(TRAY.x, TABLE.top, TRAY.z);
    this.group.scale.setScalar(TRAY.scale ?? 1);
    this.items = new Map();
    this.enabled = false;
    this.onSelect = null;
    this.onHover = null;
    this.hovered = null;
    this.highlighted = new Set();
    this.time = 0;

    // Bandeja de aço com borda rebaixada e fundo em silicone.
    const metalMap = makeMetalTexture(anisotropy);
    const baseMat = brushedSteelMaterial({ color: 0xc3ced9, roughness: 0.38, map: metalMap });
    const base = rounded(TRAY.width, 0.014, TRAY.depth, 0.006, baseMat);
    base.position.y = 0.007;
    base.receiveShadow = true;
    this.group.add(base);

    for (const [w, d, x, z] of [
      [TRAY.width, 0.007, 0, TRAY.depth / 2],
      [TRAY.width, 0.007, 0, -TRAY.depth / 2],
      [0.007, TRAY.depth, TRAY.width / 2, 0],
      [0.007, TRAY.depth, -TRAY.width / 2, 0],
    ]) {
      const rim = rounded(w, 0.02, d, 0.003, baseMat);
      rim.position.set(x, 0.021, z);
      rim.castShadow = true;
      this.group.add(rim);
    }

    const liner = rounded(TRAY.width - 0.018, 0.003, TRAY.depth - 0.018, 0.004, new THREE.MeshStandardMaterial({
      color: 0x7f9aa8,
      roughness: 0.9,
      metalness: 0,
    }));
    liner.position.y = 0.0145;
    liner.receiveShadow = true;
    this.group.add(liner);

    addContactShadow(this.group, TRAY.width + 0.05, TRAY.depth + 0.05, {
      opacity: 0.45,
      y: 0.001,
    });

    Object.entries(BUILDERS).forEach(([id, build], index) => {
      const [x, z] = POSITIONS[index];
      const itemGroup = new THREE.Group();
      // A seringa tem agulha longa; recua alguns milímetros para não vencer a borda.
      const offsetX = id === 'seringa' ? -0.01 : 0;
      itemGroup.position.set(x + offsetX, 0.016, z);
      itemGroup.rotation.y = (index % 3 - 1) * 0.12;
      itemGroup.add(build());
      this.group.add(itemGroup);

      // Anel de destaque
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.021, 0.026, 28),
        new THREE.MeshBasicMaterial({ color: 0x0b7a70, transparent: true, opacity: 0, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.001;
      itemGroup.add(ring);

      // Etiqueta
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(0.062, 0.014),
        new THREE.MeshBasicMaterial({
          map: makeLabelTexture(LABELS[id] ?? id),
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        })
      );
      label.position.set(id === 'seringa' ? 0.01 : 0, 0.062, 0);
      label.renderOrder = 5;
      itemGroup.add(label);

      // Proxy de clique (maior que o objeto, para facilitar mouse/caneta/VR).
      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(0.062, 0.05, 0.05),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.position.y = 0.023;
      proxy.userData.handler = this;
      proxy.userData.itemId = id;
      itemGroup.add(proxy);

      this.items.set(id, {
        id,
        group: itemGroup,
        ring,
        label,
        proxy,
        baseY: 0.016,
        selected: false,
        phase: Math.random() * Math.PI * 2,
      });
    });

    this.raycastables = [...this.items.values()].map((item) => item.proxy);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  setOnSelect(fn) {
    this.onSelect = fn;
  }

  setHighlighted(ids = []) {
    this.highlighted = new Set(ids);
  }

  deselect(id) {
    const item = this.items.get(id);
    if (!item) return;
    item.selected = false;
    item.group.position.y = item.baseY;
  }

  clearSelection() {
    this.items.forEach((item) => {
      item.selected = false;
      item.group.position.y = item.baseY;
    });
    this.time = 0;
  }

  reset() {
    this.clearSelection();
    this.setEnabled(false);
    this.hovered = null;
    this.setHighlighted([]);
  }

  onDown() {}

  onMove(hit) {
    if (!this.enabled || !hit?.object?.userData?.itemId) {
      this.hovered = null;
      return;
    }
    this.hovered = hit.object.userData.itemId;
  }

  onUp(hit) {
    if (!this.enabled) return;
    const id = hit?.object?.userData?.itemId;
    if (!id) return;
    const item = this.items.get(id);
    if (!item) return;
    item.selected = !item.selected;
    item.group.position.y = item.baseY + (item.selected ? 0.016 : 0);
    this.onSelect?.(id, item.selected, item);
  }

  update(dt, camera) {
    this.time += dt;
    for (const item of this.items.values()) {
      const isHover = this.hovered === item.id;
      const isHighlight = this.highlighted.has(item.id);
      const pulse = 0.5 + Math.sin(this.time * 3 + item.phase) * 0.5;
      item.ring.material.opacity = item.selected ? 0.9 : isHighlight ? 0.35 + pulse * 0.45 : isHover ? 0.32 : 0;
      item.ring.material.color.setHex(item.selected ? 0x0b7a70 : 0x2568a8);
      if (item.label && camera) item.label.quaternion.copy(camera.quaternion);
      if (item.selected && !this.enabled) {
        item.selected = false;
        item.group.position.y = item.baseY;
      }
    }
  }
}
