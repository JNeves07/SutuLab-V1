import {
  CATEGORIES,
  ITEM_INDEX,
  TOTAL_MAX,
  MEDALS,
  CRITICAL_ERRORS,
} from './rubric.js';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * 1 dentro da faixa ideal; cai linearmente até 0 nos limites duros.
 */
export function scoreRange(value, idealMin, idealMax, hardMin, hardMax) {
  if (!Number.isFinite(value)) return 0;
  if (value >= idealMin && value <= idealMax) return 1;
  if (value < idealMin) return clamp01((value - hardMin) / Math.max(1e-6, idealMin - hardMin));
  return clamp01((hardMax - value) / Math.max(1e-6, hardMax - idealMax));
}

/** 1 no alvo; 0 a `tolerance` de distância. */
export function scoreTarget(value, target, tolerance) {
  if (!Number.isFinite(value)) return 0;
  return clamp01(1 - Math.abs(value - target) / Math.max(1e-6, tolerance));
}

export function scoreKnotTension(tension) {
  return scoreRange(tension, 0.55, 0.72, 0.18, 0.95);
}

/**
 * Avalia um ponto individual a partir das medições coletadas em 3D.
 * Todas as distâncias em milímetros e ângulos em graus.
 */
export function evaluateStitch(stitch, planned = {}) {
  const ideal = planned.ideal || {};
  const edge = ideal.edgeDistanceMm ?? 5;
  const idealSpacing = ideal.spacingMm ?? 13;
  const dEntry = Number.isFinite(stitch.entryDistanceMm) ? stitch.entryDistanceMm : 0;
  const dExit = Number.isFinite(stitch.exitDistanceMm) ? stitch.exitDistanceMm : 0;
  const symmetryDiff = Math.abs(dEntry - dExit);
  const angle = stitch.angleDeg ?? 0;
  const depth = stitch.depthMm ?? 0;

  const distance = (scoreRange(dEntry, edge - 2, edge + 2, 0.5, 15) +
    scoreRange(dExit, edge - 2, edge + 2, 0.5, 15)) / 2;
  const symmetry = scoreTarget(symmetryDiff, 0, 5);
  const angleScore = scoreTarget(angle, 90, 38);
  const depthScore = scoreRange(depth, 4, 6, 0, 12);
  const spacing = scoreTarget(stitch.spacingErrorMm ?? 0, 0, 8);
  const alignment = scoreTarget(stitch.alignmentErrorMm ?? 0, 0, 10);

  return {
    distance,
    symmetry,
    angle: angleScore,
    depth: depthScore,
    spacing: (spacing + alignment) / 2,
    alignment,
  };
}

export function classify(total, criticals = []) {
  if (criticals.length > 0) return MEDALS.reprovado;
  if (total >= MEDALS.ouro.min) return MEDALS.ouro;
  if (total >= MEDALS.prata.min) return MEDALS.prata;
  if (total >= MEDALS.bronze.min) return MEDALS.bronze;
  return MEDALS.dev;
}

/** Motor de pontuação por eventos. */
export class ScoringEngine {
  constructor() {
    this.fractions = new Map();
    this.notes = new Map();
    this.criticals = [];
    this.omissions = [];
    this.penalties = [];
  }

  /** Soma uma fração (0..1) do valor máximo do item. */
  add(itemId, fraction = 1, note = '') {
    const item = ITEM_INDEX.get(itemId);
    if (!item) throw new Error(`Item de rubrica desconhecido: ${itemId}`);
    const current = this.fractions.get(itemId) ?? 0;
    const next = clamp01(current + fraction);
    this.fractions.set(itemId, next);
    if (note) this.notes.set(itemId, note);
    return next;
  }

  /** Retira uma fração do item (ex.: escolha incorreta após acerto parcial). */
  penalize(itemId, fraction = 0.1, reason = '') {
    const item = ITEM_INDEX.get(itemId);
    if (!item) throw new Error(`Item de rubrica desconhecido: ${itemId}`);
    const current = this.fractions.get(itemId) ?? 0;
    this.fractions.set(itemId, clamp01(current - fraction));
    if (reason) this.penalties.push({ itemId, label: item.label, reason });
  }

  critical(id) {
    if (!CRITICAL_ERRORS[id]) throw new Error(`Erro crítico desconhecido: ${id}`);
    if (!this.criticals.some((c) => c.id === id)) {
      this.criticals.push({ id, label: CRITICAL_ERRORS[id] });
    }
  }

  omit(itemId, reason = 'Não executado') {
    if (!this.omissions.some((o) => o.itemId === itemId)) {
      const item = ITEM_INDEX.get(itemId);
      this.omissions.push({ itemId, label: item?.label ?? itemId, reason });
    }
  }

  itemFraction(itemId) {
    return this.fractions.get(itemId) ?? 0;
  }

  itemScore(itemId) {
    const item = ITEM_INDEX.get(itemId);
    return Math.round((item?.max ?? 0) * this.itemFraction(itemId));
  }

  categoryScore(categoryId) {
    const cat = CATEGORIES.find((c) => c.id === categoryId);
    if (!cat) return 0;
    return Math.round(cat.items.reduce((sum, item) => sum + this.itemScore(item.id), 0));
  }

  get total() {
    return CATEGORIES.reduce((sum, cat) => sum + this.categoryScore(cat.id), 0);
  }

  /** Fecha a tentativa: completa omissões, calcula medalha e detalhamento. */
  finalize(meta = {}) {
    for (const cat of CATEGORIES) {
      for (const item of cat.items) {
        if (!this.fractions.has(item.id)) {
          this.omit(item.id, 'Etapa não concluída');
        }
      }
    }

    const total = Math.min(TOTAL_MAX, this.total);
    const percent = Math.round((total / TOTAL_MAX) * 1000) / 10;
    const medal = classify(total, this.criticals);

    const categories = CATEGORIES.map((cat) => {
      const score = this.categoryScore(cat.id);
      return {
        id: cat.id,
        name: cat.name,
        short: cat.short,
        score,
        max: cat.max,
        percent: Math.round((score / cat.max) * 100),
      };
    });

    const items = CATEGORIES.flatMap((cat) =>
      cat.items.map((item) => ({
        id: item.id,
        label: item.label,
        categoryId: cat.id,
        categoryName: cat.name,
        max: item.max,
        score: this.itemScore(item.id),
        fraction: Math.round(this.itemFraction(item.id) * 1000) / 1000,
        note: this.notes.get(item.id) ?? '',
      }))
    );

    return {
      total,
      max: TOTAL_MAX,
      percent,
      medal,
      criticals: [...this.criticals],
      omissions: [...this.omissions],
      penalties: [...this.penalties],
      categories,
      items,
      ...meta,
      finishedAt: new Date().toISOString(),
    };
  }
}

/** Relatório de texto (console / suporte / anexo de prontuário). */
export function formatReportText(attempt) {
  const lines = [];
  lines.push('SKINSUT VR · RELATÓRIO DE TREINAMENTO');
  lines.push(`Data: ${new Date(attempt.finishedAt || Date.now()).toLocaleString('pt-BR')}`);
  lines.push(`Pontuação: ${attempt.total}/${attempt.max} (${attempt.percent}%)`);
  lines.push(`Classificação: ${attempt.medal.label}`);
  if (attempt.durationS != null) lines.push(`Duração: ${formatDuration(attempt.durationS)}`);
  if (attempt.criticals?.length) {
    lines.push('', 'ERROS CRÍTICOS:');
    attempt.criticals.forEach((c) => lines.push(` - ${c.label}`));
  }
  lines.push('', 'DESEMPENHO POR DOMÍNIO:');
  attempt.categories?.forEach((c) => lines.push(` - ${c.name}: ${c.score}/${c.max} (${c.percent}%)`));
  if (attempt.stitches?.length) {
    lines.push('', 'PONTOS EXECUTADOS:');
    attempt.stitches.forEach((s, i) => {
      lines.push(
        ` #${i + 1} ângulo ${Math.round(s.angleDeg)}° · prof. ${s.depthMm.toFixed(1)} mm · ` +
        `borda ${s.entryDistanceMm.toFixed(1)}/${s.exitDistanceMm.toFixed(1)} mm · ` +
        `simetria ${s.symmetryDiffMm.toFixed(1)} mm`
      );
    });
  }
  lines.push('', 'Simulação educacional. Não substitui avaliação clínica real.');
  return lines.join('\n');
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
