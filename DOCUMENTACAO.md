# SKINSUT VR

## Documentação de desenvolvimento da V1

Este arquivo acompanha a primeira versão do simulador. A ideia é registrar o que foi construído, por que cada decisão foi tomada e o que ainda falta, sem transformar o texto em um manual frio de instalação. O README cobre a parte operacional. Aqui fica o raciocínio do projeto.

## Como o projeto começou

A dificuldade de treinar sutura simples fora do ambiente de prática é conhecida. O material é descartável, o instrutor precisa acompanhar cada aluno e a repetição em tecido real tem custo e limite. Eu queria uma forma de repetir o protocolo inteiro, não só a parte mecânica do ponto, e queria que isso rodasse no computador que eu já tinha, sem depender de uma máquina potente ou de um headset caro.

Daí veio a proposta do SKINSUT VR: um laboratório virtual em que o aluno percorre as dez etapas do atendimento, toma decisões clínicas, executa quatro pontos simples e recebe uma devolutiva com nota, medalha e detalhamento por domínio. A V1 foi pensada para funcionar em três frentes: mouse e teclado, mesa digitalizadora e VR por WebXR. A mesa digitalizadora entrou porque a caneta se aproxima mais do gesto de um instrumento cirúrgico do que o mouse. O VR entrou como extensão, não como requisito.

O conteúdo segue a delimitação da Resolução Cofen nº 731/2023 e usa como referência o guia de Boas Práticas em Sutura Simples do Coren-SP, de 2025. O simulador é educacional. Ele não certifica competência e não substitui avaliação clínica real. Essa ressalva aparece no menu, no relatório e nos termos de uso, porque é parte do compromisso do projeto, não um aviso decorativo.

## O que a V1 entrega

O caso é uma ferida incisa limpa de 6,5 cm no antebraço de um paciente adulto, com quatro pontos planejados. O aluno passa por avaliação inicial, comunicação e consentimento, preparo do ambiente, assepsia, anestesia, planejamento, execução dos pontos, confecção dos nós, finalização e registro.

A cena 3D é toda procedural. Não há download de modelo, textura comprada ou asset externo. O laboratório, a pele, a ferida, os instrumentos, a bandeja, o paciente e os painéis de interface são gerados por código. Isso pesou na escolha porque o requisito era rodar em PC modesto e em VR standalone, onde cada megabyte e cada triângulo contam.

A avaliação soma 1.000 pontos em nove domínios e 32 itens. O motor aceita frações de item, aplica penalidades e fecha itens não registrados como omissão. Erros críticos, como iniciar sem consentimento, quebrar assepsia ou encerrar sem registro, bloqueiam a aprovação mesmo quando a pontuação é alta. As faixas ficaram assim:

| Classificação | Critério |
|---|---|
| Ouro | 900 a 1.000 pontos, sem erro crítico |
| Prata | 750 a 899 pontos, sem erro crítico |
| Bronze | 600 a 749 pontos, sem erro crítico |
| Em desenvolvimento | abaixo de 600 pontos, sem erro crítico |
| Não aprovado | qualquer erro crítico |

O relatório final mostra a nota, a classificação, o desempenho por domínio, a variação em relação à tentativa anterior, a tabela dos pontos executados e os erros críticos. O histórico fica no navegador, com ranking local e exportação em JSON, CSV e PDF pelo diálogo de impressão.

## Por que escolhi essa arquitetura

Usei Vite com Three.js e JavaScript puro, em módulos ES. Cheguei a considerar um framework de interface, mas o escopo não pedia isso. A maior parte da interação acontece dentro da cena 3D, e uma camada extra de componentes acabaria criando duas fontes de verdade para o mesmo estado. Com JavaScript direto, o fluxo fica explícito: o app controla a cena, os passos conversam com o app e a interface 2D cuida do menu, do relatório e do ranking.

A decisão que mais mudou o projeto foi desenhar a interface dos passos em canvas e aplicar o resultado como textura em painéis 3D. Em vez de criar uma interface HTML flutuando sobre a cena, os painéis fazem parte do mundo. O mesmo painel recebe o clique do mouse, o toque da caneta e o raio do controle VR. Isso evitou duplicar telas e deixou a experiência coerente entre os três modos. O custo é que qualquer ajuste visual precisa ser desenhado em canvas, mas o ganho em consistência compensou.

A persistência ficou em `localStorage`. A V1 não tem backend, login ou sincronização, então um banco de dados seria peso sem uso. As tentativas ficam na chave `skinsut.v1.attempts`, as preferências em `skinsut.v1.settings`. O limite é claro: o histórico vive naquele navegador. Se o aluno trocar de máquina ou limpar os dados do site, perde o ranking. Para a V1, isso foi aceitável e ainda ajuda na privacidade, porque nenhum dado de treino sai do dispositivo.

Também criei três presets de qualidade: baixa, média e alta. A qualidade automática estima o perfil pela memória e pelo número de núcleos do processador. Se a taxa de quadros fica abaixo de 32 por alguns segundos, o app reduz para baixa e avisa no HUD. Depois da rodada de realismo da bancada, a cena fica na faixa de 143,7 mil triângulos e 289 chamadas de desenho no preset médio, tanto no menu quanto durante a tentativa. O teto que usei foi de 150 mil triângulos e 300 chamadas, porque o mesmo código precisa caber em VR standalone.

O upgrade visual trocou as caixas simples por formas arredondadas, materiais PBR e texturas procedurais mais densas. A pele ganhou poros, pelos, borda enrolada e ferida em camadas. A bandeja recebeu instrumentos com tesoura, porta-agulhas, pinça, seringa com graduação, ampola e gaze com trama. O laboratório ganhou pia, torneira curva, monitor, relógio, suporte de soro e foco cirúrgico. Para não estourar o orçamento, mantive tudo procedural e medi a cena a cada bloco. Também reduzi a exposição e a intensidade das luzes depois de notar que a pele estava lavada demais.

Uma segunda rodada de modelagem refinou o que o primeiro upgrade deixou áspero. A pele do modelo de treino ganhou microrrelevo na superfície e mais segmentos no corpo, na borda enrolada e no leito da ferida; os nós e o fio também ficaram mais suaves. Os instrumentos e o laboratório receberam mais subdivisões em cilindros, argolas e cantos arredondados, e a agulha curva passou a ter arco e ponta mais finos. A mesa cresceu para 1,42 x 0,78 m e a câmera desktop se aproximou, com alvo mais alto para manter a cabeça da enfermeira no quadro. O paciente virou uma profissional de enfermagem: uniforme cirúrgico azul-marinho com decote V, bolso de peito com bordado dourado "Marina Passos / Enfermeira", touca escura com estrelas douradas, máscara branca com pregas e alças atrás das orelhas. Tudo continua procedural, com texturas desenhadas em canvas.

A terceira rodada corrigiu um bug de oclusão: o recipiente amarelo de perfurocortantes projetava-se sobre a faixa de alternativas do painel 3D e a borda esquerda do painel era cortada na câmera desktop. Como a interface pertence ao mundo 3D, resolvi nas duas camadas: o painel e o HUD passaram a usar `depthTest: false` com `renderOrder` alto, e o painel foi recuado e centralizado para `(-0,30, 1,06, -0,20)` com rotação Y de 0,40 rad. O recipiente foi para o canto direito/traseiro `(0,58, -0,25)`, ganhou etiqueta de risco biológico, faixa preta, base, alça e sombra de contato. A bancada recebeu tampo inox com mapas PBR de cor, normal e rugosidade, protetor traseiro, perfil de borda com parafusos instanciados, travamentos tubulares, pés niveladores, prateleira com bordas de contenção e gaveteiro com frentes metálicas. Parafusos, colares de nível e suportes de puxador usam `InstancedMesh`, para manter o custo em chamadas de desenho. Por fim, o botão "VR NOT SUPPORTED" do three.js é escondido em desktop, porque criava uma faixa clara sobre a base da bancada.

A chegada de um Meta Quest 3S levou a uma quarta rodada, voltada ao standalone. O código detecta `Quest|Pico|Vive Focus|Android` no `userAgent` e, quando não há `Windows|Macintosh`, aplica o perfil `baixo`, `framebufferScaleFactor = 0,85` e `foveation = 0,6` antes/na abertura da sessão. O layout 3D ganha versão XR: painel 1,35× e HUD 1,25×, deslocados para perto do centro, porque as lentes Fresnel do 3S têm menos nitidez na borda. Os Touch Plus não têm anel de rastreamento, mas isso é irrelevante para o WebXR: o raio vem de `targetRaySpace`, e o app desenha uma linha por mão com um ponto de impacto no alvo. Também passei a usar a constante `XR_PLAYER`, a ouvir `connected`/`disconnected` para esconder raios de controles ausentes e a liberar geometrias/materiais ao encerrar a sessão. O guia operacional está em `VR_QUEST.md`, incluindo `adb reverse` para usar `localhost` como contexto seguro. O caminho foi validado por build e inspeção de estado, mas ainda não passou por teste físico no headset.

Uma quinta rodada transformou a sutura em interação 6DOF. `src/vr/tools.js` monta um porta-agulhas com fio na mão direita e uma pinça na esquerda, ambos fixos ao controle com a ponta a 12 cm no eixo -Z. `src/vr/surgery.js` gerencia pegada/soltura pelo squeeze, confirmações pelo gatilho, haptics (`hapticActuators`/`vibrationActuator`) e a conversão de gestos físicos nos mesmos números do fluxo desktop: a ponta fornece entrada/saída, a orientação fornece o ângulo (`asin(|axis.y|)`), o deslocamento vertical fornece a profundidade e a distância da puxada da pinça fornece a tensão do nó. Métricas de tremor e velocidade de ponta são registradas apenas em log, sem alterar a matriz de 1.000 pontos. Os textos do painel mudam quando `inputMode === 'vr'`, explicando cada gesto. Em desktop nada disso é ativado: o smoke test das 10 etapas e as métricas de render continuam iguais.

A última rodada aproximou o campo cirúrgico do usuário: `PAD.z` passou de 0,07 para 0,17 m, o modelo de pele cresceu de 26×18 cm para 29×20 cm, a bandeja foi deslocada para `z = 0,14` e escalada em 1,28× — instrumentos, etiquetas e alvos de clique ficam bem maiores no Quest 3S. O jogador VR passou a ficar em `z = 0,82` (antes 0,95) e o painel 3D em `z = -0,30` (antes -0,42), reduzindo o alcance necessário para tocar a ferida e melhorando a leitura. Como a geometria da pele é construída a partir de `PAD.width` e `PAD.depth`, as medições clínicas em milímetros continuam exatas.

## Como a interação funciona

Cada ponto simples é dividido em quatro momentos: entrada, ângulo, profundidade e saída. O aluno clica na pele para marcar a entrada, ajusta o ângulo em uma barra, define a profundidade e clica na saída. Depois vem o nó, com uma barra de tensão que oscila e precisa ser confirmada na faixa ideal. São quatro pontos, e o conjunto alimenta as métricas de técnica.

As métricas que entram na nota são distância das bordas, simetria entre entrada e saída, ângulo, profundidade e tensão do nó. A meta do caso é entrada e saída a 5 mm da borda, ângulo de 90 graus, profundidade entre 4,5 e 5 mm e tensão em torno de 62%. Os anéis-guia mostram onde ficam os pontos planejados, mas não obrigam o aluno a acertar. Eles existem para dar referência espacial sem transformar a tarefa em um clique automático.

Na mesa digitalizadora, a caneta chega ao navegador como um ponteiro comum. Não precisei de driver especial nem de integração proprietária. A pressão da caneta não é usada nesta versão, o que simplifica a compatibilidade. No VR, o botão de entrada cria a sessão WebXR, o treino começa automaticamente e os controles viram raios com um ponto de mira. O gatilho executa a mesma ação do clique.

## O que testei e o que corrigi

A matriz de pontuação tem teste automatizado para garantir que ela fecha em 1.000 pontos. Também há testes para as curvas de nota, a classificação por faixa, o bloqueio por erro crítico, o motor de pontuação, a persistência, o ranking e a exportação CSV. São 12 testes, todos passando na versão atual.

Fiz uma execução completa de ponta a ponta no desktop: dez etapas, quatro pontos, quatro nós, sem erro crítico e sem omissão. O resultado fechou em 1.000/1.000, classificação Ouro. Essa execução serve como referência de que o fluxo principal está inteiro, não como prova de que a avaliação está calibrada. Uma coisa é o motor somar corretamente. Outra é a matriz representar o que um instrutor consideraria uma boa sutura. A segunda parte ainda depende de validação pedagógica.

No meio do caminho apareceu um erro que vale registrar. Na etapa 7, a propriedade que guardava o ponto de saída se chamava `exit` e acabou sobrescrevendo o método de ciclo de vida `exit()` do passo. O resultado era um `TypeError` ao avançar. Renomeei a propriedade para `exitPoint` e o problema sumiu. Foi um daqueles casos em que o nome parecia natural, mas colidia com a estrutura da classe.

Outro ajuste veio da medição de simetria. A primeira execução completa ficou em 978/1.000, com perda apenas nessa métrica. Os anéis-guia estavam cerca de 1 mm acima da pele, e a perspectiva deslocava a leitura em aproximadamente 1,5 mm para cada lado. Baixei os anéis para praticamente a superfície, com offset de 0,02 mm, e a execução seguinte apresentou simetria média de 0,06 mm. O ponto ideal passou a fechar os 1.000 pontos sem gambiarra no motor.

Na rodada de modelagem mais recente, refiz o fluxo das 10 etapas para conferir o painel menor, a câmera aproximada e a mesa ampliada. A tentativa terminou com 4 pontos, 4 nós e 0 erros críticos; a nota ficou em 977/1.000 porque o teste escolheu a primeira alternativa de cada pergunta clínica, só para percorrer o roteiro rápido. Também medi zero sobreposição entre os rótulos da bandeja e verifiquei que o bordado do uniforme passou de 0,1% para 1,7% de pixels dourados na captura, o que confirma que o texto ficou visível.

O que não consegui testar foi o headset físico. O caminho WebXR está implementado, com `local-floor`, botão de entrada, raios de controle e início automático da sessão, mas a validação em hardware real ainda precisa ser feita. No PC, o botão aparece como "VR NOT SUPPORTED", o que é esperado. Para testar no Quest, o caminho mais confiável em desenvolvimento é conectar por USB, rodar `adb reverse tcp:5173 tcp:5173` e abrir `http://localhost:5173` no navegador do dispositivo. Fora de `localhost`, o WebXR exige HTTPS.

## Como rodar

No Windows, o caminho mais simples é dar duplo clique em `INICIAR.bat`. O script confere o Node.js, instala as dependências na primeira execução, sobe o servidor e abre o navegador. Para rodar manualmente:

```bat
npm.cmd install
npm.cmd run dev
```

No PowerShell desta máquina, use `npm.cmd` em vez de `npm.ps1` caso a política de execução bloqueie scripts. Para gerar a versão de produção:

```bat
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

O build sai em `dist/`. Os arquivos são estáticos e podem ser publicados em GitHub Pages, Netlify, Cloudflare Pages ou qualquer servidor de arquivos. O workflow em `.github/workflows/deploy.yml` já monta e publica no GitHub Pages quando a branch principal recebe um push. O `vite.config.js` usa caminhos relativos para funcionar tanto na raiz do domínio quanto em um subdiretório de repositório.

## Limitações da V1

A V1 tem um caso só. A ferida, o paciente e o roteiro são fixos. A deformação de tecido é simplificada: a pele não afunda nem repuxa como em um modelo com simulação física. Não há retorno tátil, nem avaliação automática de vídeo, nem painel docente. O histórico é local e não sincroniza entre dispositivos.

A matriz de 1.000 pontos é uma proposta. Ela foi construída para cobrir comunicação, segurança, técnica e registro, mas precisa ser discutida com enfermeiros que atuam na prática e com docentes da área antes de qualquer uso institucional. O mesmo vale para os pesos e para os critérios de erro crítico. A ferramenta pode apoiar o treino, mas não deve ser tratada como certificadora.

## Próximos passos

Para a V2, os caminhos mais óbvios são ampliar os casos clínicos, incluir um painel para o instrutor acompanhar várias tentativas e permitir exportar e importar histórico. Também faz sentido trabalhar a acessibilidade da interface, com mais contraste, navegação por teclado e ajustes de legibilidade nos painéis 3D.

Para a V3, a ambição é maior: retorno tátil em dispositivos compatíveis, treino multiusuário com instrutor no ambiente virtual e, talvez, certificação interna para cursos. Nada disso está pronto. A V1 é a base funcional que permite discutir essas etapas com dados concretos, e não só com ideias.

## Referências

- Coren-SP. *Boas Práticas em Sutura Simples: Guia para Enfermeiros*. 2025.
- Resolução Cofen nº 731/2023, que delimita o escopo da sutura simples pelo enfermeiro.
- Documentação do Three.js e da API WebXR.
- Relatório técnico e pedagógico completo em `RELATORIO.md`.
- Instruções de uso e publicação em `README.md`.
