import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BarChart3, Bookmark, Copy, Eye, EyeOff, Flag, Heart, Link2, MessageCircle, MoreHorizontal, Pin, Quote, Repeat2, Rocket, Share as ShareIcon, ThumbsDown, Trash2, UserMinus, UserPlus, Users, VolumeX } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { bookmarkPost, boostPost, deletePost, dislikePost, hidePost, likePost, postShareUrl, reportPost, repostPost, toggleBlockUser, toggleFollow, toggleMuteUser, togglePinPost, votePoll } from '@/api/client';
import type { Post } from '@/api/types';
import { spacing, useTheme } from '@/theme';
import { minTarget, ripple, springs, useReducedMotion } from '@/theme/motion';
import { Avatar, ConfirmSheet, Seals, Sheet } from './ui';
import { FeedVideo } from './FeedVideo';
import { MediaFullscreen } from './MediaFullscreen';
import { useAppState } from '@/state/AppState';

function timeAgo(iso?:string){
  if(!iso) return ''; const t=Date.parse(iso); if(Number.isNaN(t)) return iso;
  const s=Math.max(1,Math.floor((Date.now()-t)/1000));
  if(s<60) return `${s}s`; if(s<3600) return `${Math.floor(s/60)}min`;
  if(s<86400) return `${Math.floor(s/3600)}h`; return `${Math.floor(s/86400)}d`;
}
const fmt=(n:number)=>n>=1000?`${(n/1000).toFixed(1).replace('.',',')} mil`:String(n||'');

/**
 * Post igual ao site: avatar, nome, @, tempo, texto, mídia, ações.
 * Deslizar p/ curtir (direita) / repostar (esquerda) só no app,
 * configurável em Configurações, com caixinha atrás mostrando o ícone.
 */
export function PostCard({post,onActionError,feed=false}:{post:Post;onActionError?:(m:string)=>void;feed?:boolean}){
  const {theme,swipeGestures,hideFeedMetrics}=useTheme(); const {state,refresh}=useAppState();
  const [menu,setMenu]=useState(false); const [share,setShare]=useState(false);
  const [repostSheet,setRepostSheet]=useState(false); const [lightbox,setLightbox]=useState<string|null>(null);
  const [voted,setVoted]=useState<string|undefined>(post.poll?.votedOptionId);
  const [confirm,setConfirm]=useState<null|{title:string;body:string;label:string;fn:()=>Promise<string>}>(null); const isMine=!!state.me&&post.author.id===state.me.id;
  const followingAuthor=!!state.me&&(state.followEdges[state.me.id]??[]).includes(post.author.id);
  const showMetrics=!(feed&&hideFeedMetrics); // so o feed esconde; post aberto/perfil/busca mostram tudo
  const [liked,setLiked]=useState(!!post.liked); const [likes,setLikes]=useState(post.likes);
  const [reposted,setReposted]=useState(!!post.reposted); const [reposts,setReposts]=useState(post.reposts);
  const [saved,setSaved]=useState(!!post.bookmarked);
  const x=useSharedValue(0);
  const reduced=useReducedMotion(); const likePop=useSharedValue(1);
  const likeAnim=useAnimatedStyle(()=>({transform:[{scale:likePop.value}]}));
  const doLike=async()=>{ const next=!liked; setLiked(next); setLikes(v=>v+(next?1:-1));
    if(next&&!reduced) likePop.value=withSequence(
      withSpring(1.35,springs.spatialFast),withSpring(1,springs.spatialFast));
    try{ await likePost(post.id); }catch(e:any){ setLiked(!next); setLikes(v=>v+(next?-1:1)); onActionError?.(e?.message??'Não foi possível curtir agora.'); } };
  const doRepost=async()=>{ const next=!reposted; setReposted(next); setReposts(v=>v+(next?1:-1));
    try{ await repostPost(post.id); }catch(e:any){ setReposted(!next); setReposts(v=>v+(next?-1:1)); onActionError?.(e?.message??'Não foi possível repostar agora.'); } };
  const pan=Gesture.Pan().enabled(swipeGestures).activeOffsetX([-24,24]).failOffsetY([-16,16])
    .onUpdate(e=>{ x.value=Math.max(-96,Math.min(96,e.translationX)); })
    .onEnd(e=>{ if(e.translationX>72) runOnJS(doLike)(); else if(e.translationX<-72) runOnJS(doRepost)(); x.value=withSpring(0,springs.spatialStandard); });
  const cardAnim=useAnimatedStyle(()=>({transform:[{translateX:x.value}]}));
  const likeBox=useAnimatedStyle(()=>({opacity:x.value>8?Math.min(1,x.value/56):0}));
  const repostBox=useAnimatedStyle(()=>({opacity:x.value<-8?Math.min(1,-x.value/56):0}));
  const doSave=async()=>{ const next=!saved; setSaved(next);
    try{ await bookmarkPost(post.id); }catch(e:any){ setSaved(!next); onActionError?.(e?.message??'Não foi possível salvar agora.'); } };
  const openPost=()=>router.push(`/post/${post.id}` as any);
  const openProfile=()=>{ if(post.author.username) router.push(`/perfil/${post.author.username}` as any); };
  const action=(label:string,icon:React.ReactNode,count:number,onPress:()=>void)=>(
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      android_ripple={ripple(theme.dark?'rgba(255,255,255,0.14)':'rgba(0,0,0,0.08)',true)}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:5,minWidth:52,
        minHeight:minTarget,marginVertical:-8,opacity:pressed?0.55:1,
        transform:[{scale:pressed?0.92:1}]})}>
      {icon}<Text style={{color:theme.muted,fontSize:13}}>{fmt(count)}</Text></Pressable>);
  return <View style={{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.border,backgroundColor:theme.bg}}>
    <Animated.View style={[{position:'absolute',left:spacing.lg,top:'42%',backgroundColor:theme.surfaceMuted,borderRadius:14,padding:10},likeBox]}>
      <Heart size={22} color="#F4212E" fill="#F4212E"/></Animated.View>
    <Animated.View style={[{position:'absolute',right:spacing.lg,top:'42%',backgroundColor:theme.surfaceMuted,borderRadius:14,padding:10},repostBox]}>
      <Repeat2 size={22} color="#00BA7C"/></Animated.View>
    <GestureDetector gesture={pan}>
      <Animated.View style={[{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg,paddingVertical:14,backgroundColor:theme.bg},cardAnim]}>
        <Avatar user={post.author} size={48} onPress={openProfile}/>
        <View style={{flex:1,gap:3}}>
          <View style={{flexDirection:'row',alignItems:'center'}}>
            <Pressable onPress={openProfile} style={{flex:1,flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'}}>
              <Text style={{color:theme.text,fontWeight:'800',fontSize:15}}>{post.author.name}</Text>
              <Seals user={post.author}/>
              <Text style={{color:theme.muted,fontSize:14}}>@{post.author.username}{post.createdAt?` · ${timeAgo(post.createdAt)}`:''}</Text>
              {post.pinned?<Text style={{color:theme.muted,fontSize:12,fontWeight:'700'}}>· Fixado</Text>:null}
            </Pressable>
            <Pressable onPress={()=>setMenu(true)} accessibilityLabel="Opções do post" accessibilityRole="button"
              android_ripple={ripple(theme.dark?'rgba(255,255,255,0.14)':'rgba(0,0,0,0.08)',true)}
              style={({pressed})=>({width:minTarget,height:minTarget,marginVertical:-12,marginRight:-12,
                alignItems:'center',justifyContent:'center',opacity:pressed?0.55:1})}>
              <MoreHorizontal size={20} color={theme.muted}/></Pressable>
          </View>
          {(post.boosted||post.visibility==='close_friends'||post.isArticle||post.communityId||post.location)?
            <Text style={{color:theme.muted,fontSize:12.5,fontWeight:'600'}}>
              {[post.boosted?'Impulsionado':null,post.visibility==='close_friends'?'Amigos próximos':null,
                post.isArticle?'Artigo':null,
                post.communityId?state.communities.find(c=>c.id===post.communityId)?.name:null,
                post.location].filter(Boolean).join(' · ')}</Text>:null}
          {/* collab: nome só depois que o outro usuário aceita (permissão) */}
          {post.coAuthorIds.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6,alignItems:'center'}}>
            <Users size={14} color={theme.muted}/>
            <Text style={{color:theme.muted,fontSize:13}}>com </Text>
            {post.coAuthorIds.map(id=>{ const u=state.users.find(x=>x.id===id); if(!u) return null;
              return <Pressable key={id} onPress={()=>router.push(`/perfil/${u.username}` as any)}>
                <Text style={{color:theme.text,fontWeight:'700',fontSize:13}}>@{u.username}</Text></Pressable>; })}
          </View>:null}
          {isMine&&post.pendingCoAuthorIds.length?<Text style={{color:theme.muted,fontSize:12.5}}>
            Convite de collab aguardando permissão de {post.pendingCoAuthorIds
              .map(id=>{ const u=state.users.find(x=>x.id===id); return u?`@${u.username}`:'usuário'; }).join(', ')}.
          </Text>:null}
          {!!state.me&&post.pendingCoAuthorIds.includes(state.me.id)?
            <Text style={{color:theme.muted,fontSize:12.5,fontWeight:'700'}}>
              Você foi convidado para este collab — responda em Notificações.</Text>:null}
          {post.articleTitle?<Text style={{color:theme.text,fontWeight:'800',fontSize:18,lineHeight:24}} onPress={openPost}>{post.articleTitle}</Text>:null}
          {post.text?<Text style={{color:theme.text,fontSize:15,lineHeight:21}} onPress={openPost}>
            {post.text.split(/(#[\p{L}0-9_]+|@[A-Za-z0-9_]+)/gu).map((part,i)=>part.startsWith('@')
              ?<Text key={i} style={{color:theme.text,fontWeight:'700'}}
                  onPress={()=>router.push(`/perfil/${part.slice(1)}` as any)}>{part}</Text>
              :part.startsWith('#')
              ?<Text key={i} style={{color:theme.text,fontWeight:'700'}}
                  onPress={()=>router.push(`/hashtag/${encodeURIComponent(part.slice(1))}` as any)}>{part}</Text>
              :<Text key={i}>{part}</Text>)}</Text>:null}
          {!post.videoUrl&&post.media.filter(m=>m.type==='image').length?
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:4,marginTop:8,borderRadius:16,overflow:'hidden'}}>
              {post.media.filter(m=>m.type==='image').slice(0,4).map(m=>(
                <Pressable key={m.url} onPress={()=>setLightbox(m.url)}
                  style={{flexGrow:1,flexBasis:post.media.filter(x=>x.type==='image').length>1?'48%':'100%'}}>
                  <Image source={{uri:m.url}} style={{width:'100%',aspectRatio:post.media.filter(x=>x.type==='image').length>1?1:16/10,backgroundColor:theme.surface}} contentFit="cover"/>
                </Pressable>))}
            </View>:null}
          {post.videoUrl?<FeedVideo url={post.videoUrl} poster={post.imageUrl}/>:null}
          {post.poll?<View style={{gap:8,marginTop:10}}>
            {post.poll.options.map(o=>{ const total=post.poll!.options.reduce((a,x)=>a+x.votes,0);
              const pct=total?Math.round(o.votes/total*100):0; const mine=voted===o.id;
              return <Pressable key={o.id} disabled={!!voted} onPress={async()=>{
                  setVoted(o.id);
                  try{ await votePoll(post.id,o.id); refresh(true); }
                  catch(e:any){ setVoted(undefined); onActionError?.(e?.message??'Não foi possível votar.'); } }}
                style={{borderWidth:1,borderColor:mine?theme.text:theme.border,borderRadius:12,padding:12,overflow:'hidden'}}>
                {voted?<View style={{position:'absolute',left:0,top:0,bottom:0,width:`${pct}%`,backgroundColor:theme.surfaceMuted}}/>:null}
                <View style={{flexDirection:'row',justifyContent:'space-between'}}>
                  <Text style={{color:theme.text,fontWeight:mine?'800':'600'}}>{o.text}</Text>
                  {voted?<Text style={{color:theme.muted,fontWeight:'700'}}>{pct}%</Text>:null}
                </View></Pressable>; })}
            <Text style={{color:theme.muted,fontSize:13}}>{post.poll.options.reduce((a,x)=>a+x.votes,0)} votos</Text>
          </View>:null}
          {post.quotePostId?(()=>{ const q=state.allPosts.find(x=>x.id===post.quotePostId);
            if(!q) return <View style={{borderWidth:1,borderColor:theme.border,borderRadius:16,padding:14,marginTop:10}}>
              <Text style={{color:theme.muted}}>Post citado não está mais disponível.</Text></View>;
            return <Pressable onPress={()=>router.push(`/post/${q.id}` as any)}
              style={{borderWidth:1,borderColor:theme.border,borderRadius:16,padding:14,marginTop:10,gap:4}}>
              <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
                <Avatar user={q.author} size={24}/>
                <Text style={{color:theme.text,fontWeight:'800',fontSize:14}}>{q.author.name}</Text>
                <Text style={{color:theme.muted,fontSize:13}}>@{q.author.username}</Text></View>
              {q.text?<Text style={{color:theme.text,fontSize:14.5,lineHeight:20}} numberOfLines={4}>{q.text}</Text>:null}
              {q.imageUrl?<Pressable onPress={()=>setLightbox(q.imageUrl??null)}><Image source={{uri:q.imageUrl}} style={{width:'100%',aspectRatio:16/9,borderRadius:12,backgroundColor:theme.surface}} contentFit="cover"/></Pressable>:null}
            </Pressable>; })():null}
          {showMetrics?<View style={{flexDirection:'row',justifyContent:'space-between',marginTop:10,paddingRight:8}}>
            {action('Comentar',<MessageCircle size={19} color={theme.muted}/>,post.comments,openPost)}
            {action('Repostar',<Repeat2 size={20} color={reposted?'#00BA7C':theme.muted}/>,reposts,()=>setRepostSheet(true))}
            {action('Curtir',<Animated.View style={likeAnim}><Heart size={19} color={liked?'#F4212E':theme.muted} fill={liked?'#F4212E':'transparent'}/></Animated.View>,likes,doLike)}
            {action('Salvar',<Bookmark size={18} color={saved?theme.text:theme.muted} fill={saved?theme.text:'transparent'}/>,0,doSave)}
            {action('Visualizações',<Eye size={18} color={theme.muted}/>,post.views,openPost)}
            {action('Compartilhar',<ShareIcon size={18} color={theme.muted}/>,0,()=>setShare(true))}
          </View>:null}
        </View>
      </Animated.View>
    </GestureDetector>
    <Sheet visible={menu} onClose={()=>setMenu(false)}>
      <View style={{gap:2}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>Opções do post · @{post.author.username}</Text>
        {opt(<Bookmark size={21} color={theme.text}/>,saved?'Remover dos salvos':'Salvar',async()=>{ await doSave(); return saved?'Removido dos salvos.':'Salvo em Salvos.'; })}
        {opt(<Link2 size={21} color={theme.text}/>,'Copiar link do post',async()=>{
          await Share.share({message:postShareUrl(post.id)}).catch(()=>{}); return 'Link pronto para compartilhar.'; })}
        {opt(<Copy size={21} color={theme.text}/>,'Copiar texto',async()=>{
          await Share.share({message:post.text}).catch(()=>{}); return 'Texto pronto para compartilhar.'; })}
        {opt(<BarChart3 size={21} color={theme.text}/>,'Ver estatísticas do post',async()=>
          `${post.views} visualizações · ${likes} curtidas · ${reposts} reposts · ${post.comments} comentários · ${post.bookmarks} salvos`)}
        {!isMine&&post.author.id?opt(followingAuthor?<UserMinus size={21} color={theme.text}/>:<UserPlus size={21} color={theme.text}/>,
          followingAuthor?`Deixar de seguir @${post.author.username}`:`Seguir @${post.author.username}`,
          async()=> (await toggleFollow(post.author.id))?`Você seguiu @${post.author.username}.`:`Você deixou de seguir @${post.author.username}.`):null}
        {!isMine?opt(<VolumeX size={21} color={theme.text}/>,`Silenciar @${post.author.username}`,
          async()=> (await toggleMuteUser(post.author.id))?`@${post.author.username} silenciado. Desfaça em Configurações → Privacidade.`:`@${post.author.username} dessilenciado.`):null}
        {!isMine?opt(<EyeOff size={21} color={theme.text}/>,'Não tenho interesse neste post',
          async()=>{ await hidePost(post.id); return 'Post ocultado do seu feed.'; }):null}
        {!isMine?opt(<Flag size={21} color={theme.danger}/>,'Denunciar post',
          async()=>{ await reportPost(post.id,'Denúncia pelo app'); return 'Denúncia enviada. Obrigado por avisar.'; },true):null}
        {!isMine?opt(<Trash2 size={21} color={theme.danger}/>,'Bloquear conta',
          async()=>{ setConfirm({title:`Bloquear @${post.author.username}?`,
            body:'Você não verá mais posts dessa conta e ela não poderá te seguir nem mandar mensagem.',
            label:'Bloquear',fn:async()=> (await toggleBlockUser(post.author.id))?`@${post.author.username} bloqueado.`:`@${post.author.username} desbloqueado.`}); return ''; },true):null}
        {!isMine?opt(<ThumbsDown size={21} color={theme.text}/>,post.disliked?'Remover não gostei':'Não gostei',
          async()=>{ await dislikePost(post.id); return post.disliked?'Não gostei removido.':'Marcado como não gostei. Você verá menos posts assim.'; }):null}
        {opt(<Quote size={21} color={theme.text}/>,'Citar post',
          async()=>{ router.push(`/compor?quote=${post.id}` as any); return ''; })}
        {isMine&&!post.boosted?opt(<Rocket size={21} color={theme.text}/>,'Impulsionar grátis',
          async()=>{ await boostPost(post.id); return 'Post impulsionado no feed.'; }):null}
        {isMine?opt(<Pin size={21} color={theme.text}/>,post.pinned?'Desafixar do perfil':'Fixar no perfil',
          async()=> (await togglePinPost(post.id))?'Post fixado no perfil.':'Post desafixado.'):null}
        {isMine?opt(<Trash2 size={21} color={theme.danger}/>,'Excluir post',
          async()=>{ setConfirm({title:'Excluir este post?',body:'Isso apaga o post para todo mundo e não dá para desfazer.',
            label:'Excluir',fn:async()=>{ await deletePost(post.id); return 'Post excluído.'; }}); return ''; },true):null}
      </View>
    </Sheet>
    <Sheet visible={share} onClose={()=>setShare(false)}>
      <View style={{gap:2}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>Compartilhar post</Text>
        {shareOpt(<Link2 size={21} color={theme.text}/>,'Copiar link do post',postShareUrl(post.id))}
        {shareOpt(<Copy size={21} color={theme.text}/>,'Copiar texto',post.text||postShareUrl(post.id))}
        {shareOpt(<ShareIcon size={21} color={theme.text}/>,'Enviar para…',`${post.text?post.text+'\n':''}${postShareUrl(post.id)}`)}
        {shareOpt(<Bookmark size={21} color={theme.text}/>,saved?'Remover dos salvos':'Salvar post',null)}
      </View>
    </Sheet>
    <Sheet visible={repostSheet} onClose={()=>setRepostSheet(false)}>
      <View style={{gap:2}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>Repostar</Text>
        <Pressable onPress={async()=>{ setRepostSheet(false); await doRepost(); }}
          style={{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:13}}>
          <Repeat2 size={21} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:15.5}}>{reposted?'Desfazer repost':'Repostar'}</Text></Pressable>
        <Pressable onPress={()=>{ setRepostSheet(false); router.push(`/compor?quote=${post.id}` as any); }}
          style={{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:13}}>
          <Quote size={21} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:15.5}}>Citar post</Text></Pressable>
      </View>
    </Sheet>
    <MediaFullscreen uri={lightbox} user={post.author} post={post} onClose={()=>setLightbox(null)}/>
    <ConfirmSheet visible={!!confirm} title={confirm?.title??''} body={confirm?.body}
      confirmLabel={confirm?.label??'Confirmar'} danger onClose={()=>setConfirm(null)}
      onConfirm={async()=>{ const c=confirm; setConfirm(null); if(!c) return;
        try{ const m=await c.fn(); if(m) onActionError?.(m); refresh(true); }
        catch(e:any){ onActionError?.(e?.message??'Não foi possível agora.'); } }}/>
  </View>;
  function shareOpt(icon:React.ReactNode,label:string,message:string|null){
    return <Pressable key={label} onPress={async()=>{ setShare(false);
        if(message===null){ await doSave(); onActionError?.(saved?'Removido dos salvos.':'Salvo em Salvos.'); return; }
        await Share.share({message}).catch(()=>{}); }}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:13,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text></Pressable>;
  }
  function opt(icon:React.ReactNode,label:string,fn:()=>Promise<string>,danger=false){
    return <Pressable key={label} onPress={async()=>{ setMenu(false);
        try{ const m=await fn(); if(m) onActionError?.(m); refresh(true); }
        catch(e:any){ onActionError?.(e?.message??'Não foi possível agora.'); } }}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:13,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text></Pressable>;
  }
}
