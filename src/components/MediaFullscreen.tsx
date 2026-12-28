import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Bookmark, Heart, MessageCircle, Repeat2, Share as ShareIcon, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { bookmarkPost, likePost, postShareUrl, repostPost, toggleFollow } from '@/api/client';
import type { Post, User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { useTheme } from '@/theme';
import { Avatar, Seals } from './ui';

/**
 * Imagem fullscreen igual aos vídeos curtos: foto em tela cheia sem borda,
 * ícone do usuário + nome + botão seguir e os botões embaixo.
 * Com post: curtir/comentar/repostar/salvar/compartilhar de verdade.
 */
export function MediaFullscreen({uri,user,post,caption,onClose}:
  {uri:string|null;user?:User|null;post?:Post;caption?:string;onClose:()=>void}){
  const {state,refresh,signedIn}=useAppState(); const {heartColor}=useTheme(); const likeColor=state.me?.premium?heartColor:'#E5484D'; const win=useWindowDimensions(); const insets=useSafeAreaInsets();
  const [chrome,setChrome]=useState(true);
  const [liked,setLiked]=useState(!!post?.liked); const [likes,setLikes]=useState(post?.likes??0);
  const [reposted,setReposted]=useState(!!post?.reposted); const [reposts,setReposts]=useState(post?.reposts??0);
  const [saved,setSaved]=useState(!!post?.bookmarked);
  const lastTap=useRef(0); const tapTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const [heartAt,setHeartAt]=useState<{x:number;y:number}|null>(null);
  const heartScale=useSharedValue(0); const heartOpacity=useSharedValue(0);
  const heartAnim=useAnimatedStyle(()=>({opacity:heartOpacity.value,transform:[{scale:heartScale.value}]}));
  const [seenPostId,setSeenPostId]=useState(post?.id);
  if(seenPostId!==post?.id){ setSeenPostId(post?.id);
    setLiked(!!post?.liked); setLikes(post?.likes??0);
    setReposted(!!post?.reposted); setReposts(post?.reposts??0); setSaved(!!post?.bookmarked); }
  const [followOverride,setFollowOverride]=useState<{userId:string;value:boolean}|null>(null);
  const followingDerived=!!user&&!!state.me&&(state.followEdges[state.me.id]??[]).includes(user.id);
  const following=followOverride&&user&&followOverride.userId===user.id
    ?followOverride.value:followingDerived;
  if(!uri) return null;
  const isMe=!!state.me&&user?.id===state.me.id;
  const goProfile=()=>{ if(user?.username){ onClose(); router.push(`/perfil/${user.username}` as any); } };
  const doFollow=async()=>{ if(!user) return;
    if(!signedIn){ onClose(); return router.push('/login' as any); }
    const next=!following; setFollowOverride({userId:user.id,value:next});
    try{ await toggleFollow(user.id); refresh(true); }
    catch{ setFollowOverride({userId:user.id,value:!next}); } };
  const doLike=async(onlyLike=false)=>{ if(!post||(onlyLike&&liked)) return;
    const next=!liked; setLiked(next); setLikes(v=>v+(next?1:-1));
    try{ await likePost(post.id); }catch{ setLiked(!next); setLikes(v=>v+(next?-1:1)); } };
  const onTapPhoto=(e:any)=>{ const now=Date.now();
    if(now-lastTap.current<300){ lastTap.current=0;
      if(tapTimer.current){ clearTimeout(tapTimer.current); tapTimer.current=null; }
      setHeartAt({x:e.nativeEvent.locationX,y:e.nativeEvent.locationY});
      // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated
      heartScale.value=0.4; heartOpacity.value=1;
      heartScale.value=withSequence(withSpring(1.25,{damping:9,stiffness:320}),
        withSpring(1,{damping:14,stiffness:300}),withTiming(1,{duration:260}));
      heartOpacity.value=withSequence(withTiming(1,{duration:420}),withTiming(0,{duration:280}));
      doLike(true); return; }
    lastTap.current=now;
    tapTimer.current=setTimeout(()=>{ tapTimer.current=null; setChrome(c=>!c); },300); };
  const btn=(icon:React.ReactNode,label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} hitSlop={8} style={{alignItems:'center',gap:4,minWidth:52}}>
      {icon}<Text style={{color:'#fff',fontSize:12,fontWeight:'700'}}>{label}</Text></Pressable>);
  return <Modal visible transparent={false} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={{flex:1,backgroundColor:'#000'}}>
      <ScrollView style={{flex:1}} contentContainerStyle={{flexGrow:1,alignItems:'center',justifyContent:'center'}}
        maximumZoomScale={4} minimumZoomScale={1} centerContent
        showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}>
        <Pressable onPress={onTapPhoto} accessibilityLabel="Foto em tela cheia">
          <Image source={{uri}} style={{width:win.width,height:win.height}} contentFit="contain"/></Pressable>
      </ScrollView>
      {heartAt?<Animated.View pointerEvents="none"
        style={[{position:'absolute',left:heartAt.x-44,top:heartAt.y-44,width:88,height:88,
          alignItems:'center',justifyContent:'center'},heartAnim]}>
        <Heart size={84} color={likeColor} fill={likeColor} strokeWidth={1.4}/></Animated.View>:null}
      {chrome?<>
        <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fechar imagem"
          style={{position:'absolute',top:insets.top+10,left:16,backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}>
          <X size={24} color="#fff"/></Pressable>
        <View style={{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:16,
          paddingBottom:insets.bottom+18,paddingTop:24,gap:12,
          backgroundColor:'rgba(0,0,0,0.45)'}}>
          {user?<View style={{flexDirection:'row',alignItems:'center',gap:12}}>
            <Avatar user={user} size={42} onPress={goProfile}/>
            <Pressable onPress={goProfile} style={{flex:1,minWidth:0}}>
              <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
                <Text numberOfLines={1} style={{color:'#fff',fontWeight:'800',fontSize:15.5,flexShrink:1}}>{user.name}</Text>
                <Seals user={user}/></View>
              <Text numberOfLines={1} style={{color:'rgba(255,255,255,0.75)',fontSize:13}}>@{user.username}</Text>
            </Pressable>
            {!isMe?<Pressable onPress={doFollow}
              style={{backgroundColor:following?'rgba(255,255,255,0.18)':'#eff3f4',borderRadius:999,
                paddingVertical:8,paddingHorizontal:16}}>
              <Text style={{color:following?'#fff':'#000',fontWeight:'800',fontSize:13.5}}>
                {following?'Seguindo':'Seguir'}</Text></Pressable>:null}
          </View>:null}
          {(caption??post?.text)?<Text style={{color:'#fff',lineHeight:20}} numberOfLines={3}>{caption??post?.text}</Text>:null}
          <View style={{flexDirection:'row',justifyContent:'space-between',paddingRight:4,paddingTop:4}}>
            {post?btn(<MessageCircle size={26} color="#fff"/>,String(post.comments||''),
              ()=>{ onClose(); router.push(`/post/${post.id}` as any); }):null}
            {post?btn(<Repeat2 size={27} color={reposted?'#1FA37A':'#fff'}/>,String(reposts||''),async()=>{
              const next=!reposted; setReposted(next); setReposts(v=>v+(next?1:-1));
              try{ await repostPost(post.id); }catch{ setReposted(!next); setReposts(v=>v+(next?-1:1)); } }):null}
            {post?btn(<Heart size={26} color={liked?likeColor:'#fff'} fill={liked?likeColor:'transparent'}/>,
              String(likes||''),()=>doLike()):null}
            {post?btn(<Bookmark size={25} color="#fff" fill={saved?'#fff':'transparent'}/>,saved?'Salvo':'Salvar',
              async()=>{ const next=!saved; setSaved(next);
                try{ await bookmarkPost(post.id); }catch{ setSaved(!next); } }):null}
            {btn(<ShareIcon size={25} color="#fff"/>,'Enviar',()=>
              Share.share({message:post?postShareUrl(post.id):uri}).catch(()=>{}))}
          </View>
        </View>
      </>:null}
    </View>
  </Modal>;
}
