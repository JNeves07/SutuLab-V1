/**
 * Caso clínico V1 + conteúdo instrucional.
 * Ferida incisa limpa em antebraço, dentro do escopo da sutura simples.
 */

export const CASE = {
  id: 'caso-v1-antebraco',
  title: 'Ferida incisa em antebraço',
  patient: {
    name: 'Marcos Almeida',
    age: 34,
    pronouns: 'ele/dele',
    allergies: 'Nenhuma alergia conhecida',
    comorbidities: 'Sem comorbidades relevantes',
    medications: 'Nenhum medicamento de uso contínuo',
    fasting: 'Última refeição há 3 horas',
    complaint: 'Corte acidental com faca de cozinha há 40 minutos',
  },
  wound: {
    location: 'Face anterior do antebraço direito',
    lengthCm: 6.5,
    widthCm: 1.2,
    depth: 'Epiderme, derme e subcutâneo superficial',
    edges: 'Bordas regulares, sem perda de substância',
    signs: 'Sem sinais de infecção, sangramento controlado',
    timeSince: '40 minutos',
    tetanus: 'Vacinação antitetânica em dia',
  },
  anesthesia: {
    drug: 'Lidocaína 2% sem vasoconstritor',
    volume: '3 mL',
    route: 'Infiltração local perilesional',
    prescription: 'Prescrição/protocolo institucional válido, dose dentro do limite de peso',
    contraindications: 'Sem alergia a anestésicos; não usar vasoconstritor em extremidades',
  },
  plan: {
    needle: 'Agulha curva cortante 3/8 · 2,5 cm',
    thread: 'Nylon monofilamentar 3-0',
    stitchCount: 4,
    spacingMm: 13,
    edgeDistanceMm: 5,
    depthMm: 5,
  },
};

export const STEP_TITLES = [
  'Avaliação inicial',
  'Comunicação e consentimento',
  'Preparo do ambiente',
  'Assepsia e limpeza',
  'Anestesia infiltrativa',
  'Planejamento da sutura',
  'Execução do ponto simples',
  'Confecção do nó',
  'Finalização',
  'Documentação e orientação',
];

export const PATIENT_LINES = {
  greeting: 'Bom dia. O corte foi com uma faca de cozinha, ainda está ardendo.',
  explain: 'Entendi. Vai doer muito? Preciso avisar alguém?',
  allergies: 'Não tenho alergia a remédio, não. Só tenho medo de agulha.',
  consent: 'Pode fazer. Confio em você.',
  anesthesia: 'Senti um ardor forte, mas passou.',
  during: 'Está tudo bem? Estou tentando ficar quieto.',
  done: 'Obrigado. E quando eu volto para tirar os pontos?',
  noConsent: 'Espere! Você não me explicou direito o que vai fazer.',
};

/** Perguntas de avaliação inicial (etapa 1). */
export const CLINICAL_QUESTIONS = [
  {
    id: 'elegibilidade',
    item: 'clinica.elegibilidade',
    points: 50,
    title: 'Qual é a conduta adequada?',
    body: ['Ferida incisa limpa, 6,5 cm, bordas regulares, sem sinais de infecção.'],
    options: [
      {
        id: 'sutura',
        label: 'Sutura simples no escopo do enfermeiro',
        correct: true,
        feedback: 'Correto. Caso elegível conforme protocolo e Res. Cofen 731/2023.',
      },
      {
        id: 'encaminhar',
        label: 'Encaminhar imediatamente ao cirurgião',
        correct: false,
        feedback: 'Não há critério de encaminhamento imediato: ferida limpa e superficial.',
      },
      {
        id: 'aberta',
        label: 'Manter aberta, sem cobertura',
        correct: false,
        feedback: 'Incorreto. A ferida precisa de aproximação e cobertura estéril.',
      },
    ],
  },
  {
    id: 'profundidade',
    item: 'clinica.avaliar',
    points: 30,
    title: 'Qual a profundidade comprometida?',
    body: ['A inspeção mostra tecido subcutâneo visível, sem estruturas profundas expostas.'],
    options: [
      {
        id: 'derme',
        label: 'Epiderme, derme e subcutâneo superficial',
        correct: true,
        feedback: 'Correto. É a camada esperada para sutura simples de pele.',
      },
      {
        id: 'epiderme',
        label: 'Apenas epiderme',
        correct: false,
        feedback: 'A ferida é mais profunda que a epiderme e sangra ativamente.',
      },
      {
        id: 'musculo',
        label: 'Musculatura e tendão expostos',
        correct: false,
        feedback: 'Não há exposição de estruturas profundas; isso exigiria outro nível de cuidado.',
      },
    ],
  },
  {
    id: 'riscos',
    item: 'clinica.avaliar',
    points: 30,
    title: 'O que precisa ser verificado antes?',
    body: ['Paciente relata corte com faca de cozinha e está consciente e orientado.'],
    options: [
      {
        id: 'seguranca',
        label: 'Alergias, anticoagulantes e condições da ferida',
        correct: true,
        feedback: 'Correto. Triagem de segurança antes de qualquer intervenção.',
      },
      {
        id: 'idade',
        label: 'Apenas a idade do paciente',
        correct: false,
        feedback: 'Idade isolada não cobre os riscos do procedimento.',
      },
      {
        id: 'nenhum',
        label: 'Nenhum · seguir direto para a sutura',
        correct: false,
        feedback: 'Inseguro. A verificação de riscos é obrigatória.',
      },
    ],
  },
];

export const COMMUNICATION_ACTIONS = [
  {
    id: 'apresentar',
    item: 'comunicacao.apresentar',
    points: 15,
    label: 'Apresentar-se e identificar o paciente',
    say: PATIENT_LINES.greeting,
  },
  {
    id: 'explicar',
    item: 'comunicacao.explicar',
    points: 20,
    label: 'Explicar o procedimento e o desconforto esperado',
    say: PATIENT_LINES.explain,
  },
  {
    id: 'alergias',
    item: 'comunicacao.alergias',
    points: 15,
    label: 'Perguntar alergias, medicamentos e jejum',
    say: PATIENT_LINES.allergies,
  },
  {
    id: 'consentimento',
    item: 'comunicacao.consentimento',
    points: 20,
    label: 'Obter consentimento informado',
    say: PATIENT_LINES.consent,
  },
];

/** Materiais da bandeja. correct = deve ser selecionado neste caso. */
export const MATERIALS = {
  kit_sutura: { label: 'Kit de sutura', correct: true, hint: 'Porta-agulhas, pinça e tesoura' },
  soro: { label: 'SF 0,9%', correct: true, hint: 'Irrigação e limpeza' },
  gaze: { label: 'Gaze estéril', correct: true, hint: 'Limpeza e cobertura' },
  seringa: { label: 'Seringa 5 mL', correct: true, hint: 'Anestesia' },
  anestesico: { label: 'Lidocaína 2%', correct: true, hint: 'Sem vasoconstritor' },
  campo: { label: 'Campo fenestrado', correct: true, hint: 'Campo estéril' },
  curativo: { label: 'Curativo estéril', correct: true, hint: 'Cobertura final' },
  luva_esteril: { label: 'Luvas estéreis', correct: true, hint: 'Paramentação' },
  mascara: { label: 'Máscara cirúrgica', correct: false, hint: 'EPI · passo de paramentação' },
  gorro: { label: 'Gorro', correct: false, hint: 'EPI · passo de paramentação' },
  avental: { label: 'Avental', correct: false, hint: 'EPI · passo de paramentação' },
  luva_procedimento: { label: 'Luva de procedimento', correct: false, hint: 'Não estéril' },
  bisturi: { label: 'Bisturi', correct: false, hint: 'Fora do kit de sutura' },
  tesoura_cuticula: { label: 'Tesoura de cutícula', correct: false, hint: 'Material não estéril' },
};

export const MATERIAL_ITEMS = [
  'kit_sutura', 'soro', 'gaze', 'seringa', 'anestesico', 'campo', 'curativo', 'luva_esteril',
  'mascara', 'gorro', 'avental', 'luva_procedimento', 'bisturi', 'tesoura_cuticula',
];

/** Escolhas de planejamento (etapa 6). */
export const PLANNING_CHOICES = {
  material: {
    title: 'Escolha agulha e fio',
    options: [
      { id: 'a', label: 'Agulha curva 3/8 cortante + nylon 3-0', correct: true, feedback: 'Correto. Agulha cortante curva e fio monofilamentar para pele.' },
      { id: 'b', label: 'Agulha reta + algodão 2-0', correct: false, feedback: 'Incorreto. Agulha reta e fio multifilamentar não são adequados à pele.' },
      { id: 'c', label: 'Agulha curva 1/2 + categute', correct: false, feedback: 'Incorreto. Categute é absorvível e não indicado para pele.' },
    ],
  },
  bordas: {
    title: 'Como aproximar as bordas?',
    options: [
      { id: 'a', label: 'Sem tensão excessiva, com eversão discreta', correct: true, feedback: 'Correto. Aproximação sem isquemia e sem sobreposição.' },
      { id: 'b', label: 'Com máxima tensão para não abrir', correct: false, feedback: 'Incorreto. Tensão excessiva causa isquemia e necrose.' },
      { id: 'c', label: 'Sobrepondo uma borda sobre a outra', correct: false, feedback: 'Incorreto. A sobreposição causa cicatriz irregular.' },
    ],
  },
  distribuicao: {
    title: 'Quantos pontos planejar?',
    options: [
      { id: 'a', label: '3 pontos', correct: false, feedback: 'Poucos pontos para 6,5 cm; deixaria afastamento residual.' },
      { id: 'b', label: '4 pontos', correct: true, feedback: 'Correto. Distribuição uniforme para 6,5 cm.' },
      { id: 'c', label: '6 pontos', correct: false, feedback: 'Excessivo: mais trauma e isquemia sem ganho de aproximação.' },
    ],
  },
};

/** Opções de preensão da agulha (etapa 7). */
export const NEEDLE_GRIP_OPTIONS = [
  {
    id: 'a',
    label: 'Terço médio-distal da curvatura',
    correct: true,
    feedback: 'Correto. Preensão no terço médio-distal, ponta voltada para a palma.',
  },
  { id: 'b', label: 'Extremo da ponta', correct: false, feedback: 'Incorreto. A ponta deve ficar livre para penetrar o tecido.' },
  { id: 'c', label: 'Na haste próxima ao fio', correct: false, feedback: 'Incorreto. Reduz controle e aumenta o risco de acidente.' },
];

/** Checklist de documentação (etapa 10). */
export const DOCUMENTATION_ITEMS = [
  { id: 'doc_tecnica', label: 'Técnica realizada e fio utilizado' },
  { id: 'doc_pontos', label: 'Número de pontos e intercorrências' },
  { id: 'doc_anestesia', label: 'Anestésico, dose e resposta do paciente' },
  { id: 'doc_curativo', label: 'Cobertura aplicada e estado da ferida' },
  { id: 'doc_retorno', label: 'Orientações de sinais de alerta e retorno' },
];

export const DISCHARGE_ITEMS = [
  { id: 'ori_sinais', label: 'Sinais de alerta: febre, dor crescente, secreção' },
  { id: 'ori_cuidados', label: 'Manter curativo seco e não molhar por 24 h' },
  { id: 'ori_retorno', label: 'Retorno em 7 a 10 dias para retirada dos pontos' },
];
