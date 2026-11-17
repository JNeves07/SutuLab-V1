import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeContactShadow } from './textures.js';

/**
 * Iluminação de ambiente procedural. Sem HDR externo: a sala é gerada em
 * memória e convertida em PMREM, o que dá reflexos coerentes ao aço, ao vidro
 * e à pele sem baixar nenhum arquivo.
 */
export function createEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  return target.texture;
}

/** Sombra de contato suave, para assentar objetos sobre a mesa. */
export function addContactShadow(parent, width, depth, { opacity = 0.55, y = 0.0015 } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: makeContactShadow(2),
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 1;
  parent.add(mesh);
  return mesh;
}

/** Aço cirúrgico polido. */
export function steelMaterial({ color = 0xd9e1e8, roughness = 0.22 } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 1,
    roughness,
    envMapIntensity: 1.35,
  });
}

/** Aço escovado, para bandejas, tampo e estruturas. */
export function brushedSteelMaterial({
  color = 0xb9c5d1,
  roughness = 0.4,
  map = null,
  normalMap = null,
  roughnessMap = null,
  normalScale = 0.25,
  envMapIntensity = 1.1,
  metalness = 1,
} = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    map,
    normalMap,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap,
    envMapIntensity,
  });
}

/** Plástico técnico branco (equipamentos, alças). */
export function plasticMaterial({ color = 0xf1f5f8, roughness = 0.42 } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
    envMapIntensity: 0.75,
  });
}

/** Vidro de frasco e ampola, com transparência barata (sem transmissão). */
export function glassMaterial({ color = 0xdff2ff, opacity = 0.32 } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0,
    roughness: 0.08,
    transparent: true,
    opacity,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.4,
    depthWrite: false,
  });
}

/**
 * Pele: material físico com brilho subsuperficial leve (sheen) e mapas de
 * poros. A pele é o ponto de maior aproximação da câmera, então vale o custo.
 */
export function skinMaterial(maps = {}, { color = 0xffffff, roughness = 0.62 } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    map: maps.map ?? null,
    normalMap: maps.normalMap ?? null,
    roughnessMap: maps.roughnessMap ?? null,
    roughness,
    metalness: 0,
    sheen: 0.24,
    sheenColor: new THREE.Color(0xffb59a),
    sheenRoughness: 0.9,
    clearcoat: 0.025,
    clearcoatRoughness: 0.8,
    envMapIntensity: 0.55,
  });
}
