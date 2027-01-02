import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BarChart3, Bookmark, Copy, EyeOff, Flag, Heart, ImageDown, Link2, MessageCircle, MoreHorizontal, Pin, Play, Quote, Repeat2, Rocket, Share as ShareIcon, ThumbsDown, Trash2, UserMinus, UserPlus, Users, VolumeX } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { bookmarkPost, isEmptyPost, boostPost, deletePost, dislikePost, hidePost, unhidePost, likePost, postShareUrl, reportPost, repostPost, toggleBlockUser, toggleFollow, toggleMuteUser, togglePinPost, votePoll } from '@/api/client';
import type { Post } from '@/api/types';
import { HEART_PINK, numericText, spacing, useTheme } from '@/theme';
import { parseScorpSpaceLink, parseScorpVideoLink, stripScorpSpaceLink, stripScorpVideoLink } from '@/api/scorpLink';
import { SpaceCard } from './SpaceCard';
import { OriginalVideoChip } from './OriginalVideo';
import { LikeHeartIcon, useLikePop } from './LikeHeart';
import { Avatar, ConfirmSheet, GlassSheetSurface, SealSheet, Seals, useModalMounted, sealKind, ModalBackdrop } from './ui';
import { ShareSheet } from './ShareSheet';
import { safePush as navPush, safePushAfterClose } from '@/state/nav';
import { FeedVideo } from './FeedVideo';
import { MediaFullscreen } from './MediaFullscreen';
import { ArticleCard, isArticle } from './ArticleCard';
import { useAppState } from '@/state/AppState';
import { showToast } from './Toast';
import { addToFolder, loadFolders, type Folders } from '@/state/folders';
import { recordInterest } from '@/state/interests';

function timeAgo(iso?:string){
  if(!iso) return ''; const t=Date.parse(iso); if(Number.isNaN(t)) return iso;
  const s=Math.max(1,Math.floor((Date.now()-t)/1000));
  if(s<60) return `${s}s`; if(s<3600) return `${Math.floor(s/60)}min`;
  if(s<86400) return `${Math.floor(s/3600)}h`; return `${Math.floor(s/86400)}d`;
}
/** Link de vídeo no texto (YouTube, Vimeo, TikTok, arquivo direto…). */
function videoLinkOf(text:string):{url:string;origin:string;direct:boolean}|null{
  const m=text.match(/https?:\/\/[^\s]+/i); if(!m) return null;
  const url=m[0].replace(/[).,!?]+$/,'');
  const host=url.replace(/^https?:\/\//i,'').split('/')[0].toLowerCase();
  if(/\.(mp4|mov|webm)(\?|$)/i.test(url)) return {url,origin:'Vídeo',direct:true};
  if(host.includes('youtube.')||host==='youtu.be') return {url,origin:'YouTube',direct:false};
  if(host.includes('vimeo.')) return {url,origin:'Vimeo',direct:false};
  if(host.includes('tiktok.')) return {url,origin:'TikTok',direct:false};
  if(host.includes('instagram.')&&/\/(reel|tv)\//.test(url)) return {url,origin:'Instagram',direct:false};
  if((host==='x.com'||host.includes('twitter.'))&&url.includes('/video/')) return {url,origin:'X',direct:false};
  if(host.includes('twitch.')) return {url,origin:'Twitch',direct:false};
  return null;
}
const fmt=(n:number)=>{ const v=typeof n==='number'&&Number.isFinite(n)?n:0;
  return v>=1000?`${(v/1000).toFixed(1).replace('.',',')} mil`:String(v||''); };
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0;
const safePush=(href:any)=>{ if(typeof href==='string') navPush(href); else try{ router.push(href); }catch{} };
const safeShare=(message:string)=>{ try{ Share.share({message}).catch(()=>{}); }catch{} };
/** Folha opaca dos botões do post (vídeo 29/12):
 * sem contorno/linha branca ao redor, cor do tema, fecha por toque fora / voltar.
 * Um modal por vez: estado único `modal` no PostCard. */
function GlassSheet({visible,onClose,children}:
  {visible:boolean;onClose:()=>void;children:React.ReactNode}){
  const {theme}=useTheme(); const insets=useSafeAreaInsets();
  const y=useSharedValue(240);
  React.useEffect(()=>{ if(visible){ y.value=240;
    y.value=withSpring(0,{damping:30,stiffness:340,mass:0.85}); setTimeout(()=>{try{y.value=0;}catch{}},220); } },[visible,y]);
  const anim=useAnimatedStyle(()=>({transform:[{translateY:y.value}]}));
  const close=()=>{ try{ onClose(); }catch{} };
  const mounted=useModalMounted(visible); if(!mounted) return null;
  return <Modal visible={visible} transparent animationType="fade"
      onRequestClose={close} statusBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'}
      style={{flex:1,justifyContent:'flex-end'}}>
      <ModalBackdrop/><Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,
          backgroundColor:theme.overlay}}
        onPress={close} accessibilityLabel="Fechar"/>
      <Animated.View style={[{maxHeight:'78%',zIndex:999,elevation:0,shadowOpacity:0,borderWidth:0,marginHorizontal:8,
        marginBottom:insets.bottom+8,borderRadius:24,overflow:'hidden',backgroundColor:theme.modal},anim]}>
        <GlassSheetSurface
          style={{backgroundColor:theme.modal,paddingTop:12}}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={{paddingHorizontal:16,paddingBottom:16,paddingTop:8}}>
            {children}
          </ScrollView>
        </GlassSheetSurface>
      </Animated.View>
    </KeyboardAvoidingView></Modal>;
}

/**
 * Post igual ao site: avatar, nome, @, tempo, texto, mídia, ações.
 * Deslizar p/ curtir (direita) / repostar (esquerda) só no app,
 * configurável em Configurações, com caixinha atrás mostrando o ícone.
 */
export const PostCard = React.memo(function PostCard({post,onActionError,feed=false,detail=false,previewActive,hideCategoryAuthor=false}:{post:Post;onActionError?:(m:string)=>void;feed?:boolean;detail?:boolean;previewActive?:boolean;hideCategoryAuthor?:boolean}){
  const {theme,swipeGestures,hideFeedMetrics}=useTheme(); const {state,refresh}=useAppState();
  // Um modal por vez: menu/compartilhar/repostar/confirmação são o
  // mesmo estado; a foto cheia nunca abre junto com uma folha.
  const [modal,setModal]=useState<null|'menu'|'repost'|'confirm'|'folders'>(null);
  const [folders,setFolders]=useState<Folders>({}); const [folderName,setFolderName]=useState(''); const [shareOpen,setShareOpen]=useState(false); const [unfollowOpen,setUnfollowOpen]=useState(false);
  const [lightbox,setLightbox]=useState<string|null>(null); const [sealOpen,setSealOpen]=useState(false);
  const openModal=(m:'menu'|'repost'|'confirm'|'folders')=>{ setLightbox(null); setShareOpen(false); setModal(m); };
  const [voted,setVoted]=useState<string|undefined>(post.poll?.votedOptionId);
  const [confirm,setConfirm]=useState<null|{title:string;body:string;label:string;fn:()=>Promise<string>}>(null); const isMine=!!state.me&&!!post?.author?.id&&post.author.id===state.me.id;
  const followingAuthor=!!state.me&&!!post?.author?.id&&(state.followEdges?.[state.me.id]??[]).includes(post.author.id);
  const showMetrics=!(feed&&hideFeedMetrics); // so o feed esconde; post aberto/perfil/busca mostram tudo
  // Conteudo de categoria no feed: SO o conteudo, sem foto/@/nome
  // (conta real normal; no detalhe o credito da fonte aparece).
  const isCategory=!!post?.categoryFeed;
  const hideAuthor=isCategory&&(feed||hideCategoryAuthor||detail); // detalhe igual ao site: sem identidade, credito da fonte abaixo
  const [liked,setLiked]=useState(!!post?.liked); const [likes,setLikes]=useState(num(post?.likes));
  const [reposted,setReposted]=useState(!!post?.reposted); const [reposts,setReposts]=useState(num(post?.reposts));
  const [saved,setSaved]=useState(!!post?.bookmarked);
  const [brokenMedia,setBrokenMedia]=useState<Set<string>>(new Set());
  const busyRef=React.useRef<Set<string>>(new Set());
  // Like/repost/salvar acompanham o servidor quando o estado atualiza
  // (antes nasciam uma vez e congelavam/dessincronizavam entre telas).
  React.useEffect(()=>{ if(!busyRef.current.has('like')){ setLiked(!!post?.liked); setLikes(num(post?.likes)); } },[post?.liked,post?.likes]);
  React.useEffect(()=>{ if(!busyRef.current.has('repost')){ setReposted(!!post?.reposted); setReposts(num(post?.reposts)); } },[post?.reposted,post?.reposts]);
  React.useEffect(()=>{ if(!busyRef.current.has('save')) setSaved(!!post?.bookmarked); },[post?.bookmarked]);
  const x=useSharedValue(0);
  const {style:heartAnim,pop:popHeart,node:likeBurst}=useLikePop(); // pop/spring rosa ao curtir
  const notify=(m:string)=>{ try{ if(onActionError) onActionError(m); else showToast(m); }catch{} };
  const openFolders=()=>{ loadFolders().then(setFolders).catch(()=>{}); openModal('folders'); };
  const safeRefresh=()=>{ try{ refresh(true).catch(()=>{}); }catch{} };
  const once=async(key:string,fn:()=>Promise<void>)=>{
    if(busyRef.current.has(key)) return; busyRef.current.add(key);
    try{ await fn(); }catch{}finally{ busyRef.current.delete(key); } };
  const doLike=()=>once('like',async()=>{ if(!post?.id) return; const next=!liked;
    recordInterest(post,next?1:-1);
    popHeart(next);
    setLiked(next); setLikes(v=>Math.max(0,v+(next?1:-1)));
    try{ await likePost(post.id); }catch(e:any){ setLiked(!next); setLikes(v=>Math.max(0,v+(next?-1:1))); notify(typeof e?.message==='string'?e.message:'Não foi possível curtir agora.'); } });
  const doRepost=()=>once('repost',async()=>{ if(!post?.id) return;
    const next=!reposted; recordInterest(post,next?2:-1); setReposted(next); setReposts(v=>Math.max(0,v+(next?1:-1)));
    try{ await repostPost(post.id); }catch(e:any){ setReposted(!next); setReposts(v=>Math.max(0,v+(next?-1:1))); notify(typeof e?.message==='string'?e.message:'Não foi possível repostar agora.'); } });
  const pan=Gesture.Pan().enabled(swipeGestures).activeOffsetX([-64,64]).failOffsetY([-16,16])
    .onUpdate(e=>{ x.value=Math.max(-96,Math.min(96,e.translationX)); })
    // eslint-disable-next-line react-hooks/refs -- handlers do gesto, não render
    .onEnd(e=>{ if(e.translationX>72) runOnJS(doLike)(); else if(e.translationX<-72) runOnJS(doRepost)(); x.value=withSpring(0); });
  const cardAnim=useAnimatedStyle(()=>({transform:[{translateX:x.value}]}));
  const likeBox=useAnimatedStyle(()=>({opacity:x.value>8?Math.min(1,x.value/56):0}));
  const repostBox=useAnimatedStyle(()=>({opacity:x.value<-8?Math.min(1,-x.value/56):0}));
  const doSave=()=>once('save',async()=>{ if(!post?.id) return; const next=!saved; recordInterest(post,next?2:-1); setSaved(next);
    try{ await bookmarkPost(post.id);
      if(next) showToast('Adicionado aos itens salvos',
        {label:'Adicionar à pasta',onAction:openFolders});
      else showToast('Removido dos salvos');
    }catch(e:any){ setSaved(!next); notify(typeof e?.message==='string'?e.message:'Não foi possível salvar agora.'); } });
  const videoAspect=(pp?:Post|null)=>{ const m=(pp?.media??[]).find(x=>x?.type==='video'&&x.width&&x.height);
    return m?.width&&m?.height?m.width/m.height:undefined; };
  const scorpLink=parseScorpVideoLink(post?.text??'');
  const originalId=post?.originalPostId??scorpLink?.id;
  const original=originalId&&originalId!==post?.id
    ?(state.allPosts??[]).find(x=>x?.id===originalId&&x?.videoUrl):undefined;
  const openPost=()=>{ if(post?.id){ recordInterest(post,0.3); safePush(`/post/${encodeURIComponent(post.id)}`); } };
  const openProfile=()=>{ if(!hideAuthor&&post?.author?.username) safePush(`/perfil/${encodeURIComponent(post.author.username)}`); };
  // Largura fixa reservada por contador e altura fixa da barra: curtir,
  // repostar etc. nunca empurram os vizinhos nem fazem o post subir/descer.
  const action=(icon:React.ReactNode,count:number|null,onPress:()=>void,label:string,fixed=false)=>(
    <Pressable onPress={()=>{ try{ onPress(); }catch{} }} hitSlop={6} accessibilityLabel={label}
      style={{flexDirection:'row',alignItems:'center',gap:4,height:38,
        ...(fixed?{width:40,justifyContent:'flex-end'}:{flex:1})}}>
      <View style={{width:20,height:22,alignItems:'center',justifyContent:'center'}}>{icon}</View>
      {count!==null?<Text numberOfLines={1}
        style={{color:theme.muted,fontSize:13,width:32,...numericText}}>{fmt(count)}</Text>:null}
    </Pressable>);
  if(isEmptyPost(post)) return null; // post vazio fora, sem buraco na lista
  return <View style={{backgroundColor:theme.bg,borderBottomWidth:1,borderBottomColor:theme.border}}>
    <Animated.View pointerEvents="none" style={[{position:'absolute',left:spacing.lg,top:'42%',backgroundColor:theme.surfaceMuted,borderRadius:14,padding:12},likeBox]}>
      <Heart size={22} color={HEART_PINK} fill={HEART_PINK}/></Animated.View>
    <Animated.View pointerEvents="none" style={[{position:'absolute',right:spacing.lg,top:'42%',backgroundColor:theme.surfaceMuted,borderRadius:14,padding:12},repostBox]}>
      <Repeat2 size={22} color={theme.text}/></Animated.View>
    <GestureDetector gesture={pan}>
      <Animated.View style={[{flexDirection:'row',gap:12,paddingHorizontal:16,paddingVertical:12,backgroundColor:theme.bg},cardAnim]}>
        {!hideAuthor?<Avatar user={post.author??null} size={40} onPress={openProfile}/>:null}
        <View style={{flex:1,gap:4}}>
          <View style={{flexDirection:'row',alignItems:'center'}}>
            {hideAuthor?<View style={{flex:1}}/>:
            <Pressable onPress={openProfile} style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:4}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:15,flexShrink:1}}>{post.author?.name??'Scorp'}</Text>
              {post.author&&sealKind(post.author)?<Pressable hitSlop={8} accessibilityLabel="Sobre o selo desta conta" onPress={()=>setSealOpen(true)}><Seals user={post.author}/></Pressable>:null}
              <Text numberOfLines={1} style={{color:theme.muted,fontSize:15,flexShrink:1}}>@{post.author?.username??''}{post.createdAt?` · ${timeAgo(post.createdAt)}`:''}</Text>
              {post.pinned?<Text style={{color:theme.muted,fontSize:13,fontWeight:'600'}}>· Fixado</Text>:null}
            </Pressable>}
            <Pressable onPress={()=>openModal('menu')} hitSlop={10} accessibilityLabel="Opções do post"
              style={{width:28,height:28,alignItems:'center',justifyContent:'center'}}>
              <MoreHorizontal size={20} color={theme.muted}/></Pressable>
          </View>
          {!hideAuthor&&(post.boosted||post.visibility==='close_friends'||post.isArticle||post.communityId||post.location)?
            <Text style={{color:theme.muted,fontSize:12.5,fontWeight:'600'}}>
              {[post.boosted?'Impulsionado':null,post.visibility==='close_friends'?'Amigos próximos':null,
                post.isArticle?'Artigo':null,
                post.communityId?(state.communities??[]).find(c=>c?.id===post.communityId)?.name:null,
                post.location].filter(Boolean).join(' · ')}</Text>:null}
          {/* collab: nome só depois que o outro usuário aceita (permissão) */}
          {!hideAuthor&&(post.coAuthorIds??[]).length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'}}>
            <Users size={14} color={theme.muted}/>
            <Text style={{color:theme.muted,fontSize:13}}>com </Text>
            {(post.coAuthorIds??[]).map(id=>{ const u=(state.users??[]).find(x=>x?.id===id); if(!u?.username) return null;
              return <Pressable key={id} onPress={()=>safePush(`/perfil/${encodeURIComponent(u.username)}`)}>
                <Text style={{color:theme.text,fontWeight:'700',fontSize:13}}>@{u.username}</Text></Pressable>; })}
          </View>:null}
          {isMine&&(post.pendingCoAuthorIds??[]).length?<Text style={{color:theme.muted,fontSize:12.5}}>
            Convite de collab aguardando permissão de {(post.pendingCoAuthorIds??[])
              .map(id=>{ const u=(state.users??[]).find(x=>x?.id===id); return u?.username?`@${u.username}`:'usuário'; }).join(', ')}.
          </Text>:null}
          {!!state.me&&(post.pendingCoAuthorIds??[]).includes(state.me.id)?
            <Text style={{color:theme.muted,fontSize:12.5,fontWeight:'700'}}>
              Você foi convidado para este collab — responda em Notificações.</Text>:null}
          {isArticle(post)?<View style={{marginTop:10}}><ArticleCard post={post} hideAuthor={hideAuthor}/></View>:null}
          {!isArticle(post)?<>{(()=>{ const vl=!post.videoUrl?videoLinkOf(post.text??''):null;
            const spaceLink=parseScorpSpaceLink(post.text??'');
            const baseText=stripScorpSpaceLink((original||post.originalPostId)?stripScorpVideoLink(post.text??''):(post.text??''));
            const shownText=vl?baseText.replace(vl.url,'').replace(/\n{3,}/g,'\n\n').trim():baseText;
            return <>
          {shownText&&shownText.includes('```')?<View style={{gap:8}}>{shownText.split('```').map((seg,i)=>
            i%2===1
              ?<View key={i} style={{backgroundColor:theme.surface,borderRadius:12,padding:14}}>
                <Text style={{color:theme.text,fontSize:13.5,lineHeight:19,fontFamily:'monospace'}}>
                  {seg.replace(/^\n|\n$/g,'')}</Text></View>
              :seg.trim()?<Text key={i} style={{color:theme.text,fontSize:15,lineHeight:20}} onPress={openPost}>{seg.trim()}</Text>:null)}
          </View>:null}
          {shownText&&!shownText.includes('```')?<Text style={{color:theme.text,fontSize:15,lineHeight:20}} onPress={openPost}>
            {shownText.split(/(Parceria paga|#[\p{L}0-9_]+|@[A-Za-z0-9_]+)/gu).map((part,i)=>part==='Parceria paga'
              ?<Text key={i} style={{fontWeight:'900'}}>{part}</Text>
              :part.startsWith('@')
              ?<Text key={i} style={{color:theme.accent,fontWeight:'700'}}
                  onPress={()=>safePush(`/perfil/${encodeURIComponent(part.slice(1))}`)}>{part}</Text>
              :part.startsWith('#')
              ?<Text key={i} style={{color:theme.accent,fontWeight:'700'}}
                  onPress={()=>safePush(`/hashtag/${encodeURIComponent(part.slice(1))}`)}>{part}</Text>
              :<Text key={i}>{part}</Text>)}</Text>:null}
          {vl?(vl.direct
            ?<FeedVideo url={vl.url} inline/>
            :<Pressable onPress={()=>{ if(/^https?:\/\//i.test(vl.url)){ try{ Linking.openURL(vl.url).catch(()=>{}); }catch{} } }}
                accessibilityLabel={`Vídeo no ${vl.origin}`}
                style={{flexDirection:'row',alignItems:'center',gap:12,marginTop:10,
                  backgroundColor:theme.surface,borderRadius:16,padding:12}}>
                <View style={{width:44,height:44,borderRadius:999,backgroundColor:theme.button,
                  alignItems:'center',justifyContent:'center'}}>
                  <Play size={19} color={theme.buttonText} fill={theme.buttonText}/></View>
                <View style={{flex:1,minWidth:0,gap:2}}>
                  <Text style={{color:theme.text,fontWeight:'600',fontSize:14.5}}>Vídeo · {vl.origin}</Text>
                  <Text numberOfLines={1} style={{color:theme.muted,fontSize:12.5}}>{vl.url}</Text>
                </View>
              </Pressable>):null}
            {spaceLink?(()=>{ const sp=(state.spaces??[]).find(x=>x?.id===spaceLink.id);
              return sp?<SpaceCard space={sp} host={(state.users??[]).find(u=>u.id===sp.hostId)}
                  onPress={()=>safePush(`/space/${encodeURIComponent(sp.id)}`)}/>
                :<Pressable onPress={()=>safePush(`/space/${encodeURIComponent(spaceLink.id)}`)}
                    style={{backgroundColor:theme.surface,borderRadius:16,padding:16,marginTop:10,gap:4}}>
                    <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Space</Text>
                    <Text style={{color:theme.muted}}>Toque para abrir este Space.</Text>
                  </Pressable>; })():null}
            </>; })()}</>:null}
          {!isArticle(post)&&!post.videoUrl&&(post.media??[]).filter(m=>m?.type==='image'&&!!m.url).length?
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:4,marginTop:10,borderRadius:16,overflow:'hidden'}}>
              {(post.media??[]).filter(m=>m?.type==='image'&&!!m.url&&!brokenMedia.has(m.url)).slice(0,4).map(m=>(
                <Pressable key={m.url} onPress={()=>{ if(!modal) setLightbox(m.url); }}
                  style={{flexGrow:1,flexBasis:(post.media??[]).filter(x=>x?.type==='image'&&!!x.url).length>1?'48%':'100%'}}>
                  <Image source={{uri:m.url}} onError={()=>setBrokenMedia(s=>new Set(s).add(m.url))} style={{width:'100%',aspectRatio:(post.media??[]).filter(x=>x?.type==='image'&&!!x.url).length>1?1:16/10,backgroundColor:theme.surface}} contentFit="cover"/>
                </Pressable>))}
            </View>:null}
          {!isArticle(post)&&post.videoUrl?<FeedVideo url={post.videoUrl} poster={post.posterUrl??post.imageUrl} postId={post.id} autoMount={detail} active={previewActive} naturalAspect={videoAspect(post)}/>:null}
          {!isArticle(post)&&!post.videoUrl&&original?.videoUrl
            ?<FeedVideo url={original.videoUrl} poster={original.posterUrl??original.imageUrl} postId={original.id} autoMount={detail} active={previewActive} naturalAspect={videoAspect(original)}/>:null}
                    {post.poll?<View style={{gap:8,marginTop:12}}>
            {(post.poll.options??[]).map(o=>{ const total=(post.poll!.options??[]).reduce((a,x)=>a+num(x?.votes),0);
              const pct=total?Math.round(num(o.votes)/total*100):0; const mine=voted===o.id;
              return <Pressable key={o.id} disabled={!!voted} onPress={()=>once('poll',async()=>{
                  if(!post?.id||!o?.id) return;
                  setVoted(o.id);
                  try{ await votePoll(post.id,o.id); safeRefresh(); }
                  catch(e:any){ setVoted(undefined); notify(typeof e?.message==='string'?e.message:'Não foi possível votar.'); } })}
                style={{backgroundColor:theme.surface,borderRadius:999,minHeight:38,paddingHorizontal:16,justifyContent:'center',overflow:'hidden'}}>
                {voted?<View style={{position:'absolute',left:0,top:0,bottom:0,width:`${pct}%`,backgroundColor:theme.surfaceMuted}}/>:null}
                <View style={{flexDirection:'row',justifyContent:'space-between'}}>
                  <Text style={{color:theme.text,fontSize:15,fontWeight:mine?'800':'700'}}>{o.text}</Text>
                  {voted?<Text style={{color:theme.text,fontSize:15,fontWeight:'700',...numericText}}>{pct}%</Text>:null}
                </View></Pressable>; })}
            <Text style={{color:theme.muted,fontSize:15}}><Text style={numericText}>{(post.poll.options??[]).reduce((a,x)=>a+num(x?.votes),0)}</Text> votos</Text>
          </View>:null}
          {post.quotePostId?(()=>{ const q=(state.allPosts??[]).find(x=>x?.id===post.quotePostId);
            if(!q) return <View style={{backgroundColor:theme.surface,borderRadius:16,padding:16,marginTop:12}}>
              <Text style={{color:theme.muted}}>Post citado não está mais disponível.</Text></View>;
            return <Pressable onPress={()=>safePush(`/post/${encodeURIComponent(q.id)}`)}
              style={{backgroundColor:theme.surface,borderRadius:16,padding:12,marginTop:12,gap:4}}>
              {!hideAuthor&&!q.categoryFeed?<View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
                <Avatar user={q.author??null} size={24}/>
                <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:14,flexShrink:1}}>{q.author?.name??'Scorp'}</Text>
                {q.author?<Seals user={q.author}/>:null}
                <Text numberOfLines={1} style={{color:theme.muted,fontSize:13,flexShrink:1}}>@{q.author?.username??''}</Text></View>:null}
              {q.text?<Text style={{color:theme.text,fontSize:15,lineHeight:20}} numberOfLines={4}>{q.text}</Text>:null}
              {q.videoUrl?<FeedVideo url={q.videoUrl} poster={q.posterUrl??q.imageUrl} postId={q.id} active={previewActive} naturalAspect={videoAspect(q)}/>
                :q.imageUrl?<Pressable onPress={()=>{ if(!modal) setLightbox(q.imageUrl??null); }}><Image source={{uri:q.imageUrl}} style={{width:'100%',aspectRatio:16/9,borderRadius:12,backgroundColor:theme.surface}} contentFit="cover"/></Pressable>:null}
            </Pressable>; })():null}
          {showMetrics?<View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',height:38,marginTop:2}}>
            {/* Vídeo: botões embaixo na ordem curtir, comentar, repostar, compartilhar (salvar por último). */}
            {post.videoUrl?<>
              {/* eslint-disable-next-line react-hooks/refs -- handler de toque, não render */}
              {action(<View><Animated.View style={heartAnim}><LikeHeartIcon liked={liked} size={18} idleColor={theme.muted}/></Animated.View>{likeBurst}</View>,likes,doLike,liked?'Descurtir':'Curtir')}
              {action(<MessageCircle size={18} color={theme.muted}/>,num(post.comments),openPost,'Comentar')}
              {action(<Repeat2 size={20} color={reposted?theme.text:theme.muted}/>,reposts,()=>openModal('repost'),'Repostar')}
              {action(<BarChart3 size={18} color={theme.muted}/>,num(post.views),openPost,'Visualizações')}
              {action(<ShareIcon size={18} color={theme.muted}/>,null,()=>{ setLightbox(null); setModal(null); setShareOpen(true); },'Compartilhar',true)}
              {/* eslint-disable-next-line react-hooks/refs -- handler de toque, não render */}
              {action(<Bookmark size={18} color={saved?theme.text:theme.muted} fill={saved?theme.text:'transparent'}/>,null,doSave,saved?'Remover dos salvos':'Salvar',true)}
            </>:<>
              {action(<MessageCircle size={18} color={theme.muted}/>,num(post.comments),openPost,'Comentar')}
              {action(<Repeat2 size={20} color={reposted?theme.text:theme.muted}/>,reposts,()=>openModal('repost'),'Repostar')}
              {/* eslint-disable-next-line react-hooks/refs -- handler de toque, não render */}
              {action(<View><Animated.View style={heartAnim}><LikeHeartIcon liked={liked} size={18} idleColor={theme.muted}/></Animated.View>{likeBurst}</View>,likes,doLike,liked?'Descurtir':'Curtir')}
              {/* eslint-disable-next-line react-hooks/refs -- handler de toque, não render */}
              {action(<BarChart3 size={18} color={theme.muted}/>,num(post.views),openPost,'Visualizações')}
              {action(<Bookmark size={18} color={saved?theme.text:theme.muted} fill={saved?theme.text:'transparent'}/>,null,doSave,saved?'Remover dos salvos':'Salvar',true)}
              {action(<ShareIcon size={18} color={theme.muted}/>,null,()=>{ setLightbox(null); setModal(null); setShareOpen(true); },'Compartilhar',true)}
            </>}
          </View>:null}
          {/* Credito da fonte: so no detalhe do post de categoria,
              nunca no feed (la e so o conteudo). */}
          {isCategory&&detail&&(post.sourceCredit||post.sourceName||post.sourceUrl||post.category)?
            <Text style={{color:theme.muted,fontSize:13,lineHeight:18,paddingTop:6}}>
              {[post.category?`Categoria: ${post.category}`:null,
                post.sourceCredit??(post.sourceName?`Fonte: ${post.sourceName}`:null),
                post.sourceUrl].filter(Boolean).join(' · ')}
            </Text>:null}
          {/* Sem rodapé/marca fixa no post (Ítalo 29/12): logo+domínio+selo
              só no card de salvar/compartilhar (PostShareCard). */}
        </View>
      </Animated.View>
    </GestureDetector>
    {/* Um modal por vez: menu/compartilhar/repostar/confirmação
        trocam o conteúdo da mesma folha de vidro transparente. */}
    <GlassSheet visible={!!modal} onClose={()=>{ setModal(null); setConfirm(null); }}>
      {modal==='menu'?<View style={{gap:4}}>
        {opt(<MessageCircle size={21} color={theme.text}/>,'Abrir post e respostas',async()=>{
          if(post?.id) safePushAfterClose(`/post/${encodeURIComponent(post.id)}`); return ''; })}
        {opt(<ShareIcon size={21} color={theme.text}/>,'Compartilhar',async()=>{
          if(post?.id) safeShare(postShareUrl(post.id)); return ''; })}
        {/* eslint-disable-next-line react-hooks/refs -- handler de toque, não render */}
        {opt(<Bookmark size={21} color={theme.text}/>,saved?'Remover dos salvos':'Salvar',async()=>{ await doSave(); return ''; })}
        {saved?opt(<Bookmark size={21} color={theme.text}/>,'Adicionar à pasta',async()=>{ openFolders(); return ''; }):null}
        {!hideAuthor?opt(<ImageDown size={21} color={theme.text}/>,'Salvar card com selo',async()=>{
          setShareOpen(true); return ''; }):null}
        {opt(<Link2 size={21} color={theme.text}/>,'Copiar link do post',async()=>{
          if(post?.id) safeShare(postShareUrl(post.id)); return 'Link pronto para compartilhar.'; })}
        {opt(<Copy size={21} color={theme.text}/>,'Copiar texto',async()=>{
          safeShare(post.text??''); return 'Texto pronto para compartilhar.'; })}
        {opt(<BarChart3 size={21} color={theme.text}/>,'Ver estatísticas do post',async()=>
          `${num(post.views)} visualizações · ${likes} curtidas · ${reposts} reposts · ${num(post.comments)} comentários · ${num(post.bookmarks)} salvos`)}
        {!hideAuthor&&!isMine&&post.author?.id?opt(followingAuthor?<UserMinus size={21} color="#F4212E"/>:<UserPlus size={21} color={theme.text}/>,
          followingAuthor?`Deixar de seguir @${post.author.username??''}`:`Seguir @${post.author.username??''}`,
          async()=>{ if(followingAuthor){ setUnfollowOpen(true); return ''; }
            await toggleFollow(post.author.id); return `Você seguiu @${post.author.username??''}.`; },
          followingAuthor):null}
        {!hideAuthor&&!isMine&&post.author?.id?opt(<VolumeX size={21} color={theme.text}/>,`Silenciar @${post.author.username??''}`,
          async()=> (await toggleMuteUser(post.author.id))?`@${post.author.username??''} silenciado. Desfaça em Configurações → Privacidade.`:`@${post.author.username??''} dessilenciado.`):null}
        {!isMine?opt(<EyeOff size={21} color={theme.text}/>,'Não tenho interesse neste post',
          async()=>{ recordInterest(post,-3); if(post?.id){ const id=post.id; await hidePost(id);
            showToast('Post ocultado neste aparelho.',{label:'Desfazer',onAction:()=>{
              unhidePost(id).then(()=>safeRefresh()).catch(()=>{}); }}); }
            return ''; }):null}
        {!isMine?opt(<Flag size={21} color={theme.danger}/>,'Denunciar post',
          async()=>{ if(post?.id) await reportPost(post.id,'Denúncia pelo app'); return 'Denúncia enviada. Obrigado por avisar.'; },true):null}
        {!hideAuthor&&!isMine&&post.author?.id?opt(<Trash2 size={21} color={theme.danger}/>,'Bloquear conta',
          async()=>{ setConfirm({title:`Bloquear @${post.author.username??''}?`,
            body:'Você não verá mais posts dessa conta e ela não poderá te seguir nem mandar mensagem.',
            label:'Bloquear',fn:async()=> (await toggleBlockUser(post.author.id))?`@${post.author.username??''} bloqueado.`:`@${post.author.username??''} desbloqueado.`});
            openModal('confirm'); return ''; },true):null}
        {!isMine?opt(<ThumbsDown size={21} color={theme.text}/>,post.disliked?'Remover não gostei':'Não gostei',
          async()=>{ recordInterest(post,post.disliked?1:-3); if(post?.id) await dislikePost(post.id); return post.disliked?'Não gostei removido.':'Marcado como não gostei. Você verá menos posts assim.'; }):null}
        {opt(<Quote size={21} color={theme.text}/>,'Citar post',
          async()=>{ if(post?.id) safePushAfterClose(`/compor?quote=${encodeURIComponent(post.id)}`); return ''; })}
        {isMine&&!post.boosted?opt(<Rocket size={21} color={theme.text}/>,'Impulsionar grátis',
          async()=>{ if(post?.id) await boostPost(post.id); return 'Post impulsionado no feed.'; }):null}
        {isMine?opt(<Pin size={21} color={theme.text}/>,post.pinned?'Desafixar do perfil':'Fixar no perfil',
          async()=> (post?.id&&(await togglePinPost(post.id)))?'Post fixado no perfil.':'Post desafixado.'):null}
        {isMine?opt(<Trash2 size={21} color={theme.danger}/>,'Excluir post',
          async()=>{ setConfirm({title:'Excluir este post?',body:'Isso apaga o post para todo mundo e não dá para desfazer.',
            label:'Excluir',fn:async()=>{ if(post?.id) await deletePost(post.id); return 'Post excluído.'; }});
            openModal('confirm'); return ''; },true):null}
      </View>
      :modal==='repost'?<View style={{gap:4}}>
        <Pressable onPress={()=>{ setModal(null); doRepost().catch(()=>{}); }}
          style={{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:14}}>
          <Repeat2 size={21} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:15.5}}>{reposted?'Desfazer repost':'Repostar'}</Text></Pressable>
        <Pressable onPress={()=>{ setModal(null);
            if(post?.id) safePushAfterClose(`/compor?quote=${encodeURIComponent(post.id)}`); }}
          style={{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:14}}>
          <Quote size={21} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:15.5}}>Citar post</Text></Pressable>
      </View>
      :modal==='folders'?<View style={{gap:4}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:19,paddingBottom:6}}>Adicionar à pasta</Text>
        {Object.keys(folders).map(name=>(
          <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Pasta ${name}`}
            onPress={async()=>{ if(!post?.id) return;
              setFolders(await addToFolder(name,post.id)); setModal(null);
              showToast(`Adicionado à pasta ${name}.`); }}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,minHeight:44,paddingVertical:10,opacity:pressed?0.6:1})}>
            <Bookmark size={21} color={theme.text}/>
            <View style={{flex:1}}>
              <Text style={{color:theme.text,fontWeight:'600',fontSize:15.5}}>{name}</Text>
              <Text style={{color:theme.muted,fontSize:13}}>{folders[name].length} item(ns){post?.id&&folders[name].includes(post.id)?' · já está aqui':''}</Text>
            </View>
          </Pressable>))}
        <View style={{flexDirection:'row',gap:8,paddingTop:10}}>
          <TextInput value={folderName} onChangeText={setFolderName} maxLength={40}
            placeholder="Nova pasta" placeholderTextColor={theme.faint}
            accessibilityLabel="Nome da nova pasta"
            style={{flex:1,height:42,borderRadius:999,backgroundColor:theme.input,
              color:theme.text,paddingHorizontal:16,fontSize:15}}/>
          <Pressable accessibilityRole="button" accessibilityLabel="Criar pasta"
            disabled={!folderName.trim()}
            onPress={async()=>{ const n=folderName.trim(); if(!n||!post?.id) return;
              setFolders(await addToFolder(n,post.id)); setFolderName(''); setModal(null);
              showToast(`Adicionado à pasta ${n}.`); }}
            style={{height:42,paddingHorizontal:18,borderRadius:999,backgroundColor:theme.publish,
              alignItems:'center',justifyContent:'center',opacity:folderName.trim()?1:0.45}}>
            <Text style={{color:theme.publishText,fontWeight:'800',fontSize:14}}>Criar</Text>
          </Pressable>
        </View>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:18,paddingTop:10}}>
          As pastas ficam neste aparelho; o salvo em si fica na sua conta.</Text>
      </View>
      :modal==='confirm'&&confirm?<View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:19,lineHeight:25}}>{confirm.title}</Text>
        {confirm.body?<Text style={{color:theme.muted,lineHeight:20}}>{confirm.body}</Text>:null}
        <Pressable onPress={()=>once('confirm',async()=>{ const c=confirm;
            setModal(null); setConfirm(null); if(!c) return;
            try{ const m=await c.fn(); if(m) notify(m); safeRefresh(); }
            catch(e:any){ notify(typeof e?.message==='string'?e.message:'Não foi possível agora.'); } })}
          style={({pressed})=>({backgroundColor:theme.danger,borderRadius:999,
            height:50,alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
          <Text style={{color:'#fff',fontWeight:'600',fontSize:15}}>{confirm.label}</Text>
        </Pressable>
        <Pressable onPress={()=>{ setModal(null); setConfirm(null); }}
          style={({pressed})=>({backgroundColor:theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)',
            borderRadius:999,height:50,alignItems:'center',justifyContent:'center',
            opacity:pressed?0.7:1})}>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:15}}>Cancelar</Text>
        </Pressable>
      </View>:null}
    </GlassSheet>
    <ShareSheet visible={shareOpen} onClose={()=>setShareOpen(false)} post={post}
      url={post?.id?postShareUrl(post.id):''} title="Compartilhar post" onDone={notify}/>
    <ConfirmSheet visible={unfollowOpen} danger
      title={`Deixar de seguir @${post.author?.username??''}?`}
      body="Os posts dessa conta saem do seu feed Seguindo."
      confirmLabel="Deixar de seguir"
      onConfirm={async()=>{ setUnfollowOpen(false); if(!post.author?.id) return;
        try{ await toggleFollow(post.author.id); notify(`Você deixou de seguir @${post.author.username??''}.`); safeRefresh(); }
        catch(e:any){ notify(typeof e?.message==='string'?e.message:'Não foi possível agora.'); } }}
      onClose={()=>setUnfollowOpen(false)}/>
    <SealSheet user={post.author??null} visible={sealOpen&&!modal&&!shareOpen} onClose={()=>setSealOpen(false)}
      onUpgrade={state.me&&!state.me.premium?()=>{ setSealOpen(false); safePushAfterClose('/premium'); }:undefined}/>
    <MediaFullscreen uri={modal||shareOpen||sealOpen?null:lightbox} user={hideAuthor?null:post.author??null} post={post} onClose={()=>setLightbox(null)}/>
  </View>;
  function opt(icon:React.ReactNode,label:string,fn:()=>Promise<string>,danger=false){
    return <Pressable key={label} onPress={async()=>{ setModal(null);
        try{ const m=await fn(); if(m) notify(m); safeRefresh(); }
        catch(e:any){ notify(typeof e?.message==='string'?e.message:'Não foi possível agora.'); } }}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,minHeight:44,paddingVertical:10,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text></Pressable>;
  }
});
