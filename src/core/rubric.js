/**
 * Matriz de avaliação do SKINSUT VR · V1.
 *
 * Base pedagógica: "Boas Práticas em Sutura Simples: Guia para Enfermeiros"
 * (Coren-SP, 2025), capítulos 5 a 7, e Resolução Cofen nº 731/2023.
 *
 * Os pesos abaixo são uma PROPOSTA de desenvolvimento (1.000 pontos) e devem
 * passar por validação pedagógica antes de uso certificador.
 */

export const CATEGORIES = [
  {
    id: 'clinica',
    name: 'Avaliação clínica e elegibilidade',
    short: 'Clínica',
    max: 150,
    items: [
      { id: 'clinica.identificar', label: 'Identificar paciente e lesão', max: 40 },
      { id: 'clinica.avaliar', label: 'Avaliar ferida, profundidade e riscos', max: 60 },
      { id: 'clinica.elegibilidade', label: 'Decidir conduta e elegibilidade', max: 50 },
    ],
  },
  {
    id: 'comunicacao',
    name: 'Comunicação e consentimento',
    short: 'Comunicação',
    max: 70,
    items: [
      { id: 'comunicacao.apresentar', label: 'Apresentar-se ao paciente', max: 15 },
      { id: 'comunicacao.explicar', label: 'Explicar o procedimento', max: 20 },
      { id: 'comunicacao.alergias', label: 'Verificar alergias e informações', max: 15 },
      { id: 'comunicacao.consentimento', label: 'Obter consentimento', max: 20 },
    ],
  },
  {
    id: 'preparo',
    name: 'Preparo e seleção de materiais',
    short: 'Preparo',
    max: 100,
    items: [
      { id: 'preparo.bancada', label: 'Organizar bancada e ambiente', max: 15 },
      { id: 'preparo.materiais', label: 'Selecionar materiais corretos', max: 40 },
      { id: 'preparo.esterilidade', label: 'Conferir integridade e validade', max: 25 },
      { id: 'preparo.epis', label: 'Separar EPIs', max: 20 },
    ],
  },
  {
    id: 'assepsia',
    name: 'Assepsia, segurança e limpeza',
    short: 'Assepsia',
    max: 170,
    items: [
      { id: 'assepsia.higiene', label: 'Higienização das mãos', max: 40 },
      { id: 'assepsia.paramentacao', label: 'Paramentação estéril', max: 40 },
      { id: 'assepsia.campo', label: 'Montagem do campo estéril', max: 40 },
      { id: 'assepsia.limpeza', label: 'Limpeza da pele e da ferida', max: 50 },
    ],
  },
  {
    id: 'anestesia',
    name: 'Anestesia e verificações pertinentes',
    short: 'Anestesia',
    max: 100,
    items: [
      { id: 'anestesia.prescricao', label: 'Conferir prescrição e dose', max: 40 },
      { id: 'anestesia.contraindicacoes', label: 'Checar contraindicações', max: 30 },
      { id: 'anestesia.execucao', label: 'Executar infiltração com segurança', max: 30 },
    ],
  },
  {
    id: 'planejamento',
    name: 'Planejamento da sutura',
    short: 'Planejamento',
    max: 80,
    items: [
      { id: 'planejamento.material', label: 'Escolher agulha e fio', max: 40 },
      { id: 'planejamento.bordas', label: 'Avaliar bordas e aproximação', max: 20 },
      { id: 'planejamento.distribuicao', label: 'Planejar número e distribuição', max: 20 },
    ],
  },
  {
    id: 'execucao',
    name: 'Execução técnica dos pontos',
    short: 'Execução',
    max: 220,
    items: [
      { id: 'execucao.preensao', label: 'Preensão da agulha', max: 25 },
      { id: 'execucao.angulo', label: 'Ângulo de entrada', max: 35 },
      { id: 'execucao.distancia', label: 'Distância da borda', max: 40 },
      { id: 'execucao.profundidade', label: 'Profundidade da passagem', max: 35 },
      { id: 'execucao.simetria', label: 'Simetria da passagem', max: 35 },
      { id: 'execucao.espacamento', label: 'Espaçamento e alinhamento', max: 25 },
      { id: 'execucao.tensao', label: 'Controle de tensão do nó', max: 25 },
    ],
  },
  {
    id: 'finalizacao',
    name: 'Finalização e cuidados',
    short: 'Finalização',
    max: 60,
    items: [
      { id: 'finalizacao.inspecao', label: 'Inspecionar resultado', max: 25 },
      { id: 'finalizacao.curativo', label: 'Limpeza final e cobertura', max: 35 },
    ],
  },
  {
    id: 'registro',
    name: 'Registro e orientações',
    short: 'Registro',
    max: 50,
    items: [
      { id: 'registro.prontuario', label: 'Registrar procedimento', max: 30 },
      { id: 'registro.orientacoes', label: 'Orientar sinais de alerta e retorno', max: 20 },
    ],
  },
];

export const TOTAL_MAX = CATEGORIES.reduce((sum, c) => sum + c.max, 0);

export const ITEM_INDEX = new Map(
  CATEGORIES.flatMap((cat) =>
    cat.items.map((item) => [item.id, { ...item, categoryId: cat.id, categoryName: cat.name }])
  )
);

/** Erros críticos: zeram a aprovação independentemente da pontuação. */
export const CRITICAL_ERRORS = {
  sem_consentimento: 'Iniciou o procedimento sem consentimento do paciente.',
  quebra_asseptica: 'Quebrou a técnica asséptica (contato com campo/superfície não estéril).',
  sem_luva: 'Realizou contato com a ferida sem luva estéril.',
  material_incorreto: 'Utilizou material inadequado para sutura de pele.',
  vasoconstritor: 'Usou anestésico com vasoconstritor em região de extremidade.',
  sem_prescricao: 'Executou anestesia sem conferir prescrição/protocolo.',
  ferida_invalida: 'Suturada ferida fora do escopo da sutura simples (sinais de infecção/estrutura profunda).',
  lesao_agulha: 'Acidente com material perfurocortante / lesão por agulha.',
  abandono_esteril: 'Abandonou campo estéril aberto sem supervisão.',
  registro_ausente: 'Encerrou o atendimento sem registro no prontuário.',
  orientacao_ausente: 'Alta sem orientações de sinais de alerta e retorno.',
};

export const MEDALS = {
  ouro: { id: 'ouro', label: 'Ouro', min: 900, icon: '1º' },
  prata: { id: 'prata', label: 'Prata', min: 750, icon: '2º' },
  bronze: { id: 'bronze', label: 'Bronze', min: 600, icon: '3º' },
  dev: { id: 'dev', label: 'Em desenvolvimento', min: 0, icon: 'EM' },
  reprovado: { id: 'reprovado', label: 'Não aprovado', min: 0, icon: '!' },
};

/** Ferramentas e materiais esperados no cenário V1. */
export const REQUIRED_MATERIALS = [
  'kit_sutura',
  'soro',
  'gaze',
  'seringa',
  'anestesico',
  'campo',
  'curativo',
  'luva_esteril',
];

export const PPE_ITEMS = ['mascara', 'gorro', 'avental', 'luva_esteril'];
