import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TABLE, PAD } from './config.js';
import {
  makeClothNormal,
  makeClothTexture,
  makeCountertopSet,
  makeFloorTexture,
  makeMetalTexture,
  makeMonitorTexture,
  makePosterTexture,
  makeSharpsLabelTexture,
} from './textures.js';
import {
  addContactShadow,
  brushedSteelMaterial,
  plasticMaterial,
  steelMaterial,
} from './materials.js';

const WALL = 0xc4d7e2;

function mesh(geometry, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

function box(w, h, d, material, opts = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), material, opts);
}

function rounded(w, h, d, radius, material, opts = {}) {
  return mesh(new RoundedBoxGeometry(w, h, d, 4, radius), material, opts);
}

function cylinder(rTop, rBottom, h, segments, material, opts = {}) {
  return mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material, opts);
}

function rodBetween(a, b, radius, material) {
  const dir = b.clone().sub(a);
  const length = dir.length();
  const m = mesh(new THREE.CylinderGeometry(radius, radius, length, 16), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function addOn(group, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z);
  group.add(object);
  return object;
}

/**
 * Laboratório clínico procedural, com mobiliário arredondado, aço escovado,
 * pia, monitor, relógio, suporte de soro e foco cirúrgico.
 */
export function createLab({ anisotropy = 4, shadows = false } = {}) {
  const group = new THREE.Group();
  group.name = 'lab';

  // ---------------------------------------------------------------- piso
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.MeshStandardMaterial({
      map: makeFloorTexture(anisotropy),
      roughness: 0.58,
      metalness: 0.08,
      color: 0xffffff,
      envMapIntensity: 0.5,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = shadows;
  group.add(floor);

  // --------------------------------------------------------------- paredes
  const wallMat = new THREE.MeshStandardMaterial({
    color: WALL,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.4,
  });
  const back = box(9, 3.2, 0.12, wallMat, { cast: false });
  back.position.set(0, 1.6, -1.9);
  back.receiveShadow = shadows;
  group.add(back);

  for (const sign of [-1, 1]) {
    const side = box(0.12, 3.2, 4.2, wallMat, { cast: false });
    side.position.set(sign * 2.5, 1.6, -0.1);
    side.receiveShadow = shadows;
    group.add(side);
  }

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 4.4),
    new THREE.MeshStandardMaterial({ color: 0xeaf3f7, roughness: 1, metalness: 0 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 2.72, -0.2);
  group.add(ceiling);

  const ceilingLightMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, toneMapped: false });
  for (const z of [-1.2, 0.1]) {
    const panel = box(1.5, 0.03, 0.34, ceilingLightMat, { cast: false, receive: false });
    panel.position.set(0, 2.685, z);
    group.add(panel);
  }

  // Rodapé discreto.
  const baseboardMat = plasticMaterial({ color: 0xd8e5ec, roughness: 0.55 });
  const skirting = box(4.9, 0.1, 0.03, baseboardMat, { cast: false });
  skirting.position.set(0, 0.05, -1.835);
  group.add(skirting);
  for (const sign of [-1, 1]) {
    const sideSkirt = box(0.03, 0.1, 4.0, baseboardMat, { cast: false });
    sideSkirt.position.set(sign * 2.435, 0.05, -0.1);
    group.add(sideSkirt);
  }

  // --------------------------------------------------------------- bancada
  const metalMap = makeMetalTexture(anisotropy);
  const counterMaps = makeCountertopSet(anisotropy);

  // Tampo inox escovado: cor, normal e rugosidade em PBR. Aço real reflete o
  // ambiente e tem micro-sulcos, em vez do brilho plástico do material antigo.
  const topMat = brushedSteelMaterial({
    color: 0xffffff,
    roughness: 0.36,
    map: counterMaps.map,
    normalMap: counterMaps.normalMap,
    roughnessMap: counterMaps.roughnessMap,
    normalScale: 0.22,
    metalness: 0.86,
    envMapIntensity: 1.05,
  });
  const top = rounded(TABLE.width, 0.045, TABLE.depth, 0.01, topMat);
  top.position.set(0, TABLE.top - 0.0225, TABLE.z);
  top.receiveShadow = shadows;
  group.add(top);

  // Borda em duas camadas: perfil de aço e linha de sombra inferior.
  const edge = rounded(TABLE.width + 0.006, 0.014, TABLE.depth + 0.006, 0.005, brushedSteelMaterial({
    color: 0xb6c4d0,
    roughness: 0.36,
    map: metalMap,
  }));
  edge.position.set(0, TABLE.top - 0.048, TABLE.z);
  group.add(edge);
  const shadowLine = rounded(TABLE.width - 0.01, 0.008, TABLE.depth - 0.01, 0.003, plasticMaterial({
    color: 0x637583,
    roughness: 0.72,
  }), { cast: false });
  shadowLine.position.set(0, TABLE.top - 0.06, TABLE.z);
  group.add(shadowLine);

  // Protetor traseiro integral, como em bancadas cirúrgicas reais.
  const backsplash = rounded(TABLE.width - 0.03, 0.09, 0.018, 0.008, topMat);
  backsplash.position.set(0, TABLE.top + 0.043, TABLE.z - TABLE.depth / 2 + 0.022);
  group.add(backsplash);
  const backsplashTrim = rounded(TABLE.width - 0.03, 0.008, 0.022, 0.003, steelMaterial({
    color: 0x9fb0bd,
    roughness: 0.3,
  }));
  backsplashTrim.position.set(0, TABLE.top + 0.09, TABLE.z - TABLE.depth / 2 + 0.022);
  group.add(backsplashTrim);

  // Parafusos da borda em InstancedMesh: uma chamada de desenho para a fileira.
  const screwGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 0.0018, 10);
  const screws = new THREE.InstancedMesh(
    screwGeo,
    steelMaterial({ color: 0x8c9ba8, roughness: 0.3 }),
    10
  );
  const screwMatrix = new THREE.Matrix4();
  for (let i = 0; i < 10; i += 1) {
    const x = -TABLE.width / 2 + 0.09 + i * ((TABLE.width - 0.18) / 9);
    screwMatrix.makeRotationX(Math.PI / 2);
    screwMatrix.setPosition(x, TABLE.top - 0.047, TABLE.z + TABLE.depth / 2 - 0.008);
    screws.setMatrixAt(i, screwMatrix);
  }
  screws.instanceMatrix.needsUpdate = true;
  group.add(screws);

  const frameMat = brushedSteelMaterial({ color: 0x9aacba, roughness: 0.42 });
  const legX = TABLE.width / 2 - 0.075;
  const legZ = TABLE.depth / 2 - 0.07;
  const legPositions = [
    [-1, -1], [1, -1], [-1, 1], [1, 1],
  ];
  const collars = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12),
    steelMaterial({ color: 0x8fa0ad, roughness: 0.36 }),
    legPositions.length
  );
  const collarMatrix = new THREE.Matrix4();
  let collarIndex = 0;
  for (const [dx, dz] of legPositions) {
    const leg = rounded(0.042, TABLE.top - 0.05, 0.042, 0.012, frameMat);
    leg.position.set(dx * legX, (TABLE.top - 0.05) / 2, TABLE.z + dz * legZ);
    group.add(leg);
    collarMatrix.makeTranslation(leg.position.x, 0.028, leg.position.z);
    collars.setMatrixAt(collarIndex, collarMatrix);
    collarIndex += 1;
    const foot = cylinder(0.028, 0.032, 0.018, 12, plasticMaterial({ color: 0x69808f, roughness: 0.6 }));
    foot.position.set(leg.position.x, 0.009, leg.position.z);
    group.add(foot);
  }
  collars.instanceMatrix.needsUpdate = true;
  group.add(collars);

  // Travamentos tubulares: dão rigidez e leitura de estrutura de aço.
  for (const zSign of [-1, 1]) {
    group.add(rodBetween(
      new THREE.Vector3(-legX, 0.22, TABLE.z + zSign * legZ),
      new THREE.Vector3(legX, 0.22, TABLE.z + zSign * legZ),
      0.011,
      frameMat
    ));
  }
  for (const xSign of [-1, 1]) {
    group.add(rodBetween(
      new THREE.Vector3(xSign * legX, 0.22, TABLE.z - legZ),
      new THREE.Vector3(xSign * legX, 0.22, TABLE.z + legZ),
      0.009,
      frameMat
    ));
  }

  const shelf = rounded(TABLE.width - 0.24, 0.025, TABLE.depth - 0.2, 0.006, frameMat);
  shelf.position.set(0, 0.24, TABLE.z);
  group.add(shelf);
  for (const zSign of [-1, 1]) {
    const lip = rounded(TABLE.width - 0.24, 0.018, 0.01, 0.003, frameMat);
    lip.position.set(0, 0.252, TABLE.z + zSign * (TABLE.depth / 2 - 0.11));
    group.add(lip);
  }

  // Gaveteiro sob a bancada, com frentes de aço e puxadores montados.
  const cabinetMat = plasticMaterial({ color: 0xdde8ef, roughness: 0.5 });
  const drawerUnit = rounded(0.42, 0.52, 0.54, 0.012, cabinetMat);
  drawerUnit.position.set(0.36, 0.34, TABLE.z);
  group.add(drawerUnit);

  const drawerMat = brushedSteelMaterial({
    color: 0xd7e2ea,
    roughness: 0.42,
    map: metalMap,
    metalness: 0.55,
    envMapIntensity: 0.9,
  });
  const mounts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.012, 10),
    frameMat,
    6
  );
  const mountMatrix = new THREE.Matrix4();
  let mountIndex = 0;
  for (let i = 0; i < 3; i += 1) {
    const y = 0.48 - i * 0.155;
    const drawer = rounded(0.37, 0.135, 0.02, 0.006, drawerMat);
    drawer.position.set(0.36, y, TABLE.z + 0.278);
    group.add(drawer);
    const handle = rodBetween(
      new THREE.Vector3(0.25, y, TABLE.z + 0.291),
      new THREE.Vector3(0.47, y, TABLE.z + 0.291),
      0.007,
      frameMat
    );
    group.add(handle);
    for (const dx of [-0.11, 0.11]) {
      mountMatrix.makeRotationX(Math.PI / 2);
      mountMatrix.setPosition(0.36 + dx, y, TABLE.z + 0.288);
      mounts.setMatrixAt(mountIndex, mountMatrix);
      mountIndex += 1;
    }
  }
  mounts.instanceMatrix.needsUpdate = true;
  group.add(mounts);
  const toeKick = rounded(0.4, 0.08, 0.02, 0.004, plasticMaterial({ color: 0x9fb0bc, roughness: 0.7 }));
  toeKick.position.set(0.36, 0.06, TABLE.z + 0.272);
  group.add(toeKick);

  // Bancada assentada no piso: sombra de contato sob toda a estrutura.
  addContactShadow(group, TABLE.width + 0.3, TABLE.depth + 0.3, { opacity: 0.34, y: 0.002 })
    .position.set(0, 0.002, TABLE.z);

  // Proteção de silicone sob o modelo.
  const mat = rounded(0.36, 0.006, 0.27, 0.012, new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeClothTexture('#3f7f78', anisotropy),
    normalMap: makeClothNormal(anisotropy),
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.92,
    metalness: 0,
  }), { cast: false });
  mat.position.set(0, TABLE.top + 0.003, TABLE.z + 0.05);
  mat.receiveShadow = shadows;
  group.add(mat);

  // --------------------------------------------------------------- armário
  const cabinet = rounded(0.9, 1.5, 0.42, 0.02, cabinetMat);
  cabinet.position.set(-1.55, 0.77, -1.55);
  group.add(cabinet);
  addContactShadow(group, 1.1, 0.62, { opacity: 0.4, y: 0.002 }).position.set(-1.55, 0.002, -1.5);

  const doorMat = plasticMaterial({ color: 0xd0e0e8, roughness: 0.45 });
  for (const dx of [-0.22, 0.22]) {
    const door = rounded(0.4, 1.32, 0.024, 0.01, doorMat);
    door.position.set(-1.55 + dx, 0.78, -1.33);
    group.add(door);
    const handle = rodBetween(
      new THREE.Vector3(-1.55 + dx + (dx > 0 ? -0.14 : 0.14), 0.68, -1.31),
      new THREE.Vector3(-1.55 + dx + (dx > 0 ? -0.14 : 0.14), 1.0, -1.31),
      0.008,
      frameMat
    );
    group.add(handle);
  }
  const cabinetTop = rounded(0.94, 0.035, 0.46, 0.01, topMat);
  cabinetTop.position.set(-1.55, 1.54, -1.55);
  group.add(cabinetTop);

  // Armário de parede com portas de vidro.
  const wallCabinet = rounded(0.72, 0.52, 0.3, 0.012, cabinetMat);
  wallCabinet.position.set(-1.55, 2.02, -1.72);
  group.add(wallCabinet);
  for (const dx of [-0.18, 0.18]) {
    const glassDoor = rounded(0.34, 0.44, 0.012, 0.004, new THREE.MeshPhysicalMaterial({
      color: 0xdceff8,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.32,
      clearcoat: 1,
      envMapIntensity: 1.2,
    }));
    glassDoor.position.set(-1.55 + dx, 2.02, -1.565);
    group.add(glassDoor);
    const knob = cylinder(0.007, 0.007, 0.045, 10, frameMat);
    knob.position.set(-1.55 + dx + (dx > 0 ? -0.13 : 0.13), 2.02, -1.552);
    group.add(knob);
  }

  // --------------------------------------------------------------- pia
  const sinkBase = rounded(0.6, 0.86, 0.36, 0.012, cabinetMat);
  sinkBase.position.set(1.35, 0.45, -1.58);
  group.add(sinkBase);
  addContactShadow(group, 0.72, 0.5, { opacity: 0.35, y: 0.002 }).position.set(1.35, 0.002, -1.55);

  const counter = rounded(0.64, 0.05, 0.4, 0.008, topMat);
  counter.position.set(1.35, 0.9, -1.57);
  group.add(counter);

  const basinRim = rounded(0.36, 0.02, 0.24, 0.01, brushedSteelMaterial({
    color: 0xcbd8e1,
    roughness: 0.3,
    map: metalMap,
  }));
  basinRim.position.set(1.35, 0.925, -1.55);
  group.add(basinRim);
  const basin = rounded(0.32, 0.022, 0.2, 0.012, new THREE.MeshStandardMaterial({
    color: 0x92a7b4,
    roughness: 0.34,
    metalness: 0.35,
  }));
  basin.position.set(1.35, 0.932, -1.55);
  group.add(basin);
  const drain = cylinder(0.018, 0.018, 0.004, 14, steelMaterial({ color: 0x9daeba, roughness: 0.4 }));
  drain.position.set(1.35, 0.945, -1.55);
  group.add(drain);

  // Torneira curva, com dois registros.
  const faucetBase = cylinder(0.028, 0.032, 0.018, 14, frameMat);
  faucetBase.position.set(1.35, 0.932, -1.66);
  group.add(faucetBase);
  const riser = cylinder(0.014, 0.016, 0.17, 14, frameMat);
  riser.position.set(1.35, 1.02, -1.66);
  group.add(riser);
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.35, 1.1, -1.66),
    new THREE.Vector3(1.35, 1.155, -1.66),
    new THREE.Vector3(1.348, 1.172, -1.635),
    new THREE.Vector3(1.35, 1.155, -1.6),
    new THREE.Vector3(1.35, 1.09, -1.598),
  ]);
  const arch = mesh(new THREE.TubeGeometry(archCurve, 28, 0.012, 10, false), frameMat);
  group.add(arch);
  const aerator = cylinder(0.013, 0.011, 0.014, 12, steelMaterial({ color: 0xa9b8c4, roughness: 0.35 }));
  aerator.position.set(1.35, 1.083, -1.598);
  group.add(aerator);
  for (const dx of [-0.09, 0.09]) {
    const handleBase = cylinder(0.016, 0.02, 0.025, 12, frameMat);
    handleBase.position.set(1.35 + dx, 0.94, -1.66);
    group.add(handleBase);
    const lever = rounded(0.058, 0.012, 0.018, 0.006, frameMat);
    lever.position.set(1.35 + dx, 0.957, -1.63);
    lever.rotation.y = dx > 0 ? 0.2 : -0.2;
    group.add(lever);
  }

  // Dispensador de álcool em gel.
  const dispenser = rounded(0.07, 0.16, 0.06, 0.012, plasticMaterial({ color: 0xeef5f9, roughness: 0.4 }));
  dispenser.position.set(1.08, 1.01, -1.64);
  group.add(dispenser);
  const pump = rounded(0.03, 0.03, 0.042, 0.008, plasticMaterial({ color: 0xc3d3dd, roughness: 0.5 }));
  pump.position.set(1.08, 1.105, -1.64);
  group.add(pump);
  const nozzle = cylinder(0.008, 0.008, 0.035, 10, plasticMaterial({ color: 0xc3d3dd, roughness: 0.5 }));
  nozzle.rotation.x = Math.PI / 2.1;
  nozzle.position.set(1.08, 1.09, -1.617);
  group.add(nozzle);

  // --------------------------------------------------------------- parede
  const posterFrame = rounded(0.62, 0.79, 0.025, 0.006, plasticMaterial({ color: 0xe5eef3, roughness: 0.5 }));
  posterFrame.position.set(-0.85, 1.85, -1.845);
  group.add(posterFrame);
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.75),
    new THREE.MeshBasicMaterial({ map: makePosterTexture(), toneMapped: false })
  );
  poster.position.set(-0.85, 1.85, -1.831);
  group.add(poster);

  const monitorBody = rounded(0.57, 0.37, 0.035, 0.012, plasticMaterial({ color: 0x2c3a48, roughness: 0.45 }));
  monitorBody.position.set(0.55, 1.82, -1.845);
  group.add(monitorBody);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.515, 0.305),
    new THREE.MeshBasicMaterial({ map: makeMonitorTexture(), toneMapped: false })
  );
  screen.position.set(0.55, 1.82, -1.826);
  group.add(screen);
  const monitorMount = rounded(0.07, 0.07, 0.02, 0.006, frameMat);
  monitorMount.position.set(0.55, 1.82, -1.862);
  group.add(monitorMount);
  const led = cylinder(0.0035, 0.0035, 0.002, 10, new THREE.MeshBasicMaterial({ color: 0x2fbfa8, toneMapped: false }));
  led.rotation.x = Math.PI / 2;
  led.position.set(0.8, 1.66, -1.826);
  group.add(led);

  const clockBezel = cylinder(0.118, 0.118, 0.025, 32, plasticMaterial({ color: 0xe9f1f5, roughness: 0.45 }));
  clockBezel.rotation.x = Math.PI / 2;
  clockBezel.position.set(1.65, 1.85, -1.85);
  group.add(clockBezel);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.103, 32),
    new THREE.MeshStandardMaterial({ color: 0xfbfdfe, roughness: 0.4, metalness: 0 })
  );
  clockFace.position.set(1.65, 1.85, -1.836);
  group.add(clockFace);
  const handMat = new THREE.MeshBasicMaterial({ color: 0x223044 });
  const hourHand = box(0.005, 0.056, 0.0015, handMat, { cast: false });
  hourHand.position.set(1.65, 1.87, -1.832);
  hourHand.rotation.z = 0.6;
  group.add(hourHand);
  const minuteHand = box(0.004, 0.079, 0.0015, handMat, { cast: false });
  minuteHand.position.set(1.65, 1.878, -1.83);
  minuteHand.rotation.z = 1.35;
  group.add(minuteHand);
  const secondHand = box(0.002, 0.086, 0.001, new THREE.MeshBasicMaterial({ color: 0xb6484d }), { cast: false });
  secondHand.position.set(1.65, 1.884, -1.828);
  secondHand.rotation.z = -0.8;
  group.add(secondHand);
  const pin = cylinder(0.006, 0.006, 0.006, 10, steelMaterial({ color: 0x5d6b76, roughness: 0.35 }));
  pin.rotation.x = Math.PI / 2;
  pin.position.set(1.65, 1.85, -1.828);
  group.add(pin);

  // ------------------------------------------------------- resíduos
  const bin = cylinder(0.155, 0.135, 0.42, 24, new THREE.MeshStandardMaterial({
    color: 0xb6484d,
    roughness: 0.66,
    metalness: 0.05,
  }));
  bin.position.set(-0.85, 0.22, -0.75);
  group.add(bin);
  const binLid = cylinder(0.16, 0.158, 0.035, 24, new THREE.MeshStandardMaterial({
    color: 0x9d3b40,
    roughness: 0.55,
  }));
  binLid.position.set(-0.85, 0.445, -0.75);
  group.add(binLid);
  const binPedal = rounded(0.09, 0.018, 0.045, 0.008, steelMaterial({ color: 0x8c99a4, roughness: 0.45 }));
  binPedal.position.set(-0.85, 0.055, -0.59);
  group.add(binPedal);
  addContactShadow(group, 0.46, 0.46, { opacity: 0.4, y: 0.002 }).position.set(-0.85, 0.002, -0.75);

  // Recipiente de perfurocortantes no canto direito/traseiro: longe do painel
  // de perguntas, que antes ficava oculto pelo objeto amarelo.
  const SHARPS = { x: 0.58, z: TABLE.z - 0.27 };
  const sharpsMat = new THREE.MeshStandardMaterial({
    color: 0xe0b21f,
    roughness: 0.42,
    metalness: 0.05,
    envMapIntensity: 0.7,
  });
  const sharps = rounded(0.16, 0.15, 0.16, 0.014, sharpsMat);
  sharps.position.set(SHARPS.x, TABLE.top + 0.075, SHARPS.z);
  group.add(sharps);

  const sharpsBand = rounded(0.164, 0.028, 0.164, 0.01, plasticMaterial({
    color: 0x252a2e,
    roughness: 0.65,
  }), { cast: false });
  sharpsBand.position.set(SHARPS.x, TABLE.top + 0.044, SHARPS.z);
  group.add(sharpsBand);
  const sharpsBase = rounded(0.168, 0.012, 0.168, 0.005, plasticMaterial({
    color: 0xc99a12,
    roughness: 0.6,
  }));
  sharpsBase.position.set(SHARPS.x, TABLE.top + 0.006, SHARPS.z);
  group.add(sharpsBase);

  const sharpsLid = rounded(0.17, 0.025, 0.17, 0.008, new THREE.MeshStandardMaterial({
    color: 0xc99a12,
    roughness: 0.45,
    metalness: 0.05,
  }));
  sharpsLid.position.set(SHARPS.x, TABLE.top + 0.163, SHARPS.z);
  group.add(sharpsLid);
  const slot = rounded(0.06, 0.006, 0.018, 0.003, new THREE.MeshStandardMaterial({
    color: 0x2b2b2b,
    roughness: 0.9,
  }));
  slot.position.set(SHARPS.x, TABLE.top + 0.177, SHARPS.z);
  group.add(slot);
  const sharpsLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 0.06),
    new THREE.MeshBasicMaterial({ map: makeSharpsLabelTexture(anisotropy), toneMapped: false })
  );
  sharpsLabel.position.set(SHARPS.x, TABLE.top + 0.108, SHARPS.z + 0.0815);
  group.add(sharpsLabel);
  const sharpsHandle = rodBetween(
    new THREE.Vector3(SHARPS.x + 0.083, TABLE.top + 0.105, SHARPS.z - 0.045),
    new THREE.Vector3(SHARPS.x + 0.083, TABLE.top + 0.105, SHARPS.z + 0.045),
    0.006,
    plasticMaterial({ color: 0xc99a12, roughness: 0.5 })
  );
  group.add(sharpsHandle);
  addContactShadow(group, 0.2, 0.2, { opacity: 0.35 }).position.set(
    SHARPS.x,
    TABLE.top + 0.002,
    SHARPS.z
  );

  // --------------------------------------------------------------- cadeira
  const chairMat = new THREE.MeshStandardMaterial({
    color: 0x4d8099,
    roughness: 0.82,
    metalness: 0.02,
  });
  const chairBaseMat = plasticMaterial({ color: 0x55636f, roughness: 0.55 });
  const hub = cylinder(0.04, 0.05, 0.06, 14, chairBaseMat);
  hub.position.set(0, 0.09, -0.86);
  group.add(hub);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    const spoke = rodBetween(
      new THREE.Vector3(0, 0.08, -0.86),
      new THREE.Vector3(Math.cos(angle) * 0.25, 0.075, -0.86 + Math.sin(angle) * 0.25),
      0.014,
      chairBaseMat
    );
    group.add(spoke);
    const caster = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), new THREE.MeshStandardMaterial({
      color: 0x2b333b,
      roughness: 0.65,
    }));
    caster.position.set(Math.cos(angle) * 0.27, 0.03, -0.86 + Math.sin(angle) * 0.27);
    group.add(caster);
  }
  const lift = cylinder(0.026, 0.03, 0.34, 14, steelMaterial({ color: 0xa9b7c2, roughness: 0.38 }));
  lift.position.set(0, 0.27, -0.86);
  group.add(lift);

  const seat = rounded(0.52, 0.085, 0.46, 0.03, chairMat);
  seat.position.set(0, 0.48, -0.86);
  group.add(seat);
  const backrest = rounded(0.46, 0.52, 0.07, 0.03, chairMat);
  backrest.position.set(0, 0.81, -1.07);
  backrest.rotation.x = 0.08;
  group.add(backrest);
  for (const sign of [-1, 1]) {
    const support = rodBetween(
      new THREE.Vector3(sign * 0.2, 0.49, -0.94),
      new THREE.Vector3(sign * 0.2, 0.72, -1.03),
      0.013,
      chairBaseMat
    );
    group.add(support);
  }
  addContactShadow(group, 0.7, 0.7, { opacity: 0.32, y: 0.002 }).position.set(0, 0.002, -0.86);

  // ------------------------------------------------------- suporte de soro
  const poleBase = cylinder(0.15, 0.17, 0.035, 20, steelMaterial({ color: 0x9eacb8, roughness: 0.4 }));
  poleBase.position.set(1.05, 0.03, -1.15);
  group.add(poleBase);
  const pole = cylinder(0.014, 0.014, 1.55, 14, steelMaterial({ color: 0xc4d0da, roughness: 0.22 }));
  pole.position.set(1.05, 0.81, -1.15);
  group.add(pole);
  const hook = mesh(
    new THREE.TorusGeometry(0.055, 0.007, 8, 20, Math.PI * 0.85),
    steelMaterial({ color: 0xc4d0da, roughness: 0.22 })
  );
  hook.position.set(1.05, 1.58, -1.15);
  hook.rotation.z = Math.PI * 0.55;
  group.add(hook);

  const bag = rounded(0.13, 0.2, 0.035, 0.025, new THREE.MeshPhysicalMaterial({
    color: 0xd8f0f8,
    roughness: 0.12,
    transparent: true,
    opacity: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
  }));
  bag.position.set(1.05, 1.44, -1.14);
  group.add(bag);
  const bagLiquid = rounded(0.115, 0.17, 0.025, 0.02, new THREE.MeshPhysicalMaterial({
    color: 0xb9e4f2,
    roughness: 0.1,
    transparent: true,
    opacity: 0.5,
    clearcoat: 1,
    envMapIntensity: 1.1,
  }));
  bagLiquid.position.set(1.05, 1.44, -1.14);
  group.add(bagLiquid);
  const bagLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xf7fbfd, toneMapped: false })
  );
  bagLabel.position.set(1.05, 1.5, -1.121);
  group.add(bagLabel);
  addContactShadow(group, 0.4, 0.4, { opacity: 0.3, y: 0.002 }).position.set(1.05, 0.002, -1.15);

  // ------------------------------------------------------- foco cirúrgico
  const lampGroup = new THREE.Group();
  const ceilingPlate = cylinder(0.09, 0.11, 0.025, 20, plasticMaterial({ color: 0xe6eef3, roughness: 0.5 }));
  ceilingPlate.position.set(0.35, 2.685, -0.25);
  lampGroup.add(ceilingPlate);

  const arm1 = rodBetween(
    new THREE.Vector3(0.35, 2.67, -0.25),
    new THREE.Vector3(0.3, 2.4, -0.18),
    0.022,
    steelMaterial({ color: 0xcdd8e1, roughness: 0.3 })
  );
  lampGroup.add(arm1);
  const joint = cylinder(0.03, 0.03, 0.04, 14, plasticMaterial({ color: 0xcfdae3, roughness: 0.45 }));
  joint.position.set(0.3, 2.4, -0.18);
  lampGroup.add(joint);
  const arm2 = rodBetween(
    new THREE.Vector3(0.3, 2.4, -0.18),
    new THREE.Vector3(-0.05, 2.15, -0.08),
    0.02,
    steelMaterial({ color: 0xcdd8e1, roughness: 0.3 })
  );
  lampGroup.add(arm2);

  const lampHead = new THREE.Group();
  lampHead.position.set(-0.05, 2.1, -0.08);
  const dome = mesh(
    new THREE.SphereGeometry(0.2, 30, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0xeef5f9,
      roughness: 0.28,
      metalness: 0.45,
      side: THREE.DoubleSide,
      envMapIntensity: 1,
    })
  );
  dome.scale.y = 0.42;
  lampHead.add(dome);
  const rimRing = mesh(
    new THREE.TorusGeometry(0.2, 0.012, 10, 40),
    steelMaterial({ color: 0xc2cfd9, roughness: 0.3 })
  );
  rimRing.rotation.x = Math.PI / 2;
  lampHead.add(rimRing);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff8e8, toneMapped: false });
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), ledMat);
    led.position.set(Math.cos(angle) * 0.145, 0.005, Math.sin(angle) * 0.145);
    lampHead.add(led);
  }
  lampGroup.add(lampHead);
  group.add(lampGroup);

  // --------------------------------------------------------------- luzes
  const lights = new THREE.Group();
  const hemi = new THREE.HemisphereLight(0xf4fbff, 0xc9d8e1, 0.5);
  lights.add(hemi);

  const key = new THREE.DirectionalLight(0xfffbf4, 1.3);
  key.position.set(1.3, 2.7, 1.4);
  key.castShadow = shadows;
  if (shadows) {
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 6;
    key.shadow.camera.left = -1.4;
    key.shadow.camera.right = 1.4;
    key.shadow.camera.top = 1.4;
    key.shadow.camera.bottom = -1.4;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.02;
  }
  lights.add(key);

  const fill = new THREE.PointLight(0xd9ecff, 4, 5.5, 2);
  fill.position.set(-1.4, 1.95, 0.85);
  lights.add(fill);

  const surgical = new THREE.SpotLight(0xfff6e8, 12, 3.4, 0.42, 0.7, 2);
  surgical.position.set(-0.05, 2.06, -0.08);
  surgical.target.position.set(0, TABLE.top + 0.01, PAD.z);
  surgical.castShadow = false;
  lights.add(surgical);
  lights.add(surgical.target);

  group.add(lights);

  return { group, lights, key, surgical };
}
