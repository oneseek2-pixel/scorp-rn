import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { BarChart3, CalendarClock, Clapperboard, FileText, ImagePlus, MapPin, Users, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '@/components/ui';
import { FeedVideo } from '@/components/FeedVideo';
import { createPost, saveDraft, uploadMedia } from '@/api/client';
import type { PostMedia } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

interface Picked { uri:string; type:'image'|'video'; mimeType:string; fileName:string; }
export default function Compor(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const params=useLocalSearchParams<{quote?:string;communityId?:string}>();
  const quoted=params.quote?state.allPosts.find(x=>x.id===params.quote):undefined;
  const [pollOn,setPollOn]=useState(false); const [pollOpts,setPollOpts]=useState(['','']);
  const [coAuthors,setCoAuthors]=useState<string[]>([]); const [location,setLocation]=useState('');
  const [article,setArticle]=useState(false); const [articleTitle,setArticleTitle]=useState('');
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null); const [media,setMedia]=useState<Picked|null>(null);
  const [communityId,setCommunityId]=useState<string|null>(params.communityId??null);
  const [audience,setAudience]=useState<'everyone'|'closeFriends'>('everyone');
  const myCommunities=state.communities.filter(c=>state.me&&c.memberIds.includes(state.me.id));
  const pick=async(kind:'image'|'video')=>{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted) return setError('Permita o acesso às fotos e vídeos para anexar mídia.');
    const r=await ImagePicker.launchImageLibraryAsync({
      mediaTypes:kind==='video'?['videos']:['images'], quality:0.85,
      videoMaxDuration:180 });
    if(r.canceled||!r.assets?.[0]) return;
    const a=r.assets[0];
    setMedia({uri:a.uri,type:kind,mimeType:a.mimeType??(kind==='video'?'video/mp4':'image/jpeg'),
      fileName:a.fileName??`scorp-${Date.now()}.${kind==='video'?'mp4':'jpg'}`});
    setError(null);
  };
  const publish=async()=>{
    if(!signedIn) return setError('Entre na sua conta para publicar.');
    if(!text.trim()&&!media) return;
    setBusy(true); setError(null);
    try{
      let uploaded:PostMedia[]|undefined;
      if(media){ const url=await uploadMedia(media.uri,media.mimeType,media.fileName);
        uploaded=[{type:media.type,url}]; }
      await createPost(text.trim(),{media:uploaded,communityId:communityId??undefined,audience,
        quotePostId:quoted?.id,coAuthorIds:coAuthors,location:location.trim()||undefined,
        isArticle:article,articleTitle:articleTitle.trim(),
        pollOptions:pollOn?pollOpts.map(o=>o.trim()).filter(Boolean):undefined});
      await refresh(); router.back();
    }catch(e:any){ setError(e?.message??'Não foi possível publicar agora. Seu texto continua aqui.'); }
    finally{ setBusy(false); }
  };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:spacing.lg}}>
      <Pressable onPress={()=>router.back()} hitSlop={10}><X size={26} color={theme.text}/></Pressable>
      <Pressable onPress={publish} disabled={busy||(!text.trim()&&!media)}
        style={{backgroundColor:theme.publish,borderWidth:1,borderColor:theme.border,borderRadius:radius.pill,paddingVertical:9,paddingHorizontal:20,opacity:!text.trim()&&!media?0.45:1}}>
        {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>Publicar</Text>}
      </Pressable>
    </View>
    <View style={{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg}}>
      <Avatar user={state.me}/>
      <TextInput value={text} onChangeText={setText} placeholder="O que está acontecendo?" placeholderTextColor={theme.faint}
        multiline autoFocus maxLength={280} style={{flex:1,color:theme.text,fontSize:18,lineHeight:24,minHeight:120,textAlignVertical:'top'}}/>
    </View>
    {quoted?<View style={{marginHorizontal:spacing.lg,marginTop:10,borderWidth:1,borderColor:theme.border,borderRadius:16,padding:14,gap:4}}>
      <Text style={{color:theme.muted,fontSize:13,fontWeight:'700'}}>Citando @{quoted.author.username}</Text>
      <Text style={{color:theme.text,lineHeight:20}} numberOfLines={3}>{quoted.text}</Text></View>:null}
    {article?<View style={{paddingHorizontal:spacing.lg,paddingTop:10}}>
      <TextInput value={articleTitle} onChangeText={setArticleTitle} placeholder="Título do artigo"
        placeholderTextColor={theme.faint} style={{backgroundColor:theme.input,color:theme.text,borderRadius:12,paddingHorizontal:14,height:48,fontSize:16,fontWeight:'700'}}/>
    </View>:null}
    {pollOn?<View style={{paddingHorizontal:spacing.lg,paddingTop:12,gap:8}}>
      {pollOpts.map((o,i)=><TextInput key={i} value={o} placeholder={`Opção ${i+1}`}
        onChangeText={v=>setPollOpts(pollOpts.map((x,j)=>j===i?v:x))} placeholderTextColor={theme.faint}
        style={{backgroundColor:theme.input,color:theme.text,borderRadius:12,paddingHorizontal:14,height:46,fontSize:15}}/>)}
      {pollOpts.length<4?<Pressable onPress={()=>setPollOpts([...pollOpts,''])}>
        <Text style={{color:theme.text,fontWeight:'700'}}>Adicionar opção</Text></Pressable>:null}
    </View>:null}
    {media?<View style={{marginHorizontal:spacing.lg,marginTop:8}}>
      {media.type==='image'
        ?<Image source={{uri:media.uri}} style={{width:'100%',aspectRatio:16/10,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
        :<FeedVideo url={media.uri}/>}
      <Pressable onPress={()=>setMedia(null)} hitSlop={8}
        style={{position:'absolute',top:10,right:10,backgroundColor:'rgba(0,0,0,0.6)',borderRadius:999,padding:6}}>
        <X size={18} color="#fff"/></Pressable>
    </View>:null}
    <View style={{flexDirection:'row',alignItems:'center',gap:18,paddingHorizontal:spacing.xl,paddingTop:16}}>
      <Pressable onPress={()=>pick('image')} hitSlop={8} accessibilityLabel="Anexar foto"><ImagePlus size={24} color={theme.text}/></Pressable>
      <Pressable onPress={()=>pick('video')} hitSlop={8} accessibilityLabel="Anexar vídeo curto"><Clapperboard size={24} color={theme.text}/></Pressable>
      <Pressable onPress={()=>setPollOn(!pollOn)} hitSlop={8} accessibilityLabel="Adicionar enquete">
        <BarChart3 size={24} color={pollOn?theme.text:theme.muted}/></Pressable>
      <Pressable onPress={()=>setArticle(!article)} hitSlop={8} accessibilityLabel="Artigo longo">
        <FileText size={24} color={article?theme.text:theme.muted}/></Pressable>
      <Text style={{flex:1,color:theme.faint,textAlign:'right'}}>{text.length}/280</Text>
    </View>
    <View style={{paddingHorizontal:spacing.xl,paddingTop:14,gap:10}}>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
        <Pressable onPress={()=>setAudience(audience==='everyone'?'closeFriends':'everyone')}
          style={{backgroundColor:theme.button,borderRadius:radius.pill,paddingVertical:8,paddingHorizontal:14}}>
          <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:13}}>
            Quem pode ver: {audience==='everyone'?'Todos':'Amigos próximos'}</Text></Pressable>
        {myCommunities.map(c=><Pressable key={c.id} onPress={()=>setCommunityId(communityId===c.id?null:c.id)}
          style={{flexDirection:'row',gap:6,alignItems:'center',backgroundColor:communityId===c.id?theme.publish:theme.button,borderRadius:radius.pill,paddingVertical:8,paddingHorizontal:14}}>
          <Users size={14} color={communityId===c.id?theme.publishText:theme.buttonText}/>
          <Text style={{color:communityId===c.id?theme.publishText:theme.buttonText,fontWeight:'700',fontSize:13}}>{c.name}</Text></Pressable>)}
      </View>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
        <MapPin size={18} color={theme.muted}/>
        <TextInput value={location} onChangeText={setLocation} placeholder="Localização (opcional)"
          placeholderTextColor={theme.faint} style={{flex:1,color:theme.text,fontSize:14.5,paddingVertical:6}}/>
      </View>
      {state.suggestedUsers.length?<View style={{gap:8}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Colab (convite — só aparece com a permissão da pessoa, até 3)</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          {state.suggestedUsers.slice(0,12).map(u=>(
            <Pressable key={u.id} onPress={()=>setCoAuthors(coAuthors.includes(u.id)
                ?coAuthors.filter(i=>i!==u.id):coAuthors.length<3?[...coAuthors,u.id]:coAuthors)}
              style={{backgroundColor:coAuthors.includes(u.id)?theme.publish:theme.button,borderRadius:radius.pill,paddingVertical:7,paddingHorizontal:12}}>
              <Text style={{color:coAuthors.includes(u.id)?theme.publishText:theme.buttonText,fontWeight:'700',fontSize:13}}>@{u.username}</Text>
            </Pressable>))}
        </View></View>:null}
      <View style={{flexDirection:'row',gap:18}}>
        <Pressable disabled={!text.trim()||busy} onPress={async()=>{ setBusy(true);
            try{ await saveDraft(text.trim()); await refresh(true); router.back(); }
            catch(e:any){ setError(e?.message??'Não foi possível salvar o rascunho.'); } finally{ setBusy(false); } }}
          style={{flexDirection:'row',gap:7,alignItems:'center',opacity:!text.trim()?0.45:1}}>
          <FileText size={19} color={theme.text}/><Text style={{color:theme.text,fontWeight:'700'}}>Salvar rascunho</Text></Pressable>
        <Pressable disabled={!text.trim()||busy} onPress={async()=>{ setBusy(true);
            try{ await saveDraft(text.trim(),new Date(Date.now()+60*60*1000).toISOString());
              await refresh(true); router.back(); }
            catch(e:any){ setError(e?.message??'Não foi possível agendar.'); } finally{ setBusy(false); } }}
          style={{flexDirection:'row',gap:7,alignItems:'center',opacity:!text.trim()?0.45:1}}>
          <CalendarClock size={19} color={theme.text}/><Text style={{color:theme.text,fontWeight:'700'}}>Agendar p/ daqui a 1h</Text></Pressable>
      </View>
    </View>
    {media?.type==='video'?<Text style={{color:theme.muted,paddingHorizontal:spacing.xl,paddingTop:8}}>
      Vídeos publicados aparecem em Vídeos curtos, em tela cheia.</Text>:null}
    {error?<Text style={{color:theme.danger,padding:spacing.xl,lineHeight:20}}>{error}</Text>:null}
  </SafeAreaView>;
}
