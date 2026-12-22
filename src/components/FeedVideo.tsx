import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react-native';

/**
 * Vídeo no feed igual ao site: miniatura (primeiro quadro/poster) com
 * mini play por cima; tocar toca inline no próprio card (play/pause),
 * botão de som e tela cheia. Sem caixa preta vazia.
 */
export function FeedVideo({url,poster}:{url:string;poster?:string}){
  const [playing,setPlaying]=useState(false);
  const [muted,setMuted]=useState(true);
  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(false);
  // proporção real do arquivo (nada de caixa fixa cortando/esticando o vídeo)
  const [aspect,setAspect]=useState(16/10);
  const [boxW,setBoxW]=useState(0);
  const viewRef=useRef<VideoView>(null);
  const player=useVideoPlayer(url,p=>{ p.loop=true; p.muted=true; });
  useEffect(()=>{
    const applySize=(w?:number,h?:number)=>{ if(w&&h&&w>0&&h>0)
      setAspect(Math.min(2.4,Math.max(0.4,w/h))); };
    try{ applySize(player.videoTrack?.size?.width,player.videoTrack?.size?.height); }catch{}
    const subs=[
      player.addListener('playingChange',({isPlaying})=>setPlaying(isPlaying)),
      player.addListener('statusChange',({status})=>{
        setLoading(status==='loading');
        setFailed(status==='error');
      }),
      player.addListener('videoTrackChange',({videoTrack})=>applySize(videoTrack?.size?.width,videoTrack?.size?.height)),
      player.addListener('sourceLoad',({availableVideoTracks})=>{
        const t=availableVideoTracks?.[0]; applySize(t?.size?.width,t?.size?.height); }),
    ];
    return ()=>subs.forEach(s=>s.remove());
  },[player]);
  const toggle=()=>{ try{ playing?player.pause():player.play(); }catch{} };
  const toggleMute=()=>{ const next=!muted; setMuted(next);
    // eslint-disable-next-line react-hooks/immutability -- player do expo-video é mutável por design
    try{ player.muted=next; }catch{} };
  // largura cheia; vídeo vertical alto encolhe mantendo a proporção (sem barra, sem corte)
  const maxH=540;
  const w=boxW?Math.min(boxW,maxH*aspect):undefined;
  return <View onLayout={e=>setBoxW(e.nativeEvent.layout.width)} style={{width:'100%',marginTop:8,alignItems:'center'}}>
   <View style={{width:w??'100%',aspectRatio:aspect,borderRadius:16,backgroundColor:'#000',overflow:'hidden'}}>
    {poster&&loading?<Image source={{uri:poster}} style={{position:'absolute',top:0,left:0,right:0,bottom:0}} contentFit="contain"/>:null}
    <VideoView ref={viewRef} player={player} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}
      contentFit="contain" nativeControls={false} surfaceType="textureView"
      fullscreenOptions={{enable:true}}/>
    <Pressable onPress={toggle} accessibilityLabel={playing?'Pausar vídeo':'Tocar vídeo'}
      style={{position:'absolute',top:0,left:0,right:0,bottom:0,alignItems:'center',justifyContent:'center'}}>
      {loading&&!failed?<ActivityIndicator color="#fff" size="large"/>:null}
      {!playing&&!loading&&!failed?<View style={{position:'absolute',left:'50%',top:'50%',width:62,height:62,
        marginLeft:-31,marginTop:-31,backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,
        alignItems:'center',justifyContent:'center'}}>
        <Play size={30} color="#fff" fill="#fff" style={{marginLeft:4}}/></View>:null}
      {failed?<View style={{alignItems:'center',gap:8,padding:16}}>
        <Text style={{color:'#fff',fontWeight:'700',textAlign:'center'}}>Não deu para carregar o vídeo</Text>
        <Text style={{color:'rgba(255,255,255,0.75)',fontSize:13}}>Toque para tentar de novo</Text></View>:null}
    </Pressable>
    <View style={{position:'absolute',left:10,bottom:10,backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,
      paddingHorizontal:12,paddingVertical:4,flexDirection:'row',gap:4,alignItems:'center'}}>
      {playing?<Pause size={13} color="#fff" fill="#fff"/>:null}
      <Text style={{color:'#fff',fontSize:12,fontWeight:'700'}}>Vídeo</Text>
    </View>
    <View style={{position:'absolute',right:10,bottom:10,flexDirection:'row',gap:8}}>
      <Pressable onPress={toggleMute} hitSlop={8} accessibilityLabel={muted?'Ativar som':'Silenciar'}
        style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}>
        {muted?<VolumeX size={17} color="#fff"/>:<Volume2 size={17} color="#fff"/>}
      </Pressable>
      <Pressable onPress={()=>viewRef.current?.enterFullscreen().catch(()=>{})} hitSlop={8}
        accessibilityLabel="Vídeo em tela cheia"
        style={{backgroundColor:'rgba(0,0,0,0.55)',borderRadius:999,padding:8}}>
        <Maximize2 size={17} color="#fff"/>
      </Pressable>
    </View>
   </View>
  </View>;
}
