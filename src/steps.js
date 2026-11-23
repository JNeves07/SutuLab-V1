import * as THREE from 'three';
import {
  CASE,
  CLINICAL_QUESTIONS,
  COMMUNICATION_ACTIONS,
  PATIENT_LINES,
  MATERIALS,
  PLANNING_CHOICES,
  NEEDLE_GRIP_OPTIONS,
  DOCUMENTATION_ITEMS,
  DISCHARGE_ITEMS,
  STEP_TITLES,
} from './core/case.js';
import { evaluateStitch, scoreKnotTension } from './core/scoring.js';
import { REQUIRED_MATERIALS } from './core/rubric.js';

const content = (step, title, extra) => ({
  kicker: `ETAPA ${step} DE 10 · ${STEP_TITLES[step - 1]}`,
  title,
  ...extra,
});

const feedbackContent = (step, correct, text, buttonLabel, tone) =>
  content(step, correct ? 'Correto' : 'Reveja este ponto', {
    body: [text],
    tone: correct ? 'success' : 'danger',
    buttons: [{ id: 'next', label: buttonLabel, kind: 'primary' }],
  });

const tensionLabel = (tension) => {
  if (tension < 0.35) return 'Tensão baixa: risco de afastamento das bordas.';
  if (tension > 0.85) return 'Tensão alta: risco de isquemia e necrose.';
  return 'Aproximação adequada, com eversão discreta.';
};

/**
 * Cria as 10 etapas do protocolo. Chamado a cada nova tentativa para zerar
 * todo o estado interno.
 */
export function createSteps(app) {
  const plan = CASE.plan;
  const total = plan.stitchCount;
  const isVR = () => app.inputMode === 'vr' && app.renderer.xr.isPresenting;
  const vrNote = (desktop, vr) => (isVR() ? vr : desktop);

  const steps = [];

  // =====================================================================
  // 1 · AVALIAÇÃO INICIAL
  // =====================================================================
  steps.push({
    id: 'clinica',
    title: STEP_TITLES[0],
    enter() {
      this.inspected = false;
      this.qi = 0;
      this.showPrompt();
      app.skin.setEnabled(true);
      app.skin.setGuides(false);
      app.skin.setOnSelect((m) => this.inspect(m));
      app.patientHide();
      app.setHint('Clique sobre o modelo de pele para examinar a ferida.');
    },
    exit() {
      app.skin.setEnabled(false);
      app.skin.setOnSelect(null);
    },
    showPrompt() {
      app.setBoard(
        content(1, 'Inspecione a ferida', {
          body: [
            'Clique sobre o modelo de pele para examinar a lesão. Observe localização, extensão, profundidade, bordas e sinais de infecção.',
          ],
          buttons: [{ id: 'ficha', label: 'Ficha do paciente', kind: 'ghost' }],
          note: 'Ferida no antebraço direito, com sangramento controlado.',
        })
      );
    },
    inspect() {
      if (this.inspected) return;
      this.inspected = true;
      app.sound.ok();
      app.award('clinica.identificar', 1, 'Ferida inspecionada');
      app.toast('Ferida: 6,5 cm · bordas regulares · sem sinais de infecção.', 'ok');
      app.setHint('Inspeção concluída. Responda à avaliação clínica.');
      app.skin.setEnabled(false);
      this.ask(0);
    },
    ask(index) {
      this.qi = index;
      const q = CLINICAL_QUESTIONS[index];
      app.setBoard(
        content(1, q.title, {
          body: q.body,
          buttons: q.options.map((o) => ({ id: `opt:${o.id}`, label: o.label, kind: 'ghost' })),
          note: 'A conduta compõe a avaliação clínica e a elegibilidade.',
        })
      );
      app.setHint(`Avaliação clínica · pergunta ${index + 1} de ${CLINICAL_QUESTIONS.length}.`);
    },
    action(id) {
      if (id === 'ficha') {
        app.setBoard(
          content(1, 'Ficha do paciente', {
            body: [
              `${CASE.patient.name}, ${CASE.patient.age} anos. ${CASE.patient.complaint}.`,
              `${CASE.patient.allergies}. ${CASE.patient.comorbidities}.`,
              `${CASE.patient.medications}. ${CASE.patient.fasting}. ${CASE.wound.tetanus}.`,
            ],
            buttons: [{ id: 'voltar', label: 'Voltar à inspeção', kind: 'ghost' }],
          })
        );
        return;
      }
      if (id === 'voltar') {
        this.showPrompt();
        return;
      }
      if (id.startsWith('opt:')) {
        this.answer(id.slice(4));
        return;
      }
      if (id === 'next') {
        if (this.qi + 1 < CLINICAL_QUESTIONS.length) this.ask(this.qi + 1);
        else this.summary();
        return;
      }
      if (id === 'avancar') {
        app.nextStep();
      }
    },
    answer(optionId) {
      const q = CLINICAL_QUESTIONS[this.qi];
      const option = q.options.find((o) => o.id === optionId);
      if (!option) return;
      const fraction = q.id === 'elegibilidade' ? 1 : 0.5;
      const correct = Boolean(option.correct);

      app.award(q.item, correct ? fraction : 0, correct ? 'Resposta correta' : `Resposta incorreta (${option.label})`);
      if (correct) app.sound.ok();
      else app.sound.error();
      app.logEvent(correct ? 'answer_ok' : 'answer_error', `${q.id}: ${option.label}`);

      const isLast = this.qi + 1 >= CLINICAL_QUESTIONS.length;
      app.setBoard(
        feedbackContent(1, correct, option.feedback, isLast ? 'Ver resumo' : 'Próxima pergunta', correct ? 'success' : 'danger')
      );
    },
    summary() {
      app.setBoard(
        content(1, 'Avaliação concluída', {
          body: [
            'Ferida incisa limpa, 6,5 cm, sem sinais de infecção e sem exposição de estruturas profundas.',
            'Conduta: sutura simples, dentro do escopo autorizado ao enfermeiro, conforme protocolo institucional.',
          ],
          tone: 'success',
          buttons: [{ id: 'avancar', label: 'Ir para comunicação', kind: 'primary' }],
          note: 'Risco de infecção controlado; vacinação antitetânica em dia.',
        })
      );
    },
  });

  // =====================================================================
  // 2 · COMUNICAÇÃO E CONSENTIMENTO
  // =====================================================================
  steps.push({
    id: 'comunicacao',
    title: STEP_TITLES[1],
    enter() {
      this.done = new Set();
      this.consent = false;
      app.patientSay(PATIENT_LINES.greeting);
      app.setHint('Converse com o paciente antes de tocar na ferida.');
      this.render();
    },
    exit() {
      app.patientHide();
    },
    render() {
      const all = this.done.size === COMMUNICATION_ACTIONS.length;
      app.setBoard(
        content(2, 'Comunicação e consentimento', {
          body: ['Apresente-se, explique o procedimento, verifique informações e obtenha o consentimento.'],
          items: COMMUNICATION_ACTIONS.map((action) => ({
            id: `say:${action.id}`,
            label: action.label,
            hint: `${action.points} pts`,
            done: this.done.has(action.id),
          })),
          buttons: [
            all
              ? { id: 'avancar', label: 'Ir para o preparo', kind: 'primary' }
              : { id: 'iniciar', label: 'Iniciar procedimento', kind: 'ghost', hint: 'Só após o consentimento' },
          ],
          note: 'O consentimento informado é obrigatório antes de qualquer contato com a ferida.',
        })
      );
    },
    action(id) {
      if (id.startsWith('say:')) {
        const key = id.slice(4);
        const action = COMMUNICATION_ACTIONS.find((a) => a.id === key);
        if (!action || this.done.has(key)) return;
        this.done.add(key);
        if (key === 'consentimento') this.consent = true;
        app.award(action.item, 1, action.label);
        app.patientSay(action.say);
        app.sound.ok();
        app.setHint(action.label);
        this.render();
        return;
      }
      if (id === 'iniciar') {
        if (!this.consent) {
          app.critical('sem_consentimento');
          app.patientSay(PATIENT_LINES.noConsent);
          app.sound.error();
          app.toast('Pare: o paciente não consentiu. Explique e obtenha autorização.', 'error', 5200);
          return;
        }
        this.finish();
        return;
      }
      if (id === 'avancar') {
        if (!this.consent) {
          app.toast('Obtenha o consentimento antes de avançar.', 'warn');
          return;
        }
        this.finish();
      }
    },
    finish() {
      for (const action of COMMUNICATION_ACTIONS) {
        if (!this.done.has(action.id)) app.omit(action.item, 'Não realizado');
      }
      app.nextStep();
    },
  });

  // =====================================================================
  // 3 · PREPARO DO AMBIENTE E MATERIAIS
  // =====================================================================
  steps.push({
    id: 'preparo',
    title: STEP_TITLES[2],
    enter() {
      this.phase = 0;
      this.bancada = false;
      this.esterilidade = false;
      this.epis = false;
      this.picked = new Set();
      app.skin.setGuides(false);
      app.tray.clearSelection();
      app.tray.setEnabled(false);
      app.setHint('Organize a bancada e selecione os materiais na bandeja.');
      this.renderSetup();
    },
    exit() {
      app.tray.setEnabled(false);
      app.tray.setHighlighted([]);
    },
    renderSetup() {
      app.setBoard(
        content(3, 'Organize a bancada', {
          body: ['Prepare o ambiente e confira os pacotes antes de abrir qualquer material estéril.'],
          buttons: [
            { id: 'bancada', label: this.bancada ? 'Bancada organizada' : 'Organizar bancada', kind: 'ghost', disabled: this.bancada },
            { id: 'esterilidade', label: this.esterilidade ? 'Integridade conferida' : 'Conferir validade e integridade', kind: 'ghost', disabled: this.esterilidade },
            { id: 'epis', label: this.epis ? 'EPIs separados' : 'Separar EPIs', kind: 'ghost', disabled: this.epis },
            { id: 'materiais', label: 'Abrir bandeja de materiais', kind: 'primary' },
          ],
          progress: {
            label: 'Preparo do ambiente',
            value: [this.bancada, this.esterilidade, this.epis].filter(Boolean).length / 3,
          },
        })
      );
    },
    renderMaterials() {
      this.phase = 1;
      app.tray.setEnabled(true);
      app.tray.clearSelection();
      app.tray.setHighlighted([]);
      app.setHint('Clique nos objetos da bandeja. Cuidado com os distratores.');
      app.setBoard(
        content(3, 'Selecione os materiais', {
          body: ['Clique nos objetos necessários para o procedimento na bandeja à direita.'],
          items: REQUIRED_MATERIALS.map((id) => ({
            id: `mat:${id}`,
            label: MATERIALS[id].label,
            done: this.picked.has(id),
          })),
          progress: {
            label: 'Materiais corretos',
            value: this.picked.size / REQUIRED_MATERIALS.length,
          },
          note: 'Itens não estéreis e materiais fora do kit comprometem a segurança.',
          buttons:
            this.picked.size === REQUIRED_MATERIALS.length
              ? [{ id: 'avancar', label: 'Ir para assepsia', kind: 'primary' }]
              : [],
        })
      );
    },
    onTray(id, selected) {
      if (this.phase !== 1) return;
      const material = MATERIALS[id];
      if (!material) return;

      if (!selected) {
        if (this.picked.has(id)) {
          this.picked.delete(id);
          app.penalize('preparo.materiais', 1 / REQUIRED_MATERIALS.length, 'Material correto desmarcado');
          this.renderMaterials();
        }
        return;
      }

      if (this.picked.has(id)) return;
      if (material.correct) {
        this.picked.add(id);
        app.award('preparo.materiais', 1 / REQUIRED_MATERIALS.length, material.label);
        app.sound.ok();
        app.toast(`${material.label} selecionado.`, 'ok', 1800);
        this.renderMaterials();
      } else {
        app.penalize('preparo.materiais', 0.04, `${material.label} é inadequado`);
        app.tray.deselect(id);
        app.sound.error();
        app.toast(`${material.label}: material inadequado para este procedimento.`, 'error');
        app.logEvent('material_error', material.label);
        this.renderMaterials();
      }
    },
    action(id) {
      if (id === 'bancada' && !this.bancada) {
        this.bancada = true;
        app.award('preparo.bancada', 1, 'Bancada organizada');
        app.sound.click();
        this.renderSetup();
        return;
      }
      if (id === 'esterilidade' && !this.esterilidade) {
        this.esterilidade = true;
        app.award('preparo.esterilidade', 1, 'Integridade e validade conferidas');
        app.sound.click();
        this.renderSetup();
        return;
      }
      if (id === 'epis' && !this.epis) {
        this.epis = true;
        app.award('preparo.epis', 1, 'EPIs separados');
        app.sound.click();
        this.renderSetup();
        return;
      }
      if (id === 'materiais' && this.phase === 0) {
        if (!this.bancada || !this.esterilidade || !this.epis) {
          app.toast('Conclua a organização, a conferência e a separação de EPIs antes de abrir a bandeja.', 'warn', 4600);
          return;
        }
        this.renderMaterials();
        return;
      }
      if (id === 'avancar') {
        for (const material of REQUIRED_MATERIALS) {
          if (!this.picked.has(material)) app.omit('preparo.materiais', `Material ausente: ${MATERIALS[material].label}`);
        }
        app.nextStep();
      }
    },
  });

  // =====================================================================
  // 4 · ASSEPSIA, PARAMENTAÇÃO E LIMPEZA
  // =====================================================================
  steps.push({
    id: 'assepsia',
    title: STEP_TITLES[3],
    enter() {
      this.phase = 0;
      this.epis = new Set();
      app.tray.setEnabled(false);
      app.tray.clearSelection();
      app.tray.setHighlighted([]);
      app.showSterileField(false);
      app.setHint('Higienize as mãos antes de paramentar.');
      this.higiene();
    },
    exit() {
      app.tray.setEnabled(false);
    },
    progress(value) {
      return { label: 'Assepsia', value };
    },
    higiene() {
      app.setBoard(
        content(4, 'Higienização das mãos', {
          body: ['Realize a higienização conforme protocolo. Segure o botão até completar o anel.'],
          buttons: [{ id: 'higiene', label: 'Higienizar as mãos (segure)', kind: 'primary', hold: 1600 }],
          progress: this.progress(0.05),
          note: 'Segure o botão até o anel de progresso completar.',
        })
      );
    },
    paramentacao() {
      const order = [
        { id: 'gorro', label: 'Gorro' },
        { id: 'mascara', label: 'Máscara cirúrgica' },
        { id: 'avental', label: 'Avental' },
        { id: 'luva_esteril', label: 'Luvas estéreis' },
      ];
      this.epiList = order;
      this.renderParamentacao();
    },
    renderParamentacao() {
      const glovesOn = this.epis.has('luva_esteril');
      app.setBoard(
        content(4, 'Paramentação', {
          body: ['Coloque os EPIs na sequência: gorro, máscara, avental e, por último, as luvas estéreis.'],
          items: this.epiList.map((epi) => ({
            id: `epi:${epi.id}`,
            label: epi.label,
            done: this.epis.has(epi.id),
          })),
          buttons: glovesOn
            ? [{ id: 'campo', label: 'Montar campo estéril', kind: 'primary' }]
            : [{ id: 'trap', label: 'Conferir a ferida com a mão', kind: 'ghost' }],
          progress: this.progress(0.3),
          note: 'A luva estéril é o último EPI a ser colocado.',
        })
      );
    },
    campo() {
      app.setBoard(
        content(4, 'Campo estéril', {
          body: ['Abra o campo fenestrado e posicione ao redor da ferida, sem tocar na área central.'],
          buttons: [{ id: 'campo-ok', label: 'Abrir campo estéril (segure)', kind: 'primary', hold: 900 }],
          progress: this.progress(0.6),
        })
      );
    },
    limpeza() {
      app.setBoard(
        content(4, 'Limpeza da ferida', {
          body: ['Irrigue com SF 0,9% e limpe do centro para as bordas com gaze estéril.'],
          buttons: [{ id: 'limpeza-ok', label: 'Irrigar e limpar (segure)', kind: 'primary', hold: 1800 }],
          progress: this.progress(0.85),
          note: 'Não retorne a gaze usada para o centro da ferida.',
        })
      );
    },
    concluido() {
      app.setBoard(
        content(4, 'Assepsia concluída', {
          body: ['Mãos higienizadas, EPIs completos, campo montado e ferida limpa.'],
          tone: 'success',
          progress: this.progress(1),
          buttons: [{ id: 'avancar', label: 'Ir para anestesia', kind: 'primary' }],
        })
      );
    },
    action(id) {
      if (id === 'higiene') {
        this.phase = 1;
        app.award('assepsia.higiene', 1, 'Higienização das mãos');
        app.sound.ok();
        app.setHint('Agora realizem a paramentação completa.');
        this.paramentacao();
        return;
      }
      if (id.startsWith('epi:')) {
        const key = id.slice(4);
        if (this.epis.has(key)) return;
        const nextKey = this.epiList.find((epi) => !this.epis.has(epi.id))?.id;
        if (key !== nextKey) {
          app.toast('Siga a sequência: gorro, máscara, avental e luvas estéreis por último.', 'warn', 4600);
          return;
        }
        this.epis.add(key);
        app.award('assepsia.paramentacao', 0.25, key);
        app.sound.click();
        app.setHint(`EPI: ${this.epiList.find((e) => e.id === key)?.label ?? key}`);
        this.renderParamentacao();
        return;
      }
      if (id === 'trap') {
        app.critical('sem_luva');
        app.critical('quebra_asseptica');
        app.sound.error();
        app.toast('Contato com a ferida sem luva estéril: quebra de técnica asséptica.', 'error', 5200);
        return;
      }
      if (id === 'campo') {
        this.phase = 2;
        this.campo();
        return;
      }
      if (id === 'campo-ok') {
        this.phase = 3;
        app.showSterileField(true);
        app.award('assepsia.campo', 1, 'Campo estéril montado');
        app.sound.ok();
        this.limpeza();
        return;
      }
      if (id === 'limpeza-ok') {
        app.award('assepsia.limpeza', 1, 'Limpeza da ferida');
        app.sound.ok();
        app.patientSay('Está frio! Mas está tudo bem.');
        this.concluido();
        return;
      }
      if (id === 'avancar') {
        app.nextStep();
      }
    },
  });

  // =====================================================================
  // 5 · ANESTESIA
  // =====================================================================
  steps.push({
    id: 'anestesia',
    title: STEP_TITLES[4],
    enter() {
      this.prescricao = false;
      this.contra = false;
      this.done = false;
      app.patientHide();
      app.setHint('Confira a prescrição antes de infiltrar o anestésico.');
      this.render();
    },
    render() {
      app.setBoard(
        content(5, 'Anestesia infiltrativa', {
          body: [`Prescrição: ${CASE.anesthesia.drug} · ${CASE.anesthesia.volume} · ${CASE.anesthesia.route}.`],
          items: [
            { id: 'prescricao', label: 'Conferir prescrição e dose', done: this.prescricao },
            { id: 'contra', label: 'Confirmar alergias e contraindicações', done: this.contra },
          ],
          buttons: [
            { id: 'vaso', label: 'Usar vasoconstritor', kind: 'ghost' },
            {
              id: 'infiltrar',
              label: this.done ? 'Infiltração concluída' : 'Aspirar e infiltrar (segure)',
              kind: 'primary',
              hold: 2000,
              disabled: this.done,
            },
          ],
          note: 'Nunca utilize vasoconstritor em extremidades.',
        })
      );
    },
    action(id) {
      if (id === 'prescricao' && !this.prescricao) {
        this.prescricao = true;
        app.award('anestesia.prescricao', 1, 'Prescrição conferida');
        app.sound.click();
        this.render();
        return;
      }
      if (id === 'contra' && !this.contra) {
        this.contra = true;
        app.award('anestesia.contraindicacoes', 1, 'Contraindicações conferidas');
        app.sound.click();
        this.render();
        return;
      }
      if (id === 'vaso') {
        app.critical('vasoconstritor');
        app.sound.error();
        app.toast('Vasoconstritor em extremidade: risco de isquemia. Conduta crítica.', 'error', 5200);
        app.logEvent('critical', 'vasoconstritor');
        return;
      }
      if (id === 'infiltrar') {
        if (!this.prescricao || !this.contra) {
          app.critical('sem_prescricao');
          app.sound.error();
          app.toast('Confira prescrição e contraindicações antes de infiltrar.', 'error');
          return;
        }
        if (this.done) return;
        this.done = true;
        app.award('anestesia.execucao', 1, 'Infiltração com aspiração prévia');
        app.sound.ok();
        app.showWheal(true);
        app.patientSay(PATIENT_LINES.anesthesia);
        app.setHint('Anestesia aplicada. Avance para o planejamento.');
        this.renderComplete();
        return;
      }
      if (id === 'avancar') app.nextStep();
    },
    renderComplete() {
      app.setBoard(
        content(5, 'Anestesia concluída', {
          body: ['Lidocaína 2% sem vasoconstritor, 3 mL, infiltração local com aspiração prévia.'],
          tone: 'success',
          buttons: [{ id: 'avancar', label: 'Ir para planejamento', kind: 'primary' }],
          note: 'Paciente estável, sem intercorrências.',
        })
      );
    },
  });

  // =====================================================================
  // 6 · PLANEJAMENTO
  // =====================================================================
  steps.push({
    id: 'planejamento',
    title: STEP_TITLES[5],
    enter() {
      this.qi = 0;
      this.keys = ['material', 'bordas', 'distribuicao'];
      this.answers = {};
      app.skin.setGuides(false);
      app.setHint('Defina material, aproximação das bordas e distribuição dos pontos.');
      this.ask(0);
    },
    ask(index) {
      this.qi = index;
      const key = this.keys[index];
      const q = PLANNING_CHOICES[key];
      app.setBoard(
        content(6, q.title, {
          body: ['Planeje a sutura antes de pegar o porta-agulhas.'],
          buttons: q.options.map((o) => ({ id: `plan:${key}:${o.id}`, label: o.label, kind: 'ghost' })),
          note: 'A escolha correta impacta a qualidade final da cicatriz.',
        })
      );
    },
    action(id) {
      if (id.startsWith('plan:')) {
        const [, key, optionId] = id.split(':');
        const q = PLANNING_CHOICES[key];
        const option = q.options.find((o) => o.id === optionId);
        if (!option) return;
        this.answers[key] = option.correct;
        app.award(`planejamento.${key}`, option.correct ? 1 : 0, option.label);
        if (option.correct) app.sound.ok();
        else app.sound.error();
        app.logEvent(option.correct ? 'plan_ok' : 'plan_error', `${key}: ${option.label}`);
        this.lastFeedback = option.feedback;
        app.setBoard(
          content(6, option.correct ? 'Correto' : 'Reveja este ponto', {
            body: [option.feedback],
            tone: option.correct ? 'success' : 'danger',
            buttons: [{ id: 'next', label: this.qi + 1 < this.keys.length ? 'Próxima decisão' : 'Ver plano final', kind: 'primary' }],
          })
        );
        return;
      }
      if (id === 'next') {
        if (this.qi + 1 < this.keys.length) this.ask(this.qi + 1);
        else this.summary();
        return;
      }
      if (id === 'avancar') {
        app.skin.setGuides(true);
        app.nextStep();
      }
    },
    summary() {
      app.skin.setGuides(true);
      app.setBoard(
        content(6, 'Plano definido', {
          body: [
            `Agulha curva 3/8 cortante · nylon 3-0 · ${plan.stitchCount} pontos · margem ${plan.edgeDistanceMm} mm · espaçamento ${plan.spacingMm} mm.`,
            'Distribuição uniforme ao longo dos 6,5 cm, com aproximação sem tensão excessiva.',
          ],
          tone: 'success',
          buttons: [{ id: 'avancar', label: 'Ir para execução', kind: 'primary' }],
          note: 'As guias verde e azul mostram os pontos planejados sobre a pele.',
        })
      );
    },
  });

  // =====================================================================
  // 7 · EXECUÇÃO DOS PONTOS
  // =====================================================================
  steps.push({
    id: 'execucao',
    title: STEP_TITLES[6],
    enter() {
      this.index = 0;
      this.stitches = [];
      this.entry = null;
      this.exitPoint = null;
      this.angle = 70;
      this.depth = 3;
      this.phase = 'intro';
      this.vr = isVR();
      app.attemptStitches = this.stitches;
      app.skin.setGuides(true);
      app.skin.setEnabled(false);
      app.needle.hide();
      app.patientHide();
      app.setHint('Antes do primeiro ponto: como segurar a agulha?');
      this.gripQuiz();
    },
    exit() {
      app.skin.setEnabled(false);
      app.skin.setOnSelect(null);
      app.needle.hide();
    },
    gripQuiz() {
      app.setBoard(
        content(7, 'Preensão da agulha', {
          body: ['Onde o porta-agulhas deve prender a agulha curva?'],
          buttons: NEEDLE_GRIP_OPTIONS.map((o) => ({ id: `grip:${o.id}`, label: o.label, kind: 'ghost' })),
          note: 'A preensão correta dá controle e reduz o risco de acidente.',
        })
      );
    },
    action(id) {
      if (id.startsWith('grip:')) {
        const option = NEEDLE_GRIP_OPTIONS.find((o) => o.id === id.slice(5));
        if (!option) return;
        app.award('execucao.preensao', option.correct ? 1 : 0, option.label);
        if (option.correct) app.sound.ok();
        else app.sound.error();
        app.logEvent(option.correct ? 'grip_ok' : 'grip_error', option.label);
        app.setBoard(
          content(7, option.correct ? 'Preensão correta' : 'Preensão inadequada', {
            body: [option.feedback],
            tone: option.correct ? 'success' : 'danger',
            buttons: [{ id: 'start', label: 'Iniciar primeiro ponto', kind: 'primary' }],
          })
        );
        return;
      }
      if (id === 'start' || id === 'next-stitch') {
        this.startStitch();
        return;
      }
      if (id === 'angle-ok') {
        this.angle = Number(app.board.gaugeValue ?? this.angle);
        this.phase = 'depth';
        app.vrSurgery?.setPhase?.(this.phase);
        this.depthPrompt();
        return;
      }
      if (id === 'depth-ok') {
        this.depth = Number(app.board.gaugeValue ?? this.depth);
        this.phase = 'exit';
        app.vrSurgery?.setPhase?.(this.phase);
        app.needle.setGuide(this.needleWorld(this.entry.local), this.angle);
        this.exitPrompt();
        return;
      }
      if (id === 'finish-stitches') {
        this.finishStitches();
        return;
      }
      if (id === 'avancar') {
        app.nextStep();
      }
    },
    gauge(value) {
      if (this.phase === 'angle') {
        this.angle = Number(value);
        if (this.entry) app.needle.setGuide(this.needleWorld(this.entry.local), this.angle);
      } else if (this.phase === 'depth') {
        this.depth = Number(value);
      }
    },
    needleWorld(local) {
      return app.skin.group.localToWorld(new THREE.Vector3(local.x, 0.0015, local.z));
    },
    startStitch() {
      this.phase = 'entry';
      this.entry = null;
      this.exitPoint = null;
      this.angle = 70;
      this.depth = 3;
      app.skin.setEnabled(true);
      app.skin.setOnSelect((m) => this.onSkin(m));
      app.needle.hide();
      app.setBoard(
        content(7, `Ponto ${this.index + 1} de ${total} · entrada`, {
          body: [vrNote(
            'Clique no ponto de ENTRADA, no lado mais próximo de você, a cerca de 5 mm da borda.',
            'Aponte a agulha ao ponto de ENTRADA (lado mais próximo, ~5 mm da borda) e pressione o gatilho.'
          )],
          note: vrNote(
            'Guia verde = entrada · guia azul = saída.',
            'Segure a agulha com o botão de pegada. Guia verde = entrada · azul = saída.'
          ),
        })
      );
      app.setHint(vrNote(
        `Ponto ${this.index + 1}: escolha a entrada (5 mm da borda).`,
        `Ponto ${this.index + 1}: encoste a ponta da agulha na guia verde e aperte o gatilho.`
      ));
    },
    onSkin(measure) {
      if (this.phase === 'entry') {
        if (measure.side !== 'entry') {
          app.toast('O ponto de entrada fica no lábio mais próximo de você.', 'warn');
          return;
        }
        this.entry = measure;
        this.phase = 'angle';
        app.skin.setEnabled(false);
        app.needle.setGuide(this.needleWorld(measure.local), this.angle);
        app.sound.click();
        app.vrSurgery?.setPhase?.(this.phase);
        app.setBoard(
          content(7, `Ponto ${this.index + 1} · ângulo`, {
            body: [vrNote(
              'Ajuste o ângulo de entrada. A agulha deve penetrar a aproximadamente 90° em relação à superfície.',
              'Posicione a pinça na mão esquerda e pressione o gatilho para medir o ângulo da agulha.'
            )],
            gauge: {
              id: 'angle',
              label: 'Ângulo de entrada',
              min: 20,
              max: 110,
              value: this.angle,
              ideal: [80, 100],
              step: 1,
              format: (v) => `${Math.round(v)}°`,
            },
            buttons: [{ id: 'angle-ok', label: 'Definir profundidade', kind: 'primary' }],
            note: vrNote('Faixa ideal: 80° a 100°.', 'Aponte a agulha para baixo (90°). Gatilho da pinça mede o ângulo.'),
          })
        );
        return;
      }
      if (this.phase === 'exit') {
        if (measure.side !== 'exit') {
          app.toast('A saída deve ser no lado oposto da ferida.', 'warn');
          return;
        }
        this.exitPoint = measure;
        app.vrSurgery?.setPhase?.('passing');
        this.passNeedle();
      }
    },
    depthPrompt() {
      app.setBoard(
        content(7, `Ponto ${this.index + 1} · profundidade`, {
          body: [vrNote(
            'Ajuste a profundidade da passagem. O ideal é abranger derme e subcutâneo superficial.',
            'Abaixe a ponta da agulha alguns mm abaixo da pele e pressione o gatilho para medir.',
          )],
          gauge: {
            id: 'depth',
            label: 'Profundidade',
            min: 0,
            max: 12,
            value: this.depth,
            ideal: [4, 6],
            step: 0.5,
            format: (v) => `${Number(v).toFixed(1)} mm`,
          },
          buttons: [{ id: 'depth-ok', label: 'Confirmar e escolher saída', kind: 'primary' }],
          note: vrNote('Faixa ideal: 4 a 6 mm.', 'Ideal: 4 a 6 mm. Não afaste a agulha do ponto de entrada.'),
        })
      );
    },
    exitPrompt() {
      app.skin.setEnabled(true);
      app.setBoard(
        content(7, `Ponto ${this.index + 1} · saída`, {
          body: [vrNote(
            'Clique no ponto de SAÍDA, no lado oposto, mantendo distância simétrica da borda.',
            'Leve a agulha ao ponto de SAÍDA (guia azul) e pressione o gatilho para atravessar a pele.'
          )],
          note: vrNote('Ângulo e profundidade já definidos. Falta a saída.', 'Mantenha a simetria em relação à borda da ferida.'),
        })
      );
      app.setHint(vrNote(
        `Ponto ${this.index + 1}: escolha a saída simétrica.`,
        `Ponto ${this.index + 1}: leve a agulha à guia azul e aperte o gatilho.`
      ));
    },
    async passNeedle() {
      this.phase = 'passing';
      app.skin.setEnabled(false);
      const entryWorld = this.needleWorld(this.entry.local);
      const exitWorld = this.needleWorld(this.exitPoint.local);
      app.needle.setGuide(entryWorld, this.angle);
      app.setHint('Passando a agulha pelo tecido...');
      await app.needle.animatePass(entryWorld, exitWorld, 820);

      const entryX = this.entry.xMm;
      const prev = this.stitches[this.stitches.length - 1];
      const spacingErrorMm = prev ? Math.abs(entryX - prev.entryX - plan.spacingMm) : 0;
      const alignmentErrorMm = Math.abs(entryX - app.skin.planned[this.index] * 1000);

      const stitch = {
        index: this.index,
        entryX,
        entryDistanceMm: this.entry.edgeDistanceMm,
        exitDistanceMm: this.exitPoint.edgeDistanceMm,
        symmetryDiffMm: Math.abs(this.entry.edgeDistanceMm - this.exitPoint.edgeDistanceMm),
        angleDeg: this.angle,
        depthMm: this.depth,
        spacingErrorMm,
        alignmentErrorMm,
        tension: 0.6,
      };
      this.stitches.push(stitch);
      app.skin.addStitchVisual({
        entry: { xMm: entryX, edgeDistanceMm: this.entry.edgeDistanceMm },
        exit: { xMm: this.exitPoint.xMm, edgeDistanceMm: this.exitPoint.edgeDistanceMm },
        tension: 0.6,
      });
      app.sound.ok();
      app.logEvent('stitch', JSON.stringify(stitch));

      const evalResult = evaluateStitch(stitch, { ideal: { edgeDistanceMm: plan.edgeDistanceMm, spacingMm: plan.spacingMm } });
      const quality = Math.round(
        ((evalResult.distance + evalResult.symmetry + evalResult.angle + evalResult.depth) / 4) * 100
      );

      const last = this.index + 1 >= total;
      app.setBoard(
        content(7, `Ponto ${this.index + 1} registrado`, {
          body: [
            `Ângulo ${Math.round(this.angle)}° · profundidade ${this.depth.toFixed(1)} mm · bordas ${this.entry.edgeDistanceMm.toFixed(1)}/${this.exitPoint.edgeDistanceMm.toFixed(1)} mm.`,
            `Simetria ${stitch.symmetryDiffMm.toFixed(1)} mm · qualidade geométrica ${quality}%.`,
          ],
          tone: quality >= 70 ? 'success' : 'warn',
          buttons: [{
            id: last ? 'finish-stitches' : 'next-stitch',
            label: last ? 'Concluir os pontos' : 'Próximo ponto',
            kind: 'primary',
          }],
          note: vrNote(
            last ? 'Todos os pontos posicionados. Falta confeccionar os nós.' : 'Mantenha o mesmo padrão de distância e simetria.',
            last ? 'Todos os pontos posicionados. Agora uso a pinça nos nós.' : 'Mantenha o mesmo padrão de distância e simetria.'
          ),
        })
      );
      app.setHint(`Ponto ${this.index + 1} concluído.`);
      this.index += 1;
    },
    finishStitches() {
      this.phase = 'done';
      if (this.stitches.length === 0) {
        app.nextStep();
        return;
      }
      const n = this.stitches.length;
      const means = { distance: 0, symmetry: 0, angle: 0, depth: 0, spacing: 0 };
      for (const stitch of this.stitches) {
        const e = evaluateStitch(stitch, { ideal: { edgeDistanceMm: plan.edgeDistanceMm, spacingMm: plan.spacingMm } });
        means.distance += e.distance / n;
        means.symmetry += e.symmetry / n;
        means.angle += e.angle / n;
        means.depth += e.depth / n;
        means.spacing += e.spacing / n;
      }
      app.award('execucao.distancia', means.distance, 'Média das margens');
      app.award('execucao.simetria', means.symmetry, 'Média de simetria');
      app.award('execucao.angulo', means.angle, 'Média dos ângulos');
      app.award('execucao.profundidade', means.depth, 'Média das profundidades');
      app.award('execucao.espacamento', means.spacing, 'Espaçamento e alinhamento');
      app.sound.step();
      app.setBoard(
        content(7, 'Pontos concluídos', {
          body: [
            `${n} pontos executados. Média de qualidade geométrica: ${Math.round(((means.distance + means.symmetry + means.angle + means.depth) / 4) * 100)}%.`,
            'Agora confeccione o nó triplo de cada ponto, controlando a tensão.',
          ],
          tone: 'success',
          buttons: [{ id: 'avancar', label: 'Ir para os nós', kind: 'primary' }],
        })
      );
    },
  });

  // =====================================================================
  // 8 · NÓS
  // =====================================================================
  steps.push({
    id: 'nos',
    title: STEP_TITLES[7],
    enter() {
      this.round = 0;
      this.tensions = [];
      this.t = 0;
      this.value = 0.5;
      this.acc = 0;
      app.needle.hide();
      app.skin.setEnabled(false);
      app.setHint(vrNote(
        'Clique quando o marcador estiver na faixa verde.',
        'Pince o fio e puxe com a pinça até a tensão ideal; o gatilho confirma cada nó.'
      ));
      this.vr = isVR();
      this.renderRound();
    },
    exit() {
      app.skin.setGuides(false);
    },
    renderRound() {
      if (this.round >= total) {
        this.complete();
        return;
      }
      this.t = 0;
      this.value = 0.5;
      app.setBoard(
        content(8, `Nó ${this.round + 1} de ${total}`, {
          body: [vrNote(
            'Aplique o nó triplo quando o marcador de tensão estiver na faixa verde.',
            'Com a pinça na mão, puxe o fio e aperte o gatilho para aplicar o nó triplo.'
          )],
          gauge: {
            id: 'tension',
            label: 'Tensão do nó',
            min: 0,
            max: 1,
            value: 0.5,
            ideal: [0.55, 0.72],
            step: 0.01,
            format: (v) => `${Math.round(v * 100)}%`,
          },
          buttons: [{ id: 'no', label: 'Aplicar nó triplo', kind: 'primary' }],
          note: vrNote(
            `Ponto ${this.round + 1} de ${total} · tensão excessiva causa isquemia.`,
            `Ponto ${this.round + 1} de ${total} · puxe devagar: tensão excessiva causa isquemia.`
          ),
        })
      );
      this.phase = 'run';
    },
    update(dt) {
      if (this.phase !== 'run') return;
      this.t += dt;
      this.value = 0.5 + Math.sin(this.t * 2.1) * 0.4;
      this.acc += dt;
      if (this.acc < 0.045) return;
      this.acc = 0;
      const gauge = app.board.content?.gauge;
      if (gauge) {
        gauge.value = this.value;
        app.board.gaugeValue = this.value;
        app.board.draw();
      }
    },
    action(id) {
      if (id === 'no') {
        const tension = Number(app.board.gaugeValue ?? this.value);
        this.tensions.push(tension);
        app.vrSurgery?.setPhase?.('knot');
        app.skin.setClosure((this.round + 1) / total);
        app.sound.ok();
        app.logEvent('knot', `tensão ${tension.toFixed(2)}`);
        app.toast(`Tensão ${Math.round(tension * 100)}% · ${tensionLabel(tension)}`, tension > 0.85 || tension < 0.35 ? 'warn' : 'ok');
        this.round += 1;
        this.renderRound();
        return;
      }
      if (id === 'avancar') app.nextStep();
    },
    complete() {
      this.phase = 'done';
      const mean = this.tensions.reduce((s, x) => s + x, 0) / Math.max(1, this.tensions.length);
      const quality = this.tensions.reduce((s, x) => s + scoreKnotTension(x), 0) / Math.max(1, this.tensions.length);
      app.award('execucao.tensao', quality, 'Média de tensão dos nós');
      app.knotTensions = [...this.tensions];
      app.setBoard(
        content(8, 'Nós concluídos', {
          body: [
            `Tensão média: ${Math.round(mean * 100)}%. ${tensionLabel(mean)}`,
            'Bordas aproximadas. Siga para a inspeção final.',
          ],
          tone: quality >= 0.6 ? 'success' : 'warn',
          buttons: [{ id: 'avancar', label: 'Ir para finalização', kind: 'primary' }],
        })
      );
      app.setHint('Nós concluídos. Inspecione o resultado.');
    },
  });

  // =====================================================================
  // 9 · FINALIZAÇÃO
  // =====================================================================
  steps.push({
    id: 'finalizacao',
    title: STEP_TITLES[8],
    enter() {
      this.phase = 0;
      this.inspecionado = false;
      this.limpo = false;
      this.curativo = false;
      this.tension = app.knotTensions?.length
        ? app.knotTensions.reduce((s, x) => s + x, 0) / app.knotTensions.length
        : 0.6;
      app.skin.setEnabled(false);
      app.tray.setEnabled(false);
      app.tray.clearSelection();
      app.tray.setHighlighted([]);
      app.showBandage(false);
      app.patientSay(PATIENT_LINES.done);
      app.setHint('Inspecione o resultado e aplique a cobertura final.');
      this.render();
    },
    exit() {
      app.tray.setEnabled(false);
      app.tray.setHighlighted([]);
      app.focusWound(false);
    },
    render() {
      const assessment = tensionLabel(this.tension);
      const buttons = [];
      if (!this.inspecionado) {
        buttons.push({ id: 'inspecionar', label: 'Inspecionar de perto', kind: 'ghost' });
      }
      if (!this.limpo) {
        buttons.push({ id: 'limpar', label: 'Limpar e secar (segure)', kind: 'primary', hold: 1400 });
      }
      if (this.limpo && !this.curativo) {
        buttons.push({ id: 'curativo', label: 'Selecionar curativo na bandeja', kind: 'primary' });
      }
      if (this.curativo) {
        buttons.push({ id: 'avancar', label: 'Ir para documentação', kind: 'primary' });
      }
      app.setBoard(
        content(9, this.curativo ? 'Finalização concluída' : 'Inspeção e cobertura', {
          body: [
            'Observe aproximação das bordas, tensão, hemostasia e alinhamento da ferida.',
            assessment,
          ],
          tone: this.curativo ? 'success' : 'default',
          buttons,
          note: this.inspecionado ? 'Inspeção registrada.' : 'Aproxime a visão para avaliar a técnica.',
          progress: { label: 'Finalização', value: (Number(this.inspecionado) + Number(this.limpo) + Number(this.curativo)) / 3 },
        })
      );
    },
    onTray(id, selected) {
      if (this.phase !== 2 || !selected) return;
      if (id !== 'curativo') {
        app.toast('Selecione o curativo estéril para cobrir a ferida.', 'warn');
        app.tray.clearSelection();
        return;
      }
      this.curativo = true;
      app.award('finalizacao.curativo', 0.6, 'Cobertura estéril aplicada');
      app.showBandage(true);
      app.sound.ok();
      app.tray.setEnabled(false);
      app.tray.setHighlighted([]);
      this.render();
      return;
    },
    action(id) {
      if (id === 'inspecionar' && !this.inspecionado) {
        this.inspecionado = true;
        app.award('finalizacao.inspecao', 1, 'Inspeção final realizada');
        app.sound.click();
        this.render();
        return;
      }
      if (id === 'limpar' && !this.limpo) {
        this.limpo = true;
        app.award('finalizacao.curativo', 0.4, 'Limpeza final');
        app.sound.ok();
        this.render();
        return;
      }
      if (id === 'curativo' && !this.curativo) {
        this.phase = 2;
        app.tray.clearSelection();
        app.tray.setEnabled(true);
        app.tray.setHighlighted(['curativo', 'gaze']);
        app.setHint('Clique no curativo estéril na bandeja.');
        app.toast('Selecione o curativo estéril na bandeja.', 'ok', 2600);
        return;
      }
      if (id === 'avancar') app.nextStep();
    },
  });

  // =====================================================================
  // 10 · DOCUMENTAÇÃO E ORIENTAÇÕES
  // =====================================================================
  steps.push({
    id: 'registro',
    title: STEP_TITLES[9],
    enter() {
      this.phase = 0;
      this.checked = new Set();
      this.orient = new Set();
      app.skin.setEnabled(false);
      app.tray.setEnabled(false);
      app.setHint('Registre o procedimento no prontuário virtual.');
      this.renderDocs();
    },
    renderDocs() {
      app.setBoard(
        content(10, 'Registro no prontuário', {
          body: ['Selecione os itens que devem constar no registro do procedimento.'],
          items: DOCUMENTATION_ITEMS.map((item) => ({
            id: `doc:${item.id}`,
            label: item.label,
            done: this.checked.has(item.id),
          })),
          progress: { label: 'Prontuário', value: this.checked.size / DOCUMENTATION_ITEMS.length },
          buttons: [
            ...(this.checked.size === DOCUMENTATION_ITEMS.length
              ? [{ id: 'orientacoes', label: 'Ir para orientações', kind: 'primary' }]
              : []),
            { id: 'encerrar', label: 'Encerrar atendimento', kind: 'ghost' },
          ],
          note: 'Registro incompleto é uma falha de segurança do cuidado.',
        })
      );
    },
    renderOrient() {
      this.phase = 1;
      app.setBoard(
        content(10, 'Orientações de alta', {
          body: ['Selecione as orientações que devem ser dadas ao paciente antes da alta.'],
          items: DISCHARGE_ITEMS.map((item) => ({
            id: `ori:${item.id}`,
            label: item.label,
            done: this.orient.has(item.id),
          })),
          progress: { label: 'Orientações', value: this.orient.size / DISCHARGE_ITEMS.length },
          buttons: [
            ...(this.orient.size === DISCHARGE_ITEMS.length
              ? [{ id: 'finalizar', label: 'Finalizar atendimento', kind: 'primary' }]
              : []),
            { id: 'encerrar', label: 'Encerrar atendimento', kind: 'ghost' },
          ],
          note: 'O paciente deve sair sabendo quando e por que retornar.',
        })
      );
    },
    action(id) {
      if (id.startsWith('doc:')) {
        const key = id.slice(4);
        if (this.checked.has(key)) return;
        this.checked.add(key);
        app.award('registro.prontuario', 0.2, key);
        app.sound.click();
        this.renderDocs();
        return;
      }
      if (id === 'orientacoes') {
        this.renderOrient();
        return;
      }
      if (id.startsWith('ori:')) {
        const key = id.slice(4);
        if (this.orient.has(key)) return;
        this.orient.add(key);
        app.award('registro.orientacoes', 1 / DISCHARGE_ITEMS.length, key);
        app.sound.click();
        this.renderOrient();
        return;
      }
      if (id === 'finalizar') {
        app.nextStep();
        return;
      }
      if (id === 'encerrar') {
        if (this.checked.size < DOCUMENTATION_ITEMS.length) app.critical('registro_ausente');
        if (this.orient.size < DISCHARGE_ITEMS.length) app.critical('orientacao_ausente');
        app.nextStep();
      }
    },
  });

  return steps;
}
