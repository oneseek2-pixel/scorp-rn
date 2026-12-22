# Auditoria visual da Scørp — 2026-12-21 (sistema visual do Italo)

Método: auditoria de código/tokens tela a tela (home, busca, mensagens, notificações,
perfil, post, shorts, spaces, comunidades, configurações, menu, premium, compor),
conferindo harmonia de cores, alinhamento, espaçamento, legibilidade, densidade,
consistência, animações e profissionalismo. Nota 0-10 por categoria, antes (6.1.4)
e depois (6.1.5). Prova final de aparência é no aparelho do Italo.

## O que estava desagradável (antes)

- Tema preto com fundo `#000000` absoluto em tudo; texto secundário `#71767B`/`#5C6068`
  com contraste fraco sobre o preto.
- Linhas de aba azuis (`#1B3A8A`/`#10255E`) — o Italo já tinha proibido linha azul.
- Vermelho neon `#F4212E` e verde `#00BA7C` saturados em curtida/repost/ao vivo.
- Espaçamentos fora de escala por todo o app: gap 10/14/5/6, padding 14/18/9/11/13…
  (mais de 200 valores fora de 4/8/12/16/24/32).
- Fonte de 11px em textos secundários; títulos de 21/22px fora da faixa.
- Modal com canto 28px (acima da faixa 20-26); sombras fortes (opacidade 0.25-0.35).
- Tema branco com borda `#EFF3F4` quase invisível e fundo branco estourado.

## O que mudou (6.1.5, sem mudar função nem identidade)

- Paleta centralizada harmônica: preto vira `#0B0C0E`, cinzas da mesma família,
  secundário legível (`#9BA1A8`), branco suavizado (`#FCFCFD`), borda visível,
  indicador de aba neutro (cor do texto), vermelho/verde dessaturados
  (`#E5484D`/`#1FA37A`). Selo roxo e verificado mantidos (identidade).
- Escala única de espaçamento 4/8/12/16/24/32 aplicada em 36 arquivos
  (exceções funcionais: folga da barra inferior e recuo do avatar).
- Tipografia nas faixas: títulos 24-32, subtítulos 16-20, corpo 14-16,
  secundário 12-13; tokens `font`/`lineHeight` no tema.
- Cantos: botões pill (identidade do site), cards 16, modal 24.
- Sombras suavizadas (0.16-0.20). Estados já existentes mantidos:
  carregando (skeleton), erro com tentar de novo, vazio, pressionado.
- Ícones: Lucide único, já consistente; animações discretas mantidas.

## Notas por categoria (antes → depois)

| Categoria | Antes | Depois |
|---|---|---|
| Harmonia de cores | 5 | 8 |
| Alinhamento | 6 | 8 |
| Espaçamento | 5 | 8 |
| Legibilidade | 6 | 8 |
| Densidade | 6 | 7 |
| Consistência entre páginas | 6 | 8 |
| Animações | 7 | 7 |
| Profissionalismo | 6 | 8 |

Regras permanentes: uma família tipográfica, uma biblioteca de ícones (Lucide),
paleta centralizada no tema, espaçamento só na escala, componentes reutilizáveis,
destaque com parcimônia. Nada de efeito por efeito.
