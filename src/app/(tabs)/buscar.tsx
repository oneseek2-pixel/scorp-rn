import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { AudioLines, Search, Settings } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isTestAccount, saveRecentSearch, toggleFollow } from '@/api/client';
import { PostCard } from '@/components/PostCard';
import { Avatar, EmptyState, Seals, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

const CATS=['Assuntos do momento','Notícias','Esportes','Entretenimento'];
const QTABS=['Principal','Contas','Posts','Mídia'];
/** Explorar como o site: avatar, busca em pílula com respiro do topo, Spaces, configurações. Sem Curtos/Vídeo aqui (a rota /shorts segue fora do Explorar); categorias em pílula suave, sem linha. */
export default function Buscar(){
  const {theme}=useTheme(); const {state,loading,error,refresh}=useAppState();
  const [followOverride,setFollowOverride]=useState<Record<string,boolean>>({}); const [q,setQ]=useState(''); const [cat,setCat]=useState(CATS[0]); const [qtab,setQtab]=useState(QTABS[0]); const [notice,setNotice]=useState<string|null>(null);
  const query=q.trim().toLowerCase();
  const users=useMemo(()=>state.users.filter(u=>!query||u.name.toLowerCase().includes(query)||u.username.toLowerCase().includes(query.replace(/^@/,''))),[state,query]);
  const posts=useMemo(()=>{
    let list=state.allPosts.filter(p=>!query||p.text.toLowerCase().includes(query)
      ||p.author.username.toLowerCase().includes(query.replace(/^@/,''))||p.author.name.toLowerCase().includes(query));
    if(!query&&cat!=='Assuntos do momento'){
      const filtered=cat==='Notícias'?list.filter(p=>/not[ií]cia|jornal|governo|pol[ií]tica/i.test(p.text))
        :cat==='Esportes'?list.filter(p=>/futebol|jogo|gol|esporte|time/i.test(p.text))
        :list.filter(p=>p.media.length||/filme|m[uú]sica|show|live/i.test(p.text));
      // categoria sem nada não fica página vazia: mostra os recentes
      if(filtered.length) list=filtered;
    }
    if(query&&qtab==='Mídia') list=list.filter(p=>p.media.length);
    return list;
  },[state,query,cat,qtab]);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingTop:16,paddingBottom:4}}>
      <Avatar user={state.me} size={32} onPress={()=>router.push('/menu' as any)}/>
      <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:16}}>
        <Search size={18} color={theme.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar pessoas, assuntos…" placeholderTextColor={theme.faint}
          style={{flex:1,color:theme.text,paddingVertical:12,fontSize:14.5}} returnKeyType="search" onSubmitEditing={()=>{ if(q.trim()) saveRecentSearch(q.trim()).catch(()=>{}); }}/>
      </View>
      <Pressable onPress={()=>router.push('/spaces' as any)} hitSlop={8} accessibilityLabel="Spaces"><AudioLines size={24} color={theme.text}/></Pressable>
      <Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} accessibilityLabel="Configurações"><Settings size={24} color={theme.text}/></Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}}
      contentContainerStyle={{paddingHorizontal:spacing.lg,gap:8,paddingVertical:8}}>
      {(query?QTABS:CATS).map(c=>{ const active=(query?qtab:cat)===c; return <Pressable key={c}
        onPress={()=>query?setQtab(c):setCat(c)} accessibilityRole="tab" accessibilityState={{selected:active}}
        style={{height:40,justifyContent:'center',paddingHorizontal:16,borderRadius:radius.pill,
          backgroundColor:active?theme.surfaceMuted:'transparent'}}>
        <Text style={{color:active?theme.text:theme.muted,fontWeight:active?'800':'500',fontSize:15}}>{c}</Text>
      </Pressable>; })}
    </ScrollView>
    {notice?<Pressable onPress={()=>setNotice(null)} style={{backgroundColor:theme.surface,padding:12}}><Text style={{color:theme.text,textAlign:'center'}}>{notice}</Text></Pressable>:null}
    {(loading||error)&&posts.length===0&&users.length===0?<><SkeletonPosts/>
      {error&&!loading?<Pressable onPress={()=>refresh()} style={{padding:16}}><Text style={{color:theme.muted,textAlign:'center',fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}</>
    : <FlatList data={query&&qtab==='Contas'?[]:posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:140}} windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
        ListHeaderComponent={<View>
          {!query&&state.recentSearches.length?<View style={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:8}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Buscas recentes</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
              {state.recentSearches.map(r=><Pressable key={r} onPress={()=>setQ(r)}
                style={{backgroundColor:theme.surfaceMuted,borderRadius:999,paddingHorizontal:16,paddingVertical:8}}>
                <Text style={{color:theme.text,fontWeight:'700',fontSize:13}}>{r}</Text></Pressable>)}
            </View>
          </View>:null}
          {!query&&state.trends.length?<View style={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:8}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Assuntos do momento</Text>
            {state.trends.slice(0,5).map(tr=><Pressable key={tr} onPress={()=>setQ(tr)}>
              <Text style={{color:theme.muted}}>{tr}</Text></Pressable>)}
          </View>:null}
          {users.length&&(!query||qtab==='Principal'||qtab==='Contas')?<View>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:16,paddingHorizontal:spacing.lg,paddingTop:12}}>{query?'Contas':'Quem seguir'}</Text>
          {(query?users:users.filter(u=>u.id!==state.me?.id&&!isTestAccount(u)&&!((state.followEdges[state.me?.id??'']??[]).includes(u.id)||followOverride[u.id])).slice(0,8)).map(u=>(
          <Pressable key={u.id||u.username} onPress={()=>router.push(`/perfil/${u.username}` as any)}
            style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:12}}>
            <Avatar user={u}/><View style={{flex:1,minWidth:0}}>
              <View style={{flexDirection:'row',gap:4,alignItems:'center'}}><Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',flexShrink:1}}>{u.name}</Text><Seals user={u}/></View>
              <Text numberOfLines={1} style={{color:theme.muted}}>@{u.username}</Text></View>
            {state.me&&u.id!==state.me.id?(()=>{ const following=followOverride[u.id]??(state.followEdges[state.me.id]??[]).includes(u.id);
              return <Pressable accessibilityLabel={following?`Deixar de seguir @${u.username}`:`Seguir @${u.username}`}
                onPress={async()=>{ const next=!following;
                  setFollowOverride(o=>({...o,[u.id]:next}));
                  try{ const done=await toggleFollow(u.id);
                    setFollowOverride(o=>({...o,[u.id]:done})); refresh(true); }
                  catch(e:any){ setFollowOverride(o=>({...o,[u.id]:following}));
                    setNotice(e?.message??'Não foi possível seguir agora.'); } }}
                style={{flexShrink:0,backgroundColor:following?theme.surfaceMuted:theme.publish,borderRadius:999,
                  paddingHorizontal:16,height:34,alignItems:'center',justifyContent:'center'}}>
                <Text style={{color:following?theme.text:theme.publishText,fontWeight:'700',fontSize:13}}>
                  {following?'Seguindo':'Seguir'}</Text></Pressable>; })():null}
          </Pressable>))}</View>:null}</View>}
        renderItem={({item})=><PostCard post={item} onActionError={setNotice}/>}
        ListEmptyComponent={users.length&&(!query||qtab!=='Posts'&&qtab!=='Mídia')?<View/>:<EmptyState title="Nada encontrado" body="Tente outro nome, @ ou assunto."/>}/>}
  </SafeAreaView>;
}
