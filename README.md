# SutuLab

**V1 do simulador educacional de sutura simples.**

[Documentação de desenvolvimento](DOCUMENTACAO.md) · [Relatório técnico](RELATORIO.md) · [Quest 3S](VR_QUEST.md) · [Segurança](SECURITY.md) · [Privacidade](PRIVACIDADE.md) · [Termos](TERMOS.md)

Simulador educacional de **sutura simples** com protocolo completo em **10 etapas**, laboratório 3D procedural, avaliação por competências em **1.000 pontos** e relatório de desempenho.

Funciona no **PC comum**, com **mesa digitalizadora** (a caneta é o ponteiro) e em **VR** por WebXR, sem instalar aplicativo no óculos.

> **Aviso:** simulação educacional. Não substitui avaliação clínica real, treinamento supervisionado nem habilitação profissional (Resolução Cofen nº 731/2023). A matriz de 1.000 pontos é uma proposta sujeita a validação pedagógica.

---

## 1. Requisitos

| Item | Mínimo recomendado |
|---|---|
| Sistema | Windows 10/11, macOS ou Linux |
| Node.js | 20 LTS ou superior |
| Navegador | Chrome, Edge ou Firefox atualizados, com aceleração de hardware |
| GPU | WebGL 2; placa integrada recente é suficiente na qualidade baixa/média |
| VR | Meta Quest 2/3/3S/Pro (ou outro dispositivo WebXR com navegador) |
| Mesa digitalizadora | Qualquer modelo que funcione como ponteiro do sistema; não precisa de driver especial |

Não há download de modelos 3D, texturas externas ou assets pagos. Toda a cena é gerada por código.

---

## 2. Como iniciar

### Opção rápida (Windows)

Dê **duplo clique** em `INICIAR.bat`. O script:

1. verifica o Node.js;
2. instala as dependências na primeira execução;
3. sobe o servidor local;
4. abre `http://localhost:5173` no navegador.

### Opção manual

```bat
npm.cmd install
npm.cmd run dev
```

Abra o endereço mostrado no terminal (normalmente `http://localhost:5173`).

### No Meta Quest 3S

Siga o guia **[VR_QUEST.md](VR_QUEST.md)**. O headset precisa de contexto seguro: use `adb reverse tcp:5173 tcp:5173` e abra `http://localhost:5173` no Meta Quest Browser, ou publique `dist/` em HTTPS. Os controles Touch Plus sem anel funcionam pelo raio padrão do WebXR. Na sutura, use o botão de pegada para segurar o porta-agulhas e a pinça e o gatilho para confirmar entrada, ângulo, profundidade, saída e tensão dos nós.

> No PowerShell desta máquina, use `npm.cmd` (e não `npm.ps1`) caso a política de execução bloqueie scripts.

Para gerar a versão de produção:

```bat
npm.cmd run build
npm.cmd run preview
```

Os arquivos finais ficam em `dist/`.

### Publicar no GitHub Pages

O projeto está pronto para publicar em um repositório **público** — no plano atual, o GitHub Pages não está disponível para repositórios privados:

- `vite.config.js` usa caminhos relativos, então o site funciona na raiz do domínio ou em `https://usuario.github.io/repositorio/`;
- `.github/workflows/deploy.yml` instala as dependências, roda os testes e gera o build em todo push; a publicação no Pages só é executada quando o repositório é público;
- `public/favicon.svg` é copiado para o build.

Passos:

1. torne o repositório público (ou use um plano que permita Pages em repositórios privados);
2. em **Settings > Pages**, selecione **GitHub Actions** como origem;
3. faça um push na branch `main` e acompanhe o workflow em **Actions**;
4. para domínio próprio, configure o domínio em **Settings > Pages** e crie o registro DNS indicado pelo GitHub.

Enquanto o repositório for privado, o workflow roda testes e build, mas a etapa de publicação é ignorada.

O app não precisa de backend, banco de dados ou variáveis de ambiente.

---

## 3. Como usar

### Desktop / mesa digitalizadora

- A caneta funciona como o mouse: **toque = clique**.
- Clique nos painéis 3D à esquerda, nos objetos da bandeja à direita e no modelo de pele.
- Barras de ajuste (ângulo, profundidade e tensão) são **arrastadas** ou clicadas.
- Botões com a indicação **(segure)** devem ser mantidos pressionados até o anel completar.
- O menu superior permite **Ajuda**, alternar **Qualidade** e sair para o **Menu**.
- O modo “Mesa digitalizadora” apenas identifica o dispositivo no HUD; a interação é a mesma do mouse.

### VR (WebXR)

O modo VR usa o navegador do óculos. O fluxo mais confiável em desenvolvimento é conectar o óculos por USB e redirecionar a porta do servidor:

```bat
adb devices
adb reverse tcp:5173 tcp:5173
```

Depois, no navegador do Quest:

1. abra `http://localhost:5173`;
2. pressione **ENTER VR**;
3. aponte o controle e use o **gatilho** para clicar, arrastar e segurar;
4. o treinamento inicia automaticamente ao entrar na sessão VR.

O botão **VR NOT SUPPORTED** no PC é esperado: ele só fica ativo em navegador/dispositivo compatível com WebXR.

Para usar outro headset, publique a aplicação em **HTTPS** (WebXR exige contexto seguro; `localhost` é aceito). Acesso por IP da rede local em HTTP não habilita WebXR.

---

## 4. O que é avaliado

O caso V1 é uma **ferida incisa limpa de 6,5 cm no antebraço direito**, com 4 pontos planejados.

| # | Etapa | Interação principal |
|---|---|---|
| 1 | Avaliação inicial | Inspecionar a ferida e responder à avaliação clínica |
| 2 | Comunicação e consentimento | Apresentar-se, explicar, verificar alergias e obter consentimento |
| 3 | Preparo do ambiente | Organizar bancada, conferir esterilidade, separar EPIs e escolher materiais |
| 4 | Assepsia e limpeza | Higienizar mãos, paramentar na ordem correta, montar campo e limpar a ferida |
| 5 | Anestesia | Conferir prescrição/contraindicações e infiltrar sem vasoconstritor |
| 6 | Planejamento | Escolher agulha/fio, aproximação das bordas e número de pontos |
| 7 | Execução dos pontos | Definir entrada, ângulo, profundidade, saída e passar a agulha (4 pontos) |
| 8 | Nós | Aplicar nó triplo no momento correto da faixa de tensão |
| 9 | Finalização | Inspecionar, limpar, selecionar curativo estéril e cobrir |
| 10 | Documentação | Preencher o prontuário e selecionar orientações de alta |

Erros críticos (por exemplo, iniciar sem consentimento, quebrar assepsia, usar vasoconstritor em extremidade ou encerrar sem registro) **bloqueiam a aprovação**, mesmo com pontuação alta.

### Classificação

| Classificação | Critério |
|---|---|
| **Ouro** | 900 a 1.000 pontos, sem erro crítico |
| **Prata** | 750 a 899 pontos, sem erro crítico |
| **Bronze** | 600 a 749 pontos, sem erro crítico |
| **Em desenvolvimento** | abaixo de 600 pontos, sem erro crítico |
| **Não aprovado** | qualquer erro crítico |

A matriz completa, com os 9 domínios e todos os itens, está em `RELATORIO.md` e em `src/core/rubric.js`.

---

## 5. Qualidade gráfica e desempenho

A cena usa apenas geometria procedural e texturas desenhadas em canvas, pensadas para PCs modestos. Os materiais são PBR e recebem um ambiente de sala gerado em memória (PMREM), o que dá reflexos coerentes ao aço, ao vidro e à pele sem baixar nenhum HDR.

A mesa de treino fica próxima da câmera, com 1,42 x 0,78 m, para que a ferida e a bandeja fiquem legíveis na tela sem zoom. O tampo agora é aço inox escovado com mapas PBR de cor, normal e rugosidade, proteção traseira integral, borda com perfil metálico e parafusos instanciados, estrutura tubular com travamentos, pés niveladores e gaveteiro com frentes de aço e puxadores montados. Ao fundo, a profissional de enfermagem usa uniforme cirúrgico azul-marinho com decote V, bolso com bordado dourado, touca com estrelas e máscara branca com pregas. Os modelos foram densificados na última rodada: a pele tem microrrelevo e bordas suaves, os instrumentos ganharam mais subdivisões e a agulha curva ficou mais fina.

A interface 3D (painel de perguntas e HUD) é desenhada com `depthTest` desativado e `renderOrder` alto, para que nenhum objeto da cena — como o recipiente amarelo de perfurocortantes — possa cobrir as alternativas. O painel foi reposicionado para ficar inteiro na tela, e o recipiente foi movido para o canto direito/traseiro da bancada, com etiqueta de risco biológico, faixa de identificação, alça e sombra de contato. Em desktop sem WebXR, o botão "VR NOT SUPPORTED" do three.js é ocultado automaticamente.

| Preset | Pixel ratio | Sombras | Shadow map | Uso sugerido |
|---|---|---|---|---|
| Baixa | 1,0 | desligadas | não se aplica | PC fraco / VR standalone |
| Média | 1,4 | ligadas | 1024² | padrão recomendado |
| Alta | 2,0 | ligadas | 2048² | GPU dedicada |

- A qualidade **Automática** estima o perfil por memória e núcleos do processador.
- Se a taxa ficar abaixo de ~32 FPS por alguns segundos, o app reduz automaticamente para **Baixa** e avisa no HUD.
- O botão **Qualidade** no menu alterna entre os presets durante a execução.
- Em medição local de referência, no preset médio: **143,7 mil triângulos** e **289 chamadas de desenho**, tanto no menu quanto durante a tentativa. O orçamento que usei como teto foi de 150 mil triângulos e 300 chamadas, para manter margem em VR standalone.

---

## 6. Dados, relatório e ranking

- Tentativas são salvas **somente neste navegador**, em `localStorage` (chave `sutulab.v1.attempts`).
- São mantidas até **80 tentativas**.
- Cada tentativa registra data, duração, dispositivo, preset, aluno, turma, pontuação, medalha, erros críticos, omissões, métricas dos pontos e logs de eventos.
- O relatório final mostra:
  - pontuação e classificação;
  - aluno e turma, quando informados;
  - desempenho por domínio;
  - variação em relação à melhor tentativa anterior;
  - tabela dos pontos executados;
  - erros críticos.
- Exportações disponíveis:
  - **JSON** da tentativa atual;
  - **CSV** com todo o histórico, incluindo aluno e turma;
  - **Imprimir / PDF** pelo diálogo de impressão do navegador.
- O **Ranking** local ordena as tentativas por pontuação.
- O **Painel do instrutor** agrupa as tentativas por aluno, mostra melhor nota, média e taxa de aprovação, e permite **importar JSON** para consolidar dados de outra máquina.
- Limpar os dados do navegador apaga o histórico. Não há envio de dados para servidor.

### Segurança e privacidade

A V1 é uma aplicação estática. Não há login, backend, banco de dados, upload de arquivos, chave de API ou `.env`. As tentativas ficam apenas no `localStorage` do navegador.

- O relatório escapa os campos dinâmicos antes de montar HTML.
- O `.gitignore` bloqueia `.env`, logs e arquivos locais.
- O build de produção é minificado e não expõe endpoints de depuração.
- A política completa e a conferência dos 21 pontos de publicação estão em [`SECURITY.md`](SECURITY.md).
- O texto exibido no app está em [`PRIVACIDADE.md`](PRIVACIDADE.md) e [`TERMOS.md`](TERMOS.md).

---

## 7. Testes e build

```bat
npm.cmd test
npm.cmd run build
```

- `npm.cmd test` executa 17 testes de rubrica, curvas de pontuação, classificação, motor de score, persistência, ranking, CSV, importação e agrupamento por aluno.
- O build atual gera `dist/` com aviso apenas de tamanho de chunk (Three.js incluído). O gzip fica em torno de 166 kB para o JS.

---

## 8. Estrutura do projeto

```
.
├── index.html              # shell DOM: canvas, menu inicial, resultados
├── INICIAR.bat             # launcher Windows
├── README.md
├── DOCUMENTACAO.md         # relato de desenvolvimento da V1
├── RELATORIO.md            # relatório técnico e pedagógico detalhado
├── SECURITY.md             # conferência de segurança e privacidade
├── PRIVACIDADE.md
├── TERMOS.md
├── vite.config.js          # base relativa para GitHub Pages
├── package.json
├── public
│   └── favicon.svg
├── .github
│   └── workflows
│       └── deploy.yml      # publicação automática no GitHub Pages
├── src
│   ├── main.js             # probe WebGL + bootstrap
│   ├── app.js              # renderer, cena, input, WebXR, ciclo da tentativa
│   ├── steps.js            # as 10 etapas e suas interações
│   ├── styles.css
│   ├── core
│   │   ├── case.js         # caso clínico, perguntas e materiais
│   │   ├── rubric.js       # matriz de 1.000 pontos e erros críticos
│   │   ├── scoring.js      # motor de score, curvas e classificação
│   │   └── store.js        # localStorage, ranking, CSV
│   ├── scene
│   │   ├── config.js       # dimensões, câmera, presets
│   │   ├── lab.js          # laboratório, mobiliário e iluminação
│   │   ├── materials.js    # ambiente IBL, sombra de contato e materiais PBR
│   │   ├── skin.js         # modelo de pele, ferida, guias e pontos
│   │   ├── instruments.js  # bandeja e instrumentos
│   │   ├── needle.js       # agulha e animação de passagem
│   │   ├── patient.js      # profissional de enfermagem e falas
│   │   ├── board.js        # painéis 3D interativos (canvas texture)
│   │   └── textures.js     # texturas procedurais
│   └── ui
│       ├── dom.js          # menu, resultados, ranking, exportações
│       ├── hud.js          # HUD 3D de etapa, score, tempo e críticos
│       └── audio.js        # efeitos sonoros sintetizados
└── tests
    ├── scoring.test.js
    └── store.test.js
```

---

## 9. Solução de problemas

| Sintoma | Causa provável | Solução |
|---|---|---|
| Tela preta ou mensagem de WebGL | aceleração de hardware desativada ou driver antigo | ative a aceleração no navegador e atualize o driver de vídeo |
| `npm.ps1 cannot be loaded` | política de execução do PowerShell | use `npm.cmd` ou o `INICIAR.bat` |
| **VR NOT SUPPORTED** no PC | o desktop não está em sessão WebXR | é esperado; teste em um dispositivo compatível |
| Quest não abre a página | porta não encaminhada | rode `adb reverse tcp:5173 tcp:5173` e use `http://localhost:5173` |
| WebXR não aparece em outro headset | HTTP fora de `localhost` não é contexto seguro | publique em HTTPS |
| Travações | preset alto em GPU fraca | use **Baixa** ou **Automática** |
| Caneta dispara menu de contexto | pressão longa do Windows Ink | desative “pressionar e segurar” nas configurações da caneta |

---

## 10. Referências e limites

- **Coren-SP (2025).** *Boas Práticas em Sutura Simples: Guia para Enfermeiros.*
- **Resolução Cofen nº 731/2023.** Delimitação do escopo da sutura simples pelo enfermeiro.
- O conteúdo é educacional e não certifica competência. Antes de uso institucional, a matriz de avaliação deve passar por validação pedagógica e de especialistas.
- Limitações da V1 e roadmap de V2/V3 estão detalhados em `RELATORIO.md`.
