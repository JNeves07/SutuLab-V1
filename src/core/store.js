/**
 * Persistência local das tentativas (localStorage).
 * Mantém uma lista curta para ranking e evolução primeira × melhor tentativa.
 */

const STORAGE_KEY = 'sutulab.v1.attempts';
// Chave usada antes da mudança de nome: preserva o histórico de quem já treinou.
const LEGACY_KEY = 'skinsut.v1.attempts';
const MAX_ATTEMPTS = 80;

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export class AttemptStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.listeners = new Set();
    this.migrateLegacy();
  }

  migrateLegacy() {
    try {
      if (this.storage?.getItem(STORAGE_KEY)) return;
      const previous = this.storage?.getItem(LEGACY_KEY);
      if (previous) this.storage.setItem(STORAGE_KEY, previous);
    } catch {
      // Migração best-effort: os dados antigos permanecem na chave anterior.
    }
  }

  read() {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  write(list) {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(list.slice(-MAX_ATTEMPTS)));
    } catch (err) {
      console.warn('[SutuLab] Não foi possível salvar a tentativa:', err);
    }
    this.listeners.forEach((fn) => fn(this.list()));
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  list() {
    return this.read();
  }

  /** Salva uma tentativa finalizada e devolve o registro com comparativos. */
  save(attempt) {
    const list = this.read();
    const previous = list.filter((a) => a.caseId === attempt.caseId);
    const record = {
      ...attempt,
      id: attempt.id || makeId(),
      attemptNumber: previous.length + 1,
      firstAttempt: previous.length === 0,
      previousBest: previous.length ? Math.max(...previous.map((a) => a.total)) : null,
    };
    const bestBefore = previous.length ? Math.max(...previous.map((a) => a.total)) : null;
    record.bestSoFar = Math.max(bestBefore ?? 0, record.total);
    record.delta = record.previousBest == null ? null : record.total - record.previousBest;
    list.push(record);
    this.write(list);
    return record;
  }

  remove(id) {
    this.write(this.read().filter((a) => a.id !== id));
  }

  clear() {
    this.write([]);
  }

  best() {
    return this.read().reduce((best, a) => (!best || a.total > best.total ? a : best), null);
  }

  summary() {
    const list = this.read();
    if (list.length === 0) {
      return { count: 0, best: null, first: null, last: null, average: 0, approvedRate: 0 };
    }
    const approved = list.filter((a) => a.medal?.id === 'ouro' || a.medal?.id === 'prata' || a.medal?.id === 'bronze');
    return {
      count: list.length,
      best: this.best(),
      first: list[0],
      last: list[list.length - 1],
      average: Math.round(list.reduce((sum, a) => sum + a.total, 0) / list.length),
      approvedRate: Math.round((approved.length / list.length) * 100),
    };
  }

  ranking(limit = 20) {
    return [...this.read()]
      .sort((a, b) => b.total - a.total || new Date(a.finishedAt) - new Date(b.finishedAt))
      .slice(0, limit);
  }

  toCSV() {
    const header = [
      'id', 'data', 'tentativa', 'pontuacao', 'maximo', 'percentual', 'classificacao',
      'criticos', 'duracao_s', 'entrada', 'qualidade', 'pontos_executados',
      'angulo_medio', 'profundidade_media_mm',
    ];
    const rows = this.read().map((a) => {
      const stitches = a.stitches ?? [];
      const avg = (key) => (stitches.length ? stitches.reduce((s, x) => s + (x[key] || 0), 0) / stitches.length : 0);
      return [
        a.id,
        a.finishedAt,
        a.attemptNumber ?? '',
        a.total,
        a.max,
        a.percent,
        a.medal?.label ?? '',
        (a.criticals ?? []).length,
        Math.round(a.durationS ?? 0),
        a.inputMode ?? '',
        a.preset ?? '',
        stitches.length,
        avg('angleDeg').toFixed(1),
        avg('depthMm').toFixed(2),
      ];
    });
    return [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(';'))
      .join('\r\n');
  }
}
