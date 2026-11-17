import * as THREE from 'three';

/**
 * Painel 3D interativo.
 *
 * Toda a interface do simulador (instruções, escolhas, checklists, gauges) é
 * desenhada em canvas e aplicada como textura em um plano 3D. Isso permite a
 * mesma experiência no desktop, na mesa digitalizadora e no VR: o usuário
 * aponta o raio (mouse, caneta ou controle) e "clica" no mundo.
 */

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
const CX = 1024;
const CY = 660;

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export class Board {
  constructor({
    width = 0.66,
    height = 0.43,
    canvasWidth = CX,
    canvasHeight = CY,
    doubleSided = false,
  } = {}) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = canvasWidth;
    this.canvas.height = canvasHeight;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;

    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      // A interface é um HUD 3D: nunca pode ser ocluída por objetos da cena
      // (o recipiente de perfurocortantes, por exemplo, ficava na frente das
      // alternativas). depthTest desligado + renderOrder alto resolvem isso
      // tanto no desktop quanto no WebXR, sem depender da posição do objeto.
      depthTest: false,
      depthWrite: false,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      toneMapped: false,
    });

    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.material);
    this.mesh.renderOrder = 30;
    this.mesh.userData.handler = this;
    this.mesh.name = 'board';

    this.content = { title: '', body: [] };
    this.hitAreas = [];
    this.hoverId = null;
    this.pressed = null;
    this.hold = null;
    this.gaugeDrag = false;
    this.onAction = null;
    this.onGauge = null;
    this.gaugeValue = null;
    this.visible = true;

    this.group = new THREE.Group();
    this.group.add(this.mesh);
    this.draw();
  }

  setContent(content) {
    this.content = content ?? { title: '', body: [] };
    if (content?.gauge) {
      this.gaugeValue = content.gauge.value ?? content.gauge.min ?? 0;
    }
    this.draw();
  }

  setVisible(visible) {
    this.visible = visible;
    this.group.visible = visible;
  }

  // Adaptadores usados pelo app: mouse, caneta e controle VR chegam como
  // interseções de raio; o Board traduz para sua própria lógica de ponteiro.
  onDown(hit) {
    return this.pointerDown(hit);
  }

  onMove(hit) {
    return this.pointerMove(hit);
  }

  onUp(hit) {
    return this.pointerUp(hit);
  }

  /** uv -> pixels do canvas */
  uvToPx(uv) {
    return { x: uv.x * this.canvas.width, y: (1 - uv.y) * this.canvas.height };
  }

  hitTest(uv) {
    const { x, y } = this.uvToPx(uv);
    for (let i = this.hitAreas.length - 1; i >= 0; i -= 1) {
      const area = this.hitAreas[i];
      const r = area.rect;
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return area;
    }
    return null;
  }

  // ------------------------------------------------------------------ input
  pointerDown(hit) {
    if (!this.visible) return false;
    const area = this.hitTest(hit.uv);
    this.pressed = area;
    if (!area) return false;

    if (area.type === 'gauge') {
      this.gaugeDrag = true;
      this.applyGauge(area, hit.uv, true);
      return true;
    }
    if (area.type === 'item' || area.type === 'button') {
      if (area.disabled) return false;
      const holdMs = area.hold ?? 0;
      if (holdMs > 0) {
        this.hold = { area, started: performance.now(), duration: holdMs };
        this.draw();
      } else {
        this.draw();
      }
      return true;
    }
    return false;
  }

  pointerMove(hit) {
    if (!this.visible) return;
    if (this.gaugeDrag) {
      const gauge = this.hitAreas.find((a) => a.type === 'gauge');
      if (gauge) this.applyGauge(gauge, hit.uv, false);
      return;
    }
    const area = hit ? this.hitTest(hit.uv) : null;
    const id = area?.id ?? null;
    if (id !== this.hoverId) {
      this.hoverId = id;
      this.canvas.style.cursor = area ? 'pointer' : 'default';
      this.draw();
    }
  }

  pointerUp(hit) {
    if (!this.visible) return;
    if (this.gaugeDrag) {
      this.gaugeDrag = false;
      this.draw();
      return;
    }
    const pressed = this.pressed;
    this.pressed = null;
    const hold = this.hold;
    this.hold = null;

    if (hold) {
      const elapsed = performance.now() - hold.started;
      if (elapsed >= hold.duration) {
        this.emit(hold.area);
      } else {
        this.emit({ ...hold.area, id: `${hold.area.id}:cancel`, type: 'cancel' });
        this.draw();
      }
      return;
    }

    if (!pressed || !hit) {
      this.draw();
      return;
    }
    const area = this.hitTest(hit.uv);
    if (area && area.id === pressed.id) this.emit(area);
    else this.draw();
  }

  emit(area) {
    if (area.disabled || area.type === 'gauge') return;
    this.onAction?.(area.id, area);
  }

  applyGauge(area, uv, isDown) {
    const value = Math.min(area.max, Math.max(area.min, area.min + ((uv.x * this.canvas.width) - area.rect.x) / area.rect.w * (area.max - area.min)));
    const snapped = Math.round(value / (area.step ?? 1)) * (area.step ?? 1);
    this.gaugeValue = snapped;
    if (this.content.gauge) this.content.gauge.value = snapped;
    this.onGauge?.(snapped, area.id, isDown);
    this.draw();
  }

  // ----------------------------------------------------------------- render
  draw() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const c = this.content ?? {};
    this.hitAreas = [];

    ctx.clearRect(0, 0, W, H);

    // Fundo
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, 'rgba(255, 255, 255, 0.97)');
    bg.addColorStop(1, 'rgba(240, 248, 251, 0.98)');
    roundRect(ctx, 2, 2, W - 4, H - 4, 26);
    ctx.fillStyle = bg;
    ctx.fill();

    const accent = c.tone === 'danger' ? '#b83b3b' : c.tone === 'success' ? '#0b7a70' : c.tone === 'warn' ? '#a86a12' : '#0b7a70';
    roundRect(ctx, 2.5, 2.5, W - 5, H - 5, 26);
    ctx.strokeStyle = 'rgba(176, 201, 214, 0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = accent;
    roundRect(ctx, 0, 0, 10, H, 5);
    ctx.fill();

    const pad = 46;
    let y = 62;

    // Layout: reserva o rodapé (nota + botões) antes de desenhar o conteúdo.
    const buttons = c.buttons ?? [];
    const bh = 74;
    const gap = 14;
    const perRow = buttons.length > 2 ? 2 : Math.max(1, buttons.length);
    const buttonRows = Math.ceil(buttons.length / perRow);
    const totalW = W - pad * 2;
    const bw = buttons.length ? (totalW - gap * (perRow - 1)) / perRow : totalW;
    const buttonBlock = buttonRows ? buttonRows * bh + (buttonRows - 1) * gap : 0;
    const buttonTop = H - pad - buttonBlock;

    const noteLines = c.note
      ? wrapLines(ctx, c.note, W - pad * 2).slice(0, 2)
      : [];
    const noteLineH = 22;
    const noteBottom = buttons.length ? buttonTop - 16 : H - pad;
    const noteStart = noteBottom - noteLines.length * noteLineH;
    const contentBottom = noteLines.length ? noteStart - 14 : noteBottom - 4;

    // Kicker
    if (c.kicker) {
      ctx.font = `700 19px ${FONT}`;
      ctx.fillStyle = accent;
      ctx.letterSpacing = '2px';
      ctx.fillText(String(c.kicker).toUpperCase(), pad, y);
      ctx.letterSpacing = '0px';
      y += 40;
    }

    // Título
    ctx.font = `800 42px ${FONT}`;
    ctx.fillStyle = '#16324a';
    const titleLines = wrapLines(ctx, c.title ?? '', W - pad * 2);
    titleLines.slice(0, 2).forEach((line) => {
      ctx.fillText(line, pad, y + 34);
      y += 48;
    });
    if (titleLines.length > 2) y += 4;

    // Divisor
    ctx.strokeStyle = 'rgba(176, 201, 214, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(W - pad, y);
    ctx.stroke();
    y += 34;

    // Bloco grande (métrica)
    if (c.big) {
      ctx.font = `900 66px ${FONT}`;
      ctx.fillStyle = accent;
      ctx.fillText(String(c.big.value), pad, y + 54);
      const w = ctx.measureText(String(c.big.value)).width;
      if (c.big.unit) {
        ctx.font = `600 26px ${FONT}`;
        ctx.fillStyle = '#567184';
        ctx.fillText(String(c.big.unit), pad + w + 10, y + 48);
      }
      if (c.big.label) {
        ctx.font = `500 21px ${FONT}`;
        ctx.fillStyle = '#567184';
        ctx.fillText(String(c.big.label), pad, y + 88);
      }
      y += 108;
    }

    // Corpo
    if (c.body?.length) {
      ctx.font = `500 23px ${FONT}`;
      ctx.fillStyle = '#345268';
      const maxWidth = W - pad * 2;
      for (const paragraph of c.body) {
        const lines = wrapLines(ctx, paragraph, maxWidth);
        for (const line of lines) {
          if (y > contentBottom - 18) break;
          ctx.fillText(line, pad, y);
          y += 32;
        }
        y += 6;
      }
      y += 8;
    }

    // Barra de progresso
    if (c.progress) {
      const pct = Math.min(1, Math.max(0, c.progress.value ?? 0));
      y += 6;
      ctx.font = `600 19px ${FONT}`;
      ctx.fillStyle = '#567184';
      ctx.fillText(c.progress.label ?? 'Progresso', pad, y + 4);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#16324a';
      ctx.fillText(`${Math.round(pct * 100)}%`, W - pad, y + 4);
      ctx.textAlign = 'left';
      y += 16;
      roundRect(ctx, pad, y, W - pad * 2, 13, 99);
      ctx.fillStyle = '#dce8ee';
      ctx.fill();
      roundRect(ctx, pad, y, Math.max(2, (W - pad * 2) * pct), 13, 99);
      ctx.fillStyle = accent;
      ctx.fill();
      y += 40;
    }

    // Itens (checklist / opções)
    const items = c.items ?? [];
    if (items.length) {
      const twoCols = items.length > 6;
      const rows = twoCols ? Math.ceil(items.length / 2) : items.length;
      const gaugeReserve = c.gauge ? 88 : 0;
      const available = Math.max(80, contentBottom - y - gaugeReserve - 6);
      const rowH = Math.max(34, Math.min(rows > 4 ? 52 : 62, available / rows));
      const itemFont = Math.max(15, Math.min(23, Math.round(rowH * 0.39)));
      const colGap = 14;
      const colW = twoCols ? (W - pad * 2 - colGap) / 2 : W - pad * 2;
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        const col = twoCols ? index % 2 : 0;
        const row = twoCols ? Math.floor(index / 2) : index;
        const rect = {
          x: pad + col * (colW + colGap),
          y: y - 8 + row * rowH,
          w: colW,
          h: rowH - 8,
        };
        const hovered = this.hoverId === item.id && !item.disabled;
        roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
        ctx.fillStyle = item.done
          ? 'rgba(15, 138, 126, 0.12)'
          : hovered
            ? 'rgba(47, 127, 193, 0.12)'
            : 'rgba(244, 249, 251, 0.95)';
        ctx.fill();
        ctx.strokeStyle = item.done
          ? 'rgba(11, 122, 112, 0.55)'
          : item.critical
            ? 'rgba(184, 59, 59, 0.5)'
            : hovered
              ? 'rgba(47, 127, 193, 0.55)'
              : 'rgba(186, 207, 218, 0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const bx = rect.x + 16;
        const by = rect.y + rect.h / 2 - 11;
        roundRect(ctx, bx, by, 22, 22, 6);
        ctx.strokeStyle = item.done ? '#0b7a70' : '#8ba4b4';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (item.done) {
          ctx.beginPath();
          ctx.moveTo(bx + 5, by + 11);
          ctx.lineTo(bx + 10, by + 16);
          ctx.lineTo(bx + 17, by + 6);
          ctx.strokeStyle = '#0b7a70';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        ctx.font = `600 ${itemFont}px ${FONT}`;
        ctx.fillStyle = item.done ? '#567184' : '#1e3a50';
        ctx.fillText(item.label, rect.x + 54, rect.y + rect.h / 2 + 8, rect.w - 70);

        if (item.hint && !twoCols) {
          ctx.font = `500 17px ${FONT}`;
          ctx.fillStyle = '#567184';
          ctx.textAlign = 'right';
          ctx.fillText(item.hint, rect.x + rect.w - 16, rect.y + rect.h / 2 + 6);
          ctx.textAlign = 'left';
        }

        if (!item.disabled) {
          this.hitAreas.push({ type: 'item', id: item.id, rect, disabled: item.disabled });
        }
      }
      y += rows * rowH + 6;
    }

    // Gauge
    if (c.gauge) {
      const g = c.gauge;
      const value = this.gaugeValue ?? g.value ?? g.min;
      const rect = { x: pad, y: y + 10, w: W - pad * 2, h: 44 };
      ctx.font = `600 20px ${FONT}`;
      ctx.fillStyle = '#567184';
      ctx.fillText(g.label ?? 'Ajuste', pad, y);
      ctx.textAlign = 'right';
      ctx.font = `700 22px ${FONT}`;
      ctx.fillStyle = accent;
      ctx.fillText(g.format ? g.format(value) : `${value}${g.unit ?? ''}`, W - pad, y);
      ctx.textAlign = 'left';

      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fillStyle = '#dce8ee';
      ctx.fill();

      if (g.ideal) {
        const a = (g.ideal[0] - g.min) / (g.max - g.min);
        const b = (g.ideal[1] - g.min) / (g.max - g.min);
        ctx.fillStyle = 'rgba(15, 138, 126, 0.2)';
        ctx.fillRect(rect.x + rect.w * a, rect.y, rect.w * (b - a), rect.h);
      }

      const p = (value - g.min) / (g.max - g.min);
      roundRect(ctx, rect.x + 4, rect.y + 8, rect.w - 8, 28, 8);
      ctx.fillStyle = 'rgba(47, 127, 193, 0.12)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rect.x + rect.w * p, rect.y + rect.h / 2, 20, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      this.hitAreas.push({ type: 'gauge', id: g.id ?? 'gauge', rect, min: g.min, max: g.max, step: g.step ?? 1 });
      y += 88;
    }

    // Rodapé / nota
    if (noteLines.length) {
      ctx.font = `500 18px ${FONT}`;
      ctx.fillStyle = c.tone === 'danger' ? '#9d2f2f' : '#5b7386';
      noteLines.forEach((line, index) => {
        ctx.fillText(line, pad, noteStart + index * noteLineH);
      });
    }

    // Botões
    if (buttons.length) {
      buttons.forEach((btn, index) => {
        const row = Math.floor(index / perRow);
        const col = index % perRow;
        const rect = {
          x: pad + col * (bw + gap),
          y: buttonTop + row * (bh + gap),
          w: bw,
          h: bh,
        };
        const hovered = this.hoverId === btn.id;
        const isPrimary = btn.kind === 'primary' || (!btn.kind && buttons.length === 1);
        roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
        if (isPrimary) {
          const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
          grad.addColorStop(0, '#0b7a70');
          grad.addColorStop(1, '#2568a8');
          ctx.fillStyle = hovered ? '#0f8f82' : grad;
        } else {
          ctx.fillStyle = hovered ? 'rgba(47, 127, 193, 0.12)' : 'rgba(244, 249, 251, 0.95)';
        }
        ctx.fill();
        if (!isPrimary) {
          ctx.strokeStyle = 'rgba(47, 127, 193, 0.35)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.fillStyle = isPrimary ? '#ffffff' : '#23445f';
        ctx.font = `700 24px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(btn.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + (btn.hint ? -2 : 9));
        if (btn.hint) {
          ctx.font = `500 16px ${FONT}`;
          ctx.fillStyle = isPrimary ? 'rgba(255, 255, 255, 0.8)' : '#567184';
          ctx.fillText(btn.hint, rect.x + rect.w / 2, rect.y + rect.h / 2 + 22);
        }
        ctx.textAlign = 'left';

        // Anel de hold
        if (this.hold?.area.id === btn.id) {
          const p = Math.min(1, (performance.now() - this.hold.started) / this.hold.duration);
          roundRect(ctx, rect.x + 4, rect.y + rect.h - 9, (rect.w - 8) * p, 6, 3);
          ctx.fillStyle = isPrimary ? 'rgba(255, 255, 255, 0.85)' : 'rgba(11, 122, 112, 0.7)';
          ctx.fill();
        }

        if (!btn.disabled) {
          this.hitAreas.push({
            type: 'button',
            id: btn.id,
            rect,
            hold: btn.hold ?? 0,
            disabled: btn.disabled,
          });
        }
      });
    }

    this.texture.needsUpdate = true;
  }

  update() {
    if (this.hold && this.visible) {
      const elapsed = performance.now() - this.hold.started;
      if (elapsed >= this.hold.duration) {
        const area = this.hold.area;
        this.hold = null;
        this.pressed = null;
        this.emit(area);
      } else {
        this.draw();
      }
    }
  }
}
