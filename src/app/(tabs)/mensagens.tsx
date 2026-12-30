import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Megaphone, Search, Settings, SquarePen, Users, VolumeX } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { absUrl, createRoom, dmRequestAction, fetchRooms } from '@/api/client';
import { showToast } from '@/components/Toast';
import { safePushAfterClose } from '@/state/nav';
import type { Room } from '@/api/types';
import { Avatar, EmptyState, SealIcon, Seals, Sheet, isEmpresaRoom } from '@/components/ui';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

/** Normaliza a sala do servidor (campos podem vir com nomes variantes). */
function normRoom(r:any):Room{
  const members=Array.isArray(r?.memberIds)?r.memberIds.map(String)
    :Array.isArray(r?.members)?r.members.map((m:any)=>String(m?.id??m)):[];
  return { id:String(r?.id??''), kind:(r?.kind??r?.type)==='channel'?'channel':'group',
    name:String(r?.name??r?.title??'Sala'), handle:r?.handle, description:r?.description??'',
    avatarUrl:absUrl(r?.avatarUrl??r?.avatar??undefined), ownerId:r?.ownerId?String(r.ownerId):undefined,
    memberIds:members, memberCount:r?.memberCount??members.length,
    isMember:!!(r?.isMember??r?.joined), myRole:r?.myRole??r?.role,
    verified:r?.verified, unread:r?.unread??0,
    lastMessage:typeof r?.lastMessage==='string'?r.lastMessage:r?.lastMessage?.text,
    updatedAt:r?.updatedAt??r?.lastMessageAt, messages:Array.isArray(r?.messages)?r.messages:undefined };
}
type Item={key:string;at:number;conv?:any;room?:Room};

/** Bate-papo único: DMs + grupos/canais misturados por atualização, sem linhas. */
export default function Mensagens(){
  const {theme}=useTheme(); const {state,error,refresh,signedIn}=useAppState();
  const [tab,setTab]=useState<'tudo'|'solicitacoes'>('tudo'); const [q,setQ]=useState('');
  const [rooms,setRooms]=useState<Room[]>([]); const [roomsError,setRoomsError]=useState(false);
  // um modal por vez: 'menu' (nova/criar) ou 'form' (grupo/canal) no mesmo Sheet
  const [sheet,setSheet]=useState<null|'menu'|'form'>(null);
  const [kind,setKind]=useState<'group'|'channel'>('group');
  const [name,setName]=useState(''); const [desc,setDesc]=useState('');
  const [busy,setBusy]=useState(false); const [notice,setNotice]=useState<string|null>(null);
  const loadRooms=useCallback(async()=>{
    try{ const raw=await fetchRooms(); setRooms((raw??[]).map(normRoom).filter(r=>r.id)); setRoomsError(false); }
    catch{ setRoomsError(true); }
  },[]);
  useFocusEffect(useCallback(()=>{ loadRooms(); },[loadRooms]));
  const query=q.trim().toLowerCase();
  const isRequest=(c:any)=>!!(c.isRequest&&c.requestForUserId===state.me?.id);
  const requests=state.conversations.filter(isRequest);
  const items:Item[]=[
    ...state.conversations
      .filter(c=>(tab==='tudo'||isRequest(c))&&(!query||c.user.name.toLowerCase().includes(query)||c.user.username.toLowerCase().includes(query)))
      .map(c=>({key:`dm-${c.id}`,at:Date.parse(c.updatedAt??'')||0,conv:c})),
    ...(tab==='tudo'?rooms
      .filter(r=>!query||r.name.toLowerCase().includes(query)||(r.handle??'').toLowerCase().includes(query))
      .map(r=>({key:`room-${r.id}`,at:Date.parse(r.updatedAt??'')||0,room:r})):[]),
  ].sort((a,b)=>b.at-a.at);
  const create=async()=>{
    if(!name.trim()) return;
    if(!signedIn){ setSheet(null); safePushAfterClose('/login'); return; }
    setBusy(true); setNotice(null);
    try{
      const r:any=await createRoom(kind,name.trim(),desc.trim());
      const room=normRoom(r?.room??r); setName(''); setDesc(''); setSheet(null);
      await loadRooms();
      if(room.id) safePushAfterClose(`/sala/${room.id}`);
      else setNotice(kind==='channel'?'Canal criado.':'Grupo criado.');
    }catch(e:any){ setNotice(e?.message??'Não foi possível criar agora.'); }
    finally{ setBusy(false); }
  };
  const requestAction=async(convId:string,action:'accept'|'decline')=>{
    try{ await dmRequestAction(convId,action); await refresh(true);
      showToast(action==='accept'?'Solicitação aceita.':'Solicitação recusada.');
      if(action==='accept') router.push(`/conversa/${convId}` as any);
    }catch(e:any){ showToast(e?.message??'Não foi possível agora.'); } };
  const seg=(key:'tudo'|'solicitacoes',label:string)=>(
    <Pressable key={key} onPress={()=>setTab(key)} accessibilityLabel={label}
      style={{flex:1,height:38,borderRadius:radius.pill,alignItems:'center',justifyContent:'center',
        backgroundColor:tab===key?theme.publish:'transparent'}}>
      <Text style={{color:tab===key?theme.publishText:theme.muted,fontWeight:'700',fontSize:14}}>{label}</Text>
    </Pressable>);
  const menuRow=(icon:React.ReactNode,label:string,sub:string,fn:()=>void)=>(
    <Pressable onPress={fn} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,paddingVertical:13,opacity:pressed?0.6:1})}>
      <View style={{width:44,height:44,borderRadius:999,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>{icon}</View>
      <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'700',fontSize:15.5}}>{label}</Text>
        <Text style={{color:theme.muted,fontSize:13,paddingTop:2}}>{sub}</Text></View>
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,height:56}}>
      <Avatar user={state.me} size={32} onPress={()=>router.push('/menu' as any)}/>
      <Text style={{flex:1,color:theme.text,fontWeight:'800',fontSize:19}}>Bate-papo</Text>
      <Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} accessibilityLabel="Configurações"><Settings size={23} color={theme.text}/></Pressable>
      <Pressable onPress={()=>setSheet('menu')} hitSlop={8} accessibilityLabel="Novo bate-papo"><SquarePen size={23} color={theme.text}/></Pressable>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:12}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:theme.input,borderRadius:radius.pill,paddingHorizontal:16}}>
        <Search size={17} color={theme.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar bate-papo" placeholderTextColor={theme.faint}
          style={{flex:1,color:theme.text,paddingVertical:12,fontSize:14.5}}/>
      </View>
      <View style={{flexDirection:'row',backgroundColor:theme.surface,borderRadius:radius.pill,padding:4}}>
        {seg('tudo','Tudo')}{seg('solicitacoes',requests.length?`Solicitações · ${requests.length}`:'Solicitações')}
      </View>
      {notice?<Pressable onPress={()=>setNotice(null)}><Text style={{color:theme.muted,fontSize:13.5}}>{notice}</Text></Pressable>:null}
      {roomsError?<Pressable onPress={loadRooms}><Text style={{color:theme.muted,fontSize:13.5}}>Grupos e canais não carregaram. Toque para tentar de novo.</Text></Pressable>:null}
    </View>
    <FlatList data={items} keyExtractor={i=>i.key} contentContainerStyle={{paddingBottom:168,paddingTop:8}}
      renderItem={({item})=>{
        if(item.room){ const r=item.room; const official=isEmpresaRoom(r);
          return <Pressable onPress={()=>router.push(`/sala/${r.id}` as any)}
            style={{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg,paddingVertical:14,alignItems:'center'}}>
            {r.avatarUrl
              ?<Image source={{uri:r.avatarUrl}} style={{width:48,height:48,borderRadius:official?14:24,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
              :<View style={{width:48,height:48,borderRadius:official?14:24,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
                {r.kind==='channel'?<Megaphone size={22} color={theme.muted}/>:<Users size={22} color={theme.muted}/>}</View>}
            <View style={{flex:1,gap:4}}>
              <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
                <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800'}}>{r.name}</Text>
                {official?<SealIcon size={16} kind="empresa"/>:null}</View>
              <Text numberOfLines={1} style={{color:r.unread?theme.text:theme.muted}}>
                {r.lastMessage??`${r.kind==='channel'?'Canal':'Grupo'} · ${r.memberCount??r.memberIds.length} membros`}</Text>
            </View>
            {r.unread?<View style={{backgroundColor:theme.text,borderRadius:999,minWidth:22,height:22,alignItems:'center',justifyContent:'center',paddingHorizontal:8}}>
              <Text style={{color:theme.bg,fontWeight:'800',fontSize:13}}>{r.unread}</Text></View>:null}
          </Pressable>; }
        const c=item.conv;
        return <Pressable onPress={()=>router.push(`/conversa/${c.id}` as any)}
          style={{flexDirection:'row',gap:12,paddingHorizontal:spacing.lg,paddingVertical:14,alignItems:'center'}}>
          <Avatar user={c.user} size={48}/>
          <View style={{flex:1,gap:4}}>
            <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800'}}>{c.user.name}</Text><Seals user={c.user}/>
              {state.me&&c.mutedByIds.includes(state.me.id)?<VolumeX size={15} color={theme.muted}/>:null}
              {isRequest(c)?<View style={{backgroundColor:theme.surfaceMuted,borderRadius:999,paddingHorizontal:8,paddingVertical:2}}>
                <Text style={{color:theme.muted,fontSize:13,fontWeight:'700'}}>Solicitação</Text></View>:null}
            </View>
            <Text numberOfLines={1} style={{color:c.unread?theme.text:theme.muted}}>{c.lastMessage??`@${c.user.username}`}</Text>
          </View>
          {isRequest(c)?<View style={{flexDirection:'row',gap:8}}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Aceitar solicitação de @${c.user.username}`}
              onPress={()=>requestAction(c.id,'accept')}
              style={{height:34,paddingHorizontal:14,borderRadius:999,backgroundColor:theme.publish,alignItems:'center',justifyContent:'center'}}>
              <Text style={{color:theme.publishText,fontWeight:'800',fontSize:13.5}}>Aceitar</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Recusar solicitação de @${c.user.username}`}
              onPress={()=>requestAction(c.id,'decline')}
              style={{height:34,paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:theme.border,alignItems:'center',justifyContent:'center'}}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:13.5}}>Recusar</Text></Pressable>
          </View>
          :c.unread?<View style={{backgroundColor:theme.text,borderRadius:999,minWidth:22,height:22,alignItems:'center',justifyContent:'center',paddingHorizontal:8}}>
            <Text style={{color:theme.bg,fontWeight:'800',fontSize:13}}>{c.unread}</Text></View>:null}
        </Pressable>; }}
      ListEmptyComponent={<View>
        <EmptyState title={tab==='tudo'?'Nenhum bate-papo ainda':'Sem solicitações'}
          body="Converse no privado, crie um grupo ou acompanhe um canal."/>
        <View style={{alignItems:'center',gap:12}}>
          <Pressable onPress={()=>setSheet('menu')}
            style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:42,paddingHorizontal:24,justifyContent:'center'}}>
            <Text style={{color:theme.publishText,fontWeight:'700',fontSize:14}}>Novo bate-papo</Text></Pressable>
          {error?<Pressable onPress={()=>refresh()} style={{padding:8}}><Text style={{color:theme.muted,fontSize:13}}>Não foi possível atualizar agora. Toque para tentar de novo.</Text></Pressable>:null}
        </View></View>}/>
    <Sheet visible={!!sheet} onClose={()=>setSheet(null)}>
      {sheet==='menu'?<View>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18,paddingBottom:6}}>Novo bate-papo</Text>
        {menuRow(<SquarePen size={20} color={theme.text}/>,'Nova mensagem','Conversa privada com uma pessoa',
          ()=>{ setSheet(null); safePushAfterClose('/nova-mensagem'); })}
        {menuRow(<Users size={20} color={theme.text}/>,'Criar grupo','Todo mundo do grupo conversa',
          ()=>{ setKind('group'); setSheet('form'); })}
        {menuRow(<Megaphone size={20} color={theme.text}/>,'Criar canal','Só admins publicam, membros acompanham',
          ()=>{ setKind('channel'); setSheet('form'); })}
      </View>
      :<View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18}}>{kind==='channel'?'Criar canal':'Criar grupo'}</Text>
        <TextInput value={name} onChangeText={setName} autoFocus
          placeholder={kind==='channel'?'Nome do canal':'Nome do grupo'} placeholderTextColor={theme.faint}
          style={{backgroundColor:theme.input,borderRadius:radius.pill,color:theme.text,paddingHorizontal:18,paddingVertical:14,fontSize:15}}/>
        <TextInput value={desc} onChangeText={setDesc} placeholder="Descrição (opcional)" placeholderTextColor={theme.faint}
          multiline style={{backgroundColor:theme.input,borderRadius:20,color:theme.text,paddingHorizontal:18,paddingVertical:14,fontSize:15,minHeight:64}}/>
        {notice?<Text style={{color:theme.muted,fontSize:13.5}}>{notice}</Text>:null}
        <Pressable onPress={create} disabled={busy||!name.trim()}
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center',opacity:busy||!name.trim()?0.45:1}}>
          {busy?<ActivityIndicator color={theme.publishText}/>
            :<Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>{kind==='channel'?'Criar canal':'Criar grupo'}</Text>}
        </Pressable>
        <Pressable onPress={()=>setSheet('menu')} style={{alignItems:'center',paddingVertical:6}}>
          <Text style={{color:theme.muted,fontWeight:'600'}}>Voltar</Text></Pressable>
      </View>}
    </Sheet>
  </SafeAreaView>;
}
