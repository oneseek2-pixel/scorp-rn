# SCØRP — app React Native

App móvel da Scørp (https://scorp-social.vercel.app) em **React Native de
verdade — sem WebView e sem carregar o site ao vivo dentro do app**.

## Direção

Em 2026-12-21 o Italo (dono) rejeitou um app Expo anterior de design
divergente (excluído; não reutilizar) e definiu a direção deste projeto,
confirmada por ele às 13:30 do mesmo dia:

- Pegar o **primeiro APK original do Antigravity / site original** e só
  **reformular mais arrumadinho**: mesmo design e identidade, com mais
  capricho de espaçamento, alinhamento e animações — nada de design novo.
- Se o APK original divergir do site atual, **o site manda no conteúdo e o
  APK manda no formato de app**. Na prática (auditoria em
  `docs/referencia-site/APK-ORIGINAL.md`): o JS embutido no APK original é
  idêntico ao bundle de produção do site; o site atual só acrescenta a
  remoção da área de vídeos longos (ficam só os shorts) e as microanimações
  premium — e é isso que o app segue.
- Bibliotecas profissionais: **Lucide** como família única de ícones e
  **Reanimated** (com Gesture Handler) para animações e gestos.
- Nada aqui toca a produção do site: este repositório é só o app.

A referência fiel do design está auditada em `docs/referencia-site/`:
`TOKENS.md` (cores/temas/tipografia/raios/movimento), `TELAS.md` (anatomia
de cada tela, com capturas 390×844 em `capturas/`), `API.md` (endpoints e
payloads reais extraídos do bundle do site), `APK-ORIGINAL.md` (inventário
do APK original e divergências) e `NOTAS.md` (método e limitações da
auditoria).

## Stack

Versões conforme `package.json` em 2026-12-21:

- **Expo SDK 58** (`expo ~58.1.4`) + **Expo Router** (`~58.1.1`) +
  **React Native 0.88.2** / React 19.3.0 + **TypeScript** (strict)
- **Lucide** (`lucide-react-native`) — família única de ícones
- **Reanimated 4.7.1** + `react-native-gesture-handler` — transições,
  modais subindo de baixo, microinterações e o gesto de deslizar post
  (curtir/repostar, configurável)
- `expo-image` (imagens), `expo-video` (só vídeos curtos/shorts),
  `expo-secure-store` (token de sessão), AsyncStorage (cache da última
  leitura do estado + preferências), `react-native-svg`,
  `react-native-safe-area-context`, `react-native-screens`

Identidade no `app.json` (2026-12-21): nome `SCØRP`, slug/scheme `scorp`,
`android.package` e `ios.bundleIdentifier` = `com.delta.social` (mesmo
pacote do APK original), orientação portrait, tema escuro, splash sobre
`#08090B`.
[PENDENTE: confirmar `version`/`versionCode`/`buildNumber` finais no
`app.json` — em 2026-12-21 ele ainda trazia `version 1.0.0` sem
`versionCode`; os requisitos de versão para atualizar por cima do APK
original estão em `docs/BUILDS.md`.]

## Como rodar localmente

Pré-requisitos: Node.js e npm instalados. Na raiz do projeto:

```bash
npm install
npx tsc --noEmit        # checagem de tipos (script: npm run typecheck)
npx expo start          # servidor de desenvolvimento (script: npm start)
```

Scripts do `package.json`: `start`, `android`, `ios` e `web`
(`expo start --android|--ios|--web`) e `typecheck`.

Observações honestas:

- O app usa módulos nativos (Reanimated, Gesture Handler, SecureStore,
  expo-video). Para rodar no aparelho, o caminho é um **development build**
  (build de desenvolvimento instalado no celular) conectado ao
  `expo start`; o Expo Go só inclui os módulos nativos que ele já traz e
  pode não bastar depois de adicionar biblioteca nativa.
- `npx expo export --platform web` serve como prova de que o bundle
  compila, mas **não** prova o app no celular.
- Sem a API do site no ar (ver "Estado honesto"), rodar localmente mostra
  as telas com skeleton/vazio/erro — não há login nem feed reais para
  testar agora.
- Builds instaláveis (APK/AAB/IPA) saem pelo GitHub Actions; ver
  `docs/BUILDS.md`. Instalação no aparelho: `docs/INSTALACAO.md`.

## Estrutura de pastas

```
scorp-rn/
├── app.json                  # config Expo (nome, pacote, ícone, splash, plugins)
├── package.json              # dependências e scripts
├── assets/                   # ícone, ícone adaptativo Android, splash, favicon
├── docs/
│   ├── BUILDS.md             # como saem APK/AAB/IPA (GitHub Actions) e validação
│   ├── INSTALACAO.md         # instalar no Android e no iPhone (rotas e riscos)
│   └── referencia-site/      # auditoria do site/APK original (TOKENS/TELAS/API/…)
├── RELATORIO.md              # relatório da entrega (contexto, prova, pendências)
└── src/
    ├── app/                  # telas (Expo Router; cada arquivo é uma rota)
    │   ├── index.tsx         # entrada
    │   ├── login.tsx / cadastro.tsx
    │   ├── (tabs)/           # abas como o site: index (home), buscar,
    │   │                     #   mensagens, perfil
    │   ├── notificacoes.tsx
    │   ├── conversa/[id].tsx # conversa (DM)
    │   ├── perfil/[username].tsx
    │   ├── menu.tsx          # menu lateral
    │   ├── configuracoes.tsx
    │   ├── premium.tsx       # Premium por token/código
    │   ├── shorts.tsx        # vídeos curtos em tela cheia
    │   └── compor.tsx        # compor/publicar post
    ├── api/
    │   ├── client.ts         # cliente HTTP no modelo real do site
    │   └── types.ts          # tipos + estado vazio
    ├── components/           # PostCard, ProfileView, AuthForm, ScreenHeader, ui
    ├── state/AppState.tsx    # estado global do app (carregamento/cache/erro)
    └── theme/index.tsx       # design system: 3 temas e tokens do site
```

Detalhes que importam:

- `src/theme/` centraliza os 3 temas do site (preto `lights-out`, padrão;
  cinza `dim`; branco `light`) com os tokens reais de
  `docs/referencia-site/TOKENS.md` — identidade monocromática, sem linhas
  azuis de contorno, botões cinza sem contorno, modais cinza opacos
  arredondados. CTA/publicar segue o site: branco-quase no tema preto,
  preto no tema branco.
- `src/api/` replica o modelo do site (estado global sincronizado, não
  REST granular): `GET /api/state?compact=1` + `/api/auth/me` +
  `/api/users/directory` para carregar; mutações locais +
  `POST /api/sync`; publicar via `POST /api/posts`; Premium via
  `POST /api/premium/redeem`. Busca, feed "Seu feed"/"Seguindo",
  notificações, mensagens e shorts derivam do estado sincronizado, como
  no site. Token de sessão fica no SecureStore (no web, AsyncStorage).
- `src/components/PostCard.tsx` traz o deslize para curtir/repostar só no
  app (ligável/desligável em Configurações), com a caixinha atrás
  mostrando o ícone da ação.

## Estado honesto (2026-12-21)

- **A API do site está fora do ar**: `/api/health` e `/api/state`
  retornam 500 (Prisma `planLimitReached`). Logo, **login e feed reais
  não são prováveis agora** — nenhuma tela logada com dados reais foi
  validada. Os payloads da API foram extraídos do bundle do site
  (`docs/referencia-site/API.md`) e **não foram validados ao vivo**;
  quando o banco voltar, é preciso revalidar state/sync/auth antes de
  declarar a integração pronta.
- Com a API fora, o app mostra skeleton/vazio/erro honesto e, se houver,
  o cache da última leitura — **nunca dado falso apresentado como real**.
  Seed/mídia de exemplo do APK original não entra como conteúdo real.
- **Mutações ainda não ligadas, com aviso honesto na tela** (nada é
  enviado nem alterado): comentários (tocar em comentar avisa que abre
  quando a API voltar), seguir e editar perfil (mesmo aviso). A conversa
  (DM) tenta falar com a API e mostra o erro mantendo o texto no campo,
  mas o envio real também não está provado com a API fora.
- Ligado no código, mas **sem prova ao vivo** enquanto a API não volta:
  login/cadastro, carregar estado/feed, curtir/repostar (via sync),
  publicar post e resgatar token Premium.
- **Ícone**: os arquivos em `assets/` são placeholder escuro com Ø
  [PENDENTE: trocar pelo ícone oficial e confirmar no build final].
- Fora do escopo inicial, como no site auditado: área de vídeos longos
  (removida; só shorts). Spaces/comunidades/listas existem no bundle do
  site, mas não são telas deste app nesta rodada.
- O selo roxo simples de "humano real" é decisão do Italo posterior ao
  bundle auditado (no bundle existe "% Humano"); o app já o prevê no
  perfil, mas a cor/regra final é item a confirmar com ele.

## Documentos relacionados

- `docs/INSTALACAO.md` — como instalar o APK no Android e as rotas reais
  para o iPhone (inclusive sem computador).
- `docs/BUILDS.md` — workflows de build, assinatura Android, como baixar
  os artifacts e o checklist de validação dos binários.
- `RELATORIO.md` — relatório desta entrega, com o que está provado e o
  que está pendente.
