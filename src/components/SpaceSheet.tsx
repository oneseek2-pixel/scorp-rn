import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { ArrowUp, Check, Hand, LogOut, Mic, MicOff, Plus, Share as ShareIcon, X } from 'lucide-react-native';
import { Image } from 'expo-image';
import { approveSpeaker, endSpace, joinSpace, leaveSpace, removeSharedPost, requestToSpeak, sendSpaceMessage, sharePostToSpace } from '@/api/client';
import type { User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import { Avatar, GlassSheetSurface, Seals, useModalMounted } from './ui';
import { safePushAfterClose } from '@/state/nav';
import { GrayBtn, Notice, SectionLabel } from './common';

/** Space em modal/sheet igual ao site (não página completa): vidro
 * transparente na cor do tema, leve desfoque, sem contorno/linha,
 * um modal por vez (main/picker/confirmEnd trocam o conteúdo da
 * mesma folha), fecha por toque fora / voltar. Nenhum handler
 * derruba o app. */
const safeShare = (message: string) => {
  try { Share.share({ message }).catch(() => {}); } catch {}
};
function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return color;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
function GlassSheet({ visible=true, onClose, children }: { visible?: boolean; onClose: () => void; children: React.ReactNode }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(240);
  useEffect(() => { y.value = withSpring(0, { damping: 26, stiffness: 260, mass: 0.9 }); setTimeout(()=>{try{y.value=0;}catch{}},220); }, [y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const close = () => { try { onClose(); } catch {} };
  const mounted = useModalMounted(visible); if (!mounted) return null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: theme.overlay }}
          onPress={close} accessibilityLabel="Fechar" />
        <Animated.View style={[{ maxHeight: '80%', marginHorizontal: 12,
          marginBottom: insets.bottom + 12, borderRadius: 24, overflow: 'hidden' }, anim]}>
          <GlassSheetSurface
            style={{ backgroundColor: withAlpha(theme.modal, theme.dark ? 0.96 : 0.97),
              paddingTop: 12 }}>
            <View style={{ alignSelf: 'center', width: 42, height: 5, borderRadius: 3,
              backgroundColor: theme.dark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.22)',
              marginBottom: 8 }} />
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}>
              {children}
            </ScrollView>
          </GlassSheetSurface>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function SpaceSheet({spaceId,onClose}:{spaceId:string|null;onClose:()=>void}){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  const [muted,setMuted]=useState(true);
  const [mode,setMode]=useState<'main'|'picker'|'confirmEnd'>('main');
  const [busy,setBusy]=useState(false);
  const [chatText,setChatText]=useState(''); const [sendingChat,setSendingChat]=useState(false);
  const [seenSpaceId,setSeenSpaceId]=useState(spaceId);
  if(seenSpaceId!==spaceId){ setSeenSpaceId(spaceId); setMode('main'); }
  const safeRefresh=()=>{ try{ refresh(true).catch(()=>{}); }catch{} };
  useEffect(()=>{ if(!spaceId) return;
    safeRefresh();
    if(signedIn){ try{ joinSpace(spaceId).then(()=>safeRefresh()).catch(()=>{}); }catch{} }
    const t=setInterval(safeRefresh,10000); return ()=>clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[spaceId,signedIn]);
  const [lastSpaceId,setLastSpaceId]=useState<string|null>(spaceId);
  if(spaceId&&spaceId!==lastSpaceId) setLastSpaceId(spaceId);
  const effectiveId=spaceId??lastSpaceId;
  const space=(state.spaces??[]).find(s=>s?.id===effectiveId);
  const byId=(pid?:string|null)=>pid?(state.users??[]).find(u=>u?.id===pid):undefined;
  const run=async(fn:()=>Promise<string>)=>{ if(busy) return; setBusy(true);
    try{ const m=await fn(); setNotice(typeof m==='string'&&m?m:null); safeRefresh(); }
    catch(e:any){ setNotice(typeof e?.message==='string'?e.message:'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  if(!effectiveId) return <GlassSheet visible={false} onClose={onClose}><View/></GlassSheet>;
  if(!space) return <GlassSheet visible={!!spaceId} onClose={onClose}><View style={{gap:12}}>
    <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Space</Text>
    <Text style={{color:theme.muted,lineHeight:20}}>Carregando a sala… se ela foi encerrada, volte para Spaces.</Text>
    <GrayBtn label="Fechar" onPress={()=>{ try{ onClose(); }catch{} }}/></View></GlassSheet>;
  const speakerIds=space.speakerIds??[]; const participantIds=space.participantIds??[];
  const requestedIds=space.requestedSpeakerIds??[]; const sharedPosts=space.sharedPosts??[];
  const speakers=speakerIds.map(byId).filter(Boolean) as User[];
  const listeners=participantIds.filter(pid=>!speakerIds.includes(pid)).map(byId).filter(Boolean) as User[];
  const requests=requestedIds.map(byId).filter(Boolean) as User[];
  const isHost=state.me?.id===space.hostId;
  const iSpeak=!!state.me&&speakerIds.includes(state.me.id);
  const iRequested=!!state.me&&requestedIds.includes(state.me.id);
  const live=space.status==='live';
  const person=(u:User,role:string)=>(
    <Pressable key={u.id} disabled={!u.username} onPress={()=>{ try{ onClose(); }catch{} if(u.username) safePushAfterClose(`/perfil/${encodeURIComponent(u.username)}`); }}
      style={{alignItems:'center',gap:4,width:76}}>
      <View><Avatar user={u} size={58}/>
        {role!=='Ouvindo'?<View style={{position:'absolute',right:-3,bottom:-3,backgroundColor:(theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)'),
          borderRadius:999,padding:4}}>
          {muted&&u.id===state.me?.id?<MicOff size={12} color={theme.muted}/>:<Mic size={12} color={theme.text}/>}</View>:null}
      </View>
      <View style={{flexDirection:'row',gap:4,alignItems:'center',maxWidth:76}}>
        <Text style={{color:theme.text,fontWeight:'700',fontSize:13}} numberOfLines={1}>{u.name??'Scorp'}</Text><Seals user={u}/></View>
      <Text style={{color:theme.muted,fontSize:13}}>{role}</Text>
    </Pressable>);
  return <GlassSheet visible={!!spaceId} onClose={onClose}>
    {mode==='main'?<View style={{gap:12}}>
      <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
        {live?<View style={{width:9,height:9,borderRadius:5,backgroundColor:'#E5484D'}}/>:null}
        <Text style={{color:live?'#E5484D':theme.muted,fontWeight:'800',fontSize:12.5}}>
          {live?'AO VIVO':'ENCERRADO'} · {participantIds.length} na sala</Text>
        <View style={{flex:1}}/>
        <Pressable hitSlop={8} accessibilityLabel="Compartilhar Space"
          onPress={()=>safeShare(`${space.title??'Space'}\nhttps://scorp-teste.pages.dev/#spaces`)}>
          <ShareIcon size={20} color={theme.text}/></Pressable>
      </View>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20,lineHeight:27}}>{space.title??'Space'}</Text>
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
          <View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'800'}}>{u.name??'Scorp'}</Text>
            <Text style={{color:theme.muted}}>@{u.username??''} quer falar</Text></View>
          <Pressable hitSlop={8} accessibilityLabel={`Aprovar ${u.name}`}
            onPress={()=>run(async()=>{ await approveSpeaker(space.id,u.id,true); return `${u.name} agora pode falar.`; })}
            style={{backgroundColor:(theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)'),borderRadius:999,padding:8}}><Check size={19} color={theme.text}/></Pressable>
          <Pressable hitSlop={8} accessibilityLabel={`Recusar ${u.name}`}
            onPress={()=>run(async()=>{ await approveSpeaker(space.id,u.id,false); return `Pedido de ${u.name} recusado.`; })}
            style={{backgroundColor:(theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)'),borderRadius:999,padding:8}}><X size={19} color={theme.danger}/></Pressable>
        </View>)}
      </>:null}
      <SectionLabel>OUVINDO</SectionLabel>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
        {listeners.length?listeners.map(u=>person(u,'Ouvindo'))
          :<Text style={{color:theme.muted}}>Ninguém só ouvindo agora.</Text>}
      </View>
      {live?<View style={{flexDirection:'row',flexWrap:'wrap',gap:12,paddingTop:8}}>
        {!signedIn?<GrayBtn label="Entrar para participar" onPress={()=>{ try{ onClose(); }catch{} safePushAfterClose('/login'); }}/>:null}
        {signedIn&&!iSpeak?<Pressable disabled={busy}
          onPress={()=>run(async()=> (await requestToSpeak(space.id))?'Pedido enviado. O anfitrião aprova aqui na sala.':'Pedido cancelado.')}
          style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:iRequested?theme.publish:(theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)'),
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
          onPress={()=>run(async()=>{ await leaveSpace(space.id); try{ onClose(); }catch{} return ''; })}
          style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:(theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)'),
            borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
          <LogOut size={18} color={theme.danger}/>
          <Text style={{color:theme.danger,fontWeight:'800'}}>Sair do Space</Text></Pressable>:null}
        {isHost?<Pressable disabled={busy} onPress={()=>setMode('confirmEnd')}
          style={{backgroundColor:theme.danger,borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
          <Text style={{color:'#fff',fontWeight:'800'}}>Encerrar Space</Text></Pressable>:null}
      </View>:null}
      <SectionLabel>POSTS NA SALA</SectionLabel>
      {sharedPosts.length?sharedPosts.map(sp=>{
        const p=(state.allPosts??[]).find(x=>x?.id===sp?.postId);
        const sender=byId(sp.senderId??'');
        if(!p) return <View key={sp.id} style={{paddingVertical:8}}>
          <Text style={{color:theme.muted}}>Post não está mais disponível.</Text></View>;
        return <View key={sp.id} style={{flexDirection:'row',gap:12,paddingVertical:12,
            backgroundColor:(theme.dark?'rgba(255,255,255,0.14)':'rgba(15,20,25,0.08)'),borderRadius:16,paddingHorizontal:12,marginBottom:8}}>
          <Avatar user={p.author??null} size={38} onPress={p.author?.username?()=>{ try{ onClose(); }catch{} safePushAfterClose(`/perfil/${encodeURIComponent(p.author.username)}`); }:undefined}/>
          <Pressable style={{flex:1,minWidth:0}} onPress={()=>{ try{ onClose(); }catch{} safePushAfterClose(`/post/${encodeURIComponent(p.id)}`); }}>
            <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',flexShrink:1}}>{p.author?.name??'Scorp'}</Text>
              {p.author?<Seals user={p.author}/>:null}
              <Text style={{color:theme.muted,fontSize:12.5}}>@{p.author?.username??''}</Text></View>
            {p.text?<Text style={{color:theme.text,lineHeight:20}} numberOfLines={3}>{p.text}</Text>:null}
            {p.imageUrl?<Image source={{uri:p.imageUrl}} style={{width:'100%',height:150,borderRadius:12,marginTop:8,backgroundColor:'transparent'}} contentFit="cover"/>:null}
            {p.videoUrl?<Text style={{color:theme.muted,fontSize:12.5,paddingTop:4}}>Vídeo · toque para abrir</Text>:null}
            {sender?<Text style={{color:theme.muted,fontSize:13,paddingTop:4}}>Enviado por @{sender.username}</Text>:null}
          </Pressable>
          {(sp.senderId===state.me?.id||isHost)?<Pressable hitSlop={8} accessibilityLabel="Tirar post da sala"
            onPress={()=>run(async()=>{ await removeSharedPost(space.id,sp.id); return 'Post tirado da sala.'; })}>
            <X size={18} color={theme.muted}/></Pressable>:null}
        </View>; })
        :<Text style={{color:theme.muted,textAlign:'center',padding:12}}>
          Nenhum post na sala ainda. Toque em Enviar post para compartilhar um aqui.</Text>}
      {/* Chat da live embaixo: mensagens reais da sala (servidor). */}
      <SectionLabel>CHAT DA LIVE</SectionLabel>
      {(space.messages??[]).length
        ? [...(space.messages??[])].sort((a,b)=>(Date.parse(a.createdAt??'')||0)-(Date.parse(b.createdAt??'')||0))
            .slice(-30).map(m=>{ const u=byId(m.senderId);
              return <View key={m.id} style={{flexDirection:'row',gap:10,alignItems:'flex-start',paddingVertical:6}}>
                <Avatar user={u??null} size={30}/>
                <View style={{flex:1,minWidth:0}}>
                  <Text style={{color:theme.muted,fontSize:12.5,fontWeight:'700'}}>{u?.name??'Scorp'}{u?.username?` · @${u.username}`:''}</Text>
                  <Text style={{color:theme.text,lineHeight:19}}>{m.text}</Text>
                </View></View>; })
        :<Text style={{color:theme.muted,lineHeight:19}}>Nenhuma mensagem ainda. Escreva a primeira aqui embaixo.</Text>}
      {live&&signedIn?<View style={{flexDirection:'row',gap:10,alignItems:'center',paddingTop:10}}>
        <Avatar user={state.me??null} size={34}/>
        <TextInput value={chatText} onChangeText={setChatText} placeholder="Mensagem na live…"
          placeholderTextColor={theme.faint} maxLength={280}
          onSubmitEditing={()=>{ if(chatText.trim()&&!sendingChat){ setSendingChat(true);
            sendSpaceMessage(space.id,chatText.trim()).then(()=>{ setChatText(''); safeRefresh(); })
              .catch((e:any)=>setNotice(e?.message??'Não foi possível enviar.'))
              .finally(()=>setSendingChat(false)); } }}
          style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:999,
            paddingHorizontal:16,paddingVertical:11,fontSize:15}}/>
        <Pressable disabled={!chatText.trim()||sendingChat} accessibilityLabel="Enviar mensagem na live"
          onPress={()=>{ if(!chatText.trim()||sendingChat) return; setSendingChat(true);
            sendSpaceMessage(space.id,chatText.trim()).then(()=>{ setChatText(''); safeRefresh(); })
              .catch((e:any)=>setNotice(e?.message??'Não foi possível enviar.'))
              .finally(()=>setSendingChat(false)); }}
          style={{backgroundColor:theme.publish,borderRadius:999,width:42,height:42,
            alignItems:'center',justifyContent:'center',opacity:!chatText.trim()?0.45:1}}>
          <ArrowUp size={20} color={theme.publishText}/></Pressable>
      </View>:null}
    </View>
    :mode==='picker'?<View style={{gap:4}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19,paddingBottom:4}}>Enviar post para a sala</Text>
      <Text style={{color:theme.muted,paddingBottom:12,lineHeight:19}}>
        Escolha um post: ele aparece na sala para todo mundo que está no Space.</Text>
      {(state.allPosts??[]).filter(p=>!!p?.id&&!p.replyToId).slice(0,20).map(p=>(
        <Pressable key={p.id} disabled={busy} onPress={async()=>{ setMode('main');
            await run(async()=>{ await sharePostToSpace(space.id,p.id);
              return 'Post enviado para a sala.'; }); }}
          style={({pressed})=>({flexDirection:'row',gap:12,alignItems:'center',paddingVertical:12,opacity:pressed?0.6:1})}>
          <Avatar user={p.author??null} size={38}/>
          <View style={{flex:1,minWidth:0}}>
            <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800'}}>
              {p.author.name} <Text style={{color:theme.muted,fontWeight:'400'}}>@{p.author?.username??''}</Text></Text>
            <Text numberOfLines={2} style={{color:theme.muted,lineHeight:18}}>
              {p.text||(p.videoUrl?'Vídeo':p.imageUrl?'Foto':'Post')}</Text>
          </View>
          <Plus size={20} color={theme.text}/>
        </Pressable>))}
      {!(state.allPosts??[]).length?<Text style={{color:theme.muted}}>Nenhum post para enviar ainda.</Text>:null}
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
  </GlassSheet>;
}
