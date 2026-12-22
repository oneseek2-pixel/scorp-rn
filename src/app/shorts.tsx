import React, { useRef, useState } from 'react';
import { FlatList, Pressable, Share, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bookmark, ChevronLeft, Heart, MessageCircle, Pause, Play, Repeat2, Share as ShareIcon, Volume2, VolumeX } from 'lucide-react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, EmptyState, Seals } from '@/components/ui';
import { bookmarkPost, likePost, postShareUrl, repostPost, toggleFollow } from '@/api/client';
import { useAppState } from '@/state/AppState';
import type { ShortVideo } from '@/api/types';
import { spacing } from '@/theme';

/**
 * Só vídeos curtos: fullscreen sem bordas, deslize vertical.
 * Tamanho certo (contain, sem esticar/cortar) e botões EMBAIXO igual ao site:
 * usuário + nome + seguir, legenda e a fileira de ações na parte de baixo.
 */
function ShortItem({item,height,active}:{item:ShortVideo;height:number;active:boolean}){
  const {state,refresh,signedIn}=useAppState(); const insets=useSafeAreaInsets();
  const [liked,setLiked]=useState(!!item.liked); const [likes,setLikes]=useState(item.likes);
  const [reposted,setReposted]=useState(!!item.reposted); const [reposts,setReposts]=useState(item.reposts);
  const [saved,setSaved]=useState(!!item.bookmarked);
  const [playing,setPlaying]=useState(active); const [muted,setMuted]=useState(false);
  const [following,setFollowing]=useState(false);
  React.useEffect(()=>{ if(state.me)
    setFollowing((state.followEdges[state.me.id]??[]).includes(item.author.id)); },
    [state.me?.id,state.followEdges,item.author.id]);
  const player=useVideoPlayer(item.videoUrl??'',p=>{p.loop=true; if(active) p.play();});
  React.useEffect(()=>{ try{ active?player.play():player.pause(); }catch{} },[active,player]);
  React.useEffect(()=>{ const s=player.addListener('playingChange',({isPlaying})=>setPlaying(isPlaying));
    return ()=>s.remove(); },[player]);
  const toggle=()=>{ try{ playing?player.pause():player.play(); setPlaying(!playing); }catch{} };
  const isMe=!!state.me&&item.author.id===state.me.id;
  const btn=(icon:React.ReactNode,label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} hitSlop={8} style={{alignItems:'center',gap:3,minWidth:52}}>{icon}
      <Text style={{color:'#fff',fontSize:12,fontWeight:'700'}}>{label}</Text></Pressable>);
  return <View style={{height,backgroundColor:'#000'}}>
    {item.posterUrl?<Image source={{uri:item.posterUrl}} blurRadius={24}
      style={{position:'absolute',top:0,left:0,right:0,bottom:0,opacity:0.55}} contentFit="cover"/>:null}
    {item.videoUrl?<><VideoView player={player} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}
        contentFit="contain" nativeControls={false} surfaceType="textureView"/>
      <Pressable onPress={toggle} accessibilityLabel={playing?'Pausar vídeo':'Tocar vídeo'}
        style={{position:'absolute',top:0,left:0,right:0,bottom:0,alignItems:'center',justifyContent:'center'}}>
        {!playing?<View style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:18}}>
          <Play size={34} color="#fff" fill="#fff"/></View>:null}
      </Pressable></>
      :<View style={{flex:1,alignItems:'center',justifyContent:'center'}}><Text style={{color:'#8B8F98'}}>Vídeo indisponível</Text></View>}
    {/* tudo embaixo, igual ao site: usuário, nome, seguir, legenda e botões */}
    <View style={{position:'absolute',left:0,right:0,bottom:0,paddingHorizontal:spacing.lg,
      paddingBottom:insets.bottom+20,paddingTop:26,gap:10,backgroundColor:'rgba(0,0,0,0.45)'}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
        <Avatar user={item.author} size={42} onPress={()=>router.push(`/perfil/${item.author.username}` as any)}/>
        <Pressable onPress={()=>router.push(`/perfil/${item.author.username}` as any)} style={{flex:1,minWidth:0}}>
          <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
            <Text numberOfLines={1} style={{color:'#fff',fontWeight:'800',fontSize:15.5,flexShrink:1}}>{item.author.name}</Text>
            <Seals user={item.author}/></View>
          <Text numberOfLines={1} style={{color:'rgba(255,255,255,0.75)',fontSize:13}}>@{item.author.username}</Text>
        </Pressable>
        {!isMe?<Pressable onPress={async()=>{ if(!signedIn) return router.push('/login' as any);
            const next=!following; setFollowing(next);
            try{ await toggleFollow(item.author.id); refresh(true); }catch{ setFollowing(!next); } }}
          style={{backgroundColor:following?'rgba(255,255,255,0.18)':'#eff3f4',borderRadius:999,paddingVertical:8,paddingHorizontal:18}}>
          <Text style={{color:following?'#fff':'#000',fontWeight:'800',fontSize:13.5}}>{following?'Seguindo':'Seguir'}</Text>
        </Pressable>:null}
      </View>
      {item.caption?<Text style={{color:'#fff',lineHeight:20}} numberOfLines={3}>{item.caption}</Text>:null}
      <View style={{flexDirection:'row',justifyContent:'space-between',paddingRight:4,paddingTop:2}}>
        {btn(<MessageCircle size={26} color="#fff"/>,String(item.comments||''),
          ()=>router.push(`/post/${item.id}` as any))}
        {btn(<Repeat2 size={27} color={reposted?'#00BA7C':'#fff'}/>,String(reposts||''),async()=>{
          const next=!reposted; setReposted(next); setReposts(v=>v+(next?1:-1));
          try{ await repostPost(item.id); }catch{ setReposted(!next); setReposts(v=>v+(next?-1:1)); } })}
        {btn(<Heart size={26} color={liked?'#F4212E':'#fff'} fill={liked?'#F4212E':'transparent'}/>,
          String(likes||''),async()=>{ const next=!liked; setLiked(next); setLikes(v=>v+(next?1:-1));
            try{ await likePost(item.id); }catch{ setLiked(!next); setLikes(v=>v+(next?-1:1)); } })}
        {btn(<Bookmark size={25} color="#fff" fill={saved?'#fff':'transparent'}/>,saved?'Salvo':'Salvar',async()=>{
          const next=!saved; setSaved(next);
          try{ await bookmarkPost(item.id); }catch{ setSaved(!next); } })}
        {btn(muted?<VolumeX size={25} color="#fff"/>:<Volume2 size={25} color="#fff"/>,muted?'Sem som':'Som',()=>{
          const next=!muted; setMuted(next);
          // eslint-disable-next-line react-hooks/immutability -- player do expo-video é mutável por design
          try{ player.muted=next; }catch{} })}
        {btn(<ShareIcon size={25} color="#fff"/>,'Enviar',
          ()=>Share.share({message:postShareUrl(item.id)}).catch(()=>{}))}
      </View>
    </View>
  </View>;
}
export default function Shorts(){
  const {state,error,loading,refresh}=useAppState(); const insets=useSafeAreaInsets();
  useFocusEffect(React.useCallback(()=>{ refresh(true); },[])); const {height}=useWindowDimensions();
  const [index,setIndex]=useState(0);
  const onView=useRef(({viewableItems}:{viewableItems:any[]})=>{ if(viewableItems[0]) setIndex(viewableItems[0].index??0); }).current;
  return <View style={{flex:1,backgroundColor:'#000'}}>
    {state.shorts.length===0
      ?<View style={{flex:1,justifyContent:'center'}}><EmptyState title={loading&&!state.shorts.length?"Carregando vídeos…":"Nenhum vídeo curto agora"}
          body={error?'Não foi possível atualizar agora. Toque em tentar de novo.':'Publique um post com vídeo e ele passa aqui em tela cheia, deslizando para cima.'}/>
        <View style={{alignItems:'center',gap:12}}>
          <Pressable onPress={()=>router.push('/compor' as any)} style={{backgroundColor:'#eff3f4',borderRadius:999,height:42,paddingHorizontal:22,justifyContent:'center'}}>
            <Text style={{color:'#000',fontWeight:'800'}}>Publicar vídeo</Text></Pressable>
          {error?<Pressable onPress={()=>refresh()}><Text style={{color:'#8B8F98'}}>Tentar de novo</Text></Pressable>:null}
        </View></View>
      :<FlatList data={state.shorts} keyExtractor={s=>s.id} pagingEnabled showsVerticalScrollIndicator={false}
          snapToInterval={height} decelerationRate="fast" onViewableItemsChanged={onView} viewabilityConfig={{itemVisiblePercentThreshold:70}}
          renderItem={({item,index:i})=><ShortItem item={item} height={height} active={i===index}/>}/>}
    <Pressable onPress={()=>router.back()} hitSlop={10} style={{position:'absolute',top:insets.top+10,left:16,backgroundColor:'rgba(0,0,0,0.45)',borderRadius:999,padding:7}}>
      <ChevronLeft size={24} color="#fff"/></Pressable>
    <Text style={{position:'absolute',top:insets.top+18,left:64,color:'#fff',fontWeight:'800',fontSize:17}}>Shorts</Text>
  </View>;
}
