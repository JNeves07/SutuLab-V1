import { CATEGORIES } from '../core/rubric.js';
import { formatDuration } from '../core/scoring.js';

const SETTINGS_KEY = 'sutulab.v1.settings';
const LEGACY_SETTINGS_KEY = 'skinsut.v1.settings';

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function medalClass(medal) {
  if (medal?.id === 'ouro') return 'medal';
  if (medal?.id === 'prata') return 'medal prata';
  if (medal?.id === 'bronze') return 'medal bronze';
  return 'medal dev';
}

const MEDAL_ICON = { ouro: '1º', prata: '2º', bronze: '3º', dev: 'EM', reprovado: '!' };

export class UI {
  constructor({ store, audio, onStart, onMenu, onQualityChange }) {
    this.store = store;
    this.audio = audio;
    this.onStart = onStart;
    this.onMenu = onMenu;
    this.onQualityChange = onQualityChange;

    this.el = {
      overlay: document.getElementById('overlay'),
      results: document.getElementById('results'),
      resultsContent: document.getElementById('results-content'),
      topbar: document.getElementById('topbar'),
      toast: document.getElementById('toast'),
      modeChip: document.getElementById('mode-chip'),
      quality: document.getElementById('sel-quality'),
      input: document.getElementById('sel-input'),
      student: document.getElementById('inp-student'),
      group: document.getElementById('inp-group'),
    };

    this.toastTimer = null;
    this.settings = this.loadSettings();
    this.el.quality.value = this.settings.quality ?? 'auto';
    this.el.input.value = this.settings.input ?? 'mouse';
    this.el.student.value = this.settings.student ?? '';
    this.el.group.value = this.settings.group ?? '';

    document.getElementById('btn-start').addEventListener('click', () => this.start());
    document.getElementById('btn-ranking').addEventListener('click', () => this.showRanking());
    document.getElementById('btn-instructor').addEventListener('click', () => this.showInstructor());
    document.getElementById('btn-about').addEventListener('click', () => this.showAbout());
    document.getElementById('btn-privacy').addEventListener('click', () => this.showPrivacy());
    document.getElementById('btn-terms').addEventListener('click', () => this.showTerms());
    document.getElementById('btn-close-results').addEventListener('click', () => this.closeResults());
    document.getElementById('btn-help').addEventListener('click', () => this.showAbout());
    document.getElementById('btn-menu').addEventListener('click', () => this.onMenu?.());
    document.getElementById('btn-quality').addEventListener('click', () => {
      const order = ['baixo', 'medio', 'alto'];
      const current = this.settings.quality === 'auto' ? 'medio' : this.settings.quality;
      const next = order[(order.indexOf(current) + 1) % order.length];
      this.settings.quality = next;
      this.saveSettings();
      this.el.quality.value = next;
      this.onQualityChange?.(next);
      this.toast(`Qualidade gráfica: ${next === 'baixo' ? 'baixa' : next === 'medio' ? 'média' : 'alta'}`, 'ok');
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (!this.el.results.classList.contains('hidden')) this.closeResults();
      }
      if (event.key === 'h' || event.key === 'H') this.showAbout();
    });

    this.el.results.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      this.handleAction(btn.dataset.action, btn);
    });
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY) ?? localStorage.getItem(LEGACY_SETTINGS_KEY);
      return JSON.parse(raw || '{}');
    } catch {
      return {};
    }
  }

  saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* ignore */
    }
  }

  start() {
    this.audio.ensure();
    const quality = this.el.quality.value;
    const inputMode = this.el.input.value;
    const student = this.el.student.value.trim().slice(0, 60);
    const group = this.el.group.value.trim().slice(0, 40);
    this.settings.quality = quality;
    this.settings.input = inputMode;
    this.settings.student = student;
    this.settings.group = group;
    this.saveSettings();
    this.hideOverlays();
    this.setRunning(true);
    this.setMode(inputMode);
    this.onStart?.({ quality, inputMode, student, group });
  }

  setRunning(running) {
    this.el.topbar.classList.toggle('hidden', !running);
  }

  setMode(mode) {
    const labels = { mouse: 'Mouse / teclado', mesa: 'Mesa digitalizadora', vr: 'Óculos VR (WebXR)' };
    this.el.modeChip.textContent = labels[mode] ?? mode;
  }

  hideOverlays() {
    this.el.overlay.classList.add('hidden');
    this.el.results.classList.add('hidden');
  }

  showStart() {
    this.el.overlay.classList.remove('hidden');
    this.el.results.classList.add('hidden');
    this.setRunning(false);
  }

  toast(message, tone = 'ok', duration = 3800) {
    const el = this.el.toast;
    el.textContent = message;
    el.className = `toast show ${tone}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.className = 'toast';
    }, duration);
  }

  openResults(html) {
    this.el.resultsContent.innerHTML = html;
    this.el.results.classList.remove('hidden');
    this.el.results.scrollTop = 0;
  }

  closeResults() {
    this.el.results.classList.add('hidden');
  }

  // ------------------------------------------------------------- resultados
  showResults(attempt) {
    const medal = attempt.medal ?? { label: 'Sem classificação', id: 'dev' };
    const criticals = attempt.criticals ?? [];
    const stitches = attempt.stitches ?? [];
    const best = this.store.best();
    const isBest = best && attempt.id === best.id;

    const categoryHtml = (attempt.categories ?? CATEGORIES.map((c) => ({
      id: c.id, name: c.name, score: 0, max: c.max, percent: 0,
    })))
      .map(
        (cat) => `
        <div class="cat-row">
          <div>
            <div>${esc(cat.name)}</div>
            <div class="cat-bar"><i style="width:${cat.percent}%"></i></div>
          </div>
          <b>${cat.score} / ${cat.max}</b>
        </div>`
      )
      .join('');

    const stitchHtml = stitches.length
      ? `
      <table class="stitch-table">
        <thead>
          <tr>
            <th>#</th><th>Ângulo</th><th>Profund.</th><th>Bordas (E/S)</th>
            <th>Simetria</th><th>Tensão</th>
          </tr>
        </thead>
        <tbody>
          ${stitches
            .map(
              (s, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${Math.round(s.angleDeg)}°</td>
              <td>${Number(s.depthMm).toFixed(1)} mm</td>
              <td>${Number(s.entryDistanceMm).toFixed(1)} / ${Number(s.exitDistanceMm).toFixed(1)} mm</td>
              <td>${Number(s.symmetryDiffMm).toFixed(1)} mm</td>
              <td>${Math.round((s.tension ?? 0) * 100)}%</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`
      : '';

    const criticalHtml = criticals.length
      ? `<div class="crit-box">
          <h3>Erros críticos: aprovação bloqueada</h3>
          <ul>${criticals.map((c) => `<li>${esc(c.label)}</li>`).join('')}</ul>
        </div>`
      : '';

    const delta =
      attempt.delta == null
        ? ''
        : `<div class="stat"><span>Variação</span><b style="color:${attempt.delta >= 0 ? '#0b7a70' : '#b83b3b'}">${attempt.delta >= 0 ? '+' : ''}${attempt.delta}</b></div>`;

    this.openResults(`
      <div class="result-head">
        <div class="${medalClass(medal)}">${MEDAL_ICON[medal.id] ?? 'EM'}</div>
        <div class="result-title">
          <h2>${esc(medal.label)}${isBest ? ' · melhor resultado' : ''}</h2>
          <p>${esc(attempt.caseTitle ?? 'Sutura simples')} · tentativa ${attempt.attemptNumber ?? 1} · ${esc(new Date(attempt.finishedAt).toLocaleString('pt-BR'))}</p>
          ${attempt.student || attempt.group ? `<p style="margin-top:2px">Aluno: <b>${esc(attempt.student || 'não informado')}</b>${attempt.group ? ` · Turma: <b>${esc(attempt.group)}</b>` : ''}</p>` : ''}
          <div class="score-big">${attempt.total}<small>/ ${attempt.max} · ${attempt.percent}%</small></div>
        </div>
      </div>

      <div class="result-stats">
        <div class="stat"><span>Duração</span><b>${formatDuration(attempt.durationS ?? 0)}</b></div>
        <div class="stat"><span>Pontos executados</span><b>${stitches.length}</b></div>
        <div class="stat"><span>Erros críticos</span><b style="color:${criticals.length ? '#b83b3b' : '#0b7a70'}">${criticals.length}</b></div>
        ${delta || `<div class="stat"><span>Tentativa</span><b>#${attempt.attemptNumber ?? 1}</b></div>`}
      </div>

      ${criticalHtml}

      <h3 style="font-size:14px;color:#567184;margin:0 0 10px;letter-spacing:.04em;text-transform:uppercase">Desempenho por domínio</h3>
      <div class="cat-list">${categoryHtml}</div>

      ${stitchHtml}

      <div class="result-actions">
        <button class="primary" type="button" data-action="again">Nova tentativa</button>
        <button type="button" data-action="json">Exportar JSON</button>
        <button type="button" data-action="print">Imprimir / PDF</button>
        <button type="button" data-action="csv">Exportar CSV</button>
        <button type="button" data-action="ranking">Ranking</button>
        <button type="button" data-action="menu">Menu</button>
      </div>
    `);
  }

  handleAction(action, btn) {
    const attempt = this.store.list().at(-1);
    switch (action) {
      case 'again':
        this.closeResults();
        this.onStart?.({ quality: this.settings.quality ?? 'auto', inputMode: this.settings.input ?? 'mouse' });
        break;
      case 'json':
        if (attempt) this.download(`sutulab-${attempt.id}.json`, JSON.stringify(attempt, null, 2), 'application/json');
        this.toast('Relatório JSON exportado.', 'ok');
        break;
      case 'csv':
        this.download(`sutulab-tentativas-${Date.now()}.csv`, `\uFEFF${this.store.toCSV()}`, 'text/csv');
        this.toast('CSV exportado com todas as tentativas.', 'ok');
        break;
      case 'print':
        if (attempt) this.printAttempt(attempt);
        break;
      case 'ranking':
        this.showRanking();
        break;
      case 'instructor':
        this.showInstructor();
        break;
      case 'import':
        this.importHistory();
        break;
      case 'menu':
        this.closeResults();
        this.onMenu?.();
        break;
      case 'clear':
        if (window.confirm('Apagar todo o histórico local de tentativas?')) {
          this.store.clear();
          this.showRanking();
        }
        break;
      case 'close-ranking':
        this.closeResults();
        break;
      default:
        break;
    }
  }

  download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  printAttempt(attempt) {
    const w = window.open('', '_blank');
    if (!w) {
      this.toast('Permita pop-ups para imprimir o relatório.', 'warn');
      return;
    }
    const categories = (attempt.categories ?? [])
      .map((c) => `<tr><td>${esc(c.name)}</td><td>${c.score}</td><td>${c.max}</td><td>${c.percent}%</td></tr>`)
      .join('');
    const criticals = (attempt.criticals ?? []).map((c) => `<li>${esc(c.label)}</li>`).join('');
    const stitches = (attempt.stitches ?? [])
      .map(
        (s, i) => `<tr><td>${i + 1}</td><td>${Math.round(s.angleDeg)}°</td><td>${Number(s.depthMm).toFixed(1)} mm</td>
        <td>${Number(s.entryDistanceMm).toFixed(1)} / ${Number(s.exitDistanceMm).toFixed(1)} mm</td>
        <td>${Number(s.symmetryDiffMm).toFixed(1)} mm</td><td>${Math.round((s.tension ?? 0) * 100)}%</td></tr>`
      )
      .join('');

    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <title>SutuLab · Relatório</title>
      <style>
        body{font-family:"Segoe UI",system-ui,sans-serif;color:#16324a;margin:36px;line-height:1.45}
        h1{margin:0 0 4px;font-size:24px} .sub{color:#567184;font-size:13px;margin-bottom:22px}
        .score{font-size:42px;font-weight:800;margin:14px 0;color:#0b7a70}
        table{width:100%;border-collapse:collapse;font-size:12px;margin:10px 0 22px}
        th,td{border-bottom:1px solid #cfe0e8;padding:7px 6px;text-align:left}
        th{color:#567184;font-size:11px;text-transform:uppercase}
        h2{font-size:15px;margin:22px 0 4px;color:#16324a}
        ul{font-size:13px}
        .crit{border:1px solid #e1b4b4;background:#fff5f5;padding:10px 14px;border-radius:8px}
        .foot{margin-top:28px;font-size:11px;color:#567184}
        @media print{button{display:none}}
      </style></head><body>
      <h1>SutuLab · Relatório de treinamento</h1>
      <div class="sub">${esc(attempt.caseTitle ?? 'Sutura simples')} · ${esc(new Date(attempt.finishedAt).toLocaleString('pt-BR'))} · tentativa ${attempt.attemptNumber ?? 1}</div>
      ${attempt.student || attempt.group ? `<div class="sub">Aluno: <b>${esc(attempt.student || 'não informado')}</b>${attempt.group ? ` · Turma: <b>${esc(attempt.group)}</b>` : ''}</div>` : ''}
      <div class="score">${attempt.total} / ${attempt.max} · ${attempt.percent}%</div>
      <strong>Classificação: ${esc(attempt.medal?.label ?? '')}</strong>
      <p>Duração: ${formatDuration(attempt.durationS ?? 0)} · Pontos executados: ${(attempt.stitches ?? []).length} · Erros críticos: ${(attempt.criticals ?? []).length}</p>
      ${criticals ? `<div class="crit"><b>Erros críticos</b><ul>${criticals}</ul></div>` : ''}
      <h2>Desempenho por domínio</h2>
      <table><thead><tr><th>Domínio</th><th>Pontos</th><th>Máximo</th><th>%</th></tr></thead><tbody>${categories}</tbody></table>
      ${stitches ? `<h2>Pontos executados</h2><table><thead><tr><th>#</th><th>Ângulo</th><th>Profundidade</th><th>Bordas E/S</th><th>Simetria</th><th>Tensão</th></tr></thead><tbody>${stitches}</tbody></table>` : ''}
      <div class="foot">Simulação educacional. Não substitui avaliação clínica real nem habilitação profissional.<br>
      SutuLab · V1 · matriz de 1.000 pontos sujeita a validação pedagógica.</div>
      <button onclick="window.print()" style="margin-top:18px;padding:10px 18px;font:inherit">Imprimir</button>
      <script>setTimeout(()=>window.print(),450)<\/script>
      </body></html>`);
    w.document.close();
  }

  // ---------------------------------------------------------------- ranking
  showRanking() {
    const ranking = this.store.ranking(20);
    const summary = this.store.summary();
    const rows = ranking
      .map(
        (a, i) => `
        <tr>
          <td>${i + 1}º</td>
          <td>${esc(a.student || '—')}</td>
          <td>${esc(new Date(a.finishedAt).toLocaleString('pt-BR'))}</td>
          <td>${esc(a.medal?.label ?? '')}</td>
          <td>${formatDuration(a.durationS ?? 0)}</td>
          <td>${(a.criticals ?? []).length}</td>
          <td><b>${a.total}</b></td>
        </tr>`
      )
      .join('');

    this.openResults(`
      <h2 style="margin:0 0 6px">Ranking de treinamento</h2>
      <p style="color:#567184;font-size:13px;margin:0 0 18px">
        ${summary.count} tentativa(s) · média ${summary.average} pts · melhor ${summary.best?.total ?? 0} pts ·
        ${summary.approvedRate}% com classificação Ouro/Prata/Bronze
      </p>
      ${ranking.length
        ? `<table class="rank-table"><thead><tr><th>#</th><th>Aluno</th><th>Data</th><th>Medalha</th><th>Tempo</th><th>Críticos</th><th>Pontos</th></tr></thead><tbody>${rows}</tbody></table>`
        : '<div class="empty">Nenhuma tentativa registrada ainda. Conclua o treinamento para entrar no ranking.</div>'}
      <div class="result-actions" style="margin-top:20px">
        <button class="primary" type="button" data-action="menu">Voltar ao início</button>
        <button type="button" data-action="instructor">Painel do instrutor</button>
        <button type="button" data-action="csv" ${ranking.length ? '' : 'disabled'}>Exportar CSV</button>
        <button type="button" data-action="import">Importar JSON</button>
        <button type="button" data-action="clear" ${ranking.length ? '' : 'disabled'}>Limpar histórico</button>
      </div>
      <p style="color:#567184;font-size:11px;margin-top:14px">
        Histórico local (este navegador). O painel do instrutor agrupa por aluno e permite exportar ou importar a turma inteira.
      </p>
    `);
  }

  // ------------------------------------------------------- painel do instrutor
  showInstructor() {
    const groups = this.store.byStudent();
    const summary = this.store.summary();
    const rows = groups
      .map(
        (g) => `
        <tr>
          <td>${esc(g.student)}</td>
          <td>${esc(g.group || '—')}</td>
          <td>${g.count}</td>
          <td><b>${g.best}</b></td>
          <td>${g.average}</td>
          <td>${g.approvedRate}%</td>
          <td>${g.last ? esc(new Date(g.last).toLocaleDateString('pt-BR')) : '—'}</td>
        </tr>`
      )
      .join('');

    this.openResults(`
      <h2 style="margin:0 0 6px">Painel do instrutor</h2>
      <p style="color:#567184;font-size:13px;margin:0 0 18px">
        ${groups.length} aluno(s) · ${summary.count} tentativa(s) · média geral ${summary.average} pts ·
        ${summary.approvedRate}% com classificação Ouro/Prata/Bronze
      </p>
      ${groups.length
        ? `<table class="rank-table"><thead><tr><th>Aluno</th><th>Turma</th><th>Tentativas</th><th>Melhor</th><th>Média</th><th>Aprovação</th><th>Última</th></tr></thead><tbody>${rows}</tbody></table>`
        : '<div class="empty">Nenhuma tentativa registrada. Peça ao aluno para informar o nome antes de iniciar o treinamento.</div>'}
      <div class="result-actions" style="margin-top:20px">
        <button class="primary" type="button" data-action="menu">Voltar ao início</button>
        <button type="button" data-action="ranking">Ranking individual</button>
        <button type="button" data-action="csv" ${groups.length ? '' : 'disabled'}>Exportar CSV</button>
        <button type="button" data-action="import">Importar JSON</button>
        <button type="button" data-action="clear" ${groups.length ? '' : 'disabled'}>Limpar histórico</button>
      </div>
      <p style="color:#567184;font-size:11px;margin-top:14px">
        Os dados ficam neste navegador. Para levar a turma para outro computador, exporte o CSV ou o JSON
        e importe no mesmo painel da outra máquina.
      </p>
    `);
  }

  importHistory() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const records = Array.isArray(data)
          ? data
          : Array.isArray(data?.attempts)
            ? data.attempts
            : data && typeof data.total === 'number'
              ? [data]
              : null;
        const result = this.store.importRecords(records);
        this.toast(
          `${result.added} tentativa(s) importada(s); ${result.skipped} ignorada(s).`,
          result.added ? 'ok' : 'warn',
          6000
        );
        this.showInstructor();
      } catch (err) {
        this.toast(`Não foi possível importar: ${err.message}`, 'error', 7000);
      }
    });
    input.click();
  }

  // ------------------------------------------------------------------ ajuda
  showAbout() {
    this.openResults(`
      <h2 style="margin:0 0 8px">Como funciona</h2>
      <p style="color:#3d5a70;font-size:13.5px;line-height:1.65;margin:0 0 14px">
        Execute as 10 etapas do protocolo de sutura simples. A plataforma registra cada ação,
        mede a técnica dos pontos e aplica a matriz de 1.000 pontos. Erros críticos
        (consentimento, assepsia, material, registro) bloqueiam a aprovação.
      </p>
      <div class="result-stats" style="grid-template-columns:repeat(2,1fr)">
        <div class="stat"><span>Mouse / mesa digitalizadora</span><b style="font-size:13px">Clique nos objetos e painéis. Arraste as barras de ajuste.</b></div>
        <div class="stat"><span>VR (WebXR)</span><b style="font-size:13px">Aponte o controle e aperte o gatilho. O raio funciona como a caneta.</b></div>
        <div class="stat"><span>Pontuação</span><b style="font-size:13px">Ouro 900+ · Prata 750+ · Bronze 600+ · sem erro crítico.</b></div>
        <div class="stat"><span>Dados</span><b style="font-size:13px">Tentativas salvas localmente. Exporte JSON, CSV ou PDF.</b></div>
      </div>
      <h3 style="font-size:14px;color:#567184;margin:18px 0 8px">Etapas avaliadas</h3>
      <ol style="color:#345268;font-size:13px;line-height:1.7;margin:0 0 16px;padding-left:20px">
        <li>Avaliação inicial e elegibilidade</li>
        <li>Comunicação e consentimento</li>
        <li>Preparo do ambiente e materiais</li>
        <li>Assepsia, paramentação e limpeza</li>
        <li>Anestesia infiltrativa</li>
        <li>Planejamento da sutura</li>
        <li>Execução do ponto simples</li>
        <li>Confecção do nó</li>
        <li>Finalização e cobertura</li>
        <li>Documentação e orientações</li>
      </ol>
      <p style="color:#567184;font-size:11.5px;line-height:1.6;margin:0">
        Simulação educacional. Não confundir desempenho em simulação com habilitação profissional
        (Res. Cofen 731/2023). Conteúdo de referência: Coren-SP, Boas Práticas em Sutura Simples (2025).
      </p>
      <div class="result-actions" style="margin-top:18px">
        <button class="primary" type="button" data-action="close-ranking">Entendi</button>
      </div>
    `);
  }

  // ------------------------------------------------------- privacidade e termos
  showPrivacy() {
    this.openResults(`
      <h2 style="margin:0 0 8px">Política de privacidade</h2>
      <p style="color:#3d5a70;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        Esta versão do SutuLab é uma aplicação estática. Não há cadastro, login,
        anúncios, cookies de rastreamento nem envio de dados para servidor.
      </p>
      <h3 style="font-size:14px;color:#567184;margin:18px 0 8px">Dados guardados no navegador</h3>
      <p style="color:#345268;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        As tentativas ficam em <code>sutulab.v1.attempts</code> e as preferências em
        <code>sutulab.v1.settings</code>, ambas no <code>localStorage</code> deste navegador.
        O registro inclui data, duração, dispositivo, qualidade gráfica, pontuação, medalha,
        erros críticos, omissões e métricas dos pontos.
      </p>
      <h3 style="font-size:14px;color:#567184;margin:18px 0 8px">Controle do usuário</h3>
      <p style="color:#345268;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        O histórico pode ser apagado em Ranking, no botão Limpar histórico, ou pela limpeza
        dos dados do site no navegador. As exportações JSON, CSV e PDF são geradas localmente,
        no próprio dispositivo.
      </p>
      <h3 style="font-size:14px;color:#567184;margin:18px 0 8px">Publicação institucional</h3>
      <p style="color:#345268;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        Se esta cópia for publicada por uma instituição, o responsável deve informar o domínio,
        o canal de contato do encarregado de dados e eventuais ferramentas de análise que venham
        a ser adicionadas. Esta V1 não inclui analytics.
      </p>
      <div class="result-actions" style="margin-top:18px">
        <button class="primary" type="button" data-action="close-ranking">Entendi</button>
      </div>
    `);
  }

  showTerms() {
    this.openResults(`
      <h2 style="margin:0 0 8px">Termos de uso</h2>
      <p style="color:#3d5a70;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        O SutuLab é um simulador educacional de sutura simples. Ele não substitui
        treinamento supervisionado, avaliação clínica real nem habilitação profissional.
      </p>
      <h3 style="font-size:14px;color:#567184;margin:18px 0 8px">Uso pretendido</h3>
      <p style="color:#345268;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        A ferramenta apoia o estudo do protocolo em 10 etapas e a prática de decisões técnicas
        em ambiente virtual. O desempenho no simulador não certifica competência clínica.
      </p>
      <h3 style="font-size:14px;color:#567184;margin:18px 0 8px">Matriz de avaliação</h3>
      <p style="color:#345268;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        A matriz de 1.000 pontos é uma proposta pedagógica. Antes de uso institucional, deve
        passar por validação de especialistas e alinhamento ao protocolo assistencial local.
      </p>
      <h3 style="font-size:14px;color:#567184;margin:18px 0 8px">Responsabilidade e referências</h3>
      <p style="color:#345268;font-size:13.5px;line-height:1.7;margin:0 0 14px">
        O uso é de responsabilidade do usuário e da instituição de ensino. Conteúdo de referência:
        Coren-SP, Boas Práticas em Sutura Simples (2025), e Resolução Cofen nº 731/2023.
      </p>
      <div class="result-actions" style="margin-top:18px">
        <button class="primary" type="button" data-action="close-ranking">Entendi</button>
      </div>
    `);
  }
}
