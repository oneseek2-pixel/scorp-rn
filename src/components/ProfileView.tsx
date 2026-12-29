import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Animated, FlatList, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { safeBack, safePush } from '@/state/nav';
import { Ban, Bell, BellRing, CalendarDays, Camera, ChevronDown, ChevronLeft, Flag, Info, Link2, MapPin, MessageCircle, MoreHorizontal, Search, Settings, Share as ShareIcon, Star, VolumeX } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isEmptyPost, reportPost, setProfileSticker, startConversation, toggleBlockUser, toggleFollow, toggleMuteUser, updateProfile, uploadMedia } from '@/api/client';
import type { Post, User } from '@/api/types';
import { useAppState } from '@/state/AppState';
import { radius, spacing, useTheme } from '@/theme';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Avatar, EmptyState, Logo, Seals, Sheet, SkeletonPosts, sealKind, sealTag } from './ui';
import { PostCard } from './PostCard';
import { MediaFullscreen } from './MediaFullscreen';

type Cat='Posts'|'Respostas'|'Reposts'|'Mídia'|'Artigos'|'Amigos próximos'|'Destaques'|'Curtidas';
const CATS:Cat[]=['Posts','Respostas','Reposts','Mídia','Artigos','Amigos próximos','Destaques','Curtidas'];
type Sticker={type:'logo'|'star'|'affiliate';handle?:string}|null;

/** #RRGGBB + alfa -> rgba(), para a névoa do banner e o vidro da barra. */
function rgba(hex:string,a:number){
  const n=parseInt(hex.replace('#',''),16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
}
/** Círculo de vidro transparente, desfoque leve, sem contorno (voltar/busca). */
function GlassCircle({onPress,label,children}:{onPress:()=>void;label:string;children:React.ReactNode}){
  const {theme}=useTheme();
  const bg=theme.dark?'rgba(0,0,0,0.45)':'rgba(255,255,255,0.78)';
  const inner={flex:1,alignItems:'center',justifyContent:'center',backgroundColor:bg} as const;
  return <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={label}
    style={{width:38,height:38,borderRadius:999,overflow:'hidden'}}>
    {Platform.OS==='ios'
      ?<BlurView intensity={24} tint={theme.dark?'dark':'light'} style={inner}>{children}</BlurView>
      // Android sem BlurView nativo: vidro translúcido leve, sem contorno
      :<View style={inner}>{children}</View>}
  </Pressable>;
}
/** Névoa: o banner dissolve para a cor do tema embaixo (sem lib de gradiente). */
function BannerFog(){
  const {theme}=useTheme();
  // Gradiente SVG CONTINUO (print 28/12: 9 faixas discretas viravam
  // monte de linhas no banner). Sem degrau, sem linha.
  return <View pointerEvents="none" style={{position:'absolute',left:0,right:0,bottom:0,height:64}}>
    <Svg style={{flex:1}} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs><LinearGradient id="bannerFog" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={rgba(theme.bg,0)}/>
        <Stop offset="0.45" stopColor={rgba(theme.bg,0.45)}/>
        <Stop offset="1" stopColor={rgba(theme.bg,1)}/>
      </LinearGradient></Defs>
      <Rect x={0} y={0} width={100} height={100} fill="url(#bannerFog)"/>
    </Svg>
  </View>;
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
  const [busy,setBusy]=useState(false);
  const [edit,setEdit]=useState(false);
  const [name,setName]=useState(''); const [bio,setBio]=useState('');
  const [avatar,setAvatar]=useState(''); const [banner,setBanner]=useState('');
  const [avatarPreview,setAvatarPreview]=useState<string|null>(null);
  const [bannerPreview,setBannerPreview]=useState<string|null>(null);
  const [location,setLocation]=useState(''); const [website,setWebsite]=useState('');
  const [options,setOptions]=useState(false);
  const [about,setAbout]=useState(false);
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
      <BannerFog/>
      <View style={{position:'absolute',top:16,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <GlassCircle onPress={()=>safeBack()} label="Voltar"><ChevronLeft size={22} color={theme.dark?'#fff':theme.text}/></GlassCircle>
        <GlassCircle onPress={()=>safePush('/(tabs)/buscar')} label="Buscar"><Search size={20} color={theme.dark?'#fff':theme.text}/></GlassCircle>
      </View>
    </View>
    <View style={{paddingHorizontal:spacing.lg,gap:10}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-36}}>
        <View style={{borderWidth:4,borderColor:theme.bg,borderRadius:44}}><Avatar size={80}/></View>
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
    :cat==='Artigos'?mine.filter(p=>p.isArticle)
    :cat==='Amigos próximos'?mine.filter(p=>p.visibility==='close_friends'||p.audience==='closeFriends')
    :cat==='Respostas'?mine.filter(p=>p.replyToId)
    :cat==='Reposts'?allPosts.filter(p=>(p?.repostedByIds??[]).includes(user.id))
    :cat==='Mídia'?mine.filter(p=>p.imageUrl||p.videoUrl)
    :cat==='Destaques'?mine.filter(p=>p.highlighted)
    :allPosts.filter(p=>(p?.likedByIds??[]).includes(user.id))).filter(p=>!isEmptyPost(p));
  const editDirty=name!==(user.name??'')||bio!==(user.bio??'')||
    location!==(user.location??'')||website!==(user.website??'')||
    birthDate!==(user.birthDate??'')||!!avatar||!!banner;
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
      else { setBanner(url); setBannerPreview(url); }
      setMsg(kind==='avatar'?'Foto enviada. Toque em Salvar para aplicar.':'Banner enviado. Toque em Salvar para aplicar.');
    }catch(e:any){ setMsg(e?.message??'Não foi possível enviar a foto agora.'); }
    finally{ setBusy(false); }
  };
  const saveEdit=async()=>{
    setBusy(true);
    try{ await updateProfile({name:name.trim()||user.name,bio:bio.trim(),location:location.trim(),website:website.trim(),birthDate:birthDate.trim(),
      ...(avatar.trim()?{avatar:avatar.trim()}:{}),...(banner.trim()?{banner:banner.trim()}:{})});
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
  const field=(label:string,value:string,set:(v:string)=>void,ph:string)=>(
    <View style={{gap:8}}><Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>{label}</Text>
      <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
        autoCapitalize="none" style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:16,height:48,fontSize:15}}/></View>);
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
      style={({pressed})=>({width:38,height:38,borderRadius:999,backgroundColor:'transparent',borderWidth:1,borderColor:theme.dark?'#536471':theme.border,opacity:pressed?0.7:1,
        alignItems:'center',justifyContent:'center'})}>{icon}</Pressable>);
  const header=<View style={{width:'100%',alignSelf:'stretch'}}>
    <View style={{width:'100%'}}>
      {user.bannerUrl&&!(user.bannerUrl.startsWith('data:image/jpeg;base64,/9j/4AAQ')&&user.bannerUrl.length<3000)?<Pressable onPress={()=>isMe?openEdit():setFull(user.bannerUrl!)}>
          <Image source={{uri:user.bannerUrl}} style={{width:'100%',aspectRatio:3,backgroundColor:theme.surface}} contentFit="cover"/></Pressable>
        :<View style={{width:'100%',aspectRatio:3,backgroundColor:theme.surface}}/>}
      <BannerFog/>
      <View style={{position:'absolute',top:insets.top+14,left:12,right:12,flexDirection:'row',justifyContent:'space-between'}}>
        <GlassCircle onPress={()=>safeBack()} label="Voltar"><ChevronLeft size={22} color={theme.dark?'#fff':theme.text}/></GlassCircle>
        <View style={{flexDirection:'row',gap:8}}>
          <GlassCircle onPress={()=>safePush('/(tabs)/buscar')} label="Buscar"><Search size={20} color={theme.dark?'#fff':theme.text}/></GlassCircle>
          {isMe?<GlassCircle onPress={()=>safePush('/configuracoes')} label="Configurações"><Settings size={20} color={theme.dark?'#fff':theme.text}/></GlassCircle>:null}
        </View>
      </View>
    </View>
    <View style={{width:'100%',alignSelf:'stretch',paddingHorizontal:spacing.lg,gap:8}}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:-36}}>
        <Pressable onPress={isMe?openEdit:()=>user.avatarUrl&&setFull(user.avatarUrl)}
          accessibilityLabel="Foto de perfil"
          style={{borderWidth:4,borderColor:theme.bg,borderRadius:sealKind(user)==='gold'?27:44}}>
          <Avatar user={user} size={80}/>
          {isMe?<View style={{position:'absolute',right:-2,bottom:-2,backgroundColor:theme.publish,borderRadius:999,padding:7}}>
            <Camera size={13} color={theme.publishText}/></View>:null}
        </Pressable>
        <View style={{flexDirection:'row',gap:8,alignItems:'center'}}>
          {isMe?<>
            <Pressable onPress={openEdit} disabled={busy} accessibilityLabel="Editar perfil"
              style={({pressed})=>({backgroundColor:'transparent',borderWidth:1,borderColor:theme.dark?'#536471':theme.border,borderRadius:radius.pill,height:36,paddingHorizontal:18,justifyContent:'center',opacity:pressed?0.8:1})}>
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
        <Seals user={user}/>
        {stickerView}
      </View>
      <Text style={{color:theme.muted,fontSize:15}}>@{user.username}</Text>
      {tag||user.humanReal?<Text style={{color:theme.muted,fontSize:13}}>
        {[tag,user.humanReal?'Humano real':null].filter(Boolean).join(' · ')}</Text>:null}
      {user.bio?<Text style={{color:theme.text,fontSize:15,lineHeight:20}}>{user.bio}</Text>:null}
      {(user.location||user.website)?
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,paddingTop:4}}>
          {user.location?<Text style={{color:theme.muted,fontSize:14}}><MapPin size={14} color={theme.muted}/> {user.location}</Text>:null}
          {user.website?<Text style={{color:theme.accent,fontSize:14}}><Link2 size={14} color={theme.muted}/> {user.website}</Text>:null}
                  </View>:null}
      <Pressable onPress={()=>setAbout(true)} hitSlop={6} accessibilityLabel="Sobre esta conta"
        style={{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:2,alignSelf:'flex-start'}}>
        <Info size={14} color={theme.muted}/>
        <Text style={{color:theme.muted,fontSize:13.5,fontWeight:'600'}}>Sobre esta conta</Text>
      </Pressable>
      <View style={{flexDirection:'row',gap:20,paddingVertical:4,flexWrap:'nowrap',alignItems:'center'}}>
        <Pressable onPress={()=>safePush(`/seguidores/${encodeURIComponent(user.username??'')}?tab=seguindo`)}
          accessibilityLabel={`${user.following??0} seguindo`}>
          <Text style={{color:theme.muted,fontSize:14}}><Text style={{color:theme.text,fontWeight:'800',fontSize:14}}>{user.following??0}</Text> Seguindo</Text></Pressable>
        <Pressable onPress={()=>safePush(`/seguidores/${encodeURIComponent(user.username??'')}?tab=seguidores`)}
          accessibilityLabel={`${user.followers??0} seguidores`}>
          <Text style={{color:theme.muted,fontSize:14}}><Text style={{color:theme.text,fontWeight:'800',fontSize:14}}>{user.followers??0}</Text> Seguidores</Text></Pressable>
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
          <Pressable onPress={doFollow} disabled={busy}
            accessibilityLabel={following?'Seguindo':'Seguir'}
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
      {isMe&&!user.premium&&sealKind(user)!=='blue'&&sealKind(user)!=='gold'?<View style={{width:'100%',alignSelf:'stretch',gap:10,
          backgroundColor:theme.dark?'#0F2A1D':theme.surface,borderRadius:16,padding:16,marginTop:16}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:16}}>Você ainda não é verificado</Text>
        <Text style={{color:theme.muted,fontSize:14,lineHeight:20}}>Faça a verificação para ter mais visibilidade nas respostas, estatísticas, navegação sem anúncios e muito mais. Atualize seu perfil agora.</Text>
        <Pressable onPress={()=>safePush('/premium')} accessibilityLabel="Obter verificação"
          style={{alignSelf:'flex-start',backgroundColor:theme.button,borderRadius:radius.pill,height:38,
            paddingHorizontal:20,justifyContent:'center'}}>
          <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:14}}>Obter verificação</Text>
        </Pressable>
      </View>:null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={{alignSelf:'stretch',marginHorizontal:-spacing.lg,borderBottomWidth:1,borderBottomColor:theme.border}}
        contentContainerStyle={{paddingHorizontal:4}}>
        {CATS.map(c=>{ const active=cat===c;
          return <Pressable key={c} accessibilityRole="tab" accessibilityLabel={c} accessibilityState={{selected:active}}
            onPress={()=>c==='Posts'&&cat==='Posts'?setSortOpen(true):setCat(c)}
            style={({pressed})=>({paddingHorizontal:16,paddingTop:14,alignItems:'center',opacity:pressed?0.6:1})}>
            <View style={{alignItems:'center'}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:3}}>
                <Text numberOfLines={1} style={{color:active?theme.text:theme.muted,
                  fontSize:15,fontWeight:active?'800':'500'}}>{c}</Text>
                {c==='Posts'?<ChevronDown size={14} color={active?theme.text:theme.muted}/>:null}
              </View>
              <View style={{marginTop:12,width:'100%',minWidth:28,height:4,borderRadius:2,
                backgroundColor:active?theme.text:'transparent'}}/>
            </View>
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
      renderItem={({item})=><PostCard post={item} onActionError={setMsg}/>}
      ListFooterComponent={!isMe?(()=>{ const sug=(state.users??[])
            .filter(u=>u.id!==user.id&&u.id!==state.me?.id&&
              !/^(prova|qa|teste)/i.test(u.username??'')).slice(0,3);
          return sug.length?<View style={{paddingHorizontal:spacing.lg,paddingTop:8,paddingBottom:24}}>
            <Text style={{color:theme.text,fontWeight:'800',fontSize:20,marginBottom:8}}>Sugeridos</Text>
            {sug.map(u=><View key={u.id} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10}}>
              <Avatar user={u} size={40}/>
              <View style={{flex:1,minWidth:0}}>
                <Text numberOfLines={1} style={{color:theme.text,fontWeight:'700'}}>{u.name||u.username}</Text>
                <Text numberOfLines={1} style={{color:theme.muted,fontSize:13}}>@{u.username}</Text>
              </View>
              <Pressable onPress={()=>safePush(`/perfil/${u.username}`)} accessibilityLabel={`Seguir @${u.username}`}
                style={{backgroundColor:theme.button,borderRadius:radius.pill,height:32,
                  paddingHorizontal:16,justifyContent:'center'}}>
                <Text style={{color:theme.buttonText,fontWeight:'700',fontSize:13.5}}>Seguir</Text>
              </Pressable>
            </View>)}
          </View>:undefined; })():undefined}
      ListEmptyComponent={loading?<SkeletonPosts count={2}/>:<EmptyState title={`Nenhum item em ${cat}`}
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
    <Sheet visible={about} onClose={()=>setAbout(false)}>
      <View style={{gap:12}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Sobre esta conta</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:16}}>{user.name}</Text>
          <Seals user={user}/>
        </View>
        <Text style={{color:theme.muted}}>@{user.username}</Text>
        {tag?<Text style={{color:theme.muted}}>{tag}</Text>:null}
        <Text style={{color:theme.muted,lineHeight:20}}>
          <CalendarDays size={14} color={theme.muted}/> {user.joinedDate?`Ingressou em ${user.joinedDate}`:'Data de ingresso não informada'}</Text>
        {user.location?<Text style={{color:theme.muted}}><MapPin size={14} color={theme.muted}/> {user.location}</Text>:null}
        {user.website?<Text style={{color:theme.muted}}><Link2 size={14} color={theme.muted}/> {user.website}</Text>:null}
              </View>
    </Sheet>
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
    <Sheet visible={sortOpen} onClose={()=>setSortOpen(false)}><View style={{gap:8}}>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19,paddingBottom:8}}>Ordenar posts</Text>
      {([['recentes','Mais recentes'],['populares','Mais populares']] as const).map(([v,l])=>
        <Pressable key={v} onPress={()=>{ setSort(v); setSortOpen(false); }}
          style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',backgroundColor:sort===v?theme.surfaceMuted:theme.surface,borderRadius:16,paddingHorizontal:16,height:52}}>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{l}</Text>
          {sort===v?<Text style={{color:theme.text,fontWeight:'800'}}>✓</Text>:null}</Pressable>)}
    </View></Sheet>
    <Sheet visible={edit} onClose={()=>setEdit(false)}>
      <View style={{gap:16}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:19}}>Editar perfil</Text>
        {field('Nome',name,setName,'Seu nome')}
        {field('Bio',bio,setBio,'Fale de você')}
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Banner</Text>
        <Pressable onPress={()=>pickPhoto('banner')} disabled={busy}>
          {bannerPreview?<Image source={{uri:bannerPreview}} style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
            :<View style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.bannerEmpty,alignItems:'center',justifyContent:'center',gap:8}}>
              <Camera size={24} color={theme.muted}/><Text style={{color:theme.muted,fontWeight:'700'}}>Escolher banner da galeria</Text></View>}
        </Pressable>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>Foto de perfil</Text>
        <Pressable onPress={()=>pickPhoto('avatar')} disabled={busy} style={{alignSelf:'flex-start'}}>
          {avatarPreview?<Image source={{uri:avatarPreview}} style={{width:88,height:88,borderRadius:sealKind(user)==='gold'?25:44,backgroundColor:theme.surface}} contentFit="cover"/>
            :<View style={{width:88,height:88,borderRadius:44,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
              <Camera size={26} color={theme.muted}/></View>}
          <View style={{position:'absolute',right:0,bottom:0,backgroundColor:theme.publish,borderRadius:999,padding:8}}>
            <Camera size={15} color={theme.publishText}/></View>
        </Pressable>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:18}}>Toque na foto ou no banner para escolher da galeria. A imagem sobe para o servidor e aparece no app e no site.</Text>
        {field('Localização',location,setLocation,'Cidade, Brasil')}
        {field('Site',website,setWebsite,'https://…')}
        {field('Data de nascimento',birthDate,setBirthDate,'DD/MM/AAAA')}
        <Pressable onPress={()=>{ setEdit(false); setStickerHandle(sticker?.handle??'');
            setTimeout(()=>setStickerOpen(true),260); }}
          style={{flexDirection:'row',alignItems:'center',gap:12,height:52,borderRadius:16,paddingHorizontal:16,backgroundColor:theme.surface}}>
          <Star size={19} color={theme.text} fill={sticker?theme.text:'transparent'}/>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:15,flex:1}}>Figurinha do perfil</Text>
          <Text style={{color:theme.muted,fontSize:13}}>{sticker?(sticker.type==='logo'?'Logo':sticker.type==='star'?'Estrela':`@${sticker.handle??''}`):'Nenhuma'}</Text>
        </Pressable>
        <Text style={{color:theme.muted,fontSize:13}}>@{user.username} · para trocar o @, vá em Configurações → Sua conta.</Text>
        <View style={{flexDirection:'row',gap:12}}>
          <Pressable disabled={busy} onPress={async()=>{ setBusy(true);
              try{ await updateProfile({avatar:''}); setAvatarPreview(null); setAvatar(''); setMsg('Foto de perfil removida.'); await refresh(); }
              catch(e:any){ setMsg(e?.message??'Não foi possível remover.'); } finally{ setBusy(false); } }}
            style={{flex:1,backgroundColor:theme.surfaceMuted,borderRadius:radius.pill,height:44,alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:theme.text,fontWeight:'700'}}>Remover foto</Text></Pressable>
          <Pressable disabled={busy} onPress={async()=>{ setBusy(true);
              try{ await updateProfile({banner:''}); setBannerPreview(null); setBanner(''); setMsg('Banner removido.'); await refresh(); }
              catch(e:any){ setMsg(e?.message??'Não foi possível remover.'); } finally{ setBusy(false); } }}
            style={{flex:1,backgroundColor:theme.surfaceMuted,borderRadius:radius.pill,height:44,alignItems:'center',justifyContent:'center'}}>
            <Text style={{color:theme.text,fontWeight:'700'}}>Remover banner</Text></Pressable>
        </View>
        <Pressable onPress={saveEdit} disabled={busy||!editDirty}
          style={{backgroundColor:theme.publish,opacity:editDirty?1:0.4,borderRadius:radius.pill,height:50,alignItems:'center',justifyContent:'center'}}>
          {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>Salvar</Text>}</Pressable>
      </View>
    </Sheet>
    <MediaFullscreen uri={about||stickerOpen||sortOpen||edit||options?null:full} user={user} onClose={()=>setFull(null)}/>
    <Sheet visible={options} onClose={()=>setOptions(false)}>
      <View style={{gap:4}}>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:13,paddingBottom:8}}>@{user.username}</Text>
        {profileOpt(<ShareIcon size={21} color={theme.text}/>,'Compartilhar perfil',async()=>{
          await Share.share({message:`https://scorp-teste.pages.dev/#profile/${user.username}`}).catch(()=>{});
          return 'Link do perfil pronto para compartilhar.'; })}
        {profileOpt(<VolumeX size={21} color={theme.text}/>,`Silenciar @${user.username}`,
          async()=> (await toggleMuteUser(user.id))?`@${user.username} silenciado.`:`@${user.username} dessilenciado.`)}
        {profileOpt(<Flag size={21} color={theme.danger}/>,'Denunciar conta',
          async()=>{ await reportPost('',`Denúncia da conta @${user.username}`); return 'Denúncia enviada.'; },true)}
        {profileOpt(<Ban size={21} color={theme.danger}/>,'Bloquear conta',
          async()=> (await toggleBlockUser(user.id))?`@${user.username} bloqueado.`:`@${user.username} desbloqueado.`,true)}
      </View>
    </Sheet>
  </View>;
  function profileOpt(icon:React.ReactNode,label:string,fn:()=>Promise<string>,danger=false){
    return <Pressable key={label} onPress={async()=>{ setOptions(false);
        try{ setMsg(await fn()); refresh(true); }catch(e:any){ setMsg(e?.message??'Não foi possível agora.'); } }}
      style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingVertical:12,opacity:pressed?0.6:1})}>
      {icon}<Text style={{color:danger?theme.danger:theme.text,fontWeight:'600',fontSize:15.5}}>{label}</Text></Pressable>;
  }
}
