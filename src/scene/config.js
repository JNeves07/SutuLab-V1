import * as THREE from 'three';

/** Dimensões do cenário (metros). */
export const TABLE = { top: 0.78, width: 1.42, depth: 0.78, z: 0.02 };
export const PAD = { width: 0.26, depth: 0.18, thickness: 0.035, z: 0.07 };
export const WOUND = { length: 0.065, gap: 0.008, lip: 0.004 };
export const PAD_TOP = TABLE.top + PAD.thickness;
export const PAD_ORIGIN = new THREE.Vector3(0, TABLE.top + PAD.thickness / 2, PAD.z);

export const TRAY = { x: 0.4, z: 0.02, width: 0.3, depth: 0.24, y: TABLE.top + 0.012 };

export const PATIENT_POS = new THREE.Vector3(0.06, 0, -0.62);

export const DESKTOP_CAMERA = {
  position: new THREE.Vector3(0, 1.32, 0.9),
  target: new THREE.Vector3(0, 0.92, 0.03),
};

export const XR_PLAYER = { position: new THREE.Vector3(0, 0, 0.95), lookAt: new THREE.Vector3(0, 1.0, 0.02) };

/**
 * Ajustes para headsets standalone (Quest 3S, Quest 3, Quest 2 etc.).
 *
 * O Quest 3S usa controle Touch Plus sem anel de rastreamento, mas o WebXR
 * expõe o raio do controle por targetRaySpace: o código não depende do anel.
 * As lentes Fresnel têm menos nitidez na borda, então o painel fica maior e
 * mais próximo do centro, enquanto foveation e framebuffer menor preservam
 * desempenho na GPU standalone.
 */
export const XR_SETTINGS = {
  standaloneQuality: 'baixo',
  framebufferScaleFactor: 0.85,
  foveation: 0.6,
  rayLength: 1.4,
  cursorRadius: 0.006,
  board: {
    position: new THREE.Vector3(-0.28, 1.18, -0.42),
    rotation: new THREE.Euler(-0.06, 0.3, 0),
    scale: 1.35,
  },
  hud: {
    position: new THREE.Vector3(0.42, 1.38, -0.2),
    rotation: new THREE.Euler(0, -0.35, 0),
    scale: 1.25,
  },
};

/** Posições planejadas dos 4 pontos ao longo da ferida. */
export function plannedStitchPositions(count = 4, woundLength = WOUND.length) {
  return Array.from({ length: count }, (_, i) => -woundLength / 2 + (woundLength * (i + 1)) / (count + 1));
}

export const QUALITY_PRESETS = {
  baixo: {
    id: 'baixo',
    label: 'Baixa',
    pixelRatio: 1,
    antialias: false,
    shadows: false,
    shadowSize: 512,
    skinSegments: 24,
    anisotropy: 1,
  },
  medio: {
    id: 'medio',
    label: 'Média',
    pixelRatio: 1.4,
    antialias: true,
    shadows: true,
    shadowSize: 1024,
    skinSegments: 40,
    anisotropy: 4,
  },
  alto: {
    id: 'alto',
    label: 'Alta',
    pixelRatio: 2,
    antialias: true,
    shadows: true,
    shadowSize: 2048,
    skinSegments: 64,
    anisotropy: 8,
  },
};
