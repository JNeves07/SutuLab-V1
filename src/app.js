import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createLab } from './scene/lab.js';
import { Skin } from './scene/skin.js';
import { Needle } from './scene/needle.js';
import { InstrumentTray } from './scene/instruments.js';
import { Patient } from './scene/patient.js';
import { createEnvironment } from './scene/materials.js';
import { makeClothNormal, makeClothTexture } from './scene/textures.js';
import { Board } from './scene/board.js';
import { Hud } from './ui/hud.js';
import { UI } from './ui/dom.js';
import { AudioFX } from './ui/audio.js';
import { ScoringEngine } from './core/scoring.js';
import { AttemptStore } from './core/store.js';
import { createSteps } from './steps.js';
import { VRSurgery } from './vr/surgery.js';
import { CASE } from './core/case.js';
import {
  TABLE,
  PAD,
  PAD_TOP,
  DESKTOP_CAMERA,
  QUALITY_PRESETS,
  XR_PLAYER,
  XR_SETTINGS,
  plannedStitchPositions,
} from './scene/config.js';

const WELCOME = {
  kicker: 'SIMULADOR DE SUTURA SIMPLES',
  title: 'SutuLab',
  body: [
    'Laboratório clínico imersivo para treinar a técnica de sutura simples com avaliação por competências.',
    'Clique em "Iniciar treinamento" para começar. No VR, basta colocar o óculos e usar o controle.',
  ],
  note: 'V1 · 10 etapas · 1.000 pontos · classificação Ouro/Prata/Bronze',
};

export class SutuLabApp {
  constructor({ canvas }) {
    this.canvas = canvas;
    this.store = new AttemptStore();
    this.audio = new AudioFX();
    this.sound = this.audio;

    this.running = false;
    this.currentStep = null;
    this.stepIndex = -1;
    this.steps = [];
    this.engine = new ScoringEngine();
    this.attemptStitches = [];
    this.knotTensions = [];
    this.logs = [];
    this.hint = '';
    this.elapsed = 0;
    this.startTime = 0;
    this.cameraTween = null;
    this.camTarget = DESKTOP_CAMERA.target.clone();
    this.activePointer = null;
    this.xrControllerActive = null;
    this.fpsTime = 0;
    this.fpsFrames = 0;
    this.hudTime = 0;
    this.downgraded = false;

    // Quest 3S/3/2 rodam o próprio navegador: precisam de perfil standalone,
    // não do mesmo custo do desktop com GPU dedicada.
    this.standaloneXR = this.detectStandaloneXR();
    this.xrLayoutSaved = null;
    this.detectedQuality = this.detectQuality();
    this.vrSurgery = new VRSurgery(this);

    this.initRenderer();
    this.initScene();
    this.initBoards();
    this.initExtras();
    this.initInput();
    this.initUI();
    this.initXR();

    this.mainBoard.setContent(WELCOME);
    this.hud.group.visible = false;

    window.addEventListener('resize', () => this.resize());
    this.resize();

    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ------------------------------------------------------------------ setup
  detectQuality() {
    const memory = navigator.deviceMemory ?? 8;
    const cores = navigator.hardwareConcurrency ?? 8;
    if (memory <= 4 || cores <= 4) return 'baixo';
    if (memory <= 8 || cores <= 8) return 'medio';
    return 'alto';
  }

  /** Detecta Quest/Pico/Android em navegador próprio, e não Quest Link no PC. */
  detectStandaloneXR() {
    const ua = navigator.userAgent ?? '';
    return /Quest|Pico|Vive Focus|Android/i.test(ua) && !/Windows|Macintosh/i.test(ua);
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    // Precisa ser definido antes da sessão; em standalone reduz render target
    // por olho. Em desktop/Link mantém 1 para não perder nitidez.
    try {
      this.renderer.xr.setFramebufferScaleFactor(
        this.standaloneXR ? XR_SETTINGS.framebufferScaleFactor : 1
      );
    } catch (error) {
      console.warn('WebXR: escala de framebuffer indisponível.', error);
    }
    this.applyQuality('medio');
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe7f0f4);
    this.scene.fog = new THREE.Fog(0xe7f0f4, 3.6, 8.5);

    this.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 30);
    this.player = new THREE.Group();
    this.player.add(this.camera);
    this.scene.add(this.player);

    this.camera.position.copy(DESKTOP_CAMERA.position);
    this.camera.lookAt(DESKTOP_CAMERA.target);

    const preset = QUALITY_PRESETS[this.detectedQuality] ?? QUALITY_PRESETS.medio;
    const detail = preset.id === 'baixo' ? 0.55 : preset.id === 'alto' ? 1.35 : 1;

    // Iluminação de ambiente procedural: reflexos coerentes no aço, vidro e pele.
    this.scene.environment = createEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.55;

    this.lab = createLab({ anisotropy: preset.anisotropy, shadows: true });
    this.scene.add(this.lab.group);

    this.skin = new Skin({
      anisotropy: preset.anisotropy,
      shadows: true,
      stitchCount: CASE.plan.stitchCount,
      detail,
    });
    this.scene.add(this.skin.group);

    this.needle = new Needle();
    this.scene.add(this.needle.object3d);

    this.tray = new InstrumentTray({ anisotropy: preset.anisotropy });
    this.tray.setOnSelect((id, selected) => this.currentStep?.onTray?.(id, selected));
    this.scene.add(this.tray.group);

    this.patient = new Patient({ shadows: true });
    this.scene.add(this.patient.group);

    this.planned = plannedStitchPositions(CASE.plan.stitchCount);
  }

  initBoards() {
    this.mainBoard = new Board({ width: 0.585, height: 0.378 });
    // Recuado e centralizado: a borda esquerda não é cortada na câmera desktop
    // e o painel continua à esquerda da ferida, sem cobrir a área de trabalho.
    this.mainBoard.group.position.set(-0.3, 1.06, -0.2);
    this.mainBoard.group.rotation.set(-0.05, 0.4, 0);
    this.scene.add(this.mainBoard.group);
    this.mainBoard.onAction = (id) => this.currentStep?.action?.(id);
    this.mainBoard.onGauge = (value) => {
      this.currentStep?.gauge?.(value);
      this.updateHud(true);
    };
    // Alias usado pelos passos (gauges e leitura do painel principal).
    this.board = this.mainBoard;

    this.hud = new Hud({ width: 0.414, height: 0.153 });
    this.hud.group.position.set(0.43, 1.22, 0.03);
    this.hud.group.rotation.set(0, -0.42, 0);
    this.scene.add(this.hud.group);
  }

  initExtras() {
    // Campo estéril (tecido com fenestra)
    const shape = new THREE.Shape();
    shape.moveTo(-0.27, -0.2);
    shape.lineTo(0.27, -0.2);
    shape.lineTo(0.27, 0.2);
    shape.lineTo(-0.27, 0.2);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-0.13, -0.075);
    hole.lineTo(-0.13, 0.075);
    hole.lineTo(0.13, 0.075);
    hole.lineTo(0.13, -0.075);
    hole.closePath();
    shape.holes.push(hole);

    this.sterileField = new THREE.Group();
    const fieldMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(shape, 6),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: makeClothTexture('#2f7f6e', 4),
        normalMap: makeClothNormal(4),
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.94,
        metalness: 0,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    fieldMesh.receiveShadow = true;
    this.sterileField.add(fieldMesh);

    // Reforço da fenestra, como nos campos cirúrgicos reais.
    const hemMat = new THREE.MeshStandardMaterial({ color: 0x25695d, roughness: 0.92 });
    for (const z of [-0.075, 0.075]) {
      const hem = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.004, 0.003, 2, 0.0012), hemMat);
      hem.position.set(0, z, 0.0018);
      this.sterileField.add(hem);
    }
    for (const x of [-0.13, 0.13]) {
      const hem = new THREE.Mesh(new RoundedBoxGeometry(0.003, 0.15, 0.003, 2, 0.0012), hemMat);
      hem.position.set(x, 0, 0.0018);
      this.sterileField.add(hem);
    }

    this.sterileField.rotation.x = -Math.PI / 2;
    this.sterileField.position.set(0, TABLE.top + 0.006, PAD.z);
    this.sterileField.visible = false;
    this.scene.add(this.sterileField);

    // Pápula da anestesia: elevação da pele com halo esbranquiçado.
    this.wheal = new THREE.Group();
    const whealDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.009, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({
        color: 0xe8bda3,
        roughness: 0.5,
        metalness: 0,
        sheen: 0.5,
        sheenColor: new THREE.Color(0xffd3bd),
        clearcoat: 0.2,
        clearcoatRoughness: 0.6,
        envMapIntensity: 0.5,
      })
    );
    whealDome.scale.set(1.15, 0.55, 0.9);
    whealDome.position.y = 0.0003;
    this.wheal.add(whealDome);
    const whealHalo = new THREE.Mesh(
      new THREE.CircleGeometry(0.0115, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf1d3c0,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        toneMapped: false,
      })
    );
    whealHalo.rotation.x = -Math.PI / 2;
    whealHalo.position.y = 0.0002;
    this.wheal.add(whealHalo);
    const whealMark = new THREE.Mesh(
      new THREE.SphereGeometry(0.0007, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x8f4438, toneMapped: false })
    );
    whealMark.position.set(0.0025, 0.0051, 0.0015);
    this.wheal.add(whealMark);
    this.wheal.position.set(0.028, PAD_TOP + 0.0004, PAD.z - 0.008);
    this.wheal.visible = false;
    this.scene.add(this.wheal);

    // Curativo: gaze com trama, compressa central e fitas adesivas.
    this.bandage = new THREE.Group();
    const gauze = new THREE.Mesh(
      new RoundedBoxGeometry(0.078, 0.0035, 0.03, 3, 0.0016),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: makeClothTexture('#f7fafc', 4),
        normalMap: makeClothNormal(4),
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughness: 0.95,
        metalness: 0,
      })
    );
    gauze.position.y = 0.0024;
    gauze.castShadow = true;
    this.bandage.add(gauze);
    const compress = new THREE.Mesh(
      new RoundedBoxGeometry(0.04, 0.0024, 0.016, 3, 0.0012),
      new THREE.MeshStandardMaterial({
        color: 0xf1e7d6,
        roughness: 0.96,
        metalness: 0,
      })
    );
    compress.position.y = 0.0044;
    this.bandage.add(compress);
    for (const z of [-0.023, 0.023]) {
      const tape = new THREE.Mesh(
        new RoundedBoxGeometry(0.112, 0.0018, 0.012, 3, 0.0008),
        new THREE.MeshStandardMaterial({
          color: 0xe8dac6,
          roughness: 0.88,
          metalness: 0,
          transparent: true,
          opacity: 0.94,
        })
      );
      tape.position.set(0, 0.0032, z);
      this.bandage.add(tape);
    }
    this.bandage.position.set(0, PAD_TOP, PAD.z);
    this.bandage.visible = false;
    this.scene.add(this.bandage);

    // Cursor 3D (mouse / mesa digitalizadora)
    this.cursor = new THREE.Mesh(
      new THREE.RingGeometry(0.0035, 0.0055, 24),
      new THREE.MeshBasicMaterial({ color: 0x0b7a70, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false })
    );
    this.cursor.renderOrder = 30;
    this.cursor.visible = false;
    this.scene.add(this.cursor);

    // Ponto de impacto do raio do controle no VR. Sem ele, o usuário vê apenas
    // a linha saindo do Touch Plus e não sabe onde o clique vai cair.
    this.xrCursor = new THREE.Mesh(
      new THREE.SphereGeometry(XR_SETTINGS.cursorRadius, 12, 8),
      new THREE.MeshBasicMaterial({
        color: 0x0b7a70,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.xrCursor.renderOrder = 31;
    this.xrCursor.visible = false;
    this.scene.add(this.xrCursor);

    this.pickables = [
      this.mainBoard.mesh,
      this.hud.mesh,
      ...this.skin.raycastables,
      ...this.tray.raycastables,
    ];
  }

  initInput() {
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    this.canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    this.canvas.addEventListener('pointermove', (event) => this.onPointerMove(event));
    this.canvas.addEventListener('pointerup', (event) => this.onPointerUp(event));
    this.canvas.addEventListener('pointerleave', () => {
      this.cursor.visible = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('pointerdown', () => this.audio.ensure(), { once: true });
  }

  initUI() {
    this.ui = new UI({
      store: this.store,
      audio: this.audio,
      onStart: ({ quality, inputMode }) => this.startAttempt({ quality, inputMode }),
      onMenu: () => this.menu(),
      onQualityChange: (preset) => this.applyQuality(preset),
    });
  }

  initXR() {
    const button = VRButton.createButton(this.renderer);
    button.id = 'vr-button';
    button.style.cssText += 'bottom:18px;left:18px;transform:none;position:fixed;z-index:60;';
    // O botão do three.js muda de texto de forma assíncrona depois de consultar
    // navigator.xr. Em desktop ele termina como "VR NOT SUPPORTED" com fundo
    // claro, sobrepondo a base da bancada: esconde assim que esse estado aparece.
    const hideWhenUnsupported = () => {
      if (/not supported|unsupported/i.test(button.textContent ?? '')) {
        button.style.display = 'none';
        button.hidden = true;
      }
    };
    hideWhenUnsupported();
    new MutationObserver(hideWhenUnsupported).observe(button, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    document.body.appendChild(button);

    this.renderer.xr.addEventListener('sessionstart', () => {
      document.body.classList.add('xr-active');
      this.player.position.copy(XR_PLAYER.position);
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
      this.cameraTween = null;
      this.applyXRLayout(true);

      // Foveation fixa: o centro fica nítido para ler o painel e as bordas
      // renderizam menos, o que ajuda bastante no Quest 3S (lentes Fresnel).
      try {
        this.renderer.xr.setFoveation(
          this.standaloneXR ? XR_SETTINGS.foveation : 0
        );
      } catch (error) {
        console.warn('WebXR: foveation indisponível.', error);
      }

      const requestedQuality = this.ui.settings.quality ?? 'auto';
      const quality = this.standaloneXR ? XR_SETTINGS.standaloneQuality : requestedQuality;
      if (this.standaloneXR) this.applyQuality(quality);

      // No VR, a interface 2D não é visível: inicia automaticamente.
      if (!this.running) {
        this.ui.hideOverlays();
        this.startAttempt({
          quality,
          inputMode: 'vr',
          student: this.ui.settings.student ?? '',
          group: this.ui.settings.group ?? '',
        });
      }
      this.ui.setRunning(false);
      this.setupControllers();
      this.syncControllersFromSession();
      this.vrSurgery.setActive(true);
    });

    this.renderer.xr.addEventListener('sessionend', () => {
      document.body.classList.remove('xr-active');
      this.player.position.set(0, 0, 0);
      this.camera.position.copy(DESKTOP_CAMERA.position);
      this.camera.rotation.set(0, 0, 0);
      this.camTarget.copy(DESKTOP_CAMERA.target);
      this.camera.lookAt(this.camTarget);
      this.applyXRLayout(false);
      this.vrSurgery.setActive(false);
      this.clearControllers();
      const restored = this.ui.settings.quality ?? 'auto';
      this.applyQuality(restored === 'auto' ? this.detectedQuality : restored);
      this.ui.setRunning(this.running);
      this.ui.setMode(this.ui.settings.input ?? 'mouse');
    });
  }

  /** Aumenta e centraliza os painéis 3D para leitura no headset. */
  applyXRLayout(active) {
    if (active) {
      if (!this.xrLayoutSaved) {
        const snapshot = (group) => ({
          position: group.position.clone(),
          rotation: group.rotation.clone(),
          scale: group.scale.clone(),
        });
        this.xrLayoutSaved = {
          board: snapshot(this.mainBoard.group),
          hud: snapshot(this.hud.group),
        };
      }
      const board = XR_SETTINGS.board;
      this.mainBoard.group.position.copy(board.position);
      this.mainBoard.group.rotation.copy(board.rotation);
      this.mainBoard.group.scale.setScalar(board.scale);

      const hud = XR_SETTINGS.hud;
      this.hud.group.position.copy(hud.position);
      this.hud.group.rotation.copy(hud.rotation);
      this.hud.group.scale.setScalar(hud.scale);
      return;
    }

    if (!this.xrLayoutSaved) return;
    const { board, hud } = this.xrLayoutSaved;
    this.mainBoard.group.position.copy(board.position);
    this.mainBoard.group.rotation.copy(board.rotation);
    this.mainBoard.group.scale.copy(board.scale);
    this.hud.group.position.copy(hud.position);
    this.hud.group.rotation.copy(hud.rotation);
    this.hud.group.scale.copy(hud.scale);
    this.xrLayoutSaved = null;
  }

  setupControllers() {
    this.controllers = [];
    for (let i = 0; i < 2; i += 1) {
      const controller = this.renderer.xr.getController(i);
      controller.userData.index = i;
      controller.userData.connected = false;

      // O Touch Plus do Quest 3S não tem anel, mas o WebXR fornece o raio por
      // targetRaySpace. O raio começa no controle e aponta para -Z local.
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, -1),
        ]),
        new THREE.LineBasicMaterial({
          color: 0x0b7a70,
          transparent: true,
          opacity: 0.85,
          depthTest: false,
        })
      );
      line.scale.z = XR_SETTINGS.rayLength;
      line.renderOrder = 29;
      line.visible = false;
      controller.add(line);

      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.008, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0x0b7a70, depthTest: false })
      );
      tip.position.z = -0.02;
      tip.renderOrder = 29;
      tip.visible = false;
      controller.add(tip);
      controller.userData.line = line;
      controller.userData.tip = tip;

      const listeners = {
        connected: (event) => {
          const color = event.data?.handedness === 'left' ? 0x2568a8 : 0x0b7a70;
          line.material.color.setHex(color);
          tip.material.color.setHex(color);
          line.visible = true;
          tip.visible = true;
          controller.userData.connected = true;
          controller.userData.inputSource = event.data ?? null;
          controller.userData.handedness = event.data?.handedness ?? null;
          this.vrSurgery?.refreshToolFor(controller);
        },
        disconnected: () => {
          line.visible = false;
          tip.visible = false;
          controller.userData.connected = false;
          controller.userData.inputSource = null;
        },
        selectstart: () => this.onControllerDown(controller),
        selectend: () => this.onControllerUp(controller),
        squeezestart: () => this.vrSurgery.toggleTool(controller),
      };
      controller.userData.listeners = listeners;
      controller.addEventListener('connected', listeners.connected);
      controller.addEventListener('disconnected', listeners.disconnected);
      controller.addEventListener('selectstart', listeners.selectstart);
      controller.addEventListener('selectend', listeners.selectend);
      controller.addEventListener('squeezestart', listeners.squeezestart);

      this.scene.add(controller);
      this.controllers.push(controller);
    }
  }

  /**
   * O evento `connected` pode chegar antes de `sessionstart` (o Three.js
   * registra o listener de fontes de entrada no início da sessão). Quando
   * isso acontece, nossos listeners ainda não existem e o controle fica sem
   * inputSource: sem raio, sem haptics e sem pegada. Este sync cobre essa
   * janela usando as fontes já ativas da sessão.
   */
  syncControllersFromSession() {
    const sources = Array.from(this.renderer.xr.getSession()?.inputSources ?? []);
    for (const controller of this.controllers ?? []) {
      if (controller.userData.connected) continue;
      // O Three.js associa a fonte de entrada i ao controle i; usar o mesmo
      // índice evita trocar as mãos quando a ordem do navegador é diferente.
      const inputSource = sources[controller.userData.index] ?? null;
      controller.userData.inputSource = inputSource;
      controller.userData.connected = Boolean(inputSource);
      controller.userData.handedness = inputSource?.handedness ?? null;
      if (controller.userData.line) controller.userData.line.visible = Boolean(inputSource);
      if (controller.userData.tip) controller.userData.tip.visible = Boolean(inputSource);
    }
  }

  clearControllers() {
    if (this.controllers) {
      for (const controller of this.controllers) {
        const listeners = controller.userData.listeners;
        if (listeners) {
          for (const [type, handler] of Object.entries(listeners)) {
            controller.removeEventListener(type, handler);
          }
          delete controller.userData.listeners;
        }
        controller.traverse((child) => {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((material) => material.dispose());
          } else {
            child.material?.dispose();
          }
        });
        this.scene.remove(controller);
      }
    }
    this.controllers = [];
    this.xrControllerActive = null;
    if (this.xrCursor) this.xrCursor.visible = false;
  }

  // ---------------------------------------------------------------- quality
  applyQuality(presetId) {
    const resolved = presetId === 'auto' ? this.detectedQuality : presetId;
    const preset = QUALITY_PRESETS[resolved] ?? QUALITY_PRESETS.medio;
    this.preset = preset;
    const ratio = Math.min(window.devicePixelRatio || 1, preset.pixelRatio);
    this.renderer.setPixelRatio(ratio);
    this.renderer.shadowMap.enabled = preset.shadows;
    if (this.lab?.key) {
      this.lab.key.castShadow = preset.shadows;
      this.lab.key.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      if (this.lab.key.shadow.map) {
        this.lab.key.shadow.map.dispose();
        this.lab.key.shadow.map = null;
      }
    }
    if (this.scene) {
      this.scene.environmentIntensity = preset.id === 'baixo' ? 0.4 : preset.id === 'alto' ? 0.62 : 0.55;
    }
    if (this.lab?.surgical) {
      this.lab.surgical.intensity = preset.id === 'baixo' ? 7 : preset.id === 'alto' ? 15 : 12;
    }
    if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  // ---------------------------------------------------------------- attempt
  startAttempt({ quality = 'auto', inputMode = 'mouse', student = '', group = '' }) {
    const resolved = quality === 'auto' ? this.detectedQuality : quality;
    this.applyQuality(resolved);
    this.downgraded = false;

    this.engine = new ScoringEngine();
    this.logs = [];
    this.attemptStitches = [];
    this.knotTensions = [];
    this.hint = '';
    this.elapsed = 0;
    this.startTime = performance.now();
    this.currentStep = null;
    this.stepIndex = -1;
    this.running = true;
    this.inputMode = inputMode;
    this.attemptMeta = {
      caseId: CASE.id,
      caseTitle: 'Sutura simples · ferida incisa em antebraço',
      inputMode,
      preset: resolved,
      student,
      group,
      startedAt: new Date().toISOString(),
    };

    this.resetVisuals();
    this.hud.group.visible = true;
    this.mainBoard.setVisible(true);
    this.cameraTween = null;
    this.camera.position.copy(DESKTOP_CAMERA.position);
    this.camTarget.copy(DESKTOP_CAMERA.target);
    this.camera.lookAt(this.camTarget);

    this.steps = createSteps(this);
    this.ui.hideOverlays();
    this.ui.setRunning(!this.renderer.xr.isPresenting);
    this.ui.setMode(inputMode);
    this.updateHud(true);
    this.ui.toast('Treinamento iniciado. Execute as 10 etapas.', 'ok');
    this.nextStep();
  }

  menu() {
    if (this.running && !window.confirm('Encerrar a tentativa atual? O progresso não será salvo.')) return;
    this.running = false;
    this.currentStep = null;
    this.stepIndex = -1;
    this.hud.group.visible = false;
    this.mainBoard.setContent(WELCOME);
    this.needle.hide();
    this.skin.setEnabled(false);
    this.tray.setEnabled(false);
    this.patient.stopTalking();
    this.ui.showStart();
    this.cameraTween = null;
    this.camera.position.copy(DESKTOP_CAMERA.position);
    this.camTarget.copy(DESKTOP_CAMERA.target);
    this.camera.lookAt(this.camTarget);
  }

  nextStep() {
    if (!this.running) return;
    this.currentStep?.exit?.();
    this.stepIndex += 1;
    if (this.stepIndex >= this.steps.length) {
      this.finishAttempt();
      return;
    }
    this.currentStep = this.steps[this.stepIndex];
    this.vrSurgery?.setPhase?.(null);
    this.needle.hide();
    this.skin.setEnabled(false);
    this.tray.setEnabled(false);
    this.mainBoard.setVisible(true);
    this.audio.step();
    this.updateHud(true);
    this.currentStep.enter();
  }

  finishAttempt() {
    if (!this.running) return;
    this.running = false;
    this.currentStep = null;
    const durationS = Math.max(1, (performance.now() - this.startTime) / 1000);
    const attempt = this.engine.finalize({
      ...this.attemptMeta,
      durationS,
      stitches: this.attemptStitches,
      logs: this.logs,
      knotTensions: this.knotTensions,
    });
    const saved = this.store.save(attempt);
    this.audio.finish();
    this.needle.hide();
    this.skin.setEnabled(false);
    this.tray.setEnabled(false);
    this.hud.group.visible = false;
    this.hud.update(this.hudState(0));
    this.ui.setRunning(false);
    this.ui.showResults(saved);
    this.logEvent('finish', `total ${saved.total} · ${saved.medal.label}`);
  }

  // ------------------------------------------------------------------- estado
  award(itemId, fraction = 1, note = '') {
    this.engine.add(itemId, fraction, note);
    this.updateHud();
  }

  penalize(itemId, fraction = 0.1, reason = '') {
    this.engine.penalize(itemId, fraction, reason);
    this.updateHud();
  }

  omit(itemId, reason = 'Não executado') {
    this.engine.omit(itemId, reason);
  }

  critical(id) {
    this.engine.critical(id);
    this.logEvent('critical', id);
    this.updateHud(true);
    this.audio.error();
  }

  setHint(text) {
    this.hint = text;
    this.updateHud(true);
  }

  toast(message, tone = 'ok', duration = 3800) {
    this.ui.toast(message, tone, duration);
    this.hint = message;
    this.updateHud();
  }

  patientSay(text) {
    this.patient.say(text);
    this.audio.click();
  }

  patientHide() {
    this.patient.stopTalking();
  }

  setBoard(content) {
    this.mainBoard.setContent(content);
  }

  logEvent(type, message) {
    this.logs.push({
      t: Math.round((performance.now() - this.startTime) / 100) / 10,
      type,
      message: String(message),
    });
    if (this.logs.length > 600) this.logs.shift();
  }

  resetVisuals() {
    this.skin.reset();
    this.tray.reset();
    this.needle.hide();
    this.showSterileField(false);
    this.showWheal(false);
    this.showBandage(false);
    this.patient.stopTalking();
    this.focusWound(false);
    this.mainBoard.onGauge = (value) => {
      this.currentStep?.gauge?.(value);
      this.updateHud(true);
    };
    this.mainBoard.gaugeDrag = false;
    this.logEvent('start', 'Nova tentativa');
  }

  showSterileField(visible) {
    this.sterileField.visible = visible;
  }

  showWheal(visible) {
    this.wheal.visible = visible;
  }

  showBandage(visible) {
    this.bandage.visible = visible;
  }

  focusWound(on) {
    if (this.renderer.xr.isPresenting) return;
    this.cameraTween = {
      t: 0,
      duration: 0.7,
      fromPos: this.camera.position.clone(),
      toPos: on ? new THREE.Vector3(0.18, 1.06, 0.52) : DESKTOP_CAMERA.position.clone(),
      fromTarget: this.camTarget.clone(),
      toTarget: on ? new THREE.Vector3(0.03, 0.82, PAD.z) : DESKTOP_CAMERA.target.clone(),
    };
  }

  hudState() {
    return {
      step: Math.min(10, this.stepIndex + 1),
      stepTitle: this.currentStep?.title ?? (this.running ? 'Encerrando' : 'Menu'),
      score: this.engine.total,
      max: 1000,
      time: this.elapsed,
      criticals: this.engine.criticals.length,
      hint: this.hint,
    };
  }

  updateHud(force = false) {
    if (!this.hud?.group.visible && !force) return;
    this.hud.group.visible = this.hud.group.visible || force;
    this.hud.update(this.hudState());
  }

  // ------------------------------------------------------------------- input
  pointerRay(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  pick() {
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    for (const hit of hits) {
      const handler = hit.object.userData.handler;
      if (handler) return { ...hit, handler };
    }
    return null;
  }

  boardUvFromRay(board) {
    const point = new THREE.Vector3();
    const plane = new THREE.Plane();
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(board.mesh.getWorldQuaternion(new THREE.Quaternion()));
    plane.setFromNormalAndCoplanarPoint(normal, board.mesh.getWorldPosition(new THREE.Vector3()));
    if (!this.raycaster.ray.intersectPlane(plane, point)) return null;
    const local = board.mesh.worldToLocal(point.clone());
    return { x: local.x / board.width + 0.5, y: local.y / board.height + 0.5 };
  }

  onPointerDown(event) {
    if (event.button !== 0) return;
    if (this.renderer.xr.isPresenting) return;
    this.audio.ensure();
    this.pointerRay(event.clientX, event.clientY);
    const hit = this.pick();
    this.activePointer = hit ?? null;
    if (hit?.handler?.onDown) hit.handler.onDown(hit);
    if (hit) {
      this.canvas.setPointerCapture?.(event.pointerId);
      this.audio.click();
    }
  }

  onPointerMove(event) {
    if (this.renderer.xr.isPresenting) return;
    this.pointerRay(event.clientX, event.clientY);

    const activeBoard =
      this.activePointer?.handler instanceof Board ? this.activePointer.handler : null;
    if (activeBoard?.gaugeDrag) {
      const uv = this.boardUvFromRay(activeBoard);
      if (uv) activeBoard.pointerMove({ uv });
      return;
    }

    const hit = this.pick();
    if (hit?.handler?.onMove) hit.handler.onMove(hit);

    // Cursor 3D sobre pele/bandeja
    if (hit && (hit.handler === this.skin || hit.handler === this.tray) && hit.point) {
      const normal = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
        : new THREE.Vector3(0, 1, 0);
      this.cursor.position.copy(hit.point).addScaledVector(normal, 0.0012);
      this.cursor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      this.cursor.visible = true;
      this.canvas.style.cursor = 'crosshair';
    } else {
      this.cursor.visible = false;
      this.canvas.style.cursor = hit ? 'pointer' : 'default';
    }
  }

  onPointerUp(event) {
    if (this.renderer.xr.isPresenting) return;
    this.pointerRay(event.clientX, event.clientY);
    const hit = this.pick();
    const active = this.activePointer;
    if (active?.handler?.onUp) active.handler.onUp(hit);
    this.activePointer = null;
  }

  setupControllerRay(controller) {
    const rotation = new THREE.Matrix4().extractRotation(controller.matrixWorld);
    this.raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(rotation);
  }

  onControllerDown(controller) {
    this.audio.ensure();
    this.xrControllerActive = null;
    this.setupControllerRay(controller);
    const hit = this.pick();
    // Ao apontar para o painel, o gatilho é sempre clique. Sobre a cena, ele
    // confirma o gesto cirúrgico quando há instrumento e fase compatíveis.
    if (!(hit?.handler instanceof Board) && this.vrSurgery?.onSelectStart(controller)) return;
    this.xrControllerActive = { controller, handler: hit?.handler ?? null };
    if (hit?.handler?.onDown) hit.handler.onDown(hit);
    if (hit) this.audio.click();
  }

  onControllerUp(controller) {
    this.vrSurgery?.onSelectEnd(controller);
    this.setupControllerRay(controller);
    const hit = this.pick();
    this.xrControllerActive?.handler?.onUp?.(hit);
    this.xrControllerActive = null;
  }

  /** Mostra onde o raio do Touch Plus vai clicar. */
  updateXRHover() {
    if (!this.renderer.xr.isPresenting || !this.xrCursor) return;
    const controller =
      this.controllers?.find((item) => item.userData.connected) ?? this.controllers?.[0];
    if (!controller || !controller.userData.connected) {
      this.xrCursor.visible = false;
      return;
    }
    this.setupControllerRay(controller);
    const hit = this.pick();
    // O painel tem prioridade: mesmo segurando a agulha, o ponto do raio mostra
    // onde o gatilho vai clicar.
    if (!(hit?.handler instanceof Board) && this.vrSurgery?.active && this.vrSurgery.isHoldingKind('holder')) return;
    if (!hit?.point) {
      this.xrCursor.visible = false;
      return;
    }
    this.xrCursor.position.copy(hit.point);
    this.xrCursor.material.color.setHex(hit.handler instanceof Board ? 0x0b7a70 : 0x2568a8);
    this.xrCursor.visible = true;
  }

  updateXRInput() {
    if (!this.xrControllerActive) return;
    const { controller } = this.xrControllerActive;
    this.setupControllerRay(controller);
    const hit = this.pick();
    if (hit?.handler?.onMove) hit.handler.onMove(hit);
    const board = this.xrControllerActive.handler;
    if (board instanceof Board && board.gaugeDrag) {
      const uv = this.boardUvFromRay(board);
      if (uv) board.pointerMove({ uv });
    }
  }

  // -------------------------------------------------------------------- loop
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const now = performance.now();

    if (this.running) {
      this.elapsed = (now - this.startTime) / 1000;
      this.hudTime += dt;
      if (this.hudTime > 0.2) {
        this.hudTime = 0;
        this.updateHud();
      }
    }

    this.skin.update(dt);
    this.needle.update(dt);
    this.tray.update(dt, this.camera);
    this.patient.update(dt, this.camera);
    this.mainBoard.update();
    this.currentStep?.update?.(dt);
    this.vrSurgery?.update(dt, now / 1000);

    if (this.cameraTween) {
      const tween = this.cameraTween;
      tween.t += dt / tween.duration;
      const t = Math.min(1, tween.t);
      const eased = t * t * (3 - 2 * t);
      this.camera.position.lerpVectors(tween.fromPos, tween.toPos, eased);
      this.camTarget.lerpVectors(tween.fromTarget, tween.toTarget, eased);
      this.camera.lookAt(this.camTarget);
      if (t >= 1) this.cameraTween = null;
    }

    this.updateXRHover();
    this.updateXRInput();
    this.monitorPerformance(dt);
    this.renderer.render(this.scene, this.camera);
  }

  monitorPerformance(dt) {
    if (this.renderer.xr.isPresenting || this.downgraded) return;
    this.fpsTime += dt;
    this.fpsFrames += 1;
    if (this.fpsTime < 3) return;
    const fps = this.fpsFrames / this.fpsTime;
    this.fpsTime = 0;
    this.fpsFrames = 0;
    if (fps < 32 && this.preset?.id !== 'baixo') {
      this.downgraded = true;
      this.applyQuality('baixo');
      this.ui.toast('Desempenho ajustado automaticamente para qualidade baixa.', 'warn', 5000);
    }
  }
}
