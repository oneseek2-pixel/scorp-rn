import React, { useRef, useState } from 'react';
import { FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ChevronLeft, Heart, MessageCircle, Pause, Play, Share as ShareIcon, Volume2, VolumeX } from 'lucide-react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Share } from 'react-native';
import { Avatar, EmptyState, Seals } from '@/components/ui';
import { likePost } from '@/api/client';
import { useAppState } from '@/state/AppState';
import type { ShortVideo } from '@/api/types';
import { spacing } from '@/theme';

/** Só vídeos curtos: fullscreen sem bordas/arredondamento, deslize vertical, botões visíveis. */
function ShortItem({item,height,active}:{item:ShortVideo;height:number;active:boolean}){
  const [liked,setLiked]=useState(!!item.liked); const [playing,setPlaying]=useState(active); const [muted,setMuted]=useState(false);
  const player=useVideoPlayer(item.videoUrl??'',p=>{p.loop=true; if(active) p.play();});
  React.useEffect(()=>{ try{ active?player.play():player.pause(); }catch{} },[active,player]);
  React.useEffect(()=>{ const s=player.addListener('playingChange',({isPlaying})=>setPlaying(isPlaying));
    return ()=>s.remove(); },[player]);
  const toggle=()=>{ try{ playing?player.pause():player.play(); setPlaying(!playing); }catch{} };
  const btn=(icon:React.ReactNode,label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} style={{alignItems:'center',gap:4}}>{icon}
      <Text style={{color:'#fff',fontSize:12,fontWeight:'700'}}>{label}</Text></Pressable>);
  return <View style={{height,backgroundColor:'#000'}}>
    {item.videoUrl?<><VideoView player={player} style={{position:'absolute',top:0,left:0,right:0,bottom:0}} contentFit="cover" nativeControls={false} surfaceType="textureView"/>
      <Pressable onPress={toggle} accessibilityLabel={playing?'Pausar vídeo':'Tocar vídeo'}
        style={{position:'absolute',top:0,left:0,right:0,bottom:0,alignItems:'center',justifyContent:'center'}}>
        {!playing?<View style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:18}}>
          <Play size={34} color="#fff" fill="#fff"/></View>:null}
      </Pressable></>
      :<View style={{flex:1,alignItems:'center',justifyContent:'center'}}><Text style={{color:'#8B8F98'}}>Vídeo indisponível</Text></View>}
    <View style={{position:'absolute',right:14,bottom:110,gap:22,alignItems:'center'}}>
      <Avatar user={item.author} size={46} onPress={()=>router.push(`/perfil/${item.author.username}` as any)}/>
      {btn(<Heart size={30} color={liked?'#F4212E':'#fff'} fill={liked?'#F4212E':'transparent'}/>,String(item.likes+(liked?1:0)||''),async()=>{ const next=!liked; setLiked(next);
        try{ await likePost(item.id); }catch{ setLiked(!next); } })}
      {btn(<MessageCircle size={29} color="#fff"/>,String(item.comments||''),()=>router.push(`/post/${item.id}` as any))}
      {btn(<ShareIcon size={27} color="#fff"/>,'',()=>Share.share({message:item.caption??'Scørp'}).catch(()=>{}))}
      {btn(muted?<VolumeX size={27} color="#fff"/>:<Volume2 size={27} color="#fff"/>,'',()=>{
        const next=!muted; setMuted(next);
        // eslint-disable-next-line react-hooks/immutability -- player do expo-video é mutável por design
        try{ player.muted=next; }catch{} })}
      {btn(playing?<Pause size={27} color="#fff"/>:<Play size={27} color="#fff"/>,'',toggle)}
    </View>
    <View style={{position:'absolute',left:spacing.lg,right:90,bottom:44,gap:6}}>
      <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
        <Text style={{color:'#fff',fontWeight:'800',fontSize:16}}>@{item.author.username}</Text><Seals user={item.author}/></View>
      {item.caption?<Text style={{color:'#fff',lineHeight:20}}>{item.caption}</Text>:null}
    </View>
  </View>;
}
export default function Shorts(){
  const {state,error,loading,refresh}=useAppState();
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
    <Pressable onPress={()=>router.back()} hitSlop={10} style={{position:'absolute',top:52,left:16,backgroundColor:'rgba(0,0,0,0.45)',borderRadius:999,padding:7}}>
      <ChevronLeft size={24} color="#fff"/></Pressable>
    <Text style={{position:'absolute',top:60,left:64,color:'#fff',fontWeight:'800',fontSize:17}}>Shorts</Text>
  </View>;
}
