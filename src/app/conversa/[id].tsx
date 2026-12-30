import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, Share, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { safeBack, safePushAfterClose } from '@/state/nav';
import { ArrowUp, Ban, Check, ChevronLeft, Copy, CornerUpLeft, ImagePlus, Mic, MoreHorizontal, Palette, Phone, Plus, Smile, Trash2, UserRound, Video, Volume2, VolumeX, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { deleteMessage, dmRequestAction, loadLocalDmBackgrounds, markConversationRead, reactMessage, saveDmBackground, sendMessage, toggleBlockUser, toggleMuteConversation, toggleMuteUser, uploadMedia } from '@/api/client';
import type { GifItem, Message } from '@/api/types';
import { Avatar, GlassSheetSurface, Seals, Sheet } from '@/components/ui';
import { DmEmojiPanel, DmGifPanel } from '@/components/DmComposerPanels';
import { MediaFullscreen } from '@/components/MediaFullscreen';
import { FeedVideo } from '@/components/FeedVideo';
import { VoiceMessage } from '@/components/VoiceMessage';
import { useAppState } from '@/state/AppState';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { radius, spacing, useTheme } from '@/theme';
import { showToast } from '@/components/Toast';
import { useKeyboardHeight } from '@/state/keyboard';

const pendingId = () => `pending-${Date.now()}`;
const mediaName = (ext:string) => `dm-${Date.now()}.${ext}`;
const REACTIONS=['❤️','😂','😮','😢','👍','🔥'];
type ModalKind=null|'message'|'options'|'details'|'plus'|'call'|'confirmBlock'|'background'|'confirmDelete';
/** Painel acima do composer (menu +): um por vez, fora do modal. */
type ComposerPanel=null|'emoji'|'gif';
/** Rótulo curto de mídia p/ citação/resposta/prévia. */
const mediaLabel=(m:Message)=>m.mediaType==='gif'||m.kind==='gif'?'GIF'
  :m.mediaType==='video'?'Vídeo':m.mediaType==='audio'?'Mensagem de voz':'Foto';


/** Fundo da DM (só p/ mim, por conversa): presets preto/branco/cinza,
 * gradientes discretos e paleta de cores. Valor guardado é a cor hex
 * ou "linear-gradient(...)" — o mesmo texto que o site usa. */
const BG_PRESETS:{label:string;value:string|null}[]=[
  {label:'Padrão',value:null},
  {label:'Preto',value:'#111214'},
  {label:'Branco',value:'#FFFFFF'},
  {label:'Cinza escuro',value:'#202327'},
  {label:'Cinza claro',value:'#E9EEF1'},
  {label:'Preto e cinza',value:'linear-gradient(180deg,#111214,#2A2E35)'},
  {label:'Branco e cinza',value:'linear-gradient(180deg,#FFFFFF,#D9DEE3)'},
  {label:'Grafite',value:'linear-gradient(160deg,#16181C,#3A3F44)'},
  {label:'Névoa',value:'linear-gradient(160deg,#F7F9FA,#C9D1D9)'},
];
const BG_COLORS=['#0F1B2D','#12261C','#2A1420','#241A0F','#1B1B2F','#2F2F2F',
  '#DCE8F5','#DDF0E4','#F5DCE8','#F5EBDC','#E2E2F5','#E8E8E8'];
const bgColors=(v:string)=>v.match(/#[0-9a-fA-F]{6}/g)??[];
const isDarkBg=(v:string)=>{ const cs=bgColors(v); if(!cs.length) return true;
  const lum=cs.reduce((a,c)=>{ const n=parseInt(c.slice(1),16);
    return a+(0.2126*((n>>16)&255)+0.7152*((n>>8)&255)+0.0722*(n&255))/255; },0)/cs.length;
  return lum<0.55; };
/** Gradiente sem lib nova: faixas de opacidade da 1ª cor sobre a última. */
function DmBackground({value}:{value:string}){
  const cs=bgColors(value);
  if(cs.length<2) return <View pointerEvents="none"
    style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:cs[0]??'#000000'}}/>;
  return <View pointerEvents="none"
    style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:cs[cs.length-1]}}>
    {Array.from({length:16},(_,i)=><View key={i}
      style={{flex:1,backgroundColor:cs[0],opacity:1-i/16}}/>)}
  </View>;
}

/** Pílula de vidro flutuante: transparente, SEM contorno. Android sem
 * BlurView nativo (só translúcido); iOS desfoque leve. */
function Glass({children,style}:{children:React.ReactNode;style?:any}){
  const {theme}=useTheme();
  return <GlassSheetSurface intensity={22}
    style={[{borderRadius:radius.pill,overflow:'hidden',
      backgroundColor:theme.dark?'rgba(36,39,44,0.92)':'rgba(255,255,255,0.94)'},style]}>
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
  const [panel,setPanel]=useState<ComposerPanel>(null);
  const [callKind,setCallKind]=useState<'video'|'audio'>('video');
  const [full,setFull]=useState<string|null>(null);
  const [pending,setPending]=useState<Message[]>([]);
  const [bgOverride,setBgOverride]=useState<string|null|undefined>(undefined);
  const [localBgs,setLocalBgs]=useState<Record<string,string>>({});
  const [hiddenIds,setHiddenIds]=useState<Set<string>>(new Set());
  useEffect(()=>{ loadLocalDmBackgrounds().then(setLocalBgs).catch(()=>{}); },[]);
  const bg=bgOverride!==undefined?bgOverride
    :(id?state.userPreferences?.dmBackgrounds?.[id]??localBgs[id]??null:null);
  const darkBg=bg?isDarkBg(bg):theme.dark;
  const onBg=darkBg?'#E7E9EA':'#0F1419';
  const onBgMuted=darkBg?'rgba(231,233,234,0.65)':'rgba(15,20,25,0.6)';
  const applyBackground=(value:string|null)=>{ if(!id) return;
    setBgOverride(value);
    setLocalBgs(prev=>{ const next={...prev};
      if(value) next[id]=value; else delete next[id]; return next; });
    saveDmBackground(id,value)
      .then(()=>showToast(value?'Fundo atualizado.':'Fundo padrão de volta.'))
      .catch(()=>showToast('Fundo salvo neste aparelho; não sincronizou agora.')); };
  const listRef=useRef<FlatList>(null); const nearBottom=useRef(true);
  useEffect(()=>{ refresh(true).catch(()=>{}); if(id) markConversationRead(id).catch(()=>{}); },[id,refresh]);
  const isRequest=!!conv?.isRequest&&conv.requestForUserId===state.me?.id;
  const requestAction=async(action:'accept'|'decline')=>{ if(!id) return;
    try{ await dmRequestAction(id,action); await refresh(true);
      showToast(action==='accept'?'Solicitação aceita.':'Solicitação recusada.');
      if(action==='decline') safeBack();
    }catch(e:any){ showToast(e?.message??'Não foi possível agora.'); } };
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
  /** Menu + -> painel acima do composer (teclado sai, painel entra). */
  const openPanel=(p:Exclude<ComposerPanel,null>)=>{
    setModal(null); Keyboard.dismiss(); setPanel(p); };
  /** Tocar no GIF envia na hora (kind gif/imageUrl), otimista na bolha. */
  const sendGif=async(gif:GifItem)=>{
    if(!id) return; const replyId=replyTo?.id;
    const optimistic:Message={id:pendingId(),text:'',mine:true,
      createdAt:new Date().toISOString(),reactions:[],replyToId:replyId,
      kind:'gif',imageUrl:gif.url,mediaUrl:gif.url,mediaType:'gif',
      width:gif.width||undefined,height:gif.height||undefined};
    setPending(prev=>[...prev,optimistic]); setNotice(null);
    try{
      await sendMessage(id,'',{kind:'gif',imageUrl:gif.url,
        width:gif.width||undefined,height:gif.height||undefined,replyToId:replyId});
      setReplyTo(null); setPanel(null); await refresh(true);
    }catch(e:any){
      setNotice(e?.message??'Não foi possível enviar o GIF agora.');
      throw e;
    }finally{ setPending(prev=>prev.filter(m=>m.id!==optimistic.id)); }
  };
  const insertEmoji=(emoji:string)=>setText(v=>v+emoji);
  const backspace=()=>setText(v=>Array.from(v).slice(0,-1).join(''));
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
    {bg?<DmBackground value={bg}/>:null}
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={0} style={{flex:1,paddingBottom:Platform.OS==='android'?kb:0}}>
    <FlatList ref={listRef} data={[...(conv?.messages??[]).filter(m=>!hiddenIds.has(m.id)),...pending]} keyExtractor={m=>m.id}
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
            style={{backgroundColor:item.deleted?(bg?(darkBg?'rgba(255,255,255,0.10)':'rgba(15,20,25,0.06)'):theme.surface)
                :item.mine?(bg?(darkBg?'#FFFFFF':'#0F1419'):theme.text)
                :(bg?(darkBg?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)'):theme.surface),
              borderRadius:20,paddingVertical:12,paddingHorizontal:16,gap:8}}>
            {q?<View style={{paddingLeft:2,opacity:0.85}}>
              <Text numberOfLines={2} style={{color:bg?(item.mine?(darkBg?'rgba(0,0,0,0.55)':'rgba(255,255,255,0.65)'):onBgMuted):(item.mine?theme.bg:theme.muted),fontSize:13,lineHeight:17}}>
                {q.deleted?'Mensagem apagada':q.text||mediaLabel(q)}</Text></View>:null}
            {item.deleted
              ?<Text style={{color:bg?onBgMuted:theme.muted,fontStyle:'italic',lineHeight:20}}>Mensagem apagada</Text>
              :<>
                {(item.kind==='gif'||item.mediaType==='gif')&&(item.imageUrl||item.mediaUrl)
                  ?<Pressable onPress={()=>setFull((item.imageUrl??item.mediaUrl)!)}
                      accessibilityLabel="GIF em tela cheia">
                    {/* expo-image anima o GIF; altura pela proporção real */}
                    <Image source={{uri:(item.imageUrl??item.mediaUrl)!}}
                      style={{width:220,borderRadius:14,backgroundColor:theme.surfaceMuted,
                        height:item.width&&item.height
                          ?Math.max(140,Math.min(300,220*item.height/item.width)):220}}
                      contentFit="cover" cachePolicy="memory-disk"/></Pressable>
                :item.mediaUrl&&item.mediaType==='image'
                  ?<Pressable onPress={()=>setFull(item.mediaUrl!)}>
                    <Image source={{uri:item.mediaUrl}} style={{width:220,height:220,borderRadius:14,backgroundColor:theme.surfaceMuted}} contentFit="cover"/></Pressable>:null}
                {item.mediaUrl&&item.mediaType==='video'
                  ?<View style={{width:220}}><FeedVideo url={item.mediaUrl} inline/></View>:null}
                {item.mediaUrl&&(item.mediaType==='audio')
                  ?<VoiceMessage url={item.mediaUrl} durationSec={item.durationSec} waveform={item.waveform} mine={item.mine&&!bg}/>:null}
                {item.text?<Text style={{color:bg?(item.mine?(darkBg?'#000000':'#FFFFFF'):onBg):(item.mine?theme.bg:theme.text),lineHeight:20}}>{item.text}</Text>:null}
              </>}
          </Pressable>
          {isPending?<Text style={{color:bg?onBgMuted:theme.faint,fontSize:12.5,paddingTop:4,alignSelf:'flex-end'}}>Enviando</Text>:null}
          {Object.keys(grouped).length?<View style={{flexDirection:'row',gap:4,paddingTop:4,
              alignSelf:item.mine?'flex-end':'flex-start'}}>
            {Object.entries(grouped).map(([emoji,n])=>(
              <View key={emoji} style={{backgroundColor:bg?(darkBg?'rgba(255,255,255,0.16)':'rgba(15,20,25,0.08)'):theme.surface,borderRadius:999,paddingHorizontal:8,paddingVertical:4}}>
                <Text style={{fontSize:13,color:bg?onBg:theme.text}}>{emoji}{n>1?` ${n}`:''}</Text></View>))}
          </View>:null}
        </Animated.View>; }}
      ListEmptyComponent={<View style={{paddingTop:40,alignItems:'center',gap:8,paddingHorizontal:24}}>
        <Text style={{color:bg?onBg:theme.text,fontWeight:'700',fontSize:17,textAlign:'center'}}>
          {conv?'Nenhuma mensagem ainda':'Conversa não encontrada'}</Text>
        <Text style={{color:bg?onBgMuted:theme.muted,lineHeight:20,textAlign:'center'}}>
          {conv?`Mande a primeira mensagem para @${conv.user.username}. Segure uma mensagem para reagir, responder ou apagar.`:'Volte e abra a conversa de novo.'}</Text>
      </View>}/>
    {isRequest&&conv?<View style={{flexDirection:'row',alignItems:'center',gap:10,
        paddingHorizontal:spacing.lg,paddingVertical:10}}>
      <View style={{flex:1}}>
        <Text style={{color:bg?onBg:theme.text,fontWeight:'800'}}>Solicitação de mensagem</Text>
        <Text style={{color:bg?onBgMuted:theme.muted,fontSize:13.5}}>Aceite para conversar com @{conv.user.username}.</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Aceitar solicitação"
        onPress={()=>requestAction('accept')}
        style={{height:36,paddingHorizontal:16,borderRadius:999,backgroundColor:theme.publish,alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:theme.publishText,fontWeight:'800',fontSize:14}}>Aceitar</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Recusar solicitação"
        onPress={()=>requestAction('decline')}
        style={{height:36,paddingHorizontal:16,borderRadius:999,borderWidth:1,
          borderColor:bg?onBgMuted:theme.border,alignItems:'center',justifyContent:'center'}}>
        <Text style={{color:bg?onBg:theme.text,fontWeight:'700',fontSize:14}}>Recusar</Text></Pressable>
    </View>:null}
    {notice?<Pressable onPress={()=>setNotice(null)}>
      <Text style={{color:bg?onBgMuted:theme.muted,paddingHorizontal:spacing.xl,paddingBottom:8,lineHeight:19}}>{notice}</Text></Pressable>:null}
    {replyTo?<View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingTop:4}}>
      <CornerUpLeft size={17} color={bg?onBgMuted:theme.muted}/>
      <Text numberOfLines={1} style={{flex:1,color:bg?onBgMuted:theme.muted,fontSize:13.5}}>
        Respondendo: {replyTo.text||mediaLabel(replyTo)}</Text>
      <Pressable onPress={()=>setReplyTo(null)} hitSlop={8} accessibilityLabel="Cancelar resposta">
        <X size={18} color={bg?onBgMuted:theme.muted}/></Pressable>
    </View>:null}
    {panel==='gif'?<DmGifPanel onPick={sendGif} onClose={()=>setPanel(null)}/>
    :panel==='emoji'?<DmEmojiPanel onEmoji={insertEmoji} onBackspace={backspace}
      onClose={()=>setPanel(null)}/>:null}
    <View style={{paddingHorizontal:spacing.md,paddingTop:8,paddingBottom:(kb>0?10:insets.bottom+10)}}>
      <Glass>
        <View style={{flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:6,paddingVertical:5}}>
          <Pressable onPress={()=>setModal('plus')} disabled={!conv} hitSlop={6} accessibilityLabel="Mais opções de envio"
            style={{width:40,height:40,borderRadius:999,alignItems:'center',justifyContent:'center',opacity:!conv?0.45:1}}>
            <Plus size={22} color={theme.text}/></Pressable>
          <TextInput value={text} onChangeText={setText} placeholder="Mensagem" placeholderTextColor={theme.faint}
            onFocus={()=>setPanel(null)}
            onSubmitEditing={send} returnKeyType="send" multiline
            style={{flex:1,color:theme.text,paddingHorizontal:6,paddingVertical:8,fontSize:15,maxHeight:110}}/>
          {text.trim()
            ?<Pressable onPress={send} hitSlop={6} accessibilityLabel="Enviar"
              style={{width:40,height:40,borderRadius:999,backgroundColor:theme.publish,alignItems:'center',justifyContent:'center'}}>
              <ArrowUp size={19} color={theme.publishText}/></Pressable>
            :<Pressable onPress={()=>setNotice('Gravar mensagem de voz ainda não está disponível neste app (falta o módulo de áudio). Vozes recebidas tocam aqui.')} hitSlop={6}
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
        {selected?.mine?row(<Trash2 size={21} color={theme.danger}/>,'Apagar mensagem',
          ()=>setModal('confirmDelete'),true,'Apaga para você e para a outra pessoa'):null}
      </View>
      :modal==='plus'?<View>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18,paddingBottom:6}}>Enviar</Text>
        {row(<View style={{width:28,alignItems:'center'}}><Smile size={21} color={theme.text}/></View>,
          'Emoji',()=>openPanel('emoji'))}
        {row(<View style={{width:28,alignItems:'center'}}>
            <View style={{borderWidth:1.5,borderColor:theme.text,borderRadius:6,
              paddingHorizontal:4,paddingVertical:2}}>
              <Text style={{color:theme.text,fontWeight:'900',fontSize:10,letterSpacing:0.5}}>GIF</Text></View></View>,
          'GIF',()=>openPanel('gif'))}
        {row(<View style={{width:28,alignItems:'center'}}><ImagePlus size={21} color={theme.text}/></View>,
          'Carregar',async()=>{ setModal(null); setPanel(null); await pickMedia(); },false,'Foto ou vídeo da galeria')}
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
          {row(<Palette size={21} color={theme.text}/>,'Fundo da conversa',()=>setModal('background'),
            false,'Só você vê, nesta conversa')}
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
      :modal==='background'?<View style={{gap:14}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18}}>Fundo da conversa</Text>
        <Text style={{color:theme.muted,lineHeight:19}}>Só você vê este fundo, nesta conversa.</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
          {BG_PRESETS.map(preset=>{ const cs=preset.value?bgColors(preset.value):[];
            const selected=(bg??null)===preset.value;
            return <Pressable key={preset.label} onPress={()=>applyBackground(preset.value)}
              accessibilityLabel={`Fundo ${preset.label}`} accessibilityState={{selected}}
              style={{width:64,alignItems:'center',gap:6}}>
              <View style={{width:52,height:52,borderRadius:16,overflow:'hidden',
                backgroundColor:cs[cs.length-1]??theme.bg,
                borderWidth:selected?2:1,borderColor:selected?theme.text:theme.border,
                alignItems:'center',justifyContent:'center'}}>
                {cs.length>1?<View style={{position:'absolute',top:0,left:0,right:0,height:26,
                  backgroundColor:cs[0],opacity:0.75}}/>:null}
                {selected?<Check size={20} color={preset.value&&isDarkBg(preset.value)?'#FFFFFF':'#0F1419'}/>:null}
              </View>
              <Text numberOfLines={1} style={{color:theme.muted,fontSize:11.5}}>{preset.label}</Text>
            </Pressable>; })}
        </View>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Cor personalizada</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
          {BG_COLORS.map(color=>{ const selected=bg===color;
            return <Pressable key={color} onPress={()=>applyBackground(color)}
              accessibilityLabel={`Fundo ${color}`} accessibilityState={{selected}}
              style={{width:40,height:40,borderRadius:999,backgroundColor:color,
                borderWidth:selected?2:1,borderColor:selected?theme.text:theme.border,
                alignItems:'center',justifyContent:'center'}}>
              {selected?<Check size={17} color={isDarkBg(color)?'#FFFFFF':'#0F1419'}/>:null}
            </Pressable>; })}
        </View>
        {bg?row(<Palette size={21} color={theme.text}/>,'Voltar ao padrão',()=>applyBackground(null)):null}
        <Pressable onPress={()=>setModal(null)}
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:48,
            alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:theme.publishText,fontWeight:'700',fontSize:15}}>Pronto</Text></Pressable>
      </View>
      :modal==='confirmDelete'&&selected?.mine?<View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18}}>Apagar mensagem?</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>
          Apaga para você{conv?` e para @${conv.user.username}`:' e para a outra pessoa'}. Não dá para desfazer.</Text>
        <Pressable disabled={busy} onPress={async()=>{ const m=selected; setModal(null);
            if(!id||!m) return;
            setHiddenIds(prev=>new Set(prev).add(m.id));
            try{ await deleteMessage(id,m.id); showToast('Mensagem apagada.'); await refresh(true); }
            catch(e:any){ setHiddenIds(prev=>{ const next=new Set(prev); next.delete(m.id); return next; });
              setNotice(e?.message??'Não foi possível apagar agora.'); } }}
          style={{backgroundColor:theme.danger,borderRadius:radius.pill,height:50,
            alignItems:'center',justifyContent:'center',opacity:busy?0.6:1}}>
          <Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>Apagar</Text></Pressable>
        <Pressable onPress={()=>setModal('message')} style={{alignItems:'center',paddingVertical:6}}>
          <Text style={{color:theme.muted,fontWeight:'600'}}>Cancelar</Text></Pressable>
      </View>
      :conv?<View style={{gap:4}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>
          Conversa com @{conv.user.username}</Text>
        {row(<UserRound size={21} color={theme.text}/>,'Ver perfil',()=>{ setModal(null); safePushAfterClose(`/perfil/${conv.user.username}`); })}
        {row(<Palette size={21} color={theme.text}/>,'Fundo da conversa',()=>setModal('background'),
          false,'Só você vê, nesta conversa')}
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
