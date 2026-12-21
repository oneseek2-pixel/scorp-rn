import React, { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { Avatar, EmptyState, Logo, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

/** Home do site: avatar (menu) · logo · sino; "Seu feed"/"Seguindo" separados, + à direita. */
export default function Home(){
  const {theme}=useTheme(); const {state,loading,error,fromCache,refresh}=useAppState();
  const [tab,setTab]=useState<'feed'|'seguindo'>('feed');
  const [notice,setNotice]=useState<string|null>(null);
  const posts=tab==='feed'?state.posts:state.followingPosts;
  const tabBtn=(key:'feed'|'seguindo',label:string)=>(
    <Pressable key={key} onPress={()=>setTab(key)} style={{flex:1,alignItems:'center',justifyContent:'center',height:50}}>
      <Text style={{color:tab===key?theme.text:theme.muted,fontWeight:tab===key?'800':'500',fontSize:15}}>{label}</Text>
      {tab===key?<View style={{position:'absolute',bottom:0,height:3,width:64,borderRadius:2,backgroundColor:theme.tabIndicator}}/>:null}
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:spacing.lg,height:56}}>
      <Avatar user={state.me} size={32} onPress={()=>router.push('/menu' as any)}/>
      <Logo size={30}/>
      <Pressable onPress={()=>router.push('/notificacoes' as any)} hitSlop={10}><Bell size={24} color={theme.text}/></Pressable>
    </View>
    <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:0.5,borderBottomColor:theme.border}}>
      {tabBtn('feed','Seu feed')}{tabBtn('seguindo','Seguindo')}
    </View>
    {notice?<Pressable onPress={()=>setNotice(null)} style={{backgroundColor:theme.surface,padding:12}}>
      <Text style={{color:theme.text,textAlign:'center'}}>{notice}</Text></Pressable>:null}
    {fromCache?<Text style={{color:theme.faint,textAlign:'center',padding:8,fontSize:12}}>Mostrando a última leitura salva — a Scørp não respondeu agora.</Text>:null}
    {(loading||error)&&posts.length===0?<><SkeletonPosts/>
      {error&&!loading?<Pressable onPress={()=>refresh()} style={{padding:16}}><Text style={{color:theme.muted,textAlign:'center',fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}</>
    : <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={()=>refresh()} tintColor={theme.muted}/>}
        renderItem={({item})=><PostCard post={item} onActionError={setNotice} feed/>}
        ListEmptyComponent={<EmptyState title={tab==='feed'?'Nada por aqui ainda':'Você ainda não segue ninguém por aqui'}
          body={tab==='feed'?'Quando houver posts, eles aparecem aqui.':'Posts de quem você segue aparecem aqui.'}/>}/>}
  </SafeAreaView>;
}
