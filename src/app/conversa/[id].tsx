import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Share, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { safeBack, safePushAfterClose } from '@/state/nav';
import { ArrowUp, Ban, ChevronLeft, Copy, CornerUpLeft, ImagePlus, Mic, MoreHorizontal, Phone, Plus, Trash2, UserRound, Video, Volume2, VolumeX, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { deleteMessage, markConversationRead, reactMessage, sendMessage, toggleBlockUser, toggleMuteConversation, toggleMuteUser, uploadMedia } from '@/api/client';
import type { Message } from '@/api/types';
import { Avatar, EmptyState, GlassSheetSurface, Seals, Sheet } from '@/components/ui';
import { MediaFullscreen } from '@/components/MediaFullscreen';
import { FeedVideo } from '@/components/FeedVideo';
import { useAppState } from '@/state/AppState';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { radius, spacing, useTheme } from '@/theme';
import { useKeyboardHeight } from '@/state/keyboard';

const pendingId = () => `pending-${Date.now()}`;
const mediaName = (ext:string) => `dm-${Date.now()}.${ext}`;
const REACTIONS=['❤️','😂','😮','😢','👍','🔥'];
type ModalKind=null|'message'|'options'|'details'|'plus'|'call'|'confirmBlock';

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
 * DM flutuante sem barra preta: fundo contínuo, topo e composer em pílulas
 * de vidro sobre as mensagens. Sem gesto de deslizar, sem figurinha,
 * um modal por vez (estado único `modal`).
 */
export default function Conversa(){
  const {id}=useLocalSearchParams<{id:string}>(); const {theme}=useTheme();
  const insets=useSafeAreaInsets(); const kb=useKeyboardHeight();
  const {state,refresh}=useAppState();
  const conv=state.conversations.find(c=>c.id===id);
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [selected,setSelected]=useState<Message|null>(null);
  const [replyTo,setReplyTo]=useState<Message|null>(null);
  const [modal,setModal]=useState<ModalKind>(null);
  const [callKind,setCallKind]=useState<'video'|'audio'>('video');
  const [full,setFull]=useState<string|null>(null);
  const [pending,setPending]=useState<Message[]>([]);
  const listRef=useRef<FlatList>(null); const nearBottom=useRef(true);
  useEffect(()=>{ refresh(true).catch(()=>{}); if(id) markConversationRead(id).catch(()=>{}); },[id,refresh]);
  const mutedConv=!!state.me&&!!conv?.mutedByIds.includes(state.me.id);
  const mutedUser=!!conv&&state.mutedUserIds.includes(conv.user.id);
  const blockedUser=!!conv&&state.blockedUserIds.includes(conv.user.id);
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ const n=await fn(); if(n) setNotice(n); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  const send=async()=>{
    if(!text.trim()||!id) return; const body=text.trim(); const replyId=replyTo?.id;
    const optimistic:Message={id:pendingId(),text:body,mine:true,
      createdAt:new Date().toISOString(),reactions:[],replyToId:replyId};
    setPending(prev=>[...prev,optimistic]);
    setText(''); setReplyTo(null); setBusy(true); setNotice(null);
    try{ await sendMessage(id,body,{replyToId:replyId}); await refresh(true); }
    catch(e:any){ setText(body);
      setNotice(e?.message??'Não foi possível enviar agora. Sua mensagem continua no campo.'); }
    finally{ setPending(prev=>prev.filter(m=>m.id!==optimistic.id)); setBusy(false); }
  };
  const pickMedia=async()=>{
    if(!id) return;
    try{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setNotice('Permita o acesso às fotos e vídeos para enviar mídia.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.85,videoMaxDuration:180});
    if(r.canceled||!r.assets?.[0]) return;
    const a=r.assets[0]; const isVideo=a.type==='video';
    setBusy(true); setNotice(isVideo?'Enviando vídeo…':'Enviando foto…');
      const url=await uploadMedia(a.uri,a.mimeType??(isVideo?'video/mp4':'image/jpeg'),
        a.fileName??mediaName(isVideo?'mp4':'jpg'));
      await sendMessage(id,text.trim(),{mediaUrl:url,mediaType:isVideo?'video':'image',replyToId:replyTo?.id});
      setText(''); setReplyTo(null); setNotice(null); await refresh(true);
    }catch(e:any){ setNotice(e?.message??'Não foi possível enviar a mídia agora.'); }
    finally{ setBusy(false); }
  };
  const openCall=(k:'video'|'audio')=>{ setCallKind(k); setModal('call'); };
  const quoted=(m:Message)=>m.replyToId?conv?.messages.find(x=>x.id===m.replyToId):undefined;
  const row=(icon:React.ReactNode,label:string,fn:()=>void|Promise<void>,danger=false,sub?:string)=>(
    <Pressable key={label} onPress={fn}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:12,opacity:pressed?0.6:1})}>
      {icon}<View style={{flex:1}}>
        <Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text>
        {sub?<Text style={{color:theme.muted,fontSize:13,paddingTop:2}}>{sub}</Text>:null}</View></Pressable>);
  const circleBtn=(label:string,icon:React.ReactNode,fn:()=>void)=>(
    <Glass><Pressable onPress={fn} accessibilityLabel={label}
      style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>{icon}</Pressable></Glass>);
  return <View style={{flex:1,backgroundColor:theme.bg}}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={0} style={{flex:1,paddingBottom:Platform.OS==='android'?kb:0}}>
    <FlatList ref={listRef} data={[...(conv?.messages??[]),...pending]} keyExtractor={m=>m.id}
      windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
      onScroll={e=>{ const {contentOffset,contentSize,layoutMeasurement}=e.nativeEvent;
        nearBottom.current=contentSize.height-contentOffset.y-layoutMeasurement.height<160; }}
      scrollEventThrottle={64}
      onContentSizeChange={()=>{ if(nearBottom.current) listRef.current?.scrollToEnd({animated:true}); }}
      contentContainerStyle={{paddingHorizontal:spacing.lg,paddingTop:insets.top+72,paddingBottom:16,gap:12,flexGrow:1}}
      renderItem={({item})=>{ const q=quoted(item);
        const grouped:Record<string,number>={};
        for(const r of item.reactions) grouped[r.emoji]=(grouped[r.emoji]??0)+1;
        const isPending=item.id.startsWith('pending-');
        return <Animated.View
          entering={isPending?FadeInDown.duration(280).springify().damping(20):undefined}
          style={{alignSelf:item.mine?'flex-end':'flex-start',maxWidth:'82%'}}>
          <Pressable onLongPress={()=>{ if(!item.deleted&&!isPending){ setSelected(item); setModal('message'); } }} delayLongPress={280}
            style={{backgroundColor:item.deleted?theme.surface:item.mine?theme.text:theme.surface,
              borderRadius:20,paddingVertical:12,paddingHorizontal:16,gap:8}}>
            {q?<View style={{paddingLeft:2,opacity:0.85}}>
              <Text numberOfLines={2} style={{color:item.mine?theme.bg:theme.muted,fontSize:13,lineHeight:17}}>
                {q.deleted?'Mensagem apagada':q.text||(q.mediaType==='video'?'Vídeo':'Foto')}</Text></View>:null}
            {item.deleted
              ?<Text style={{color:theme.muted,fontStyle:'italic',lineHeight:20}}>Mensagem apagada</Text>
              :<>
                {item.mediaUrl&&item.mediaType==='image'
                  ?<Pressable onPress={()=>setFull(item.mediaUrl!)}>
                    <Image source={{uri:item.mediaUrl}} style={{width:220,height:220,borderRadius:14,backgroundColor:theme.surfaceMuted}} contentFit="cover"/></Pressable>:null}
                {item.mediaUrl&&item.mediaType==='video'
                  ?<View style={{width:220}}><FeedVideo url={item.mediaUrl} inline/></View>:null}
                {item.text?<Text style={{color:item.mine?theme.bg:theme.text,lineHeight:20}}>{item.text}</Text>:null}
              </>}
          </Pressable>
          {isPending?<Text style={{color:theme.faint,fontSize:12.5,paddingTop:4,alignSelf:'flex-end'}}>Enviando</Text>:null}
          {Object.keys(grouped).length?<View style={{flexDirection:'row',gap:4,paddingTop:4,
              alignSelf:item.mine?'flex-end':'flex-start'}}>
            {Object.entries(grouped).map(([emoji,n])=>(
              <View key={emoji} style={{backgroundColor:theme.surface,borderRadius:999,paddingHorizontal:8,paddingVertical:4}}>
                <Text style={{fontSize:13}}>{emoji}{n>1?` ${n}`:''}</Text></View>))}
          </View>:null}
        </Animated.View>; }}
      ListEmptyComponent={<View style={{paddingTop:40}}>
        <EmptyState title={conv?'Nenhuma mensagem ainda':'Conversa não encontrada'}
          body={conv?`Mande a primeira mensagem para @${conv.user.username}. Segure uma mensagem para reagir, responder ou apagar.`:'Volte e abra a conversa de novo.'}/></View>}/>
    {notice?<Pressable onPress={()=>setNotice(null)}>
      <Text style={{color:theme.muted,paddingHorizontal:spacing.xl,paddingBottom:8,lineHeight:19}}>{notice}</Text></Pressable>:null}
    {replyTo?<View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingTop:4}}>
      <CornerUpLeft size={17} color={theme.muted}/>
      <Text numberOfLines={1} style={{flex:1,color:theme.muted,fontSize:13.5}}>
        Respondendo: {replyTo.text||(replyTo.mediaType==='video'?'Vídeo':'Foto')}</Text>
      <Pressable onPress={()=>setReplyTo(null)} hitSlop={8} accessibilityLabel="Cancelar resposta">
        <X size={18} color={theme.muted}/></Pressable>
    </View>:null}
    <View style={{paddingHorizontal:spacing.md,paddingTop:8,paddingBottom:(kb>0?10:insets.bottom+10)}}>
      <Glass>
        <View style={{flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:6,paddingVertical:5}}>
          <Pressable onPress={()=>setModal('plus')} disabled={!conv} hitSlop={6} accessibilityLabel="Mais opções de envio"
            style={{width:40,height:40,borderRadius:999,alignItems:'center',justifyContent:'center',opacity:!conv?0.45:1}}>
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
      </Glass>
    </View>
    </KeyboardAvoidingView>
    {/* topo flutuante sobre o fundo contínuo — sem barra */}
    <View pointerEvents="box-none" style={{position:'absolute',top:insets.top+8,left:spacing.md,right:spacing.md,
      flexDirection:'row',alignItems:'center',gap:8}}>
      {circleBtn('Voltar',<ChevronLeft size={22} color={theme.text}/>,()=>safeBack())}
      <Glass style={{flex:1}}>
        <Pressable onPress={()=>conv&&setModal('details')} accessibilityLabel="Detalhes da conversa"
          style={{flexDirection:'row',alignItems:'center',gap:10,paddingLeft:6,paddingRight:14,height:44}}>
          <Avatar user={conv?.user} size={32}/>
          <View style={{flex:1}}>
            <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',fontSize:15}}>{conv?.user.name??'Conversa'}</Text>
              {conv?<Seals user={conv.user}/>:null}</View>
            {conv?<Text numberOfLines={1} style={{color:theme.muted,fontSize:13}}>@{conv.user.username}</Text>:null}
          </View>
        </Pressable>
      </Glass>
      <Glass>
        <View style={{flexDirection:'row',alignItems:'center',height:44,paddingHorizontal:6}}>
          <Pressable onPress={()=>openCall('video')} hitSlop={6} accessibilityLabel="Reunião por vídeo"
            style={{width:40,height:44,alignItems:'center',justifyContent:'center'}}>
            <Video size={21} color={theme.text}/></Pressable>
          <Pressable onPress={()=>openCall('audio')} hitSlop={6} accessibilityLabel="Reunião por voz"
            style={{width:40,height:44,alignItems:'center',justifyContent:'center'}}>
            <Phone size={20} color={theme.text}/></Pressable>
        </View>
      </Glass>
      {circleBtn('Opções da conversa',<MoreHorizontal size={22} color={theme.text}/>,()=>conv&&setModal('options'))}
    </View>
    {/* UM modal por vez */}
    <Sheet visible={!!modal} onClose={()=>setModal(null)}>
      {modal==='message'?<View style={{gap:4}}>
        <View style={{flexDirection:'row',justifyContent:'space-between',paddingBottom:12,paddingHorizontal:4}}>
          {REACTIONS.map(emoji=>(
            <Pressable key={emoji} hitSlop={6} accessibilityLabel={`Reagir com ${emoji}`}
              onPress={async()=>{ const m=selected; setModal(null); if(!m||!id) return;
                await run(async()=>{ await reactMessage(id,m.id,emoji); return ''; }); }}
              style={{backgroundColor:selected?.reactions.some(r=>r.userId===state.me?.id&&r.emoji===emoji)
                ?theme.surfaceMuted:theme.button,borderRadius:999,width:46,height:46,alignItems:'center',justifyContent:'center'}}>
              <Text style={{fontSize:20}}>{emoji}</Text></Pressable>))}
        </View>
        {row(<CornerUpLeft size={21} color={theme.text}/>,'Responder',()=>{ if(selected) setReplyTo(selected); setModal(null); })}
        {selected?.text?row(<Copy size={21} color={theme.text}/>,'Copiar texto',async()=>{
          setModal(null); await Share.share({message:selected.text}).catch(()=>{}); }):null}
        {selected?.mine?row(<Trash2 size={21} color={theme.danger}/>,'Apagar mensagem',async()=>{
          setModal(null); if(!id||!selected) return;
          await run(async()=>{ await deleteMessage(id,selected.id); return 'Mensagem apagada.'; }); },true):null}
      </View>
      :modal==='plus'?<View>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18,paddingBottom:6}}>Enviar</Text>
        {row(<Video size={21} color={theme.text}/>,'Reunião',()=>openCall('video'),false,'Chamada de vídeo ou voz nesta conversa')}
        {row(<ImagePlus size={21} color={theme.text}/>,'Carregar',async()=>{ setModal(null); await pickMedia(); },false,'Foto ou vídeo da galeria')}
      </View>
      :modal==='call'?<View style={{alignItems:'center',gap:10,paddingVertical:8}}>
        <Avatar user={conv?.user} size={76}/>
        <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>{conv?.user.name}</Text>
          {conv?<Seals user={conv.user}/>:null}</View>
        <Text style={{color:theme.muted,textAlign:'center',lineHeight:20,paddingHorizontal:12}}>
          Reunião por {callKind==='video'?'vídeo':'voz'}: a chamada real ainda não está ligada neste app —
          nada de áudio ou câmera é aberto por aqui por enquanto.</Text>
        <Pressable onPress={()=>setModal(null)}
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:48,paddingHorizontal:32,justifyContent:'center',marginTop:6}}>
          <Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>Entendi</Text></Pressable>
      </View>
      :modal==='details'&&conv?<View style={{alignItems:'center',gap:8,paddingVertical:4}}>
        <Avatar user={conv.user} size={76}/>
        <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>{conv.user.name}</Text><Seals user={conv.user}/></View>
        <Text style={{color:theme.muted}}>@{conv.user.username}</Text>
        {conv.user.bio?<Text style={{color:theme.text,textAlign:'center',lineHeight:20,paddingHorizontal:12}}>{conv.user.bio}</Text>:null}
        <View style={{alignSelf:'stretch',paddingTop:8}}>
          {row(<UserRound size={21} color={theme.text}/>,'Ver perfil',()=>{ setModal(null); safePushAfterClose(`/perfil/${conv.user.username}`); })}
          {row(mutedConv?<Volume2 size={21} color={theme.text}/>:<VolumeX size={21} color={theme.text}/>,
            mutedConv?'Dessilenciar conversa':'Silenciar conversa',async()=>{ setModal(null); if(!id) return;
              await run(async()=>(await toggleMuteConversation(id))?'Conversa silenciada.':'Conversa dessilenciada.'); })}
        </View>
      </View>
      :modal==='confirmBlock'&&conv?<View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18}}>Bloquear @{conv.user.username}?</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>Você não verá mais posts dessa conta e ela não poderá te seguir nem mandar mensagem.</Text>
        <Pressable disabled={busy} onPress={async()=>{ setModal(null);
            await run(async()=>(await toggleBlockUser(conv.user.id))?`@${conv.user.username} bloqueado.`:`@${conv.user.username} desbloqueado.`); }}
          style={{backgroundColor:theme.danger,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>Bloquear</Text></Pressable>
        <Pressable onPress={()=>setModal('options')} style={{alignItems:'center',paddingVertical:6}}>
          <Text style={{color:theme.muted,fontWeight:'600'}}>Voltar</Text></Pressable>
      </View>
      :conv?<View style={{gap:4}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>
          Conversa com @{conv.user.username}</Text>
        {row(<UserRound size={21} color={theme.text}/>,'Ver perfil',()=>{ setModal(null); safePushAfterClose(`/perfil/${conv.user.username}`); })}
        {row(mutedConv?<Volume2 size={21} color={theme.text}/>:<VolumeX size={21} color={theme.text}/>,
          mutedConv?'Dessilenciar conversa':'Silenciar conversa',async()=>{ setModal(null); if(!id) return;
            await run(async()=>(await toggleMuteConversation(id))?'Conversa silenciada.':'Conversa dessilenciada.'); })}
        {row(mutedUser?<Volume2 size={21} color={theme.text}/>:<VolumeX size={21} color={theme.text}/>,
          mutedUser?`Dessilenciar @${conv.user.username}`:`Silenciar @${conv.user.username}`,async()=>{ setModal(null);
            await run(async()=>(await toggleMuteUser(conv.user.id))?`@${conv.user.username} silenciado.`:`@${conv.user.username} dessilenciado.`); })}
        {row(<Ban size={21} color={theme.danger}/>,
          blockedUser?`Desbloquear @${conv.user.username}`:`Bloquear @${conv.user.username}`,async()=>{
            if(blockedUser){ setModal(null);
              await run(async()=>(await toggleBlockUser(conv.user.id))?`@${conv.user.username} desbloqueado.`:''); }
            else setModal('confirmBlock'); },true)}
      </View>:null}
    </Sheet>
    <MediaFullscreen uri={modal?null:full} user={conv?.user} onClose={()=>setFull(null)}/>
  </View>;
}
