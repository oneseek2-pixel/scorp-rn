import React, { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bell, Users } from 'lucide-react-native';
import Svg, { Path, Rect } from 'react-native-svg';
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
    width:logoIn.value*48,opacity:logoIn.value,
    transform:[{scale:0.6+logoIn.value*0.4}]}));
  const followIds=state.me?(state.followEdges[state.me.id]??[]):[];
  const liveSpaces=state.spaces.filter(s=>s.status==='live'&&!!s.hostId&&(s.hostId===state.me?.id||followIds.includes(s.hostId)));
  const posts=tab==='feed'?state.posts:state.followingPosts;
  // 3 cards bem pequenos empilhados: desenho exato do site
  // (funcoes.js enhanceFeedTabIcon), ao lado da aba ativa, descolado do texto
  const stackedCards=(color:string)=>(
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color}
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={2.5} y={9} width={12.5} height={12.5} rx={2.5}/>
      <Path d="M6 9V7A2.5 2.5 0 0 1 8.5 4.5H16A2.5 2.5 0 0 1 18.5 7v7.5A2.5 2.5 0 0 1 16 17h-1"/>
      <Path d="M10 4.5V4A2 2 0 0 1 12 2h7.5A2 2 0 0 1 21.5 4v7.5a2 2 0 0 1-2 2h-1"/>
    </Svg>);
  // Abas sem linha: ativa em pílula suave (surfaceMuted) + texto forte,
  // inativa apagada; ícone DEPOIS do texto (como no site), só na ativa,
  // com respiro de 9px. Espaço do ícone reservado p/ nada deslocar.
  const tabBtn=(key:'feed'|'seguindo',label:string)=>{
    const active=tab===key;
    const color=active?theme.text:theme.muted;
    return <Pressable key={key} onPress={()=>setTab(key)} hitSlop={6}
      accessibilityRole="tab" accessibilityState={{selected:active}}
      style={{flexDirection:'row',alignItems:'center',gap:9,height:38,paddingHorizontal:12,borderRadius:999,
        backgroundColor:active?theme.surfaceMuted:'transparent'}}>
      <Text style={{color,fontWeight:active?'600':'500',fontSize:15.5}}>{label}</Text>
      <View style={{width:18,height:18,alignItems:'center',justifyContent:'center',opacity:active?1:0}}>
        {key==='feed'?stackedCards(color):<Users size={18} color={color} strokeWidth={2}/>}
      </View>
    </Pressable>;
  };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:spacing.md,height:56}}>
      <Avatar user={state.me} size={34} onPress={()=>router.push('/menu' as any)}/>
      <View style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4}}>
        {tabBtn('feed','Seu feed')}
        <Animated.View style={[{alignItems:'center',justifyContent:'center',overflow:'hidden'},logoAnim]}>
          <Logo size={36}/>
        </Animated.View>
        {tabBtn('seguindo','Seguindo')}
      </View>
      <Pressable onPress={()=>router.push('/notificacoes' as any)} hitSlop={10}><Bell size={25} color={theme.text}/></Pressable>
    </View>
    {liveSpaces.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}}
      contentContainerStyle={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:8}}>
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
    {fromCache?<Text style={{color:theme.faint,textAlign:'center',padding:8,fontSize:12}}>Mostrando a última leitura salva — a Scorp não respondeu agora.</Text>:null}
    {(loading||error)&&posts.length===0?<><SkeletonPosts/>
      {error&&!loading?<Pressable onPress={()=>refresh()} style={{padding:16}}><Text style={{color:theme.muted,textAlign:'center',fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}</>
    : <FlatList data={posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
        windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6} removeClippedSubviews
        scrollEventThrottle={16}
        onScroll={e=>reportFeedScroll(e.nativeEvent.contentOffset.y)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={()=>refresh()} tintColor={theme.muted}/>}
        renderItem={({item})=><PostCard post={item} onActionError={setNotice} feed/>}
        ListEmptyComponent={<EmptyState title={tab==='feed'?'Nada por aqui ainda':'Você ainda não segue ninguém por aqui'}
          body={tab==='feed'?'Quando houver posts, eles aparecem aqui.':'Posts de quem você segue aparecem aqui.'}/>}/>}
    <SpaceSheet spaceId={spaceId} onClose={()=>setSpaceId(null)}/>
  </SafeAreaView>;
}
