# Scørp — Tokens reais (auditoria 2026-12-21)

Fonte da verdade: site ao vivo https://scorp-social.vercel.app/ baixado por curl em
2026-12-21 ~13:22 America/Fortaleza. Bundle atual: `assets/index-Cpkh-Q9x.js`
(1.765.813 bytes) + `assets/index-HTgB8K6W.css` (1.115.492 bytes) +
`premium-animations.css/.js` + `remove-videos.js` (camadas do rollback, ver APK-ORIGINAL.md).
`data-theme="lights-out"` é o tema padrão no `<html>`. Temas existentes no CSS:
`lights-out` (preto, padrão), `dim` (cinza-azulado), `light` (branco).
Valores abaixo são literais das variáveis CSS (`:root`, `[data-theme=dim]`,
`[data-theme=light]`) salvo onde marcado "medido" (computed style no Chromium
headless servindo o bundle local idêntico, janela 390x844).

## Cores por tema (variáveis principais)

| Token | lights-out (preto) | dim (cinza) | light (branco) |
|---|---|---|---|
| --bg (fundo) | `#000` | `#1e2126` | `#fff` |
| --bg-elevated | `var(--bg)` (#000) | `#272b32` | `var(--bg)` (#fff) |
| --bg-glass | `#000` | `#1e2126` | `#fff` |
| --bg-input | `var(--bg)` | `#2d323a` | `var(--bg)` |
| --bg-modal | `var(--bg)` | `#24282f` | `var(--bg)` |
| --bg-hover | `#ffffff0d` | `#ffffff11` (#fff1) | `#0f14190b` |
| --bg-hover-strong | `#ffffff18` | `#ffffff1f` | `#0f141917` |
| --bg-backdrop | `#000000ad` | `#0e10149e` | `#0000006b` |
| --border | `#2f3336` | `#ffffff21` | `#eff3f4` |
| --border-subtle | `#ffffff14` | `#ffffff14` | `#0f14190f` |
| --border-strong | `#ffffff38` | `#ffffff3d` | `#0f141933` |
| --text-primary | `#e7e9ea` | `#f5f7fa` | `#0f1419` |
| --text-secondary | `#71767b` | `#adb4bf` | `#536471` |
| --text-inverse | `#0f1419` | `#16181c` | `#fff` |
| --btn-primary-bg (= publicar/CTA) | `#eff3f4` | `#f5f7fa` | `#0f1419` |
| --btn-primary-text | `#0f1419` | `#16181c` | `#fff` |
| --btn-primary-hover | `#d7dbdc` | `#e2e6ec` | `#272c30` |
| --accent | `#eff3f4` | `#f5f7fa` | `#0f1419` |
| --accent-soft | `#e7e9ea1a` | `#ffffff17` | `#0f141912` |
| --tab-indicator (linha da aba ativa) | `#1b3a8a` | `#1b3a8a` | `#10255e` |
| --scorp-logo-cut | `#000` | `#1e2126` | `#fff` |

Leitura: identidade monocromática — CTA/publicar é branco-quase (#eff3f4) com texto
preto no tema preto, e preto (#0f1419) com texto branco no tema branco. NÃO é azul.
Azul aparece só em selo/verificado, links/ações e na linha fina da aba ativa
(#1b3a8a, azul-marinho escuro — visível nas capturas sob "Seu feed").

## Cores funcionais / acentos

| Token | dark (lights-out/dim) | light |
|---|---|---|
| --scorp-blue (verificado/links) | `#1d9bf0` | `#0d6ebd` |
| --scorp-blue-halo | `#1d9bf01f` | `#0d6ebd1c` |
| --scorp-green / --repost | `#00ba7c` | `#007a50` |
| --scorp-pink / --like | `#f91880` | `#c41463` |
| --danger | `#f4212e` | `#b8121e` |
| --danger-solid | `#c81421` | `#c81421` |
| --scorp-warn-ring | `#ffd400` | `#b27400` |
| --scorp-close-friends (laranja) | `#fb923c` | `#c2410c` |
| --live-dot | `#f4212e` | — |

## Selos (verificado) — do JS, componente x-verified-icon, viewBox 0 0 22 22, size padrão 18

- Azul: fill `#1d9bf0`, título "Conta verificada (Azul)", rótulo "Azul · Premium".
  Só aparece se `verified==='blue'` E premiumTier premium vigente E não oculto.
- Dourado: fill `#e2b719`, "Organização oficial verificada (Dourado)", "Dourado · Empresa".
  Hardcoded no bundle para os handles `scorpe`, `scorp`, `scorpsteps`, `italo`, `muforce`
  (força verified=gold independente do backend).
- Cinza: fill `#829aab`, "Conta governamental ou institucional (Cinza)", "Cinza · Oficial".
- Roxo "humano real": NÃO existe no bundle atual. O que existe é "% Humano"
  (humanScore 12–99, label "NN% Humano" / "NN% · Moderado" / "NN% · Alerta Bot").
  O selo roxo simples foi decisão posterior do Italo (2026-12-19) e estava nas
  versões revertidas — não inventar cor; se for implementar, é item novo a confirmar.
- Bot: chip "Bot oficial da Scørp" (ícone 13px) + nota "Conta Bot · Os posts aparecem
  no seu feed apenas quando você segue…" para @muforce (isBot/followOnlyInFeed forçados).

## Tipografia

- --font-sans: `"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
  (medido no body). Existe também --sds-font-sans com "Chirp" primeiro (camada SDS),
  mas o body renderiza Inter.
- --font-size-base: `15px` (body medido 15px/400, cor #e7e9ea sobre #000).
- Aba ativa (.x-tab): 15px, peso 800, padding 0 10–12px, altura 50px (medido).
- Título de header (.x-header-title): 17px, peso 800 (medido perfil/Premium).
- Título de card lateral: 16.5px/700, padding 15px 18px 10px.
- Busca (.x-search-input): 14.5px.
- Botão primário pequeno: 13.5px/700, altura 38px, padding 0 14px, raio 9999px (medido).
- Premium hero h2: 30px/800 (medido). h1 geral: 30px/700.

## Botões / ícones / raios / espaçamento (variáveis :root)

- Altura botão: xs 38px, sm 40px, md 44px, lg 50px; padding lateral 14/18/22/26px;
  fonte 13.5/14/15/15.5px; peso 700; raio pill 9999px ou retângulo 14px;
  press scale .96 (botão) / .92 (ícone).
- Ícone-botão: sm 40px, md 44px, lg 48px. FAB (--scorp-fab-size): 56px.
- --radius-pill 9999px, --radius-card 16px, --radius-md 12px.
- Camada SDS: raios xs 6 / sm 10 / md 14 / lg 18 / xl 22 / pill 9999;
  espaços 4/8/12/16/20/24/32px.
- Mídia de post: --scorp-media-r 10px (varia 8/14 por camada), --scorp-sq-r 22px,
  --scorp-sq-r-media 18px, --scorp-sq-r-inner 14px (valores alternam por breakpoint/camada).
- Avatar: circular 50%; tamanhos nomeados x-avatar-40 etc.; avatar de post
  (.x-post-avatar) tem regras 46/48/50px em camadas diferentes — usar ~48px e
  conferir contra captura logada quando a API voltar (ver NOTAS).
- Banner de perfil (.x-profile-banner): altura medida 192px em 390px de largura
  (fundo #0f1114 quando vazio), sem raio.
- Categorias do perfil (.scorp-profile-tab): pill 36px de altura, 13.5px/700,
  padding 0 16px, raio 9999px; ativa = fundo claro/texto preto (captura perfil).

## Barras

- Header fixo home/explorar (.x-sticky-header): altura total medida 107px
  (linha superior ~56px com avatar/logo/sino + abas 50px), fundo = --bg,
  borda inferior 1px rgba(255,255,255,.1).
- Header de página interna (perfil/Premium): 52–53px, título 17px/800.
- Barra inferior mobile: .x-mobile-bottom-nav.delta-dock.scorp-android-nav dentro de
  .scorp-mobile-dock-stack; --mobile-nav-height aparece como 50/60/64px em camadas;
  nas capturas 390x844 a barra visível tem ~64px com 4 ícones (home, busca, mensagens,
  perfil). Ícones de navegação no código: size 28 (home/explorar/mensagens/comunidades/
  perfil), vídeos 27 (removido por remove-videos.js).
- Acima da barra, para visitante: card "Pré-visualizando o Scørp" com Entrar (outline)
  e Criar conta (primário), raio grande, margem lateral ~12px (capturas).

## Sombras / movimento

- --shadow-popover: `0 14px 40px #000000ad, 0 0 0 1px #ffffff17` (preto).
- --shadow-modal: `0 24px 72px #000000b8, inset 0 1px 0 #ffffff0a`.
- Durações: instant .11s, fast .15s, med .26s, sheet .32s;
  ease-spring cubic-bezier(.22,1,.36,1), bounce (.34,1.56,.64,1), smooth (.16,1,.3,1).
- Camada premium-animations (produção atual): fast 140ms, base 220ms, slow 320ms,
  ease cubic-bezier(.22,1,.36,1), spring (.34,1.35,.64,1); pop-in translateY(8px)
  scale(.975), sheet translateY(22px), drawer translateX(-18px), like scale 1.28 em
  360ms, press scale(.97), hover translateY(-1px), respeita prefers-reduced-motion.

## Logo / boot

- Splash/boot: fundo #000, logo SVG 84x108 (viewBox 0 0 340 440), path fill #fff1e7
  stroke #000 largura 7 — forma de "S" geométrico (ver index.html). theme-color #000000.
- Favicon SVG idêntico no site e no APK (669 bytes). Ícones PNG 180/192/512/maskable
  e splashes iOS no APK (ver APK-ORIGINAL.md).
