import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ChevronDown, Megaphone, Sparkles, Search, Settings, SquarePen, Users, VolumeX } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { createRoom, dmRequestAction, fetchRooms, normalizeRoom } from '@/api/client';
import { showToast } from '@/components/Toast';
import { safePushAfterClose } from '@/state/nav';
import type { Room } from '@/api/types';
import { Avatar, Dropdown, EmptyState, SealIcon, Seals, Sheet, isEmpresaRoom } from '@/components/ui';
import { SpaceSheet } from '@/components/SpaceSheet';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

type Item={key:string;at:number;conv?:any;room?:Room};
/** Hora curta da lista (vídeo: Agora / 2h / 6d / 1 semana). */
const shortTime=(iso?:string)=>{
  if(!iso) return ''; const t=Date.parse(iso); if(Number.isNaN(t)) return '';
  const min=Math.max(0,Math.floor((Date.now()-t)/60000));
  if(min<2) return 'Agora'; if(min<60) return `${min}min`;
  const h=Math.floor(min/60); if(h<24) return `${h}h`;
  const d=Math.floor(h/24); if(d<7) return `${d}d`;
  const w=Math.floor(d/7); return w===1?'1 semana':`${w} semanas`; };

/** Bate-papo único: DMs + grupos/canais misturados por atualização, sem linhas. */
export default function Mensagens(){
  const {theme}=useTheme(); const {state,error,refresh,signedIn,loading}=useAppState();
  const [tab,setTab]=useState<'tudo'|'naolidas'|'grupos'|'canais'|'solicitacoes'>('tudo'); const [q,setQ]=useState('');
  const [filterOpen,setFilterOpen]=useState(false); const [spaceId,setSpaceId]=useState<string|null>(null);
  const [rooms,setRooms]=useState<Room[]>([]); const [roomsError,setRoomsError]=useState(false);
  // um modal por vez: 'menu' (nova/criar) ou 'form' (grupo/canal) no mesmo Sheet
  const [sheet,setSheet]=useState<null|'menu'|'form'>(null);
  const [kind,setKind]=useState<'group'|'channel'>('group');
  const [name,setName]=useState(''); const [desc,setDesc]=useState('');
  const [busy,setBusy]=useState(false); const [notice,setNotice]=useState<string|null>(null);
  const loadRooms=useCallback(async()=>{
    try{ const raw=await fetchRooms(); setRooms((raw??[]).map((r:any)=>normalizeRoom(r)).filter(r=>r.id)); setRoomsError(false); }
    catch{ setRoomsError(true); }
  },[]);
  useFocusEffect(useCallback(()=>{ loadRooms(); },[loadRooms]));
  const query=q.trim().toLowerCase();
  const isRequest=(c:any)=>!!(c.isRequest&&c.requestForUserId===state.me?.id);
  const requests=state.conversations.filter(isRequest);
  const typingFresh=(ids?:string[],at?:string,who?:string)=>{
    if(!who||!(ids??[]).includes(who)) return false;
    const t=at?Date.parse(at):NaN;
    // eslint-disable-next-line react-hooks/purity -- frescor do digitando
    return Number.isNaN(t)||Date.now()-t<20000; };
  const items:Item[]=[
    ...(tab==='grupos'||tab==='canais'?[]:state.conversations
      .filter(c=>(tab==='tudo'||tab==='naolidas'&&!!c.unread||tab==='solicitacoes'&&isRequest(c))
        &&(!query||c.user.name.toLowerCase().includes(query)||c.user.username.toLowerCase().includes(query)))
      .map(c=>({key:`dm-${c.id}`,at:Date.parse(c.updatedAt??'')||0,conv:c}))),
    ...(tab==='solicitacoes'?[]:rooms
      .filter(r=>(tab==='tudo'||tab==='naolidas'&&!!r.unread
          ||tab==='grupos'&&r.kind==='group'||tab==='canais'&&r.kind==='channel')
        &&(!query||r.name.toLowerCase().includes(query)||(r.handle??'').toLowerCase().includes(query)))
      .map(r=>({key:`room-${r.id}`,at:Date.parse(r.updatedAt??'')||0,room:r}))),
  ].sort((a,b)=>b.at-a.at);
  const FILTERS:{key:typeof tab;label:string}[]=[
    {key:'tudo',label:'Tudo'},{key:'naolidas',label:'Não lidas'},
    {key:'grupos',label:'Grupos'},{key:'canais',label:'Canais'},
    {key:'solicitacoes',label:requests.length?`Solicitações · ${requests.length}`:'Solicitações'}];
  const liveNow=state.spaces.filter(sp=>sp.status==='live');
  const create=async()=>{
    if(!name.trim()) return;
    if(!signedIn){ setSheet(null); safePushAfterClose('/login'); return; }
    setBusy(true); setNotice(null);
    try{
      const r:any=await createRoom(kind,name.trim(),desc.trim());
      const room=normalizeRoom(r?.room??r); setName(''); setDesc(''); setSheet(null);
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
  const menuRow=(icon:React.ReactNode,label:string,sub:string,fn:()=>void)=>(
    <Pressable onPress={fn} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,paddingVertical:13,opacity:pressed?0.6:1})}>
      <View style={{width:44,height:44,borderRadius:999,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>{icon}</View>
      <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'700',fontSize:15.5}}>{label}</Text>
        <Text style={{color:theme.muted,fontSize:13,paddingTop:2}}>{sub}</Text></View>
    </Pressable>);
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,height:56}}>
      <Avatar user={state.me} size={32} onPress={()=>router.push('/menu' as any)}/>
      <Text pointerEvents="none" style={{position:'absolute',left:0,right:0,textAlign:'center',
        color:theme.text,fontWeight:'800',fontSize:17}}>Bate-papo</Text>
      <View style={{flex:1}}/>
      <Pressable onPress={()=>router.push('/criadores' as any)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Criadores"
        style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:5,height:32,paddingHorizontal:11,
          borderRadius:999,backgroundColor:theme.surfaceMuted,opacity:pressed?0.6:1})}>
        <Sparkles size={15} color={theme.text}/>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:13}}>Criadores</Text>
      </Pressable>
      <Pressable onPress={()=>router.push('/configuracoes' as any)} hitSlop={8} accessibilityLabel="Configurações"><Settings size={23} color={theme.text}/></Pressable>
      <Pressable onPress={()=>setSheet('menu')} hitSlop={8} accessibilityLabel="Novo bate-papo"><SquarePen size={23} color={theme.text}/></Pressable>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:12}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8,height:44,
        backgroundColor:theme.dark?'rgba(255,255,255,0.08)':'rgba(15,20,25,0.06)',
        borderWidth:1,borderColor:theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)',
        borderRadius:radius.pill,paddingHorizontal:16}}>
        <Search size={17} color={theme.muted}/>
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar" placeholderTextColor={theme.faint}
          style={{flex:1,color:theme.text,paddingVertical:10,fontSize:14.5}}/>
      </View>
      <Pressable onPress={()=>setFilterOpen(true)} accessibilityRole="button"
        accessibilityLabel="Filtrar bate-papo"
        style={{alignSelf:'flex-end',flexDirection:'row',alignItems:'center',gap:5,
          backgroundColor:theme.dark?'rgba(255,255,255,0.08)':'rgba(15,20,25,0.06)',
          borderWidth:1,borderColor:theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)',
          borderRadius:radius.pill,height:36,paddingHorizontal:14}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:14.5}}>
          {FILTERS.find(f=>f.key===tab)?.label??'Tudo'}</Text>
        <ChevronDown size={16} color={theme.text}/>
      </Pressable>
      {liveNow.length&&tab==='tudo'&&!query?<View style={{gap:8}}>
        <Text style={{color:theme.muted,fontWeight:'800',fontSize:13}}>Agora</Text>
        <View style={{flexDirection:'row',gap:14}}>
          {liveNow.slice(0,6).map(sp=>{ const host=state.users.find(u=>u.id===sp.hostId);
            return <Pressable key={sp.id} onPress={()=>setSpaceId(sp.id)}
              accessibilityRole="button" accessibilityLabel={`Space ao vivo de ${host?.name??'alguém'}`}
              style={{alignItems:'center',gap:4,width:56}}>
              <View>
                <Avatar user={host} size={50}/>
                <View style={{position:'absolute',right:0,bottom:0,width:13,height:13,borderRadius:7,
                  backgroundColor:'#E5484D',borderWidth:2,borderColor:theme.bg}}/>
              </View>
              <Text numberOfLines={1} style={{color:theme.muted,fontSize:11.5,maxWidth:56}}>
                {host?.username?`@${host.username}`:'Ao vivo'}</Text>
            </Pressable>; })}
        </View>
      </View>:null}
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
              {(r.typingUserIds??[]).some(id=>id!==state.me?.id)&&typingFresh(r.typingUserIds,r.typingAt,(r.typingUserIds??[]).find(id=>id!==state.me?.id))
                ?<Text numberOfLines={1} style={{color:'#7856FF',fontWeight:'700'}}>está digitando…</Text>
                :<Text numberOfLines={1} style={{color:r.unread?theme.text:theme.muted}}>
                  {r.lastMessage??`${r.kind==='channel'?'Canal':'Grupo'} · ${r.memberCount??r.memberIds.length} membros`}</Text>}
            </View>
            <View style={{alignItems:'flex-end',gap:6,minWidth:44}}>
              <Text style={{color:theme.muted,fontSize:12.5}}>{shortTime(r.updatedAt)}</Text>
              {r.unread?<View style={{backgroundColor:'#7856FF',borderRadius:999,
                minWidth:r.unread>1?20:9,height:r.unread>1?20:9,alignItems:'center',
                justifyContent:'center',paddingHorizontal:6}}>
                {r.unread>1?<Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:12}}>{r.unread}</Text>:null}
              </View>:null}
            </View>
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
            {typingFresh(c.typingUserIds,c.typingAt,c.user.id)
              ?<Text numberOfLines={1} style={{color:'#7856FF',fontWeight:'700'}}>está digitando…</Text>
              :<Text numberOfLines={1} style={{color:c.unread?theme.text:theme.muted}}>{c.lastMessage??`@${c.user.username}`}</Text>}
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
          :<View style={{alignItems:'flex-end',gap:6,minWidth:44}}>
            <Text style={{color:theme.muted,fontSize:12.5}}>{shortTime(c.updatedAt)}</Text>
            {c.unread?<View style={{backgroundColor:'#7856FF',borderRadius:999,
              minWidth:c.unread>1?20:9,height:c.unread>1?20:9,alignItems:'center',
              justifyContent:'center',paddingHorizontal:6}}>
              {c.unread>1?<Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:12}}>{c.unread}</Text>:null}
            </View>:null}
          </View>}
        </Pressable>; }}
      ListEmptyComponent={loading&&!items.length?<View style={{paddingHorizontal:spacing.lg,gap:18,paddingTop:14}}>
        {[0,1,2,3,4].map(i=><View key={i} style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          <View style={{width:48,height:48,borderRadius:24,backgroundColor:theme.skeleton}}/>
          <View style={{flex:1,gap:8}}>
            <View style={{height:13,width:'45%',borderRadius:7,backgroundColor:theme.skeleton}}/>
            <View style={{height:13,width:'75%',borderRadius:7,backgroundColor:theme.skeleton}}/>
          </View></View>)}
      </View>:<View>
        <EmptyState title={tab==='tudo'?'Nenhum bate-papo ainda':tab==='solicitacoes'?'Sem solicitações':'Nada neste filtro'}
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
    <Dropdown visible={filterOpen} onClose={()=>setFilterOpen(false)}
      items={FILTERS.map(f=>({label:f.label,selected:tab===f.key,onPress:()=>setTab(f.key)}))}/>
    <SpaceSheet spaceId={spaceId} initialMode="full" onClose={()=>setSpaceId(null)}/>
  </SafeAreaView>;
}
