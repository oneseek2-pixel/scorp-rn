/**
 * Cliente HTTP da Scorp — modelo do site (docs/referencia-site/API.md):
 * estado global sincronizado (GET /api/state?compact=1 + /api/auth/me +
 * /api/users/directory) e mutações via POST /api/sync / POST /api/posts.
 * Validado contra o servidor de teste em 2026-12-21 (contas/posts reais).
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import { emptyState, type Conversation, type GifItem, type Post, type PostMedia, type Room, type ScorpState, type User } from './types';

// Base configurável por env (build de teste aponta ao servidor de teste);
// sem env, produção na Vercel. Trocar a env exige novo build.
export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE ?? 'https://scorp-teste-api.oneseek2.workers.dev').replace(/\/$/, '');
export const ENDPOINTS = {
  health: '/api/health', state: '/api/state?shortsLimit=300', me: '/api/auth/me',
  directory: '/api/users/directory', byHandle: (h:string)=>`/api/users/by-handle/${encodeURIComponent(h)}`,
  sync: '/api/sync', login: '/api/auth/login', register: '/api/auth/register',
  logout: '/api/auth/logout', logoutAll: '/api/auth/logout-all',
  profile: '/api/auth/profile', username: '/api/auth/username',
  changePassword: '/api/auth/change-password', createPost: '/api/posts',
  premiumRedeem: '/api/premium/redeem', premiumWaitlist: '/api/premium/waitlist',
  premiumInvite: '/api/premium/invite', premiumInviteActivate: '/api/premium/invite/activate',
  upload: '/api/upload', closeFriends: '/api/close-friends', gifs: '/api/gifs',
  mePreferences: '/api/me/preferences',
} as const;

const TOKEN_KEY='scorp.token'; const CACHE_KEY='scorp.cache.state.v2';
export async function getToken():Promise<string|null>{
  try{ return Platform.OS==='web' ? await AsyncStorage.getItem(TOKEN_KEY) : await SecureStore.getItemAsync(TOKEN_KEY); }catch{ return null; }
}
export async function setToken(t:string|null){
  try{
    if(Platform.OS==='web'){ if(t) await AsyncStorage.setItem(TOKEN_KEY,t); else await AsyncStorage.removeItem(TOKEN_KEY); }
    else { if(t) await SecureStore.setItemAsync(TOKEN_KEY,t); else await SecureStore.deleteItemAsync(TOKEN_KEY); }
  }catch{}
}
export class ApiError extends Error { status?:number; constructor(m:string,s?:number){super(m);this.status=s;} }

export async function apiFetch<T=any>(path:string, init:RequestInit={}):Promise<T>{
  const token=await getToken();
  const ctrl=new AbortController(); const timer=setTimeout(()=>ctrl.abort(),15000); // 90s travava botão em busy: parecia clique morto
  try{
    const res=await fetch(`${API_BASE}${path}`,{...init,signal:ctrl.signal,
      cache:'no-store',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...(init.headers??{})}});
    const text=await res.text(); let data:any=null; try{data=text?JSON.parse(text):null;}catch{data=text;}
    if(!res.ok) throw new ApiError((data&&data.error)||`A Scorp respondeu ${res.status}. Tente de novo em instantes.`,res.status);
    return data as T;
  }catch(e:any){
    if(e instanceof ApiError) throw e;
    throw new ApiError('Não foi possível falar com a Scorp agora. Verifique a conexão e tente de novo.');
  }finally{ clearTimeout(timer); }
}

/* ---- normalização do payload real do servidor ---- */
const str=(v:any)=>typeof v==='string'&&v?v:undefined;
const arr=(v:any)=>Array.isArray(v)?v:[];
const ids=(v:any)=>arr(v).map(String).filter(Boolean);
const num=(v:any)=>typeof v==='number'&&Number.isFinite(v)?v:Array.isArray(v)?v.filter(Boolean).length:0;
/** URL de mídia/avatar virando absoluta válida no servidor atual.
 *  - avatar padrão do site (./assets/default_avatar.svg) -> undefined (ícone local)
 *  - upload salvo pelo site de teste (/scorp-teste/api/uploads/x) -> API_BASE/api/uploads/x */
// Uploads sólidos azuis de prova (300x300, cor única) que viraram
// avatar/capa nos prints: sem foto de verdade -> inicial neutra/card compacto.
const SOLID_BLUE_PLACEHOLDERS=['a46422e8b30d92c6b236','82024f1e2525f57d7095','72d647d6a32c68978716'];
export function absUrl(u?:string):string|undefined{
  if(!u) return undefined;
  if(u.includes('default_avatar')||/assets\/[a-z_]*avatar\.svg/i.test(u)) return undefined;
  if(SOLID_BLUE_PLACEHOLDERS.some(id=>u.includes(id))) return undefined;
  // blob: salvo no estado é de uma sessão web morta, nunca carrega no app
  if(u.startsWith('blob:')) return undefined;
  if(u.startsWith('data:')){
    // data:video passa: FeedVideo/shorts materializam em arquivo de
    // cache antes do player (videoSource.ts). data: de imagem gigante
    // NÃO vai direto pro expo-image (base64 de MBs na lista derrubava
    // o app por memória): acima do teto vira undefined e a tela mostra
    // o fundo/avatar padrão em vez de fechar.
    if(u.startsWith('data:video/')) return u;
    return u.length>1_500_000?undefined:u;
  }
  // Servidor de midia separado (site 01/01): video/poster de release
  // e upload saem por scorpx/media (video/mp4 inline, Range, cache),
  // nunca da API de posts/contas nem direto do GitHub.
  const gh=u.match(/^https:\/\/github\.com\/oneseek2-pixel\/scorp-rn\/releases\/download\/([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+)$/);
  if(gh){const shards=['https://scorpx.pages.dev','https://scorp-teste.pages.dev'];let h=0;for(let i=0;i<gh[2].length;i++)h=(h*31+gh[2].charCodeAt(i))>>>0;return `${shards[h%shards.length]}/media/${gh[1]}/${gh[2]}${/\.(mp4|m4v)$/i.test(gh[2])?'?v=hq1':''}`;}
  const up=u.match(/\/api\/uploads\/([A-Za-z0-9._-]+)$/);
  if(up) return `https://scorpx.pages.dev/media/uploads/${up[1]}`;
  if(u.startsWith('http://')||u.startsWith('https://')) return u;
  const clean=u.replace(/^\.\//,'/').replace(/^\/scorp-teste(?=\/api\/)/,'');
  return `${API_BASE}${clean.startsWith('/')?'':'/'}${clean}`;
}
export function normalizeUser(raw:any,edges?:Record<string,string[]>):User{
  raw=raw??{};
  const id=String(raw.id??raw.username??raw.handle??'');
  const followers=edges?Object.values(edges).filter(list=>list.includes(id)).length:num(raw.followers??raw.followersCount);
  const following=edges?(edges[id]?.length??0):num(raw.following??raw.followingCount);
  return { id, name:str(raw.name)??str(raw.displayName)??str(raw.username)??'Usuário',
    username:(str(raw.username)??str(raw.handle)??'').replace(/^@/,''),
    avatarUrl:absUrl(str(raw.avatarUrl)??str(raw.avatar)??str(raw.profileImage)),
    bannerUrl:absUrl(str(raw.bannerUrl)??str(raw.banner)),
    bannerDisabled:!!(raw.bannerDisabled??raw.banner_disabled??
      raw.preferences?.bannerDisabled??raw.userPreferences?.bannerDisabled),
    receiveCategoryContent:(()=>{ const v=raw.receiveCategoryContent??
        raw.preferences?.receiveCategoryContent??raw.userPreferences?.receiveCategoryContent;
      return typeof v==='boolean'?v:undefined; })(),
    bio:str(raw.bio), location:str(raw.location), website:str(raw.website),
    joinedDate:str(raw.joinedDate)??str(raw.createdAt), email:str(raw.email), birthDate:str(raw.birthDate),
    verifiedSince:str(raw.verifiedSince)??str(raw.verifiedAt)??str(raw.premiumSince), createdAt:str(raw.createdAt),
    followers, following, postsCount:num(raw.postsCount),
    // Selos (fonte única SEAL_CATALOG): dourado empresas, branco
    // políticos, azul Premium. Servidor ainda manda gold/gray/blue —
    // traduz aqui p/ empresa/politico/premium. Premium ativo = azul
    // mesmo se verified vier "none"; empresa/político explícitos
    // vencem o Premium; hideVerifiedBadge esconde só o azul.
    verified:(()=>{ const v=String(raw.verifiedOverride??raw.verified??'').toLowerCase();
      const uname=(str(raw.username)??str(raw.handle)??'').replace(/^@/,'').toLowerCase();
      // oficiais da Scorp = empresa; @italoo = político (legado cinza)
      if(['s','oscix','empresas'].includes(uname)) return 'empresa';
      if(uname==='italoo') return 'politico';
      if(v==='gold'||v==='empresa'||v==='company'||String(raw.verifiedKind??'').toLowerCase()==='gold') return 'empresa';
      if(v==='gray'||v==='grey'||v==='white'||v==='politico'||v==='politician'||v==='government') return 'politico';
      if(raw.hideVerifiedBadge) return undefined;
      const prem=!!raw.premium||(!!raw.premiumTier&&raw.premiumTier!=='none');
      if(v==='blue'||v==='purple'||v==='premium'||v==='true'||prem) return 'premium';
      return undefined; })(),
    verifiedHidden:!!raw.hideVerifiedBadge,
    humanReal:!!(raw.humanReal??raw.realHuman??raw.humanVerified??raw.isHumanReal),
    premium:!!raw.premium||(!!raw.premiumTier&&raw.premiumTier!=='none'),
    premiumExpiresAt:raw.premiumExpiresAt??null,
    profileSticker:(raw.profileSticker&&['logo','star','affiliate'].includes(raw.profileSticker.type))
      ?{type:raw.profileSticker.type,handle:str(raw.profileSticker.handle)}:null,
    fanTeam:(raw.fanTeam&&raw.fanTeam.name)?{name:String(raw.fanTeam.name),color:String(raw.fanTeam.color??'blue')}:null,
    // Afiliacao oficial defensiva: affiliatedTo/affiliateHandle (string
    // "@s" ou objeto {username}); so vale handle valido != o proprio.
    affiliatedTo:(()=>{ const r=raw.affiliatedTo??raw.affiliateHandle??
        raw.affiliatedHandle??raw.affiliation??raw.affiliated_to??null;
      const v=r&&typeof r==='object'?(r.username??r.handle):r;
      const h=String(v??'').replace(/^@/,'').trim().toLowerCase();
      const own=(str(raw.username)??str(raw.handle)??'').replace(/^@/,'').toLowerCase();
      return /^[a-z0-9_.-]{1,30}$/.test(h)&&h!==own?h:null; })(),
    official:!!(raw.official??raw.officialScorp??raw.isOfficial) };
}
function mediaOf(raw:any):PostMedia[]{
  const out:PostMedia[]=[];
  const push=(type:string,url?:string,w?:any,h?:any,poster?:string)=>{ const u=absUrl(url); if(u&&!out.some(m=>m.url===u))
    out.push({type:type==='video'?'video':type==='image'?'image':'file',url:u,
      ...(absUrl(poster)?{poster:absUrl(poster)}:{}),
      ...(typeof w==='number'&&w>0&&typeof h==='number'&&h>0?{width:w,height:h}:{})}); };
  for(const m of arr(raw.media)){
    if(typeof m==='string'){ push(/\.(mp4|mov|webm)(\?|$)/i.test(m)?'video':'image',m); continue; }
    if(!m) continue;
    const url=str(m.url)??str(m.src)??str(m.uri);
    const kind=String(m.type??m.kind??m.mimeType??'').toLowerCase();
    push(kind.includes('video')||/\.(mp4|mov|webm)(\?|$)/i.test(url??'')?'video':'image',url,m.width,m.height,str(m.poster)??str(m.thumbnail));
  }
  push('image',str(raw.imageUrl)??str(raw.image));
  push('video',str(raw.videoUrl)??str(raw.video),
    raw.videoWidth??raw.mediaWidth,raw.videoHeight??raw.mediaHeight,str(raw.poster)??str(raw.posterUrl));
  if(!out.length&&str(raw.mediaUrl)) push(/\.(mp4|mov|webm)(\?|$)/i.test(raw.mediaUrl)?'video':'image',raw.mediaUrl);
  return out;
}
// Conta oficial de pais/tema ja criada (@scorpbrasil, @scorpchina,
// @scorpesportes...): afiliada ao @s. Post dela e categoria sem
// identidade no feed/Curtos mesmo sem category no payload
// (category derivada do @: scorpbrasil -> brasil, p/ peso Brasil).
// @s/@empresas/@italo e conta real seguem normais.
export function countryThemeCategory(authorRaw:any):string|undefined{
  if(!authorRaw) return undefined;
  const uname=String(authorRaw.username??authorRaw.handle??'')
    .replace(/^@/,'').toLowerCase();
  if(!/^scorp[a-z0-9]+$/.test(uname)) return undefined;
  const affRaw=authorRaw.affiliatedTo??authorRaw.affiliateHandle??
    authorRaw.affiliatedHandle??authorRaw.affiliation??null;
  const aff=String(affRaw&&typeof affRaw==='object'
    ?(affRaw.username??affRaw.handle??''):affRaw??'')
    .replace(/^@/,'').toLowerCase();
  const official=!!(authorRaw.official??authorRaw.officialScorp??
    authorRaw.isOfficial);
  if(aff!=='s'&&!official) return undefined;
  return uname.slice('scorp'.length)||undefined;
}
export function normalizePost(raw:any,usersById?:Map<string,any>,meId='',edges?:Record<string,string[]>):Post{
  raw=raw??{};
  const authorRaw=raw.author??raw.user??
    usersById?.get(String(raw.authorId??''));
  const derivedCat=raw.replyToId?undefined:countryThemeCategory(authorRaw);
  const media=mediaOf(raw);
  const likedIds=ids(raw.likedByUserIds??raw.likedBy);
  const repostedIds=ids(raw.repostedByUserIds??raw.repostedBy);
  const bookmarkedIds=ids(raw.bookmarkedByUserIds??raw.bookmarkedBy);
  const dislikedIds=ids(raw.dislikedByUserIds??raw.dislikedBy);
  const poll=raw.poll&&Array.isArray(raw.poll.options)&&raw.poll.options.length?{
    options:raw.poll.options.map((o:any,i:number)=>({id:String(o.id??`opt${i}`),
      text:String(o.text??o.label??''),voterIds:ids(o.voterIds),
      votes:Math.max(num(o.votes),ids(o.voterIds).length)})),
    votedOptionId:str(raw.poll.votedOptionId)??raw.poll.options.find((o:any)=>ids(o.voterIds).includes(meId))?.id,
    endsAt:str(raw.poll.endsAt)}:undefined;
  return { id:String(raw.id??''),
    author:normalizeUser(raw.author??raw.user??usersById?.get(String(raw.authorId??''))??{id:raw.authorId},edges),
    text:str(raw.content)??str(raw.text)??'', createdAt:str(raw.createdAt)??str(raw.time),
    media, imageUrl:media.find(m=>m.type==='image')?.url, videoUrl:media.find(m=>m.type==='video')?.url,
    replyToId:str(raw.replyToId), coAuthorIds:ids(raw.coAuthorIds),
    pendingCoAuthorIds:ids(raw.pendingCoAuthorIds), declinedCoAuthorIds:ids(raw.declinedCoAuthorIds),
    likes:Math.max(num(raw.likesCount??raw.likes),likedIds.length),
    reposts:Math.max(num(raw.repostsCount??raw.reposts),repostedIds.length),
    comments:num(raw.repliesCount??raw.commentsCount??raw.comments),
    bookmarks:Math.max(num(raw.bookmarksCount),bookmarkedIds.length),
    views:Math.max(num(raw.viewsCount),ids(raw.viewedByUserIds).length),
    dislikes:Math.max(num(raw.dislikesCount),dislikedIds.length),
    liked:meId?likedIds.includes(meId):!!raw.likedByMe,
    reposted:meId?repostedIds.includes(meId):!!raw.repostedByMe,
    bookmarked:meId?bookmarkedIds.includes(meId):!!raw.bookmarkedByMe,
    disliked:meId?dislikedIds.includes(meId):!!raw.dislikedByMe,
    likedByIds:likedIds, repostedByIds:repostedIds, bookmarkedByIds:bookmarkedIds,
    viewedByIds:ids(raw.viewedByUserIds),
    highlighted:!!raw.highlighted, pinned:!!raw.pinned, communityId:str(raw.communityId),
    audience:str(raw.audience??raw.replyAudience), poll,
    quotePostId:str(raw.quotePostId), boosted:!!raw.boosted,
    // artigo do site: post.article {title, body, cover}; content = título+corpo
    isArticle:!!raw.isArticle||!!(raw.article&&typeof raw.article==='object'),
    articleTitle:str(raw.articleTitle)??str(raw.article?.title),
    articleSubtitle:str(raw.articleSubtitle),
    articleBody:str(raw.article?.body),
    articleCover:absUrl(str(raw.article?.cover)),
    location:str(raw.location),
    visibility:str(raw.visibility),
    originalPostId:str(raw.originalPostId), originalAuthorId:str(raw.originalAuthorId),
    // Conteudo de categoria (site): categoryFeed/category; credito da
    // fonte pode vir em varios nomes — todos tolerados, detalhe mostra.
    categoryFeed:!!derivedCat ||
      !!(raw.categoryFeed??raw.category_feed??raw.isCategoryFeed) ||
      String(raw.feedType??raw.kind??'').toLowerCase()==='category',
    category:str(raw.category)??str(raw.categoryName)??str(raw.categoryLabel)??derivedCat,
    shortsOnly:!!(raw.shortsOnly??raw.shorts_only),
    posterUrl:media.find(m=>m.type==='video')?.poster??absUrl(str(raw.poster)??str(raw.posterUrl))
      ??(/^p_cat_[A-Za-z0-9_-]+$/.test(String(raw.id??''))?`https://scorpx.pages.dev/assets/posters/${String(raw.id)}.jpg`:undefined),
    sourceCredit:str(raw.sourceCredit)??str(raw.credit)??str(raw.source_credit),
    sourceName:str(raw.sourceName)??str(raw.source?.name)??str(raw.source),
    sourceUrl:str(raw.sourceUrl)??str(raw.source?.url)??str(raw.originalUrl) };
}
const isObj=(v:any)=>!!v&&typeof v==='object';
const objs=(v:any)=>arr(v).filter(isObj);
/** Sem duplicados por id (chave repetida em lista quebra a tela). */
function dedupe<T extends {id:string}>(list:T[]):T[]{
  const seen=new Set<string>(); return list.filter(x=>x.id&&!seen.has(x.id)&&seen.add(x.id));
}
const byDateDesc=(a:{createdAt?:string},b:{createdAt?:string})=>(Date.parse(b.createdAt??'')||0)-(Date.parse(a.createdAt??'')||0);
export function normalizeState(raw:any):ScorpState{
  if(!raw||typeof raw!=='object') return emptyState;
  const edges:Record<string,string[]>={};
  if(raw.followEdges&&typeof raw.followEdges==='object')
    for(const [k,v] of Object.entries(raw.followEdges)) edges[k]=ids(v);
  const rawUsers=objs(raw.users);
  const byId=new Map(rawUsers.map((u:any)=>[String(u.id??''),u]));
  const meRaw=raw.me??raw.currentUser??rawUsers.find((u:any)=>String(u.id)===String(raw.currentUserId??''));
  const meId=String(meRaw?.id??raw.currentUserId??'');
  const users=dedupe(rawUsers.map((u:any)=>normalizeUser(u,edges)).filter(u=>u.username&&u.id));
  const userById=new Map(users.map(u=>[u.id,u]));
  const allPosts=dedupe(objs(raw.posts??raw.feed).map((p:any)=>normalizePost(p,byId,meId,edges)))
    .sort(byDateDesc);
  // comentários contam pelas respostas reais, não só pelo contador salvo
  const replyCount=new Map<string,number>();
  for(const p of allPosts) if(p.replyToId) replyCount.set(p.replyToId,(replyCount.get(p.replyToId)??0)+1);
  for(const p of allPosts) p.comments=Math.max(p.comments,replyCount.get(p.id)??0);
  const hidden=new Set(ids(raw.hiddenPostIds));
  const mutedSet=new Set([...ids(raw.mutedUserIds),...ids(raw.blockedUserIds)]);
  const posts=allPosts.filter(p=>!p.replyToId&&!p.shortsOnly&&!isEmptyPost(p)&&!hidden.has(p.id)&&!(p.author.id!==meId&&mutedSet.has(p.author.id))&&!(p.author.id!==meId&&isTestAccount(p.author)));
  const followIds=new Set(edges[meId]??[]);
  const conversations:Conversation[]=dedupe(objs(raw.conversations??raw.chats)
    .filter((c:any)=>!meId||ids(c.participantIds??c.userIds).includes(meId))
    .map((c:any)=>{
      const parts=ids(c.participantIds??c.userIds);
      const otherId=parts.find(i=>i!==meId)??parts[0]??'';
      const messages=objs(c.messages).map((m:any)=>{
        // GIF da DM: kind='gif' + imageUrl (site); mediaUrl/mediaType
        // espelhados p/ cliente antigo. Aceita qualquer um dos formatos.
        const rawKind=String(m.kind??m.type??'').toLowerCase();
        const isGif=rawKind==='gif'||m.mediaType==='gif';
        const mediaUrl=absUrl(str(m.mediaUrl)??str(m.imageUrl)??str(m.audioUrl));
        return {id:String(m.id??''),text:String(m.text??m.content??''),
        mine:String(m.senderId??'')===meId,senderId:str(m.senderId),createdAt:str(m.createdAt),read:!!m.read,
        kind:(isGif?'gif':rawKind==='video'||rawKind==='image'||rawKind==='audio'||rawKind==='text'?rawKind:undefined) as 'text'|'image'|'video'|'audio'|'gif'|undefined,
        imageUrl:isGif?mediaUrl:absUrl(str(m.imageUrl)),
        mediaUrl,mediaType:(isGif?'gif':m.mediaType==='video'?'video':(m.mediaType==='audio'||m.mediaType==='voice'||m.audioUrl)?'audio':mediaUrl?'image':undefined) as 'image'|'video'|'audio'|'gif'|undefined,
        width:typeof m.width==='number'&&m.width>0?m.width:undefined,
        height:typeof m.height==='number'&&m.height>0?m.height:undefined,
        durationSec:typeof m.durationSec==='number'?m.durationSec:(typeof m.duration==='number'?m.duration:undefined),
        waveform:Array.isArray(m.waveform)?m.waveform.map(Number).filter((n:number)=>Number.isFinite(n)):undefined,
        replyToId:str(m.replyToId),deleted:!!m.deleted,
        reactions:objs(m.reactions).map((r:any)=>({userId:String(r.userId??''),emoji:String(r.emoji??'')})).filter(r=>r.userId&&r.emoji)};})
        .filter(m=>m.id).sort((a,b)=>(Date.parse(a.createdAt??'')||0)-(Date.parse(b.createdAt??'')||0));
      const last=messages[messages.length-1];
      return { id:String(c.id??''), user:userById.get(otherId)??normalizeUser(c.user??c.with??{id:otherId},edges),
        participantIds:parts, messages,
        // prévia da lista: GIF sem texto é 'GIF' (mesmo se cliente antigo gravou 'Foto')
        lastMessage:last&&!last.deleted&&!last.text&&last.mediaType==='gif'?'GIF'
          :str(c.lastMessage)??(last?.deleted?'Mensagem apagada':last?.text||(last?.mediaUrl?(last.mediaType==='video'?'Vídeo':last.mediaType==='audio'?'Mensagem de voz':'Foto'):undefined)),
        updatedAt:str(c.updatedAt)??last?.createdAt,
        unread:messages.filter(m=>!m.mine&&!m.read).length||num(c.unreadCount??c.unread),
        isRequest:!!c.isRequest, requestForUserId:str(c.requestForUserId),
        mutedByIds:ids(c.mutedByIds),
        typingUserIds:ids(c.typingUserIds??c.typing?.userIds??(c.typingUserId?[c.typingUserId]:[])),
        typingAt:str(c.typingAt)??str(c.typing?.at)??str(c.typing?.updatedAt),
        pinnedMessageIds:ids(c.pinnedMessageIds??(c.pinnedMessageId?[c.pinnedMessageId]:[])) };
    })).filter(c=>c.id&&c.user.username).sort((a,b)=>(Date.parse(b.updatedAt??'')||0)-(Date.parse(a.updatedAt??'')||0));
  // notificações: coleção do servidor; se vazia, derivar do que é real
  // (respostas aos meus posts, curtidas de outros, quem me seguiu)
  let notifications=dedupe(objs(raw.notifications).map((n:any)=>({
    id:String(n.id??''), text:str(n.text)??str(n.message)??str(n.title)??'',
    createdAt:str(n.createdAt), read:!!n.read, postId:str(n.postId),
    actor:(n.actorId&&userById.get(String(n.actorId)))||(n.actor?normalizeUser(n.actor,edges):undefined),
  }))).filter(n=>n.id&&n.text);
  // convites de collab pendentes para mim: sempre derivados (permissão do outro usuário)
  if(meId){
    const invites=allPosts.filter(p=>p.pendingCoAuthorIds.includes(meId)).map(p=>({
      id:`n-collab-${p.id}`,text:`${p.author.name} te convidou para um post em collab. Aceite para aparecer como coautor.`,
      createdAt:p.createdAt,actor:p.author,postId:p.id,collabPostId:p.id,read:false}));
    notifications=[...invites,...notifications.filter(n=>!invites.some(i=>i.id===n.id))];
  }
  // menções reais: posts de outros citando meu @
  if(meId&&meRaw?.username){
    const mentions=allPosts.filter(p=>p.author.id!==meId&&
      p.text.toLowerCase().includes('@'+String(meRaw.username).toLowerCase())).map(p=>({
      id:`n-mention-${p.id}`,text:`${p.author.name} mencionou você: ${p.text.slice(0,80)}`,
      createdAt:p.createdAt,actor:p.author,postId:p.id,read:false}));
    notifications=[...mentions,...notifications.filter(n=>!mentions.some(m=>m.id===n.id))];
  }
  notifications=notifications.filter(n=>!n.actor||n.actor.id===meId||!isTestAccount(n.actor));
  if(!notifications.length&&meId){
    const derived:any[]=[];
    for(const p of allPosts){
      if(p.replyToId&&allPosts.find(x=>x.id===p.replyToId)?.author.id===meId&&p.author.id!==meId)
        derived.push({id:`n-reply-${p.id}`,text:`${p.author.name} respondeu seu post`,createdAt:p.createdAt,actor:p.author,postId:p.replyToId,read:false});
      const rawPost=objs(raw.posts).find((x:any)=>String(x.id)===p.id);
      for(const uid of ids(rawPost?.likedByUserIds??rawPost?.likedBy))
        if(p.author.id===meId&&uid!==meId&&userById.get(uid))
          derived.push({id:`n-like-${p.id}-${uid}`,text:`${userById.get(uid)!.name} curtiu seu post`,createdAt:p.createdAt,actor:userById.get(uid),postId:p.id,read:false});
    }
    for(const [uid,list] of Object.entries(edges))
      if(list.includes(meId)&&uid!==meId&&userById.get(uid))
        derived.push({id:`n-follow-${uid}`,text:`${userById.get(uid)!.name} começou a seguir você`,actor:userById.get(uid),read:false});
    notifications=derived.sort(byDateDesc);
  }
  const meNorm=meRaw?normalizeUser({...byId.get(meId),...meRaw},edges):null;
  // preferencias do servidor completam o me (banner/categorias)
  if(meNorm&&raw.userPreferences&&typeof raw.userPreferences==='object'){
    if(typeof raw.userPreferences.bannerDisabled==='boolean')
      meNorm.bannerDisabled=raw.userPreferences.bannerDisabled;
    if(typeof raw.userPreferences.receiveCategoryContent==='boolean')
      meNorm.receiveCategoryContent=raw.userPreferences.receiveCategoryContent;
  }
  return { me: meNorm,
    users, posts, allPosts,
    followingPosts:posts.filter(p=>followIds.has(p.author.id)||p.author.id===meId),
    followEdges:edges,
    // Curtos: video de pais/tema ENTRA (sem @/foto/nome, so
    // video+descricao); opt-out nao recebe; ordem real,real,
    // categoria com Brasil 2:1 dentro da categoria (deslogado:
    // real,categoria — mais posts). Nada some, so ordena.
    shorts:(()=>{ const receive=!meNorm||meNorm.receiveCategoryContent!==false;
      const vids=allPosts.filter(p=>p.videoUrl&&!p.replyToId&&!hidden.has(p.id)
        &&!(p.author.id!==meId&&isTestAccount(p.author))
        &&(receive||!p.categoryFeed||p.author.id===meId));
      const real=vids.filter(p=>!p.categoryFeed);
      const cats=vids.filter(p=>p.categoryFeed);
      const br=cats.filter(p=>(p.category??'').toLowerCase()==='brasil'
        ||p.author.username.toLowerCase()==='scorpbrasil');
      const other=cats.filter(p=>!br.includes(p));
      const weighted:typeof cats=[]; let bi=0,oi=0;
      while(bi<br.length||oi<other.length){
        for(let k=0;k<2&&bi<br.length;k++) weighted.push(br[bi++]);
        if(oi<other.length) weighted.push(other[oi++]);
        if(bi>=br.length) while(oi<other.length) weighted.push(other[oi++]);
      }
      const every=meId?2:1; const ordered:typeof vids=[]; let ci=0;
      if(!real.length) ordered.push(...weighted);
      else { real.forEach((p,i)=>{ ordered.push(p);
          if((i+1)%every===0&&ci<weighted.length) ordered.push(weighted[ci++]); });
        while(ci<weighted.length) ordered.push(weighted[ci++]); }
      return ordered.map(p=>({id:p.id,author:p.author,caption:p.text,
        videoUrl:p.videoUrl,posterUrl:p.posterUrl??p.imageUrl,shortsOnly:p.shortsOnly,likes:p.likes,comments:p.comments,reposts:p.reposts,views:p.views,
        liked:p.liked,reposted:p.reposted,bookmarked:p.bookmarked,
        originalPostId:p.originalPostId,originalAuthorId:p.originalAuthorId,
        categoryFeed:p.categoryFeed,category:p.category,createdAt:p.createdAt})); })(),
    notifications, conversations,
    suggestedUsers:users.filter(u=>u.id!==meId&&!isTestAccount(u)&&!(edges[meId]??[]).includes(u.id)),
    trends:(()=>{ const fromServer=arr(raw.trends).map((t:any)=>typeof t==='string'?t:String(t?.name??t?.title??t?.tag??'')).filter(Boolean);
      if(fromServer.length) return fromServer;
      // sem trends do servidor: derivar das hashtags reais dos posts
      const count=new Map<string,number>();
      for(const p of allPosts) if(!isTestAccount(p.author)) for(const m of p.text.matchAll(/#[\p{L}0-9_]+/gu))
        count.set(m[0],(count.get(m[0])??0)+1);
      return [...count.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([t])=>t); })(),
    mutedUserIds:ids(raw.mutedUserIds), blockedUserIds:ids(raw.blockedUserIds),
    closeFriendIds:ids(raw.closeFriendIds), hiddenPostIds:ids(raw.hiddenPostIds),
    communities:dedupe(objs(raw.communities).map((c:any)=>({id:String(c.id??''),name:str(c.name)??'Comunidade',
      description:str(c.description),ownerId:str(c.ownerId),memberIds:ids(c.memberIds??c.members),createdAt:str(c.createdAt),
      bannerUrl:absUrl(str(c.bannerUrl)??str(c.banner)),avatarUrl:absUrl(str(c.avatarUrl)??str(c.avatar)),
      rules:str(c.rules),privacy:str(c.privacy),category:str(c.category)})).filter(c=>c.id)),
    spaces:dedupe(objs(raw.spaces).map((c:any)=>({id:String(c.id??''),title:str(c.title)??'Space',hostId:str(c.hostId??c.ownerId),
      participantIds:ids(c.participantIds??c.participants),speakerIds:ids(c.speakerIds),requestedSpeakerIds:ids(c.requestedSpeakerIds),
      status:str(c.status)??'live',createdAt:str(c.createdAt),
      sharedPosts:arr(c.sharedPosts).map((m:any)=>({id:String(m?.id??m?.postId??''),postId:String(m?.postId??m?.id??''),
        senderId:str(m?.senderId)??str(m?.sharedById)??str(m?.userId),createdAt:str(m?.createdAt)})).filter(m=>m.id&&m.postId),
      messages:objs(c.messages).map((m:any)=>({id:String(m.id??''),senderId:str(m.senderId),text:String(m.text??''),createdAt:str(m.createdAt)})).filter(m=>m.id),
      anonymousParticipantIds:ids(c.anonymousParticipantIds??c.anonymousIds),
      anonymousCount:typeof c.anonymousCount==='number'?c.anonymousCount:undefined,
      listenerCount:typeof (c.listenerCount??c.listenersCount)==='number'?(c.listenerCount??c.listenersCount):undefined,
      reactions:objs(c.reactions).map((r:any)=>({userId:str(r.userId),emoji:String(r.emoji??'❤️'),createdAt:str(r.createdAt)})),
      rules:(typeof c.rules==='string'||Array.isArray(c.rules))?c.rules:undefined,
      description:str(c.description),
      captions:objs(c.captions??c.transcript).map((m:any)=>({id:str(m.id),speakerId:str(m.speakerId)??str(m.senderId),
        text:String(m.text??''),createdAt:str(m.createdAt)})).filter(m=>m.text)})).filter(c=>c.id)),
    lists:dedupe(objs(raw.lists).map((c:any)=>({id:String(c.id??''),name:str(c.name)??'Lista',description:str(c.description),
      ownerId:str(c.ownerId),memberIds:ids(c.memberIds??c.members),pinned:!!c.pinned})).filter(c=>c.id)),
    drafts:objs(raw.drafts).filter((d:any)=>!d.deleted).map((d:any)=>({id:String(d.id??''),text:String(d.text??d.content??''),createdAt:str(d.createdAt)})).filter(d=>d.id),
    scheduledPosts:objs(raw.scheduledPosts).filter((d:any)=>!d.deleted).map((d:any)=>({id:String(d.id??''),text:String(d.text??d.content??''),createdAt:str(d.createdAt),scheduledAt:str(d.scheduledAt)})).filter(d=>d.id),
    settings:(raw.settings&&typeof raw.settings==='object')?raw.settings:{},
    userPreferences:(()=>{ const up=(raw.userPreferences&&typeof raw.userPreferences==='object')?raw.userPreferences:{};
      const bg=(up.dmBackgrounds&&typeof up.dmBackgrounds==='object')?up.dmBackgrounds:{};
      const clean:Record<string,string>={};
      for(const [k,v] of Object.entries(bg)) if(typeof v==='string'&&v) clean[k]=v;
      return {...up,dmBackgrounds:clean}; })(),
    creatorSubscriptions:arr(raw.creatorSubscriptions), creatorTips:arr(raw.creatorTips),
    creatorPayouts:arr(raw.creatorPayouts), bookmarkFolders:arr(raw.bookmarkFolders),
    recentSearches:arr(raw.recentSearches).map(String).filter(Boolean),
    liveStudio:(()=>{ const ls=raw.liveStudio;
      if(!ls||typeof ls!=='object') return {};
      if(typeof ls.isLive==='boolean') return ls; // formato plano
      // servidor guarda por usuario: {userId:{isLive,title,spaceId,...}}
      const live=Object.entries(ls).find(([,v]:any)=>v&&typeof v==='object'&&v.isLive);
      if(live) return {...(live[1] as any),hostId:live[0]};
      const mine=meId?ls[meId]:undefined;
      return mine&&typeof mine==='object'?{...mine,hostId:meId}:{}; })() };
}

export async function loadCachedState():Promise<ScorpState|null>{
  try{ const raw=await AsyncStorage.getItem(CACHE_KEY); return raw?normalizeState(JSON.parse(raw)):null; }catch{ return null; }
}
/** Cópia p/ cache local sem data: gigante (vídeo/foto embutidos no estado). */
function cacheableState(stateObj:any){
  try{
    return JSON.parse(JSON.stringify(stateObj,(k,v)=>
      typeof v==='string'&&v.startsWith('data:')&&v.length>60000?undefined:v));
  }catch{ return stateObj; }
}
function saveCache(stateObj:any){
  AsyncStorage.setItem(CACHE_KEY,JSON.stringify(cacheableState(stateObj))).catch(()=>{});
}
let lastRawState:any=null;
// Base do sync (API v35): carimbo da última versão conhecida do servidor.
// Sync sem base pode reverter like/seguir confirmado por interact/follow.
let baseUpdatedAt:string|undefined;
const noteBase=(v:any)=>{ const u=v?.updatedAt??v?.state?.updatedAt;
  if(typeof u==='string'&&u) baseUpdatedAt=u; };
// Época de mutação: refresh que começou ANTES de um like/seguir não pode
// sobrescrever o estado depois (era o like/seguir que desfazia/oscilava).
let mutationEpoch=0;
export const getMutationEpoch=()=>mutationEpoch;
export const bumpMutation=()=>{ mutationEpoch++; };
/** Conta de prova/teste descartável: fora do feed e do Quem seguir. */
export const isTestAccount=(u?:{username?:string;name?:string}|null)=>
  !!u&&/(^|[^a-z0-9])(qa|prova|teste|test|smoke|fixture|descart\w*|seed)([^a-z0-9]|$)/i.test(`${u.username??''} ${u.name??''}`)
  ||!!u&&/^(qa|prova|teste|test|smoke|fixture|descart)/i.test(u.username??'');
/** Post vazio (sem texto, mídia, enquete, citação ou artigo): fora das listas. */
export const isEmptyPost=(p?:{text?:string;media?:unknown[];videoUrl?:string;poll?:unknown;quotePostId?:string;isArticle?:boolean;originalPostId?:string}|null)=>
  !p||(!p.text?.trim()&&!(p.media??[]).length&&!p.videoUrl&&!p.poll&&!p.quotePostId&&!p.isArticle&&!p.originalPostId);
export const rawState=()=>lastRawState;
export const myId=()=>String(lastRawState?.me?.id??lastRawState?.currentUserId??'');
export async function fetchState():Promise<ScorpState>{
  const raw:any=await apiFetch(`${ENDPOINTS.state}&t=${Date.now()}`); // sem cache velho: post do site aparece
  const stateObj=(raw?.state&&typeof raw.state==='object')?raw.state
    :(raw&&typeof raw==='object'?raw:{});
  const [meRes,dirRes]=await Promise.allSettled([apiFetch<any>(ENDPOINTS.me),apiFetch<any>(ENDPOINTS.directory)]);
  if(meRes.status==='fulfilled'&&meRes.value?.user){ stateObj.me=meRes.value.user; stateObj.currentUserId=meRes.value.user.id; }
  if(dirRes.status==='fulfilled'&&Array.isArray(dirRes.value?.users)){
    const known=new Set(objs(stateObj.users).map((u:any)=>String(u.id??'')));
    stateObj.users=[...objs(stateObj.users),...objs(dirRes.value.users).filter((u:any)=>!known.has(String(u.id??'')))];
  }
  lastRawState=stateObj; noteBase(raw); noteBase(stateObj);
  saveCache(stateObj);
  return normalizeState(stateObj);
}
export async function fetchUserByHandle(handle:string):Promise<User|null>{
  try{ const r:any=await apiFetch(ENDPOINTS.byHandle(handle.replace(/^@/,'')));
    return r?.user?normalizeUser(r.user,lastRawState?.followEdges):null; }catch{ return null; }
}
/** Mutação no modelo do site: sincroniza só o que mudou via POST /api/sync. */
async function syncCollections(patch:Record<string,any>){
  bumpMutation(); // refresh iniciado antes nao sobrescreve a mutacao
  if(!lastRawState) await fetchState();
  const body={actorUserId:myId(),...(baseUpdatedAt?{__baseUpdatedAt:baseUpdatedAt}:{}),...patch};
  const res:any=await apiFetch(ENDPOINTS.sync,{method:'POST',body:JSON.stringify(body)});
  noteBase(res);
  if(res?.state){ lastRawState={...res.state,me:lastRawState?.me,currentUserId:myId()||res.state.currentUserId};
    saveCache(lastRawState); }
  bumpMutation();
  return res;
}
export async function login(identifier:string,password:string){
  const data:any=await apiFetch(ENDPOINTS.login,{method:'POST',body:JSON.stringify({identifier,email:identifier,username:identifier,password})});
  const token=data?.token??data?.sessionToken; if(token) await setToken(String(token)); return data;
}
export async function register(name:string,username:string,email:string,password:string,birthDate:string,receiveCategoryContent=true){
  const data:any=await apiFetch(ENDPOINTS.register,{method:'POST',body:JSON.stringify({name,username,email,password,birthDate,receiveCategoryContent,avatar:'./assets/default_avatar.svg'})});
  const token=data?.token??data?.sessionToken; if(token) await setToken(String(token)); if(token) await saveMePreferences({receiveCategoryContent}); return data;
}
/** Preferencias da conta (receiveCategoryContent, bannerDisabled,
 *  navStyle...): persiste local e envia /api/me/preferences de forma
 *  TOLERANTE — rota ausente/erro nao quebra cadastro nem config, a
 *  escolha local continua valendo neste aparelho. */
export async function saveMePreferences(patch:Record<string,any>):Promise<boolean>{
  try{
    if(typeof patch.receiveCategoryContent==='boolean')
      await AsyncStorage.setItem('scorp.receiveCategoryContent',patch.receiveCategoryContent?'1':'0');
    if(patch.navStyle==='classico'||patch.navStyle==='novo')
      await AsyncStorage.setItem('scorp.navStyle',patch.navStyle);
  }catch{}
  if(lastRawState){
    lastRawState={...lastRawState,
      userPreferences:{...(lastRawState.userPreferences??{}),...patch},
      me:lastRawState.me?{...lastRawState.me,...patch}:lastRawState.me};
    bumpMutation();
  }
  try{
    await apiFetch(ENDPOINTS.mePreferences,{method:'PATCH',body:JSON.stringify(patch)});
    return true;
  }catch(e:any){
    if(e?.status===404||e?.status===405){
      try{ await apiFetch(ENDPOINTS.mePreferences,{method:'POST',body:JSON.stringify(patch)});
        return true; }catch{ return false; }
    }
    return false;
  }
}
export async function logout(all=false){
  try{ await apiFetch(all?ENDPOINTS.logoutAll:ENDPOINTS.logout,{method:'POST',body:'{}'}); }catch{}
  await setToken(null); lastRawState=null; AsyncStorage.removeItem(CACHE_KEY).catch(()=>{});
}
function toggleInPost(id:string,kind:string,idsField:string,meField:string,countField:string){
  const me=myId(); if(!me) return Promise.reject(new ApiError('Entre na sua conta para interagir.'));
  const raw=arr(lastRawState?.posts).find((p:any)=>String(p.id)===id);
  if(!raw) return Promise.reject(new ApiError('Post não encontrado. Atualize e tente de novo.'));
  const list=ids(raw[idsField]); const has=list.includes(me);
  const next=has?list.filter(i=>i!==me):[...list,me];
  const changed={...raw,[idsField]:next,[meField]:!has,[countField]:next.length};
  // Otimismo no estado cru JÁ: próximo toque alterna certo mesmo sem
  // refresh, e refresh velho não desfaz (época). Erro volta atrás.
  const prevPosts=lastRawState.posts;
  lastRawState={...lastRawState,posts:arr(prevPosts).map((p:any)=>String(p.id)===id?changed:p)};
  bumpMutation();
  // API v35: interact idempotente/autoritativo {kind,active} — repetir
  // o mesmo estado não alterna de volta; sync velho não desfaz.
  return apiFetch(`/api/posts/${encodeURIComponent(id)}/interact`,
    {method:'POST',body:JSON.stringify({kind,active:!has})})
    .then((res:any)=>{ noteBase(res); return res; })
    .catch(e=>{ if(lastRawState) lastRawState={...lastRawState,posts:prevPosts};
      bumpMutation(); throw e; });
}
export const likePost=(id:string)=>toggleInPost(id,'like','likedByUserIds','likedByMe','likesCount');
export const repostPost=(id:string)=>toggleInPost(id,'repost','repostedByUserIds','repostedByMe','repostsCount');
export const bookmarkPost=(id:string)=>toggleInPost(id,'bookmark','bookmarkedByUserIds','bookmarkedByMe','bookmarksCount');
export async function toggleFollow(userId:string):Promise<boolean>{
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para seguir.');
  const edges={...(lastRawState?.followEdges??{})};
  const mine=ids(edges[me]); const has=mine.includes(userId);
  edges[me]=has?mine.filter(i=>i!==userId):[...mine,userId];
  const prevEdges=lastRawState?.followEdges;
  if(lastRawState) lastRawState={...lastRawState,followEdges:{...prevEdges,[me]:edges[me]}};
  bumpMutation();
  try{ // API v35: follow idempotente/autoritativo {userId,following}
    const res:any=await apiFetch('/api/follow',
      {method:'POST',body:JSON.stringify({userId,following:!has})});
    noteBase(res);
    return typeof res?.following==='boolean'?res.following:!has; }
  catch(e){ if(lastRawState) lastRawState={...lastRawState,followEdges:prevEdges};
    bumpMutation(); throw e; }
}
export const isFollowing=(userId:string)=>ids(lastRawState?.followEdges?.[myId()]).includes(userId);
export async function updateProfile(patch:{name?:string;bio?:string;avatar?:string;banner?:string;bannerDisabled?:boolean;location?:string;website?:string;birthDate?:string}){
  try{
    const r:any=await apiFetch(ENDPOINTS.profile,{method:'PATCH',body:JSON.stringify(patch)});
    if(typeof patch.bannerDisabled==='boolean')
      await saveMePreferences({bannerDisabled:patch.bannerDisabled});
    return r?.user?normalizeUser(r.user):null;
  }catch(e){
    // servidor antigo pode recusar bannerDisabled: salva o resto do
    // perfil e guarda a escolha nas preferencias/local (tolerante)
    if(typeof patch.bannerDisabled!=='boolean') throw e;
    const {bannerDisabled,...rest}=patch;
    const r:any=Object.keys(rest).length
      ?await apiFetch(ENDPOINTS.profile,{method:'PATCH',body:JSON.stringify(rest)}):null;
    await saveMePreferences({bannerDisabled});
    const u=r?.user?normalizeUser(r.user):null;
    return u?{...u,bannerDisabled}:null;
  }
}
export const changeUsername=(username:string)=>apiFetch(ENDPOINTS.username,{method:'PATCH',body:JSON.stringify({username})});
export const changePassword=(currentPassword:string,newPassword:string)=>
  apiFetch(ENDPOINTS.changePassword,{method:'POST',body:JSON.stringify({currentPassword,newPassword})});
export async function createPost(text:string,opts:{replyToId?:string;media?:PostMedia[];communityId?:string;audience?:string;pollOptions?:string[];quotePostId?:string;coAuthorIds?:string[];location?:string;isArticle?:boolean;articleTitle?:string;articleBody?:string;articleCover?:string}={}){
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para publicar.');
  const post={ id:`p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`,
    authorId:me,
    // artigo igual ao site: content = título + corpo, article {title,body,cover}
    content:opts.isArticle&&opts.articleTitle?`${opts.articleTitle}\n\n${opts.articleBody??text}`:text,
    createdAt:new Date().toISOString(), countryCode:'BR', language:'pt',
    replyAudience:opts.audience??'everyone', audience:opts.audience??'everyone',
    ...(opts.communityId?{communityId:opts.communityId}:{}), ...(opts.replyToId?{replyToId:opts.replyToId}:{}),
    ...(opts.quotePostId?{quotePostId:opts.quotePostId}:{}),
    // collab só com permissão: convidados ficam pendentes até aceitarem
    ...(opts.coAuthorIds?.length?{coAuthorIds:[],pendingCoAuthorIds:opts.coAuthorIds.slice(0,3),declinedCoAuthorIds:[]}:{coAuthorIds:[],pendingCoAuthorIds:[],declinedCoAuthorIds:[]}),
    ...(opts.location?{location:opts.location}:{}),
    ...(opts.isArticle?{isArticle:true,articleTitle:opts.articleTitle??'',
      article:{title:opts.articleTitle??'',body:opts.articleBody??text,
        ...(opts.articleCover?{cover:opts.articleCover}:{})}}:{}),
    ...(opts.pollOptions&&opts.pollOptions.length>=2?{poll:{options:opts.pollOptions.slice(0,4)
      .map((text,i)=>({id:`opt${i}`,text,votes:0,voterIds:[]}))}}:{}),
    ...(opts.media?.length?{media:opts.media.map(m=>({type:m.type,url:m.url}))}:{}),
    likesCount:0, dislikesCount:0, repostsCount:0, repliesCount:0, bookmarksCount:0, viewsCount:1,
    likedByMe:false, dislikedByMe:false, repostedByMe:false, bookmarkedByMe:false,
    likedByUserIds:[], dislikedByUserIds:[], repostedByUserIds:[], bookmarkedByUserIds:[], viewedByUserIds:[me] };
  const r=await apiFetch(ENDPOINTS.createPost,{method:'POST',body:JSON.stringify({posts:[post]})});
  if(lastRawState) lastRawState.posts=[post,...arr(lastRawState.posts).filter((p:any)=>p.id!==post.id)];
  return r;
}
export async function uploadMedia(uri:string,mimeType:string,filename:string):Promise<string>{
  const token=await getToken(); if(!token) throw new ApiError('Entre na sua conta para enviar mídia.');
  // Tamanho ANTES de ler o arquivo inteiro pra memória: data: estima
  // pelo comprimento base64; file/content consulta o sistema. Só
  // depois o blob é lido (com o mesmo teto de 25 MB como trava final).
  const tooBig=()=>new ApiError('Arquivo maior que 25 MB (limite do servidor de teste).');
  if(uri.startsWith('data:')){
    const comma=uri.indexOf(',');
    if(comma>=0&&(uri.length-comma-1)*0.75>25_000_000) throw tooBig();
  }else if(Platform.OS!=='web'){
    try{
      const info:any=await FileSystem.getInfoAsync(uri);
      if(info?.exists&&typeof info.size==='number'&&info.size>25_000_000) throw tooBig();
    }catch(e:any){ if(e instanceof ApiError) throw e; /* sem info: o blob decide */ }
  }
  const blob=await (await fetch(uri)).blob();
  if(blob.size>25_000_000) throw tooBig();
  const res=await fetch(`${API_BASE}${ENDPOINTS.upload}`,{method:'POST',
    headers:{'Content-Type':mimeType||'application/octet-stream','X-Filename':filename,Authorization:`Bearer ${token}`},
    body:blob});
  const data:any=await res.json().catch(()=>null);
  if(!res.ok||!data?.url) throw new ApiError(data?.error||'Não foi possível enviar a mídia agora.');
  return absUrl(String(data.url))!;
}
export async function sendMessage(conversationId:string,text:string,
  opts:{mediaUrl?:string;mediaType?:'image'|'video'|'gif';replyToId?:string;
    kind?:'gif';imageUrl?:string;width?:number;height?:number}={}){
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para enviar mensagens.');
  const raw=arr(lastRawState?.conversations).find((c:any)=>String(c.id)===conversationId);
  if(!raw) throw new ApiError('Conversa não encontrada. Atualize e tente de novo.');
  const gifUrl=opts.kind==='gif'?(opts.imageUrl??opts.mediaUrl):undefined;
  const msg={id:`dm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`,
    senderId:me,text,createdAt:new Date().toISOString(),read:false,reactions:[],
    // GIF: kind+imageUrl é o contrato; mediaUrl/mediaType espelham
    // p/ cliente antigo (site/app) renderizar como imagem animada.
    ...(gifUrl?{kind:'gif',imageUrl:gifUrl,mediaUrl:gifUrl,mediaType:'gif',
      ...(opts.width&&opts.height?{width:opts.width,height:opts.height}:{})}
      :opts.mediaUrl?{mediaUrl:opts.mediaUrl,mediaType:opts.mediaType??'image'}:{}),
    ...(opts.replyToId?{replyToId:opts.replyToId}:{})};
  const changed={...raw,messages:[...arr(raw.messages),msg],updatedAt:msg.createdAt,
    lastMessage:text||(gifUrl?'GIF':opts.mediaType==='video'?'Vídeo':'Foto')};
  await syncCollections({conversations:[changed]});
  return msg;
}
/** Busca de GIFs da DM: GET /api/gifs?q=&limit=30 ->
 * {items:[{id,title,url,preview,width,height,source}]}. */
export async function fetchGifs(q='',limit=30):Promise<GifItem[]>{
  const data:any=await apiFetch(`${ENDPOINTS.gifs}?q=${encodeURIComponent(q)}&limit=${limit}`);
  return objs(data?.items).map((g:any)=>{
    const url=absUrl(str(g.url));
    return {id:String(g.id??url??''),title:str(g.title)??'',url:url??'',
      preview:absUrl(str(g.preview))??url??'',
      width:typeof g.width==='number'&&g.width>0?g.width:0,
      height:typeof g.height==='number'&&g.height>0?g.height:0,
      source:str(g.source)??''};
  }).filter(g=>g.id&&g.url);
}
function rawConversation(id:string){ const raw=arr(lastRawState?.conversations).find((c:any)=>String(c.id)===id);
  if(!raw) throw new ApiError('Conversa não encontrada. Atualize e tente de novo.'); return raw; }
/** Reagir a uma mensagem da DM (tocar de novo na mesma reação remove). */
export async function reactMessage(conversationId:string,messageId:string,emoji:string){
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para reagir.');
  const raw=rawConversation(conversationId);
  const messages=arr(raw.messages).map((m:any)=>{
    if(String(m.id)!==messageId) return m;
    const cur=arr(m.reactions).filter((r:any)=>String(r.userId)!==me);
    const had=arr(m.reactions).some((r:any)=>String(r.userId)===me&&String(r.emoji)===emoji);
    return {...m,reactions:had?cur:[...cur,{userId:me,emoji}]}; });
  await syncCollections({conversations:[{...raw,messages}]});
}
/**
 * Apagar a própria mensagem p/ os dois (API v41):
 * DELETE /api/dm/messages {conversationId,messageId} — só o
 * remetente apaga; o servidor recusa mensagem alheia.
 */
export async function deleteMessage(conversationId:string,messageId:string){
  bumpMutation(); // refresh iniciado antes nao traz a mensagem de volta
  const res:any=await apiFetch('/api/dm/messages',
    {method:'DELETE',body:JSON.stringify({conversationId,messageId})});
  noteBase(res);
  // tira do estado cru já: sync posterior não ressuscita a mensagem
  if(lastRawState) lastRawState={...lastRawState,
    conversations:arr(lastRawState.conversations).map((c:any)=>String(c.id)===conversationId
      ?{...c,messages:arr(c.messages).filter((m:any)=>String(m.id)!==messageId)}:c)};
  bumpMutation();
  return res;
}
/**
 * Fundo da DM desta conversa (só p/ mim): persiste em
 * userPreferences.dmBackgrounds[conversationId] via /api/sync,
 * com cópia no AsyncStorage como reserva local. value=null volta
 * ao padrão (null no mapa avisa o servidor p/ limpar a chave).
 */
const DM_BG_KEY='scorp.dmBackgrounds';
export async function loadLocalDmBackgrounds():Promise<Record<string,string>>{
  try{ const raw=await AsyncStorage.getItem(DM_BG_KEY);
    const v=raw?JSON.parse(raw):null;
    if(!v||typeof v!=='object') return {};
    const out:Record<string,string>={};
    for(const [k,val] of Object.entries(v)) if(typeof val==='string'&&val) out[k]=val;
    return out; }catch{ return {}; }
}
export async function saveDmBackground(conversationId:string,value:string|null){
  const local=await loadLocalDmBackgrounds();
  if(value) local[conversationId]=value; else delete local[conversationId];
  AsyncStorage.setItem(DM_BG_KEY,JSON.stringify(local)).catch(()=>{});
  if(!lastRawState) await fetchState();
  const up=(lastRawState?.userPreferences&&typeof lastRawState.userPreferences==='object')
    ?lastRawState.userPreferences:{};
  const dmBackgrounds={...(up.dmBackgrounds??{}),[conversationId]:value};
  await syncCollections({userPreferences:{...up,dmBackgrounds}});
}
/** Silenciar/dessilenciar as notificações desta conversa (só para mim). */
export async function toggleMuteConversation(conversationId:string):Promise<boolean>{
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta.');
  const raw=rawConversation(conversationId);
  const cur=ids(raw.mutedByIds); const has=cur.includes(me);
  await syncCollections({conversations:[{...raw,mutedByIds:has?cur.filter(i=>i!==me):[...cur,me]}]});
  return !has;
}
export async function startConversation(otherUserId:string):Promise<string>{
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para enviar mensagens.');
  const existing=arr(lastRawState?.conversations).find((c:any)=>{
    const parts=ids(c.participantIds); return parts.includes(me)&&parts.includes(otherUserId); });
  if(existing) return String(existing.id);
  const conv={id:`conv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`,
    participantIds:[me,otherUserId],messages:[],unreadCount:0,updatedAt:new Date().toISOString()};
  await syncCollections({conversations:[conv]});
  return conv.id;
}
export async function markConversationRead(conversationId:string){
  // nunca rejeita: é chamado de efeito/toque e erro aqui não pode fechar o app
  try{
    const me=myId(); const raw=arr(lastRawState?.conversations).find((c:any)=>String(c.id)===conversationId);
    if(!raw||!me) return;
    const changed={...raw,unreadCount:0,messages:arr(raw.messages).map((m:any)=>
      String(m.senderId)!==me?{...m,read:true}:m)};
    await syncCollections({conversations:[changed]});
  }catch{}
}
export const activatePremiumToken=(code:string)=>apiFetch(ENDPOINTS.premiumRedeem,{method:'POST',body:JSON.stringify({code})});
export const joinPremiumWaitlist=()=>apiFetch(ENDPOINTS.premiumWaitlist,{method:'POST',body:JSON.stringify({join:true})});
export const fetchInvite=()=>apiFetch(ENDPOINTS.premiumInvite);
export const activateInviteCode=(code:string)=>apiFetch(ENDPOINTS.premiumInviteActivate,{method:'POST',body:JSON.stringify({code})});
export async function getCloseFriends():Promise<string[]>{
  const r:any=await apiFetch(ENDPOINTS.closeFriends); return ids(r?.friendIds);
}
export const setCloseFriends=(friendIds:string[])=>apiFetch(ENDPOINTS.closeFriends,{method:'PUT',body:JSON.stringify({friendIds})});

/* ---- opções de post/perfil e coleções (site: três pontinhos, comunidades,
   spaces, listas, rascunhos, afiliados, criadores, LGPD, suporte) ---- */
const uid=(p:string)=>`${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`;
function rawPost(id:string){ return arr(lastRawState?.posts).find((p:any)=>String(p.id)===id); }
export async function deletePost(id:string){
  if(!rawPost(id)) throw new ApiError('Post não encontrado.');
  await syncCollections({deletedPostIds:[id],posts:arr(lastRawState.posts).filter((p:any)=>String(p.id)!==id)});
}
export async function togglePinPost(id:string):Promise<boolean>{
  const raw=rawPost(id); if(!raw) throw new ApiError('Post não encontrado.');
  const next=!raw.pinned;
  await syncCollections({posts:[{...raw,pinned:next,highlighted:next||raw.highlighted}]});
  return next;
}
export async function hidePost(id:string){ await syncCollections({hiddenPostIds:[id]}); }
/** Desfazer o ocultar (toast com Desfazer, igual ao site): servidor une
 * listas no sync, entao tirar vai pelo PUT completo, como silenciar. */
export async function unhidePost(id:string){
  const cur=ids(lastRawState?.hiddenPostIds);
  await putStatePatch({hiddenPostIds:cur.filter(i=>i!==id)});
}
/** Solicitacao de DM: aceitar/recusar (site: /api/dm/request-action). */
export async function dmRequestAction(conversationId:string,action:'accept'|'decline'){
  await apiFetch('/api/dm/request-action',{method:'POST',
    body:JSON.stringify({conversationId,action})});
}
/** Sala: apagar mensagem (minha ou admin/mod, igual ao site). */
export const deleteRoomMessage=(roomId:string,messageId:string)=>
  apiFetch(`/api/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}`,
    {method:'DELETE'});
/** Sala: fixar/desafixar mensagem (dono/admin, igual ao site). */
export const pinRoomMessage=(roomId:string,messageId:string)=>
  apiFetch(`/api/rooms/${encodeURIComponent(roomId)}/pin`,
    {method:'POST',body:JSON.stringify({messageId})});
export const unpinRoomMessage=(roomId:string,messageId?:string)=>
  apiFetch(`/api/rooms/${encodeURIComponent(roomId)}/pin`,
    {method:'DELETE',body:JSON.stringify(messageId?{messageId}:{})});
export async function reportPost(id:string,reason:string){
  await syncCollections({reports:[{id:uid('rep'),postId:id,reporterId:myId(),reason,createdAt:new Date().toISOString()}]});
}
export async function toggleMuteUser(userId:string):Promise<boolean>{
  const cur=ids(lastRawState?.mutedUserIds); const has=cur.includes(userId);
  // servidor une listas; para desfazer mandamos a coleção via state PUT completo
  const next=has?cur.filter(i=>i!==userId):[...cur,userId];
  await putStatePatch({mutedUserIds:next}); return !has;
}
export async function toggleBlockUser(userId:string):Promise<boolean>{
  const cur=ids(lastRawState?.blockedUserIds); const has=cur.includes(userId);
  const next=has?cur.filter(i=>i!==userId):[...cur,userId];
  await putStatePatch({blockedUserIds:next}); return !has;
}
async function putStatePatch(patch:Record<string,any>){
  bumpMutation();
  if(!lastRawState) await fetchState();
  const body={...lastRawState,...patch};
  const res:any=await apiFetch('/api/state',{method:'PUT',body:JSON.stringify(body)});
  if(res?.state) lastRawState={...res.state,me:lastRawState?.me,currentUserId:myId()};
  return res;
}
export const saveSettings=(patch:Record<string,any>)=>syncCollections({settings:patch});
export async function createCommunity(name:string,description='',opts:{rules?:string;privacy?:string;category?:string;banner?:string;avatar?:string}={}){
  const me=myId(); const c={id:uid('com'),name,description,ownerId:me,memberIds:[me],createdAt:new Date().toISOString(),...opts};
  await syncCollections({communities:[c]}); return c.id;
}
export async function toggleCommunity(id:string):Promise<boolean>{
  const me=myId(); const raw=arr(lastRawState?.communities).find((c:any)=>String(c.id)===id);
  if(!raw) throw new ApiError('Comunidade não encontrada.');
  const members=ids(raw.memberIds); const has=members.includes(me);
  await syncCollections({communities:[{...raw,memberIds:has?members.filter(i=>i!==me):[...members,me]}]});
  return !has;
}
export async function createSpace(title:string){
  const me=myId(); const sp={id:uid('space'),title,hostId:me,participantIds:[me],speakerIds:[me],
    participants:[{userId:me,id:me,role:'host'}],chatMessages:[],reactions:[],sharedPosts:[],
    status:'live',visibility:'public',isPrivate:false,isRecorded:true,
    createdAt:new Date().toISOString(),messages:[]};
  await syncCollections({spaces:[sp]}); return sp.id;
}
export async function joinSpace(id:string,opts:{anonymous?:boolean}={}){
  const me=myId(); const raw=arr(lastRawState?.spaces).find((c:any)=>String(c.id)===id);
  if(!raw) throw new ApiError('Space não encontrado.');
  const parts=ids(raw.participantIds);
  if(opts.anonymous){
    // Anônimo: NÃO entra em participantIds (não aparece na grade).
    // Campo anonymousParticipantIds é defensivo — se o servidor ainda
    // não o guardar, a sessão anônima vale neste aparelho.
    const anon=ids(raw.anonymousParticipantIds);
    if(me&&!anon.includes(me))
      await syncCollections({spaces:[{...raw,anonymousParticipantIds:[...anon,me],
        participantIds:parts.filter(i=>i!==me)}]});
    return;
  }
  if(!parts.includes(me)) await syncCollections({spaces:[{...raw,participantIds:[...parts,me],
    anonymousParticipantIds:ids(raw.anonymousParticipantIds).filter(i=>i!==me)}]});
}
/** Reagir no Space (coração): grava em reactions se o servidor guardar. */
export async function reactSpace(id:string,emoji='❤️'){
  const raw=rawSpace(id);
  const item={id:uid('spr'),userId:myId(),emoji,createdAt:new Date().toISOString()};
  await syncCollections({spaces:[{...raw,reactions:[...arr(raw.reactions),item]}]});
  return item;
}
export async function reportSpace(id:string,reason='Denúncia de Space pelo app'){
  await syncCollections({reports:[{id:uid('rep'),spaceId:id,reporterId:myId(),reason,
    createdAt:new Date().toISOString()}]});
}
export async function endSpace(id:string){
  const raw=arr(lastRawState?.spaces).find((c:any)=>String(c.id)===id);
  if(raw) await syncCollections({spaces:[{...raw,status:'ended',endedAt:new Date().toISOString()}]});
}
function rawSpace(id:string){ const raw=arr(lastRawState?.spaces).find((c:any)=>String(c.id)===id);
  if(!raw) throw new ApiError('Space não encontrado. Atualize e tente de novo.'); return raw; }
export async function leaveSpace(id:string){
  const me=myId(); const raw=rawSpace(id);
  await syncCollections({spaces:[{...raw,
    participantIds:ids(raw.participantIds).filter(i=>i!==me),
    speakerIds:ids(raw.speakerIds).filter(i=>i!==me),
    requestedSpeakerIds:ids(raw.requestedSpeakerIds).filter(i=>i!==me),
    anonymousParticipantIds:ids(raw.anonymousParticipantIds).filter(i=>i!==me)}]});
}
/** Pedir a palavra: entra na fila real do Space (requestedSpeakerIds no servidor). */
export async function requestToSpeak(id:string):Promise<boolean>{
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para falar no Space.');
  const raw=rawSpace(id);
  if(ids(raw.speakerIds).includes(me)) return true;
  const req=ids(raw.requestedSpeakerIds); const has=req.includes(me);
  await syncCollections({spaces:[{...raw,requestedSpeakerIds:has?req.filter(i=>i!==me):[...req,me]}]});
  return !has;
}
/** Anfitrião aprova/recusa quem pediu a palavra. */
export async function approveSpeaker(id:string,userId:string,approve=true){
  const raw=rawSpace(id);
  await syncCollections({spaces:[{...raw,
    requestedSpeakerIds:ids(raw.requestedSpeakerIds).filter(i=>i!==userId),
    speakerIds:approve?[...new Set([...ids(raw.speakerIds),userId])]:ids(raw.speakerIds)}]});
}
export async function sendSpaceMessage(id:string,text:string){
  const raw=arr(lastRawState?.spaces).find((c:any)=>String(c.id)===id);
  if(!raw) throw new ApiError('Space não encontrado.');
  const msg={id:uid('spm'),senderId:myId(),text,createdAt:new Date().toISOString()};
  await syncCollections({spaces:[{...raw,messages:[...arr(raw.messages),msg]}]});
}
/** Enviar/compartilhar um post dentro do Space (aparece na sala para todos). */
export async function sharePostToSpace(spaceId:string,postId:string){
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para enviar posts no Space.');
  const raw=rawSpace(spaceId);
  const cur=arr(raw.sharedPosts);
  if(cur.some((s:any)=>String(s.postId)===postId)) throw new ApiError('Esse post já está na sala.');
  const item={id:uid('sps'),postId,senderId:me,createdAt:new Date().toISOString()};
  await syncCollections({spaces:[{...raw,sharedPosts:[...cur,item]}]});
  return item.id;
}
/** Tirar um post compartilhado da sala (quem enviou ou o anfitrião). */
export async function removeSharedPost(spaceId:string,sharedId:string){
  const raw=rawSpace(spaceId);
  await syncCollections({spaces:[{...raw,
    sharedPosts:arr(raw.sharedPosts).filter((s:any)=>String(s.id)!==sharedId)}]});
}
export async function createList(name:string,description=''){
  const me=myId(); const l={id:uid('list'),name,description,ownerId:me,memberIds:[],pinned:false};
  await syncCollections({lists:[l]}); return l.id;
}
export async function toggleListMember(listId:string,userId:string){
  const raw=arr(lastRawState?.lists).find((c:any)=>String(c.id)===listId);
  if(!raw) throw new ApiError('Lista não encontrada.');
  const members=ids(raw.memberIds); const has=members.includes(userId);
  await syncCollections({lists:[{...raw,memberIds:has?members.filter(i=>i!==userId):[...members,userId]}]});
  return !has;
}
export async function togglePinList(listId:string){
  const raw=arr(lastRawState?.lists).find((c:any)=>String(c.id)===listId);
  if(raw) await syncCollections({lists:[{...raw,pinned:!raw.pinned}]});
}
export async function saveDraft(text:string,scheduledAt?:string){
  const d={id:uid('draft'),text,createdAt:new Date().toISOString(),...(scheduledAt?{scheduledAt}:{})};
  await syncCollections(scheduledAt?{scheduledPosts:[d]}:{drafts:[d]}); return d.id;
}
export async function deleteDraft(id:string,scheduled=false){
  // Servidor nao apaga item de colecao via sync/PUT (merge por id):
  // tumulo deleted:true e o cliente filtra. PUT do estado inteiro
  // alem de nao apagar, revertia mudancas recentes.
  const key=scheduled?'scheduledPosts':'drafts';
  await syncCollections({[key]:[{id,deleted:true}]});
}
export async function setSecondaryAccount(userId:string|null){
  const me=myId(); const raw=arr(lastRawState?.users).find((u:any)=>String(u.id)===me);
  if(!raw) throw new ApiError('Sessão não carregada.');
  await syncCollections({users:[{...raw,secondaryAccountId:userId,
    affiliatedAccountIds:userId?[userId]:[]}]});
}
export async function sendTip(toUserId:string,amount:number){
  await syncCollections({creatorTips:[{id:uid('tip'),fromUserId:myId(),toUserId,amount,
    createdAt:new Date().toISOString(),status:'registrada'}]});
}
export async function toggleCreatorSubscription(creatorId:string):Promise<boolean>{
  const me=myId(); const cur=arr(lastRawState?.creatorSubscriptions);
  const existing=cur.find((x:any)=>String(x.subscriberId)===me&&String(x.creatorId)===creatorId&&x.status!=='cancelled');
  if(existing){ await putStatePatch({creatorSubscriptions:cur.map((x:any)=>x.id===existing.id?{...x,status:'cancelled'}:x)}); return false; }
  await syncCollections({creatorSubscriptions:[{id:uid('sub'),subscriberId:me,creatorId,
    status:'active',createdAt:new Date().toISOString()}]});
  return true;
}
export async function openSupportTicket(subject:string,message:string){
  await syncCollections({supportTickets:[{id:uid('ticket'),userId:myId(),subject,message,
    status:'aberto',createdAt:new Date().toISOString()}]});
}
export async function lgpdRequest(kind:string){
  await syncCollections({lgpdRequests:[{id:uid('lgpd'),userId:myId(),kind,
    status:'protocolado',createdAt:new Date().toISOString()}]});
}
export async function setLiveStudio(patch:Record<string,any>){
  // servidor guarda liveStudio por usuario a partir do patch plano;
  // espalhar o mapa cru aqui corrompia o formato.
  await syncCollections({liveStudio:patch});
}
export const postShareUrl=(id:string)=>`https://scorpx.pages.dev/p/${id}`;

export const dislikePost=(id:string)=>toggleInPost(id,'dislike','dislikedByUserIds','dislikedByMe','dislikesCount');
/** Votar na enquete (mesmo formato do site: poll.options[].voterIds/votes). */
export async function votePoll(id:string,optionId:string){
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para votar.');
  const raw=rawPost(id); if(!raw?.poll?.options) throw new ApiError('Enquete não encontrada.');
  if(raw.poll.options.some((o:any)=>ids(o.voterIds).includes(me))) throw new ApiError('Você já votou nesta enquete.');
  const poll={...raw.poll,votedOptionId:optionId,options:raw.poll.options.map((o:any)=>{
    if(String(o.id)!==optionId) return o;
    const voterIds=[...new Set([...ids(o.voterIds),me])];
    return {...o,voterIds,votes:voterIds.length}; })};
  await syncCollections({posts:[{...raw,poll}]});
}
/** Collab só com permissão: aceitar vira coautor; recusar some do post. */
export async function respondCollab(postId:string,accept:boolean){
  const me=myId(); if(!me) throw new ApiError('Entre na sua conta para responder ao convite.');
  const raw=rawPost(postId); if(!raw) throw new ApiError('Post não encontrado.');
  if(!ids(raw.pendingCoAuthorIds).includes(me)) throw new ApiError('Este convite não está mais pendente.');
  await syncCollections({posts:[{...raw,
    pendingCoAuthorIds:ids(raw.pendingCoAuthorIds).filter(i=>i!==me),
    coAuthorIds:accept?[...new Set([...ids(raw.coAuthorIds),me])]:ids(raw.coAuthorIds),
    declinedCoAuthorIds:accept?ids(raw.declinedCoAuthorIds):[...new Set([...ids(raw.declinedCoAuthorIds),me])]}]});
}
/** Impulsionar grátis (site: boosted + freeBoostCredits no usuário). */
export async function boostPost(id:string){
  const raw=rawPost(id); if(!raw) throw new ApiError('Post não encontrado.');
  await syncCollections({posts:[{...raw,boosted:true}]});
}
/** Registrar visualização ao abrir o post (viewsCount/viewedByUserIds). */
export async function registerView(id:string){
  const me=myId(); const raw=rawPost(id); if(!raw) return;
  const viewed=ids(raw.viewedByUserIds);
  if(me&&viewed.includes(me)) return;
  const next=me?[...viewed,me]:viewed;
  await syncCollections({posts:[{...raw,viewedByUserIds:next,
    viewsCount:Math.max(num(raw.viewsCount),next.length)+(me?0:1)}]}).catch(()=>{});
}
export async function requestPayout(amount:number){
  await syncCollections({creatorPayouts:[{id:uid('payout'),userId:myId(),amount,
    status:'solicitado',createdAt:new Date().toISOString()}]});
}
export async function openAppeal(subject:string,message:string){
  await syncCollections({supportTickets:[{id:uid('appeal'),userId:myId(),kind:'apelacao',
    subject,message,status:'aberto',createdAt:new Date().toISOString()}]});
}
/** Limpar buscas recentes (site: history-clear). PUT completo porque
 * o sync une listas e nao tiraria nada. */
export async function clearRecentSearches(){
  await putStatePatch({recentSearches:[]});
}
export async function saveRecentSearch(q:string){
  // nunca rejeita: salvar busca recente é fundo, não pode fechar o app
  try{
    const cur=arr(lastRawState?.recentSearches).map(String).filter(x=>x!==q);
    await syncCollections({recentSearches:[q,...cur].slice(0,8)});
  }catch{}
}

/* ---- figurinha do perfil + grupos/canais (rooms) ---- */
export const setProfileSticker=(type:'logo'|'star'|'affiliate'|null,handle?:string)=>
  type?apiFetch('/api/profile/sticker',{method:'POST',body:JSON.stringify({type,handle})})
      :apiFetch('/api/profile/sticker',{method:'DELETE',body:'{}'});
export async function fetchRooms():Promise<any[]>{
  const r:any=await apiFetch('/api/rooms'); return Array.isArray(r?.rooms)?r.rooms:[]; }
export async function fetchRoom(id:string):Promise<any>{
  const r:any=await apiFetch(`/api/rooms/${encodeURIComponent(id)}`); return r?.room??r; }
export const createRoom=(kind:'group'|'channel',name:string,description='')=>
  apiFetch('/api/rooms',{method:'POST',body:JSON.stringify({kind,name,description})});
export const joinRoom=(id:string)=>apiFetch(`/api/rooms/${encodeURIComponent(id)}/join`,{method:'POST',body:'{}'});
export const leaveRoom=(id:string)=>apiFetch(`/api/rooms/${encodeURIComponent(id)}/leave`,{method:'POST',body:'{}'});
export const sendRoomMessage=(id:string,text:string,opts:{mediaUrl?:string;mediaType?:string}={})=>
  apiFetch(`/api/rooms/${encodeURIComponent(id)}/messages`,{method:'POST',body:JSON.stringify({text,...opts})});
/** Normaliza sala/grupo/canal (campos novos defensivos: tema, apelidos,
 * fixadas múltiplas, desaparecem, captura, convite, digitando). */
export function normalizeRoom(r:any):Room{
  r=r??{};
  const members=Array.isArray(r.memberIds)?r.memberIds.map(String)
    :Array.isArray(r.members)?r.members.map((m:any)=>String(m?.id??m)).filter(Boolean):[];
  const nick:Record<string,string>={};
  if(r.nicknames&&typeof r.nicknames==='object')
    for(const [k,v] of Object.entries(r.nicknames)) if(typeof v==='string'&&v) nick[k]=v;
  if(Array.isArray(r.members)) for(const m of r.members)
    if(m&&typeof m==='object'&&m.id&&typeof m.nickname==='string'&&m.nickname) nick[String(m.id)]=m.nickname;
  const pinned=ids(r.pinnedMessageIds??(r.pinnedMessageId?[r.pinnedMessageId]:[]));
  return { id:String(r.id??''), kind:(r.kind??r.type)==='channel'?'channel':'group',
    name:String(r.name??r.title??'Sala'), handle:str(r.handle), description:str(r.description)??'',
    avatarUrl:absUrl(str(r.avatarUrl)??str(r.avatar)), ownerId:r.ownerId?String(r.ownerId):undefined,
    memberIds:members, memberCount:typeof r.memberCount==='number'?r.memberCount:members.length,
    isMember:!!(r.isMember??r.joined), myRole:str(r.myRole)??str(r.role), verified:str(r.verified),
    pinnedMessageId:pinned[0], pinnedMessageIds:pinned,
    lastMessage:typeof r.lastMessage==='string'?r.lastMessage:str(r.lastMessage?.text),
    updatedAt:str(r.updatedAt)??str(r.lastMessageAt), unread:num(r.unread),
    adminIds:ids(r.adminIds??r.admins), nicknames:nick,
    theme:str(r.theme)??str(r.themeId), background:str(r.background)??str(r.backgroundUrl),
    disappearing:str(r.disappearing)??str(r.disappearingMessages),
    screenshotBlock:typeof r.screenshotBlock==='boolean'?r.screenshotBlock
      :(typeof r.blockScreenshots==='boolean'?r.blockScreenshots:undefined),
    mutedByIds:ids(r.mutedByIds),
    inviteLink:str(r.inviteLink), inviteCode:str(r.inviteCode),
    typingUserIds:ids(r.typingUserIds??r.typing?.userIds),
    typingAt:str(r.typingAt)??str(r.typing?.at),
    messages:Array.isArray(r.messages)?r.messages.map((m:any)=>({
      id:String(m?.id??''), text:String(m?.text??''), senderId:m?.senderId?String(m.senderId):undefined,
      mine:!!m?.mine, createdAt:str(m?.createdAt), deleted:!!m?.deleted,
      mediaUrl:absUrl(str(m?.mediaUrl)??str(m?.audioUrl)),
      mediaType:str(m?.mediaType)??(m?.audioUrl?'audio':undefined),
      durationSec:typeof m?.durationSec==='number'?m.durationSec:(typeof m?.duration==='number'?m.duration:undefined),
      waveform:Array.isArray(m?.waveform)?m.waveform.map(Number).filter((n:number)=>Number.isFinite(n)):undefined,
      reactions:Array.isArray(m?.reactions)?m.reactions:[] })).filter((m:any)=>m.id):undefined };
}
/** Ajustes do grupo (tema/apelido/desaparecem/captura/silenciar):
 * tenta o servidor; quem chama guarda cópia local se ele recusar. */
export const updateRoom=(id:string,patch:Record<string,any>)=>
  apiFetch(`/api/rooms/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify(patch)});
export const addRoomMember=(id:string,userId:string)=>
  apiFetch(`/api/rooms/${encodeURIComponent(id)}/members`,{method:'POST',body:JSON.stringify({userId})});

/* ---- anúncios (Scorp Ads): vêm do servidor por posicionamento;
   crédito decide quem publica (@italo infinito; sem crédito = 402).
   Sem anúncio ativo o servidor devolve o house Clash (ad_house_clash). */
export type AdPlacement='search';
export interface ScorpAd{
  id:string; title:string; text:string; advertiser:string;
  url:string; imageUrl?:string; placement:AdPlacement;
  cta:string; label:string; authorUsername?:string; createdAt?:string;
}
export interface AdCredit{ infinite:boolean; balance:number; canPost:boolean; username:string }
export interface AdsResponse{ ok:boolean; ads:ScorpAd[]; credit:AdCredit|null; mine:ScorpAd[] }
export interface CreateAdInput{
  title:string; text:string; advertiser:string; url:string;
  imageUrl?:string; placement:AdPlacement; cta?:string;
}
function normalizeAd(raw:any):ScorpAd{
  raw=raw??{};
  return { id:String(raw.id??''), title:str(raw.title)??'', text:str(raw.text)??'',
    advertiser:str(raw.advertiser)??'', url:str(raw.url)??'',
    imageUrl:absUrl(str(raw.imageUrl)), placement:'search',
    cta:str(raw.cta)??'Saiba mais', label:str(raw.label)??'Anúncio',
    authorUsername:str(raw.authorUsername), createdAt:str(raw.createdAt) };
}
function normalizeCredit(raw:any):AdCredit|null{
  if(!raw||typeof raw!=='object') return null;
  return { infinite:!!raw.infinite, balance:num(raw.balance),
    canPost:!!raw.canPost, username:str(raw.username)??'' };
}
export async function fetchAds(placement:AdPlacement='search'):Promise<AdsResponse>{
  const r:any=await apiFetch(`/api/ads?placement=${encodeURIComponent(placement)}`);
  return { ok:!!r?.ok, ads:objs(r?.ads).map(normalizeAd).filter(a=>a.id),
    credit:normalizeCredit(r?.credit),
    mine:objs(r?.mine).map(normalizeAd).filter(a=>a.id) };
}
/** Publicar anúncio: 201 {ok,ad,credit}; sem crédito o servidor responde
 *  402 e apiFetch lança ApiError com status 402. */
export async function createAd(input:CreateAdInput):Promise<{ok:boolean;ad:ScorpAd;credit:AdCredit|null}>{
  const r:any=await apiFetch('/api/ads',{method:'POST',body:JSON.stringify(input)});
  return { ok:!!r?.ok, ad:normalizeAd(r?.ad), credit:normalizeCredit(r?.credit) };
}
export const deleteAd=(id:string)=>
  apiFetch(`/api/ads/${encodeURIComponent(id)}`,{method:'DELETE',body:'{}'});


/** Visualizacoes reais (site 31/12): conta 1x por conta/sessao. */
export async function recordViews(ids:string[]){
  const clean=[...new Set(ids.filter(Boolean))].slice(0,50);
  if(!clean.length) return;
  try{ await apiFetch('/api/posts/views',{method:'POST',body:JSON.stringify({postIds:clean})}); }catch{}
}
/** Senha da DM (site 31/12): trava de interface, hash no servidor. */
export async function dmPasswordStatus():Promise<boolean>{
  try{ const r:any=await apiFetch(ENDPOINTS.me); return !!r?.user?.dmPasswordSet; }catch{ return false; }
}
export async function setDmPassword(password:string,accountPassword?:string){
  return apiFetch('/api/dm/password',{method:'POST',body:JSON.stringify({password,accountPassword})});
}
export async function verifyDmPassword(password:string){
  return apiFetch('/api/dm/password/verify',{method:'POST',body:JSON.stringify({password})});
}
/** Excluir conversa: some so p/ quem excluiu (API v61). */
export async function deleteConversation(conversationId:string){
  return apiFetch('/api/dm/conversations',{method:'DELETE',body:JSON.stringify({conversationId})});
}
/** Pagina extra de Curtos/feed (5.103 videos sem baixar tudo). */
export async function fetchPostsPage(kind:'shorts'|'feed',offset:number,limit=300){
  const r:any=await apiFetch(`/api/posts/page?kind=${kind}&limit=${limit}&offset=${offset}`);
  const rawPosts=objs(r?.posts??r?.items);
  const usersById=new Map(objs(lastRawState?.users).map((u:any)=>[String(u.id??''),u]));
  return { posts:rawPosts.map((x:any)=>normalizePost(x,usersById,myId(),lastRawState?.followEdges)),
    nextOffset:typeof r?.nextOffset==='number'?r.nextOffset:null,
    total:typeof r?.shortsTotal==='number'?r.shortsTotal:(typeof r?.total==='number'?r.total:null) };
}
