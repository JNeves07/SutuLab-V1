# SKINSUT VR · Relatório Técnico e Pedagógico da V1

**Projeto:** simulador de sutura simples com avaliação por competências  
**Versão:** 1.0.0  
**Público-alvo:** enfermeiros em formação, docentes e equipes de simulação clínica  
**Plataformas:** desktop, mesa digitalizadora e WebXR (Meta Quest e afins)  
**Data de referência:** novembro de 2026

---

## 1. Objetivo

Construir uma **V1 executável e completa** do SKINSUT VR, capaz de:

1. apresentar um laboratório clínico 3D imersivo, sem depender de assets externos;
2. conduzir o usuário pelas **10 etapas do protocolo de sutura simples**;
3. registrar decisões, técnica e segurança do cuidado;
4. calcular uma pontuação de **1.000 pontos** em 9 domínios;
5. classificar o desempenho em **Ouro, Prata, Bronze, Em desenvolvimento ou Não aprovado**;
6. gerar relatório com desempenho por domínio, erros críticos, métricas dos pontos e comparativo entre tentativas;
7. funcionar em **PC modesto**, com **mesa digitalizadora** e com **óculos VR via WebXR**, sem instalação no dispositivo.

O princípio de projeto foi “**só falta colocar o óculos e usar**”: toda a aplicação, o cenário, os instrumentos, a interação, a avaliação e os relatórios já estão implementados e executáveis localmente.

---

## 2. Escopo e delimitação

### 2.1 O que a V1 é

- Um **simulador educacional** de sutura simples de pele.
- Um ambiente de **treinamento deliberado**, com feedback imediato e relatório.
- Uma **proposta de matriz avaliativa** de 1.000 pontos.
- Uma aplicação **local**, sem servidor, sem cadastro e sem envio de dados.

### 2.2 O que a V1 não é

- Não é certificação profissional.
- Não substitui prática supervisionada em tecido real ou manequim físico.
- Não avalia competência clínica real nem autoriza procedimentos.
- Não implementa prontuário eletrônico institucional.
- Não possui, nesta versão, validação psicométrica formal da matriz.

### 2.3 Base normativa e pedagógica

- **Resolução Cofen nº 731/2023**, que delimita o escopo da sutura simples pelo enfermeiro.
- **Coren-SP (2025), *Boas Práticas em Sutura Simples: Guia para Enfermeiros***, em especial os capítulos 5 a 7.
- O caso clínico foi construído para permanecer **dentro do escopo** da sutura simples: ferida incisa limpa, superficial, sem sinais de infecção, sem exposição de estruturas profundas e com hemostasia controlada.
- A matriz de pesos é uma **proposta de desenvolvimento** e deve passar por validação pedagógica antes de uso certificador.

---

## 3. Caso clínico V1

| Campo | Conteúdo |
|---|---|
| Paciente | Marcos Almeida, 34 anos |
| Queixa | Corte acidental com faca de cozinha há 40 minutos |
| Local | Face anterior do antebraço direito |
| Ferida | 6,5 cm × 1,2 cm, incisa, bordas regulares, sem perda de substância |
| Profundidade | Epiderme, derme e subcutâneo superficial |
| Sinais | Sem infecção; sangramento controlado |
| Antitetânica | Em dia |
| Alergias | Nenhuma conhecida |
| Comorbidades | Sem comorbidades relevantes |
| Anestesia | Lidocaína 2% sem vasoconstritor, 3 mL, infiltração local |
| Plano | Agulha curva cortante 3/8 · nylon 3-0 · 4 pontos · margem 5 mm · espaçamento 13 mm |

O caso foi desenhado para permitir **decisão de elegibilidade**, **comunicação**, **preparo**, **assepsia**, **anestesia**, **planejamento**, **execução**, **nó**, **finalização** e **registro** em uma única sessão curta.

---

## 4. Arquitetura técnica

### 4.1 Stack

| Camada | Tecnologia |
|---|---|
| Renderização 3D | Three.js 0.180 |
| Build/dev server | Vite 7 |
| Linguagem | JavaScript ES Modules, sem framework de UI |
| Interface | Canvas 2D desenhado em texturas aplicadas a planos 3D |
| Entrada | Pointer Events (mouse, caneta, toque) + WebXR Gamepad/Select |
| Persistência | `localStorage` |
| Testes | `node:test` + `node:assert/strict` |
| Áudio | Web Audio API, sons sintetizados |

Não há dependência de modelos GLTF/GLB, imagens externas, fontes remotas ou serviços de nuvem.

### 4.2 Princípios

1. **Tudo procedural.** Laboratório, pele, ferida, instrumentos, bandeja, paciente e texturas são gerados em código. Isso reduz download, memória e tempo de carregamento.
2. **Uma única linguagem de interação.** Mouse, caneta e controle VR apontam um raio para o mesmo conjunto de objetos interativos. O painel 3D traduz o raio em clique, arraste ou pressão longa.
3. **Interface no mundo.** As instruções, escolhas, checklists e barras de ajuste são painéis 3D. Em VR, o usuário não depende de overlays HTML.
4. **Avaliação por eventos.** Cada ação relevante gera um evento de pontuação com fração de 0 a 1. O motor acumula frações, aplica penalidades, registra omissões e erros críticos.
5. **Degradação graciosa.** A qualidade cai automaticamente se o FPS ficar baixo; se WebGL não existir, o app mostra uma mensagem clara em vez de tela preta.

### 4.3 Fluxo de execução

```
index.html
  └─ src/main.js
       ├─ probe WebGL
       └─ SkinSutApp (src/app.js)
            ├─ renderer / cena / câmera / WebXR
            ├─ módulos de cena (lab, skin, needle, tray, patient, boards)
            ├─ UI HTML (menu, resultados, ranking, exportações)
            ├─ input unificado (pointer + controles XR)
            └─ createSteps(app)  ← 10 etapas
                 ├─ ações do usuário
                 ├─ ScoringEngine
                 └─ AttemptStore → localStorage + relatórios
```

### 4.4 Módulos principais

| Arquivo | Responsabilidade |
|---|---|
| `src/app.js` | orquestração, renderer, câmera, input, WebXR, ciclo da tentativa, HUD |
| `src/steps.js` | definição e lógica das 10 etapas |
| `src/scene/board.js` | painel 3D com canvas, hit areas, botões, itens, gauges e hold |
| `src/scene/skin.js` | modelo de pele em camadas, ferida, guias, medição e pontos |
| `src/scene/instruments.js` | bandeja 4×3, instrumentos procedurais e proxies de clique |
| `src/scene/needle.js` | agulha curva e animação de passagem |
| `src/scene/lab.js` | laboratório, mobiliário, pia, foco cirúrgico, iluminação e sombras |
| `src/scene/materials.js` | ambiente IBL (PMREM), sombra de contato e materiais PBR |
| `src/scene/patient.js` | profissional de enfermagem com touca, máscara, uniforme e falas |
| `src/scene/textures.js` | texturas procedurais (pele, ferida, tecido, metal, piso, pôster, monitor) |
| `src/ui/dom.js` | menu inicial, resultados, ranking, exportação JSON/CSV/PDF |
| `src/ui/hud.js` | HUD 3D com etapa, pontuação, tempo e erros críticos |
| `src/core/rubric.js` | matriz de 1.000 pontos, erros críticos e medalhas |
| `src/core/scoring.js` | curvas de pontuação, avaliação dos pontos, motor de score |
| `src/core/store.js` | persistência, ranking, resumo, CSV |
| `src/core/case.js` | caso clínico, perguntas, materiais e conteúdos |

---

## 5. Desenho de interação

### 5.1 Painéis 3D

Cada painel é um plano com uma textura de canvas 1024×660. O layout reserva espaço para:

- kicker e título;
- corpo instrucional;
- checklist ou opções;
- barra de progresso;
- gauge (barra de ajuste);
- nota de rodapé;
- botões.

As **hit areas** são recalculadas a cada redesenho. O mesmo painel responde a:

- `pointerdown` / `pointermove` / `pointerup` do mouse ou caneta;
- `selectstart` / `selectend` dos controles WebXR;
- arraste de gauge, inclusive com o raio do controle.

### 5.2 Mesa digitalizadora

A caneta é tratada como **PointerEvent** padrão. Não há driver, plugin ou mapeamento absoluto especial.

- toque curto = clique;
- pressão longa = botão “segure”;
- arraste = gauge;
- o menu de contexto é bloqueado no canvas.

Isso permite usar qualquer mesa que o sistema reconheça como dispositivo apontador.

### 5.3 VR

- `renderer.xr` com `local-floor`.
- Botão **VRButton** do Three.js.
- Ao iniciar a sessão XR, o app posiciona o jogador, oculta overlays HTML e **inicia a tentativa automaticamente**.
- Cada controle recebe um raio visual e um ponto de contato.
- `selectstart` / `selectend` disparam as mesmas ações do clique.
- O treinamento é estático (sem locomoção), reduzindo desconforto.

### 5.4 Interação de sutura

Para cada um dos 4 pontos:

1. clique no ponto de **entrada** no lábio mais próximo;
2. ajuste do **ângulo** (ideal 80°–100°);
3. ajuste da **profundidade** (ideal 4–6 mm);
4. clique no ponto de **saída** simétrico;
5. animação da agulha passando pelo tecido;
6. registro das métricas e feedback de qualidade;
7. ao final dos 4 pontos, cálculo das médias de distância, simetria, ângulo, profundidade e espaçamento.

No nó, o usuário deve acionar o botão quando o marcador oscilante estiver na faixa verde (55%–72%). A tensão é registrada por ponto.

### 5.5 Feedback

- **Toast** textual no HUD.
- **Som** sintetizado para acerto, erro, clique, etapa e finalização.
- **Painel** com tom verde (sucesso), amarelo (atenção) ou vermelho (erro).
- **HUD** com etapa, pontuação parcial, tempo e contador de erros críticos.
- **Falas do paciente**, reforçando comunicação e consentimento.

---

## 6. Protocolo em 10 etapas

| Etapa | Objetivo | Ações do usuário | Itens avaliados |
|---|---|---|---|
| 1 · Avaliação inicial | reconhecer lesão e elegibilidade | inspecionar a ferida; responder 3 questões | identificar, avaliar, elegibilidade |
| 2 · Comunicação | obter consentimento informado | apresentar-se, explicar, verificar alergias, consentir | 4 itens de comunicação |
| 3 · Preparo | organizar ambiente e materiais | bancada, validade/integridade, EPIs, 8 materiais corretos | bancada, materiais, esterilidade, EPIs |
| 4 · Assepsia | garantir técnica asséptica | higienizar, paramentar na ordem, montar campo, limpar | higiene, paramentação, campo, limpeza |
| 5 · Anestesia | infiltrar com segurança | conferir prescrição e contraindicações; infiltrar | prescrição, contraindicações, execução |
| 6 · Planejamento | escolher técnica e distribuição | agulha/fio, aproximação, número de pontos | material, bordas, distribuição |
| 7 · Execução | realizar 4 pontos simples | entrada, ângulo, profundidade, saída ×4 | preensão, ângulo, distância, profundidade, simetria, espaçamento |
| 8 · Nós | controlar tensão | aplicar nó triplo na faixa verde ×4 | tensão média dos nós |
| 9 · Finalização | inspecionar e cobrir | inspecionar, limpar, selecionar curativo | inspeção, curativo |
| 10 · Registro | documentar e orientar | marcar 5 itens de prontuário e 3 orientações | prontuário, orientações |

### 6.1 Erros críticos implementados

| ID | Descrição |
|---|---|
| `sem_consentimento` | iniciou o procedimento sem consentimento |
| `quebra_asseptica` | quebrou a técnica asséptica |
| `sem_luva` | contato com a ferida sem luva estéril |
| `material_incorreto` | material inadequado para sutura de pele |
| `vasoconstritor` | anestésico com vasoconstritor em extremidade |
| `sem_prescricao` | anestesia sem conferir prescrição/protocolo |
| `ferida_invalida` | ferida fora do escopo da sutura simples |
| `lesao_agulha` | acidente com perfurocortante |
| `abandono_esteril` | campo estéril abandonado |
| `registro_ausente` | encerrou sem registro |
| `orientacao_ausente` | alta sem orientações de retorno |

Qualquer erro crítico classifica a tentativa como **Não aprovado**, independentemente da pontuação.

---

## 7. Matriz de 1.000 pontos

| Domínio | Máximo | Itens |
|---|---:|---|
| Avaliação clínica e elegibilidade | 150 | identificar (40), avaliar (60), elegibilidade (50) |
| Comunicação e consentimento | 70 | apresentar (15), explicar (20), alergias (15), consentimento (20) |
| Preparo e seleção de materiais | 100 | bancada (15), materiais (40), esterilidade (25), EPIs (20) |
| Assepsia, segurança e limpeza | 170 | higiene (40), paramentação (40), campo (40), limpeza (50) |
| Anestesia e verificações | 100 | prescrição (40), contraindicações (30), execução (30) |
| Planejamento da sutura | 80 | material (40), bordas (20), distribuição (20) |
| Execução técnica dos pontos | 220 | preensão (25), ângulo (35), distância (40), profundidade (35), simetria (35), espaçamento (25), tensão (25) |
| Finalização e cuidados | 60 | inspeção (25), curativo (35) |
| Registro e orientações | 50 | prontuário (30), orientações (20) |
| **Total** | **1.000** | **32 itens** |

A soma é verificada por teste automatizado (`matriz fecha em 1.000 pontos`).

---

## 8. Fórmulas e critérios de pontuação

### 8.1 Curvas

**Faixa com limites duros** (`scoreRange`): retorna 1 dentro da faixa ideal e cai linearmente até 0 nos limites duros.

```
scoreRange(v, idealMin, idealMax, hardMin, hardMax) =
  1                                   se idealMin ≤ v ≤ idealMax
  clamp01((v - hardMin) / (idealMin - hardMin))   se v < idealMin
  clamp01((hardMax - v) / (hardMax - idealMax))   se v > idealMax
```

**Alvo com tolerância** (`scoreTarget`):

```
scoreTarget(v, alvo, tolerância) = clamp01(1 - |v - alvo| / tolerância)
```

### 8.2 Avaliação de cada ponto

Com margem ideal de 5 mm e espaçamento ideal de 13 mm:

| Métrica | Fórmula |
|---|---|
| Distância da borda | média de `scoreRange(dE, 3, 7, 0,5, 15)` e `scoreRange(dS, 3, 7, 0,5, 15)` |
| Simetria | `scoreTarget(|dE − dS|, 0, 5)` |
| Ângulo | `scoreTarget(ângulo, 90, 38)` |
| Profundidade | `scoreRange(prof, 4, 6, 0, 12)` |
| Espaçamento | média de `scoreTarget(erroEspaçamento, 0, 8)` e `scoreTarget(erroAlinhamento, 0, 10)` |

O erro de espaçamento é a diferença entre a distância longitudinal observada e 13 mm. O erro de alinhamento é a diferença entre a posição de entrada e a posição planejada.

### 8.3 Nó

```
scoreKnotTension(t) = scoreRange(t, 0.55, 0.72, 0.18, 0.95)
```

Tensões abaixo de 35% ou acima de 85% geram alerta clínico de afastamento ou isquemia.

### 8.4 Agregação

- Cada item recebe uma fração de 0 a 1, limitada por `clamp01`.
- Pontos do item = `round(max × fração)`.
- Pontos do domínio = soma dos itens.
- Total = soma dos domínios, limitado a 1.000.
- O motor registra **notas**, **penalidades**, **omissões** e **erros críticos**.
- Ao finalizar, itens sem nenhuma fração registrada entram como omissão.

### 8.5 Classificação

```
crítico > 0  → Não aprovado
total ≥ 900  → Ouro
total ≥ 750  → Prata
total ≥ 600  → Bronze
senão        → Em desenvolvimento
```

### 8.6 Comparativo entre tentativas

Cada tentativa salva:

- `attemptNumber`;
- `firstAttempt`;
- `previousBest`;
- `bestSoFar`;
- `delta` em relação à melhor tentativa anterior.

O relatório mostra a variação e destaca o melhor resultado.

---

## 9. Persistência, relatório e exportação

### 9.1 Armazenamento

- Chave: `skinsut.v1.attempts`.
- Limite: 80 tentativas.
- Configurações: `skinsut.v1.settings` (qualidade e dispositivo de entrada).
- Dados estritamente locais; não há backend.

### 9.2 Relatório final

- pontuação e percentual;
- classificação e ícone da medalha;
- data, tentativa e duração;
- pontos executados;
- erros críticos;
- desempenho por domínio com barras;
- tabela de pontos: ângulo, profundidade, bordas E/S, simetria e tensão;
- ações: nova tentativa, JSON, imprimir/PDF, CSV, ranking e menu.

### 9.3 Exportações

- **JSON:** tentativa atual completa, com itens, categorias, logs e métricas.
- **CSV:** todo o histórico, separado por ponto e vírgula, com BOM para Excel em português.
- **Impressão/PDF:** documento HTML formatado, aberto em nova janela, com botão de impressão e CSS de impressão.
- **Ranking:** ordenação local por pontuação, resumo de média, melhor resultado e taxa de aprovação.

---

## 10. Desempenho e hardware

### 10.1 Estratégias

- geometria procedural com formas arredondadas e materiais PBR;
- ambiente de sala gerado em memória (PMREM), sem HDR externo;
- texturas procedurais em canvas, incluindo pele, ferida e tecido;
- sombras configuráveis;
- pixel ratio limitado por preset;
- animações leves, sem partículas ou pós-processamento;
- HUD e painéis redesenhados apenas quando necessário;
- cena estática, sem locomoção;
- orçamento de cena abaixo de 150 mil triângulos e 300 chamadas de desenho;
- limite de 600 logs por tentativa.

### 10.2 Presets

| Preset | Pixel ratio | Sombras | Shadow map |
|---|---:|---|---|
| Baixa | 1,0 | não | não se aplica |
| Média | 1,4 | sim | 1024² |
| Alta | 2,0 | sim | 2048² |

A qualidade automática usa `navigator.deviceMemory` e `hardwareConcurrency`. Se o FPS ficar abaixo de 32 por cerca de 3 segundos, o app migra para **Baixa** e informa o usuário.

### 10.3 Medição local de referência

Na cena inicial do laboratório, em navegador Chromium no PC de desenvolvimento, com o preset médio:

- **144,8 mil triângulos** e **290 chamadas de desenho** na cena inicial;
- **148,8 mil triângulos** e **302 chamadas de desenho** com os quatro pontos de sutura já realizados (as geometrias de cada ponto foram fundidas para conter o custo no Quest 3S);
- build de produção com **702,16 kB de JS** (188,90 kB gzip), incluindo Three.js;
- 12 testes automatizados executados em menos de 1 segundo.

São valores de referência, não garantia para todos os hardwares.

---

## 11. Validação realizada

### 11.1 Testes automatizados

`npm.cmd test` → **12/12 aprovados**:

- soma da matriz em 1.000 pontos;
- limites de classificação e bloqueio por erro crítico;
- curvas `clamp01`, `scoreRange`, `scoreTarget` e tensão do nó;
- ponto ideal com nota máxima e ponto ruim com nota baixa;
- acumulação e limite de frações no motor;
- rejeição de itens e erros críticos desconhecidos;
- finalização com omissões, medalha e detalhamento;
- motor pontuando 1.000 com todos os itens completos;
- persistência, tentativas, variação, melhor resultado e ranking;
- CSV e recuperação de JSON inválido;
- limite de 80 tentativas.

### 11.2 Build

`npm.cmd run build` → concluído com sucesso. Único aviso: chunk de JS acima de 500 kB, esperado por incluir Three.js. Não há erro de compilação.

### 11.3 Teste de ponta a ponta no navegador

Foi executado um fluxo completo no Chromium, com projeção dos painéis 3D para eventos de ponteiro reais:

- 10 etapas concluídas;
- 4 pontos executados;
- 4 nós aplicados;
- prontuário e orientações completos;
- **1.000/1.000 · Ouro**;
- **0 erros críticos** e **0 omissões**;
- relatório final, ranking e comparação entre tentativas funcionando;
- exportação **JSON** e **CSV** gerada;
- impressão/PDF gerando HTML válido com domínios e pontuação;
- retorno ao menu e início de nova tentativa em modo “Mesa digitalizadora”.

Uma execução anterior, antes do ajuste das guias, obteve **978/1.000** com perda apenas em simetria: os anéis-guia estavam 1 mm acima da pele e a perspectiva deslocava a medição em cerca de 1,5 mm para cada lado. Os anéis foram assentados praticamente na superfície (offset de 0,02 mm), e a execução seguinte apresentou simetria média de **0,06 mm**, fechando os 1.000 pontos.

Depois do upgrade visual, repeti o fluxo completo das 10 etapas pelo caminho de ações do app. O resultado se manteve em **1.000/1.000 · Ouro**, com 4 pontos, 4 nós, 0 erros críticos e 0 omissões. O console do navegador não registrou erros durante a execução.

Na rodada de modelagem mais recente, repeti o fluxo das 10 etapas com painéis menores e câmera aproximada. A tentativa fechou com **4 pontos, 4 nós, 0 erros críticos** e pontuação de **977/1.000**, porque esse teste escolheu a primeira opção de cada pergunta clínica para percorrer o fluxo rápido. O objetivo era confirmar que as 10 etapas, os cliques no painel reduzido e a gravação da tentativa continuam funcionando, e isso se confirmou. Também medi zero sobreposição entre os rótulos da bandeja e 1,7% de pixels dourados na região do bordado do uniforme, contra 0,1% antes do ajuste da textura.

A última rodada revisou a captura da pergunta “Qual a profundidade comprometida?”. Antes da correção, o recipiente amarelo de perfurocortantes cobria parte das alternativas e a borda esquerda do painel era cortada. Depois de reposicionar o painel, desativar `depthTest` na interface 3D e mover o recipiente para o canto direito/traseiro, a captura mostra as três alternativas legíveis e nenhuma sobreposição. Um clique real projetado na alternativa `opt:derme` mudou o painel para “Correto”, confirmando que o input continua funcionando. A bancada passou a ter leitura de inox escovado, com reflexos controlados, estrutura tubular, parafusos e gaveteiro metálicos, sem novos artefatos visíveis. Em desktop sem WebXR, o botão “VR NOT SUPPORTED” fica oculto. O console não registrou erros.

### 11.4 O que ainda precisa de validação externa

- **Teste em óculos físico** (Quest 3S, Quest 3, Quest 2 ou equivalente). O caminho WebXR está implementado; a rodada Quest 3S ajustou perfil standalone, foveation, escala de framebuffer e layout do painel, e a rodada seguinte adicionou instrumentos 6DOF, haptics e sutura por gestos dos controles. Ainda não foi executado em headset neste ambiente. O procedimento está em `VR_QUEST.md`.
- **Validação pedagógica da matriz** por especialistas e docentes.
- **Estudo de usabilidade** com enfermeiros e estudantes, incluindo mesa digitalizadora real.
- **Validação de construto**: comparar o score com avaliação de especialistas em manequim.

---

## 12. Limitações da V1

1. **Um único caso clínico** (ferida incisa limpa em antebraço).
2. **Modelo anatômico simplificado**: dois lábios de tecido e leito da ferida, sem músculos, vasos ou nervos individualizados.
3. **Sutura visual aproximada**: o fio é um tubo; a passagem da agulha é uma animação, não uma simulação física de tecidos.
4. **Nó por temporização**: a tensão é medida pelo momento do clique no gauge, não por força ou deformação real.
5. **Sem retorno háptico** e sem luva/agulha instrumentada.
6. **Sem rastreamento de mãos**: a V1 usa controles e raios.
7. **Sem backend**: ranking e histórico são locais, por navegador.
8. **Sem validação psicométrica** da matriz.
9. **Acessibilidade parcial**: painéis 3D não são lidos por leitores de tela; há contraste e tamanho de fonte razoáveis, mas não certificação WCAG.
10. **WebXR dependente do navegador/dispositivo** e de contexto seguro (HTTPS ou localhost).
11. **Sem modo multi-usuário ou painel docente**.
12. **Sem anti-fraude**: o usuário pode repetir até obter a pontuação desejada; o ranking é educativo, não certificador.

---

## 13. Roadmap

### V2 · ampliação pedagógica

- 3 a 5 casos: laceração contaminada, ferida em região de risco, paciente anticoagulado, criança, idoso.
- Níveis de dificuldade e casos com complicações.
- Painel docente com histórico, comparação entre turmas e exportação consolidada.
- Sincronização em nuvem e integração com LMS.
- Reprodução da tentativa (replay) e videoaula embutida.
- Métricas adicionais: trauma tecidual, número de tentativas de passagem, tempo por etapa, economia de movimento.
- Acessibilidade: legendas, alto contraste, navegação por teclado e leitura de painéis.
- Validação formal da matriz por especialistas.

### V3 · imersão e certificação

- Rastreamento de mãos e pinça virtual.
- Dispositivos hápticos e instrumentos instrumentados.
- Simulação tecidual com deformação e força.
- Multiplayer cooperativo e cenário de emergência.
- Modo certificação com banco de casos, sorteio, tempo e trilha de auditoria.
- Dashboard institucional e relatórios de competência por domínio.
- Localização para outros idiomas e adequação a diferentes protocolos institucionais.

---

## 14. Como executar

```bat
:: instalar
npm.cmd install

:: desenvolvimento
npm.cmd run dev

:: testes
npm.cmd test

:: build de produção
npm.cmd run build
npm.cmd run preview
```

No Windows, também é possível usar `INICIAR.bat`.

Para VR em Quest por USB:

```bat
adb reverse tcp:5173 tcp:5173
```

E abrir `http://localhost:5173` no navegador do óculos.

---

## 15. Conclusão

A V1 entrega o ciclo completo de treinamento e avaliação:

**caso clínico → 10 etapas → interação 3D → medição → pontuação → classificação → relatório → histórico → ranking → exportação**.

O código é executável, testado e independente de assets externos. O que resta para o uso em óculos é a validação em hardware físico e, para uso institucional, a validação pedagógica da matriz. Dentro do escopo educacional proposto, a aplicação está pronta para “colocar o óculos e usar”.

---

## 16. Referências

- CONSELHO FEDERAL DE ENFERMAGEM. **Resolução Cofen nº 731/2023**. Dispõe sobre a delimitação do escopo da sutura simples pelo enfermeiro.
- CONSELHO REGIONAL DE ENFERMAGEM DE SÃO PAULO. **Boas Práticas em Sutura Simples: Guia para Enfermeiros**. São Paulo: Coren-SP, 2025.
- THREE.JS. **Documentação oficial**. Disponível em: https://threejs.org/docs/
- WEBXR DEVICE API. **Especificação e suporte**. Disponível em: https://immersiveweb.dev/
