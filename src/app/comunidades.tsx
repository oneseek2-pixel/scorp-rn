import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Camera, Plus, Users } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { EmptyState, Sheet } from '@/components/ui';
import { Field, GrayBtn, Notice, PrimaryBtn, Tabs } from '@/components/common';
import { createCommunity, toggleCommunity, uploadMedia } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

export default function Comunidades(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [tab,setTab]=useState('Descobrir'); const [notice,setNotice]=useState<string|null>(null);
  const [open,setOpen]=useState(false); const [name,setName]=useState(''); const [desc,setDesc]=useState(''); const [busy,setBusy]=useState(false);
  const [rules,setRules]=useState(''); const [category,setCategory]=useState('Geral');
  const [privacy,setPrivacy]=useState('publica'); const [banner,setBanner]=useState(''); const [avatar,setAvatar]=useState('');
  const pick=async(kind:'banner'|'avatar')=>{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setNotice('Permita o acesso às fotos.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.85,allowsEditing:true,aspect:kind==='banner'?[3,1]:[1,1]});
    if(r.canceled||!r.assets?.[0]) return; const a=r.assets[0]; setBusy(true);
    try{ const url=await uploadMedia(a.uri,a.mimeType??'image/jpeg',a.fileName??`${kind}-${Date.now()}.jpg`);
      if(kind==='banner') setBanner(url); else setAvatar(url); setNotice('Imagem enviada.'); }
    catch(e:any){ setNotice(e?.message??'Não foi possível enviar a imagem.'); } finally{ setBusy(false); } };
  useEffect(()=>{ refresh(true); },[]);
  const me=state.me?.id;
  const list=tab==='Suas comunidades'?state.communities.filter(c=>me&&c.memberIds.includes(me)):state.communities;
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Comunidades" right={signedIn?<Pressable onPress={()=>setOpen(true)} hitSlop={8}
      style={{backgroundColor:theme.button,borderRadius:999,padding:8}}><Plus size={20} color={theme.text}/></Pressable>:undefined}/>
    <Tabs items={['Descobrir','Suas comunidades']} value={tab} set={setTab}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={list} keyExtractor={c=>c.id} contentContainerStyle={{paddingBottom:110}}
      renderItem={({item:c})=>{ const joined=!!me&&c.memberIds.includes(me);
        const posts=state.allPosts.filter(p=>p.communityId===c.id);
        return <View style={{paddingHorizontal:spacing.lg,paddingVertical:16,gap:8,borderBottomWidth:0.5,borderBottomColor:theme.border}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
            {c.avatarUrl?<Image source={{uri:c.avatarUrl}} style={{width:48,height:48,borderRadius:14,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
            :<View style={{width:48,height:48,borderRadius:14,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
              <Users size={24} color={theme.text}/></View>}
            <Pressable style={{flex:1}} onPress={()=>router.push(`/comunidade/${c.id}` as any)}><Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>{c.name}</Text>
              <Text style={{color:theme.muted,fontSize:13}}>{c.memberIds.length} membros · {posts.length} posts</Text></Pressable>
            <GrayBtn label={joined?'Participando':'Participar'} onPress={()=>{
              if(!signedIn) return router.push('/login' as any);
              run(async()=> (await toggleCommunity(c.id))?`Você entrou em ${c.name}.`:`Você saiu de ${c.name}.`); }}/>
          </View>
          {c.description?<Text style={{color:theme.muted,lineHeight:19}}>{c.description}</Text>:null}
          {posts.slice(0,2).map(p=><Pressable key={p.id} onPress={()=>router.push(`/post/${p.id}` as any)}>
            <Text style={{color:theme.text,lineHeight:19}} numberOfLines={2}><Text style={{fontWeight:'800'}}>@{p.author.username}</Text> {p.text}</Text></Pressable>)}
        </View>; }}
      ListEmptyComponent={<EmptyState icon={<Users size={30} color={theme.muted}/>}
        title={tab==='Descobrir'?'Nenhuma comunidade ainda':'Você não participa de nenhuma'}
        body="Crie a primeira comunidade ou participe de uma para ver os posts dela aqui."/>}/>
    <Sheet visible={open} onClose={()=>setOpen(false)}><View style={{gap:16}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Criar comunidade</Text>
      <Pressable onPress={()=>pick('banner')} disabled={busy}>
        {banner?<Image source={{uri:banner}} style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
        :<View style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.bannerEmpty,alignItems:'center',justifyContent:'center',gap:8}}>
          <Camera size={24} color={theme.muted}/><Text style={{color:theme.muted,fontWeight:'700'}}>Adicionar banner</Text></View>}
      </Pressable>
      <Pressable onPress={()=>pick('avatar')} disabled={busy} style={{alignSelf:'flex-start'}}>
        {avatar?<Image source={{uri:avatar}} style={{width:72,height:72,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
        :<View style={{width:72,height:72,borderRadius:16,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
          <Camera size={24} color={theme.muted}/></View>}
      </Pressable>
      <Field label="Nome" value={name} set={setName} ph="Nome da comunidade"/>
      <Field label="Descrição" value={desc} set={setDesc} ph="Sobre o que é?" multiline/>
      <Field label="Regras" value={rules} set={setRules} ph="Regras da comunidade (uma por linha)" multiline/>
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Categoria</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
        {['Geral','Notícias','Esportes','Entretenimento','Tecnologia','Música','Games','Humor'].map(c=>
          <Pressable key={c} onPress={()=>setCategory(c)}
            style={{backgroundColor:category===c?theme.publish:theme.button,borderRadius:999,paddingHorizontal:16,paddingVertical:8}}>
            <Text style={{color:category===c?theme.publishText:theme.buttonText,fontWeight:'700',fontSize:13}}>{c}</Text></Pressable>)}
      </View>
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Privacidade</Text>
      <View style={{flexDirection:'row',gap:8}}>
        {[['publica','Pública'],['restrita','Restrita'],['privada','Privada']].map(([v,l])=>
          <Pressable key={v} onPress={()=>setPrivacy(v)}
            style={{backgroundColor:privacy===v?theme.publish:theme.button,borderRadius:999,paddingHorizontal:16,paddingVertical:8}}>
            <Text style={{color:privacy===v?theme.publishText:theme.buttonText,fontWeight:'700',fontSize:13.5}}>{l}</Text></Pressable>)}
      </View>
      <PrimaryBtn label="Criar comunidade" busy={busy} disabled={!name.trim()} onPress={()=>run(async()=>{
        await createCommunity(name.trim(),desc.trim(),{rules:rules.trim(),category,privacy,
          ...(banner?{banner}:{}),...(avatar?{avatar}:{})});
        setOpen(false); setName(''); setDesc(''); setRules(''); setBanner(''); setAvatar('');
        return 'Comunidade criada.'; })}/>
    </View></Sheet>
  </SafeAreaView>;
}
