import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Bookmark, Heart, MessageCircle, Repeat2, Share as ShareIcon, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bookmarkPost, likePost, postShareUrl, repostPost, toggleFollow } from '@/api/client';
import type { Post, User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Avatar, Seals } from './ui';
import { minTarget, ripple, springs, useReducedMotion } from '@/theme/motion';

/**
 * Imagem fullscreen igual aos vídeos curtos: foto em tela cheia sem borda,
 * ícone do usuário + nome + botão seguir e os botões embaixo.
 * Com post: curtir/comentar/repostar/salvar/compartilhar de verdade.
 */
export function MediaFullscreen({uri,user,post,caption,onClose}:
  {uri:string|null;user?:User|null;post?:Post;caption?:string;onClose:()=>void}){
  const {state,refresh,signedIn}=useAppState(); const win=useWindowDimensions(); const insets=useSafeAreaInsets();
  const [chrome,setChrome]=useState(true);
  const [liked,setLiked]=useState(!!post?.liked); const [likes,setLikes]=useState(post?.likes??0);
  const [reposted,setReposted]=useState(!!post?.reposted); const [reposts,setReposts]=useState(post?.reposts??0);
  const [saved,setSaved]=useState(!!post?.bookmarked);
  const [following,setFollowing]=useState(false);
  React.useEffect(()=>{ setLiked(!!post?.liked); setLikes(post?.likes??0);
    setReposted(!!post?.reposted); setReposts(post?.reposts??0); setSaved(!!post?.bookmarked); },[post?.id]);
  React.useEffect(()=>{ if(user&&state.me)
    setFollowing((state.followEdges[state.me.id]??[]).includes(user.id)); },[user?.id,state.me?.id,state.followEdges]);
  const reduced=useReducedMotion(); const zoom=useSharedValue(0);
  React.useEffect(()=>{ if(uri){ zoom.value=reduced?1:0;
    if(!reduced) zoom.value=withSpring(1,springs.spatialSlow); } },[uri,reduced,zoom]);
  const dragY=useSharedValue(0);
  const zoomAnim=useAnimatedStyle(()=>({opacity:zoom.value*(1-Math.min(0.6,Math.abs(dragY.value)/600)),
    transform:[{translateY:dragY.value},
      {scale:(0.92+zoom.value*0.08)*(1-Math.min(0.18,Math.abs(dragY.value)/1400))}]}));
  const drag=Gesture.Pan().activeOffsetY([-28,28]).failOffsetX([-24,24])
    .onUpdate((e)=>{ dragY.value=e.translationY; })
    .onEnd((e)=>{
      if(Math.abs(e.translationY)>130||Math.abs(e.velocityY)>950){
        dragY.value=withTiming(e.translationY>0?520:-520,{duration:200},
          (done)=>{ if(done) runOnJS(onClose)(); });
      } else { dragY.value=withSpring(0,springs.spatialStandard); }
    });
  if(!uri) return null;
  const isMe=!!state.me&&user?.id===state.me.id;
  const goProfile=()=>{ if(user?.username){ onClose(); router.push(`/perfil/${user.username}` as any); } };
  const doFollow=async()=>{ if(!user) return;
    if(!signedIn){ onClose(); return router.push('/login' as any); }
    const next=!following; setFollowing(next);
    try{ await toggleFollow(user.id); refresh(true); }catch{ setFollowing(!next); } };
  const btn=(icon:React.ReactNode,label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      android_ripple={ripple('rgba(255,255,255,0.20)',true)}
      style={({pressed})=>({alignItems:'center',justifyContent:'center',gap:3,minWidth:52,
        minHeight:minTarget,opacity:pressed?0.6:1,transform:[{scale:pressed?0.92:1}]})}>
      {icon}<Text style={{color:'#fff',fontSize:12,fontWeight:'700'}}>{label}</Text></Pressable>);
  return <Modal visible transparent={false} animationType="none" onRequestClose={onClose} statusBarTranslucent>
    <GestureDetector gesture={drag}>
    <Animated.View style={[{flex:1,backgroundColor:'#000'},zoomAnim]}>
      <ScrollView style={{flex:1}} contentContainerStyle={{flexGrow:1,alignItems:'center',justifyContent:'center'}}
        maximumZoomScale={4} minimumZoomScale={1} centerContent
        showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}>
        <Pressable onPress={()=>setChrome(c=>!c)} accessibilityLabel="Foto em tela cheia">
          <Image source={{uri}} style={{width:win.width,height:win.height}} contentFit="contain"/></Pressable>
      </ScrollView>
      {chrome?<>
        <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fechar imagem"
          style={{position:'absolute',top:insets.top+10,left:16,backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:9}}>
          <X size={24} color="#fff"/></Pressable>
        <View style={{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:16,
          paddingBottom:insets.bottom+18,paddingTop:26,gap:10,
          backgroundColor:'rgba(0,0,0,0.45)'}}>
          {user?<View style={{flexDirection:'row',alignItems:'center',gap:10}}>
            <Avatar user={user} size={42} onPress={goProfile}/>
            <Pressable onPress={goProfile} style={{flex:1,minWidth:0}}>
              <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
                <Text numberOfLines={1} style={{color:'#fff',fontWeight:'800',fontSize:15.5,flexShrink:1}}>{user.name}</Text>
                <Seals user={user}/></View>
              <Text numberOfLines={1} style={{color:'rgba(255,255,255,0.75)',fontSize:13}}>@{user.username}</Text>
            </Pressable>
            {!isMe?<Pressable onPress={doFollow}
              style={{backgroundColor:following?'rgba(255,255,255,0.18)':'#eff3f4',borderRadius:999,
                paddingVertical:8,paddingHorizontal:18}}>
              <Text style={{color:following?'#fff':'#000',fontWeight:'800',fontSize:13.5}}>
                {following?'Seguindo':'Seguir'}</Text></Pressable>:null}
          </View>:null}
          {(caption??post?.text)?<Text style={{color:'#fff',lineHeight:20}} numberOfLines={3}>{caption??post?.text}</Text>:null}
          <View style={{flexDirection:'row',justifyContent:'space-between',paddingRight:4,paddingTop:2}}>
            {post?btn(<MessageCircle size={26} color="#fff"/>,String(post.comments||''),
              ()=>{ onClose(); router.push(`/post/${post.id}` as any); }):null}
            {post?btn(<Repeat2 size={27} color={reposted?'#00BA7C':'#fff'}/>,String(reposts||''),async()=>{
              const next=!reposted; setReposted(next); setReposts(v=>v+(next?1:-1));
              try{ await repostPost(post.id); }catch{ setReposted(!next); setReposts(v=>v+(next?-1:1)); } }):null}
            {post?btn(<Heart size={26} color={liked?'#F4212E':'#fff'} fill={liked?'#F4212E':'transparent'}/>,
              String(likes||''),async()=>{ const next=!liked; setLiked(next); setLikes(v=>v+(next?1:-1));
                try{ await likePost(post.id); }catch{ setLiked(!next); setLikes(v=>v+(next?-1:1)); } }):null}
            {post?btn(<Bookmark size={25} color="#fff" fill={saved?'#fff':'transparent'}/>,saved?'Salvo':'Salvar',
              async()=>{ const next=!saved; setSaved(next);
                try{ await bookmarkPost(post.id); }catch{ setSaved(!next); } }):null}
            {btn(<ShareIcon size={25} color="#fff"/>,'Enviar',()=>
              Share.share({message:post?postShareUrl(post.id):uri}).catch(()=>{}))}
          </View>
        </View>
      </>:null}
    </Animated.View>
    </GestureDetector>
  </Modal>;
}