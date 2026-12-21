import React, { useRef, useState } from 'react';
import { FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, Heart, MessageCircle, Share as ShareIcon } from 'lucide-react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Share } from 'react-native';
import { Avatar, EmptyState, Seals } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import type { ShortVideo } from '@/api/types';
import { spacing } from '@/theme';

/** Só vídeos curtos: fullscreen sem bordas/arredondamento, deslize vertical, botões visíveis. */
function ShortItem({item,height,active}:{item:ShortVideo;height:number;active:boolean}){
  const [liked,setLiked]=useState(false);
  const player=useVideoPlayer(item.videoUrl??'',p=>{p.loop=true; if(active) p.play();});
  React.useEffect(()=>{ try{ active?player.play():player.pause(); }catch{} },[active,player]);
  const btn=(icon:React.ReactNode,label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} style={{alignItems:'center',gap:4}}>{icon}
      <Text style={{color:'#fff',fontSize:12,fontWeight:'700'}}>{label}</Text></Pressable>);
  return <View style={{height,backgroundColor:'#000'}}>
    {item.videoUrl?<VideoView player={player} style={{position:'absolute',top:0,left:0,right:0,bottom:0}} contentFit="cover" nativeControls={false}/>
      :<View style={{flex:1,alignItems:'center',justifyContent:'center'}}><Text style={{color:'#8B8F98'}}>Vídeo indisponível</Text></View>}
    <View style={{position:'absolute',right:14,bottom:110,gap:22,alignItems:'center'}}>
      <Avatar user={item.author} size={46}/>
      {btn(<Heart size={30} color={liked?'#F4212E':'#fff'} fill={liked?'#F4212E':'transparent'}/>,String(item.likes+(liked?1:0)||''),()=>setLiked(v=>!v))}
      {btn(<MessageCircle size={29} color="#fff"/>,String(item.comments||''),()=>{})}
      {btn(<ShareIcon size={27} color="#fff"/>,'',()=>Share.share({message:item.caption??'Scørp'}).catch(()=>{}))}
    </View>
    <View style={{position:'absolute',left:spacing.lg,right:90,bottom:44,gap:6}}>
      <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
        <Text style={{color:'#fff',fontWeight:'800',fontSize:16}}>@{item.author.username}</Text><Seals user={item.author}/></View>
      {item.caption?<Text style={{color:'#fff',lineHeight:20}}>{item.caption}</Text>:null}
    </View>
  </View>;
}
export default function Shorts(){
  const {state,error}=useAppState(); const {height}=useWindowDimensions();
  const [index,setIndex]=useState(0);
  const onView=useRef(({viewableItems}:{viewableItems:any[]})=>{ if(viewableItems[0]) setIndex(viewableItems[0].index??0); }).current;
  return <View style={{flex:1,backgroundColor:'#000'}}>
    {state.shorts.length===0
      ?<View style={{flex:1,justifyContent:'center'}}><EmptyState title="Nenhum vídeo curto agora"
          body={error?'Não foi possível atualizar agora. Quando houver shorts, eles passam aqui em tela cheia.':'Quando houver shorts, eles passam aqui em tela cheia, deslizando para cima.'}/></View>
      :<FlatList data={state.shorts} keyExtractor={s=>s.id} pagingEnabled showsVerticalScrollIndicator={false}
          snapToInterval={height} decelerationRate="fast" onViewableItemsChanged={onView} viewabilityConfig={{itemVisiblePercentThreshold:70}}
          renderItem={({item,index:i})=><ShortItem item={item} height={height} active={i===index}/>}/>}
    <Pressable onPress={()=>router.back()} hitSlop={10} style={{position:'absolute',top:52,left:16,backgroundColor:'rgba(0,0,0,0.45)',borderRadius:999,padding:7}}>
      <ChevronLeft size={24} color="#fff"/></Pressable>
    <Text style={{position:'absolute',top:60,left:64,color:'#fff',fontWeight:'800',fontSize:17}}>Shorts</Text>
  </View>;
}
