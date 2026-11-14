import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CATEGORIES,
  TOTAL_MAX,
  ITEM_INDEX,
  CRITICAL_ERRORS,
  MEDALS,
} from '../src/core/rubric.js';
import {
  ScoringEngine,
  classify,
  evaluateStitch,
  scoreRange,
  scoreTarget,
  scoreKnotTension,
  clamp01,
  formatDuration,
} from '../src/core/scoring.js';

test('matriz fecha em 1.000 pontos', () => {
  assert.equal(TOTAL_MAX, 1000);
  assert.equal(CATEGORIES.reduce((sum, c) => sum + c.max, 0), 1000);
  for (const category of CATEGORIES) {
    const itemSum = category.items.reduce((sum, item) => sum + item.max, 0);
    assert.equal(itemSum, category.max, `categoria ${category.id}`);
  }
});

test('classificação respeita faixas e erro crítico', () => {
  assert.equal(classify(1000).id, 'ouro');
  assert.equal(classify(900).id, 'ouro');
  assert.equal(classify(899).id, 'prata');
  assert.equal(classify(750).id, 'prata');
  assert.equal(classify(749).id, 'bronze');
  assert.equal(classify(600).id, 'bronze');
  assert.equal(classify(599).id, 'dev');
  assert.equal(classify(999, [{ id: 'x' }]).id, 'reprovado');
  assert.equal(classify(0, [{ id: 'sem_luva' }]).label, MEDALS.reprovado.label);
});

test('curvas de pontuação têm limites previsíveis', () => {
  assert.equal(clamp01(-2), 0);
  assert.equal(clamp01(0.4), 0.4);
  assert.equal(clamp01(3), 1);

  assert.equal(scoreRange(5, 4, 6, 0, 12), 1);
  assert.equal(scoreRange(4, 4, 6, 0, 12), 1);
  assert.equal(scoreRange(2, 4, 6, 0, 12), 0.5);
  assert.equal(scoreRange(12, 4, 6, 0, 12), 0);
  assert.equal(scoreRange(-1, 4, 6, 0, 12), 0);
  assert.equal(scoreRange(Number.NaN, 4, 6, 0, 12), 0);

  assert.equal(scoreTarget(5, 5, 5), 1);
  assert.equal(scoreTarget(7.5, 5, 5), 0.5);
  assert.equal(scoreTarget(10, 5, 5), 0);
  assert.equal(scoreKnotTension(0.6), 1);
  assert.ok(scoreKnotTension(0.9) < 0.5);
});

test('ponto ideal recebe nota máxima e ponto ruim recebe menos', () => {
  const ideal = evaluateStitch(
    {
      entryDistanceMm: 5,
      exitDistanceMm: 5,
      angleDeg: 90,
      depthMm: 5,
      spacingErrorMm: 0,
      alignmentErrorMm: 0,
    },
    { ideal: { edgeDistanceMm: 5, spacingMm: 13 } }
  );
  for (const key of ['distance', 'symmetry', 'angle', 'depth', 'spacing', 'alignment']) {
    assert.equal(ideal[key], 1, key);
  }

  const bad = evaluateStitch(
    {
      entryDistanceMm: 14,
      exitDistanceMm: 1,
      angleDeg: 25,
      depthMm: 11,
      spacingErrorMm: 20,
      alignmentErrorMm: 20,
    },
    { ideal: { edgeDistanceMm: 5, spacingMm: 13 } }
  );
  assert.ok(bad.distance < 0.2);
  assert.equal(bad.symmetry, 0);
  assert.equal(bad.angle, 0);
  assert.ok(bad.depth < 0.2);
  assert.ok(bad.spacing < 0.2);
});

test('motor soma frações, limita itens e calcula total', () => {
  const engine = new ScoringEngine();
  engine.add('clinica.identificar', 0.5);
  engine.add('clinica.identificar', 0.5);
  engine.add('clinica.identificar', 0.5); // não passa de 1
  assert.equal(engine.itemFraction('clinica.identificar'), 1);
  assert.equal(engine.itemScore('clinica.identificar'), 40);

  engine.add('execucao.angulo', 0.5);
  engine.penalize('execucao.angulo', 0.25);
  assert.equal(engine.itemFraction('execucao.angulo'), 0.25);
  assert.equal(engine.itemScore('execucao.angulo'), Math.round(35 * 0.25));

  assert.equal(engine.total, 40 + 9);
});

test('motor rejeita itens e erros críticos desconhecidos', () => {
  const engine = new ScoringEngine();
  assert.throws(() => engine.add('nao.existe', 1), /desconhecido/);
  assert.throws(() => engine.penalize('nao.existe', 0.1), /desconhecido/);
  assert.throws(() => engine.critical('nao_existe'), /desconhecido/);
  assert.ok(CRITICAL_ERRORS.sem_consentimento);
});

test('finalização registra omissões, medalha e detalhamento', () => {
  const engine = new ScoringEngine();
  engine.add('clinica.identificar', 1, 'ok');
  engine.add('clinica.avaliar', 1, 'ok');
  engine.add('clinica.elegibilidade', 1, 'ok');
  engine.critical('sem_consentimento');

  const attempt = engine.finalize({
    durationS: 125,
    stitches: [],
    logs: [],
    caseId: 'caso-teste',
  });

  assert.equal(attempt.total, 150);
  assert.equal(attempt.max, 1000);
  assert.equal(attempt.percent, 15);
  assert.equal(attempt.medal.id, 'reprovado');
  assert.equal(attempt.criticals.length, 1);
  assert.equal(attempt.categories.length, CATEGORIES.length);
  assert.equal(attempt.items.length, ITEM_INDEX.size);
  const omitted = attempt.items.filter((item) => item.fraction === 0);
  assert.equal(omitted.length, ITEM_INDEX.size - 3);
  assert.ok(attempt.omissions.some((o) => o.itemId === 'registro.prontuario'));
  assert.ok(attempt.finishedAt);
  assert.equal(formatDuration(attempt.durationS), '02:05');
});

test('motor pontua 1.000 quando todos os itens são completados', () => {
  const engine = new ScoringEngine();
  for (const category of CATEGORIES) {
    for (const item of category.items) engine.add(item.id, 1);
  }
  const attempt = engine.finalize({ durationS: 60 });
  assert.equal(attempt.total, 1000);
  assert.equal(attempt.percent, 100);
  assert.equal(attempt.medal.id, 'ouro');
  assert.equal(attempt.omissions.length, 0);
  assert.equal(attempt.categories.every((c) => c.percent === 100), true);
});
