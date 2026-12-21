# Notas e limitações da auditoria (2026-12-21)

## O que foi feito
- Leitura: ~/MEMORY.md (trechos Scørp), ~/memory/topics/scorp.md,
  ~/workspace/custom-skills/verify_live_app_before_deploy/SKILL.md e o
  AGENTS.md de ~/workspace/scorp-rn (projeto Expo já existe na pasta;
  esta auditoria só adicionou docs/referencia-site/, não tocou código).
- Site ao vivo baixado por curl: index.html, index-Cpkh-Q9x.js,
  index-HTgB8K6W.css, premium-animations.css/.js, remove-videos.js,
  manifest, favicon. /api/health e /api/state confirmados 500.
- APK original inspecionado como zip (somente leitura): inventário,
  hashes comparados com produção, pacote/activity, assets.
- Capturas 390x844 com Chromium headless local servindo o bundle idêntico
  (JS byte a byte igual ao APK/produção). Chromium direto para a URL pública
  falhou (ERR_TUNNEL_CONNECTION_FAILED — rede do sandbox), por isso local.

## Limitações (não inventar por cima disto)
1. API fora do ar (Prisma planLimitReached): nenhuma tela logada com dados
   reais foi capturada. Home/explorar/perfil mostram skeleton; notificações/
   mensagens mostram vazio; tudo em modo visitante com card
   "Pré-visualizando o Scørp". Anatomia de post real, menu lateral aberto,
   detalhe de post, compose, modais, shorts fullscreen, Spaces e DM aberta
   são [código] em TELAS.md, sem prova visual.
2. Login/cadastro não capturado: #login não é rota; é modal que exige clique.
   Textos/fluxo vieram do bundle.
3. Só tema lights-out capturado. dim/light são tokens do CSS, sem captura;
   conferir visualmente nos 3 temas quando houver build (regra da skill).
4. Medidas computed vieram de janela headless 390x844 (innerWidth reportado
   500 no dump por escala do headless; alturas/fontes são as renderizadas).
   Avatar de post tem regras conflitantes 46/48/50px em camadas do CSS —
   validar com captura logada quando a API voltar.
5. Payloads da API são os que o cliente envia/espera; nenhum foi validado
   contra servidor vivo (500). Revalidar após migração Supabase.
6. Selo roxo "humano real" não existe neste bundle (existe "% Humano").
   Login só-logo sem Google/Apple, menu ponta a ponta, barra encolhendo,
   verificado @d3force azul etc. são pedidos das versões revertidas —
   não estão na referência atual; entram como decisão nova, não como cópia.
7. Fonte completo do Antigravity não existe localmente: scorp-src/src é
   parcial e scorp-fix-*/master/redo são camadas posteriores. Referência
   fiel = bundle de produção + APK original (JS idêntico).

## Arquivos desta auditoria
- TOKENS.md — cores/temas/fonte/botões/raios/barras/selos/movimento.
- TELAS.md — anatomia por tela, capturada vs [código].
- API.md — endpoints, payloads, modelo de estado sincronizado.
- APK-ORIGINAL.md — inventário do APK e divergências.
- capturas/ — 9 PNGs 390x844 (home, explore, notifications, messages,
  profile, premium, settings, rota-login-cai-home, rota-shorts-boas-vindas).

Nada foi deployado, nenhuma produção foi tocada, nenhum projeto foi criado.
