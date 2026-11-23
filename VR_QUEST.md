# Quest 3S — como usar o SKINSUT VR

O simulador roda no **Meta Quest 3S pelo Meta Quest Browser**, sem aplicativo nativo. O headset identificado no vídeo usa controles **Touch Plus sem anel** e lentes **Fresnel**; nenhum desses detalhes exige modelo 3D específico no app. O WebXR expõe o raio do controle por `targetRaySpace`, então o gatilho funciona igual aos controles com anel.

A capacidade de armazenamento (128 GB ou 256 GB) não influencia este projeto: todo o conteúdo é procedural e o build completo tem menos de 200 kB gzip.

---

## O que foi adaptado no código

- **Qualidade standalone**: em Quest/Pico/Android detectado pelo `userAgent`, a sessão entra em `baixo`, com sombras desligadas.
- **Desempenho**: `framebufferScaleFactor = 0.85` e `foveation = 0.6`. O centro continua nítido para ler as alternativas; as bordas renderizam com menos custo.
- **Leitura no headset**: painel 3D 1,35× e HUD 1,25×, reposicionados mais perto do centro do campo visual.
- **Raio do Touch Plus**: linha de apontamento com cor por mão e ponto de impacto no alvo antes do clique.
- **Gatilho**: `selectstart` / `selectend` do WebXR. O botão de pegada (squeeze) não é usado nesta versão.
- **Referência espacial**: `local-floor`, para a bancada ficar na altura correta em relação ao piso.
- **Compatibilidade**: se usar Quest Link e abrir o site no Chrome/Edge do PC, o app continua no perfil desktop/Link.

---

## Opção 1 — desenvolvimento pelo cabo (recomendada)

Assim o óculos acessa `localhost` do PC, que o navegador trata como contexto seguro — requisito do WebXR.

1. No PC, instale o **Android platform-tools** (comando `adb` disponível).
2. Ative o **Modo Desenvolvedor** no Quest 3S e autorize **Depuração USB**.
3. Conecte o headset ao PC por USB-C e confirme a autorização no óculos.
4. No PC:

   ```bat
   adb devices -l
   adb reverse tcp:5173 tcp:5173
   npm.cmd install
   npm.cmd run dev:xr
   ```

5. No **Meta Quest Browser** do headset, abra `http://localhost:5173`.
6. Toque em **ENTER VR**. O simulador inicia automaticamente e a interface DOM desaparece.
7. Aponte com qualquer controle e pressione o gatilho para responder ou manipular os instrumentos.

Para encerrar o redirecionamento:

```bat
adb reverse --remove-all
```

---

## Opção 2 — build publicado em HTTPS

WebXR exige **HTTPS**, exceto em `localhost`. Para testar fora do cabo:

```bat
npm.cmd run build
npm.cmd run preview
```

`npm.cmd run preview` serve em HTTP apenas para conferência local. Para o Quest 3S, publique o conteúdo de `dist/` em um host HTTPS, um túnel HTTPS ou um servidor com certificado válido, e abra essa URL no Meta Quest Browser. Certificados autoassinados podem ser recusados pelo navegador do óculos.

---

## Solução de problemas

| Sintoma | Causa provável | Ação |
|---|---|---|
| Botão aparece como `VR NOT SUPPORTED` | Site aberto por HTTP em IP, ou navegador sem WebXR | Use `adb reverse` + `localhost`, ou HTTPS |
| `ENTER VR` aparece, mas nada acontece | Sessão negada pelo navegador | Use o Meta Quest Browser e verifique permissões de VR |
| Controle não aponta | Bateria/emparelhamento ou controle sem rastreamento | Reconecte o Touch Plus no menu do Quest |
| Texto pequeno | IPD/distância de visualização | Aproxime-se do painel; o layout XR já amplia a interface |
| Quedas de FPS | Outros apps em segundo plano | Feche apps no headset; o perfil standalone já é o mais leve |

---

## Limitações atuais

- Não há rastreamento de mãos na V1: o input é por raio dos controles.
- Não há locomoção nem teleporte: a bancada é estática, o que evita desconforto.
- O caminho WebXR foi implementado e validado em código/build, mas ainda não foi testado fisicamente neste Quest 3S.
