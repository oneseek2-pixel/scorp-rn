import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowUp, Clapperboard, Radio } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, Seals } from '@/components/ui';
import { SpaceSheet } from '@/components/SpaceSheet';
import { Field, Notice, PrimaryBtn, Row, SectionLabel } from '@/components/common';
import { createSpace, endSpace, joinSpace, sendSpaceMessage, setLiveStudio } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { spacing, useTheme } from '@/theme';

/**
 * Ao vivo sem casca: palco da live anunciada (anfitrião, título, tempo,
 * presença real da sala) + CHAT EMBAIXO com mensagens reais do servidor
 * (mesma sala do Space). Anunciar cria a sala junto, então chat/presença
 * funcionam de verdade. Honesto: o vídeo da live ainda não tem canal
 * no app — nada de player falso; Spaces de áudio abrem na folha.
 */
export default function AoVivo(){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [title,setTitle]=useState(''); const [notice,setNotice]=useState<string|null>(null);
  const [busy,setBusy]=useState(false); const [spaceId,setSpaceId]=useState<string|null>(null);
  const [chatText,setChatText]=useState(''); const [sending,setSending]=useState(false);
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{ refresh(true);
    const t=setInterval(()=>{ refresh(true); setNow(Date.now()); },10000);
    return ()=>clearInterval(t); },[refresh]);

  const live=state.liveStudio??{};
  const isLive=!!live.isLive;
  const host=state.users.find(u=>u.id===live.hostId)??(live.hostId===state.me?.id?state.me:null);
  const room=state.spaces.find(s=>s.id===live.spaceId)
    ??state.spaces.find(s=>s.status==='live'&&s.hostId===live.hostId);
  const mine=isLive&&live.hostId===state.me?.id;
  const liveSpaces=state.spaces.filter(s=>s.status==='live');
  const started=live.startedAt?Date.parse(live.startedAt):NaN;
  const elapsed=Number.isFinite(started)?Math.max(0,Math.floor((now-started)/1000)):0;
  const clock=`${String(Math.floor(elapsed/3600)).padStart(2,'0')}:${String(Math.floor(elapsed/60)%60).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
  const messages=[...(room?.messages??[])]
    .sort((a,b)=>(Date.parse(a.createdAt??'')||0)-(Date.parse(b.createdAt??'')||0)).slice(-30);
  const byId=(id?:string)=>state.users.find(u=>u.id===id);

  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };

  const announce=()=>run(async()=>{
    const id=await createSpace(title.trim());
    await setLiveStudio({isLive:true,title:title.trim(),hostId:state.me?.id,spaceId:id,
      startedAt:new Date().toISOString()});
    setTitle(''); return 'Você está ao vivo. O chat aqui embaixo já está aberto.';
  });
  const endLive=()=>run(async()=>{
    if(room) await endSpace(room.id);
    await setLiveStudio({isLive:false,endedAt:new Date().toISOString()});
    return 'Transmissão encerrada.';
  });
  const sendChat=()=>{
    if(!room||!chatText.trim()||sending) return;
    if(!signedIn){ router.push('/login' as any); return; }
    setSending(true);
    joinSpace(room.id).catch(()=>{})
      .then(()=>sendSpaceMessage(room.id,chatText.trim()))
      .then(()=>{ setChatText(''); return refresh(true); })
      .catch((e:any)=>setNotice(e?.message??'Não foi possível enviar.'))
      .finally(()=>setSending(false));
  };

  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title="Ao vivo" subtitle="Live e Spaces"/>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={{flex:1}}>
    <ScrollView contentContainerStyle={{paddingBottom:40}} keyboardShouldPersistTaps="handled">
      <Notice text={notice} onClose={()=>setNotice(null)}/>

      <View style={{marginHorizontal:spacing.lg,marginTop:8,paddingVertical:16,gap:14,alignItems:'center'}}>
        {isLive?<>
          <View style={{flexDirection:'row',gap:8,alignItems:'center',alignSelf:'flex-start'}}>
            <View style={{width:9,height:9,borderRadius:5,backgroundColor:'#E5484D'}}/>
            <View style={{backgroundColor:'#E5484D',borderRadius:4,paddingHorizontal:6,paddingVertical:2}}><Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:12}}>AO VIVO</Text></View><Text style={{color:theme.muted,fontSize:13}}>{clock}</Text>
            {room?<Text style={{color:'#A3A3A3',fontSize:13}}>{room.participantIds.length} na sala</Text>:null}
          </View>
          <Avatar user={host??null} size={72}/>
          <View style={{alignItems:'center',gap:4}}>
            <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
              <Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>{host?.name??'Scorp'}</Text>
              {host?<Seals user={host}/>:null}
            </View>
            {host?<Text style={{color:theme.muted,fontSize:15}}>@{host.username}</Text>:null}
            <Text style={{color:theme.text,fontSize:17,lineHeight:22,textAlign:'center'}}>
              {live.title||room?.title||'Live na Scorp'}</Text>
            <Text style={{color:theme.muted,fontSize:13,lineHeight:18,textAlign:'center'}}>
              Presença e chat são reais. O vídeo da live ainda não tem canal no app.</Text>
          </View>
          {mine?<Pressable disabled={busy} onPress={endLive} accessibilityRole="button"
              style={{backgroundColor:'#E5484D',borderRadius:999,height:50,paddingHorizontal:28,
                alignItems:'center',justifyContent:'center',opacity:busy?0.6:1}}>
              <Text style={{color:'#FFFFFF',fontWeight:'700',fontSize:15}}>Encerrar transmissão</Text>
            </Pressable>
            :room?<Pressable onPress={()=>setSpaceId(room.id)} accessibilityRole="button"
              style={{backgroundColor:'#FFFFFF',borderRadius:999,height:50,paddingHorizontal:28,
                alignItems:'center',justifyContent:'center'}}>
              <Text style={{color:'#000000',fontWeight:'700',fontSize:15}}>Entrar na sala</Text>
            </Pressable>:null}
        </>:<>
          <Radio size={40} strokeWidth={1.5} color={theme.text}/>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:20,textAlign:'center'}}>
            Ninguém ao vivo agora</Text>
          <Text style={{color:theme.muted,fontSize:15,lineHeight:20,textAlign:'center'}}>
            Anuncie sua live: a sala abre com chat e presença reais aqui embaixo.</Text>
          <View style={{alignSelf:'stretch',gap:12}}>
            <Field label="Título da live" value={title} set={setTitle} ph="Sobre o que é a live?"/>
            <PrimaryBtn label="Anunciar ao vivo" busy={busy} disabled={!title.trim()}
              onPress={()=>{ if(!signedIn) return router.push('/login' as any); announce(); }}/>
          </View>
        </>}
      </View>

      {isLive?<>
        <SectionLabel>CHAT DA LIVE</SectionLabel>
        <View style={{paddingHorizontal:spacing.lg,gap:2}}>
          {messages.length?messages.map(m=>{ const u=byId(m.senderId);
            return <View key={m.id} style={{flexDirection:'row',gap:10,alignItems:'flex-start',paddingVertical:6}}>
              <Avatar user={u??null} size={32}/>
              <View style={{flex:1,minWidth:0}}>
                <Text style={{color:theme.text,fontSize:15,lineHeight:20}}>
                  <Text style={{fontWeight:'800'}}>{u?.name??'Scorp'} </Text>
                  <Text style={{color:theme.muted}}>{u?.username?`@${u.username} `:''}</Text>{m.text}</Text>
              </View></View>; })
            :<Text style={{color:theme.muted,lineHeight:19}}>
              {room?'Nenhuma mensagem ainda. Escreva a primeira.':'Sala do chat ainda não abriu.'}</Text>}
          {room?<View style={{flexDirection:'row',gap:10,alignItems:'center',paddingTop:12}}>
            <Avatar user={state.me??null} size={32}/>
            <TextInput value={chatText} onChangeText={setChatText} placeholder="Mensagem na live…"
              placeholderTextColor={theme.faint} maxLength={280} onSubmitEditing={sendChat}
              style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:999,
                paddingHorizontal:16,paddingVertical:11,fontSize:15}}/>
            <Pressable disabled={!chatText.trim()||sending} onPress={sendChat}
              accessibilityLabel="Enviar mensagem na live"
              style={{backgroundColor:theme.publish,borderRadius:999,width:42,height:42,
                alignItems:'center',justifyContent:'center',opacity:!chatText.trim()?0.45:1}}>
              <ArrowUp size={20} color={theme.publishText}/></Pressable>
          </View>:null}
        </View>
      </>:null}

      <SectionLabel>SPACES AO VIVO</SectionLabel>
      {liveSpaces.length?liveSpaces.map(s=>{ const h=state.users.find(u=>u.id===s.hostId);
        return <Row key={s.id} icon={<Radio size={24} color={theme.text}/>} title={s.title}
          sub={`${s.participantIds.length} na sala${h?` · ${h.name}`:''}`}
          onPress={()=>setSpaceId(s.id)}/>; })
        :<Text style={{color:theme.muted,paddingHorizontal:spacing.lg,lineHeight:19}}>
          Nenhum Space ao vivo agora.</Text>}
      <SectionLabel>MAIS</SectionLabel>
      <Row icon={<Clapperboard size={24} color={theme.text}/>} title="Vídeos curtos"
        sub="Tela cheia, deslizando para cima" onPress={()=>router.push('/shorts' as any)}/>
      <Row icon={<Radio size={24} color={theme.text}/>} title="Todos os Spaces"
        sub="Ao vivo e gravações" onPress={()=>router.push('/spaces' as any)}/>
    </ScrollView>
    </KeyboardAvoidingView>
    <SpaceSheet spaceId={spaceId} onClose={()=>setSpaceId(null)}/>
  </SafeAreaView>;
}
