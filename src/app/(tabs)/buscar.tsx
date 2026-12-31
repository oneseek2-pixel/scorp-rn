import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { AudioLines, Radio, Search, Settings, SlidersHorizontal } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { clearRecentSearches, fetchAds, isEmptyPost, isTestAccount, saveRecentSearch, toggleFollow, type ScorpAd } from '@/api/client';
import { AdCard, HOUSE_AD } from '@/components/AdCard';
import { PostCard } from '@/components/PostCard';
import { Avatar, ConfirmSheet, Seals, Sheet, SkeletonPosts } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import { safePush } from '@/state/nav';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { showToast } from '@/components/Toast';

const CATS=['Assuntos do momento','Notícias','Esportes','Entretenimento'];
const QTABS=['Principal','Contas','Assuntos','Posts','Mídia'];
/** Sem acento/caixa: "joao" acha "João", "#futebol" e "futebol" acham o assunto. */
const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
/** Explorar como o site: avatar, busca em pílula com respiro do topo, Spaces, configurações. Sem Curtos/Vídeo aqui (a rota /shorts segue fora do Explorar); categorias em pílula suave, sem linha. */
export default function Buscar(){
  const {theme}=useTheme(); const {state,loading,error,refresh}=useAppState();
  const [followOverride,setFollowOverride]=useState<Record<string,boolean>>({}); const [q,setQ]=useState(''); const [cat,setCat]=useState(CATS[0]); const [qtab,setQtab]=useState(QTABS[0]); const vis=useVisiblePosts();
  // Busca avancada (folha): de quem, tipo, periodo e ordem — filtros reais
  const [advOpen,setAdvOpen]=useState(false); const [unfollow,setUnfollow]=useState<{id:string;username:string}|null>(null);
  const [fFrom,setFFrom]=useState('Todos'); const [fType,setFType]=useState('Todos');
  const [fPeriod,setFPeriod]=useState('Tudo'); const [fSort,setFSort]=useState('Recentes');
  const [now]=useState(()=>Date.now());
  // Anúncio vem do servidor (placement search); offline/erro fica o house Clash empacotado.
  const [ad,setAd]=useState<ScorpAd>(HOUSE_AD);
  useFocusEffect(useCallback(()=>{ let alive=true;
    fetchAds('search').then(r=>{ if(alive&&r.ads.length) setAd(r.ads[0]); }).catch(()=>{});
    return ()=>{ alive=false; }; },[]));
  const advActive=[fFrom,fType,fPeriod].filter(v=>v!=='Todos'&&v!=='Tudo').length+(fSort!=='Recentes'?1:0);
  const query=norm(q.trim()); const bare=query.replace(/^[@#]/,'');
  const users=useMemo(()=>state.users.filter(u=>(u.id===state.me?.id||!isTestAccount(u))&&(!bare||norm(u.name).includes(bare)||norm(u.username).includes(bare)||norm(u.bio??'').includes(bare))),[state,bare]);
  const posts=useMemo(()=>{
    let list=state.allPosts.filter(p=>!p.shortsOnly&&!isEmptyPost(p)&&(p.author.id===state.me?.id||!isTestAccount(p.author))&&(!bare
      ||norm(p.text).includes(bare)||norm(p.articleTitle??'').includes(bare)
      ||norm(p.articleBody??'').includes(bare)
      ||norm(p.author.username).includes(bare)||norm(p.author.name).includes(bare)));
    if(!query&&cat!=='Assuntos do momento'){
      const filtered=cat==='Notícias'?list.filter(p=>/not[ií]cia|jornal|governo|pol[ií]tica/i.test(p.text))
        :cat==='Esportes'?list.filter(p=>/futebol|jogo|gol|esporte|time/i.test(p.text))
        :list.filter(p=>p.media.length||/filme|m[uú]sica|show|live/i.test(p.text));
      // categoria sem nada não fica página vazia: mostra os recentes
      if(filtered.length) list=filtered;
    }
    if(query&&qtab==='Mídia') list=list.filter(p=>p.media.length||p.videoUrl);
    // filtros avancados valem com ou sem texto
    const meId=state.me?.id; const following=state.followEdges[meId??'']??[];
    if(fFrom==='Quem eu sigo') list=list.filter(p=>following.includes(p.author.id));
    if(fFrom==='Só eu') list=list.filter(p=>p.author.id===meId);
    if(fType==='Com mídia') list=list.filter(p=>p.media.length||p.videoUrl);
    if(fType==='Vídeos') list=list.filter(p=>p.videoUrl);
    if(fType==='Enquetes') list=list.filter(p=>p.poll);
    if(fType==='Só texto') list=list.filter(p=>!p.media.length&&!p.videoUrl);
    if(fPeriod!=='Tudo'){ const days=fPeriod==='Hoje'?1:fPeriod==='Esta semana'?7:30;
      list=list.filter(p=>{ const ts=Date.parse(p.createdAt??'');
        return Number.isFinite(ts)&&now-ts<=days*86400000; }); }
    if(fSort==='Populares') list=[...list].sort((a,b)=>(b.likes+b.comments+b.reposts)-(a.likes+a.comments+a.reposts));
    return list;
  },[state,query,bare,cat,qtab,fFrom,fType,fPeriod,fSort,now]);
  const trendCounts=useMemo(()=>{ const m=new Map<string,number>();
    for(const p of state.allPosts) if(!isTestAccount(p.author)) for(const tag of p.text.matchAll(/#[\p{L}0-9_]+/gu))
      m.set(tag[0],(m.get(tag[0])??0)+1);
    return m; },[state.allPosts]);
  const assuntos=useMemo(()=>{ const all=new Map<string,number>(trendCounts);
    for(const tr of state.trends) if(!all.has(tr)) all.set(tr,0);
    return [...all.entries()].filter(([tag])=>!bare||norm(tag.replace(/^#/,'')).includes(bare))
      .sort((a,b)=>b[1]-a[1]).slice(0,12); },[trendCounts,state.trends,bare]);
  const liveNow=state.spaces.filter(s=>s.status==='live');
  const liveStudio=state.liveStudio??{};
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingTop:16,paddingBottom:4}}>
      <Avatar user={state.me} size={32} onPress={()=>safePush('/menu')}/>
      <View style={{flex:1,height:40,flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:16}}>
        <Search size={18} color={theme.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar posts, nomes, #assuntos…" placeholderTextColor={theme.faint}
          style={{flex:1,color:theme.text,paddingVertical:12,fontSize:14.5}} returnKeyType="search" onSubmitEditing={()=>{ if(q.trim()) saveRecentSearch(q.trim()).catch(()=>{}); }}/>
      </View>
      <Pressable onPress={()=>setAdvOpen(true)} hitSlop={8}
        accessibilityLabel={advActive?`Filtros de busca, ${advActive} ativos`:'Filtros de busca'}
        style={{width:38,height:38,borderRadius:999,alignItems:'center',justifyContent:'center',
          backgroundColor:advActive?theme.publish:'transparent'}}>
        <SlidersHorizontal size={21} color={advActive?theme.publishText:theme.text}/>
        {advActive?<View style={{position:'absolute',top:-2,right:-2,minWidth:18,height:18,borderRadius:999,
          backgroundColor:theme.publishText,alignItems:'center',justifyContent:'center',paddingHorizontal:4}}>
          <Text style={{color:theme.publish,fontWeight:'800',fontSize:11}}>{advActive}</Text></View>:null}
      </Pressable>
      <Pressable onPress={()=>safePush('/spaces')} hitSlop={8} accessibilityLabel="Spaces"><AudioLines size={24} color={theme.text}/></Pressable>
      <Pressable onPress={()=>safePush('/configuracoes')} hitSlop={8} accessibilityLabel="Configurações"><Settings size={24} color={theme.text}/></Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0,borderBottomWidth:1,borderBottomColor:theme.border}}
      contentContainerStyle={{paddingHorizontal:spacing.sm,gap:0}}>
      {/* abas com traço; anúncio logo abaixo delas */}
      {(query?QTABS:CATS).map(c=>{ const active=(query?qtab:cat)===c; return <Pressable key={c}
        onPress={()=>query?setQtab(c):setCat(c)} accessibilityRole="tab" accessibilityState={{selected:active}}
        style={{height:48,justifyContent:'center',paddingHorizontal:16}}>
        <Text style={{color:active?theme.text:theme.muted,fontWeight:active?'800':'500',fontSize:15}}>{c}</Text>
        {/* Tab Indicator: mesma linha/cor, largura inteira da aba, 1px */}
        <View style={{position:'absolute',bottom:0,left:0,width:'100%',height:1,
          backgroundColor:active?theme.text:'transparent'}}/>
      </Pressable>; })}
    </ScrollView>
    {!query&&!state.me?.premium?<View style={{paddingHorizontal:spacing.lg,paddingTop:12}}>
      <AdCard ad={ad}/>
    </View>:null}
    {(loading||error)&&posts.length===0&&users.length===0?<><SkeletonPosts/>
      {error&&!loading?<Pressable onPress={()=>refresh()} style={{padding:16}}><Text style={{color:theme.muted,textAlign:'center',fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}</>
    : <FlatList data={query&&(qtab==='Contas'||qtab==='Assuntos')?[]:posts} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:168}} windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
        ListHeaderComponent={<View>
          {!query&&state.recentSearches.length?<View style={{paddingHorizontal:spacing.lg,paddingVertical:12,gap:8}}>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
              <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Buscas recentes</Text>
              <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel="Limpar buscas recentes"
                onPress={async()=>{ try{ await clearRecentSearches(); refresh(true); }
                  catch(e:any){ showToast(e?.message??'Não foi possível limpar agora.'); } }}>
                <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Limpar</Text>
              </Pressable>
            </View>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
              {state.recentSearches.map(r=><Pressable key={r} onPress={()=>setQ(r)}
                style={{backgroundColor:theme.surfaceMuted,borderRadius:999,paddingHorizontal:16,paddingVertical:8}}>
                <Text style={{color:theme.text,fontWeight:'700',fontSize:13}}>{r}</Text></Pressable>)}
            </View>
          </View>:null}
          {!query&&(liveStudio.isLive||liveNow.length)?<Pressable
            onPress={()=>safePush('/ao-vivo')} accessibilityRole="button" accessibilityLabel="Abrir ao vivo"
            style={{flexDirection:'row',alignItems:'center',gap:12,marginHorizontal:spacing.lg,
              marginTop:12,backgroundColor:'#1E2024',borderRadius:18,paddingHorizontal:16,paddingVertical:14}}>
            <View style={{width:9,height:9,borderRadius:5,backgroundColor:'#E5484D'}}/>
            <View style={{flex:1,minWidth:0}}>
              <Text style={{color:'#E5484D',fontWeight:'800',fontSize:12.5}}>AO VIVO AGORA</Text>
              <Text numberOfLines={1} style={{color:'#FFFFFF',fontWeight:'600',fontSize:15}}>
                {liveStudio.title||liveNow[0]?.title||'Live na Scorp'}</Text>
            </View>
            <Radio size={22} color="#FFFFFF"/>
          </Pressable>:null}
          {!query?<View style={{paddingHorizontal:spacing.lg,paddingTop:16,gap:2}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:17,paddingBottom:6}}>Tendências</Text>
            {!state.trends.length?<Text style={{color:theme.muted,fontSize:13.5,lineHeight:18,paddingBottom:4}}>
              Nenhum assunto agora.</Text>:null}
            {state.trends.slice(0,5).map((tr,i)=><Pressable key={tr} onPress={()=>setQ(tr)}
              accessibilityRole="button" accessibilityLabel={`Buscar ${tr}`}
              style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,paddingVertical:11,opacity:pressed?0.6:1})}>
              <Text style={{color:theme.faint,fontWeight:'700',fontSize:14,width:20}}>{i+1}</Text>
              <View style={{flex:1,minWidth:0}}>
                <Text style={{color:theme.text,fontWeight:'700',fontSize:15.5}}>{tr}</Text>
                <Text style={{color:theme.muted,fontSize:13}}>
                  {trendCounts.get(tr)?`${trendCounts.get(tr)} ${trendCounts.get(tr)===1?'post':'posts'}`:'Assunto do momento'}</Text>
              </View>
            </Pressable>)}
          </View>:null}
          {query&&(qtab==='Principal'||qtab==='Assuntos')&&assuntos.length?<View>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:20,paddingHorizontal:spacing.lg,paddingTop:16,paddingBottom:4}}>Assuntos</Text>
          {assuntos.slice(0,3).map(([tag,count])=><Pressable key={tag}
            onPress={()=>safePush(`/hashtag/${encodeURIComponent(tag.replace(/^#/,''))}`)}
            accessibilityRole="button" accessibilityLabel={`Assunto ${tag}`}
            style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,paddingHorizontal:spacing.lg,paddingVertical:11,opacity:pressed?0.6:1})}>
            <View style={{flex:1,minWidth:0}}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:15.5}}>{tag.startsWith('#')?tag:`#${tag}`}</Text>
              <Text style={{color:theme.muted,fontSize:13}}>{count?`${count} ${count===1?'post':'posts'}`:'Assunto do momento'}</Text>
            </View>
          </Pressable>)}</View>:null}
          {users.length&&(!query||qtab==='Principal'||qtab==='Contas')?<View>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:20,paddingHorizontal:spacing.lg,paddingTop:16,paddingBottom:4}}>{query?'Contas':'Quem seguir'}</Text>
          {(query?users.slice(0,3):users.filter(u=>u.id!==state.me?.id&&!isTestAccount(u)&&!((state.followEdges[state.me?.id??'']??[]).includes(u.id)||followOverride[u.id])).slice(0,3)).map(u=>(
          <Pressable key={u.id||u.username} onPress={()=>safePush(`/perfil/${u.username}`)}
            style={{flexDirection:'row',alignItems:'flex-start',gap:12,paddingHorizontal:spacing.lg,paddingVertical:12}}>
            <Avatar user={u} size={40}/><View style={{flex:1,minWidth:0}}>
              <View style={{flexDirection:'row',gap:4,alignItems:'center'}}><Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:15,flexShrink:1}}>{u.name}</Text><Seals user={u}/></View>
              <Text numberOfLines={1} style={{color:theme.muted,fontSize:15}}>@{u.username}</Text>{u.bio?<Text numberOfLines={1} style={{color:theme.text,fontSize:15,lineHeight:20}}>{u.bio}</Text>:null}</View>
            {state.me&&u.id!==state.me.id?(()=>{ const following=followOverride[u.id]??(state.followEdges[state.me.id]??[]).includes(u.id);
              return <Pressable accessibilityLabel={following?`Deixar de seguir @${u.username}`:`Seguir @${u.username}`}
                onPress={async()=>{ if(following){ setUnfollow({id:u.id,username:u.username}); return; }
                  const next=!following;
                  setFollowOverride(o=>({...o,[u.id]:next}));
                  try{ const done=await toggleFollow(u.id);
                    setFollowOverride(o=>({...o,[u.id]:done})); refresh(true); }
                  catch(e:any){ setFollowOverride(o=>({...o,[u.id]:following}));
                    showToast(e?.message??'Não foi possível seguir agora.'); } }}
                style={{flexShrink:0,backgroundColor:following?'transparent':theme.publish,borderRadius:999,
                  borderWidth:following?1:0,borderColor:theme.dark?'#536471':theme.border,
                  paddingHorizontal:16,height:32,alignItems:'center',justifyContent:'center'}}>
                <Text style={{color:following?theme.text:theme.publishText,fontWeight:'700',fontSize:14}}>
                  {following?'Seguindo':'Seguir'}</Text></Pressable>; })():null}
          </Pressable>))}</View>:null}
          {posts.length&&!(query&&(qtab==='Contas'||qtab==='Assuntos'))?<Text style={{color:theme.text,fontWeight:'800',fontSize:20,paddingHorizontal:spacing.lg,paddingTop:16,paddingBottom:4}}>Posts</Text>:null}</View>}
        onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
        renderItem={({item})=><PostCard post={item} hideCategoryAuthor previewActive={vis.visible.has(item.id)}/>}
        ListEmptyComponent={(users.length||assuntos.length)&&(!query||qtab!=='Posts'&&qtab!=='Mídia')?<View/>:<View style={{paddingHorizontal:spacing.lg,paddingVertical:16}}><Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>{query?'Nada encontrado. Tente outro nome, @ ou assunto.':'Nenhum assunto agora.'}</Text></View>}/>}
    <ConfirmSheet visible={!!unfollow} danger
      title={unfollow?`Deixar de seguir @${unfollow.username}?`:''}
      body="Os posts dessa conta saem do seu feed Seguindo."
      confirmLabel="Deixar de seguir"
      onConfirm={async()=>{ const t=unfollow; setUnfollow(null); if(!t) return;
        setFollowOverride(o=>({...o,[t.id]:false}));
        try{ await toggleFollow(t.id); refresh(true); }
        catch(e:any){ setFollowOverride(o=>({...o,[t.id]:true}));
          showToast(e?.message??'Não foi possível agora.'); } }}
      onClose={()=>setUnfollow(null)}/>
    <Sheet visible={advOpen} onClose={()=>setAdvOpen(false)}>
      <View style={{gap:18}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:19}}>Busca avançada</Text>
        {([['De quem',fFrom,setFFrom,['Todos','Quem eu sigo','Só eu']],
           ['Tipo',fType,setFType,['Todos','Com mídia','Vídeos','Enquetes','Só texto']],
           ['Período',fPeriod,setFPeriod,['Tudo','Hoje','Esta semana','Este mês']],
           ['Ordenar',fSort,setFSort,['Recentes','Populares']]] as const).map(([label,value,set,opts])=>(
          <View key={label} style={{gap:8}}>
            <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>{label}</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
              {opts.map(o=><Pressable key={o} onPress={()=>set(o)} accessibilityRole="button"
                accessibilityState={{selected:value===o}}
                style={{backgroundColor:value===o?theme.publish:theme.surfaceMuted,borderRadius:999,
                  paddingHorizontal:16,paddingVertical:9}}>
                <Text style={{color:value===o?theme.publishText:theme.text,fontWeight:'700',fontSize:13.5}}>{o}</Text>
              </Pressable>)}
            </View>
          </View>))}
        <Pressable onPress={()=>{ setFFrom('Todos'); setFType('Todos'); setFPeriod('Tudo'); setFSort('Recentes'); }}
          style={{alignItems:'center',paddingVertical:6}}>
          <Text style={{color:theme.muted,fontWeight:'700'}}>Limpar filtros</Text></Pressable>
        <Pressable onPress={()=>setAdvOpen(false)}
          style={{backgroundColor:theme.publish,borderRadius:999,height:50,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>
            Ver {posts.length} {posts.length===1?'resultado':'resultados'}</Text></Pressable>
      </View>
    </Sheet>
  </SafeAreaView>;
}
