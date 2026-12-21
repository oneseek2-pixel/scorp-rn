/**
 * Cliente HTTP da Scørp — endpoints reais de docs/referencia-site/API.md:
 * estado global sincronizado (GET /api/state?compact=1 + /api/auth/me +
 * /api/users/directory; mutações locais + POST /api/sync / POST /api/posts).
 * Payloads ainda NÃO validados ao vivo (API fora em 2026-12-21).
 * API fora (Prisma planLimitReached, health/state 500): erro honesto + cache
 * da última leitura, nunca dado falso apresentado como real.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { emptyState, type Post, type ScorpState, type User } from './types';

// Base da API configurável por env (EXPO_PUBLIC_API_BASE) para apontar à
// hospedagem temporária de teste; sem env, produção na Vercel. Trocar a env
// exige novo build (APK/IPA) para valer no aparelho instalado.
export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE ?? 'https://scorp-social.vercel.app').replace(/\/$/, '');
export const ENDPOINTS = {
  health: '/api/health',
  state: '/api/state?compact=1',
  me: '/api/auth/me',
  directory: '/api/users/directory',
  sync: '/api/sync',
  login: '/api/auth/login',
  register: '/api/auth/register',
  logout: '/api/auth/logout',
  createPost: '/api/posts',
  premiumRedeem: '/api/premium/redeem',
  // Sem endpoint próprio no site: derivam do state/sync (ver API.md).
  messages: (_id:string)=>'/api/sync',
} as const;

const TOKEN_KEY='scorp.token'; const CACHE_KEY='scorp.cache.state.v1';
export async function getToken():Promise<string|null>{
  try{ return Platform.OS==='web' ? await AsyncStorage.getItem(TOKEN_KEY) : await SecureStore.getItemAsync(TOKEN_KEY); }catch{ return null; }
}
export async function setToken(t:string|null){
  try{
    if(Platform.OS==='web'){ t?await AsyncStorage.setItem(TOKEN_KEY,t):await AsyncStorage.removeItem(TOKEN_KEY); }
    else { t?await SecureStore.setItemAsync(TOKEN_KEY,t):await SecureStore.deleteItemAsync(TOKEN_KEY); }
  }catch{}
}
export class ApiError extends Error { status?:number; constructor(m:string,s?:number){super(m);this.status=s;} }

export async function apiFetch<T=any>(path:string, init:RequestInit={}):Promise<T>{
  const token=await getToken();
  const ctrl=new AbortController(); const timer=setTimeout(()=>ctrl.abort(),90000);
  try{
    const res=await fetch(`${API_BASE}${path}`,{...init,signal:ctrl.signal,
      headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...(init.headers??{})}});
    const text=await res.text(); let data:any=null; try{data=text?JSON.parse(text):null;}catch{data=text;}
    if(!res.ok) throw new ApiError((data&&data.error)||`A Scørp respondeu ${res.status}. Tente de novo em instantes.`,res.status);
    return data as T;
  }catch(e:any){
    if(e instanceof ApiError) throw e;
    throw new ApiError('Não foi possível falar com a Scørp agora. Verifique a conexão e tente de novo.');
  }finally{ clearTimeout(timer); }
}

/* ---- normalização tolerante do payload do site (chaves variam) ---- */
const str=(v:any)=>typeof v==='string'&&v?v:undefined;
const abs=(u?:string)=>!u?undefined:u.startsWith('http')||u.startsWith('data:')?u:`${API_BASE}${u.startsWith('/')?'':'/'}${u}`;
const num=(v:any)=>typeof v==='number'?v:Array.isArray(v)?v.length:0;
export function normalizeUser(raw:any):User{
  raw=raw??{};
  return { id:String(raw.id??raw.username??raw.handle??''), name:str(raw.name)??str(raw.displayName)??str(raw.username)??'Usuário',
    username:(str(raw.username)??str(raw.handle)??'').replace(/^@/,''),
    avatarUrl:abs(str(raw.avatarUrl)??str(raw.avatar)??str(raw.profileImage)), bannerUrl:abs(str(raw.bannerUrl)??str(raw.banner)),
    bio:str(raw.bio), followers:num(raw.followers??raw.followersCount), following:num(raw.following??raw.followingCount),
    postsCount:num(raw.postsCount), verified:raw.verified==='blue'||raw.verified==='gold'?raw.verified:raw.verified===true?true:undefined, humanReal:!!(raw.humanReal??raw.realHuman), premium:!!raw.premium||(!!raw.premiumTier&&raw.premiumTier!=='none') };
}
export function normalizePost(raw:any,usersById?:Map<string,any>):Post{
  raw=raw??{};
  const media=arr(raw.media); const firstImg=media.find((m:any)=>m&&(m.type==='image'||m.kind==='image'||!m.type));
  const firstVid=media.find((m:any)=>m&&(m.type==='video'||m.kind==='video'));
  return { id:String(raw.id??''), author:normalizeUser(raw.author??raw.user??usersById?.get(String(raw.authorId??''))??raw),
    text:str(raw.text)??str(raw.content)??'', createdAt:str(raw.createdAt)??str(raw.time),
    imageUrl:abs(str(raw.imageUrl)??str(raw.image)??str(raw.mediaUrl)??str(firstImg?.url)??str(firstImg?.src)),
    videoUrl:abs(str(raw.videoUrl)??str(firstVid?.url)??str(firstVid?.src)),
    likes:num(raw.likes??raw.likedBy??raw.likesCount), reposts:num(raw.reposts??raw.repostedBy??raw.repostsCount),
    comments:num(raw.comments??raw.replies??raw.commentsCount),
    liked:!!(raw.liked??raw.likedByMe), reposted:!!(raw.reposted??raw.repostedByMe) };
}
const arr=(v:any)=>Array.isArray(v)?v:[];
export function normalizeState(raw:any):ScorpState{
  if(!raw||typeof raw!=='object') return emptyState;
  const users=arr(raw.users); const byId=new Map(users.map((u:any)=>[String(u.id),u]));
  const meRaw=raw.me??raw.currentUser??users.find((u:any)=>String(u.id)===String(raw.currentUserId??''));
  const allPosts=arr(raw.posts??raw.feed).map((p:any)=>normalizePost(p,byId)).filter(p=>p.id&&!(p as any).replyToId);
  const followIds=new Set(arr(raw.followEdges?.[String(meRaw?.id??'')]).map(String));
  const posts=allPosts;
  return { me: meRaw?normalizeUser(meRaw):null,
    posts, followingPosts:arr(raw.followingPosts).length?arr(raw.followingPosts).map((p:any)=>normalizePost(p,byId)).filter((p:Post)=>p.id)
      :allPosts.filter(p=>followIds.has(p.author.id)),
    shorts:(arr(raw.shorts??raw.shortVideos).length?arr(raw.shorts??raw.shortVideos).map((s:any)=>({id:String(s.id??''),author:normalizeUser(s.author??s.user??byId.get(String(s.authorId??''))),caption:str(s.caption)??str(s.text),videoUrl:abs(str(s.videoUrl)??str(s.url)),posterUrl:abs(str(s.posterUrl)??str(s.thumbnail)),likes:num(s.likes??s.likedBy),comments:num(s.comments)})).filter((s:any)=>s.id&&s.videoUrl)
      :allPosts.filter(p=>p.videoUrl).map(p=>({id:p.id,author:p.author,caption:p.text,videoUrl:p.videoUrl,likes:p.likes,comments:p.comments}))),
    notifications:arr(raw.notifications).map((n:any)=>({id:String(n.id??''),text:str(n.text)??str(n.message)??'',createdAt:str(n.createdAt),actor:n.actor?normalizeUser(n.actor):undefined,read:!!n.read})).filter((n:any)=>n.id),
    conversations:arr(raw.conversations??raw.chats).map((c:any)=>{const otherId=arr(c.participantIds??c.userIds).map(String).find((i:string)=>i!==String(meRaw?.id??''));const msgs=arr(c.messages);return{id:String(c.id??''),user:normalizeUser(c.user??c.with??byId.get(otherId??'')),lastMessage:str(c.lastMessage)??str(msgs[msgs.length-1]?.text),updatedAt:str(c.updatedAt),unread:num(c.unread)};}).filter((c:any)=>c.id),
    suggestedUsers:users.map(normalizeUser).filter((u:User)=>u.username&&u.id!==String(meRaw?.id??'')) };
}

export async function loadCachedState():Promise<ScorpState|null>{
  try{ const raw=await AsyncStorage.getItem(CACHE_KEY); return raw?normalizeState(JSON.parse(raw)):null; }catch{ return null; }
}
let lastRawState:any=null;
export async function fetchState():Promise<ScorpState>{
  const raw:any=await apiFetch(ENDPOINTS.state);
  const stateObj=raw?.state??raw;
  // auth/me e directory em paralelo, sem derrubar o feed se falharem
  const [meRes,dirRes]=await Promise.allSettled([apiFetch<any>(ENDPOINTS.me),apiFetch<any>(ENDPOINTS.directory)]);
  if(meRes.status==='fulfilled'&&meRes.value?.user) stateObj.me=meRes.value.user;
  if(dirRes.status==='fulfilled'&&Array.isArray(dirRes.value?.users)&&!arr(stateObj.users).length) stateObj.users=dirRes.value.users;
  lastRawState=stateObj;
  AsyncStorage.setItem(CACHE_KEY,JSON.stringify(stateObj)).catch(()=>{});
  return normalizeState(stateObj);
}
/** Mutação no modelo do site: altera a coleção local e sincroniza via POST /api/sync. */
async function syncCollections(patch:Record<string,any>){
  if(!lastRawState) throw new ApiError('Sessão ainda não carregada. Entre e tente de novo.');
  const body={actorUserId:lastRawState.me?.id??lastRawState.currentUserId??'',...patch};
  const res:any=await apiFetch(ENDPOINTS.sync,{method:'POST',body:JSON.stringify(body)});
  if(res?.state){ lastRawState=res.state; AsyncStorage.setItem(CACHE_KEY,JSON.stringify(res.state)).catch(()=>{}); }
  return res;
}
export async function login(identifier:string,password:string){
  const data:any=await apiFetch(ENDPOINTS.login,{method:'POST',body:JSON.stringify({identifier,email:identifier,username:identifier,password})});
  const token=data?.token??data?.sessionToken; if(token) await setToken(String(token)); return data;
}
export async function register(name:string,username:string,email:string,password:string){
  const data:any=await apiFetch(ENDPOINTS.register,{method:'POST',body:JSON.stringify({name,username,email,password})});
  const token=data?.token??data?.sessionToken; if(token) await setToken(String(token)); return data;
}
function toggleInPost(id:string,field:string,meField:string){
  const posts=arr(lastRawState?.posts).map((p:any)=>{
    if(String(p.id)!==id) return p;
    const meId=String(lastRawState?.me?.id??lastRawState?.currentUserId??'');
    const list=arr(p[field]).map(String); const has=list.includes(meId)||!!p[meField];
    return {...p,[field]:has?list.filter(i=>i!==meId):[...list,meId],[meField]:!has};
  });
  return syncCollections({posts});
}
export const likePost=(id:string)=>toggleInPost(id,'likedBy','likedByMe');
export const repostPost=(id:string)=>toggleInPost(id,'repostedBy','repostedByMe');
export async function createPost(text:string){
  const meId=String(lastRawState?.me?.id??lastRawState?.currentUserId??'');
  if(!meId) throw new ApiError('Entre na sua conta para publicar.');
  const post={id:`p-${Date.now()}`,authorId:meId,text,createdAt:new Date().toISOString(),media:[]};
  return apiFetch(ENDPOINTS.createPost,{method:'POST',body:JSON.stringify({posts:[post]})});
}
export const activatePremiumToken=(code:string)=>apiFetch(ENDPOINTS.premiumRedeem,{method:'POST',body:JSON.stringify({code})});
