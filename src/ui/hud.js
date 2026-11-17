import * as THREE from 'three';
import { formatDuration } from '../core/scoring.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

/** Painel de status (etapa, pontuação, tempo e erros críticos). */
export class Hud {
  constructor({ width = 0.46, height = 0.17, resolution = [960, 355] } = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = resolution[0];
    this.canvas.height = resolution[1];
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;

    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        // HUD 3D: desenha por cima da cena, igual ao painel principal.
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.mesh.renderOrder = 28;
    this.group = new THREE.Group();
    this.group.add(this.mesh);
    this.state = null;
    this.draw();
  }

  update(state) {
    this.state = state;
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const s = this.state;

    ctx.clearRect(0, 0, W, H);
    ctx.beginPath();
    ctx.roundRect(2, 2, W - 4, H - 4, 26);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(176, 201, 214, 0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (!s) return;

    const accent = s.criticals > 0 ? '#b83b3b' : '#0b7a70';

    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 8, H);

    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = accent;
    ctx.fillText(`ETAPA ${String(s.step).padStart(2, '0')}/10`, 34, 48);

    ctx.font = `800 30px ${FONT}`;
    ctx.fillStyle = '#16324a';
    ctx.fillText(s.stepTitle ?? '', 34, 86, W - 250);

    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = '#567184';
    ctx.fillText('PONTUAÇÃO', 34, 128);

    ctx.font = `900 56px ${FONT}`;
    ctx.fillStyle = '#16324a';
    const scoreText = String(s.score ?? 0);
    ctx.fillText(scoreText, 34, 182);
    const scoreW = ctx.measureText(scoreText).width;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillStyle = '#567184';
    ctx.fillText(`/ ${s.max ?? 1000}`, 34 + scoreW + 10, 180);

    // Tempo (direita)
    ctx.textAlign = 'right';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = '#567184';
    ctx.fillText('TEMPO', W - 34, 48);
    ctx.font = `800 40px ${FONT}`;
    ctx.fillStyle = '#16324a';
    ctx.fillText(formatDuration(s.time ?? 0), W - 34, 88);

    ctx.font = `700 24px ${FONT}`;
    ctx.fillStyle = s.criticals > 0 ? '#b83b3b' : '#567184';
    ctx.fillText(`Críticos: ${s.criticals ?? 0}`, W - 34, 130);
    ctx.textAlign = 'left';

    // Barra de progresso das etapas
    const barX = 34;
    const barY = H - 76;
    const barW = W - 68;
    const gap = 8;
    const segW = (barW - gap * 9) / 10;
    for (let i = 0; i < 10; i += 1) {
      ctx.beginPath();
      ctx.roundRect(barX + i * (segW + gap), barY, segW, 12, 6);
      const done = i + 1 < s.step;
      const current = i + 1 === s.step;
      ctx.fillStyle = current ? accent : done ? 'rgba(11, 122, 112, 0.4)' : '#dce8ee';
      ctx.fill();
    }

    ctx.font = `500 17px ${FONT}`;
    ctx.fillStyle = '#567184';
    ctx.fillText(s.hint ?? '', barX, H - 30, barW);

    this.texture.needsUpdate = true;
  }
}
