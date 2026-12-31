import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { safeBack, safePush, safePushAfterClose, safePushHref } from '@/state/nav';
import { Ban, Bell, BellRing, Briefcase, CalendarDays, Camera, ChevronDown, ChevronLeft, Clock, Eye, EyeOff, Flag, Info, Link2, List, MapPin, MessageCircle, MoreHorizontal, Search, Settings, Share as ShareIcon, Star, VolumeX, X } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isEmptyPost, reportPost, setProfileSticker, startConversation, toggleBlockUser, toggleCreatorSubscription, toggleFollow, toggleListMember, toggleMuteUser, updateProfile, uploadMedia } from '@/api/client';
import type { Post, User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { useVisiblePosts } from '@/state/useVisiblePosts';
import { numericText, radius, spacing, useTheme } from '@/theme';
import { Avatar, ConfirmSheet, Dropdown, EmptyState, Logo, PremiumLogo, SealIcon, SealSheet, Seals, Sheet, SkeletonPosts, sealKind, sealTag } from './ui';
import { PostCard } from './PostCard';
import { MediaFullscreen } from './MediaFullscreen';

type Cat='Posts'|'Respostas'|'Reposts'|'Assinaturas'|'Mídia'|'Artigos'|'Amigos próximos'|'Destaques'|'Curtidas';
const CATS:Cat[]=['Posts','Respostas','Reposts','Assinaturas','Mídia','Artigos','Amigos próximos','Destaques','Curtidas'];
type Sticker={type:'logo'|'star'|'affiliate';handle?:string}|null;

/** #RRGGBB + alfa -> rgba(), para a névoa do banner e o vidro da barra. */
function rgba(hex:string,a:number){
  const n=parseInt(hex.replace('#',''),16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
}
/** Círculo de vidro transparente, desfoque leve, sem contorno (voltar/busca). */
function GlassCircle({onPress,label,children}:{onPress:()=>void;label:string;children:React.ReactNode}){
  const {theme}=useTheme();
  // Pedido 29/12 18:28: botão dentro do banner SEM fundo cinza —
  // círculo sólido na cor do tema (preto no Preto, branco no Branco).
  return <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={label}
    accessibilityRole="button"
    style={({pressed})=>({width:38,height:38,borderRadius:999,overflow:'hidden',
      backgroundColor:theme.bg,alignItems:'center',justifyContent:'center',
      opacity:pressed?0.75:1})}>{children}</Pressable>;
}

/**
 * Perfil (ordem 28/12 14:12): bolota volta para a ESQUERDA e botões iguais
 * aos de antes da mudança do meio — Editar perfil (ou sino + ...) à direita
 * na linha do avatar, Mensagem/Seguir embaixo no perfil alheio, nome/@/bio
 * e contadores à esquerda. Mantido o não revogado: banner com névoa,
 * selos/tags discretas sem contorno, figurinha junto ao nome, dourado
 * quadrado arredondado, categorias em ícones, "ingressou" só em
 * "Sobre esta conta", sem linhas, botões brancos (pretos no Branco).
 * Interpretação registrada: Adicionar afiliados (pedido da manhã, não
 * revogado) fica como pílula secundária sob os contadores no próprio,
 * para a linha do avatar voltar a ser a de antes; ... só no alheio.
 */
export function ProfileView({user,posts,isMe,notice,loading,onRetry}:
  {user:User|null;posts:Post[];isMe?:boolean;notice?:string;loading?:boolean;onRetry?:()=>void}){
  const {theme}=useTheme(); const {state,refresh,signedIn}=useAppState(); const insets=useSafeAreaInsets();
  const [scrolled,setScrolled]=useState(false);
  const scrollY=useMemo(()=>new Animated.Value(0),[]);
  const [cat,setCat]=useState<Cat>('Posts'); const [sort,setSort]=useState<'recentes'|'populares'>('recentes'); const [sortOpen,setSortOpen]=useState(false); const [msg,setMsg]=useState<string|null>(null);
  const [followOverride,setFollowOverride]=useState<{userId:string;value:boolean}|null>(null);
  const [busy,setBusy]=useState(false); const vis=useVisiblePosts();
  const [edit,setEdit]=useState(false);
  const [name,setName]=useState(''); const [bio,setBio]=useState('');
  const [avatar,setAvatar]=useState(''); const [banner,setBanner]=useState('');
  const [avatarPreview,setAvatarPreview]=useState<string|null>(null);
  const [bannerPreview,setBannerPreview]=useState<string|null>(null);
  const [bannerDisabled,setBannerDisabled]=useState(false);
  // Escolha local do proprio perfil (servidor tolerante): vale mesmo
  // se a API ainda nao devolver bannerDisabled.
  const [bannerDisabledLocal,setBannerDisabledLocal]=useState<boolean|null>(null);
  useEffect(()=>{ if(!isMe||!user?.username) return; let alive=true;
    AsyncStorage.getItem(`scorp.bannerDisabled.${user.username}`)
      .then(v=>{ if(alive&&v!==null) setBannerDisabledLocal(v==='1'); }).catch(()=>{});
    return ()=>{ alive=false; }; },[isMe,user?.username]);
  const [location,setLocation]=useState(''); const [website,setWebsite]=useState('');
  const [options,setOptions]=useState(false); const [unfollowOpen,setUnfollowOpen]=useState(false);
  const [preview,setPreview]=useState(false); const [sugFollow,setSugFollow]=useState<Record<string,boolean>>({}); const [sugDismissed,setSugDismissed]=useState(false);
  const [sugUnfollow,setSugUnfollow]=useState<{id:string;username:string}|null>(null);
  const [about,setAbout]=useState(false); const [sealOpen,setSealOpen]=useState(false);
  const [listsMode,setListsMode]=useState<null|'add'|'view'>(null);
  const [stickerOpen,setStickerOpen]=useState(false);
  const [stickerHandle,setStickerHandle]=useState('');
  const [stickerOverride,setStickerOverride]=useState<Sticker|undefined>(undefined);
  const [notify,setNotify]=useState(false);
  const notifyKey=user?`scorp.profileNotify.${user.username}`:null;
  useEffect(()=>{ if(!notifyKey) return; let alive=true;
    AsyncStorage.getItem(notifyKey)
      .then(v=>{ if(alive) setNotify(v==='1'); }).catch(()=>{});
    return ()=>{ alive=false; }; },[notifyKey]);
  const [seenUserId,setSeenUserId]=useState(user?.id);
  if(seenUserId!==user?.id){ setSeenUserId(user?.id);
    setStickerOverride(undefined); setCat('Posts'); }
  const toggleNotify=()=>{ if(!user) return; const next=!notify; setNotify(next);
    AsyncStorage.setItem(`scorp.profileNotify.${user.username}`,next?'1':'0').catch(()=>{});
    setMsg(next?`Você vai receber avisos dos posts de @${user.username}.`
      :`Avisos de @${user.username} desligados.`); };
  const [birthDate,setBirthDate]=useState(''); const [full,setFull]=useState<string|null>(null);
  const followingDerived=!!user&&!!state.me&&((state.followEdges??{})[state.me.id]??[]).includes(user.id);
  const following=followOverride&&user&&followOverride.userId===user.id
    ?followOverride.value:followingDerived;
  if(!user) return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <View style={{width:'100%',aspectRatio:3,backgroundColor:theme.surface}}>
      <View style={{position:'absolute',top:16,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <GlassCircle onPress={()=>safeBack()} label="Voltar"><ChevronLeft size={22} color={theme.text}/></GlassCircle>
        <GlassCircle onPress={()=>safePush('/(tabs)/buscar')} label="Buscar"><Search size={20} color={theme.text}/></GlassCircle>
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:10}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-36}}>
        <View style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}><Avatar size={72}/></View>
        {!signedIn?<Pressable onPress={()=>safePush('/login')}
          style={{backgroundColor:theme.button,borderRadius:radius.pill,height:36,paddingHorizontal:16,justifyContent:'center'}}>
          <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:13.5}}>Entrar</Text></Pressable>:null}
      </View>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>{loading?'Carregando perfil…':'Perfil não encontrado'}</Text>
      <Text style={{color:theme.muted}}>{notice??'Confira o @ e tente de novo.'}</Text>
      {onRetry&&!loading?<Pressable onPress={onRetry} style={{alignSelf:'flex-start',backgroundColor:theme.button,borderRadius:radius.pill,paddingVertical:8,paddingHorizontal:16,marginTop:8}}>
        <Text style={{color:theme.buttonText,fontWeight:'700'}}>Tentar de novo</Text></Pressable>:null}
    </View>
    {loading?<SkeletonPosts count={2}/>:null}
  </SafeAreaView>;
  const mine=(posts??[]).filter(p=>p?.author?.id===user.id);
  const allPosts=(state.allPosts??[]).length?state.allPosts:(posts??[]);
  const shown=(cat==='Posts'?mine.filter(p=>!p.replyToId&&!p.isArticle).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||(sort==='populares'?b.likes-a.likes:0))
    :cat==='Assinaturas'?[]
    :cat==='Artigos'?mine.filter(p=>p.isArticle)
    :cat==='Amigos próximos'?mine.filter(p=>p.visibility==='close_friends'||p.audience==='closeFriends')
    :cat==='Respostas'?mine.filter(p=>p.replyToId)
    :cat==='Reposts'?allPosts.filter(p=>(p?.repostedByIds??[]).includes(user.id))
    :cat==='Mídia'?mine.filter(p=>p.imageUrl||p.videoUrl)
    :cat==='Destaques'?mine.filter(p=>p.highlighted)
    :allPosts.filter(p=>(p?.likedByIds??[]).includes(user.id))).filter(p=>!p.shortsOnly&&!isEmptyPost(p));
  const bannerOff=isMe&&bannerDisabledLocal!==null?bannerDisabledLocal:!!user.bannerDisabled;
  const editDirty=name!==(user.name??'')||bio!==(user.bio??'')||
    location!==(user.location??'')||website!==(user.website??'')||
    birthDate!==(user.birthDate??'')||!!avatar||!!banner||
    bannerDisabled!==bannerOff;
  const sticker:Sticker=stickerOverride!==undefined?stickerOverride:(user.profileSticker??null);
  const tag=sealTag(user);
  const doFollow=async()=>{
    if(!signedIn) return safePush('/login');
    const next=!following; setFollowOverride({userId:user.id,value:next}); setBusy(true);
    try{ const done=await toggleFollow(user.id); setFollowOverride({userId:user.id,value:done}); refresh(true); }
    catch(e:any){ setFollowOverride({userId:user.id,value:!next});
      setMsg(e?.message??'Não foi possível seguir agora.'); }
    finally{ setBusy(false); }
  };
  const doMessage=async()=>{
    if(!signedIn) return safePush('/login');
    setBusy(true);
    try{ const id=await startConversation(user.id); await refresh(true); safePush(`/conversa/${encodeURIComponent(String(id))}`); }
    catch(e:any){ setMsg(e?.message??'Não foi possível abrir a conversa.'); }
    finally{ setBusy(false); }
  };
  const openEdit=()=>{ setName(user.name??''); setBio(user.bio??''); setAvatar(''); setBanner('');
    setBannerDisabled(bannerOff);
    setAvatarPreview(user.avatarUrl??null); setBannerPreview(user.bannerUrl??null);
    setLocation(user.location??''); setWebsite(user.website??''); setBirthDate(user.birthDate??''); setEdit(true); };
  // Foto de perfil/banner: galeria -> upload real -> URL do servidor salva no perfil.
  const pickPhoto=async(kind:'avatar'|'banner')=>{
    try{
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setMsg('Permita o acesso às fotos para escolher a imagem.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.85,
      allowsEditing:true,aspect:kind==='avatar'?[1,1]:[3,1]});
    if(r.canceled||!r.assets?.[0]) return;
    const a=r.assets[0];
    if(kind==='avatar') setAvatarPreview(a.uri); else setBannerPreview(a.uri);
    setBusy(true); setMsg(kind==='avatar'?'Enviando foto de perfil…':'Enviando banner…');
      const url=await uploadMedia(a.uri,a.mimeType??'image/jpeg',
        a.fileName??`${kind}-${Date.now()}.jpg`);
      if(kind==='avatar'){ setAvatar(url); setAvatarPreview(url); }
      else { setBanner(url); setBannerPreview(url); setBannerDisabled(false); }
      setMsg(kind==='avatar'?'Foto enviada. Toque em Salvar para aplicar.':'Banner enviado. Toque em Salvar para aplicar.');
    }catch(e:any){ setMsg(e?.message??'Não foi possível enviar a foto agora.'); }
    finally{ setBusy(false); }
  };
  const saveEdit=async()=>{
    setBusy(true);
    try{ await updateProfile({name:name.trim()||user.name,bio:bio.trim(),location:location.trim(),website:website.trim(),birthDate:birthDate.trim(),
      bannerDisabled,
      ...(avatar.trim()?{avatar:avatar.trim()}:{}),...(banner.trim()?{banner:banner.trim()}:{})});
      setBannerDisabledLocal(bannerDisabled);
      AsyncStorage.setItem(`scorp.bannerDisabled.${user.username}`,bannerDisabled?'1':'0').catch(()=>{});
      setEdit(false); setMsg('Perfil atualizado.'); await refresh(); }
    catch(e:any){ setMsg(e?.message??'Não foi possível salvar o perfil.'); }
    finally{ setBusy(false); }
  };
  const saveSticker=async(next:Sticker)=>{
    const handle=next?.type==='affiliate'?next.handle?.replace(/^@/,'').trim().toLowerCase():undefined;
    if(next?.type==='affiliate'&&!handle){ setMsg('Digite o @ da filiação.'); return; }
    setBusy(true);
    try{ await setProfileSticker(next?next.type:null,handle);
      setStickerOverride(next?{type:next.type,handle}:null);
      setStickerOpen(false); setMsg(next?'Figurinha do perfil salva.':'Figurinha removida.');
      await refresh(true); }
    catch(e:any){ setMsg(e?.message??'Não foi possível salvar a figurinha agora.'); }
    finally{ setBusy(false); }
  };
  // Campo editar perfil (vídeo 0:04 B): caixa borda #333 raio 8,
  // label 13 muted dentro, valor 16, contador 13 muted embaixo à direita.
  const field=(label:string,value:string,set:(v:string)=>void,ph:string,max=0,multiline=false)=>(
    <View style={{gap:4}}>
      <View style={{borderWidth:1,borderColor:theme.dark?'#333639':theme.border,borderRadius:8,
        paddingHorizontal:12,paddingTop:8,paddingBottom:multiline?8:6,minHeight:multiline?96:56}}>
        <Text style={{color:theme.muted,fontSize:13}}>{label}</Text>
        <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
          autoCapitalize="none" multiline={multiline} maxLength={max||undefined}
          style={{color:theme.text,fontSize:16,lineHeight:21,paddingVertical:2,
            minHeight:multiline?52:24,textAlignVertical:multiline?'top':'center'}}/>
      </View>
      {max?<Text style={{color:theme.muted,fontSize:13,textAlign:'right'}}>{value.length}/{max}</Text>:null}
    </View>);
  // Figurinha discreta junto ao nome: logo S, estrela ou @ da filiação.
  const stickerView=sticker?(
    sticker.type==='affiliate'&&sticker.handle
      ?<Pressable hitSlop={6} accessibilityLabel={`Filiação @${sticker.handle}`}
          onPress={()=>isMe?setStickerOpen(true):safePush(`/perfil/${encodeURIComponent(sticker.handle??'')}`)}>
          <Text style={{color:theme.muted,fontWeight:'600',fontSize:12.5}}>@{sticker.handle}</Text></Pressable>
      :sticker.type==='logo'?<Pressable hitSlop={6} disabled={!isMe} onPress={()=>setStickerOpen(true)}
          accessibilityLabel="Figurinha logo Scorp"><Logo size={13}/></Pressable>
      :null
  ):null;
  const circleBtn=(label:string,onPress:()=>void,icon:React.ReactNode)=>(
    <Pressable onPress={onPress} disabled={busy} hitSlop={4} accessibilityLabel={label}
      style={({pressed})=>({width:38,height:38,borderRadius:999,backgroundColor:theme.bg,borderWidth:1,borderColor:theme.border,opacity:pressed?0.7:1,
        alignItems:'center',justifyContent:'center'})}>{icon}</Pressable>);
  const header=<View style={{width:'100%',alignSelf:'stretch'}}>
    {/* Banner desativado: perfil SEM banner — sem faixa vazia, so a
        barra compacta de voltar/buscar/config e o avatar em seguida. */}
    {bannerOff?<View style={{height:insets.top+52,flexDirection:'row',alignItems:'flex-end',
        justifyContent:'space-between',paddingHorizontal:12,paddingBottom:6}}>
        <GlassCircle onPress={()=>safeBack()} label="Voltar"><ChevronLeft size={22} color={theme.text}/></GlassCircle>
        <View style={{flexDirection:'row',gap:8}}>
          <GlassCircle onPress={()=>safePush('/(tabs)/buscar')} label="Buscar"><Search size={20} color={theme.text}/></GlassCircle>
          {isMe?<GlassCircle onPress={()=>safePush('/configuracoes')} label="Configurações"><Settings size={20} color={theme.text}/></GlassCircle>:null}
        </View>
      </View>
    :<View style={{width:'100%'}}>
      {user.bannerUrl&&!/assets\//i.test(user.bannerUrl)&&!(user.bannerUrl.startsWith('data:image/jpeg;base64,/9j/4AAQ')&&user.bannerUrl.length<3000)?<Pressable onPress={()=>isMe?openEdit():setFull(user.bannerUrl!)}>
          <Image source={{uri:user.bannerUrl}} style={{width:'100%',aspectRatio:3,backgroundColor:theme.surface}} contentFit="cover"/></Pressable>
        :<View style={{width:'100%',aspectRatio:3,
            // @s: banner PRETO mesmo sem banner/asset do servidor
            backgroundColor:(user.username??'').replace(/^@/,'').toLowerCase()==='s'||/black|preto/i.test(user.bannerUrl??'')?'#111214':theme.surface}}/>}
      {/* Névoa do banner até a cor do tema (sem linha na base) */}
      <View pointerEvents="none" style={{position:'absolute',left:0,right:0,bottom:0,height:44}}>
        {[0.08,0.22,0.42,0.68,0.92].map((a,i)=><View key={i}
          style={{flex:1,backgroundColor:rgba(theme.bg,a)}}/>)}
      </View>
      <View style={{position:'absolute',top:insets.top+14,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <GlassCircle onPress={()=>safeBack()} label="Voltar"><ChevronLeft size={22} color={theme.text}/></GlassCircle>
        <View style={{flexDirection:'row',gap:8}}>
          <GlassCircle onPress={()=>safePush('/(tabs)/buscar')} label="Buscar"><Search size={20} color={theme.text}/></GlassCircle>
          {isMe?<GlassCircle onPress={()=>safePush('/configuracoes')} label="Configurações"><Settings size={20} color={theme.text}/></GlassCircle>:null}
        </View>
      </View>
    </View>}
    <View style={{width:'100%',alignSelf:'stretch',paddingHorizontal:spacing.lg,gap:8}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:bannerOff?4:-36}}>
        <Pressable onPress={isMe?openEdit:()=>user.avatarUrl&&setFull(user.avatarUrl)}
          accessibilityLabel="Foto de perfil"
          style={{borderWidth:4,borderColor:theme.bg,borderRadius:sealKind(user)==='empresa'?21:40}}>
          <Avatar user={user} size={72}/>
          {isMe?<View style={{position:'absolute',right:-2,bottom:-2,backgroundColor:theme.publish,borderRadius:999,padding:7}}>
            <Camera size={13} color={theme.publishText}/></View>:null}
        </Pressable>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          {isMe?<>
            <Pressable onPress={openEdit} disabled={busy} accessibilityLabel="Editar perfil"
              style={({pressed})=>({backgroundColor:theme.bg,borderWidth:1,borderColor:theme.border,borderRadius:radius.pill,height:36,paddingHorizontal:18,justifyContent:'center',opacity:pressed?0.8:1})}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:14}}>Editar perfil</Text></Pressable>
          </>:<>
            {circleBtn(notify?'Desligar avisos deste perfil':'Ligar avisos deste perfil',toggleNotify,
              notify?<BellRing size={18} color={theme.text}/>:<Bell size={18} color={theme.text}/>)}
            {circleBtn('Opções do perfil',()=>setOptions(true),<MoreHorizontal size={18} color={theme.text}/>)}
          </>}
        </View>
      </View>
      <View style={{flexDirection:'row',gap:6,alignItems:'center',maxWidth:'100%'}}>
        <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',fontSize:20,flexShrink:1}}>{user.name}</Text>
        {sealKind(user)?<Pressable hitSlop={8} accessibilityLabel="Sobre o selo desta conta"
          onPress={()=>setSealOpen(true)}><Seals user={user} size={19}/></Pressable>:null}
        {stickerView}
      </View>
      <Text style={{color:theme.muted,fontSize:15}}>@{user.username}</Text>
      {user.affiliatedTo?<Pressable hitSlop={6} accessibilityRole="button"
          accessibilityLabel={`Afiliado a @${user.affiliatedTo}`}
          onPress={()=>safePush(`/perfil/${encodeURIComponent(user.affiliatedTo??'')}`)}
          style={({pressed})=>({alignSelf:'flex-start',backgroundColor:theme.surface,borderRadius:radius.pill,
            paddingHorizontal:10,paddingVertical:4,opacity:pressed?0.65:1})}>
          <Text style={{color:theme.muted,fontSize:13}}>Afiliado a <Text style={{color:theme.text,fontWeight:'700'}}>@{user.affiliatedTo}</Text></Text>
        </Pressable>:null}
      {tag||user.humanReal?<Text style={{color:theme.muted,fontSize:13}}>
        {[tag,user.humanReal?'Humano real':null].filter(Boolean).join(' · ')}</Text>:null}
      {user.bio?<Text style={{color:theme.text,fontSize:15,lineHeight:20}}>{user.bio}</Text>:null}
      {(user.location||user.website)?
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,paddingTop:4}}>
          {user.location?<Text style={{color:theme.muted,fontSize:14}}><MapPin size={14} color={theme.muted}/> {user.location}</Text>:null}
          {user.website?<Text style={{color:theme.text,fontSize:14,textDecorationLine:'underline'}}><Link2 size={14} color={theme.muted}/> {user.website}</Text>:null}
                  </View>:null}
      {(()=>{ const d=user.joinedDate?new Date(user.joinedDate):null;
        const label=d&&!Number.isNaN(d.getTime())
          ?`Participa desde ${d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}`
          :user.joinedDate?`Participa desde ${user.joinedDate}`:null;
        return label?<Text style={{color:theme.muted,fontSize:14}}>
          <CalendarDays size={14} color={theme.muted}/> {label}</Text>:null; })()}
      {(()=>{ if(isMe||!state.me) return null;
        const iFollow=(state.followEdges??{})[state.me.id]??[];
        const known=(state.users??[]).filter(u=>iFollow.includes(u.id)&&
          ((state.followEdges??{})[u.id]??[]).includes(user.id));
        if(!known.length) return null;
        const names=known.slice(0,2).map(u=>u.name).join(' e ');
        return <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel="Ver seguidores"
          onPress={()=>safePushHref({pathname:'/seguidores/[username]',params:{username:user.username,tab:'seguidores'}})}
          style={{flexDirection:'row',alignItems:'center',gap:8,alignSelf:'flex-start'}}>
          <View style={{flexDirection:'row'}}>{known.slice(0,3).map((u,i)=>(
            <View key={u.id} style={{marginLeft:i?-8:0,borderWidth:1.5,borderColor:theme.bg,borderRadius:999}}>
              <Avatar user={u} size={22}/></View>))}</View>
          <Text style={{color:theme.muted,fontSize:13.5}}>Seguido por {names}
            {known.length>2?` e mais ${known.length-2}`:''}</Text>
        </Pressable>; })()}
      <Pressable onPress={()=>setAbout(!about)} hitSlop={8} accessibilityLabel="Sobre a conta"
        accessibilityRole="button" accessibilityState={{expanded:about}}
        style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,minHeight:36,
          paddingVertical:6,alignSelf:'flex-start',opacity:pressed?0.6:1})}>
        <Info size={16} color={theme.muted}/>
        <Text style={{color:theme.muted,fontSize:14,fontWeight:'600'}}>Sobre a conta</Text>
        <ChevronDown size={15} color={theme.muted}
          style={{transform:[{rotate:about?'180deg':'0deg'}]}}/>
      </Pressable>
      {about?<View style={{backgroundColor:theme.surface,borderRadius:16,padding:16,gap:6}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>{user.name}</Text>
          <Seals user={user}/>
        </View>
        <Text style={{color:theme.muted,fontSize:14}}>@{user.username}</Text>
        {tag?<Text style={{color:theme.muted,fontSize:14}}>{tag}</Text>:null}
        {user.humanReal?<Text style={{color:theme.muted,fontSize:14}}>Humano real</Text>:null}
        <Text style={{color:theme.muted,fontSize:14,lineHeight:20}}>
          <CalendarDays size={14} color={theme.muted}/> {user.joinedDate?`Ingressou em ${user.joinedDate}`:'Data de ingresso não informada'}</Text>
        {user.location?<Text style={{color:theme.muted,fontSize:14}}><MapPin size={14} color={theme.muted}/> {user.location}</Text>:null}
        {user.website?<Text style={{color:theme.muted,fontSize:14}}><Link2 size={14} color={theme.muted}/> {user.website}</Text>:null}
      </View>:null}
      <View style={{flexDirection:'row',gap:8,flexWrap:'nowrap',alignItems:'center'}}>
        {([['seguindo',user.following??0,'Seguindo'],['seguidores',user.followers??0,'Seguidores']] as const).map(([tab,count,label])=>(
          <Pressable key={tab} accessibilityRole="button"
            accessibilityLabel={`${count} ${label.toLowerCase()}`}
            hitSlop={6}
            onPress={()=>{ const handle=(user.username??'').replace(/^@/,'').trim();
              if(handle) safePushHref({pathname:'/seguidores/[username]',
                params:{username:handle,tab}}); }}
            style={({pressed})=>({minHeight:40,justifyContent:'center',
              paddingHorizontal:8,marginHorizontal:-8,opacity:pressed?0.55:1})}>
            <Text style={{color:theme.muted,fontSize:14}}><Text style={{color:theme.text,fontWeight:'800',fontSize:14,...numericText}}>{count}</Text> {label}</Text>
          </Pressable>))}
      </View>
      {isMe?<View style={{flexDirection:'row',paddingTop:2}}>
          <Pressable onPress={()=>safePush('/afiliados')} accessibilityLabel="Adicionar afiliados" hitSlop={6}
            style={{backgroundColor:theme.surface,borderRadius:radius.pill,height:30,paddingHorizontal:12,justifyContent:'center'}}>
            <Text style={{color:theme.muted,fontWeight:'600',fontSize:13}}>Adicionar afiliados</Text></Pressable>
        </View>
        :<View style={{flexDirection:'row',gap:10,paddingTop:6}}>
          <Pressable onPress={doMessage} disabled={busy} accessibilityLabel="Mensagem"
            style={({pressed})=>({flex:1,height:40,borderRadius:radius.pill,backgroundColor:'transparent',
              borderWidth:1,borderColor:theme.dark?'#536471':theme.border,opacity:pressed?0.7:1,
              flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8})}>
            <MessageCircle size={17} color={theme.text}/>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:14}}>Mensagem</Text>
          </Pressable>
          <Pressable onPress={()=>following?setUnfollowOpen(true):doFollow()} disabled={busy}
            accessibilityLabel={following?`Deixar de seguir @${user.username}`:'Seguir'}
            style={({pressed})=>({flex:1,height:40,borderRadius:radius.pill,
              backgroundColor:following?'transparent':theme.publish,
              borderWidth:following?1:0,borderColor:theme.dark?'#536471':theme.border,
              alignItems:'center',justifyContent:'center',opacity:pressed?0.75:1})}>
            {busy?<ActivityIndicator color={following?theme.muted:theme.publishText}/>
              :<Text style={{color:following?theme.text:theme.publishText,
                  fontWeight:'700',fontSize:14}}>{following?'Seguindo':'Seguir'}</Text>}
          </Pressable>
        </View>}
      {msg?<Pressable onPress={()=>setMsg(null)}><Text style={{color:theme.muted,lineHeight:19}}>{msg}</Text></Pressable>:null}
      {/* Abas com traço (vídeo X preto): texto 15, ativa 800 branca com
          traço de 4px na largura do texto, inativas muted; roláveis,
          todas as categorias mantidas. */}
      {isMe&&!user.premium&&sealKind(user)!=='premium'&&sealKind(user)!=='empresa'?<View style={{width:'100%',alignSelf:'stretch',gap:10,
          backgroundColor:theme.surface,borderRadius:16,padding:16,marginTop:16}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
          <PremiumLogo size={34}/>
          <Text style={{color:theme.text,fontWeight:'800',fontSize:16,flex:1}}>Você ainda não é verificado</Text>
        </View>
        <Text style={{color:theme.muted,fontSize:14,lineHeight:20}}>Faça a verificação para ter mais visibilidade nas respostas, estatísticas, navegação sem anúncios e muito mais. Atualize seu perfil agora.</Text>
        <Pressable onPress={()=>safePush('/premium')} accessibilityLabel="Seja premium"
          style={{alignSelf:'flex-start',backgroundColor:theme.button,borderRadius:radius.pill,height:38,
            paddingHorizontal:18,flexDirection:'row',alignItems:'center',gap:7,justifyContent:'center'}}>
          <SealIcon kind="premium" size={17}/>
          <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:14}}>Seja premium</Text>
        </Pressable>
      </View>:null}
      {/* Categorias primárias distribuídas na largura (Posts/Respostas/
          Reposts/Mídia, Tab Indicator largura inteira da aba/1px); secundárias em chips menores abaixo. */}
      <View style={{flexDirection:'row',alignSelf:'stretch',marginHorizontal:-spacing.lg,borderBottomWidth:1,borderBottomColor:theme.border}}>
        {CATS.slice(0,4).map(c=>{ const active=cat===c;
          return <Pressable key={c} accessibilityRole="tab" accessibilityLabel={c} accessibilityState={{selected:active}}
            onPress={()=>c==='Posts'&&cat==='Posts'?setSortOpen(true):setCat(c)}
            style={({pressed})=>({flex:1,paddingTop:14,alignItems:'center',opacity:pressed?0.6:1})}>
            <View style={{alignItems:'center',width:'100%'}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:3}}>
                <Text numberOfLines={1} style={{color:active?theme.text:theme.muted,
                  fontSize:15,fontWeight:active?'800':'500'}}>{c}</Text>
                {c==='Posts'?<ChevronDown size={14} color={active?theme.text:theme.muted}/>:null}
              </View>
              <View style={{marginTop:15,width:'100%',height:1,
                backgroundColor:active?theme.text:'transparent'}}/>
            </View>
          </Pressable>; })}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={{alignSelf:'stretch',marginHorizontal:-spacing.lg}}
        contentContainerStyle={{paddingHorizontal:spacing.lg,paddingVertical:10,gap:8}}>
        {CATS.slice(4).map(c=>{ const active=cat===c;
          return <Pressable key={c} accessibilityRole="tab" accessibilityLabel={c} accessibilityState={{selected:active}}
            onPress={()=>setCat(c)}
            style={({pressed})=>({backgroundColor:active?theme.publish:theme.surfaceMuted,borderRadius:999,
              paddingHorizontal:14,height:32,justifyContent:'center',opacity:pressed?0.6:1})}>
            <Text numberOfLines={1} style={{color:active?theme.publishText:theme.muted,
              fontSize:13,fontWeight:active?'800':'600'}}>{c}</Text>
          </Pressable>; })}
      </ScrollView>
    </View>
  </View>;
  const postTotal=mine.filter(p=>!p.replyToId&&!p.isArticle).length;
  // Barra ao rolar: vidro, avatar e nome à esquerda, nome deslizando.
  const barOpacity=scrollY.interpolate({inputRange:[190,245],outputRange:[0,1],extrapolate:'clamp'});
  const nameShift=scrollY.interpolate({inputRange:[210,280],outputRange:[16,0],extrapolate:'clamp'});
  const nameOpacity=scrollY.interpolate({inputRange:[210,280],outputRange:[0,1],extrapolate:'clamp'});
  const avatarScale=scrollY.interpolate({inputRange:[190,260],outputRange:[0.72,1],extrapolate:'clamp'});
  return <View style={{flex:1,width:'100%',alignSelf:'stretch',backgroundColor:theme.bg}}>
    <FlatList style={{flex:1,width:'100%'}} data={shown} keyExtractor={(p,i)=>String(p?.id??i)} ListHeaderComponent={header} contentContainerStyle={{paddingBottom:168}}
      windowSize={5} initialNumToRender={6} maxToRenderPerBatch={6}
      scrollEventThrottle={16}
      onScroll={e=>{ const y=e.nativeEvent.contentOffset.y; scrollY.setValue(y);
        setScrolled(prev=>prev?y>210:y>240); }}
      onViewableItemsChanged={vis.onViewableItemsChanged} viewabilityConfig={vis.viewabilityConfig}
      renderItem={({item})=><PostCard post={item} onActionError={setMsg} previewActive={vis.visible.has(item.id)}/>}
      ListFooterComponent={(()=>{ const sug=(state.suggestedUsers??[])
            .filter(u=>u.id!==user.id).slice(0,3);
          return sug.length&&!sugDismissed?<View style={{paddingHorizontal:spacing.lg,paddingTop:16,paddingBottom:24}}>
            <View style={{flexDirection:'row',alignItems:'center',marginBottom:8}}>
              <Text style={{flex:1,color:theme.text,fontWeight:'800',fontSize:20}}>Sugeridos</Text>
              <Pressable onPress={()=>setSugDismissed(true)} hitSlop={10}
                accessibilityLabel="Esconder sugeridos"
                style={{width:32,height:32,alignItems:'center',justifyContent:'center'}}>
                <X size={18} color={theme.muted}/></Pressable>
            </View>
            {sug.map(u=>{ const fol=sugFollow[u.id]??false;
              return <View key={u.id} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10}}>
              <Avatar user={u} size={40} onPress={()=>safePush(`/perfil/${u.username}`)}/>
              <Pressable style={{flex:1,minWidth:0}} onPress={()=>safePush(`/perfil/${u.username}`)}>
                <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
                  <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:15,flexShrink:1}}>{u.name||u.username}</Text>
                  <Seals user={u}/></View>
                <Text numberOfLines={1} style={{color:theme.muted,fontSize:14}}>@{u.username}</Text>
                {u.bio?<Text numberOfLines={1} style={{color:theme.text,fontSize:14}}>{u.bio}</Text>:null}
              </Pressable>
              <Pressable accessibilityLabel={fol?`Deixar de seguir @${u.username}`:`Seguir @${u.username}`}
                onPress={async()=>{ if(fol){ setSugUnfollow({id:u.id,username:u.username}); return; }
                  setSugFollow(o=>({...o,[u.id]:true}));
                  try{ const done=await toggleFollow(u.id);
                    setSugFollow(o=>({...o,[u.id]:done})); refresh(true); }
                  catch(e:any){ setSugFollow(o=>({...o,[u.id]:false}));
                    setMsg(e?.message??'Não foi possível seguir agora.'); } }}
                style={{backgroundColor:fol?'transparent':theme.button,borderRadius:radius.pill,height:32,
                  borderWidth:fol?1:0,borderColor:theme.dark?'#536471':theme.border,
                  paddingHorizontal:16,justifyContent:'center'}}>
                <Text style={{color:fol?theme.text:theme.buttonText,fontWeight:'700',fontSize:14}}>{fol?'Seguindo':'Seguir'}</Text>
              </Pressable>
            </View>; })}
          </View>:undefined; })()}
      ListEmptyComponent={loading?<SkeletonPosts count={2}/>
        :cat==='Assinaturas'?(()=>{ const sub=(state.creatorSubscriptions??[]).some((x:any)=>
              String(x?.subscriberId)===state.me?.id&&String(x?.creatorId)===user.id&&x?.status!=='cancelled');
            const subs=(state.creatorSubscriptions??[]).filter((x:any)=>
              String(x?.creatorId)===user.id&&x?.status!=='cancelled').length;
            return <View style={{paddingHorizontal:spacing.xl,paddingVertical:32,alignItems:'center',gap:12}}>
              <PremiumLogo size={40}/>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:19,textAlign:'center'}}>Assinaturas</Text>
              <Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>
                {isMe?`Você tem ${subs} ${subs===1?'assinante':'assinantes'}. Posts exclusivos para assinantes ainda não estão ativos na Scorp.`
                  :sub?`Você assina @${user.username}. Posts exclusivos para assinantes ainda não estão ativos na Scorp — nada é cobrado.`
                  :`Assine @${user.username} para apoiar este criador. Ainda não há posts exclusivos nem cobrança na Scorp.`}</Text>
              {!isMe?<Pressable disabled={busy} accessibilityRole="button"
                  accessibilityLabel={sub?'Cancelar assinatura':'Assinar'}
                  onPress={async()=>{ if(!signedIn) return safePush('/login'); setBusy(true);
                    try{ const on=await toggleCreatorSubscription(user.id);
                      setMsg(on?`Você assinou @${user.username}.`:`Assinatura de @${user.username} cancelada.`);
                      await refresh(true); }
                    catch(e:any){ setMsg(e?.message??'Não foi possível agora.'); }
                    finally{ setBusy(false); } }}
                  style={{backgroundColor:sub?'transparent':theme.publish,borderWidth:sub?1:0,
                    borderColor:theme.dark?'#536471':theme.border,borderRadius:radius.pill,height:42,
                    paddingHorizontal:24,justifyContent:'center'}}>
                  <Text style={{color:sub?theme.text:theme.publishText,fontWeight:'800',fontSize:14}}>
                    {sub?'Cancelar assinatura':'Assinar'}</Text></Pressable>:null}
            </View>; })()
        :<EmptyState title={`Nenhum item em ${cat}`}
          body={cat==='Posts'?'Quando houver posts aqui, eles aparecem nesta lista.':`Nada em ${cat} por enquanto.`}/>}/>
    <Animated.View pointerEvents={scrolled?'auto':'none'}
      style={{position:'absolute',top:0,left:0,right:0,zIndex:20,opacity:barOpacity,
        paddingTop:insets.top,overflow:'hidden'}}>
      {Platform.OS==='ios'
        ?<BlurView intensity={30} tint={theme.dark?'dark':'light'}
          style={{position:'absolute',top:0,left:0,right:0,bottom:0,
            backgroundColor:rgba(theme.bg,0.88)}}/>
        :<View style={{position:'absolute',top:0,left:0,right:0,bottom:0,
            backgroundColor:rgba(theme.bg,0.92)}}/>}
      <View style={{height:54,flexDirection:'row',alignItems:'center',paddingHorizontal:12}}>
        <Pressable onPress={()=>safeBack()} hitSlop={8} accessibilityLabel="Voltar"
          style={{padding:8,zIndex:2}}><ChevronLeft size={24} color={theme.text}/></Pressable>
        <View pointerEvents="none" style={{flexDirection:'row',alignItems:'center',gap:8,flex:1,minWidth:0}}>
          <Animated.View style={{transform:[{scale:avatarScale}]}}><Avatar user={user} size={34}/></Animated.View>
          <Animated.View style={{opacity:nameOpacity,transform:[{translateX:nameShift}],minWidth:0}}>
            <View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700',fontSize:16,flexShrink:1}}>{user.name}</Text>
              <Seals user={user}/>
            </View>
            <Text numberOfLines={1} style={{color:theme.muted,fontSize:12.5}}>{postTotal} {postTotal===1?'post':'posts'}</Text>
          </Animated.View>
        </View>
        <Pressable onPress={()=>safePush('/(tabs)/buscar')} hitSlop={8} accessibilityLabel="Buscar"
          style={{padding:8,zIndex:2}}><Search size={21} color={theme.text}/></Pressable>
        {isMe?<Pressable onPress={()=>safePush('/configuracoes')} hitSlop={8} accessibilityLabel="Configurações"
            style={{padding:8,zIndex:2}}><Settings size={21} color={theme.text}/></Pressable>
          :<Pressable onPress={()=>setOptions(true)} hitSlop={8} accessibilityLabel="Opções do perfil"
            style={{padding:8,zIndex:2}}><MoreHorizontal size={21} color={theme.text}/></Pressable>}
      </View>
    </Animated.View>
    <Sheet visible={stickerOpen} onClose={()=>setStickerOpen(false)}>
      <View style={{gap:10}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Figurinha do perfil</Text>
        <Text style={{color:theme.muted,lineHeight:20}}>Aparece discreta junto ao seu nome.</Text>
        {([['logo','Logo Scorp'],['star','Estrela']] as const).map(([type,label])=>
          <Pressable key={type} disabled={busy} onPress={()=>saveSticker({type})}
            style={{flexDirection:'row',alignItems:'center',gap:12,height:52,borderRadius:16,
              paddingHorizontal:16,backgroundColor:sticker?.type===type?theme.surfaceMuted:theme.surface}}>
            {type==='logo'?<Logo size={18}/>:<Star size={18} color={theme.text} fill={theme.text}/>}
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15,flex:1}}>{label}</Text>
            {sticker?.type===type?<Text style={{color:theme.text,fontWeight:'800'}}>✓</Text>:null}
          </Pressable>)}
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingTop:4}}>Filiação a um perfil</Text>
        <View style={{flexDirection:'row',gap:10}}>
          <TextInput value={stickerHandle} onChangeText={setStickerHandle} placeholder="@perfil"
            placeholderTextColor={theme.faint} autoCapitalize="none" autoCorrect={false}
            style={{flex:1,backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,
              paddingHorizontal:16,height:48,fontSize:15}}/>
          <Pressable disabled={busy} onPress={()=>saveSticker({type:'affiliate',handle:stickerHandle})}
            style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:48,paddingHorizontal:20,
              alignItems:'center',justifyContent:'center'}}>
            {busy?<ActivityIndicator color={theme.publishText}/>
              :<Text style={{color:theme.publishText,fontWeight:'700'}}>Salvar</Text>}
          </Pressable>
        </View>
        {sticker?<Pressable disabled={busy} onPress={()=>saveSticker(null)}
          style={{height:48,borderRadius:radius.pill,backgroundColor:theme.surfaceMuted,
            alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:theme.danger,fontWeight:'700'}}>Tirar figurinha</Text></Pressable>:null}
      </View>
    </Sheet>
    <Dropdown visible={sortOpen} onClose={()=>setSortOpen(false)} items={[
      {label:'Mais recentes',icon:<Clock size={18} color={theme.text}/>,selected:sort==='recentes',
        onPress:()=>setSort('recentes')},
      {label:'Mais populares',icon:<Star size={18} color={theme.text}/>,selected:sort==='populares',
        onPress:()=>setSort('populares')}]}/>
    {/* Editar perfil página cheia (vídeo 0:04 B): X + título + olho
        preview + Salvar pill h32; banner largura cheia câmera/X em
        círculos translúcidos; avatar 72 sobreposto; campos caixa. */}
    <Modal visible={edit} animationType="slide" onRequestClose={()=>setEdit(false)} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'}
        style={{flex:1,backgroundColor:theme.bg}}>
      <View style={{paddingTop:insets.top+8,flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:16,height:52}}>
        <Pressable onPress={()=>setEdit(false)} hitSlop={10} accessibilityLabel="Fechar editar perfil">
          <X size={24} color={theme.text}/></Pressable>
        <Text style={{flex:1,color:theme.text,fontWeight:'800',fontSize:17}}>Editar perfil</Text>
        <Pressable onPress={()=>setPreview(!preview)} hitSlop={10}
          accessibilityLabel={preview?'Esconder prévia':'Ver prévia do perfil'}>
          {preview?<EyeOff size={22} color={theme.text}/>:<Eye size={22} color={theme.text}/>}</Pressable>
        <Pressable onPress={saveEdit} disabled={busy||!editDirty} accessibilityLabel="Salvar perfil"
          style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:32,paddingHorizontal:16,
            alignItems:'center',justifyContent:'center',opacity:editDirty?1:0.4}}>
          {busy?<ActivityIndicator color={theme.publishText}/>
            :<Text style={{color:theme.publishText,fontWeight:'800',fontSize:14}}>Salvar</Text>}</Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom:48}}>
        <View style={{width:'100%'}}>
          {bannerPreview&&!bannerDisabled
            ?<Image source={{uri:bannerPreview}} style={{width:'100%',aspectRatio:3,backgroundColor:theme.surface}} contentFit="cover"/>
            :<View style={{width:'100%',aspectRatio:3,backgroundColor:theme.bannerEmpty,
                alignItems:'center',justifyContent:'center'}}>
              {bannerDisabled?<Text style={{color:theme.muted,fontWeight:'700'}}>Banner desativado</Text>:null}
            </View>}
          <View style={{position:'absolute',top:0,left:0,right:0,bottom:0,flexDirection:'row',
            alignItems:'center',justifyContent:'center',gap:24}}>
            <Pressable onPress={()=>pickPhoto('banner')} disabled={busy} hitSlop={8}
              accessibilityLabel="Trocar banner"
              style={{width:44,height:44,borderRadius:999,backgroundColor:'rgba(0,0,0,0.55)',
                alignItems:'center',justifyContent:'center'}}>
              <Camera size={20} color="#fff"/></Pressable>
            {bannerPreview&&!bannerDisabled?<Pressable disabled={busy} hitSlop={8} accessibilityLabel="Remover banner"
              onPress={async()=>{ setBusy(true);
                try{ await updateProfile({banner:''}); setBannerPreview(null); setBanner(''); await refresh(); }
                catch(e:any){ setMsg(e?.message??'Não foi possível remover.'); } finally{ setBusy(false); } }}
              style={{width:44,height:44,borderRadius:999,backgroundColor:'rgba(0,0,0,0.55)',
                alignItems:'center',justifyContent:'center'}}>
              <X size={20} color="#fff"/></Pressable>:null}
          </View>
        </View>
        <View style={{paddingHorizontal:16,gap:14}}>
          <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-36}}>
            <Pressable onPress={()=>pickPhoto('avatar')} disabled={busy} accessibilityLabel="Trocar foto de perfil"
              style={{borderWidth:4,borderColor:theme.bg,borderRadius:sealKind(user)==='empresa'?21:40}}>
              {avatarPreview
                ?<Image source={{uri:avatarPreview}} style={{width:72,height:72,borderRadius:sealKind(user)==='empresa'?20:36,backgroundColor:theme.surface}} contentFit="cover"/>
                :<Avatar user={user} size={72}/>}
              <View style={{position:'absolute',left:0,right:0,top:0,bottom:0,borderRadius:36,
                backgroundColor:'rgba(0,0,0,0.35)',alignItems:'center',justifyContent:'center'}}>
                <Camera size={20} color="#fff"/></View>
            </Pressable>
            {avatarPreview?<Pressable disabled={busy} accessibilityLabel="Remover foto de perfil"
              onPress={async()=>{ setBusy(true);
                try{ await updateProfile({avatar:''}); setAvatarPreview(null); setAvatar(''); await refresh(); }
                catch(e:any){ setMsg(e?.message??'Não foi possível remover.'); } finally{ setBusy(false); } }}
              style={{borderWidth:1,borderColor:theme.dark?'#536471':theme.border,borderRadius:radius.pill,
                height:36,paddingHorizontal:16,justifyContent:'center'}}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:14}}>Remover foto</Text></Pressable>:null}
          </View>
          {preview?<View style={{backgroundColor:theme.surface,borderRadius:16,padding:16,gap:4}}>
            <Text style={{color:theme.muted,fontSize:13,fontWeight:'700'}}>Prévia</Text>
            <View style={{flexDirection:'row',gap:6,alignItems:'center'}}>
              <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',fontSize:20,flexShrink:1}}>{name||user.name}</Text>
              <Seals user={user}/></View>
            <Text style={{color:theme.muted,fontSize:15}}>@{user.username}</Text>
            {bio?<Text style={{color:theme.text,fontSize:15,lineHeight:20}}>{bio}</Text>:null}
            {(location||website)?<Text style={{color:theme.muted,fontSize:14}}>
              {[location,website].filter(Boolean).join(' · ')}</Text>:null}
          </View>:null}
          <View style={{flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,
              borderColor:theme.dark?'#333639':theme.border,borderRadius:8,
              paddingHorizontal:12,paddingVertical:10,minHeight:56}}>
            <View style={{flex:1,gap:2}}>
              <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Desativar banner</Text>
              <Text style={{color:theme.muted,fontSize:13,lineHeight:17}}>
                Seu perfil fica sem banner. A imagem salva continua guardada.</Text>
            </View>
            <Switch value={bannerDisabled} onValueChange={setBannerDisabled}
              accessibilityLabel="Desativar banner"
              trackColor={{false:theme.surfaceMuted,true:theme.publish}}
              thumbColor={bannerDisabled?theme.publishText:theme.text}/>
          </View>
          {field('Nome',name,setName,'Seu nome',50)}
          {field('Bio',bio,setBio,'Fale de você',160,true)}
          {field('Localização',location,setLocation,'Cidade, Brasil',30)}
          {field('Site',website,setWebsite,'https://…',100)}
          {field('Data de nascimento',birthDate,setBirthDate,'DD/MM/AAAA')}
          <Pressable onPress={()=>{ setEdit(false); setStickerHandle(sticker?.handle??'');
              setTimeout(()=>setStickerOpen(true),260); }}
            style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:56,borderRadius:12,
              borderWidth:1,borderStyle:'dashed',borderColor:theme.dark?'#333639':theme.border,
              paddingHorizontal:16}}>
            <Briefcase size={19} color={theme.text}/>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:15,flex:1}}>Figurinha do perfil</Text>
            <Text style={{color:theme.muted,fontSize:13}}>{sticker?(sticker.type==='logo'?'Logo':sticker.type==='star'?'Estrela':`@${sticker.handle??''}`):'Nenhuma'}</Text>
          </Pressable>
          <Text style={{color:theme.muted,fontSize:13}}>@{user.username} · para trocar o @, vá em Configurações → Sua conta.</Text>
          {msg?<Text style={{color:theme.muted,lineHeight:19}}>{msg}</Text>:null}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
    <ConfirmSheet visible={unfollowOpen} danger
      title={`Deixar de seguir @${user.username}?`}
      body="Os posts dessa conta saem do seu feed Seguindo. Você pode seguir de novo quando quiser."
      confirmLabel="Deixar de seguir" busy={busy}
      onConfirm={()=>{ setUnfollowOpen(false); doFollow(); }}
      onClose={()=>setUnfollowOpen(false)}/>
    <ConfirmSheet visible={!!sugUnfollow} danger
      title={sugUnfollow?`Deixar de seguir @${sugUnfollow.username}?`:''}
      confirmLabel="Deixar de seguir"
      onConfirm={async()=>{ const t=sugUnfollow; setSugUnfollow(null); if(!t) return;
        setSugFollow(o=>({...o,[t.id]:false}));
        try{ await toggleFollow(t.id); refresh(true); }
        catch(e:any){ setSugFollow(o=>({...o,[t.id]:true}));
          setMsg(e?.message??'Não foi possível agora.'); } }}
      onClose={()=>setSugUnfollow(null)}/>
    <MediaFullscreen uri={stickerOpen||sortOpen||edit||options||sealOpen||listsMode?null:full} user={user} onClose={()=>setFull(null)}/>
    <SealSheet user={user} visible={sealOpen&&!options&&!listsMode} onClose={()=>setSealOpen(false)}
      onUpgrade={state.me&&!state.me.premium?()=>{ setSealOpen(false); safePush('/premium'); }:undefined}/>
    <Sheet visible={!!listsMode} onClose={()=>setListsMode(null)}>
      <View style={{gap:4}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:18,paddingBottom:4}}>
          {listsMode==='add'?'Adicionar/remover das Listas':'Listas'}</Text>
        <Text style={{color:theme.muted,lineHeight:19,paddingBottom:10}}>
          {listsMode==='add'?`Escolha em quais das suas listas @${user.username} fica.`
            :`Listas suas em que @${user.username} está.`}</Text>
        {(state.lists??[]).filter(l=>!state.me||l.ownerId===state.me.id)
          .filter(l=>listsMode==='add'||l.memberIds.includes(user.id))
          .map(l=>{ const has=l.memberIds.includes(user.id);
            return <Pressable key={l.id} disabled={busy}
              accessibilityRole="button" accessibilityLabel={`Lista ${l.name}`}
              onPress={async()=>{ if(listsMode==='view'){ setListsMode(null);
                  safePushAfterClose(`/lista/${encodeURIComponent(l.id)}`); return; }
                setBusy(true);
                try{ const on=await toggleListMember(l.id,user.id);
                  setMsg(on?`@${user.username} entrou na lista ${l.name}.`
                    :`@${user.username} saiu da lista ${l.name}.`);
                  await refresh(true); }
                catch(e:any){ setMsg(e?.message??'Não foi possível agora.'); }
                finally{ setBusy(false); } }}
              style={{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:12}}>
              <View style={{width:44,height:44,borderRadius:14,backgroundColor:theme.surfaceMuted,
                alignItems:'center',justifyContent:'center'}}>
                <List size={21} color={theme.text}/></View>
              <View style={{flex:1,minWidth:0}}>
                <Text numberOfLines={1} style={{color:theme.text,fontWeight:'800',fontSize:15.5}}>{l.name}</Text>
                <Text style={{color:theme.muted,fontSize:13}}>{l.memberIds.length} membros</Text>
              </View>
              {listsMode==='add'&&has?<Text style={{color:theme.text,fontWeight:'800'}}>✓</Text>:null}
            </Pressable>; })}
        {!(state.lists??[]).some(l=>(!state.me||l.ownerId===state.me.id)&&
            (listsMode==='add'||l.memberIds.includes(user.id)))
          ?<Text style={{color:theme.muted,lineHeight:19,paddingVertical:8}}>
            {listsMode==='add'?'Você ainda não tem listas. Crie uma em Listas.':`@${user.username} não está em nenhuma das suas listas.`}</Text>:null}
        <Pressable onPress={()=>{ setListsMode(null); safePushAfterClose('/listas'); }}
          style={{alignItems:'center',paddingVertical:10}}>
          <Text style={{color:theme.text,fontWeight:'700'}}>Abrir Listas</Text></Pressable>
      </View>
    </Sheet>
    <Dropdown visible={options} anchor="top" onClose={()=>setOptions(false)} items={[
      {label:'Sobre esta conta',icon:<Info size={18} color={theme.text}/>,
        onPress:()=>setAbout(true)},
      {label:'Adicionar/remover das Listas',icon:<List size={18} color={theme.text}/>,
        onPress:()=>setListsMode('add')},
      {label:'Visualizar Listas',icon:<List size={18} color={theme.text}/>,
        onPress:()=>setListsMode('view')},
      {label:'Enviar via Bate-papo',icon:<MessageCircle size={18} color={theme.text}/>,
        onPress:()=>doMessage()},
      {label:'Copiar link para o perfil',icon:<Link2 size={18} color={theme.text}/>,
        onPress:()=>{ Share.share({message:`https://scorpx.pages.dev/#profile/${user.username}`})
          .catch(()=>{}); setMsg('Link do perfil pronto para compartilhar.'); }},
      {label:`Compartilhar @${user.username} via…`,icon:<ShareIcon size={18} color={theme.text}/>,
        onPress:()=>{ Share.share({message:`@${user.username} na Scorp\nhttps://scorpx.pages.dev/#profile/${user.username}`})
          .catch(()=>{}); }},
      {label:`Silenciar @${user.username}`,icon:<VolumeX size={18} color={theme.text}/>,
        onPress:()=>{ toggleMuteUser(user.id)
          .then(on=>{ setMsg(on?`@${user.username} silenciado.`:`@${user.username} dessilenciado.`); refresh(true); })
          .catch((e:any)=>setMsg(e?.message??'Não foi possível agora.')); }},
      {label:`Bloquear @${user.username}`,danger:true,icon:<Ban size={18} color={theme.danger}/>,
        onPress:()=>{ toggleBlockUser(user.id)
          .then(on=>{ setMsg(on?`@${user.username} bloqueado.`:`@${user.username} desbloqueado.`); refresh(true); })
          .catch((e:any)=>setMsg(e?.message??'Não foi possível agora.')); }},
      {label:`Denunciar @${user.username}`,danger:true,icon:<Flag size={18} color={theme.danger}/>,
        onPress:()=>{ reportPost('',`Denúncia da conta @${user.username}`)
          .then(()=>setMsg('Denúncia enviada.'))
          .catch((e:any)=>setMsg(e?.message??'Não foi possível agora.')); }},
    ]}/>
  </View>;
}
