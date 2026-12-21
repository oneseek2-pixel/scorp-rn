# Scørp — API real usada pelo site (extraída do bundle index-Cpkh-Q9x.js)

Base: mesma origem (https://scorp-social.vercel.app). Helper `Me(path)` prefixa
base configurável (app nativo aponta para o site). Helper `Ne()` injeta
`Authorization: Bearer <token>` quando há token salvo; várias chamadas usam
`credentials` (cookie de sessão) + headers de auth (`or()`/`nr()` no bundle).
Token: resposta de login traz `token` ou `sessionToken`, salvo em localStorage
(chave interna Hn) e espelhado via bridge Android quando existe.
Header de resposta importante: `X-State-Updated-At` (versão do estado).
Estado em 2026-12-21: /api/health e /api/state retornam 500
`{"error":"Internal server error"}` (Prisma planLimitReached). Payloads abaixo
são os que o código do site envia/espera — NÃO foram validados ao vivo.

## Modelo central: estado sincronizado (não é REST granular)

O site é um app de estado global: carrega um `state` inteiro e sincroniza
coleções inteiras. Coleções vistas no payload de sync: `posts`, `users`,
`followEdges` (dicionário userId -> ids seguidos), `spaces`, `communities`,
`lists`, `conversations`, `notifications`, `creatorSubscriptions`,
`creatorTips`, `creatorPayouts`, `deletedPostIds`, `deletedSpaceIds`,
`deletedListIds`, `deletedMessageIds`, `closeFriendIds`/`closeFriendOfIds`,
`settings`, `userPreferences`, `trends`, `recentSearches`, `liveStudio`.
Post: id, authorId, texto, mídia, replyToId, visibility (ex.: close_friends),
likedByMe/repostedByMe/bookmarkedByMe/dislikedByMe (derivados por usuário).
User: id, name, username, email, phone, bio, avatar, banner, verified
(none/blue/gold/gray), premiumTier (none/basic/premium/premium_plus),
premiumExpiresAt, isBot, followOnlyInFeed, hideVerifiedBadge,
secondaryAccountId, affiliatedWithUserId, affiliatedAccountIds, authProvider,
publicKeyJwk. Curtir/comentar/repostar/seguir/DM/notificação = mutação local
do estado + POST /api/sync (não há endpoint por ação).

## Auth / sessão

| Método | Path | Payload enviado | Resposta esperada |
|---|---|---|---|
| POST | /api/auth/login | `{identifier, password}` (e-mail ou @) | `{authenticated, user, token\|sessionToken}` ou `{error}` |
| POST | /api/auth/register | `{name, username, email, password, bio, avatar (default ./assets/default_avatar.svg), publicKeyJwk, provider}` | idem login |
| POST | /api/auth/social | `{provider, email, password}` | idem |
| POST | /api/auth/social/complete-verified | `{provider, email, code, name, username}` | idem |
| GET | /api/auth/me | — (cookie/Bearer) | `{authenticated, user, token?}` |
| POST | /api/auth/logout | — | — (limpa delta_auth_done_v3 + token local) |
| POST | /api/auth/logout-all | — | encerra outras sessões |
| POST | /api/auth/switch-session | `{sessionToken}` + Bearer | troca de conta |
| GET | /api/auth/check-username?username= | — | `{available, normalized}` |
| PATCH | /api/auth/username | `{username}` | `{error?}` |
| PATCH | /api/auth/profile | campos do perfil (name/bio/avatar/banner…) | `{error?}` |
| POST | /api/auth/change-password | `{currentPassword, newPassword}` | `{error?}` |
| GET | /api/auth/providers | — | `{providers[]}` (OAuth disponíveis) |
| GET | /api/security/status | — | `{oauthProviders[], …}` |

## Estado / feed / posts / perfil / busca

| Método | Path | Uso |
|---|---|---|
| GET | /api/state?compact=1 | estado inicial (junto com /api/auth/me e /api/users/directory em paralelo) |
| GET | /api/state | recarregar estado (com header de auth do usuário) |
| PUT | /api/state | salvar estado inteiro `{...state, currentUserId:""}` |
| DELETE | /api/state | limpar cofre/estado (fluxo de reset local) |
| POST | /api/sync | `{actorUserId, posts, users, followEdges, spaces, communities, lists, conversations, notifications, …deleted*Ids}`; resposta pode trazer `{state}` + header X-State-Updated-At |
| POST | /api/posts | `{posts:[…]}` publicar/atualizar posts |
| GET | /api/posts/:id | post único (404 = não encontrado; retry 1x após 400ms) |
| GET | /api/users/directory | `{users[]}` diretório público (busca/pessoas) |
| GET | /api/users/by-handle/:handle | `{user}` perfil por @ |
| GET/PUT | /api/close-friends | `{friendIds[]}` amigos próximos |
| GET | /api/geo | `{countryCode, language}` região do feed |
| GET | /api/health | saúde (500 hoje) |
| GET | /api/events | eventos (SSE/polling — só path confirmado) |

Busca, feed "Seu feed/Seguindo", notificações, mensagens e shorts NÃO têm
endpoint próprio: derivam do state sincronizado no cliente.

## Premium / token

| Método | Path | Payload | Resposta |
|---|---|---|---|
| POST | /api/premium/waitlist | `{join:true\|false}` | `{position}` ao entrar na fila |
| POST | /api/premium/redeem | `{code}` (ex.: SCORP-VIP-2026) | erro com `codeStatus:"already_used"` (409) se usado; sucesso ativa 30 dias |

## Upload de mídia

| Método | Path | Detalhe |
|---|---|---|
| POST | /api/upload | corpo binário, headers Content-Type do arquivo + `X-Filename`; resposta `{url}`; 413 cai para chunk |
| POST | /api/upload/chunk/init | `{mimeType, totalSize, totalChunks, filename}` -> `{uploadId}` |
| POST | /api/upload/chunk/:uploadId/:index | octet-stream por pedaço |
| POST | /api/upload/chunk/:uploadId/complete | `{mimeType, totalChunks}` -> `{url}` |
| GET | /api/uploads/… | servir mídia enviada (prefixo de URL) |

## Spaces (áudio ao vivo)

| Método | Path | Detalhe |
|---|---|---|
| GET | /api/spaces/:id/live | estado ao vivo do Space (304 se sem mudança) |
| POST | /api/spaces/:id/chat | mensagem do chat do Space |
| — | /api/spaces/:id/audio | áudio (path no bundle; transporte não detalhado) |

## Outros (existem no bundle; fora do escopo mobile inicial)

- Confiança/moderação: GET /api/trust/me, /api/trust/status,
  /api/trust/transparency; POST /api/trust/reports, /api/trust/appeals,
  /api/trust/safety-controls.
- Admin: /api/admin/overview, /incidents, /restrictions, /staff-roles,
  /strikes, /reports/:id/decide, /appeals/:id/decide, /lgpd/:id/resolve.
- LGPD: GET /api/lgpd/summary, /api/lgpd/export (download blob),
  /api/lgpd/consents, /api/lgpd/requests.
- Suporte: /api/support/tickets, /api/support/tickets/:id/messages.
- API pública v1: /api/v1/info, /api/v1/timeline?mode=chronological&limit=5,
  /api/v1/posts, /api/v1/users/…, /api/v1/keys (GET/POST/DELETE /:id).

## Implicação para o app RN

Replicar o modelo: login -> guardar token (SecureStore) -> GET /api/state?compact=1
+ /api/auth/me + /api/users/directory -> renderizar do estado local ->
mutações locais + POST /api/sync / POST /api/posts. Sem API no ar, o app deve
mostrar skeleton/vazio como o site (não inventar dados). Quando o banco voltar
(Supabase), os mesmos endpoints devem responder — revalidar payloads ao vivo
antes de declarar integração pronta.
