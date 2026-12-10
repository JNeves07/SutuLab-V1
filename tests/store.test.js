import test from 'node:test';
import assert from 'node:assert/strict';

import { AttemptStore } from '../src/core/store.js';

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
}

const makeAttempt = (total, medalId, date, extra = {}) => ({
  caseId: 'caso-teste',
  caseTitle: 'Sutura simples',
  total,
  max: 1000,
  percent: total / 10,
  medal: { id: medalId, label: medalId },
  criticals: [],
  stitches: [{ angleDeg: 90, depthMm: 5 }],
  durationS: 90,
  inputMode: 'mouse',
  preset: 'medio',
  finishedAt: date,
  ...extra,
});

test('store conta tentativas, variação e melhor resultado', () => {
  const storage = new MemoryStorage();
  const store = new AttemptStore(storage);

  const first = store.save(makeAttempt(500, 'dev', '2026-01-01T10:00:00.000Z'));
  assert.equal(first.attemptNumber, 1);
  assert.equal(first.firstAttempt, true);
  assert.equal(first.previousBest, null);
  assert.equal(first.delta, null);
  assert.equal(first.bestSoFar, 500);

  const second = store.save(makeAttempt(800, 'prata', '2026-01-02T10:00:00.000Z'));
  assert.equal(second.attemptNumber, 2);
  assert.equal(second.firstAttempt, false);
  assert.equal(second.previousBest, 500);
  assert.equal(second.delta, 300);
  assert.equal(second.bestSoFar, 800);

  const third = store.save(makeAttempt(700, 'bronze', '2026-01-03T10:00:00.000Z'));
  assert.equal(third.previousBest, 800);
  assert.equal(third.delta, -100);
  assert.equal(third.bestSoFar, 800);

  assert.equal(store.list().length, 3);
  assert.equal(store.best().total, 800);
  assert.deepEqual(store.ranking().map((a) => a.total), [800, 700, 500]);

  const summary = store.summary();
  assert.equal(summary.count, 3);
  assert.equal(summary.average, 667);
  assert.equal(summary.approvedRate, 67); // prata + bronze
  assert.equal(summary.first.total, 500);
  assert.equal(summary.last.total, 700);
});

test('store persiste no storage injetado e exporta CSV', () => {
  const storage = new MemoryStorage();
  const store = new AttemptStore(storage);
  store.save(makeAttempt(1000, 'ouro', '2026-02-01T10:00:00.000Z'));

  const reread = new AttemptStore(storage);
  assert.equal(reread.list().length, 1);

  const csv = reread.toCSV();
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /"pontuacao"/);
  assert.match(lines[0], /"angulo_medio"/);
  assert.match(lines[1], /"1000"/);
  assert.match(lines[1], /"ouro"/);
  assert.match(lines[1], /"90.0"/);
});

test('store limpa histórico e sobrevive a JSON inválido', () => {
  const storage = new MemoryStorage();
  const store = new AttemptStore(storage);
  store.save(makeAttempt(600, 'bronze', '2026-03-01T10:00:00.000Z'));
  assert.equal(store.list().length, 1);
  store.clear();
  assert.equal(store.list().length, 0);

  storage.setItem('sutulab.v1.attempts', '{quebrado');
  assert.deepEqual(store.list(), []);
});

test('store agrupa tentativas por aluno para o painel do instrutor', () => {
  const storage = new MemoryStorage();
  const store = new AttemptStore(storage);
  store.save(makeAttempt(700, 'bronze', '2026-05-01T10:00:00.000Z', { student: 'Ana', group: 'Turma A' }));
  store.save(makeAttempt(900, 'ouro', '2026-05-02T10:00:00.000Z', { student: 'ana', group: 'Turma A' }));
  store.save(makeAttempt(500, 'dev', '2026-05-03T10:00:00.000Z', { student: 'Bruno', group: 'Turma B' }));

  const groups = store.byStudent();
  assert.equal(groups.length, 2);
  assert.equal(groups[0].student, 'Ana');
  assert.equal(groups[0].count, 2);
  assert.equal(groups[0].best, 900);
  assert.equal(groups[0].average, 800);
  assert.equal(groups[0].approvedRate, 100);
  assert.equal(groups[0].group, 'Turma A');
  assert.equal(groups[1].student, 'Bruno');
  assert.equal(groups[1].approvedRate, 0);
});

test('store importa tentativas sem duplicar ids e ignora registros inválidos', () => {
  const storage = new MemoryStorage();
  const store = new AttemptStore(storage);
  const first = store.save(makeAttempt(600, 'bronze', '2026-06-01T10:00:00.000Z'));

  const result = store.importRecords([
    first,
    makeAttempt(800, 'prata', '2026-06-02T10:00:00.000Z', { id: 'importado-1', student: 'Carla' }),
    { id: 'quebrado' },
    null,
  ]);

  assert.equal(result.added, 1);
  assert.equal(result.skipped, 3);
  assert.equal(store.list().length, 2);
  assert.equal(store.list()[1].student, 'Carla');
  assert.throws(() => store.importRecords({}), /lista/);
});

test('CSV inclui aluno e turma', () => {
  const storage = new MemoryStorage();
  const store = new AttemptStore(storage);
  store.save(makeAttempt(750, 'prata', '2026-07-01T10:00:00.000Z', { student: 'Davi', group: 'Turma C' }));

  const csv = store.toCSV();
  assert.match(csv.split('\r\n')[0], /"aluno"/);
  assert.match(csv.split('\r\n')[0], /"turma"/);
  assert.match(csv.split('\r\n')[1], /"Davi"/);
  assert.match(csv.split('\r\n')[1], /"Turma C"/);
});

test('store descarta tentativas antigas acima do limite', () => {
  const storage = new MemoryStorage();
  const store = new AttemptStore(storage);
  for (let i = 0; i < 85; i += 1) {
    store.save(makeAttempt(400 + i, 'dev', `2026-04-01T10:${String(i).padStart(2, '0')}:00.000Z`));
  }
  assert.equal(store.list().length, 80);
  assert.equal(store.list()[0].total, 405);
});
