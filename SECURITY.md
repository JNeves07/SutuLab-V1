# Segurança e privacidade

O SKINSUT VR V1 é uma aplicação estática: roda inteiramente no navegador, sem backend, cadastro, banco de dados ou upload de arquivos. Isso reduz bastante a superfície de ataque, mas não elimina a necessidade de cuidados com o repositório e com a hospedagem.

Este documento usa a lista de verificação que costuma circular para publicação de sites. Cada item foi conferido no contexto real deste projeto.

## Conferência dos 21 pontos

| # | Item | Situação neste projeto |
|---|---|---|
| 1 | Chave de API protegida | Não existe chave de API. O app não faz chamadas de rede. |
| 2 | `.env` nunca exposto | Não há `.env` nem variáveis de ambiente. O `.gitignore` bloqueia `.env` para o futuro. |
| 3 | Nada de senha no código | Nenhuma senha, token ou segredo no repositório. |
| 4 | Login de verdade | Não há login. O app não tem contas de usuário. |
| 5 | Permissão no servidor | Não há servidor de aplicação. A hospedagem é estática. |
| 6 | Não confia no ID da tela | Não há telas por usuário nem consultas por identificador. |
| 7 | Cada um só vê o seu | O histórico fica no `localStorage` do próprio navegador, sem sincronização. |
| 8 | Banco travado | Não existe banco de dados. |
| 9 | Firebase, Supabase e storage | Não são usados. |
| 10 | Admin protegido | Não existe painel administrativo. |
| 11 | Debug desligado | O build de produção é minificado e não expõe endpoints de depuração. |
| 12 | Erro sem detalhe | A falha de WebGL mostra uma mensagem amigável, sem stack trace para o usuário. |
| 13 | Valida tudo no servidor | Não há servidor. As entradas são listas fixas de configuração. |
| 14 | Limpa o que o usuário manda | Os relatórios escapam os campos dinâmicos com `esc()` antes de montar HTML. |
| 15 | Upload protegido | Não existe upload de arquivos. |
| 16 | Sem injeção de SQL | Não há SQL nem banco relacional. |
| 17 | Limite de tentativas | Não há autenticação nem endpoint para limitar. O histórico local guarda no máximo 80 tentativas. |
| 18 | Git sem senha vazada | O repositório não contém credenciais. O `.gitignore` cobre `.env`, logs e arquivos locais. |
| 19 | Headers e CORS certos | O site é estático e não expõe API. Recomenda-se configurar headers no host (veja abaixo). |
| 20 | Testa como um estranho | O teste em janela anônima começa sem histórico e sem preferências, como um visitante novo. |
| 21 | Auditoria completa | Revisão manual do código e execução de testes automatizados antes da publicação. |

## Cuidados no repositório

- Nunca commitar `.env`, tokens, chaves ou arquivos de configuração local.
- Rodar `npm audit` antes de publicar uma nova versão.
- Manter `package-lock.json` versionado para builds reproduzíveis.
- Revisar dependências novas antes de adicioná-las.

## Cuidados na hospedagem

Como o site é estático, os headers de segurança dependem do host. Em GitHub Pages, Netlify, Cloudflare Pages ou servidor próprio, recomenda-se:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

A diretiva `style-src 'unsafe-inline'` é necessária porque parte do relatório e dos painéis usa estilos inline. Se o projeto evoluir para um backend, esta política deve ser revista.

## Dados de treinamento

- Chaves usadas: `skinsut.v1.attempts` e `skinsut.v1.settings`.
- Nenhum dado sai do dispositivo.
- O botão Limpar histórico, na tela de Ranking, apaga as tentativas.
- As exportações JSON, CSV e PDF são geradas localmente.

## Limites desta V1

- WebXR depende do navegador e do dispositivo. O fluxo foi implementado, mas a validação em headset físico ainda precisa ser feita.
- A matriz de 1.000 pontos é uma proposta pedagógica e não substitui validação por especialistas.
- O app não é um dispositivo médico e não deve ser usado em decisão clínica real.

## Como relatar um problema

Abra uma issue no repositório descrevendo o navegador, o sistema, o passo em que o erro ocorreu e, se possível, o console do desenvolvedor. Não inclua dados pessoais de pacientes.
