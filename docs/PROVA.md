# Prova visual — Scørp RN × site/APK original (2026-12-21)

Método: `npx expo export --platform web` servido localmente (127.0.0.1, SPA fallback),
Chromium headless (Playwright chromium-1260) via CDP, viewport **390×844**, tema
lights-out (preto, padrão), espera real de ~3,2 s por tela (sem virtual-time, que
congelava a animação de entrada). Home capturada entrando por "Pré-visualizar o
Scørp" na tela de entrada — **sem login e sem API** (API fora: Prisma
`planLimitReached`, `/api/health` e `/api/state` 500). Referências:
`docs/referencia-site/capturas/` (9 capturas do site guest). Lado a lado:
`docs/prova/comparativo-referencia-x-app.png`.

Capturas do app em `docs/prova/`: entrada, cadastro, home, busca, shorts,
notificacoes, mensagens, perfil, menu, configuracoes, premium (todas 390×844),
mais `icone-adaptive-circulo.png` e `splash-preview.png`.

## Ícone e versão

- Fonte: APK original `~/workspace/scorp-rollback-original/SCORP-Android-original.apk`
  (somente leitura), `assets/www/icons/icon-512.png` — **512×512, maior fonte
  disponível** — e `icon-maskable-512.png` para a safe-zone do adaptive.
- `assets/icon.png` e `assets/adaptive-icon.png`: 1024×1024 (upscale 2× Lanczos da
  fonte 512; sem fonte maior no APK). `favicon.png`: 64×64 da mesma arte.
- Adaptive Android: foreground = "S" creme extraído do maskable (transparente,
  safe-zone), background = gradiente azul amostrado dos cantos do ícone original,
  monochrome = silhueta branca do "S". Preview circular em `docs/prova/`.
- Splash: logo recortado de `assets/www/icons/splash-ios.png` do APK (1170×2532,
  logo 154×259) → `assets/splash-icon.png` 512×512 transparente sobre `#000000`.
- `app.json`: nome `SCØRP`, slug `scorp`, versão **6.0.0**, Android
  `com.delta.social` **versionCode 600**, iOS `com.delta.social` **buildNumber
  "600"**, splash `#000000`, adaptive background `#020118`. `package.json` 6.0.0.

## Tela por tela

### Entrada (login) — `390x844-app-entrada.png`
- Bate: fundo `#000`, logo "S" oficial grande (antes era o placeholder "Ø" em
  texto), campos escuros arredondados, botão primário `#eff3f4`/texto preto 50px,
  largura máx. 380px/padding 24 (medida do modal de auth do site).
- Corrigido: logo SVG oficial (path do `favicon.svg` do APK, fill `#fff1e7`),
  botão publicar/CTA nos tokens, campo 52px.
- Diverge: o site guest não tem tela de login capturável (é modal; a captura
  `rota-shorts-boas-vindas` mostra "Bem-vindo ao Scørp" com botões "Criar conta ou
  entrar"/"Encontrar pessoas"). O app abre direto no formulário, por decisão
  anterior do Italo (só logo grande, sem Google/Apple). Não provado: login real.

### Home — `390x844-app-home.png` × `390x844-home.png`
- Bate: header 56px (avatar 32 · logo S · sino) + abas 50px = **107px**; "Seu
  feed" 15px/800 com linha **#1b3a8a**, "Seguindo" cinza/500; skeleton de posts
  (avatar 48); barra inferior 64px com 4 ícones (home ativo branco, busca,
  envelope, perfil).
- Corrigido: alturas 56/50 (antes ~50/44), indicador branco → `#1b3a8a`, removido
  "+" da linha de abas (não existe no site), avatar 34→32, barra 56→64px, ícones
  26→28, FAB 56px só para logado (visitante no site não tem FAB), erro de API vira
  skeleton + nota discreta de retry (antes tela de erro cheia).
- Diverge: site guest mostra card "Pré-visualizando o Scørp" (Entrar/Criar conta)
  sobre a barra; o app mostra nota "Não foi possível atualizar agora…" porque a
  API está fora. Skeleton do app tem menos linhas/mídia maior que o do site.
  Não provado: feed/post reais, like/repost, FAB logado.

### Busca/explorar — `390x844-app-busca.png` × `390x844-explore.png`
- Bate: avatar, pill de busca escura "Buscar pessoas, assuntos…" 14,5px, claquete
  (shorts) e engrenagem; abas roláveis 50px com linha `#1b3a8a` em "Assuntos do
  momento"; skeleton abaixo.
- Corrigido: header 56px, placeholder com "…", fonte 14,5, aba ativa/inativa
  800/500, indicador `#1b3a8a`, erro → skeleton + nota.
- Diverge: sem card "Pré-visualizando"; tendências/pessoas reais não provadas.

### Shorts — `390x844-app-shorts.png` (sem referência visual; só [código])
- Tela cheia preta, voltar + "Shorts", vazio honesto ("Nenhum vídeo curto agora")
  sem exibir erro cru da API (corrigido nesta rodada).
- Não provado: vídeo fullscreen, deslize vertical, ações — sem API/shorts reais.

### Notificações — `390x844-app-notificacoes.png` × `390x844-notifications.png`
- Bate: header 52px voltar + "Notificações" 17/800 + engrenagem; abas
  "Todas"/"Menções" 50px linha `#1b3a8a`; vazio com sino, "Sem notificações",
  subtítulo idêntico ao site.
- Corrigido: antes não tinha abas e mostrava tela de erro; título 19→17.
- Diverge: nota de retry extra (API fora); notificações reais não provadas.

### Mensagens (DM) — `390x844-app-mensagens.png` × `390x844-messages.png`
- Bate: avatar + "Mensagens" + engrenagem + nova mensagem; busca pill "Buscar
  Mensagens Diretas"; abas "Caixa de entrada"/"Solicitações"; vazio com envelope,
  "Sua caixa de entrada está vazia", botão primário "Nova mensagem".
- Corrigido: busca, abas, ícone nova mensagem e vazio idêntico (antes: erro cheio).
- Diverge: nota de retry extra; conversas/DM aberta não provadas (sem login/API).

### Perfil — `390x844-app-perfil.png` × `390x844-profile.png`
- Bate: banner **192px** `#0f1114`, voltar/busca em círculo escuro sobre o banner,
  avatar grande com anel, "..." e estrela circulares, "Visitante Scørp",
  "@visitante", "0 Seguindo · 0 Seguidores", categorias pill 36px/13,5px
  ("Posts ⌄" ativa branca, Colab/Respostas/Destaques cinzas), skeleton abaixo.
- Corrigido: banner era `aspectRatio:3` (~130px) → 192px; categorias eram
  Posts/Respostas/Mídia/Curtidas → as do site; visitante antes via "Perfil
  indisponível" → perfil visitante igual ao site, com botão "Entrar" (no site
  guest o botão diz "Editar perfil"; no app, sem conta, "Entrar" é o honesto).
- Não provado: perfil logado, bio, selos, editar perfil, posts reais.

### Menu — `390x844-app-menu.png` (sem referência visual; só [código])
- Avatar/nome ou "Entrar", itens com ícones Lucide 28px (antes 24), rótulos do
  site ("Página Inicial", "Explorar"). Diverge: no app é tela cheia modal; no site
  é drawer lateral sobre o feed. Não provado: drawer com conta logada/badge 99+.

### Configurações — `390x844-app-configuracoes.png` × `390x844-settings.png`
- Bate: header voltar + "Configurações"/"@visitante", busca pill "Buscar
  configurações…", linha da conta (avatar, nome, "@visitante · Plano gratuito",
  chevron), seção "CONTA" e linhas ícone 24/título bold/subtítulo cinza/chevron
  (Sua conta, Verificação e planos com selo azul, Afiliados…, Segurança…,
  Privacidade) com textos idênticos aos da captura.
- Corrigido: antes eram cards de Tema/Gestos/Conta; agora a anatomia é a do site,
  com Tema (Preto/Cinza/Branco) e Gestos funcionais em "Exibição e
  acessibilidade" abaixo, e sair da conta. Busca filtra as linhas.
- Diverge: linhas sem destino real mostram aviso honesto ("abre quando a API
  voltar"); switch de gestos renderiza verde-azulado no web (padrão do
  react-native-web; no nativo segue trackColor do tema) — conferir no aparelho.

### Premium — `390x844-app-premium.png` × `390x844-premium.png`
- Bate: header "Scørp Premium" + subtítulo, logo S em anel circular, chip
  "30 DIAS GRÁTIS · CÓDIGO ÚNICO", título 30/800, texto idêntico, card "Fila de
  liberação gratuita" + botão 50px "Entrar na fila", card "Tenho um token de
  código" + chip "Uso único · 30 dias" + input pill "Digite seu token (ex:
  SCORP-VIP-2026)" + "Resgatar código". Cards `#16181c` raio 20.
- Corrigido: antes era tela simples "Premium por token" com ícone de chave;
  agora é a anatomia do site. "Entrar na fila" chama `POST /api/premium/waitlist`
  e resgate chama `POST /api/premium/redeem` (API.md).
- Diverge: anel do hero é linha `#1b3a8a` simples (site tem brilho azul/roxo);
  fila/resgate reais não provados (API fora).

## Correções de código nesta rodada

- `src/theme/index.tsx`: tokens `tabIndicator` (#1b3a8a / light #10255e), `logo`
  (#fff1e7), `verifiedBlue`, `bannerEmpty` (#0f1114).
- `src/components/ui.tsx`: `Logo` = SVG oficial do "S" (não mais "Ø"); selo
  dourado `#e2b719` (token real), azul por tema; skeleton avatar 48; `EmptyState`
  com ícone opcional e título 20.
- `src/components/ScreenHeader.tsx`: 52px, título 17/800, subtítulo opcional.
- Home/busca/mensagens/notificações: headers 56/52, abas 50, indicador
  `#1b3a8a`, vazios idênticos ao site, erro de API = skeleton/vazio + nota de
  retry (nunca dado falso).
- `(tabs)/_layout.tsx`: barra 64px, 4 ícones 28px, FAB 56px só logado.
- `ProfileView.tsx`: banner 192px, categorias do site, perfil visitante.
- `premium.tsx`/`configuracoes.tsx`: anatomia das capturas (ver acima).
- `menu.tsx`: ícones 28, rótulos do site. `AuthForm.tsx`: 380px/24, CTA 50px.
- `PostCard.tsx`: avatar 48. `shorts.tsx`: vazio sem erro cru.

## Divergências restantes / não provado (honesto)

1. **API fora** (Prisma `planLimitReached`): login, feed, posts, DM, perfil
   logado, shorts com vídeo, fila/token Premium e qualquer dado real **não**
   foram provados. Tudo acima é guest/vazio/skeleton, como as referências.
2. Card guest "Pré-visualizando o Scørp" do site não existe no app (o app entra
   por login/pré-visualização e mostra nota de retry quando a API falha).
3. Fonte: Inter não está empacotada; web usa fonte do sistema (15px mantido).
   Conferir Inter no build nativo.
4. Só tema lights-out capturado. Dim (`#1e2126`) e light (`#fff`/`#0f1419`) são
   tokens no tema, sem captura nesta rodada.
5. Capturas são do export **web** em Chromium headless, não de aparelho/emulador:
   safe-area, gestos, switch nativo, splash e ícone instalados não foram provados
   em Android/iOS.
6. Ícone 1024 é upscale da fonte 512 do APK (maior disponível); pode serrilhar
   em vitrine grande. Splash logo idem (154×259 de origem).
7. Menu é tela cheia, não drawer; hero Premium sem o brilho do site; skeleton com
   proporções levemente diferentes das do site.

## Verificação

- `npx tsc --noEmit`: limpo (sem saída).
- `npx expo export --platform web`: limpo, bundle gerado (entry ~1,1 MB) e usado
  nas capturas acima.
- Nada de deploy; produção do site não foi tocada; `~/workspace/scorp-mobile`
  não foi restaurado nem reutilizado.
