import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Share, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Hand, LogOut, Mic, MicOff, Send, Share as ShareIcon, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, ConfirmSheet, EmptyState, Seals } from '@/components/ui';
import { GrayBtn, Notice, SectionLabel } from '@/components/common';
import { approveSpeaker, endSpace, leaveSpace, requestToSpeak, sendSpaceMessage } from '@/api/client';
import type { User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Sala do Space igual ao site: anfitrião, falando, ouvindo, pedidos de
 * palavra (fila real no servidor), chat da sala, sair/encerrar.
 * Áudio ao vivo ainda não tem canal no app — presença, palavra e chat são reais.
 */
export default function SpaceRoom(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const {id}=useLocalSearchParams<{id:string}>();
  const [text,setText]=useState(''); const [notice,setNotice]=useState<string|null>(null);
  const [muted,setMuted]=useState(true); const [confirmEnd,setConfirmEnd]=useState(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{ refresh(true); const t=setInterval(()=>refresh(true),10000); return ()=>clearInterval(t); },[]);
  const space=state.spaces.find(s=>s.id===id);
  if(!space) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Space"/>
    <EmptyState title="Space não encontrado" body="Ele pode ter sido encerrado e removido. Volte para Spaces e veja os ao vivo."/>
    <View style={{alignItems:'center'}}><GrayBtn label="Ver Spaces" onPress={()=>router.replace('/spaces' as any)}/></View>
  </SafeAreaView>;
  const byId=(pid:string)=>state.users.find(u=>u.id===pid);
  const speakers=space.speakerIds.map(byId).filter(Boolean) as User[];
  const listeners=space.participantIds.filter(pid=>!space.speakerIds.includes(pid)).map(byId).filter(Boolean) as User[];
  const requests=space.requestedSpeakerIds.map(byId).filter(Boolean) as User[];
  const isHost=state.me?.id===space.hostId;
  const iSpeak=!!state.me&&space.speakerIds.includes(state.me.id);
  const iRequested=!!state.me&&space.requestedSpeakerIds.includes(state.me.id);
  const live=space.status==='live';
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  const person=(u:User,role:string)=>(
    <Pressable key={u.id} onPress={()=>router.push(`/perfil/${u.username}` as any)}
      style={{alignItems:'center',gap:5,width:76}}>
      <View>
        <Avatar user={u} size={58}/>
        {role!=='Ouvindo'?<View style={{position:'absolute',right:-3,bottom:-3,backgroundColor:theme.button,
          borderRadius:999,padding:5,borderWidth:2,borderColor:theme.bg}}>
          {muted&&u.id===state.me?.id?<MicOff size={12} color={theme.muted}/>:<Mic size={12} color={theme.text}/>}</View>:null}
      </View>
      <View style={{flexDirection:'row',gap:3,alignItems:'center',maxWidth:76}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:12}} numberOfLines={1}>{u.name}</Text><Seals user={u}/></View>
      <Text style={{color:theme.muted,fontSize:11}}>{role}</Text>
    </Pressable>);
  const header=<View>
    <View style={{paddingHorizontal:spacing.lg,gap:10,paddingTop:6}}>
      <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
        {live?<View style={{width:9,height:9,borderRadius:5,backgroundColor:'#F4212E'}}/>:null}
        <Text style={{color:live?'#F4212E':theme.muted,fontWeight:'800',fontSize:12.5}}>
          {live?'AO VIVO':'ENCERRADO'} · {space.participantIds.length} na sala</Text>
        <View style={{flex:1}}/>
        <Pressable hitSlop={8} accessibilityLabel="Compartilhar Space"
          onPress={()=>Share.share({message:`${space.title}\nhttps://oneseek2-pixel.github.io/scorp-teste/#spaces`}).catch(()=>{})}>
          <ShareIcon size={20} color={theme.text}/></Pressable>
      </View>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:21,lineHeight:27}}>{space.title}</Text>
      <Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>
        Presença, pedidos de palavra e chat são reais e aparecem para todo mundo.
        O áudio ao vivo ainda não tem canal no app — sem fingir voz.</Text>
    </View>
    <SectionLabel>FALANDO</SectionLabel>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:14,paddingHorizontal:spacing.lg}}>
      {speakers.length?speakers.map(u=>person(u,u.id===space.hostId?'Anfitrião':'Falando'))
        :<Text style={{color:theme.muted}}>Ninguém falando ainda.</Text>}
    </View>
    {isHost&&live&&requests.length?<>
      <SectionLabel>PEDIDOS PARA FALAR</SectionLabel>
      {requests.map(u=><View key={u.id} style={{flexDirection:'row',alignItems:'center',gap:12,
        paddingHorizontal:spacing.lg,paddingVertical:9}}>
        <Avatar user={u} size={42}/>
        <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'800'}}>{u.name}</Text>
          <Text style={{color:theme.muted}}>@{u.username} quer falar</Text></View>
        <Pressable hitSlop={8} accessibilityLabel={`Aprovar ${u.name}`}
          onPress={()=>run(async()=>{ await approveSpeaker(space.id,u.id,true); return `${u.name} agora pode falar.`; })}
          style={{backgroundColor:theme.button,borderRadius:999,padding:9}}>
          <Check size={19} color={theme.text}/></Pressable>
        <Pressable hitSlop={8} accessibilityLabel={`Recusar ${u.name}`}
          onPress={()=>run(async()=>{ await approveSpeaker(space.id,u.id,false); return `Pedido de ${u.name} recusado.`; })}
          style={{backgroundColor:theme.button,borderRadius:999,padding:9}}>
          <X size={19} color={theme.danger}/></Pressable>
      </View>)}
    </>:null}
    <SectionLabel>OUVINDO</SectionLabel>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:14,paddingHorizontal:spacing.lg}}>
      {listeners.length?listeners.map(u=>person(u,'Ouvindo'))
        :<Text style={{color:theme.muted}}>Ninguém só ouvindo agora.</Text>}
    </View>
    {live?<View style={{flexDirection:'row',flexWrap:'wrap',gap:10,paddingHorizontal:spacing.lg,paddingTop:18}}>
      {!signedIn?<GrayBtn label="Entrar para participar" onPress={()=>router.push('/login' as any)}/>:null}
      {signedIn&&!iSpeak?<Pressable disabled={busy}
        onPress={()=>run(async()=> (await requestToSpeak(space.id))
          ?'Pedido enviado. O anfitrião aprova aqui na sala.':'Pedido cancelado.')}
        style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:iRequested?theme.publish:theme.button,
          borderRadius:radius.pill,paddingVertical:11,paddingHorizontal:18}}>
        <Hand size={18} color={iRequested?theme.publishText:theme.buttonText}/>
        <Text style={{color:iRequested?theme.publishText:theme.buttonText,fontWeight:'800'}}>
          {iRequested?'Pedido enviado':'Pedir para falar'}</Text></Pressable>:null}
      {signedIn&&iSpeak?<GrayBtn label={muted?'Ativar microfone':'Silenciar microfone'}
        onPress={()=>setMuted(!muted)}/>:null}
      {signedIn&&!isHost?<Pressable disabled={busy}
        onPress={()=>run(async()=>{ await leaveSpace(space.id); router.back(); return ''; })}
        style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.button,
          borderRadius:radius.pill,paddingVertical:11,paddingHorizontal:18}}>
        <LogOut size={18} color={theme.danger}/>
        <Text style={{color:theme.danger,fontWeight:'800'}}>Sair do Space</Text></Pressable>:null}
      {isHost?<Pressable disabled={busy} onPress={()=>setConfirmEnd(true)}
        style={{backgroundColor:theme.danger,borderRadius:radius.pill,paddingVertical:11,paddingHorizontal:18}}>
        <Text style={{color:'#fff',fontWeight:'800'}}>Encerrar Space</Text></Pressable>:null}
    </View>:null}
    <SectionLabel>CHAT DA SALA</SectionLabel>
  </View>;
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Space" subtitle={live?'Ao vivo agora':'Gravação'}/>
    <Notice text={notice} onClose={()=>setNotice(null)}/>
    <FlatList data={space.messages} keyExtractor={m=>m.id} ListHeaderComponent={header}
      contentContainerStyle={{paddingBottom:24}}
      renderItem={({item:m})=>{ const u=byId(m.senderId??'');
        return <View style={{flexDirection:'row',gap:10,paddingHorizontal:spacing.lg,paddingVertical:7}}>
          <Avatar user={u} size={34} onPress={()=>u&&router.push(`/perfil/${u.username}` as any)}/>
          <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'800'}}>{u?.name??'Alguém'}{' '}
            <Text style={{color:theme.muted,fontWeight:'400'}}>@{u?.username}</Text></Text>
          <Text style={{color:theme.text,lineHeight:20}}>{m.text}</Text></View></View>; }}
      ListEmptyComponent={<Text style={{color:theme.muted,textAlign:'center',padding:20}}>
        Nenhuma mensagem na sala ainda. Manda a primeira abaixo.</Text>}/>
    {live?<View style={{flexDirection:'row',gap:10,alignItems:'center',padding:spacing.lg,
      borderTopWidth:0.5,borderTopColor:theme.border}}>
      <Pressable onPress={()=>setMuted(!muted)} hitSlop={8} accessibilityLabel={muted?'Ativar microfone':'Silenciar'}>
        {muted?<MicOff size={22} color={theme.muted}/>:<Mic size={22} color={theme.text}/>}</Pressable>
      <TextInput value={text} onChangeText={setText} placeholder="Mensagem na sala" placeholderTextColor={theme.faint}
        style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:radius.pill,paddingHorizontal:16,height:44}}/>
      <Pressable hitSlop={8} accessibilityLabel="Enviar mensagem" onPress={async()=>{
        if(!signedIn) return router.push('/login' as any);
        if(!text.trim()) return;
        try{ await sendSpaceMessage(space.id,text.trim()); setText(''); await refresh(true); }
        catch(e:any){ setNotice(e?.message??'Não foi possível enviar.'); } }}>
        <Send size={22} color={theme.text}/></Pressable>
    </View>:null}
    <ConfirmSheet visible={confirmEnd} title="Encerrar este Space?"
      body="A sala fecha para todo mundo e fica em Spaces → Gravações com o chat."
      confirmLabel="Encerrar" danger busy={busy} onClose={()=>setConfirmEnd(false)}
      onConfirm={()=>{ setConfirmEnd(false);
        run(async()=>{ await endSpace(space.id); return 'Space encerrado. A gravação fica em Spaces → Gravações.'; }); }}/>
  </SafeAreaView>;
}
