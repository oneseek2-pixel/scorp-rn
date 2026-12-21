# APK original do Antigravity — inspeção e comparação com o site atual

Arquivo: ~/workspace/scorp-rollback-original/SCORP-Android-original.apk
(6,8 MB em disco; 7.114.087 bytes segundo o registro do rollback).
Regra do Italo (2026-12-21 13:22): pegar este APK original e só reformular
mais arrumadinho em React Native (sem WebView), com as bibliotecas/APIs
profissionais dos briefs. Divergindo: site atual manda no conteúdo,
APK manda no formato de app.

## O que o APK é

- Pacote `com.delta.social`, Activity `com.delta.social.MainActivity`
  (Kotlin/AndroidX; classes.dex 5.831.160 bytes). É WebView com o site
  embutido em `assets/www/` — ou seja, o "app original" É o site empacotado.
- Bridge nativa citada no JS: `window.AndroidBridge.loadAppState()` (estado
  local persistido pelo app) — no RN, equivalente é storage local + SecureStore.
- Nome/identidade: "Scørp" (manifest.webmanifest: name/short_name Scørp,
  display standalone, portrait-primary, background/theme #000000,
  descrição "Posts reais, números reais, criptografia ponta a ponta e
  Spaces ao vivo", categorias social/news/entertainment).

## Conteúdo embutido (assets/www/)

- index.html (5.530 bytes), manifest.json + manifest.webmanifest (907),
  sw.js (4.810, service worker), favicon.svg (669), icons.svg (5.031),
  ios-app/index.html (5.846).
- JS: assets/index-BVgQ0ETV.js — 1.765.813 bytes, SHA-256 idêntico ao
  index-Cpkh-Q9x.js de produção hoje (97e7298de4ade35e…). MESMO código.
- CSS: assets/index-DQ-XEMHE.css — 1.117.089 bytes vs 1.115.492 de produção;
  diferença são utilitários Tailwind não usados removidos na build atual
  (sr-only, contents, table, ring, grayscale etc.), sem mudança visual.
- Ícones: icon-180/192/512 + icon-maskable-512; splashes iOS 750x1334 até
  1320x2868 + splash-ios.png. Favicon idêntico ao site.
- Mídia de exemplo embutida: avatar_{main,designer,gamer,music,sports,tech}.jpg,
  cover_{rio,tech}.jpg, post_{dev,sp,stadium}.jpg, ad_wizard_{offer,search}.jpg,
  default_avatar.svg, scorpe_avatar.svg, scorpe_banner.svg,
  gifs/{aovivo,aplausos,aprovado,cafe,codigo,coracao,fogo,foguete,gol,musica,
  rindo,surreal}.gif, videos/short_{dev,rio,sp,stadium}.mp4.

## Divergências APK x site atual (produção 2026-12-21)

1. Site atual tem 2 camadas a mais no index.html que o APK não tem:
   `remove-videos.js` (remove Vídeos do menu/busca, #videos/#video -> #home)
   e `premium-animations.css/.js` (microanimações). Conteúdo manda o site:
   app novo nasce SEM área de vídeos longos (só shorts) e COM as animações
   premium (140/220/320ms, ver TOKENS.md).
2. Hashes dos bundles diferem no nome (BVgQ0ETV/DQ-XEMHE no APK vs
   Cpkh-Q9x/HTgB8K6W no site) mas o JS é byte a byte igual; CSS só poda
   utilitários. Telas/textos/layout: idênticos.
3. APK carrega mídia seed local (avatares/capas/posts/shorts de exemplo);
   site busca mídia da API/uploads. No RN: seed só como placeholder/vazio,
   nunca como dado real.
4. Fontes locais relacionadas (somente leitura, não são o fonte completo):
   ~/workspace/scorp-src/ tem APKs 5.7.1–5.8.5 + TV + keystore e src/src/
   com poucos arquivos (main.tsx, fixes, styles, tv) — NÃO é o projeto
   fonte inteiro do Antigravity. scorp-master/scorp-redo/scorp-fix-* são
   camadas de correção posteriores, não usar como referência visual.
   A referência fiel é: bundle de produção + este APK.

## O que aproveitar no RN (formato de app)

- Mesmo nome, pacote conceitual, ícone, splash preto com logo S (#fff1e7
  sobre #000), portrait, tema padrão lights-out.
- Mesmas telas/textos do bundle (TELAS.md), mesmos tokens (TOKENS.md),
  mesma API de estado sincronizado (API.md).
- Não reaproveitar o projeto Expo excluído (design divergente rejeitado).
