# Relatório — app React Native da Scørp

> Esqueleto preparado em 2026-12-21 pela frente de documentação, em
> paralelo às frentes de código/prova visual e de builds. O que já é fato
> conhecido está preenchido; o que depende das outras frentes está marcado
> como `[PENDENTE: …]` e **não** deve ser lido como resultado. Nenhum
> número aqui foi inventado: tamanho/hash/versão de binário só entram
> depois de medidos no artifact final.

## Contexto

- A Scørp é a rede social do Italo, com site em
  https://scorp-social.vercel.app. Ele quer o app móvel em **React Native
  de verdade, sem WebView** e sem carregar o site ao vivo dentro do app.
- Um app Expo anterior, de design divergente, foi **rejeitado por ele e
  excluído** (não reutilizar). A correção dele, em 2026-12-21: o erro foi
  o design divergente, não a tecnologia.
- Direção definida por ele em 2026-12-21 (base às 13:22, confirmação para
  prosseguir às 13:30): pegar o **primeiro APK original do Antigravity /
  site original** e só reformular mais arrumadinho, com o mesmo design,
  usando bibliotecas profissionais (Lucide, Reanimated). Divergindo o APK
  do site atual: o site manda no conteúdo, o APK manda no formato de app.
- **A API do site está fora do ar** (Prisma `planLimitReached`;
  `/api/health` e `/api/state` retornando 500, confirmado em 2026-12-21).
  Consequência: login e feed reais não são prováveis agora, e nenhuma
  tela logada com dados reais foi capturada ou validada.
- O Italo **não tem computador à mão**, o que decide a rota de instalação
  no iPhone (ver `docs/INSTALACAO.md`).
- Produção do site não foi tocada por este trabalho.

## Auditoria de fidelidade

Auditoria somente leitura feita em 2026-12-21, registrada em
`docs/referencia-site/` (`TOKENS.md`, `TELAS.md`, `API.md`,
`APK-ORIGINAL.md`, `NOTAS.md` e capturas 390×844 em `capturas/`):

- O APK original é o site empacotado em WebView: o JS embutido nele é
  **idêntico, byte a byte, ao bundle de produção do site**; o CSS só
  difere por poda de utilitários não usados, sem mudança visual. Ou seja,
  reformular o APK original e seguir o site atual são a mesma referência.
- O site atual acrescenta duas camadas que o APK não tem: a remoção da
  área de vídeos longos (ficam só os shorts) e as microanimações premium.
  O app novo nasce sem vídeos longos e com as animações.
- Tokens reais extraídos do CSS de produção: 3 temas (preto `lights-out`
  padrão, cinza `dim`, branco `light`), identidade monocromática,
  CTA/publicar branco-quase no tema preto e preto no tema branco, azul só
  em selo/links e na linha fina da aba ativa.
- API real extraída do bundle: modelo de **estado global sincronizado**
  (`GET /api/state?compact=1` + `/api/auth/me` + `/api/users/directory`;
  mutações locais + `POST /api/sync`; publicar via `POST /api/posts`;
  Premium via `POST /api/premium/redeem`). Busca, feed, notificações,
  mensagens e shorts derivam do estado no cliente, sem endpoint próprio.
- Limitações da auditoria (detalhe em `NOTAS.md`): capturas em modo
  visitante com skeleton/vazio por causa da API fora; login/cadastro,
  post real, menu lateral aberto, compose, modais, shorts fullscreen,
  Spaces e DM aberta são conhecidos só pelo código, sem prova visual;
  só o tema preto foi capturado; payloads da API não validados ao vivo;
  o selo roxo "humano real" e o login só-logo sem Google/Apple são
  decisões posteriores do Italo, não estão no bundle auditado.

## App construído

Projeto em `~/workspace/scorp-rn` (detalhe no `README.md`):

- Stack: Expo SDK 58 + Expo Router + React Native 0.88.2 + TypeScript
  strict; Lucide como família única de ícones; Reanimated + Gesture
  Handler para animações/gestos; `expo-image`, `expo-video` (só shorts),
  `expo-secure-store` para o token, AsyncStorage para cache/preferências.
- Identidade: nome `SCØRP`, `android.package` e `ios.bundleIdentifier`
  `com.delta.social` (mesmo pacote do APK original), portrait, tema
  escuro.
  [PENDENTE: confirmar `version`/`versionCode`/`buildNumber` finais no
  `app.json` — em 2026-12-21 ele trazia `version 1.0.0` sem
  `versionCode`; requisitos em `docs/BUILDS.md`.]
- Telas (`src/app/`): entrada, login, cadastro, abas como o site (home
  "Seu feed"/"Seguindo", buscar, mensagens, perfil), notificações,
  conversa (DM), perfil por @, menu lateral, configurações (tema;
  gestos de deslizar post ligável/desligável), Premium por token, shorts
  em tela cheia e compor/publicar.
- Design system centralizado em `src/theme/` com os tokens reais da
  auditoria (3 temas); `PostCard` com deslize para curtir/repostar e
  caixinha atrás mostrando o ícone, só no app e configurável.
- Cliente de API em `src/api/` no modelo real do site, com erro honesto e
  cache da última leitura quando a API não responde — nunca dado falso
  como real.
- Mutações ainda não ligadas, com aviso honesto na tela (nada enviado nem
  alterado): comentários, seguir e editar perfil. A DM tenta a API e
  mostra o erro mantendo o texto, sem envio provado com a API fora.
- [PENDENTE: ícone oficial — os arquivos em `assets/` são placeholder
  escuro com Ø; trocar pelo oficial e confirmar no build final.]

## Prova visual

- Referência: capturas 390×844 do site (tema preto, modo visitante) em
  `docs/referencia-site/capturas/` — home, explorar, notificações,
  mensagens, perfil, Premium, configurações e rotas de login/shorts.
- [PENDENTE: capturas/prova visual do app RN lado a lado com a referência,
  tela a tela, nos 3 temas (preto/cinza/branco) e em largura de celular —
  frente de código/prova visual.]
- [PENDENTE: prova do app instalado abrindo dentro do app (sem cair no
  navegador) em aparelho real Android e, se houver rota, iPhone.]
- Sem API, prova logada com dados reais continua impossível nesta rodada;
  skeleton/vazio/erro é o estado esperado e deve aparecer como tal nas
  capturas, sem dado de exemplo disfarçado de real.

## Builds / arquivos

- Rota de build: GitHub Actions (Android APK+AAB e iOS IPA não assinado
  como artifacts), documentada em `docs/BUILDS.md`, incluindo assinatura
  Android, o que fazer sem os secrets (build efêmero, só para teste) e o
  checklist de validação antes de distribuir. Instalação:
  `docs/INSTALACAO.md`.
- [PENDENTE: link/identificação do run final de cada workflow e nome dos
  artifacts baixados.]
- [PENDENTE: tamanho e SHA-256 de cada binário final
  (`SCORP-release.apk`, `SCORP-release.aab`, `SCORP-unsigned.ipa`),
  medidos no artifact — não estimar.]
- [PENDENTE: confirmar no `BUILD-INFO.txt` a assinatura do APK final
  (oficial ou efêmera) e, com isso, qual hipótese de instalação vale:
  desinstalar o APK original antigo uma vez (assinatura mudou) ou
  atualizar por cima para quem tem v5.7.1+ na mesma chave. Ver
  `docs/INSTALACAO.md`.]
- [PENDENTE: confirmar package/versionCode/versionName do APK final e
  bundleId/versão/build do IPA final contra `docs/BUILDS.md`.]

## Verificação

- Fato conhecido: auditoria de referência concluída e registrada em
  `docs/referencia-site/`, com limitações explícitas em `NOTAS.md`;
  API fora confirmada por `/api/health` e `/api/state` retornando 500 em
  2026-12-21.
- [PENDENTE: resultado de `npx tsc --noEmit` (typecheck) na versão final
  do código.]
- [PENDENTE: resultado de lint/doctor do Expo, se rodados.]
- [PENDENTE: prova de bundle (`expo export`) e/ou build nativo verde, com
  identificação do run.]
- [PENDENTE: checklist de validação dos binários de `docs/BUILDS.md`
  executado item a item (assinatura, badging, estrutura do IPA, hashes).]
- [PENDENTE: teste de instalação em aparelho real e clique nos fluxos
  principais que não dependem da API (abrir, navegar entre abas/telas,
  trocar tema, gestos).]

## Não testado / bloqueios

- **Login, cadastro, feed, publicar, curtir/repostar, DM e Premium com
  dados reais: não testados** — API fora do ar (Prisma
  `planLimitReached`). Payloads vieram do bundle do site e precisam de
  revalidação ao vivo quando o banco voltar, antes de declarar a
  integração pronta.
- Temas cinza e branco: tokens auditados, sem captura de referência;
  conferência visual pendente (ver "Prova visual").
- Comentários, seguir e editar perfil: mutações não ligadas por decisão
  desta rodada, com aviso honesto na tela.
- iPhone sem computador: rota grátis (AltStore/Sideloadly) exige
  computador no setup e na renovação a cada 7 dias; restam certificado
  pago de terceiro (risco de revogação; nunca entregar a senha do Apple
  ID) ou Apple Developer US$ 99/ano com TestFlight/App Store (revisão da
  Apple e API de volta antes). Decisão do Italo pendente — detalhe em
  `docs/INSTALACAO.md`.
- [PENDENTE: qualquer bloqueio novo das frentes de código/builds —
  registrar aqui com a evidência, sem suavizar.]

## Próximo passo

1. Fechar os `[PENDENTE]` de prova visual, builds e verificação com os
   resultados reais das outras frentes (ícone oficial, capturas nos 3
   temas, hashes/tamanhos/assinatura dos binários, typecheck e teste em
   aparelho).
2. Confirmar a hipótese de instalação do Android a partir do build final
   e anunciar a instrução certa (atualizar por cima ou desinstalar uma
   vez).
3. Italo decidir a rota do iPhone: certificado pago de terceiro para
   testar já, ou esperar a API e ir de Apple Developer/TestFlight.
4. Quando a API voltar: revalidar payloads ao vivo (auth, state, sync,
   posts, Premium), ligar as mutações que faltam (comentários, seguir,
   editar perfil, DM) e só então declarar login/feed provados — com
   prova logada em celular, nos 3 temas.

## Atualização de builds — 2026-12-21 14:43 -03

- Secrets de assinatura Android cadastrados no repo privado
  `oneseek2-pixel/scorp-rn` direto dos arquivos locais, sem expor valores;
  nenhum segredo/keystore/.env entrou no commit (76 arquivos conferidos).
- Commits: `00fe7d4` (app completo), `0d59e47`
  (`experiments.inlineModules.watchedDirectories=["src"]`), `f235ca7`
  (newline antes do append no `gradle.properties` do workflow Android).
  `npx tsc --noEmit` limpo localmente antes do push e após a correção de config.
- Android: runs `50848593729` e `50849903186` falharam em
  `:expo:generateInlineModules` (JSON corrompido pelo append colado na
  última linha do `gradle.properties`); **não foi falha de assinatura/senha**
  — o passo de assinatura oficial via secrets passou e a falha foi antes
  do empacotamento. Correção em `f235ca7`, run `50851551296` disparado;
  resultado final desse run ainda não verificado nesta frente.
- iOS: nenhum IPA gerado. Runs `50848594063`, `50849903164`,
  `50851551288`, `50854866138` e `50857946040` morreram na fila do runner
  `macos-26` sem executar steps (cancelamento por concorrência nos pushes
  e, nos últimos três, capacidade do GitHub: job não adquirido após
  ~15 min). Não é erro de código; re-disparar quando houver capacidade.
- Ícone oficial e versão 6.0.0/versionCode 600/buildNumber 600 confirmados
  no `app.json`; prova visual em `docs/prova/` + `docs/PROVA.md`.
- Pendências reais: validar binários quando os runs verdes existirem
  (package/versão/assinatura, estrutura do IPA, tamanhos, SHA-256),
  baixar para `releases/android` e `releases/ios`, teste em aparelho real
  e prova logada quando a API voltar.
