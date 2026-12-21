import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BarChart3, Bookmark, Copy, EyeOff, Flag, Heart, Link2, MessageCircle, MoreHorizontal, Pin, Repeat2, Share as ShareIcon, Trash2, UserMinus, UserPlus, VolumeX } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { bookmarkPost, deletePost, hidePost, likePost, postShareUrl, reportPost, repostPost, toggleBlockUser, toggleFollow, toggleMuteUser, togglePinPost } from '@/api/client';
import type { Post } from '@/api/types';
import { spacing, useTheme } from '@/theme';
import { Avatar, ConfirmSheet, Seals, Sheet } from './ui';
import { FeedVideo } from './FeedVideo';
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
  const [confirm,setConfirm]=useState<null|{title:string;body:string;label:string;fn:()=>Promise<string>}>(null); const isMine=!!state.me&&post.author.id===state.me.id;
  const followingAuthor=!!state.me&&(state.followEdges[state.me.id]??[]).includes(post.author.id);
  const showMetrics=!(feed&&hideFeedMetrics); // so o feed esconde; post aberto/perfil/busca mostram tudo
  const [liked,setLiked]=useState(!!post.liked); const [likes,setLikes]=useState(post.likes);
  const [reposted,setReposted]=useState(!!post.reposted); const [reposts,setReposts]=useState(post.reposts);
  const [saved,setSaved]=useState(!!post.bookmarked);
  const x=useSharedValue(0);
  const doLike=async()=>{ const next=!liked; setLiked(next); setLikes(v=>v+(next?1:-1));
    try{ await likePost(post.id); }catch(e:any){ setLiked(!next); setLikes(v=>v+(next?-1:1)); onActionError?.(e?.message??'Não foi possível curtir agora.'); } };
  const doRepost=async()=>{ const next=!reposted; setReposted(next); setReposts(v=>v+(next?1:-1));
    try{ await repostPost(post.id); }catch(e:any){ setReposted(!next); setReposts(v=>v+(next?-1:1)); onActionError?.(e?.message??'Não foi possível repostar agora.'); } };
  const pan=Gesture.Pan().enabled(swipeGestures).activeOffsetX([-24,24]).failOffsetY([-16,16])
    .onUpdate(e=>{ x.value=Math.max(-96,Math.min(96,e.translationX)); })
    .onEnd(e=>{ if(e.translationX>72) runOnJS(doLike)(); else if(e.translationX<-72) runOnJS(doRepost)(); x.value=withSpring(0); });
  const cardAnim=useAnimatedStyle(()=>({transform:[{translateX:x.value}]}));
  const likeBox=useAnimatedStyle(()=>({opacity:x.value>8?Math.min(1,x.value/56):0}));
  const repostBox=useAnimatedStyle(()=>({opacity:x.value<-8?Math.min(1,-x.value/56):0}));
  const doSave=async()=>{ const next=!saved; setSaved(next);
    try{ await bookmarkPost(post.id); }catch(e:any){ setSaved(!next); onActionError?.(e?.message??'Não foi possível salvar agora.'); } };
  const openPost=()=>router.push(`/post/${post.id}` as any);
  const openProfile=()=>{ if(post.author.username) router.push(`/perfil/${post.author.username}` as any); };
  const action=(icon:React.ReactNode,count:number,onPress:()=>void)=>(
    <Pressable onPress={onPress} hitSlop={8} style={{flexDirection:'row',alignItems:'center',gap:5,minWidth:52}}>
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
            <Pressable onPress={()=>setMenu(true)} hitSlop={10} accessibilityLabel="Opções do post">
              <MoreHorizontal size={20} color={theme.muted}/></Pressable>
          </View>
          {post.text?<Text style={{color:theme.text,fontSize:15,lineHeight:21}} onPress={openPost}>
            {post.text.split(/(#[\p{L}0-9_]+)/gu).map((part,i)=>part.startsWith('#')
              ?<Text key={i} style={{color:theme.text,fontWeight:'700'}}
                  onPress={()=>router.push(`/hashtag/${encodeURIComponent(part.slice(1))}` as any)}>{part}</Text>
              :<Text key={i}>{part}</Text>)}</Text>:null}
          {post.imageUrl&&!post.videoUrl?<Pressable onPress={openPost}><Image source={{uri:post.imageUrl}} style={{width:'100%',aspectRatio:16/10,borderRadius:16,marginTop:8,backgroundColor:theme.surface}} contentFit="cover"/></Pressable>:null}
          {post.videoUrl?<FeedVideo url={post.videoUrl} poster={post.imageUrl}/>:null}
          {showMetrics?<View style={{flexDirection:'row',justifyContent:'space-between',marginTop:10,paddingRight:8}}>
            {action(<MessageCircle size={19} color={theme.muted}/>,post.comments,openPost)}
            {action(<Repeat2 size={20} color={reposted?'#00BA7C':theme.muted}/>,reposts,doRepost)}
            {action(<Heart size={19} color={liked?'#F4212E':theme.muted} fill={liked?'#F4212E':'transparent'}/>,likes,doLike)}
            {action(<Bookmark size={18} color={saved?theme.text:theme.muted} fill={saved?theme.text:'transparent'}/>,0,doSave)}
            {action(<ShareIcon size={18} color={theme.muted}/>,0,()=>setShare(true))}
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
