import React, { useEffect, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Check, Hand, LogOut, Mic, MicOff, Plus, Share as ShareIcon, X } from 'lucide-react-native';
import { Image } from 'expo-image';
import { approveSpeaker, endSpace, joinSpace, leaveSpace, removeSharedPost, requestToSpeak, sharePostToSpace } from '@/api/client';
import type { User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, useTheme } from '@/theme';
import { Avatar, Seals, Sheet } from './ui';
import { GrayBtn, Notice, SectionLabel } from './common';

/** Space em modal/sheet igual ao site (não página completa). */
export function SpaceSheet({spaceId,onClose}:{spaceId:string|null;onClose:()=>void}){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  const [muted,setMuted]=useState(true);
  const [mode,setMode]=useState<'main'|'picker'|'confirmEnd'>('main');
  const [busy,setBusy]=useState(false);
  const [seenSpaceId,setSeenSpaceId]=useState(spaceId);
  if(seenSpaceId!==spaceId){ setSeenSpaceId(spaceId); setMode('main'); }
  useEffect(()=>{ if(spaceId){ refresh(true); if(signedIn) joinSpace(spaceId).then(()=>refresh(true)).catch(()=>{});
    const t=setInterval(()=>refresh(true),10000); return ()=>clearInterval(t); } },[spaceId,signedIn,refresh]);
  const space=state.spaces.find(s=>s.id===spaceId);
  const byId=(pid:string)=>state.users.find(u=>u.id===pid);
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  if(!spaceId) return null;
  if(!space) return <Sheet visible onClose={onClose}><View style={{gap:12}}>
    <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Space</Text>
    <Text style={{color:theme.muted,lineHeight:20}}>Carregando a sala… se ela foi encerrada, volte para Spaces.</Text>
    <GrayBtn label="Fechar" onPress={onClose}/></View></Sheet>;
  const speakers=space.speakerIds.map(byId).filter(Boolean) as User[];
  const listeners=space.participantIds.filter(pid=>!space.speakerIds.includes(pid)).map(byId).filter(Boolean) as User[];
  const requests=space.requestedSpeakerIds.map(byId).filter(Boolean) as User[];
  const isHost=state.me?.id===space.hostId;
  const iSpeak=!!state.me&&space.speakerIds.includes(state.me.id);
  const iRequested=!!state.me&&space.requestedSpeakerIds.includes(state.me.id);
  const live=space.status==='live';
  const person=(u:User,role:string)=>(
    <Pressable key={u.id} onPress={()=>{ onClose(); router.push(`/perfil/${u.username}` as any); }}
      style={{alignItems:'center',gap:4,width:76}}>
      <View><Avatar user={u} size={58}/>
        {role!=='Ouvindo'?<View style={{position:'absolute',right:-3,bottom:-3,backgroundColor:theme.surfaceMuted,
          borderRadius:999,padding:4,borderWidth:2,borderColor:theme.modal}}>
          {muted&&u.id===state.me?.id?<MicOff size={12} color={theme.muted}/>:<Mic size={12} color={theme.text}/>}</View>:null}
      </View>
      <View style={{flexDirection:'row',gap:4,alignItems:'center',maxWidth:76}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:12}} numberOfLines={1}>{u.name}</Text><Seals user={u}/></View>
      <Text style={{color:theme.muted,fontSize:12}}>{role}</Text>
    </Pressable>);
  return <Sheet visible onClose={onClose}>
    {mode==='main'?<View style={{gap:12}}>
      <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
        {live?<View style={{width:9,height:9,borderRadius:5,backgroundColor:'#E5484D'}}/>:null}
        <Text style={{color:live?'#E5484D':theme.muted,fontWeight:'800',fontSize:12.5}}>
          {live?'AO VIVO':'ENCERRADO'} · {space.participantIds.length} na sala</Text>
        <View style={{flex:1}}/>
        <Pressable hitSlop={8} accessibilityLabel="Compartilhar Space"
          onPress={()=>Share.share({message:`${space.title}\nhttps://scorp-teste.pages.dev/#spaces`}).catch(()=>{})}>
          <ShareIcon size={20} color={theme.text}/></Pressable>
      </View>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20,lineHeight:27}}>{space.title}</Text>
      <Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>
        Presença, pedidos de palavra e posts na sala são reais. O áudio ao vivo ainda não tem canal no app.</Text>
      <Notice text={notice} onClose={()=>setNotice(null)}/>
      <SectionLabel>FALANDO</SectionLabel>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
        {speakers.length?speakers.map(u=>person(u,u.id===space.hostId?'Anfitrião':'Falando'))
          :<Text style={{color:theme.muted}}>Ninguém falando ainda.</Text>}
      </View>
      {isHost&&live&&requests.length?<>
        <SectionLabel>PEDIDOS PARA FALAR</SectionLabel>
        {requests.map(u=><View key={u.id} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
          <Avatar user={u} size={42}/>
          <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'800'}}>{u.name}</Text>
            <Text style={{color:theme.muted}}>@{u.username} quer falar</Text></View>
          <Pressable hitSlop={8} accessibilityLabel={`Aprovar ${u.name}`}
            onPress={()=>run(async()=>{ await approveSpeaker(space.id,u.id,true); return `${u.name} agora pode falar.`; })}
            style={{backgroundColor:theme.surfaceMuted,borderRadius:999,padding:8}}><Check size={19} color={theme.text}/></Pressable>
          <Pressable hitSlop={8} accessibilityLabel={`Recusar ${u.name}`}
            onPress={()=>run(async()=>{ await approveSpeaker(space.id,u.id,false); return `Pedido de ${u.name} recusado.`; })}
            style={{backgroundColor:theme.surfaceMuted,borderRadius:999,padding:8}}><X size={19} color={theme.danger}/></Pressable>
        </View>)}
      </>:null}
      <SectionLabel>OUVINDO</SectionLabel>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
        {listeners.length?listeners.map(u=>person(u,'Ouvindo'))
          :<Text style={{color:theme.muted}}>Ninguém só ouvindo agora.</Text>}
      </View>
      {live?<View style={{flexDirection:'row',flexWrap:'wrap',gap:12,paddingTop:8}}>
        {!signedIn?<GrayBtn label="Entrar para participar" onPress={()=>{ onClose(); router.push('/login' as any); }}/>:null}
        {signedIn&&!iSpeak?<Pressable disabled={busy}
          onPress={()=>run(async()=> (await requestToSpeak(space.id))?'Pedido enviado. O anfitrião aprova aqui na sala.':'Pedido cancelado.')}
          style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:iRequested?theme.publish:theme.surfaceMuted,
            borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
          <Hand size={18} color={iRequested?theme.publishText:theme.text}/>
          <Text style={{color:iRequested?theme.publishText:theme.text,fontWeight:'800'}}>
            {iRequested?'Pedido enviado':'Pedir para falar'}</Text></Pressable>:null}
        {signedIn&&iSpeak?<GrayBtn label={muted?'Ativar microfone':'Silenciar microfone'} onPress={()=>setMuted(!muted)}/>:null}
        {signedIn?<Pressable disabled={busy} onPress={()=>setMode('picker')}
          style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.publish,
            borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
          <Plus size={18} color={theme.publishText}/>
          <Text style={{color:theme.publishText,fontWeight:'800'}}>Enviar post</Text></Pressable>:null}
        {signedIn&&!isHost?<Pressable disabled={busy}
          onPress={()=>run(async()=>{ await leaveSpace(space.id); onClose(); return ''; })}
          style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.surfaceMuted,
            borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
          <LogOut size={18} color={theme.danger}/>
          <Text style={{color:theme.danger,fontWeight:'800'}}>Sair do Space</Text></Pressable>:null}
        {isHost?<Pressable disabled={busy} onPress={()=>setMode('confirmEnd')}
          style={{backgroundColor:theme.danger,borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
          <Text style={{color:'#fff',fontWeight:'800'}}>Encerrar Space</Text></Pressable>:null}
      </View>:null}
      <SectionLabel>POSTS NA SALA</SectionLabel>
      {space.sharedPosts.length?space.sharedPosts.map(sp=>{
        const p=state.allPosts.find(x=>x.id===sp.postId);
        const sender=byId(sp.senderId??'');
        if(!p) return <View key={sp.id} style={{paddingVertical:8}}>
          <Text style={{color:theme.muted}}>Post não está mais disponível.</Text></View>;
        return <View key={sp.id} style={{flexDirection:'row',gap:12,paddingVertical:12,
            backgroundColor:theme.surface,borderRadius:16,paddingHorizontal:12,marginBottom:8}}>
          <Avatar user={p.author} size={38} onPress={()=>{ onClose(); router.push(`/perfil/${p.author.username}` as any); }}/>
          <Pressable style={{flex:1,minWidth:0}} onPress={()=>{ onClose(); router.push(`/post/${p.id}` as any); }}>
            <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',flexShrink:1}}>{p.author.name}</Text>
              <Seals user={p.author}/>
              <Text style={{color:theme.muted,fontSize:12.5}}>@{p.author.username}</Text></View>
            {p.text?<Text style={{color:theme.text,lineHeight:20}} numberOfLines={3}>{p.text}</Text>:null}
            {p.imageUrl?<Image source={{uri:p.imageUrl}} style={{width:'100%',height:150,borderRadius:12,marginTop:8,backgroundColor:theme.surface}} contentFit="cover"/>:null}
            {p.videoUrl?<Text style={{color:theme.muted,fontSize:12.5,paddingTop:4}}>Vídeo · toque para abrir</Text>:null}
            {sender?<Text style={{color:theme.muted,fontSize:12,paddingTop:4}}>Enviado por @{sender.username}</Text>:null}
          </Pressable>
          {(sp.senderId===state.me?.id||isHost)?<Pressable hitSlop={8} accessibilityLabel="Tirar post da sala"
            onPress={()=>run(async()=>{ await removeSharedPost(space.id,sp.id); return 'Post tirado da sala.'; })}>
            <X size={18} color={theme.muted}/></Pressable>:null}
        </View>; })
        :<Text style={{color:theme.muted,textAlign:'center',padding:12}}>
          Nenhum post na sala ainda. Toque em Enviar post para compartilhar um aqui.</Text>}
    </View>
    :mode==='picker'?<View style={{gap:4}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19,paddingBottom:4}}>Enviar post para a sala</Text>
      <Text style={{color:theme.muted,paddingBottom:12,lineHeight:19}}>
        Escolha um post: ele aparece na sala para todo mundo que está no Space.</Text>
      {state.allPosts.filter(p=>!p.replyToId).slice(0,20).map(p=>(
        <Pressable key={p.id} disabled={busy} onPress={async()=>{ setMode('main');
            await run(async()=>{ await sharePostToSpace(space.id,p.id);
              return 'Post enviado para a sala.'; }); }}
          style={({pressed})=>({flexDirection:'row',gap:12,alignItems:'center',paddingVertical:12,opacity:pressed?0.6:1})}>
          <Avatar user={p.author} size={38}/>
          <View style={{flex:1,minWidth:0}}>
            <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800'}}>
              {p.author.name} <Text style={{color:theme.muted,fontWeight:'400'}}>@{p.author.username}</Text></Text>
            <Text numberOfLines={2} style={{color:theme.muted,lineHeight:18}}>
              {p.text||(p.videoUrl?'Vídeo':p.imageUrl?'Foto':'Post')}</Text>
          </View>
          <Plus size={20} color={theme.text}/>
        </Pressable>))}
      {!state.allPosts.length?<Text style={{color:theme.muted}}>Nenhum post para enviar ainda.</Text>:null}
      <Pressable onPress={()=>setMode('main')} style={{alignItems:'center',paddingVertical:10}}>
        <Text style={{color:theme.muted,fontWeight:'600'}}>Voltar</Text></Pressable>
    </View>
    :<View style={{gap:12}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Encerrar este Space?</Text>
      <Text style={{color:theme.muted,lineHeight:20}}>A sala fecha para todo mundo e fica em Spaces → Gravações com os posts compartilhados.</Text>
      <Pressable disabled={busy} onPress={()=>{ setMode('main');
          run(async()=>{ await endSpace(space.id); return 'Space encerrado.'; }); }}
        style={{backgroundColor:theme.danger,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>Encerrar</Text></Pressable>
      <Pressable onPress={()=>setMode('main')} style={{alignItems:'center',paddingVertical:6}}>
        <Text style={{color:theme.muted,fontWeight:'600'}}>Voltar</Text></Pressable>
    </View>}
  </Sheet>;
}
