# Guia de design — Material 3 Expressive (Android) + HIG/Liquid Glass (iOS)

Guia enviado pelo Italo em 2026-12-21, aplicado no app React Native
(`src/theme/motion.ts`, `src/components/buttons.tsx`) mantendo a identidade
da Scørp: cinza/preto/branco, sem azul, Lucide único, Liquid Glass
DESATIVADO por padrão (o usuário ativa nas Configurações).

## Botões — Android M3 Expressive

Hierarquia de ênfase: **Filled** (principal, um por tela) > **Tonal**
(secundária importante) > **Elevated** (sobre fundo texturizado) >
**Outlined** (média) > **Text** (menor). Também: Icon Button, Toggle,
Split Button, FAB, Button Groups (Standard e Connected).

| Tamanho | Altura | Ícone | Padding horizontal |
|---|---|---|---|
| XS | 32dp | 16dp | 12–16dp |
| S (padrão) | 40dp | 18–20dp | 16dp |
| M | 48dp | 20dp | 16–24dp |
| L | 56dp | 24dp | 24dp |
| XL | 64dp | 28dp | 24–32dp |

- Touch target mínimo **48×48dp sempre** (botão visual menor ganha hitSlop).
- Forma **Round** (50% da altura) ou **Square**; forma muda (**morph**) no
  pressed e no selected.
- Estados: enabled, disabled (opacidade reduzida, sem interação), hovered,
  focused (state layer 8–12%), pressed (ripple + morph + state layer forte),
  selected.
- FAB: small 40, standard 56, large 96, extended 56 + texto.
- Button Groups: **Standard** — pressionado/selecionado muda largura e forma
  e os vizinhos se ajustam (se empurram); **Connected** — só a forma do
  pressionado muda.

## Botões — iOS HIG + Liquid Glass

- Hit region mínima **44×44pt**.
- Estilos: **glass** (secundário) e **glassProminent** (principal, com tint);
  formas capsule / rounded rect / circle.
- Role: normal, primary, cancel, destructive.
- Press state obrigatório: **scale + bounce** suave (sem ele parece morto).
- Sem FAB: ação principal no trailing da Navigation Bar/Toolbar.
- Na Scørp o glass só aparece com Liquid Glass ativado pelo usuário.

## Navegação / páginas

- Android: Navigation Bar inferior (3–5 destinos) em tela compacta; Top App
  Bar com título + ações; FAB = ação construtiva principal.
- iOS: Tab Bar inferior flutuante capsule (Liquid Glass); tabs só para
  navegação, nunca ações; Navigation Bar com título grande que encolhe ao
  rolar; sheets deslizam de baixo com swipe para fechar.
- Transitions Android: **container transform** (card vira detalhe),
  forward/backward (slide + fade), lateral entre abas, top level,
  enter/exit, skeleton loaders, predictive back com preview.
- Transitions iOS: push (slide direita→esquerda com parallax), modal/sheet
  sobe de baixo, **zoom transition** interativa (arrastar, pausar, reverter).

## Animação / motion

- Springs no lugar de duração fixa (M3 Motion Physics / HIG):
  - **Spatial** (posição, tamanho, rotação, cantos): pode passar do alvo e
    quicar (overshoot + bounce).
  - **Effects** (cor, opacidade): sem overshoot.
  - Esquemas: **Expressive** (hero) e **Standard** (utilitário).
  - Velocidades: fast (botões/switches), default, slow (elementos grandes).
- Durações legadas: emphasized 500ms; emphasized decelerate 400ms (entrada);
  emphasized accelerate 200ms (saída); standard 300ms; standard decelerate
  250ms; standard accelerate 200ms. **Saídas sempre mais rápidas que entradas.**
- iOS: motion proposital, breve, cancelável, respeita **Reduce Motion**,
  springs nativos, interatividade contínua.
- Casa: só transform/opacity (exceção: morph de canto em botão pequeno).

## Onde está aplicado no app

- `src/theme/motion.ts` — springs (spatial/effects × expressive/standard/fast),
  durações legadas, tamanhos de botão/FAB, state layers, alvo mínimo, ripple.
- `src/components/buttons.tsx` — `ScorpButton` (filled/tonal/elevated/
  outlined/text, role, tamanhos XS–XL, round/square, morph, ripple Android,
  scale+bounce iOS, glass opt-in), `IconButton` (48/44), `SegmentedGroup`
  (connected), `ButtonGroup` (standard, vizinhos se empurram).
- Sheet com swipe para fechar interativo e saída rápida; barra inferior com
  role/selected e press state; FAB standard 56 com morph; abas com indicador
  deslizante; imagem fullscreen com zoom de entrada e arrastar para fechar;
  push `ios_from_right`/`android_from_right`; predictive back ligado.

## Expansão detalhada (2026-12-21, noite)

- Corners: round 16/20/24/28/32 (XS/S/M/L/XL, full = metade da altura);
  square 4–8/8–12/12/16/20. Ícone padrão 20, espaço ícone–texto 8.
- State layers: hover 8%, focus 12% (+ outline), pressed 12%, dragged 16%.
- Morph: pressed achata round→square com spring espacial; selected muda
  forma + cor permanente (Android) / tint + check (iOS); grupo standard:
  selecionado cresce, vizinhos encolhem suave.
- Motion tokens spatial/effects × fast/default/slow: botões/switches
  spatial fast + effects fast; cards spatial default; tela cheia spatial
  slow + emphasized; entrada 250–400ms, saída 150–200ms, container
  transform 400–500ms. iOS: spring nativo, zoom interruptível, Liquid
  Glass com resposta física (só quando ativado).
- Estados: enabled normal; hovered layer 8%; focused outline + 12%;
  pressed ripple+morph+layer (Android) / scale down+bounce+glass flex
  (iOS); selected cor+forma (Android) / tint+check (iOS); disabled
  opacidade ~38%, sem ripple, não interativo.
- Transitions: container transform/shared element (Android) e zoom (iOS)
  em equivalentes fiéis RN/Reanimated (fullscreen com zoom de entrada e
  arrastar para fechar/reverter; sheet interativo; push com parallax).
