# SutuLab — resumo para download

**Data:** 2026-11-25

## Arquivo para baixar

| Item | Valor |
|---|---|
| Arquivo | `sutulab-v1.zip` (código-fonte completo) |
| Caminho | `C:\Users\marce\OneDrive\Documentos\SutuLab V1\sutulab-v1.zip` |
| Tamanho | 134.091 bytes (131,0 KiB) |
| SHA256 | `7E88B4F66327742B803327E72C2B391FA3532C861F6C075B6299A3367766BC99` |
| Commit | `d5c098d3a41fa1db1978b3834acc0f72eddb974f` |
| Commit curto | `d5c098d` |
| Commit anterior | `d5d509d` |

### Verificar o download

No PowerShell, dentro da pasta do projeto:

```powershell
Get-FileHash -Algorithm SHA256 .\sutulab-v1.zip
```

O resultado deve ser exatamente o SHA256 acima.

## Nome e identidade

O programa passou a se chamar **SutuLab**. A mudança cobre título da página, logo, HUD, relatórios em PDF/HTML, favicon, `INICIAR.bat`, pacote npm (`sutulab`), nomes dos downloads e documentação. As chaves antigas `skinsut.v1.*` são migradas automaticamente para `sutulab.v1.*`, preservando o histórico de tentativas e preferências.

## Correções incluídas

- **Gatilho VR corrigido:** o código verificava `sutura`, mas o ID real da etapa é `execucao`; nenhum gesto era confirmado e o gatilho bloqueava cliques no painel.
- **Painel reposicionado:** `(-0.56, 1.34, -0.26)`, escala `1.25`; borda direita em `x ≈ -0.24`, livre da ajudante.
- **Pegada facilitada:** raio da bandeja de 42 cm para 65 cm; porta-agulhas na direita e pinça na esquerda via `handedness`.
- **Controles sincronizados** quando o evento `connected` chega antes dos listeners.
- **Testes de regressão** para o gatilho VR.

## Validação

- `npm.cmd test`: 14/14 testes passaram.
- `npm.cmd run build`: OK — 703,12 kB JS / 189,07 kB gzip.
- Smoke no navegador sem erros de console; título e logo exibem SutuLab.
- Árvore Git limpa (exceto este resumo, que não é versionado). Nenhum push realizado.

## Como usar no Quest 3S

1. Reconecte o USB e autorize a depuração no óculos.
2. No PC: `adb reverse tcp:5173 tcp:5173`.
3. No Meta Quest Browser, abra `http://localhost:5173`.
4. Toque em **ENTER VR**.
5. Gatilho apontando para o painel = clique; na ferida = confirmação do gesto.
6. Pressione **pegada** perto da bandeja para segurar o instrumento.

Para rodar no PC sem o OpenCode: duplo clique em `INICIAR.bat`, ou Quest Link com Chrome/Edge.
