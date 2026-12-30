import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, Clock, ImagePlus, Star, X } from 'lucide-react-native';
import { createPost, registerView, uploadMedia } from '@/api/client';
import type { PostMedia } from '@/api/types';
import { PostCard } from '@/components/PostCard';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, Dropdown, EmptyState, Seals, Sheet } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { safePushAfterClose } from '@/state/nav';
import { numericText, radius, spacing, useTheme } from '@/theme';
import { OriginalVideoPreview } from '@/components/OriginalVideo';
import { useKeyboardHeight } from '@/state/keyboard';

const fullDate=(iso?:string)=>{
  if(!iso) return ''; const d=new Date(iso); if(Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'short',year:'numeric'});
};

/** Detalhe do post igual ao site: thread, estatísticas com listas de quem
 *  curtiu/repostou/salvou/viu, respostas encadeadas e responder com mídia. */
export default function PostAberto(){
  const {id}=useLocalSearchParams<{id:string}>(); const {theme}=useTheme(); const insets=useSafeAreaInsets();
  const {state,loading,error,refresh,signedIn}=useAppState(); const kb=useKeyboardHeight();
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [list,setList]=useState<null|{title:string;ids:string[]}>(null);
  const [sort,setSort]=useState<'recentes'|'populares'>('populares');
  const [showAll,setShowAll]=useState(false);
  const [openNested,setOpenNested]=useState<Set<string>>(new Set());
  const [sortSheet,setSortSheet]=useState(false);
  const [media,setMedia]=useState<{uri:string;type:'image'|'video';mimeType:string;fileName:string}|null>(null);
  useEffect(()=>{ refresh(true); if(id) registerView(id); },[id,refresh]);
  const post=state.allPosts.find(p=>p.id===id);
  const parent=post?.replyToId?state.allPosts.find(p=>p.id===post.replyToId):undefined;
  const replies=state.allPosts.filter(p=>p.replyToId===id)
    .sort((a,b)=>sort==='populares'?(b.likes+b.comments)-(a.likes+a.comments)
      :(Date.parse(b.createdAt??'')||0)-(Date.parse(a.createdAt??'')||0));
  const pick=async()=>{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted) return setNotice('Permita o acesso às fotos e vídeos para anexar mídia.');
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.85,videoMaxDuration:180});
    if(r.canceled||!r.assets?.[0]) return; const a=r.assets[0];
    const type=a.type==='video'?'video':'image';
    setMedia({uri:a.uri,type,mimeType:a.mimeType??(type==='video'?'video/mp4':'image/jpeg'),
      fileName:a.fileName??`scorp-${Date.now()}.${type==='video'?'mp4':'jpg'}`});
  };
  const reply=async()=>{
    if(!signedIn) return router.push('/login' as any);
    if((!text.trim()&&!media)||!post) return; setBusy(true); setNotice(null);
    try{
      let uploaded:PostMedia[]|undefined;
      if(media){ const url=await uploadMedia(media.uri,media.mimeType,media.fileName);
        uploaded=[{type:media.type,url}]; }
      await createPost(text.trim(),{replyToId:post.id,media:uploaded});
      setText(''); setMedia(null); await refresh();
    }catch(e:any){ setNotice(e?.message??'Não foi possível responder agora.'); }
    finally{ setBusy(false); }
  };
  if(!post) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader gradientBlur title="Post"/>
    {loading||!error&&state.allPosts.length===0
      ?<EmptyState title="Carregando post…" body="Buscando no servidor."/>
      :<EmptyState title="Post não encontrado" body={error??'Ele pode ter sido apagado. Volte e atualize o feed.'}/>}
  </SafeAreaView>;
  const stat=(label:string,count:number,ids:string[])=>(
    <Pressable onPress={()=>setList({title:label,ids})} hitSlop={6}
      style={{flexDirection:'row',gap:4,alignItems:'center'}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:14,...numericText}}>{count}</Text>
      <Text style={{color:theme.muted,fontSize:14}}>{label}</Text></Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={0} style={{flex:1,paddingBottom:Platform.OS==='android'?kb:0}}>
    <ScreenHeader gradientBlur title="Post"/>
    <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" data={showAll?replies:replies.slice(0,3)} keyExtractor={p=>p.id} contentContainerStyle={{paddingBottom:24}} windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
      ListHeaderComponent={<View>
        {parent?<><Text style={{color:theme.muted,fontSize:13,fontWeight:'700',paddingHorizontal:spacing.lg,paddingTop:12}}>
          Respondendo a @{parent.author.username}</Text>
          <PostCard post={parent} onActionError={setNotice}/></>:null}
        <PostCard post={post} onActionError={setNotice} detail/>
        <View style={{paddingHorizontal:spacing.lg,paddingTop:12,gap:12,paddingBottom:16}}>
          {post.createdAt?<Text style={{color:theme.muted,fontSize:15,lineHeight:20}}>
            {fullDate(post.createdAt)} · <Text style={{color:theme.text,fontWeight:'700',...numericText}}>{post.views}</Text> Visualizações</Text>:null}
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
            {stat('Curtidas',post.likes,post.likedByIds)}
            {stat('Reposts',post.reposts,post.repostedByIds)}
            {stat('Comentários',post.comments,replies.map(r=>r.author.id))}
            {stat('Salvos',post.bookmarks,post.bookmarkedByIds)}
            {stat('Visualizações',post.views,post.viewedByIds)}
          </View>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',
          paddingHorizontal:spacing.lg,paddingTop:16,paddingBottom:8}}>
          <Pressable onPress={()=>setSortSheet(true)} hitSlop={8}
            accessibilityRole="button" accessibilityLabel="Ordenar respostas"
            style={{flexDirection:'row',gap:4,alignItems:'center'}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:15}}>
              {sort==='populares'?'Relevante':'Mais recentes'}</Text>
            <ChevronDown size={16} color={theme.text}/></Pressable>
          <Text style={{color:theme.muted,fontWeight:'600',fontSize:13}}>
            {replies.length?<><Text style={numericText}>{replies.length}</Text>{` ${replies.length===1?'resposta':'respostas'}`}</>:''}</Text>
        </View>
      </View>}
      renderItem={({item})=>{
        const nested=state.allPosts.filter(p=>p.replyToId===item.id);
        const open=openNested.has(item.id);
        return <View>
          <PostCard post={item} onActionError={setNotice}/>
          {(open?nested:nested.slice(0,1)).map(n=><View key={n.id} style={{marginLeft:32}}>
            <PostCard post={n} onActionError={setNotice}/></View>)}
          {nested.length>1?<Pressable accessibilityRole="button"
              accessibilityLabel={open?'Ocultar respostas':'Mostrar respostas'}
              onPress={()=>setOpenNested(prev=>{ const next=new Set(prev);
                if(next.has(item.id)) next.delete(item.id); else next.add(item.id); return next; })}
              style={{marginLeft:32,paddingHorizontal:spacing.lg,paddingVertical:10}}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:14}}>
                {open?'Ocultar respostas':`Mostrar respostas · ${nested.length-1}`}</Text>
            </Pressable>:null}
        </View>; }}
      ListFooterComponent={replies.length>3&&!showAll
        ?<Pressable accessibilityRole="button" accessibilityLabel="Ver comentários"
            onPress={()=>setShowAll(true)}
            style={{alignItems:'center',paddingVertical:16}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:15}}>
              Ver comentários · {replies.length-3}</Text>
          </Pressable>
        :replies.length>3
        ?<Pressable accessibilityRole="button" accessibilityLabel="Mostrar menos comentários"
            onPress={()=>setShowAll(false)} style={{alignItems:'center',paddingVertical:16}}>
            <Text style={{color:theme.muted,fontWeight:'700',fontSize:14}}>Mostrar menos</Text>
          </Pressable>:undefined}
      ListEmptyComponent={<EmptyState title="Sem respostas ainda" body="Seja a primeira pessoa a responder."/>}/>
    {notice?<Text style={{color:theme.muted,paddingHorizontal:spacing.lg,paddingBottom:8}}>{notice}</Text>:null}
    <View style={{paddingHorizontal:spacing.lg}}><OriginalVideoPreview text={text}/></View>
    {media?<View style={{paddingHorizontal:spacing.lg,paddingBottom:8}}>
      {media.type==='image'
        ?<Image source={{uri:media.uri}} style={{width:120,aspectRatio:1,borderRadius:12,backgroundColor:theme.surface}} contentFit="cover"/>
        :<Text style={{color:theme.muted,fontWeight:'700'}}>Vídeo anexado</Text>}
      <Pressable onPress={()=>setMedia(null)} hitSlop={8}
        style={{position:'absolute',top:6,left:spacing.lg+104,backgroundColor:'rgba(0,0,0,0.6)',borderRadius:999,padding:4}}>
        <X size={15} color="#fff"/></Pressable>
    </View>:null}
    <View style={{flexDirection:'row',gap:12,alignItems:'center',paddingHorizontal:spacing.md,paddingTop:10,paddingBottom:(kb>0?10:insets.bottom+10),backgroundColor:theme.bg}}>
      <Avatar user={state.me} size={40}/>
      <Pressable onPress={pick} hitSlop={8} accessibilityLabel="Anexar foto ou vídeo">
        <ImagePlus size={24} color={theme.text}/></Pressable>
      <TextInput value={text} onChangeText={setText} placeholder="Postar sua resposta" placeholderTextColor={theme.faint}
        maxLength={280} style={{flex:1,backgroundColor:'transparent',color:theme.text,paddingHorizontal:4,paddingVertical:12,fontSize:15}}/>
      <Pressable onPress={reply} disabled={busy||(!text.trim()&&!media)}
        style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:36,paddingHorizontal:16,alignItems:'center',justifyContent:'center',opacity:!text.trim()&&!media?0.45:1}}>
        {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>Responder</Text>}</Pressable>
    </View>
    <Sheet visible={!!list} onClose={()=>setList(null)}>
      <View style={{gap:4}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:17,paddingBottom:8}}>{list?.title}</Text>
        {(list?.ids??[]).length===0?<Text style={{color:theme.muted,lineHeight:20}}>Ninguém por aqui ainda.</Text>:null}
        {[...new Set(list?.ids??[])].map(uid=>{ const u=state.users.find(x=>x.id===uid); if(!u) return null;
          return <Pressable key={uid} onPress={()=>{ setList(null); safePushAfterClose(`/perfil/${u.username}`); }}
            style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
            <Avatar user={u} size={40}/>
            <View style={{flex:1}}>
              <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
                <Text style={{color:theme.text,fontWeight:'800'}}>{u.name}</Text><Seals user={u}/></View>
              <Text style={{color:theme.muted}}>@{u.username}</Text>
            </View></Pressable>; })}
      </View>
    </Sheet>
    <Dropdown visible={sortSheet} onClose={()=>setSortSheet(false)} items={[
      {label:'Relevante',sub:'Respostas com mais curtidas primeiro',
        icon:<Star size={18} color={theme.text}/>,selected:sort==='populares',
        onPress:()=>setSort('populares')},
      {label:'Mais recentes',sub:'Da mais nova para a mais antiga',
        icon:<Clock size={18} color={theme.text}/>,selected:sort==='recentes',
        onPress:()=>setSort('recentes')}]}/>
  </KeyboardAvoidingView></SafeAreaView>;
}
