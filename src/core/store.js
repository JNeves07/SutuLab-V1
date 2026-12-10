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

  /**
   * Importa tentativas exportadas de outro navegador.
   * Ignora registros sem pontuação numérica e ids já existentes.
   */
  importRecords(records) {
    if (!Array.isArray(records)) {
      throw new Error('O arquivo precisa conter uma lista de tentativas.');
    }
    const list = this.read();
    const ids = new Set(list.map((a) => a.id).filter(Boolean));
    let added = 0;
    let skipped = 0;
    for (const item of records) {
      if (!item || typeof item !== 'object' || !Number.isFinite(item.total)) {
        skipped += 1;
        continue;
      }
      const id = typeof item.id === 'string' && item.id ? item.id : makeId();
      if (ids.has(id)) {
        skipped += 1;
        continue;
      }
      ids.add(id);
      list.push({ ...item, id });
      added += 1;
    }
    this.write(list);
    return { added, skipped };
  }

  /** Agrupa tentativas por aluno para o painel do instrutor. */
  byStudent() {
    const groups = new Map();
    for (const attempt of this.read()) {
      const name = String(attempt.student ?? '').trim() || 'Sem identificação';
      const key = name.toLocaleLowerCase('pt-BR');
      const group = groups.get(key) ?? {
        student: name,
        group: String(attempt.group ?? '').trim(),
        attempts: [],
      };
      if (!group.group && attempt.group) group.group = String(attempt.group).trim();
      group.attempts.push(attempt);
      groups.set(key, group);
    }
    return [...groups.values()]
      .map((entry) => {
        const totals = entry.attempts.map((a) => a.total);
        const approved = entry.attempts.filter((a) =>
          ['ouro', 'prata', 'bronze'].includes(a.medal?.id)
        ).length;
        return {
          student: entry.student,
          group: entry.group,
          count: entry.attempts.length,
          best: Math.max(...totals),
          average: Math.round(totals.reduce((sum, n) => sum + n, 0) / totals.length),
          approvedRate: Math.round((approved / entry.attempts.length) * 100),
          last: entry.attempts
            .map((a) => a.finishedAt)
            .filter(Boolean)
            .sort()
            .at(-1),
        };
      })
      .sort((a, b) => b.best - a.best || a.student.localeCompare(b.student, 'pt-BR'));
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
      'id', 'data', 'aluno', 'turma', 'tentativa', 'pontuacao', 'maximo', 'percentual',
      'classificacao', 'criticos', 'duracao_s', 'entrada', 'qualidade', 'pontos_executados',
      'angulo_medio', 'profundidade_media_mm',
    ];
    const rows = this.read().map((a) => {
      const stitches = a.stitches ?? [];
      const avg = (key) => (stitches.length ? stitches.reduce((s, x) => s + (x[key] || 0), 0) / stitches.length : 0);
      return [
        a.id,
        a.finishedAt,
        a.student ?? '',
        a.group ?? '',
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
