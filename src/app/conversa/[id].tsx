import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Share, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ban, Copy, CornerUpLeft, MoreHorizontal, Plus, Send, Trash2, UserRound, Volume2, VolumeX, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { deleteMessage, markConversationRead, reactMessage, sendMessage, toggleBlockUser, toggleMuteConversation, toggleMuteUser, uploadMedia } from '@/api/client';
import type { Message } from '@/api/types';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Avatar, ConfirmSheet, EmptyState, Sheet } from '@/components/ui';
import { MediaFullscreen } from '@/components/MediaFullscreen';
import { useAppState } from '@/state/AppState';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { radius, spacing, useTheme } from '@/theme';

const REACTIONS=['❤️','😂','😮','😢','👍','🔥'];

/** DM com opções: reagir, responder, copiar, apagar, foto/vídeo, perfil, silenciar e bloquear. */
export default function Conversa(){
  const {id}=useLocalSearchParams<{id:string}>(); const {theme}=useTheme();
  const {state,refresh}=useAppState();
  const conv=state.conversations.find(c=>c.id===id);
  const [text,setText]=useState(''); const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<string|null>(null);
  const [selected,setSelected]=useState<Message|null>(null);
  const [replyTo,setReplyTo]=useState<Message|null>(null);
  const [options,setOptions]=useState(false);
  const [confirmBlock,setConfirmBlock]=useState(false);
  const [full,setFull]=useState<string|null>(null);
  const [pending,setPending]=useState<Message[]>([]);
  const listRef=useRef<FlatList>(null);
  useEffect(()=>{ refresh(true); if(id) markConversationRead(id); },[id]);
  const mutedConv=!!state.me&&!!conv?.mutedByIds.includes(state.me.id);
  const mutedUser=!!conv&&state.mutedUserIds.includes(conv.user.id);
  const blockedUser=!!conv&&state.blockedUserIds.includes(conv.user.id);
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true);
    try{ setNotice(await fn()); await refresh(true); }
    catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  const send=async()=>{
    if(!text.trim()||!id) return; const body=text.trim(); const replyId=replyTo?.id;
    // entra na tela na hora, com animação e "Enviando" embaixo; o envio
    // real continua o mesmo (sendMessage) e a pendente sai quando ele volta
    const optimistic:Message={id:`pending-${Date.now()}`,text:body,mine:true,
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
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setNotice('Permita o acesso às fotos e vídeos para enviar mídia.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.85,videoMaxDuration:180});
    if(r.canceled||!r.assets?.[0]) return;
    const a=r.assets[0]; const isVideo=a.type==='video';
    setBusy(true); setNotice(isVideo?'Enviando vídeo…':'Enviando foto…');
    try{
      const url=await uploadMedia(a.uri,a.mimeType??(isVideo?'video/mp4':'image/jpeg'),
        a.fileName??`dm-${Date.now()}.${isVideo?'mp4':'jpg'}`);
      await sendMessage(id,text.trim(),{mediaUrl:url,mediaType:isVideo?'video':'image',replyToId:replyTo?.id});
      setText(''); setReplyTo(null); setNotice(null); await refresh(true);
    }catch(e:any){ setNotice(e?.message??'Não foi possível enviar a mídia agora.'); }
    finally{ setBusy(false); }
  };
  const quoted=(m:Message)=>m.replyToId?conv?.messages.find(x=>x.id===m.replyToId):undefined;
  const opt=(icon:React.ReactNode,label:string,fn:()=>Promise<string>,danger=false)=>(
    <Pressable key={label} onPress={async()=>{ setOptions(false); setSelected(null); await run(fn); }}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:12,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text></Pressable>);
  return <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={conv?conv.user.name:'Conversa'} subtitle={conv?`@${conv.user.username}`:undefined}
      right={conv?<View style={{flexDirection:'row',alignItems:'center',gap:16}}>
        <Avatar user={conv.user} size={34} onPress={()=>router.push(`/perfil/${conv.user.username}` as any)}/>
        <Pressable onPress={()=>setOptions(true)} hitSlop={10} accessibilityLabel="Opções da conversa">
          <MoreHorizontal size={23} color={theme.text}/></Pressable>
      </View>:undefined}/>
    {notice?<Pressable onPress={()=>setNotice(null)}>
      <Text style={{color:theme.muted,paddingHorizontal:spacing.xl,paddingBottom:8,lineHeight:19}}>{notice}</Text></Pressable>:null}
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={{flex:1}}>
    <FlatList ref={listRef} data={[...(conv?.messages??[]),...pending]} keyExtractor={m=>m.id}
      onContentSizeChange={()=>listRef.current?.scrollToEnd({animated:true})}
      contentContainerStyle={{padding:spacing.lg,gap:12,flexGrow:1}}
      renderItem={({item})=>{ const q=quoted(item);
        const grouped:Record<string,number>={};
        for(const r of item.reactions) grouped[r.emoji]=(grouped[r.emoji]??0)+1;
        const isPending=item.id.startsWith('pending-');
        return <Animated.View
          entering={isPending?FadeInDown.duration(280).springify().damping(20):undefined}
          style={{alignSelf:item.mine?'flex-end':'flex-start',maxWidth:'82%'}}>
          <Pressable onLongPress={()=>!item.deleted&&!isPending&&setSelected(item)} delayLongPress={280}
            style={{backgroundColor:item.deleted?theme.surface:item.mine?theme.text:theme.surface,
              borderRadius:20,paddingVertical:12,paddingHorizontal:16,gap:8}}>
            {q?<View style={{borderLeftWidth:3,borderLeftColor:item.mine?theme.bg:theme.muted,paddingLeft:8,opacity:0.85}}>
              <Text numberOfLines={2} style={{color:item.mine?theme.bg:theme.muted,fontSize:13,lineHeight:17}}>
                {q.deleted?'Mensagem apagada':q.text||(q.mediaType==='video'?'Vídeo':'Foto')}</Text></View>:null}
            {item.deleted
              ?<Text style={{color:theme.muted,fontStyle:'italic',lineHeight:20}}>Mensagem apagada</Text>
              :<>
                {item.mediaUrl&&item.mediaType==='image'
                  ?<Pressable onPress={()=>setFull(item.mediaUrl!)}>
                    <Image source={{uri:item.mediaUrl}} style={{width:220,height:220,borderRadius:14,backgroundColor:theme.surfaceMuted}} contentFit="cover"/></Pressable>:null}
                {item.mediaUrl&&item.mediaType==='video'
                  ?<Pressable onPress={()=>router.push('/shorts' as any)}
                    style={{width:220,height:140,borderRadius:14,backgroundColor:'#000',alignItems:'center',justifyContent:'center'}}>
                    <Text style={{color:'#fff',fontWeight:'800'}}>Vídeo</Text>
                    <Text style={{color:'rgba(255,255,255,0.7)',fontSize:12.5}}>Toque para ver em vídeos curtos</Text></Pressable>:null}
                {item.text?<Text style={{color:item.mine?theme.bg:theme.text,lineHeight:20}}>{item.text}</Text>:null}
              </>}
          </Pressable>
          {isPending?<Text style={{color:theme.faint,fontSize:11.5,paddingTop:4,alignSelf:'flex-end'}}>Enviando</Text>:null}
          {Object.keys(grouped).length?<View style={{flexDirection:'row',gap:4,paddingTop:4,
              alignSelf:item.mine?'flex-end':'flex-start'}}>
            {Object.entries(grouped).map(([emoji,n])=>(
              <View key={emoji} style={{backgroundColor:theme.surface,borderRadius:999,paddingHorizontal:8,paddingVertical:4}}>
                <Text style={{fontSize:13}}>{emoji}{n>1?` ${n}`:''}</Text></View>))}
          </View>:null}
        </Animated.View>; }}
      ListEmptyComponent={<EmptyState title={conv?'Nenhuma mensagem ainda':'Conversa não encontrada'}
        body={conv?`Mande a primeira mensagem para @${conv.user.username}. Segure uma mensagem para reagir, responder ou apagar.`:'Volte e abra a conversa de novo.'}/>}/>
    {replyTo?<View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingTop:8}}>
      <CornerUpLeft size={17} color={theme.muted}/>
      <Text numberOfLines={1} style={{flex:1,color:theme.muted,fontSize:13.5}}>
        Respondendo: {replyTo.text||(replyTo.mediaType==='video'?'Vídeo':'Foto')}</Text>
      <Pressable onPress={()=>setReplyTo(null)} hitSlop={8} accessibilityLabel="Cancelar resposta">
        <X size={18} color={theme.muted}/></Pressable>
    </View>:null}
    <View style={{paddingHorizontal:spacing.md,paddingVertical:10}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:4,
        backgroundColor:theme.input,borderRadius:radius.pill,
        paddingLeft:6,paddingRight:6,paddingVertical:5}}>
        <Pressable onPress={pickMedia} disabled={busy||!conv} hitSlop={6}
          accessibilityLabel="Enviar foto ou vídeo"
          style={{width:36,height:36,borderRadius:999,alignItems:'center',justifyContent:'center',
            opacity:!conv?0.45:1}}>
          <Plus size={21} color={theme.muted}/></Pressable>
        <TextInput value={text} onChangeText={setText} placeholder="Mensagem" placeholderTextColor={theme.faint}
          onSubmitEditing={send} returnKeyType="send" multiline
          style={{flex:1,color:theme.text,paddingHorizontal:6,paddingVertical:8,fontSize:15,maxHeight:110}}/>
        <Pressable onPress={send} disabled={!text.trim()} hitSlop={6} accessibilityLabel="Enviar"
          style={{width:38,height:38,borderRadius:999,backgroundColor:theme.text,
            alignItems:'center',justifyContent:'center',opacity:!text.trim()?0.35:1}}>
          <Send size={17} color={theme.bg}/></Pressable>
      </View>
    </View>
    </KeyboardAvoidingView>
    <Sheet visible={!!selected} onClose={()=>setSelected(null)}>
      <View style={{gap:4}}>
        <View style={{flexDirection:'row',justifyContent:'space-between',paddingBottom:12,paddingHorizontal:4}}>
          {REACTIONS.map(emoji=>(
            <Pressable key={emoji} hitSlop={6} accessibilityLabel={`Reagir com ${emoji}`}
              onPress={async()=>{ const m=selected; setSelected(null); if(!m||!id) return;
                await run(async()=>{ await reactMessage(id,m.id,emoji); return ''; }); }}
              style={{backgroundColor:selected?.reactions.some(r=>r.userId===state.me?.id&&r.emoji===emoji)
                ?theme.surfaceMuted:theme.button,borderRadius:999,width:46,height:46,alignItems:'center',justifyContent:'center'}}>
              <Text style={{fontSize:20}}>{emoji}</Text></Pressable>))}
        </View>
        {opt(<CornerUpLeft size={21} color={theme.text}/>,'Responder',async()=>{
          if(selected) setReplyTo(selected); return ''; })}
        {selected?.text?opt(<Copy size={21} color={theme.text}/>,'Copiar texto',async()=>{
          await Share.share({message:selected.text}).catch(()=>{}); return 'Texto pronto para compartilhar.'; }):null}
        {selected?.mine?opt(<Trash2 size={21} color={theme.danger}/>,'Apagar mensagem',async()=>{
          if(!id||!selected) return '';
          await deleteMessage(id,selected.id); return 'Mensagem apagada.'; },true):null}
      </View>
    </Sheet>
    <Sheet visible={options} onClose={()=>setOptions(false)}>
      <View style={{gap:4}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>
          Conversa com @{conv?.user.username}</Text>
        {opt(<UserRound size={21} color={theme.text}/>,'Ver perfil',async()=>{
          if(conv) router.push(`/perfil/${conv.user.username}` as any); return ''; })}
        {opt(mutedConv?<Volume2 size={21} color={theme.text}/>:<VolumeX size={21} color={theme.text}/>,
          mutedConv?'Dessilenciar conversa':'Silenciar conversa',async()=>{
            if(!id) return '';
            return (await toggleMuteConversation(id))?'Conversa silenciada.':'Conversa dessilenciada.'; })}
        {conv?opt(mutedUser?<Volume2 size={21} color={theme.text}/>:<VolumeX size={21} color={theme.text}/>,
          mutedUser?`Dessilenciar @${conv.user.username}`:`Silenciar @${conv.user.username}`,async()=>
            (await toggleMuteUser(conv.user.id))?`@${conv.user.username} silenciado.`:`@${conv.user.username} dessilenciado.`):null}
        {conv?opt(<Ban size={21} color={theme.danger}/>,
          blockedUser?`Desbloquear @${conv.user.username}`:`Bloquear @${conv.user.username}`,async()=>{
            if(blockedUser) return (await toggleBlockUser(conv.user.id))?`@${conv.user.username} desbloqueado.`:'';
            setConfirmBlock(true); return ''; },true):null}
      </View>
    </Sheet>
    <ConfirmSheet visible={confirmBlock} title={`Bloquear @${conv?.user.username}?`}
      body="Você não verá mais posts dessa conta e ela não poderá te seguir nem mandar mensagem."
      confirmLabel="Bloquear" danger busy={busy} onClose={()=>setConfirmBlock(false)}
      onConfirm={()=>{ setConfirmBlock(false); if(conv) run(async()=>
        (await toggleBlockUser(conv.user.id))?`@${conv.user.username} bloqueado.`:`@${conv.user.username} desbloqueado.`); }}/>
    <MediaFullscreen uri={full} user={conv?.user} onClose={()=>setFull(null)}/>
  </SafeAreaView>;
}
