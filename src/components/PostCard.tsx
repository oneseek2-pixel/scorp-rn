import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Bookmark, Heart, MessageCircle, Play, Repeat2, Share as ShareIcon } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { bookmarkPost, likePost, repostPost } from '@/api/client';
import type { Post } from '@/api/types';
import { spacing, useTheme } from '@/theme';
import { Avatar, Seals } from './ui';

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
  const {theme,swipeGestures,hideFeedMetrics}=useTheme();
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
          <Pressable onPress={openProfile} style={{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:15}}>{post.author.name}</Text>
            <Seals user={post.author}/>
            <Text style={{color:theme.muted,fontSize:14}}>@{post.author.username}{post.createdAt?` · ${timeAgo(post.createdAt)}`:''}</Text>
          </Pressable>
          {post.text?<Pressable onPress={openPost}><Text style={{color:theme.text,fontSize:15,lineHeight:21}}>{post.text}</Text></Pressable>:null}
          {post.imageUrl?<Pressable onPress={openPost}><Image source={{uri:post.imageUrl}} style={{width:'100%',aspectRatio:16/10,borderRadius:16,marginTop:8,backgroundColor:theme.surface}} contentFit="cover"/></Pressable>:null}
          {post.videoUrl?<Pressable onPress={()=>router.push('/shorts' as any)} style={{width:'100%',aspectRatio:16/10,borderRadius:16,marginTop:8,backgroundColor:'#000',alignItems:'center',justifyContent:'center'}}>
            <View style={{backgroundColor:'rgba(255,255,255,0.16)',borderRadius:999,padding:16}}><Play size={30} color="#fff" fill="#fff"/></View>
            <Text style={{color:'#fff',fontWeight:'700',marginTop:10}}>Vídeo curto</Text></Pressable>:null}
          {showMetrics?<View style={{flexDirection:'row',justifyContent:'space-between',marginTop:10,paddingRight:8}}>
            {action(<MessageCircle size={19} color={theme.muted}/>,post.comments,openPost)}
            {action(<Repeat2 size={20} color={reposted?'#00BA7C':theme.muted}/>,reposts,doRepost)}
            {action(<Heart size={19} color={liked?'#F4212E':theme.muted} fill={liked?'#F4212E':'transparent'}/>,likes,doLike)}
            {action(<Bookmark size={18} color={saved?theme.text:theme.muted} fill={saved?theme.text:'transparent'}/>,0,doSave)}
            {action(<ShareIcon size={18} color={theme.muted}/>,0,()=>Share.share({message:post.text||'Scørp'}).catch(()=>{}))}
          </View>:null}
        </View>
      </Animated.View>
    </GestureDetector>
  </View>;
}
