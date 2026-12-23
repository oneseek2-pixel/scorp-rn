import React, { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bell, Users } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { SpaceSheet } from '@/components/SpaceSheet';
import { Avatar, EmptyState, Logo, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { reportFeedScroll, resetChrome } from '@/state/scrollChrome';
import { spacing, useTheme } from '@/theme';

/**
 * Home: topbar reduzida, só ícones e botões. "Seu feed"/"Seguindo" no lugar
 * da logo (centro); a logo continua lá e aparece segundos depois, abrindo
 * espaço entre os dois botões.
 */
export default function Home(){
  const {theme}=useTheme(); const {state,loading,error,fromCache,refresh}=useAppState();
  const [tab,setTab]=useState<'feed'|'seguindo'>('feed');
  const [notice,setNotice]=useState<string|null>(null); const [spaceId,setSpaceId]=useState<string|null>(null);
  const logoIn=useSharedValue(0);
  useFocusEffect(React.useCallback(()=>{
    resetChrome();
    logoIn.value=0;
    logoIn.value=withDelay(2200,withSpring(1,{damping:16,stiffness:180}));
  },[logoIn]));
  const logoAnim=useAnimatedStyle(()=>({
    width:logoIn.value*34,opacity:logoIn.value,
    transform:[{scale:0.6+logoIn.value*0.4}]}));
  const followIds=state.me?(state.followEdges[state.me.id]??[]):[];
  const liveSpaces=state.spaces.filter(s=>s.status==='live'&&!!s.hostId&&(s.hostId===state.me?.id||followIds.includes(s.hostId)));
  const posts=tab==='feed'?state.posts:state.followingPosts;
  // 3 cards bem pequenos empilhados (ícone do "Seu feed", desenhado com Views)
  const stackedCards=(color:string)=>(
    <View style={{width:16,height:16}}>
      <View style={{position:'absolute',left:4,top:0,width:10,height:12,borderRadius:3,
        borderWidth:1.4,borderColor:color,opacity:0.45}}/>
      <View style={{position:'absolute',left:2,top:2,width:10,height:12,borderRadius:3,
        borderWidth:1.4,borderColor:color,backgroundColor:theme.bg,opacity:0.75}}/>
      <View style={{position:'absolute',left:0,top:4,width:10,height:12,borderRadius:3,
        borderWidth:1.4,borderColor:color,backgroundColor:theme.bg}}/>
    </View>);
  // Abas sem linha nem caixa de fundo indicando: só o texto e, ao lado da
  // aba ativa, o ícone (espaço reservado sempre, para nada deslocar).
  const tabBtn=(key:'feed'|'seguindo',label:string)=>{
    const active=tab===key;
    const color=active?theme.text:theme.muted;
    return <Pressable key={key} onPress={()=>setTab(key)} hitSlop={6}
      accessibilityRole="tab" accessibilityState={{selected:active}}
      style={{flexDirection:'row',alignItems:'center',gap:6,height:34,paddingHorizontal:8}}>
      <View style={{width:16,height:16,alignItems:'center',justifyContent:'center',opacity:active?1:0}}>
        {key==='feed'?stackedCards(color):<Users size={16} color={color} strokeWidth={1.8}/>}
      </View>
      <Text style={{color,fontWeight:active?'600':'400',fontSize:14.5}}>{label}</Text>
    </Pressable>;
  };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:spacing.lg,height:48}}>
      <Avatar user={state.me} size={30} onPress={()=>router.push('/menu' as any)}/>
      <View style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4}}>
        {tabBtn('feed','Seu feed')}
        <Animated.View style={[{alignItems:'center',justifyContent:'center',overflow:'hidden'},logoAnim]}>
          <Logo size={24}/>
        </Animated.View>
        {tabBtn('seguindo','Seguindo')}
      </View>
      <Pressable onPress={()=>router.push('/notificacoes' as any)} hitSlop={10}><Bell size={23} color={theme.text}/></Pressable>
    </View>
    {liveSpaces.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}}
      contentContainerStyle={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:8,borderBottomWidth:0.5,borderBottomColor:theme.border}}>
      {liveSpaces.slice(0,5).map(s=>{ const host=state.users.find(u=>u.id===s.hostId); return (
        <Pressable key={s.id} onPress={()=>setSpaceId(s.id)}
          style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.surface,borderRadius:999,paddingHorizontal:12,height:36,maxWidth:260}}>
          <Avatar user={host} size={24}/>
          <View style={{width:8,height:8,borderRadius:4,backgroundColor:'#E5484D'}}/>
          <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:13.5,flexShrink:1}}>{s.title}</Text>
          <Text style={{color:theme.muted,fontSize:12.5}}>{s.participantIds.length} ouvindo</Text>
        </Pressable>); })}
    </ScrollView>:null}
    {notice?<Pressable onPress={()=>setNotice(null)} style={{backgroundColor:theme.surface,padding:12}}>
      <Text style={{color:theme.text,textAlign:'center'}}>{notice}</Text></Pressable>:null}
    {fromCache?<Text style={{color:theme.faint,textAlign:'center',padding:8,fontSize:12}}>Mostrando a última leitura salva — a Scørp não respondeu agora.</Text>:null}
    {(loading||error)&&posts.length===0?<><SkeletonPosts/>
      {error&&!loading?<Pressable onPress={()=>refresh()} style={{padding:16}}><Text style={{color:theme.muted,textAlign:'center',fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}</>
    : <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
        scrollEventThrottle={16}
        onScroll={e=>reportFeedScroll(e.nativeEvent.contentOffset.y)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={()=>refresh()} tintColor={theme.muted}/>}
        renderItem={({item})=><PostCard post={item} onActionError={setNotice} feed/>}
        ListEmptyComponent={<EmptyState title={tab==='feed'?'Nada por aqui ainda':'Você ainda não segue ninguém por aqui'}
          body={tab==='feed'?'Quando houver posts, eles aparecem aqui.':'Posts de quem você segue aparecem aqui.'}/>}/>}
    <SpaceSheet spaceId={spaceId} onClose={()=>setSpaceId(null)}/>
  </SafeAreaView>;
}
