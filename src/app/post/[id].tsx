import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createPost } from '@/api/client';
import { PostCard } from '@/components/PostCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, EmptyState } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

function VideoBlock({url}:{url:string}){
  const player=useVideoPlayer(url,p=>{p.loop=true;});
  return <VideoView player={player} style={{width:'100%',aspectRatio:9/12,maxHeight:520,backgroundColor:'#000'}}
    contentFit="contain" nativeControls/>;
}
export default function PostAberto(){
  const {id}=useLocalSearchParams<{id:string}>(); const {theme}=useTheme();
  const {state,refresh,signedIn}=useAppState();
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{ refresh(true); },[]);
  const post=state.allPosts.find(p=>p.id===id);
  const replies=state.allPosts.filter(p=>p.replyToId===id)
    .sort((a,b)=>(Date.parse(a.createdAt??'')||0)-(Date.parse(b.createdAt??'')||0));
  const reply=async()=>{
    if(!signedIn) return router.push('/login' as any);
    if(!text.trim()||!post) return; setBusy(true); setNotice(null);
    try{ await createPost(text.trim(),{replyToId:post.id}); setText(''); await refresh(); }
    catch(e:any){ setNotice(e?.message??'Não foi possível responder agora.'); }
    finally{ setBusy(false); }
  };
  if(!post) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Post"/>
    <EmptyState title="Post não encontrado" body="Ele pode ter sido apagado. Volte e atualize o feed."/>
  </SafeAreaView>;
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Post"/>
    <FlatList data={replies} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:24}}
      ListHeaderComponent={<View>
        <PostCard post={post} onActionError={setNotice}/>
        {post.videoUrl?<VideoBlock url={post.videoUrl}/>:null}
        {post.media.filter(m=>m.type==='image').slice(1).map(m=>(
          <Image key={m.url} source={{uri:m.url}} style={{width:'100%',aspectRatio:16/10,backgroundColor:theme.surface}} contentFit="cover"/>))}
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,letterSpacing:0.6,paddingHorizontal:spacing.lg,paddingTop:18,paddingBottom:6}}>
          RESPOSTAS{replies.length?` · ${replies.length}`:''}</Text>
      </View>}
      renderItem={({item})=><PostCard post={item} onActionError={setNotice}/>}
      ListEmptyComponent={<EmptyState title="Sem respostas ainda" body="Seja a primeira pessoa a responder."/>}/>
    {notice?<Text style={{color:theme.muted,paddingHorizontal:spacing.lg,paddingBottom:6}}>{notice}</Text>:null}
    <View style={{flexDirection:'row',gap:10,alignItems:'center',padding:spacing.md,borderTopWidth:0.5,borderTopColor:theme.border}}>
      <Avatar user={state.me} size={36}/>
      <TextInput value={text} onChangeText={setText} placeholder="Responder…" placeholderTextColor={theme.faint}
        maxLength={280} style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,paddingHorizontal:16,paddingVertical:11,fontSize:15}}/>
      <Pressable onPress={reply} disabled={busy||!text.trim()}
        style={{backgroundColor:theme.publish,borderRadius:radius.pill,paddingVertical:10,paddingHorizontal:16,opacity:!text.trim()?0.45:1}}>
        {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>Responder</Text>}</Pressable>
    </View>
  </SafeAreaView>;
}
