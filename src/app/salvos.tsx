import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Bookmark } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PostCard } from '@/components/PostCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { loadFolders, type Folders } from '@/state/folders';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { spacing, useTheme } from '@/theme';

/** Itens salvos igual ao site: chips Todos + pastas deste aparelho;
 * a pasta filtra os salvos da conta. Prévia de vídeo só visível. */
export default function Salvos(){
  const {theme}=useTheme(); const {state,refresh}=useAppState();
  const vis=useVisiblePosts();
  const [folders,setFolders]=useState<Folders>({});
  const [pasta,setPasta]=useState('');
  useEffect(()=>{ refresh(true); },[refresh]);
  useFocusEffect(useCallback(()=>{ loadFolders().then(setFolders).catch(()=>{}); },[]));
  const saved=state.allPosts.filter(p=>p.bookmarked
    &&(!pasta||(folders[pasta]??[]).includes(p.id)));
  const chip=(label:string,on:boolean)=>(
    <Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:on}}
      accessibilityLabel={label==='Todos'?'Todos os salvos':`Pasta ${label}`}
      onPress={()=>setPasta(label==='Todos'?'':label)}
      style={{height:34,paddingHorizontal:14,borderRadius:999,borderWidth:1,
        borderColor:on?'transparent':theme.border,
        backgroundColor:on?theme.publish:'transparent',
        alignItems:'center',justifyContent:'center'}}>
      <Text style={{color:on?theme.publishText:theme.muted,fontSize:14,fontWeight:'600'}}>{label}</Text>
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Salvos"/>
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      style={{flexGrow:0}} contentContainerStyle={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:8}}>
      {chip('Todos',!pasta)}
      {Object.keys(folders).map(n=>chip(n,pasta===n))}
    </ScrollView>
    <FlatList data={saved} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:110}}
      onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
      renderItem={({item})=><PostCard post={item} hideCategoryAuthor previewActive={vis.visible.has(item.id)}/>}
      ListEmptyComponent={<EmptyState icon={<Bookmark size={30} color={theme.muted}/>}
        title={pasta?'Pasta vazia':'Nada salvo ainda'}
        body={pasta?'Salve um post e toque em Adicionar à pasta.':'Toque no marcador embaixo de um post para guardar aqui.'}/>}/>
  </SafeAreaView>;
}
