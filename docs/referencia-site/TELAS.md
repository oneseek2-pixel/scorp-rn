# Scørp — Anatomia das telas (mobile 390x844, tema lights-out)

Método: Chromium headless (Playwright chromium-1260) servindo localmente o bundle
idêntico ao de produção (JS byte a byte igual ao do APK original; HTML/CSS de
produção com premium-animations + remove-videos). API fora do ar
(/api/health e /api/state = 500 em produção, confirmado por curl), sessão de
visitante (guest). Logo: telas mostram esqueleto/vazio/pré-visualização, NÃO dados
reais logados. O que é só código está marcado [código]. Capturas em `capturas/`.

Rotas hash reais encontradas: #home, #explore, #notifications, #messages,
#profile, #settings, #premium, #communities, #spaces, #lists, #post/<id>,
#hashtag. #login NÃO é tela (cai na home; login é modal). #shorts NÃO é página
(shorts é overlay .scorp-shorts-overlay aberto a partir de post de vídeo).
#videos/#video são removidos/redirecionados para #home por remove-videos.js.

## Home / feed — capturas/390x844-home.png
- Topo: avatar circular à esquerda (abre menu lateral), logo "S" branca ao centro,
  sino de notificações à direita.
- Abas: "Seu feed" (ativa, 15px/800, linha inferior azul-marinho #1b3a8a curta
  sob o texto) | "Seguindo" (cinza). Altura da aba 50px; header total ~107px.
- Feed em skeleton (API fora): avatar circular ~48px à esquerda, linhas de nome/@,
  texto, mídia retangular de raio ~16px ocupando a largura da coluna de conteúdo,
  linha de 4 ações (pílulas skeleton). Separador hairline entre posts.
- [código] Post real: nome + selo (18px) + @handle + tempo na mesma linha;
  texto 15px; mídia com raio --scorp-media-r; ações: comentar, repostar (verde
  #00ba7c quando ativo), curtir (rosa #f91880), visualizar/compartilhar;
  estados likedByMe/repostedByMe/bookmarkedByMe/dislikedByMe; hold-to-dislike
  e "% Humano" existem no código. Colab, close friends (laranja) e boost
  ("Impulsionar grátis (1 crédito)") também.
- Rodapé guest: card "Pré-visualizando o Scørp" + Entrar/Criar conta sobre a
  barra inferior de 4 ícones (home ativo branco, busca, envelope, perfil).

## Explorar / busca — capturas/390x844-explore.png
- Topo: avatar, campo pill de busca cinza-escuro com lupa e placeholder
  "Buscar pessoas, assuntos…" (14.5px), ícone de claquete/vídeo e engrenagem.
- Abas roláveis: "Assuntos do momento" (ativa, linha #1b3a8a), "Notícias",
  "Esportes", "Entretenimento"… Lista skeleton de tendências/pessoas.
- [código] Busca com recentes (até 8), pessoas, hashtags, ocultar assunto.

## Notificações — capturas/390x844-notifications.png
- Header 52px: voltar, título "Notificações" 17px/800, engrenagem.
- Abas "Todas" | "Menções" (linha azul-marinho na ativa).
- Vazio: sino outline, "Sem notificações" (bold ~20px), subtítulo cinza
  "Curtidas, respostas, seguidores e Spaces aparecem aqui."

## Mensagens — capturas/390x844-messages.png
- Topo: avatar + "Mensagens" bold, engrenagem e ícone nova mensagem.
- Busca pill "Buscar Mensagens Diretas". Abas "Caixa de entrada" | "Solicitações".
- Vazio: envelope, "Sua caixa de entrada está vazia", subtítulo, botão primário
  pill "Nova mensagem" (branco/texto preto).
- [código] Conversas, DM criptografada (publicKeyJwk no cadastro), solicitações.

## Perfil — capturas/390x844-profile.png
- Banner largo (~192px medido, fundo #0f1114 vazio), voltar em círculo escuro
  sobre o banner à esquerda, busca à direita.
- Avatar grande circular sobreposto ao banner à esquerda (anel escuro);
  à direita: botão "..." circular, estrela circular, "Editar perfil" pill cinza.
- Nome bold ~20px ("Visitante Scørp" no guest), @handle cinza, "0 Seguindo ·
  0 Seguidores" (número branco bold + rótulo cinza).
- Categorias pill roláveis: "Posts ⌄" (ativa branca/texto preto), "Colab",
  "Respostas", "Destaques" (cinza-escuras), altura 36px.
- Abaixo skeleton de posts. [código] bio, chips (Bot oficial/Colaborador),
  selos azul/dourado/cinza, afiliados/conta secundária, close friends.

## Premium — capturas/390x844-premium.png
- Header: voltar, "Scørp Premium" + subtítulo cinza "30 dias grátis por fila ou
  código único".
- Hero: logo S dentro de anel circular com brilho azul/roxo, chip pill
  "30 DIAS GRÁTIS · CÓDIGO ÚNICO", título 30px/800, texto cinza centralizado:
  "Entre na fila de liberação gratuita ou ative 30 dias na hora com um código
  de uso único (usou, acabou)."
- Card cinza-escuro raio ~20px: "Fila de liberação gratuita" + descrição +
  botão primário largura total "Entrar na fila" (50px).
- Card: "Tenho um token de código", chip "Uso único · 30 dias", descrição,
  input pill escuro placeholder "Digite seu token (ex: SCORP-VIP-2026)",
  botão "Resgatar código". Premium NÃO é vendido por dinheiro nesta tela.

## Configurações — capturas/390x844-settings.png
- Header voltar + "Configurações" / "@visitante" cinza. Busca pill
  "Buscar configurações…".
- Linha da conta: avatar, nome, "@visitante · Plano gratuito", chevron.
- Seção "CONTA" (rótulo cinza caixa-alta pequeno), linhas com ícone outline
  ~24px, título bold, subtítulo cinza, chevron, hairline entre:
  Sua conta ("Dados, @ exclusivo, senha e sair"), Verificação e planos
  (selo azul, "Assinatura Premium e selos oficiais"), Afiliados e conta
  secundária, Segurança e criptografia ("Criptografia, 2FA e sessões ativas"),
  Privacidade ("Conta privada, DMs e bloqueios"), depois Exibição e… (cortado).
- [código] Tema (lights-out/dim/light), acessibilidade, gestos, notificações,
  LGPD, suporte, sair. Seletor de tema existe; capturas só no lights-out.

## Entrada / login — SEM captura válida (só código + rota)
- #login cai na home skeleton (capturas/390x844-rota-login-cai-home.png).
  Login/cadastro é modal/sheet sobre o app (.delta-auth-screen,
  scorp-welcome-stage "Bem-vindo ao Scørp", largura máx. 380px, padding 24px).
- Estado boas-vindas capturado via #shorts (feed vazio guest):
  capturas/390x844-rota-shorts-boas-vindas.png — ícone casa, "Bem-vindo ao
  Scørp", texto "Crie sua conta com @ exclusivo ou faça login para publicar e
  interagir com dados 100% criptografados.", botões pill "Criar conta ou
  entrar" (primário) e "Encontrar pessoas" (cinza).
- [código] Cadastro: nome, @ (check-username), e-mail, senha, bio, avatar;
  login: identificador (e-mail ou @) + senha; social Google/Apple via
  /api/auth/social quando provider configurado. Botão final "Criar conta e
  entrar". Pedido posterior do Italo (login só logo grande, sem Google/Apple)
  NÃO está neste bundle — é das versões revertidas.

## Shorts — SEM captura (só código)
- Não é aba/página: overlay fullscreen .scorp-shorts-overlay aberto de post com
  vídeo ("Abrir em vídeos curtos"), shortVideoPostId no estado. Vídeos de
  exemplo embutidos no APK: assets/videos/short_{dev,rio,sp,stadium}.mp4.
- Área de vídeos longos: removida em produção (remove-videos.js). Só shorts.

## Menu lateral / drawer — SEM captura (só código)
- Abre pelo avatar do topo (.x-mobile-drawer + backdrop; animação drawer-in
  translateX(-18px) 220ms na camada premium). Navegação principal no código:
  Página Inicial, Explorar, (Vídeos — removido), Notificações, Mensagens,
  Comunidades, Perfil, Mais (popover: Configurações e privacidade etc.),
  botão "Postar" (x-post-cta). Ícones size 28, badge de não lidas "99+".
- Conta guest no menu: pill "Entrar / Criar conta" / "Acesse sua conta Scørp".

## Post (detalhe) / modais — SEM captura (só código)
- #post/<id> existe; sem API não carregou post real. Modais/sheets:
  .x-modal-backdrop, .scorp-sheet-backdrop, reply sheet, lightbox de mídia,
  opções do post, repost sheet, compartilhar, timelines, compose, Spaces
  (sp-room-overlay), criar Space. Backdrop --bg-backdrop; sheet sobe
  translateY(22px)/320ms (premium-animations). Compose: placeholder de
  comentários etc.; publicar = botão primário monocromático.

## Spaces / Comunidades / Listas — só código
- Rotas #spaces, #communities, #lists e atalhos de teclado g+h/e/n/m/s/b/p.
  Não capturadas nesta rodada (guest + API fora); existem no bundle com
  chat de Space, áudio ao vivo, mini-dock sobre a barra inferior.
