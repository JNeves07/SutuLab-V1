import * as THREE from 'three';
import { InstrumentTool } from './tools.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function pulse(inputSource, intensity, duration) {
  const gamepad = inputSource?.gamepad;
  if (!gamepad) return;
  const actuator = gamepad.hapticActuators?.[0];
  if (actuator?.pulse) {
    try {
      actuator.pulse(intensity, duration);
      return;
    } catch {
      // Alguns runtimes exigemGesture; cai para a API legada abaixo.
    }
  }
  const vibration = gamepad.vibrationActuator;
  if (vibration?.playEffect) {
    try {
      vibration.playEffect('dual-rumble', {
        duration,
        strongMagnitude: intensity,
        weakMagnitude: intensity * 0.6,
      });
    } catch {
      // Haptics são opcionais; a interação continua sem eles.
    }
  }
}

/**
 * Camada de cirurgia 6DOF para WebXR.
 *
 * Não altera a pontuação: converte gestos físicos dos controles nos mesmos
 * números que o fluxo desktop já enviava (posição, ângulo, profundidade,
 * tensão). Em desktop nada é ativado.
 */
export class VRSurgery {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.tools = new Map();
    this.held = new Map();
    this.guide = null;
    this.phase = null;
    this.angle = 70;
    this.depth = 3;
    this.tension = 0.6;
    this.lastTime = 0;
    this.lastTip = new THREE.Vector3();
    this.lastTipValid = false;
    this.tremor = 0;
    this.tremorSamples = 0;
    this.velocity = 0;
    this.anchorTime = 0;
    this.tipWorld = new THREE.Vector3();
    this.axisWorld = new THREE.Vector3();
    this.localPoint = new THREE.Vector3();
    this.measurement = null;
    this.metrics = [];
    this.knotPullRef = null;
  }

  setPhase(phase) {
    this.phase = phase;
  }

  setActive(active) {
    if (this.active === active) return;
    this.active = active;
    this.phase = null;
    this.guide = null;
    this.measurement = null;
    this.knotPullRef = null;
    if (!active) {
      this.releaseAll();
      for (const tool of this.tools.values()) tool.dispose();
      this.tools.clear();
      if (this.app.tray?.group) this.app.tray.group.visible = true;
      if (this.app.xrCursor) this.app.xrCursor.visible = false;
    }
  }

  ensureTools() {
    if (!this.active) return;
    for (const controller of this.app.controllers ?? []) {
      const index = controller.userData.index;
      if (this.tools.has(index)) continue;
      // O Three.js numera os controles pela ordem das fontes de entrada, que
      // não é garantidamente direita/esquerda. Usa-se o handedness real para
      // manter a pinça na esquerda e o porta-agulhas na direita.
      const handedness = controller.userData.handedness ?? (index === 1 ? 'left' : 'right');
      const tool = new InstrumentTool(handedness === 'left' ? 'forceps' : 'holder');
      controller.add(tool.group);
      tool.group.visible = false;
      this.tools.set(index, tool);
    }
  }

  /** Corrige a ferramenta de uma mão quando o handedness chega depois. */
  refreshToolFor(controller) {
    if (!this.active) return;
    const index = controller.userData.index;
    const tool = this.tools.get(index);
    if (!tool) return;
    const expected = controller.userData.handedness === 'left' ? 'forceps' : 'holder';
    if (tool.kind === expected) return;
    this.held.delete(index);
    tool.dispose();
    this.tools.delete(index);
    if (this.held.size === 0 && this.app.tray?.group) this.app.tray.group.visible = true;
    this.ensureTools();
  }

  isHolding(index) {
    return this.held.has(index);
  }

  isHoldingKind(kind) {
    for (const index of this.held.values()) {
      if (this.tools.get(index)?.kind === kind) return true;
    }
    return false;
  }

  toggleTool(controller) {
    if (!this.active) return false;
    this.ensureTools();
    const index = controller.userData.index;
    const tool = this.tools.get(index);
    if (!tool) return false;

    if (this.held.has(index)) {
      this.held.delete(index);
      tool.group.visible = false;
      this.app.tray.group.visible = this.held.size === 0;
      pulse(controller.userData.inputSource, 0.25, 45);
      return true;
    }

    // O Touch Plus não tem anel de rastreamento: o grip fica um pouco atrás do
    // raio, então a área de pegada precisa ser generosa no Quest 3S.
    if (!this.isNearTray(controller)) {
      this.app.toast('Aproxime o controle da bandeja para pegar o instrumento.', 'warn');
      return true;
    }

    // Cada instrumento tem uma mão designada; trocar de mão não cria duplicatas.
    for (const [otherIndex, otherKind] of this.held) {
      if (otherKind === tool.kind) {
        const otherTool = this.tools.get(otherIndex);
        if (otherTool) otherTool.group.visible = false;
        this.held.delete(otherIndex);
      }
    }
    this.held.set(index, tool.kind);
    tool.group.visible = true;
    this.app.tray.group.visible = this.held.size === 0;
    this.resetTracking();
    pulse(controller.userData.inputSource, 0.55, 70);
    return true;
  }

  releaseAll() {
    for (const index of [...this.held.keys()]) {
      const tool = this.tools.get(index);
      if (tool) tool.group.visible = false;
      this.held.delete(index);
    }
  }

  isNearTray(controller) {
    if (!this.app.tray?.group) return false;
    const trayPos = this.app.tray.group.getWorldPosition(new THREE.Vector3());
    const hand = controller.getWorldPosition(new THREE.Vector3());
    return hand.distanceTo(trayPos) < 0.65;
  }

  resetTracking() {
    this.lastTipValid = false;
    this.tremor = 0;
    this.tremorSamples = 0;
    this.velocity = 0;
  }

  get controllerHolder() {
    for (const [index, kind] of this.held) {
      if (kind === 'holder') return this.app.controllers?.[index] ?? null;
    }
    return null;
  }

  get controllerForceps() {
    for (const [index, kind] of this.held) {
      if (kind === 'forceps') return this.app.controllers?.[index] ?? null;
    }
    return null;
  }

  toolFor(controller) {
    const kind = this.held.get(controller.userData.index);
    return kind ? this.tools.get(controller.userData.index) ?? null : null;
  }

  /**
   * Chamado no selectstart, antes do ray-click. Só consume o gatilho quando
   * existe um gesto cirúrgico válido para confirmar; fora disso o clique por
   * raio no painel continua funcionando normalmente.
   */
  onSelectStart(controller) {
    this.ensureTools();
    if (!this.active) return false;
    const step = this.app.currentStep;
    if (!step) return false;
    const heldKind = this.held.get(controller.userData.index);
    if (!heldKind) return false;

    if (step.id === 'execucao') {
      if (step.phase === 'entry' && heldKind === 'holder') return this.confirmEntry(controller);
      if (step.phase === 'depth' && heldKind === 'holder') return this.confirmDepth(controller);
      if (step.phase === 'exit' && heldKind === 'holder') return this.confirmExit(controller);
      if (step.phase === 'angle' && heldKind === 'forceps') return this.confirmAngle(controller);
      return false;
    }

    if (step.id === 'nos' && step.phase === 'run' && heldKind === 'forceps') {
      return this.confirmKnot(controller);
    }
    return false;
  }

  onSelectEnd(controller) {
    if (!this.active) return;
    this.anchorTime = 0;
  }

  readTip(controller, now) {
    const tool = this.toolFor(controller);
    if (!tool) return null;
    tool.worldTip(this.tipWorld);
    tool.worldAxis(this.axisWorld);

    if (this.lastTipValid) {
      const movement = this.tipWorld.distanceTo(this.lastTip);
      const dt = Math.max(0.001, now - this.lastTime);
      this.velocity = movement / dt;
      if (movement < 0.012) {
        this.tremor += movement;
        this.tremorSamples += 1;
      }
    }
    this.lastTip.copy(this.tipWorld);
    this.lastTipValid = true;
    this.lastTime = now;

    const skin = this.app.skin;
    if (!skin?.group) return null;
    this.localPoint.copy(this.tipWorld);
    skin.group.worldToLocal(this.localPoint);
    const measurement = skin.measure(this.localPoint.clone());
    this.measurement = measurement;
    return measurement;
  }

  confirmEntry(controller) {
    const measurement = this.readTip(controller, performance.now() / 1000);
    if (!measurement) return true;
    if (measurement.side !== 'entry' || !measurement.inBounds) {
      this.app.toast('Aproxime a ponta da agulha do lado de entrada da ferida.', 'warn');
      pulse(controller.userData.inputSource, 0.2, 60);
      return true;
    }
    this.measurement = measurement;
    this.app.currentStep.onSkin(measurement);
    this.phase = 'entry';
    this.anchorTime = performance.now() / 1000;
    pulse(controller.userData.inputSource, 0.75, 80);
    return true;
  }

  confirmAngle(controller) {
    if (this.app.currentStep?.phase !== 'angle') return true;
    const tool = this.toolFor(controller);
    if (!tool) return true;
    tool.worldAxis(this.axisWorld);
    // 0° = agulha paralela à pele; 90° = perpendicular (eixo apontando para baixo).
    const angle = Math.asin(clamp(Math.abs(this.axisWorld.y), 0, 1)) * (180 / Math.PI);
    const rounded = clamp(Math.round(angle), 20, 110);
    this.angle = rounded;
    this.app.currentStep.angle = rounded;
    this.app.board.gaugeValue = rounded;
    const gauge = this.app.board.content?.gauge;
    if (gauge) {
      gauge.value = rounded;
      this.app.board.draw();
    }
    this.app.currentStep.action('angle-ok');
    this.phase = 'angle';
    pulse(controller.userData.inputSource, 0.7, 90);
    return true;
  }

  confirmDepth(controller) {
    if (this.app.currentStep?.phase !== 'depth') return true;
    const entry = this.app.currentStep.entry;
    if (!entry) return true;
    const target = this.app.skin.guideWorld(this.app.currentStep.index, 'entry');
    const tip = this.toolFor(controller)?.worldTip(this.tipWorld) ?? controller.getWorldPosition(new THREE.Vector3());
    const horizontal = Math.hypot(tip.x - target.x, tip.z - target.z);
    if (horizontal > 0.018) {
      this.app.toast('Mantenha a ponta sobre o ponto de entrada antes de medir a profundidade.', 'warn');
      return true;
    }
    const depth = clamp(Math.round((entry.y - tip.y) * 1000 * 2) / 2, 0, 12);
    this.depth = depth;
    this.app.currentStep.depth = depth;
    this.app.board.gaugeValue = depth;
    const gauge = this.app.board.content?.gauge;
    if (gauge) {
      gauge.value = depth;
      this.app.board.draw();
    }
    this.app.currentStep.action('depth-ok');
    this.phase = 'depth';
    pulse(controller.userData.inputSource, 0.7, 90);
    return true;
  }

  confirmExit(controller) {
    const measurement = this.readTip(controller, performance.now() / 1000);
    if (!measurement) return true;
    if (measurement.side !== 'exit' || !measurement.inBounds) {
      this.app.toast('Leve a ponta da agulha ao lado de saída, simétrico à entrada.', 'warn');
      pulse(controller.userData.inputSource, 0.2, 60);
      return true;
    }
    this.app.currentStep.onSkin(measurement);
    this.phase = 'exit';
    this.recordMetrics();
    pulse(controller.userData.inputSource, 0.85, 120);
    return true;
  }

  confirmKnot(controller) {
    if (this.app.currentStep?.phase !== 'run') return true;
    const tension = this.tension;
    this.app.currentStep.action('no');
    this.phase = 'knot';
    this.knotPullRef = null;
    pulse(controller.userData.inputSource, 0.8, 100);
    return true;
  }

  /** Atualiza a interface e o cursor enquanto segura um instrumento. */
  update(dt, nowSeconds) {
    if (!this.active) return;
    this.ensureTools();
    const step = this.app.currentStep;

    for (const controller of this.app.controllers ?? []) {
      if (!controller?.userData.connected) continue;
      const tool = this.toolFor(controller);
      if (tool) {
        const measurement = this.readTip(controller, nowSeconds);
        this.updateHover(measurement, tool);
        if (step?.id === 'nos' && step.phase === 'run') this.updateKnotPull(controller);
      } else if (controller.userData.line) {
        controller.userData.line.visible = true;
        if (controller.userData.tip) controller.userData.tip.visible = true;
      }
    }
  }

  updateHover(measurement, tool) {
    const cursor = this.app.xrCursor;
    if (!cursor) return;
    if (!measurement?.inBounds) {
      cursor.visible = false;
      return;
    }
    tool.worldTip(cursor.position);
    cursor.material.color.setHex(
      measurement.side === 'entry' ? 0x2f9e5f : 0x2568a8
    );
    cursor.visible = true;
  }

  updateKnotPull(controller) {
    const tool = this.toolFor(controller);
    if (!tool) return;
    tool.worldTip(this.tipWorld);
    const skinOrigin = this.app.skin.group.getWorldPosition(new THREE.Vector3());
    const distance = this.tipWorld.distanceTo(skinOrigin);
    if (this.knotPullRef === null) {
      this.knotPullRef = distance;
      return;
    }
    const pull = clamp(distance - this.knotPullRef, -0.04, 0.12);
    const tension = clamp(0.55 + pull * 1.7, 0, 1);
    this.tension = tension;
    this.app.board.gaugeValue = tension;
    const gauge = this.app.board.content?.gauge;
    if (gauge) {
      gauge.value = tension;
      this.app.board.draw();
    }
  }

  recordMetrics() {
    if (this.tremorSamples === 0) return;
    const metric = {
      tremorMm: Number((this.tremor / this.tremorSamples * 1000).toFixed(3)),
      peakVelocityMmS: Number((this.velocity * 1000).toFixed(1)),
      samples: this.tremorSamples,
    };
    this.metrics.push(metric);
    this.app.logEvent('vr_stability', JSON.stringify(metric));
    this.resetTracking();
  }

  dispose() {
    this.releaseAll();
    for (const tool of this.tools.values()) tool.dispose();
    this.tools.clear();
    this.active = false;
  }
}
