import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BarChart3, ChartNoAxesColumn, Heart, MessageCircle, Repeat2 } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, GrayButton } from '@/components/ui';
import { SectionLabel, Tabs } from '@/components/common';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

/**
 * Análises com números reais do servidor, sem casca: período (7/28 dias
 * ou tudo) filtra seus posts pela data, engajamento = interações por
 * visualização, gráfico dos últimos posts e lista ordenada por alcance.
 * Nada inventado: sem post no período, o vazio diz isso.
 */
const PERIODS = ['7 dias', '28 dias', 'Tudo'] as const;
export default function Analises(){
  const {theme}=useTheme(); const {state,refresh,signedIn,loading}=useAppState();
  const [period,setPeriod]=useState<string>('28 dias');
  const [now]=useState(()=>Date.now());
  useEffect(()=>{ refresh(true); },[refresh]);
  const mine=useMemo(()=>state.allPosts.filter(p=>state.me&&p.author.id===state.me.id&&!p.replyToId),
    [state.allPosts,state.me]);
  const days=period==='7 dias'?7:period==='28 dias'?28:Infinity;
  const inPeriod=mine.filter(p=>{
    if(days===Infinity) return true;
    const t=Date.parse(p.createdAt??'');
    return Number.isFinite(t)&&now-t<=days*86400000;
  });
  const sum=(k:'likes'|'reposts'|'comments'|'views'|'bookmarks')=>
    inPeriod.reduce((a,p)=>a+(p[k]||0),0);
  const views=sum('views');
  const interactions=sum('likes')+sum('reposts')+sum('comments')+sum('bookmarks');
  const engagement=views>0?`${(interactions/views*100).toFixed(1).replace('.',',')}%`:'—';
  const byReach=[...inPeriod].sort((a,b)=>(b.views+b.likes*10)-(a.views+a.likes*10));
  const recent=[...inPeriod].slice(0,7);
  const maxViews=Math.max(1,...recent.map(p=>p.views));
  const fmt=(v:number)=>v.toLocaleString('pt-BR');

  const card=(label:string,v:string)=><View key={label}
    style={{flexBasis:'47%',flexGrow:1,backgroundColor:theme.surface,borderRadius:16,padding:16,gap:3}}>
    <Text style={{color:theme.text,fontWeight:'700',fontSize:23}}>{v}</Text>
    <Text style={{color:theme.muted,fontSize:13}}>{label}</Text></View>;

  if((loading||signedIn)&&!state.me) return <SafeAreaView edges={['top']}
      style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Análises"/>
    <EmptyState icon={<BarChart3 size={34} strokeWidth={1.5} color={theme.muted}/>}
      title="Carregando suas análises" body="Buscando seus números no servidor."/>
  </SafeAreaView>;
  if(!signedIn||!state.me) return <SafeAreaView edges={['top']}
      style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Análises"/>
    <View style={{padding:spacing.lg,gap:16,alignItems:'center'}}>
      <EmptyState icon={<BarChart3 size={34} strokeWidth={1.5} color={theme.muted}/>}
        title="Entre para ver suas análises"
        body="Visualizações, curtidas e engajamento dos seus posts, com números reais."/>
      <GrayButton label="Entrar" primary onPress={()=>router.push('/login' as any)}/>
    </View>
  </SafeAreaView>;

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Análises" subtitle={`@${state.me.username}`}/>
    <Tabs items={[...PERIODS]} value={period} set={setPeriod}/>
    <FlatList data={byReach} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      ListHeaderComponent={<View>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,padding:spacing.lg}}>
          {card('Visualizações',fmt(views))}
          {card('Engajamento',engagement)}
          {card('Curtidas',fmt(sum('likes')))}
          {card('Comentários',fmt(sum('comments')))}
          {card('Reposts',fmt(sum('reposts')))}
          {card('Salvos',fmt(sum('bookmarks')))}
          {card('Posts no período',fmt(inPeriod.length))}
          {card('Seguidores',fmt(state.me.followers??0))}
        </View>
        {recent.length?<View style={{marginHorizontal:spacing.lg,backgroundColor:theme.surface,
            borderRadius:20,padding:spacing.lg,gap:14}}>
          <Text style={{color:theme.text,fontWeight:'600',fontSize:16}}>
            Visualizações dos últimos posts</Text>
          <View style={{flexDirection:'row',alignItems:'flex-end',gap:8,height:110}}>
            {[...recent].reverse().map(p=>(
              <Pressable key={p.id} onPress={()=>router.push(`/post/${p.id}` as any)}
                accessibilityRole="button" accessibilityLabel={`Post com ${p.views} visualizações`}
                style={{flex:1,alignItems:'center',gap:6,justifyContent:'flex-end',height:'100%'}}>
                <Text style={{color:theme.muted,fontSize:12.5}}>{fmt(p.views)}</Text>
                <View style={{width:'100%',maxWidth:34,borderRadius:6,backgroundColor:theme.text,
                  height:Math.max(6,Math.round((p.views/maxViews)*72))}}/>
                <Text style={{color:theme.faint,fontSize:12.5}}>
                  {p.createdAt?new Date(p.createdAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}):''}</Text>
              </Pressable>))}
          </View>
        </View>:null}
        <SectionLabel>POSTS POR ALCANCE</SectionLabel>
      </View>}
      renderItem={({item:p})=><Pressable onPress={()=>router.push(`/post/${p.id}` as any)}
        accessibilityRole="button"
        style={({pressed})=>({paddingHorizontal:spacing.lg,paddingVertical:14,gap:8,
          opacity:pressed?0.65:1})}>
        <Text style={{color:theme.text,lineHeight:20,fontSize:15}} numberOfLines={2}>
          {p.articleTitle||p.text||(p.videoUrl?'Vídeo curto':'Mídia')}</Text>
        <View style={{flexDirection:'row',gap:18}}>
          {[[ChartNoAxesColumn,p.views],[Heart,p.likes],[MessageCircle,p.comments],[Repeat2,p.reposts]]
            .map(([Icon,v]:any,i:number)=>(
              <View key={i} style={{flexDirection:'row',alignItems:'center',gap:5}}>
                <Icon size={15} strokeWidth={1.8} color={theme.faint}/>
                <Text style={{color:theme.muted,fontSize:13}}>{fmt(v||0)}</Text>
              </View>))}
          <Text style={{color:theme.faint,fontSize:13}}>
            {p.createdAt?new Date(p.createdAt).toLocaleDateString('pt-BR'):''}</Text>
        </View>
      </Pressable>}
      ListEmptyComponent={<EmptyState icon={<BarChart3 size={30} color={theme.muted}/>}
        title={mine.length?'Nenhum post neste período':'Sem posts ainda'}
        body={mine.length?'Troque o período aqui em cima para ver posts mais antigos.'
          :'Publique algo e os números aparecem aqui.'}/>}/>
  </SafeAreaView>;
}
