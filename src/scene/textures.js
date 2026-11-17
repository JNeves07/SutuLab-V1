import * as THREE from 'three';

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

export function toTexture(canvas, { repeat = null, anisotropy = 4, srgb = true } = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }
  return texture;
}

/** Gerador determinístico, para a cena abrir igual em toda máquina. */
function seeded(seed = 20260101) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Repete um desenho nas nove posições vizinhas para a textura tilear sem emenda. */
function tiled(ctx, size, draw) {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      ctx.save();
      ctx.translate(dx * size, dy * size);
      draw();
      ctx.restore();
    }
  }
}

/** Converte um mapa de altura em mapa de normais (tangente). */
function heightToNormal(canvas, strength = 1.8) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = ctx.createImageData(w, h);
  const at = (x, y) => src[(((y + h) % h) * w + (x + w) % w) * 4] / 255;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const nx = -dx;
      const ny = dy;
      const len = Math.hypot(nx, ny, 1) || 1;
      const i = (y * w + x) * 4;
      out.data[i] = (nx / len * 0.5 + 0.5) * 255;
      out.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      out.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }

  ctx.putImageData(out, 0, 0);
  return canvas;
}

/**
 * Conjunto de mapas de pele: cor, relevo (poros e linhas) e rugosidade.
 * A pele é o material mais observado da cena, então recebe mais resolução.
 */
export function makeSkinSet(anisotropy = 4) {
  const size = 1024;
  const rand = seeded(8841);
  const { canvas, ctx } = makeCanvas(size, size);
  const height = makeCanvas(512, 512);
  const rough = makeCanvas(512, 512);

  // ---------------------------------------------------------- cor base
  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#d9a480');
  base.addColorStop(0.5, '#d6a07b');
  base.addColorStop(1, '#cf9773');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // manchas amplas de tom (subtom amarelado, rosado e oliváceo)
  const blotches = [
    ['rgba(198, 132, 98, 0.12)', 44],
    ['rgba(233, 176, 140, 0.10)', 38],
    ['rgba(170, 122, 92, 0.08)', 26],
  ];
  for (const [color, count] of blotches) {
    for (let i = 0; i < count; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 40 + rand() * 140;
      tiled(ctx, size, () => {
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  // veias superficiais, esverdeadas e azuladas, sob a pele
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i += 1) {
    const startX = rand() * size;
    const startY = rand() * size;
    const amp = 20 + rand() * 70;
    const len = 220 + rand() * 420;
    const hue = i % 2 === 0 ? '86, 116, 134' : '104, 128, 116';
    tiled(ctx, size, () => {
      ctx.save();
      ctx.strokeStyle = `rgba(${hue}, 0.14)`;
      ctx.lineWidth = 3 + rand() * 5;
      ctx.shadowColor = `rgba(${hue}, 0.2)`;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(
        startX + len * 0.3, startY + amp,
        startX + len * 0.6, startY - amp,
        startX + len, startY + amp * 0.2
      );
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 205, 178, 0.1)';
      ctx.lineWidth = 1;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
    });
  }

  // poros
  for (let i = 0; i < 4200; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.4 + rand() * 1.4;
    const dark = rand() > 0.42;
    tiled(ctx, size, () => {
      ctx.fillStyle = dark
        ? `rgba(118, 74, 55, ${0.05 + rand() * 0.12})`
        : `rgba(247, 213, 184, ${0.05 + rand() * 0.12})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // linhas finas de expressão e dobras
  for (let i = 0; i < 120; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 46;
    const slope = (rand() - 0.5) * 0.6;
    tiled(ctx, size, () => {
      ctx.strokeStyle = `rgba(150, 100, 76, ${0.04 + rand() * 0.08})`;
      ctx.lineWidth = 0.7 + rand() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + slope * 12, x + len, y + slope * 18);
      ctx.stroke();
    });
  }

  // sardas e pequenos sinais
  for (let i = 0; i < 46; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2 + rand() * 5;
    tiled(ctx, size, () => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(122, 76, 52, ${0.18 + rand() * 0.2})`);
      g.addColorStop(1, 'rgba(122, 76, 52, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // folículos e pelos curtos
  for (let i = 0; i < 260; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * Math.PI * 2;
    const l = 3 + rand() * 7;
    tiled(ctx, size, () => {
      ctx.strokeStyle = 'rgba(78, 52, 38, 0.28)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    });
  }

  // ---------------------------------------------------------- relevo
  const hctx = height.ctx;
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 0.6 + rand() * 2.1;
    tiled(hctx, 512, () => {
      const g = hctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(40, 40, 40, 0.7)');
      g.addColorStop(1, 'rgba(128, 128, 128, 0)');
      hctx.fillStyle = g;
      hctx.beginPath();
      hctx.arc(x, y, r, 0, Math.PI * 2);
      hctx.fill();
    });
  }
  for (let i = 0; i < 160; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 6 + rand() * 30;
    tiled(hctx, 512, () => {
      hctx.strokeStyle = 'rgba(70, 70, 70, 0.35)';
      hctx.lineWidth = 0.8;
      hctx.beginPath();
      hctx.moveTo(x, y);
      hctx.quadraticCurveTo(x + len * 0.5, y + 4, x + len, y + (rand() - 0.5) * 8);
      hctx.stroke();
    });
  }
  for (let i = 0; i < 50; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 20 + rand() * 60;
    tiled(hctx, 512, () => {
      const g = hctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = rand() > 0.5 ? '150, 150, 150' : '105, 105, 105';
      g.addColorStop(0, `rgba(${tone}, 0.12)`);
      g.addColorStop(1, 'rgba(128, 128, 128, 0)');
      hctx.fillStyle = g;
      hctx.beginPath();
      hctx.arc(x, y, r, 0, Math.PI * 2);
      hctx.fill();
    });
  }

  // ---------------------------------------------------------- rugosidade
  const rctx = rough.ctx;
  rctx.fillStyle = '#9f9f9f';
  rctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 1 + rand() * 4;
    tiled(rctx, 512, () => {
      rctx.fillStyle = rand() > 0.4 ? 'rgba(130,130,130,0.35)' : 'rgba(190,190,190,0.25)';
      rctx.beginPath();
      rctx.arc(x, y, r, 0, Math.PI * 2);
      rctx.fill();
    });
  }

  return {
    map: toTexture(canvas, { repeat: [2, 0.75], anisotropy }),
    normalMap: toTexture(heightToNormal(height.canvas, 1.5), { repeat: [2, 0.75], anisotropy, srgb: false }),
    roughnessMap: toTexture(rough.canvas, { repeat: [2, 0.75], anisotropy, srgb: false }),
  };
}

/** Compatibilidade: textura de pele simples, agora com mais detalhe. */
export function makeSkinTexture(anisotropy = 4) {
  return makeSkinSet(anisotropy).map;
}

/** Parede da ferida: epiderme, derme, tecido subcutâneo e planos profundos. */
export function makeWoundWallTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rand = seeded(3312);

  const epidermis = ctx.createLinearGradient(0, 0, 0, 26);
  epidermis.addColorStop(0, '#c08a6c');
  epidermis.addColorStop(1, '#a96a55');
  ctx.fillStyle = epidermis;
  ctx.fillRect(0, 0, 256, 26);

  const dermis = ctx.createLinearGradient(0, 26, 0, 118);
  dermis.addColorStop(0, '#9c4b45');
  dermis.addColorStop(0.55, '#8a3a38');
  dermis.addColorStop(1, '#73302f');
  ctx.fillStyle = dermis;
  ctx.fillRect(0, 26, 256, 92);

  const fat = ctx.createLinearGradient(0, 118, 0, 178);
  fat.addColorStop(0, '#d8b06b');
  fat.addColorStop(0.6, '#c99a51');
  fat.addColorStop(1, '#b8863f');
  ctx.fillStyle = fat;
  ctx.fillRect(0, 118, 256, 60);

  ctx.fillStyle = '#5d2526';
  ctx.fillRect(0, 178, 256, 78);

  // fibras da derme
  for (let i = 0; i < 220; i += 1) {
    const x = rand() * 256;
    const y = 30 + rand() * 86;
    ctx.strokeStyle = `rgba(${rand() > 0.5 ? '210, 150, 138' : '90, 38, 38'}, ${0.06 + rand() * 0.12})`;
    ctx.lineWidth = 0.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 6, y + 8 + rand() * 12, x + 2, y + 22 + rand() * 18);
    ctx.stroke();
  }

  // lóbulos de gordura
  for (let i = 0; i < 70; i += 1) {
    const x = rand() * 256;
    const y = 122 + rand() * 52;
    const r = 3 + rand() * 7;
    ctx.fillStyle = `rgba(240, 206, 138, ${0.12 + rand() * 0.18})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // umidade e brilho
  for (let i = 0; i < 40; i += 1) {
    ctx.fillStyle = `rgba(255, 220, 205, ${0.04 + rand() * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(rand() * 256, 20 + rand() * 150, 1 + rand() * 3, 2 + rand() * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // sombra no fundo do corte
  const shade = ctx.createLinearGradient(0, 150, 0, 256);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(20, 4, 4, 0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 150, 256, 106);

  return toTexture(canvas, { anisotropy });
}

/** Leito da ferida, com coágulo seco e fibrina. */
export function makeWoundBedTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(512, 128);
  const rand = seeded(9187);
  const base = ctx.createLinearGradient(0, 0, 0, 128);
  base.addColorStop(0, '#5a1f21');
  base.addColorStop(0.55, '#471719');
  base.addColorStop(1, '#2f0e10');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 128);

  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? '120, 42, 42' : '26, 8, 9'}, ${0.05 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 128, 0.6 + rand() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 60; i += 1) {
    ctx.strokeStyle = `rgba(160, 70, 64, ${0.08 + rand() * 0.14})`;
    ctx.lineWidth = 0.8 + rand() * 1.6;
    const x = rand() * 512;
    const y = rand() * 128;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 20, y + (rand() - 0.5) * 18, x + 40 + rand() * 30, y + (rand() - 0.5) * 12);
    ctx.stroke();
  }

  return toTexture(canvas, { anisotropy });
}

/** Fio de sutura trançado (mapa diagonal aplicado ao tubo). */
export function makeThreadTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(64, 64);
  ctx.fillStyle = '#2c456f';
  ctx.fillRect(0, 0, 64, 64);

  for (let i = -64; i < 128; i += 8) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10, 20, 40, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(i + 4, 0);
    ctx.lineTo(i + 68, 64);
    ctx.stroke();
  }

  const texture = toTexture(canvas, { anisotropy });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // Em TubeGeometry, U corre ao longo do fio e V dá a volta na seção.
  texture.repeat.set(16, 1);
  return texture;
}

/** Marca de punctura: centro escuro que se dissolve na pele. */
export function makePunctureTexture(anisotropy = 2) {
  const { canvas, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(32, 8, 8, 0.95)');
  g.addColorStop(0.35, 'rgba(74, 22, 20, 0.7)');
  g.addColorStop(0.7, 'rgba(112, 50, 42, 0.25)');
  g.addColorStop(1, 'rgba(112, 50, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return toTexture(canvas, { anisotropy });
}

/** Tecido cirúrgico: trama visível e leve relevo. */
export function makeClothTexture(color = '#2f7f6e', anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 4) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 2, 256);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.07)';
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.moveTo(0, i + 2);
    ctx.lineTo(256, i + 2);
    ctx.stroke();
  }

  return toTexture(canvas, { repeat: [6, 6], anisotropy });
}

/** Mapa de normais de trama, para o campo estéril e as gazes. */
export function makeClothNormal(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rand = seeded(551);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    ctx.strokeStyle = 'rgba(108, 108, 108, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 150, 150, 0.75)';
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  for (let i = 0; i < 1200; i += 1) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? '170' : '90'}, 0, 0, 0.05)`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return toTexture(heightToNormal(canvas, 1.2), { repeat: [6, 6], anisotropy, srgb: false });
}

/** Sombra de contato suave, usada sob os objetos apoiados na mesa. */
export function makeContactShadow(anisotropy = 2) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, 'rgba(16, 32, 42, 0.55)');
  g.addColorStop(0.55, 'rgba(16, 32, 42, 0.28)');
  g.addColorStop(1, 'rgba(16, 32, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return toTexture(canvas, { anisotropy });
}

export function makeFloorTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = seeded(7717);
  ctx.fillStyle = '#cfdde7';
  ctx.fillRect(0, 0, 512, 512);

  // placas vinílicas com junta fina
  ctx.strokeStyle = 'rgba(122, 150, 168, 0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  for (let i = 0; i < 2400; i += 1) {
    ctx.fillStyle = `rgba(255, 255, 255, ${rand() * 0.05})`;
    ctx.fillRect(rand() * 512, rand() * 512, 1.5, 1.5);
  }
  for (let i = 0; i < 40; i += 1) {
    const g = ctx.createRadialGradient(rand() * 512, rand() * 512, 2, rand() * 512, rand() * 512, 40);
    g.addColorStop(0, 'rgba(150, 172, 186, 0.06)');
    g.addColorStop(1, 'rgba(150, 172, 186, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  }

  return toTexture(canvas, { repeat: [8, 8], anisotropy });
}

export function makeMetalTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rand = seeded(2244);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#d3dbe4');
  grad.addColorStop(0.5, '#98a4b2');
  grad.addColorStop(1, '#697585');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i += 1) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${rand() * 0.10})`;
    ctx.lineWidth = rand() > 0.8 ? 1.4 : 0.6;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + (rand() - 0.5) * 3);
    ctx.stroke();
    ctx.strokeStyle = `rgba(40, 52, 66, ${rand() * 0.08})`;
    ctx.beginPath();
    ctx.moveTo(0, y + 1);
    ctx.lineTo(256, y + 1 + (rand() - 0.5) * 3);
    ctx.stroke();
  }
  for (let i = 0; i < 30; i += 1) {
    ctx.strokeStyle = `rgba(255,255,255,${rand() * 0.06})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(rand() * 256, rand() * 256);
    ctx.lineTo(rand() * 256, rand() * 256);
    ctx.stroke();
  }

  return toTexture(canvas, { repeat: [2, 1], anisotropy });
}

export function makeLabelTexture(text) {
  const { canvas, ctx } = makeCanvas(320, 72);
  ctx.clearRect(0, 0, 320, 72);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  const radius = 12;
  ctx.beginPath();
  ctx.roundRect(4, 8, 312, 56, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(47, 127, 193, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#23445f';
  ctx.font = `600 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 37, 292);
  return toTexture(canvas, { anisotropy: 2 });
}

export function makePosterTexture() {
  const { canvas, ctx } = makeCanvas(512, 660);
  ctx.fillStyle = '#eaf6f3';
  ctx.fillRect(0, 0, 512, 660);

  const header = ctx.createLinearGradient(0, 0, 0, 220);
  header.addColorStop(0, '#d8eee9');
  header.addColorStop(1, '#eaf6f3');
  ctx.fillStyle = header;
  ctx.fillRect(0, 0, 512, 220);

  ctx.strokeStyle = 'rgba(15, 138, 126, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 620);

  ctx.fillStyle = '#0f6f66';
  ctx.font = `800 42px ${FONT}`;
  ctx.fillText('SUTURA', 48, 112);
  ctx.fillText('SIMPLES', 48, 160);

  ctx.fillStyle = '#284a55';
  ctx.font = `600 23px ${FONT}`;
  const lines = [
    '1. Avaliar ferida e riscos',
    '2. Comunicar e consentir',
    '3. Paramentar e preparar',
    '4. Assepsia e anestesia',
    '5. Planejar e suturar',
    '6. Inspecionar e registrar',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 48, 246 + i * 44));

  ctx.strokeStyle = 'rgba(47, 127, 193, 0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 512);
  ctx.lineTo(464, 512);
  ctx.stroke();

  ctx.fillStyle = 'rgba(15, 138, 126, 0.1)';
  ctx.fillRect(48, 540, 416, 60);
  ctx.fillStyle = '#0f6f66';
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText('Coren-SP · Boas práticas 2025', 66, 577);
  return toTexture(canvas, { anisotropy: 2 });
}

export function makeMonitorTexture(title = 'SKINSUT VR') {
  const { canvas, ctx } = makeCanvas(512, 320);
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#f4fbfd');
  grad.addColorStop(1, '#dcecf4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = 'rgba(47, 127, 193, 0.1)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 320);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(15, 111, 102, 0.08)';
  ctx.fillRect(28, 28, 456, 52);
  ctx.fillStyle = '#0f6f66';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(title, 40, 64);

  ctx.fillStyle = '#284a55';
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText('Treinamento por competências', 40, 148);
  ctx.fillStyle = '#4a6a80';
  ctx.font = `500 20px ${FONT}`;
  ctx.fillText('Protocolo em 10 etapas · 1.000 pontos', 40, 186);

  ctx.fillStyle = '#2568a8';
  ctx.fillRect(40, 226, 190, 8);
  ctx.fillStyle = 'rgba(37, 104, 168, 0.25)';
  ctx.fillRect(240, 226, 120, 8);
  ctx.fillStyle = '#0b7a70';
  ctx.fillRect(40, 250, 120, 8);
  return toTexture(canvas, { anisotropy: 2 });
}

export function makeFaceTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#d9a37e';
  ctx.fillRect(0, 0, 512, 512);

  const grad = ctx.createRadialGradient(256, 230, 40, 256, 260, 300);
  grad.addColorStop(0, 'rgba(255, 226, 203, 0.5)');
  grad.addColorStop(1, 'rgba(150, 92, 64, 0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (const x of [176, 336]) {
    ctx.fillStyle = '#f7f2ea';
    ctx.beginPath();
    ctx.ellipse(x, 226, 52, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2c1c';
    ctx.beginPath();
    ctx.arc(x, 228, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0705';
    ctx.beginPath();
    ctx.arc(x, 228, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + 6, 221, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5b3a25';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(x, 236, 60, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(150, 92, 64, 0.6)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 250);
  ctx.quadraticCurveTo(250, 300, 270, 312);
  ctx.stroke();

  ctx.strokeStyle = '#a8553f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 372, 58, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();

  for (const x of [128, 384]) {
    const blush = ctx.createRadialGradient(x, 330, 6, x, 330, 60);
    blush.addColorStop(0, 'rgba(214, 108, 90, 0.22)');
    blush.addColorStop(1, 'rgba(214, 108, 90, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(x - 60, 270, 120, 120);
  }

  return toTexture(canvas, { anisotropy: 2 });
}

/** Touca cirúrgica escura com estrelas douradas pequenas, como tecido estampado. */
export function makeScrubCapTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#1b2733';
  ctx.fillRect(0, 0, 512, 512);

  // Trama discreta.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const rand = seeded(77123);
  const star = (x, y, r, alpha) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = `rgba(214, 178, 96, ${alpha})`;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 === 0 ? r : r * 0.42;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  for (let i = 0; i < 42; i += 1) {
    star(rand() * 512, rand() * 512, 5 + rand() * 7, 0.55 + rand() * 0.35);
  }

  return toTexture(canvas, { anisotropy, repeat: [2, 1] });
}

/** Máscara cirúrgica branca com três pregas e arame no nariz. */
export function makeMaskTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(512, 256);
  const base = ctx.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, '#fbfdfe');
  base.addColorStop(0.55, '#f2f6f9');
  base.addColorStop(1, '#e6edf2');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  // Trama do não tecido.
  const rand = seeded(90311);
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = `rgba(160, 178, 190, ${0.03 + rand() * 0.05})`;
    ctx.fillRect(rand() * 512, rand() * 256, 2, 2);
  }

  // Pregas horizontais com sombra e brilho.
  for (const y of [96, 146, 196]) {
    ctx.fillStyle = 'rgba(120, 142, 160, 0.35)';
    ctx.fillRect(0, y, 512, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(0, y + 5, 512, 4);
    ctx.fillStyle = 'rgba(120, 142, 160, 0.14)';
    ctx.fillRect(0, y + 9, 512, 7);
  }

  // Arame maleável do nariz.
  ctx.fillStyle = 'rgba(110, 132, 150, 0.25)';
  ctx.fillRect(118, 34, 276, 8);

  return toTexture(canvas, { anisotropy });
}

/** Bordado dourado do uniforme, com o nome e o cargo. */
export function makeEmbroideryTexture(anisotropy = 4) {
  // Proporção próxima à do retângulo do bordado (0,052 x 0,030 m), para que as
  // letras não fiquem comprimidas quando vistas de perto.
  const W = 512;
  const H = 296;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const line = (text, y, size) => {
    ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(58, 42, 14, 0.55)';
    ctx.strokeText(text, W / 2, y);
    ctx.fillStyle = '#e6c273';
    ctx.shadowColor = 'rgba(70, 50, 16, 0.5)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.fillText(text, W / 2, y);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  };

  line('Marina Passos', 112, 78);
  line('Enfermeira', 214, 56);

  return toTexture(canvas, { anisotropy });
}

/**
 * Conjunto PBR para o tampo inox da bancada. Escovação direcional, micro-sulcos
 * e variação de rugosidade dão leitura de metal escovado real sem custo de
 * geometria — importante em WebXR standalone, onde triângulos são caros.
 */
export function makeCountertopSet(anisotropy = 4) {
  const size = 512;
  const rand = seeded(55123);
  const color = makeCanvas(size, size);
  const height = makeCanvas(size, size);
  const rough = makeCanvas(size, size);

  // Cor: aço inox claro com leve gradiente e marcas de uso.
  const base = color.ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, '#e4edf3');
  base.addColorStop(0.45, '#d4e0e8');
  base.addColorStop(1, '#c3d2dd');
  color.ctx.fillStyle = base;
  color.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 26; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 30 + rand() * 110;
    tiled(color.ctx, size, () => {
      const g = color.ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(86,110,128,0.035)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      color.ctx.fillStyle = g;
      color.ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }

  // Escovação: linhas finas e contínuas ao longo do eixo X.
  for (let i = 0; i < 900; i += 1) {
    const y = rand() * size;
    const light = rand() > 0.45;
    color.ctx.strokeStyle = light
      ? `rgba(255,255,255,${0.03 + rand() * 0.11})`
      : `rgba(62,82,100,${0.02 + rand() * 0.07})`;
    color.ctx.lineWidth = rand() > 0.92 ? 1.3 : 0.55;
    color.ctx.beginPath();
    color.ctx.moveTo(0, y);
    color.ctx.lineTo(size, y + (rand() - 0.5) * 1.5);
    color.ctx.stroke();
  }

  // Altura para normais: sulcos muito rasos (aço não tem relevo visível).
  const hctx = height.ctx;
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 700; i += 1) {
    const y = rand() * size;
    hctx.strokeStyle = rand() > 0.5 ? 'rgba(150,150,150,0.4)' : 'rgba(96,96,96,0.4)';
    hctx.lineWidth = 0.5 + rand() * 0.8;
    hctx.beginPath();
    hctx.moveTo(0, y);
    hctx.lineTo(size, y);
    hctx.stroke();
  }

  // Rugosidade: espelhada em microescala, com variação suave entre áreas.
  const rctx = rough.ctx;
  rctx.fillStyle = '#5e5e5e';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 220; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 20 + rand() * 90;
    tiled(rctx, size, () => {
      const g = rctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(190,190,190,0.16)' : 'rgba(40,40,40,0.14)');
      g.addColorStop(1, 'rgba(94,94,94,0)');
      rctx.fillStyle = g;
      rctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }

  return {
    map: toTexture(color.canvas, { repeat: [2, 1], anisotropy }),
    normalMap: toTexture(heightToNormal(height.canvas, 0.35), { repeat: [2, 1], anisotropy, srgb: false }),
    roughnessMap: toTexture(rough.canvas, { repeat: [2, 1], anisotropy, srgb: false }),
  };
}

/** Etiqueta de risco biológico do recipiente de perfurocortantes. */
export function makeSharpsLabelTexture(anisotropy = 4) {
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = '#f4d21f';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(0, 0, 512, 46);
  ctx.fillRect(0, 210, 512, 46);

  ctx.fillStyle = '#1c1c1c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 27px "Segoe UI", sans-serif';
  ctx.fillText('RISCO BIOLÓGICO', 256, 24);

  // Símbolo de advertência desenhado em vetor simples.
  ctx.beginPath();
  ctx.moveTo(256, 68);
  ctx.lineTo(305, 152);
  ctx.lineTo(207, 152);
  ctx.closePath();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#1c1c1c';
  ctx.stroke();
  ctx.font = '900 66px "Segoe UI", sans-serif';
  ctx.fillText('!', 256, 124);

  ctx.font = '800 33px "Segoe UI", sans-serif';
  ctx.fillText('PERFUROCORTANTES', 256, 185);
  ctx.font = '700 22px "Segoe UI", sans-serif';
  ctx.fillText('NÃO REUTILIZAR', 256, 232);

  return toTexture(canvas, { anisotropy });
}
