import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/state/nav';
import { BarChart3, CalendarClock, Check, Clapperboard, Code2, FileText, Globe, ImagePlus, Lock, MapPin, Megaphone, MoreHorizontal, Smile, Users, X, Zap } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Dropdown, Sheet } from '@/components/ui';
import { FeedVideo } from '@/components/FeedVideo';
import { createPost, deleteDraft, saveDraft, uploadMedia } from '@/api/client';
import type { PostMedia } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { numericText, radius, spacing, useTheme } from '@/theme';
import { OriginalVideoPreview } from '@/components/OriginalVideo';

interface Picked { uri:string; type:'image'|'video'; mimeType:string; fileName:string; gif?:boolean; }
export default function Compor(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const params=useLocalSearchParams<{quote?:string;communityId?:string;draftId?:string;draftText?:string;acao?:string}>();
  const quoted=params.quote?state.allPosts.find(x=>x.id===params.quote):undefined;
  const [pollOn,setPollOn]=useState(false); const [pollOpts,setPollOpts]=useState(['','']);
  const [coAuthors,setCoAuthors]=useState<string[]>([]); const [location,setLocation]=useState('');
  const [text,setText]=useState(params.draftText??''); const [busy,setBusy]=useState(false);
  const [discardOpen,setDiscardOpen]=useState(false); const [audOpen,setAudOpen]=useState(false); const [emojiOpen,setEmojiOpen]=useState(false); const [moreOpen,setMoreOpen]=useState(false);
  const [error,setError]=useState<string|null>(null); const [media,setMedia]=useState<Picked|null>(null);
  const [communityId,setCommunityId]=useState<string|null>(params.communityId??null);
  // Selos de divulgação (Ítalo): "Parceria paga" bem negrito, como escrito.
  const [disclosure,setDisclosure]=useState<string[]>([]);
  const toggleDisclosure=(d:string)=>setDisclosure(v=>v.includes(d)?v.filter(x=>x!==d):[...v,d]);
  const [audience,setAudience]=useState<'everyone'|'closeFriends'>('everyone');
  const myCommunities=state.communities.filter(c=>state.me&&c.memberIds.includes(state.me.id));
  const pick=async(kind:'image'|'video'|'gif')=>{ try{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted) return setError('Permita o acesso às fotos e vídeos para anexar mídia.');
    const r=await ImagePicker.launchImageLibraryAsync({
      mediaTypes:kind==='video'?['videos']:['images'],
      // GIF sem compressão: quality<1 achataria a animação em foto parada.
      quality:kind==='gif'?1:0.85,
      videoMaxDuration:180 });
    if(r.canceled||!r.assets?.[0]) return;
    const a=r.assets[0];
    const isGif=a.mimeType==='image/gif'||/\.gif$/i.test(a.fileName??a.uri);
    if(kind==='gif'&&!isGif)
      return setError('Esse arquivo não é um GIF. Toque em GIF e escolha um arquivo .gif da galeria.');
    setMedia({uri:a.uri,type:kind==='video'?'video':'image',gif:isGif,
      mimeType:isGif?'image/gif':(a.mimeType??(kind==='video'?'video/mp4':'image/jpeg')),
      fileName:a.fileName??`scorp-${Date.now()}.${kind==='video'?'mp4':isGif?'gif':'jpg'}`});
    setError(null);
    }catch{ setError('Não foi possível abrir a galeria agora.'); }
  };
  // Menu do FAB (apertar e segurar): foto/GIF/vídeo já abre a galeria
  // direto na escolha, uma vez só, depois da transição da tela.
  const autoPicked=useRef(false);
  useEffect(()=>{
    if(autoPicked.current) return;
    const kind=params.acao==='foto'?'image':params.acao==='video'?'video'
      :params.acao==='gif'?'gif':null;
    if(!kind) return;
    autoPicked.current=true;
    const t=setTimeout(()=>{ pick(kind); },380);
    return ()=>clearTimeout(t);
  },[params.acao]);
  const dirty=!!(text.trim()||media||pollOn||location.trim());
  const close=()=>{ if(dirty&&!busy) setDiscardOpen(true); else safeBack(); };
  const publish=async()=>{
    if(!signedIn) return setError('Entre na sua conta para publicar.');
    if(pollOn&&pollOpts.map(o=>o.trim()).filter(Boolean).length<2)
      return setError('A enquete precisa de pelo menos 2 opções preenchidas.');
    if(!text.trim()&&!media&&!quoted) return;
    setBusy(true); setError(null);
    try{
      let uploaded:PostMedia[]|undefined;
      if(media){ const url=await uploadMedia(media.uri,media.mimeType,media.fileName);
        uploaded=[{type:media.type,url}]; }
      await createPost(text.trim()+(disclosure.length?'\n\n'+disclosure.join(' · '):''),{media:uploaded,communityId:communityId??undefined,audience,
        quotePostId:quoted?.id,coAuthorIds:coAuthors,location:location.trim()||undefined,
        pollOptions:pollOn?pollOpts.map(o=>o.trim()).filter(Boolean):undefined});
      if(params.draftId) await deleteDraft(params.draftId).catch(()=>{});
      await refresh(); safeBack();
    }catch(e:any){ setError(e?.message??'Não foi possível publicar agora. Seu texto continua aqui.'); }
    finally{ setBusy(false); }
  };
  const limit=state.me?.premium?1000:280; // beneficio Premium
  const canPost=!!(text.trim()||media||quoted)&&!busy;
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={{flex:1}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:14,paddingHorizontal:16,height:52}}>
      <Pressable onPress={close} hitSlop={10} accessibilityLabel="Fechar composer"><X size={24} color={theme.text}/></Pressable>
      <View style={{flex:1}}/>
      <Pressable onPress={()=>router.push('/rascunhos' as any)} hitSlop={10} accessibilityLabel="Rascunhos">
        <Text style={{color:theme.text,fontWeight:'600',fontSize:14}}>Rascunhos</Text></Pressable>
      <Pressable onPress={publish} disabled={!canPost} accessibilityLabel="Postar"
        style={{backgroundColor:canPost?theme.publish:(theme.dark?'#3A3F44':theme.surfaceMuted),
          borderRadius:radius.pill,height:34,paddingHorizontal:18,alignItems:'center',justifyContent:'center'}}>
        {busy?<ActivityIndicator color={theme.publishText}/>
          :<Text style={{color:canPost?theme.publishText:theme.muted,fontWeight:'800',fontSize:15}}>Postar</Text>}
      </Pressable>
    </View>
    {error?<Text style={{color:theme.danger,paddingHorizontal:spacing.lg,paddingBottom:8,lineHeight:20}}>{error}</Text>:null}
    <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{paddingBottom:16}}>
    <View style={{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg}}>
      <Avatar user={state.me} size={40}/>
      <TextInput value={text} onChangeText={setText} placeholder="O que está acontecendo?" placeholderTextColor={theme.muted}
        multiline autoFocus={!params.acao} maxLength={limit} style={{flex:1,color:theme.text,fontSize:17,lineHeight:22,minHeight:96,textAlignVertical:'top'}}/>
    </View>
    <View style={{marginHorizontal:spacing.lg}}><OriginalVideoPreview text={text}/></View>
    {quoted?<View style={{marginHorizontal:spacing.lg,marginTop:12,backgroundColor:theme.surface,borderRadius:16,padding:16,gap:4}}>
      {!quoted.categoryFeed?<Text style={{color:theme.muted,fontSize:13,fontWeight:'700'}}>Citando @{quoted.author.username}</Text>:null}
      {quoted.text?<Text style={{color:theme.text,lineHeight:20}} numberOfLines={3}>{quoted.text}</Text>:null}
      {quoted.videoUrl?<FeedVideo url={quoted.videoUrl} poster={quoted.posterUrl??quoted.imageUrl} inline autoMount/>
        :quoted.imageUrl?<Image source={{uri:quoted.imageUrl}} style={{width:'100%',aspectRatio:16/9,borderRadius:12,backgroundColor:theme.surface}} contentFit="cover"/>:null}
    </View>:null}
    {pollOn?<View style={{paddingHorizontal:spacing.lg,paddingTop:12,gap:8}}>
      {pollOpts.map((o,i)=><View key={i} style={{flexDirection:'row',gap:8,alignItems:'center'}}>
        <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,
          backgroundColor:theme.surface,borderRadius:999,paddingLeft:14,paddingRight:8,height:44}}>
          <Pressable onPress={()=>pick('image')} hitSlop={8}
            accessibilityLabel={`Adicionar foto à opção ${i+1}`}>
            <ImagePlus size={18} color={theme.muted}/></Pressable>
          <TextInput value={o} placeholder={`Opção ${i+1}`} maxLength={60}
            onChangeText={v=>setPollOpts(pollOpts.map((x,j)=>j===i?v:x))} placeholderTextColor={theme.faint}
            style={{flex:1,color:theme.text,fontSize:15,paddingVertical:10}}/>
        </View>
        {pollOpts.length>2?<Pressable hitSlop={8} accessibilityLabel={`Remover opção ${i+1}`}
          onPress={()=>setPollOpts(pollOpts.filter((_,j)=>j!==i))}>
          <X size={19} color={theme.muted}/></Pressable>:null}
      </View>)}
      {pollOpts.length<4?<Pressable onPress={()=>setPollOpts([...pollOpts,''])} accessibilityLabel="Adicionar opção"
        style={{height:44,borderRadius:999,borderWidth:1,borderColor:theme.dark?'#536471':theme.border,
          alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Adicionar opção +</Text></Pressable>:null}
      <View style={{flexDirection:'row'}}><View style={{height:32,borderRadius:999,borderWidth:1,
        borderColor:theme.dark?'#536471':theme.border,paddingHorizontal:14,justifyContent:'center'}}>
        <Text style={{color:theme.muted,fontSize:13,fontWeight:'600'}}>Termina em 24 horas</Text></View></View>
    </View>:null}
    {media?<View style={{marginHorizontal:spacing.lg,marginTop:8}}>
      {media.type==='image'
        ?<Image source={{uri:media.uri}} style={{width:'100%',aspectRatio:16/10,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
        :<FeedVideo url={media.uri} inline autoMount/>}
      {media.gif?<View style={{position:'absolute',top:10,left:10,backgroundColor:'rgba(0,0,0,0.6)',
          borderRadius:6,paddingHorizontal:7,height:22,alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:'#fff',fontWeight:'900',fontSize:11,letterSpacing:0.5}}>GIF</Text></View>:null}
      <Pressable onPress={()=>setMedia(null)} hitSlop={8}
        style={{position:'absolute',top:10,right:10,backgroundColor:'rgba(0,0,0,0.6)',borderRadius:999,padding:8}}>
        <X size={18} color="#fff"/></Pressable>
    </View>:null}
    </ScrollView>
    {disclosure.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8,paddingHorizontal:16,paddingTop:8}}>
      {disclosure.map(d=><View key={d} style={{flexDirection:'row',alignItems:'center',gap:6,height:28,
          borderRadius:999,borderWidth:1,borderColor:d==='Parceria paga'?theme.text:theme.border,
          paddingLeft:12,paddingRight:8}}>
        {d==='Parceria paga'?<Megaphone size={14} color={theme.text}/>:null}
        <Text style={{color:theme.text,fontSize:13,fontWeight:d==='Parceria paga'?'900':'800'}}>{d}</Text>
        <Pressable onPress={()=>toggleDisclosure(d)} hitSlop={8} accessibilityLabel={`Remover ${d}`}>
          <X size={13} color={theme.muted}/></Pressable>
      </View>)}
    </View>:null}
    <View style={{flexDirection:'row',paddingHorizontal:16,paddingTop:8}}>
      <Pressable onPress={()=>setAudOpen(true)} accessibilityLabel="Quem pode responder"
        style={{flexDirection:'row',alignItems:'center',gap:6,height:28,borderRadius:999,borderWidth:1,
          borderColor:theme.dark?'#536471':theme.border,paddingHorizontal:12}}>
        {audience==='everyone'?<Globe size={14} color={theme.text}/>:<Lock size={14} color={theme.text}/>}
        <Text style={{color:theme.text,fontSize:13,fontWeight:'600'}}>
          {audience==='everyone'?'Todos podem responder':'Amigos próximos'}</Text>
      </Pressable>
    </View>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingVertical:10}}>
      <Pressable onPress={()=>pick('image')} hitSlop={8} accessibilityLabel="Anexar foto"><ImagePlus size={20} color={theme.muted}/></Pressable>
      <Pressable onPress={()=>pick('gif')} hitSlop={8} accessibilityLabel="Anexar GIF"
        style={{borderWidth:1.5,borderColor:media?.gif?theme.text:theme.muted,borderRadius:6,
          paddingHorizontal:4,height:20,alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:media?.gif?theme.text:theme.muted,fontWeight:'900',fontSize:10,
          letterSpacing:0.5}}>GIF</Text></Pressable>
      <Pressable onPress={()=>pick('video')} hitSlop={8} accessibilityLabel="Anexar vídeo curto"><Clapperboard size={20} color={theme.muted}/></Pressable>
      <Pressable onPress={()=>setEmojiOpen(true)} hitSlop={8} accessibilityLabel="Inserir emoji">
        <Smile size={20} color={theme.muted}/></Pressable>
      <Pressable onPress={()=>setPollOn(!pollOn)} hitSlop={8} accessibilityLabel="Adicionar enquete">
        <BarChart3 size={20} color={pollOn?theme.text:theme.muted}/></Pressable>
      <Pressable hitSlop={8} accessibilityLabel="Inserir código"
        onPress={()=>setText(v=>(v?v.replace(/\s+$/,'')+'\n\n':'')+'```\n\n```')}>
        <Code2 size={20} color={theme.muted}/></Pressable>
      <Pressable onPress={()=>router.push('/artigo-editor' as any)} hitSlop={8} accessibilityLabel="Escrever artigo">
        <FileText size={20} color={theme.muted}/></Pressable>
      <Pressable onPress={()=>setMoreOpen(true)} hitSlop={8} accessibilityLabel="Mais opções do post">
        <MoreHorizontal size={20} color={theme.muted}/></Pressable>
      <Pressable onPress={()=>setAudOpen(true)} hitSlop={8} accessibilityLabel="Quem pode ver">
        {audience==='everyone'?<Globe size={20} color={theme.muted}/>:<Lock size={20} color={theme.text}/>}</Pressable>
      <Text style={{flex:1,color:theme.faint,textAlign:'right',fontSize:13,...numericText}}>{text.length}/{limit}</Text>
    </View>
    <Sheet visible={moreOpen} onClose={()=>setMoreOpen(false)}>
      <View style={{gap:4}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:17}}>Mais opções</Text>
      </View>
    <View style={{paddingHorizontal:spacing.xl,paddingTop:16,gap:12}}>
      <View style={{gap:4}}>
        {(['Parceria paga','Feito com IA'] as const).map(d=><Pressable key={d}
          onPress={()=>toggleDisclosure(d)} accessibilityLabel={d}
          style={{flexDirection:'row',alignItems:'center',gap:14,minHeight:44}}>
          {d==='Parceria paga'?<Megaphone size={19} color={theme.text}/>:<Zap size={19} color={theme.text}/>}
          <Text style={{color:theme.text,fontSize:15,flex:1,
            fontWeight:d==='Parceria paga'?'900':'600'}}>{d}</Text>
          {disclosure.includes(d)?<Check size={17} color={theme.text}/>:null}
        </Pressable>)}
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
        <Text style={{color:theme.muted,fontWeight:'600',fontSize:13,paddingVertical:8}}>
          Quem pode ver: {audience==='everyone'?'Todos':'Amigos próximos'}</Text>
        {myCommunities.map(c=><Pressable key={c.id} onPress={()=>setCommunityId(communityId===c.id?null:c.id)}
          style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:communityId===c.id?theme.publish:theme.surfaceMuted,borderRadius:radius.pill,paddingVertical:8,paddingHorizontal:16}}>
          <Users size={14} color={communityId===c.id?theme.publishText:theme.text}/>
          <Text style={{color:communityId===c.id?theme.publishText:theme.text,fontWeight:'700',fontSize:13}}>{c.name}</Text></Pressable>)}
      </View>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
        <MapPin size={18} color={theme.muted}/>
        <TextInput value={location} onChangeText={setLocation} placeholder="Localização (opcional)"
          placeholderTextColor={theme.faint} style={{flex:1,color:theme.text,fontSize:14.5,paddingVertical:8}}/>
      </View>
      {state.suggestedUsers.length?<View style={{gap:8}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Colab (convite — só aparece com a permissão da pessoa, até 3)</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          {state.suggestedUsers.slice(0,12).map(u=>(
            <Pressable key={u.id} onPress={()=>setCoAuthors(coAuthors.includes(u.id)
                ?coAuthors.filter(i=>i!==u.id):coAuthors.length<3?[...coAuthors,u.id]:coAuthors)}
              style={{backgroundColor:coAuthors.includes(u.id)?theme.publish:theme.surfaceMuted,borderRadius:radius.pill,paddingVertical:8,paddingHorizontal:12}}>
              <Text style={{color:coAuthors.includes(u.id)?theme.publishText:theme.text,fontWeight:'700',fontSize:13}}>@{u.username}</Text>
            </Pressable>))}
        </View></View>:null}
      <View style={{flexDirection:'row',gap:16}}>
        <Pressable disabled={!text.trim()||busy} onPress={async()=>{ setBusy(true);
            try{ await saveDraft(text.trim()); await refresh(true); safeBack(); }
            catch(e:any){ setError(e?.message??'Não foi possível salvar o rascunho.'); } finally{ setBusy(false); } }}
          style={{flexDirection:'row',gap:8,alignItems:'center',opacity:!text.trim()?0.45:1}}>
          <FileText size={19} color={theme.text}/><Text style={{color:theme.text,fontWeight:'700'}}>Salvar rascunho</Text></Pressable>
        <Pressable disabled={!text.trim()||busy} onPress={async()=>{ setBusy(true);
            try{ await saveDraft(text.trim(),new Date(Date.now()+60*60*1000).toISOString());
              await refresh(true); safeBack(); }
            catch(e:any){ setError(e?.message??'Não foi possível agendar.'); } finally{ setBusy(false); } }}
          style={{flexDirection:'row',gap:8,alignItems:'center',opacity:!text.trim()?0.45:1}}>
          <CalendarClock size={19} color={theme.text}/><Text style={{color:theme.text,fontWeight:'700'}}>Agendar p/ daqui a 1h</Text></Pressable>
      </View>
    </View>
    {media?.type==='video'?<Text style={{color:theme.muted,paddingHorizontal:spacing.xl,paddingTop:8}}>
      Vídeos publicados aparecem em Vídeos curtos, em tela cheia.</Text>:null}
    </Sheet>
    <Sheet visible={emojiOpen} onClose={()=>setEmojiOpen(false)}>
      <View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:17}}>Emoji</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>
          {['😀','😂','😍','🔥','👏','🙏','😢','😮','👍','❤️','🎉','⚽'].map(e=>
            <Pressable key={e} accessibilityLabel={`Inserir ${e}`}
              onPress={()=>{ setText(v=>(v+e).slice(0,limit)); setEmojiOpen(false); }}
              style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}>
              <Text style={{fontSize:26}}>{e}</Text></Pressable>)}
        </View>
      </View>
    </Sheet>
    <Dropdown visible={audOpen} onClose={()=>setAudOpen(false)} items={[
      {label:'Todos podem ver',sub:'Qualquer pessoa na Scorp pode ver e responder',
        icon:<Globe size={18} color={theme.text}/>,
        selected:audience==='everyone',onPress:()=>setAudience('everyone')},
      {label:'Amigos próximos',sub:'Só quem está na sua lista de amigos próximos',
        icon:<Lock size={18} color={theme.text}/>,
        selected:audience==='closeFriends',onPress:()=>setAudience('closeFriends')}]}/>
    {/* Descartar post: salvar rascunho de verdade ou descartar. */}
    <Sheet visible={discardOpen} onClose={()=>setDiscardOpen(false)}>
      <View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:19}}>Descartar post?</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Você escreveu algo. Salve como rascunho para continuar depois, ou descarte.</Text>
        <Pressable disabled={busy||!text.trim()} accessibilityRole="button"
          onPress={async()=>{ setBusy(true);
            try{ await saveDraft(text.trim()); await refresh(true);
              setDiscardOpen(false); safeBack(); }
            catch(e:any){ setDiscardOpen(false);
              setError(e?.message??'Não foi possível salvar o rascunho.'); }
            finally{ setBusy(false); } }}
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:50,
            alignItems:'center',justifyContent:'center',opacity:!text.trim()?0.45:1}}>
          <Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>Salvar rascunho</Text>
        </Pressable>
        <Pressable disabled={busy} accessibilityRole="button"
          onPress={()=>{ setDiscardOpen(false); safeBack(); }}
          style={{backgroundColor:'transparent',borderWidth:1,borderColor:theme.border,borderRadius:radius.pill,height:50,
            alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:theme.danger,fontWeight:'700',fontSize:15}}>Descartar</Text>
        </Pressable>
        <Pressable onPress={()=>setDiscardOpen(false)} style={{alignItems:'center',paddingVertical:6}}>
          <Text style={{color:theme.muted,fontWeight:'700'}}>Continuar escrevendo</Text></Pressable>
      </View>
    </Sheet>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
