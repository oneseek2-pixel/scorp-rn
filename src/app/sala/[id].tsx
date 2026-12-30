import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Share, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { safeBack, safePushAfterClose } from '@/state/nav';
import { ArrowUp, ChevronLeft, Copy, ImagePlus, LogIn, LogOut, Megaphone, Mic, MoreHorizontal, Pin, PinOff, Plus, ShieldCheck, Trash2, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { absUrl, deleteRoomMessage, fetchRoom, joinRoom, leaveRoom, pinRoomMessage, sendRoomMessage, unpinRoomMessage, uploadMedia } from '@/api/client';
import { showToast } from '@/components/Toast';
import type { Room, User } from '@/api/types';
import { Avatar, EmptyState, GlassSheetSurface, LoadingLogo, SealIcon, Seals, Sheet, isEmpresaRoom } from '@/components/ui';
import { MediaFullscreen } from '@/components/MediaFullscreen';
import { FeedVideo } from '@/components/FeedVideo';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';

const mediaName = (ext:string) => `sala-${Date.now()}.${ext}`;
type RoomMsg=NonNullable<Room['messages']>[number];
type ModalKind=null|'details'|'options'|'plus'|'message'|'confirmLeave';

function normRoom(r:any):Room{
  const members=Array.isArray(r?.memberIds)?r.memberIds.map(String)
    :Array.isArray(r?.members)?r.members.map((m:any)=>String(m?.id??m)):[];
  const msgs=Array.isArray(r?.messages)?r.messages.map((m:any)=>({
    id:String(m?.id??Math.random()), text:String(m?.text??''), senderId:m?.senderId?String(m.senderId):undefined,
    mine:!!m?.mine, createdAt:m?.createdAt, deleted:!!m?.deleted,
    mediaUrl:absUrl(typeof m?.mediaUrl==='string'?m.mediaUrl:undefined), mediaType:m?.mediaType,
    reactions:Array.isArray(m?.reactions)?m.reactions:[] })):undefined;
  return { id:String(r?.id??''), kind:(r?.kind??r?.type)==='channel'?'channel':'group',
    name:String(r?.name??r?.title??'Sala'), handle:r?.handle, description:r?.description??'',
    avatarUrl:absUrl(r?.avatarUrl??r?.avatar??undefined), ownerId:r?.ownerId?String(r.ownerId):undefined,
    memberIds:members, memberCount:r?.memberCount??members.length,
    isMember:!!(r?.isMember??r?.joined), myRole:r?.myRole??r?.role, verified:r?.verified,
    pinnedMessageId:r?.pinnedMessageId?String(r.pinnedMessageId):undefined,
    lastMessage:typeof r?.lastMessage==='string'?r.lastMessage:r?.lastMessage?.text,
    updatedAt:r?.updatedAt??r?.lastMessageAt, unread:r?.unread??0, messages:msgs };
}

/** Pílula de vidro flutuante: transparente, SEM contorno. Android sem
 * BlurView nativo (só translúcido); iOS desfoque leve. */
function Glass({children,style}:{children:React.ReactNode;style?:any}){
  const {theme}=useTheme();
  return <GlassSheetSurface intensity={22}
    style={[{borderRadius:radius.pill,overflow:'hidden',
      backgroundColor:theme.dark?'rgba(38,41,47,0.92)':'rgba(255,255,255,0.94)'},style]}>
    {children}</GlassSheetSurface>;
}

/**
 * Sala de grupo/canal no mesmo padrão flutuante da DM: fundo contínuo,
 * pílulas de vidro, um modal por vez. Canal: só admin/owner publica.
 */
export default function Sala(){
  const {id}=useLocalSearchParams<{id:string}>(); const {theme}=useTheme();
  const insets=useSafeAreaInsets();
  const {state,signedIn}=useAppState();
  const [room,setRoom]=useState<Room|null>(null);
  const [loading,setLoading]=useState(true); const [loadError,setLoadError]=useState<string|null>(null);
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [modal,setModal]=useState<ModalKind>(null);
  const [selected,setSelected]=useState<RoomMsg|null>(null);
  const [full,setFull]=useState<string|null>(null);
  const [pending,setPending]=useState<RoomMsg[]>([]);
  const listRef=useRef<FlatList>(null); const nearBottom=useRef(true);
  const load=useCallback(async()=>{
    if(!id) return;
    try{ const raw:any=await fetchRoom(id); setRoom(normRoom(raw?.room??raw)); setLoadError(null); }
    catch(e:any){ setLoadError(e?.message??'Não foi possível abrir esta sala agora.'); }
    finally{ setLoading(false); }
  },[id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga assíncrona da sala ao abrir/trocar de id
  useEffect(()=>{ load(); },[load]);
  const me=state.me;
  const isOwner=!!room&&(room.myRole==='owner'||(!!me&&room.ownerId===me.id));
  const isAdmin=!!room&&(isOwner||room.myRole==='admin');
  const isMember=!!room&&(room.isMember||isAdmin||(!!me&&room.memberIds.includes(me.id)));
  const official=isEmpresaRoom(room);
  const canPost=!!room&&isMember&&(room.kind==='group'||isAdmin);
  const senderOf=(m:RoomMsg):User|undefined=>{
    if(m.mine||(me&&m.senderId===me.id)) return me??undefined;
    return state.users.find(u=>u.id===m.senderId)??state.suggestedUsers.find(u=>u.id===m.senderId);
  };
  const memberUser=(mid:string):User|undefined=>
    (me&&mid===me.id?me:undefined)??state.users.find(u=>u.id===mid)??state.suggestedUsers.find(u=>u.id===mid);
  const send=async()=>{
    if(!text.trim()||!id||!canPost) return; const body=text.trim();
    const optimistic:RoomMsg={id:`pending-${Date.now()}`,text:body,mine:true,createdAt:new Date().toISOString(),reactions:[]};
    setPending(p=>[...p,optimistic]); setText(''); setBusy(true); setNotice(null);
    try{ await sendRoomMessage(id,body); await load(); }
    catch(e:any){ setText(body); setNotice(e?.message??'Não foi possível enviar agora. Sua mensagem continua no campo.'); }
    finally{ setPending(p=>p.filter(m=>m.id!==optimistic.id)); setBusy(false); }
  };
  const pickMedia=async()=>{
    if(!id||!canPost) return;
    try{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setNotice('Permita o acesso às fotos e vídeos para enviar mídia.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.85,videoMaxDuration:180});
    if(r.canceled||!r.assets?.[0]) return;
    const a=r.assets[0]; const isVideo=a.type==='video';
    setBusy(true); setNotice(isVideo?'Enviando vídeo…':'Enviando foto…');
      const url=await uploadMedia(a.uri,a.mimeType??(isVideo?'video/mp4':'image/jpeg'),
        a.fileName??mediaName(isVideo?'mp4':'jpg'));
      await sendRoomMessage(id,text.trim(),{mediaUrl:url,mediaType:isVideo?'video':'image'});
      setText(''); setNotice(null); await load();
    }catch(e:any){ setNotice(e?.message??'Não foi possível enviar a mídia agora.'); }
    finally{ setBusy(false); }
  };
  const join=async()=>{
    if(!id) return;
    if(!signedIn){ setModal(null); safePushAfterClose('/login'); return; }
    setBusy(true);
    try{ await joinRoom(id); setModal(null); await load(); }
    catch(e:any){ setNotice(e?.message??'Não foi possível entrar agora.'); }
    finally{ setBusy(false); }
  };
  const leave=async()=>{
    if(!id) return; setBusy(true);
    try{ await leaveRoom(id); setModal(null); await load(); setNotice('Você saiu desta sala.'); }
    catch(e:any){ setNotice(e?.message??'Não foi possível sair agora.'); }
    finally{ setBusy(false); }
  };
  const roomAvatar=(size:number)=>room?.avatarUrl
    ?<Image source={{uri:room.avatarUrl}} style={{width:size,height:size,borderRadius:official?size*0.28:size/2,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
    :<View style={{width:size,height:size,borderRadius:official?size*0.28:size/2,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
      {room?.kind==='channel'?<Megaphone size={size*0.46} color={theme.muted}/>:<Users size={size*0.46} color={theme.muted}/>}</View>;
  const row=(icon:React.ReactNode,label:string,fn:()=>void|Promise<void>,danger=false,sub?:string)=>(
    <Pressable key={label} onPress={fn}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:12,opacity:pressed?0.6:1})}>
      {icon}<View style={{flex:1}}>
        <Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text>
        {sub?<Text style={{color:theme.muted,fontSize:13,paddingTop:2}}>{sub}</Text>:null}</View></Pressable>);
  const members=room?.memberIds??[];
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={{flex:1}}>
    {loading
      ?<View style={{flex:1,alignItems:'center',justifyContent:'center'}}><LoadingLogo size={48}/></View>
      :!room
      ?<View style={{flex:1,justifyContent:'center',paddingTop:60}}>
        <EmptyState title="Sala não encontrada" body={loadError??'Volte e abra a sala de novo.'}/>
        <View style={{alignItems:'center'}}>
          <Pressable onPress={()=>{ setLoading(true); load(); }}
            style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:42,paddingHorizontal:24,justifyContent:'center'}}>
            <Text style={{color:theme.publishText,fontWeight:'700'}}>Tentar de novo</Text></Pressable></View></View>
      :<FlatList ref={listRef} data={[...(room.messages??[]),...pending]} keyExtractor={m=>m.id}
        windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
        onScroll={e=>{ const {contentOffset,contentSize,layoutMeasurement}=e.nativeEvent;
          nearBottom.current=contentSize.height-contentOffset.y-layoutMeasurement.height<160; }}
        scrollEventThrottle={64}
        onContentSizeChange={()=>{ if(nearBottom.current) listRef.current?.scrollToEnd({animated:true}); }}
        contentContainerStyle={{paddingHorizontal:spacing.lg,paddingTop:insets.top+72,paddingBottom:16,gap:12,flexGrow:1}}
        renderItem={({item})=>{ const sender=senderOf(item); const mine=!!item.mine||(!!me&&item.senderId===me.id);
          const grouped:Record<string,number>={};
          for(const r of item.reactions??[]) grouped[r.emoji]=(grouped[r.emoji]??0)+1;
          return <View style={{alignSelf:mine?'flex-end':'flex-start',maxWidth:'85%',gap:4}}>
            {!mine&&room.kind==='group'
              ?<View style={{flexDirection:'row',gap:6,alignItems:'center',paddingLeft:4}}>
                <Avatar user={sender} size={20}/>
                <Text style={{color:theme.muted,fontWeight:'700',fontSize:12.5}}>{sender?.name??'Membro'}</Text>
                {sender?<Seals user={sender}/>:null}</View>:null}
            <Pressable onLongPress={()=>{ if(!item.deleted){ setSelected(item); setModal('message'); } }} delayLongPress={280}
              style={{backgroundColor:item.deleted?theme.surface:mine?theme.text:theme.surface,
                borderRadius:20,paddingVertical:12,paddingHorizontal:16,gap:8}}>
              {item.deleted
                ?<Text style={{color:theme.muted,fontStyle:'italic',lineHeight:20}}>Mensagem apagada</Text>
                :<>
                  {item.mediaUrl&&item.mediaType==='image'
                    ?<Pressable onPress={()=>setFull(item.mediaUrl!)}>
                      <Image source={{uri:item.mediaUrl}} style={{width:220,height:220,borderRadius:14,backgroundColor:theme.surfaceMuted}} contentFit="cover"/></Pressable>:null}
                  {item.mediaUrl&&item.mediaType==='video'
                    ?<View style={{width:220}}><FeedVideo url={item.mediaUrl} inline/></View>:null}
                  {item.text?<Text style={{color:mine?theme.bg:theme.text,lineHeight:20}}>{item.text}</Text>:null}
                </>}
            </Pressable>
            {item.id.startsWith('pending-')
              ?<Text style={{color:theme.faint,fontSize:12.5,alignSelf:'flex-end'}}>Enviando</Text>:null}
            {Object.keys(grouped).length?<View style={{flexDirection:'row',gap:4,alignSelf:mine?'flex-end':'flex-start'}}>
              {Object.entries(grouped).map(([emoji,n])=>(
                <View key={emoji} style={{backgroundColor:theme.surface,borderRadius:999,paddingHorizontal:8,paddingVertical:4}}>
                  <Text style={{fontSize:13}}>{emoji}{n>1?` ${n}`:''}</Text></View>))}
            </View>:null}
          </View>; }}
        ListEmptyComponent={<View style={{paddingTop:40}}>
          <EmptyState title={room.kind==='channel'?'Nenhuma publicação ainda':'Nenhuma mensagem ainda'}
            body={canPost?'Mande a primeira mensagem.':room.kind==='channel'?'Quando um admin publicar, aparece aqui.':'Entre no grupo para conversar.'}/></View>}/>}
    {room?.pinnedMessageId?(()=>{ const pm=(room.messages??[]).find(m=>m.id===room.pinnedMessageId);
      return pm&&!pm.deleted?<View style={{flexDirection:'row',alignItems:'center',gap:10,
          paddingHorizontal:spacing.lg,paddingVertical:8}}>
        <Pin size={16} color={theme.muted}/>
        <Text numberOfLines={2} style={{flex:1,color:theme.muted,fontSize:13.5,lineHeight:18}}>
          <Text style={{color:theme.text,fontWeight:'700'}}>Fixada: </Text>{pm.text||(pm.mediaType==='video'?'Vídeo':'Foto')}</Text>
        {isAdmin?<Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel="Desafixar mensagem"
          onPress={async()=>{ if(!id) return;
            try{ await unpinRoomMessage(id); await load(); showToast('Mensagem desafixada.'); }
            catch(e:any){ showToast(e?.message??'Não foi possível desafixar agora.'); } }}>
          <PinOff size={17} color={theme.muted}/></Pressable>:null}
      </View>:null; })():null}
    {notice?<Pressable onPress={()=>setNotice(null)}>
      <Text style={{color:theme.muted,paddingHorizontal:spacing.xl,paddingBottom:8,lineHeight:19}}>{notice}</Text></Pressable>:null}
    {room?<View style={{paddingHorizontal:spacing.md,paddingTop:8,paddingBottom:insets.bottom+10}}>
      {!isMember
        ?<Pressable onPress={join} disabled={busy}
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:52,alignItems:'center',justifyContent:'center',opacity:busy?0.6:1}}>
          {busy?<ActivityIndicator color={theme.publishText}/>
            :<Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>
              {room.kind==='channel'?'Entrar no canal':'Entrar no grupo'}</Text>}</Pressable>
        :!canPost
        ?<Glass><View style={{height:52,alignItems:'center',justifyContent:'center',paddingHorizontal:20}}>
            <Text style={{color:theme.muted,fontSize:13.5,textAlign:'center'}}>Só admins publicam neste canal.</Text>
          </View></Glass>
        :<Glass>
          <View style={{flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:6,paddingVertical:5}}>
            <Pressable onPress={()=>setModal('plus')} hitSlop={6} accessibilityLabel="Mais opções de envio"
              style={{width:40,height:40,borderRadius:999,alignItems:'center',justifyContent:'center'}}>
              <Plus size={22} color={theme.text}/></Pressable>
            <TextInput value={text} onChangeText={setText} placeholder="Mensagem" placeholderTextColor={theme.faint}
              onSubmitEditing={send} returnKeyType="send" multiline
              style={{flex:1,color:theme.text,paddingHorizontal:6,paddingVertical:8,fontSize:15,maxHeight:110}}/>
            {text.trim()
              ?<Pressable onPress={send} hitSlop={6} accessibilityLabel="Enviar"
                style={{width:40,height:40,borderRadius:999,backgroundColor:theme.publish,alignItems:'center',justifyContent:'center'}}>
                <ArrowUp size={19} color={theme.publishText}/></Pressable>
              :<Pressable onPress={()=>setNotice('Mensagem de voz ainda não está disponível neste app.')} hitSlop={6}
                accessibilityLabel="Mensagem de voz"
                style={{width:40,height:40,borderRadius:999,alignItems:'center',justifyContent:'center'}}>
                <Mic size={20} color={theme.text}/></Pressable>}
          </View>
        </Glass>}
    </View>:null}
    </KeyboardAvoidingView>
    {/* topo flutuante sobre o fundo contínuo — sem barra */}
    <View pointerEvents="box-none" style={{position:'absolute',top:insets.top+8,left:spacing.md,right:spacing.md,
      flexDirection:'row',alignItems:'center',gap:8}}>
      <Glass><Pressable onPress={()=>safeBack()} accessibilityLabel="Voltar"
        style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>
        <ChevronLeft size={22} color={theme.text}/></Pressable></Glass>
      <Glass style={{flex:1}}>
        <Pressable onPress={()=>room&&setModal('details')} accessibilityLabel="Detalhes da sala"
          style={{flexDirection:'row',alignItems:'center',gap:10,paddingLeft:6,paddingRight:14,height:44}}>
          {roomAvatar(32)}
          <View style={{flex:1}}>
            <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',fontSize:15}}>{room?.name??'Sala'}</Text>
              {official?<SealIcon size={16} kind="empresa"/>:null}</View>
            {room?<Text numberOfLines={1} style={{color:theme.muted,fontSize:13}}>
              {room.kind==='channel'?'Canal':'Grupo'} · {room.memberCount??members.length} membros</Text>:null}
          </View>
        </Pressable>
      </Glass>
      <Glass><Pressable onPress={()=>room&&setModal('options')} accessibilityLabel="Opções da sala"
        style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>
        <MoreHorizontal size={22} color={theme.text}/></Pressable></Glass>
    </View>
    {/* UM modal por vez */}
    <Sheet visible={!!modal} onClose={()=>setModal(null)}>
      {modal==='plus'?<View>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18,paddingBottom:6}}>Enviar</Text>
        {row(<ImagePlus size={21} color={theme.text}/>,'Carregar',
          async()=>{ setModal(null); await pickMedia(); },false,'Foto ou vídeo da galeria')}
      </View>
      :modal==='message'?<View>
        {selected?.text?row(<Copy size={21} color={theme.text}/>,'Copiar texto',async()=>{
          setModal(null); await Share.share({message:selected.text}).catch(()=>{}); }):null}
        {selected&&isAdmin&&room?.pinnedMessageId!==selected.id
          ?row(<Pin size={21} color={theme.text}/>,'Fixar mensagem',async()=>{
            const m=selected; setModal(null); if(!id||!m) return;
            try{ await pinRoomMessage(id,m.id); await load(); showToast('Mensagem fixada.'); }
            catch(e:any){ showToast(e?.message??'Não foi possível fixar agora.'); } }):null}
        {selected&&isAdmin&&room?.pinnedMessageId===selected.id
          ?row(<PinOff size={21} color={theme.text}/>,'Desafixar mensagem',async()=>{
            setModal(null); if(!id) return;
            try{ await unpinRoomMessage(id); await load(); showToast('Mensagem desafixada.'); }
            catch(e:any){ showToast(e?.message??'Não foi possível desafixar agora.'); } }):null}
        {selected&&(selected.mine||(!!me&&selected.senderId===me.id)||isAdmin||room?.myRole==='moderator')
          ?row(<Trash2 size={21} color={theme.danger}/>,'Apagar mensagem',async()=>{
            const m=selected; setModal(null); if(!id||!m) return;
            try{ await deleteRoomMessage(id,m.id); await load(); showToast('Mensagem apagada.'); }
            catch(e:any){ showToast(e?.message??'Não foi possível apagar agora.'); } },true):null}
      </View>
      :modal==='confirmLeave'&&room?<View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18}}>
          Sair {room.kind==='channel'?'do canal':'do grupo'}?</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>Você deixa de receber as mensagens desta sala. Pode entrar de novo depois.</Text>
        <Pressable disabled={busy} onPress={leave}
          style={{backgroundColor:theme.danger,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>Sair</Text></Pressable>
        <Pressable onPress={()=>setModal('options')} style={{alignItems:'center',paddingVertical:6}}>
          <Text style={{color:theme.muted,fontWeight:'600'}}>Voltar</Text></Pressable>
      </View>
      :room?<View style={{gap:4}}>
        <View style={{alignItems:'center',gap:8,paddingBottom:10}}>
          {roomAvatar(72)}
          <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>{room.name}</Text>
            {official?<SealIcon size={16} kind="empresa"/>:null}</View>
          <Text style={{color:theme.muted,fontSize:13}}>
            {room.kind==='channel'?'Canal':'Grupo'} · {room.memberCount??members.length} membros
            {official?' · Empresa verificada':''}
            {isOwner?' · Você é dono':isAdmin?' · Você é admin':''}</Text>
          {room.description?<Text style={{color:theme.text,textAlign:'center',lineHeight:20,paddingHorizontal:12}}>{room.description}</Text>:null}
        </View>
        {isAdmin?row(<ShieldCheck size={21} color={theme.text}/>,'Admin',
          ()=>setNotice('Promover ou remover admins ainda não tem botão neste app.'),false,
          'Você pode publicar e gerenciar esta sala'):null}
        {!isMember
          ?row(<LogIn size={21} color={theme.text}/>,room.kind==='channel'?'Entrar no canal':'Entrar no grupo',join)
          :!isOwner?row(<LogOut size={21} color={theme.danger}/>,'Sair da sala',()=>setModal('confirmLeave'),true):null}
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingTop:14,paddingBottom:4}}>
          Membros{members.length?` · ${members.length}`:''}</Text>
        {members.slice(0,30).map(mid=>{ const u=memberUser(mid);
          return <Pressable key={mid} disabled={!u}
            onPress={()=>{ if(u){ setModal(null); safePushAfterClose(`/perfil/${u.username}`); } }}
            style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
            <Avatar user={u} size={38}/>
            <View style={{flex:1}}>
              <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
                <Text style={{color:theme.text,fontWeight:'700'}}>{u?.name??'Membro'}</Text>
                {u?<Seals user={u}/>:null}
                {room.ownerId===mid?<Text style={{color:theme.muted,fontSize:13,fontWeight:'700'}}>· dono</Text>:null}
                {me&&mid===me.id?<Text style={{color:theme.muted,fontSize:13,fontWeight:'700'}}>· você</Text>:null}
              </View>
              {u?<Text style={{color:theme.muted,fontSize:13}}>@{u.username}</Text>:null}
            </View>
          </Pressable>; })}
        {!members.length?<Text style={{color:theme.muted,paddingVertical:8}}>A lista de membros não veio do servidor.</Text>:null}
        {members.length>30?<Text style={{color:theme.muted,fontSize:13,paddingTop:4}}>e mais {members.length-30} membros</Text>:null}
      </View>:null}
    </Sheet>
    <MediaFullscreen uri={modal?null:full} onClose={()=>setFull(null)}/>
  </View>;
}
