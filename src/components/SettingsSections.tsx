import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Bell, Camera, CircleHelp, Droplets, EyeOff, FileLock2, Globe, Hand, Home, ImagePlus, LayoutPanelTop, Lock, Mail, Newspaper, Palette, Plus, Search, ShieldCheck, UserRound, Users, UsersRound } from 'lucide-react-native';
import { Avatar, GlassSurface, PremiumLogo, Seals } from '@/components/ui';
import { changePassword, changeUsername, getCloseFriends, logout, saveMePreferences, saveSettings, setCloseFriends, updateProfile, uploadMedia } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { safeReplace } from '@/state/nav';
import { radius, useTheme, type NavStyle, type ThemeName } from '@/theme';

export interface SettingsMeta { key:string; title:string; sub:string; Icon:any; href?:string; }
export const SETTINGS_META:SettingsMeta[]=[
  {key:'perfil',Icon:ImagePlus,title:'Foto e banner do perfil',sub:'Adicionar imagem de banner e foto de perfil'},
  {key:'conta',Icon:UserRound,title:'Sua conta',sub:'Dados, @ exclusivo, senha e sair'},
  {key:'premium',Icon:PremiumLogo,title:'Assinatura',sub:'Assinatura Premium e selos oficiais',href:'/premium'},
  {key:'amigos',Icon:Users,title:'Amigos próximos',sub:'Quem vê seus posts só para amigos próximos'},
  {key:'seguranca',Icon:ShieldCheck,title:'Segurança e sessões',sub:'Encerrar sessões em outros aparelhos'},
  {key:'privacidade',Icon:Lock,title:'Privacidade',sub:'Contas silenciadas e bloqueadas'},
  {key:'afiliados',Icon:UsersRound,title:'Afiliados e conta secundária',sub:'Conta vinculada ao lado do seu selo',href:'/afiliados'},
  {key:'notificacoes',Icon:Bell,title:'Notificações',sub:'Interações, Spaces e alertas'},
  {key:'privacidade2',Icon:Lock,title:'Chat',sub:'Conta privada, mensagens e status'},
  {key:'seguranca2',Icon:ShieldCheck,title:'Segurança e criptografia',sub:'2FA, confirmação extra e sessões'},
  {key:'idioma',Icon:Globe,title:'Idiomas',sub:'Português (Brasil)'},
  {key:'exibicao',Icon:Palette,title:'Acessibilidade',sub:'Tema Preto ou Branco, gestos nos posts e métricas do feed'},
  {key:'personalizacao',Icon:Palette,title:'Aparência',sub:'Preto ou Branco, barra de navegação Clássico ou Novo, cor de destaque e texto',href:'/personalizacao'},
  {key:'categorias',Icon:Newspaper,title:'Conteúdos de categorias',sub:'Receber posts de temas no feed ou só de pessoas'},
  {key:'liquid-glass',Icon:Droplets,title:'Liquid Glass',sub:'Barra arredondada e botões de vidro — desativado por padrão'},
  {key:'lgpd',Icon:FileLock2,title:'Privacidade e seus dados (LGPD)',sub:'Exportar dados e consentimentos',href:'/lgpd'},
  {key:'ajuda',Icon:CircleHelp,title:'Central de Ajuda',sub:'FAQ, status e chamados',href:'/ajuda'},
];
export const settingsMeta=(key:string)=>SETTINGS_META.find(s=>s.key===key);

const THEME_LABELS:{key:ThemeName;label:string}[]=[
  {key:'preto',label:'Preto'},{key:'branco',label:'Branco'}];

/**
 * Design A (28/12): corpo das Configurações Preto de verdade, independente
 * do tema do app — fundo da página #000 (em [secao].tsx), texto branco,
 * campos/linhas #1C1C1C sem contorno/linha divisória, primário branco
 * texto preto, sem azul, sem confete.
 */
const A = { field:'#1E2024', chip:'#2A2D33', text:'#FFFFFF', muted:'#A3A3A3',
  faint:'#737373', btn:'#FFFFFF', btnText:'#000000' };
const switchProps=(v:boolean)=>({trackColor:{false:A.chip,true:A.btn},
  thumbColor:v?A.btnText:A.text});

/** Corpo de cada página de Configurações (cada opção abre a página dela). */
export function SettingsSectionBody({sectionKey}:{sectionKey:string}){
  const {themeName,setThemeName,swipeGestures,setSwipeGestures,hideFeedMetrics,setHideFeedMetrics,liquidGlass,setLiquidGlass,navStyle,setNavStyle,receiveCategoryContent,setReceiveCategoryContent}=useTheme();
  const {state,setSignedIn,refresh}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [newUsername,setNewUsername]=useState(''); const [curPw,setCurPw]=useState(''); const [newPw,setNewPw]=useState('');
  const [closeIds,setCloseIds]=useState<string[]>(state.closeFriendIds);
  const [prefs,setPrefs]=useState<Record<string,any>>({});
  const prefsInit=useRef<string|null>(null);
  useEffect(()=>{ const key=state.me?.id??'visitante';
    if(prefsInit.current!==key&&state.settings){ prefsInit.current=key; setPrefs(state.settings); } },
    [state.settings,state.me?.id]);
  useEffect(()=>{ getCloseFriends().then(setCloseIds).catch(()=>{}); },[]);
  const me=state.me;
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true); setNotice(null);
    try{ setNotice(await fn()); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  const setPref=(key:string,v:any)=>{ const next={...prefs,[key]:v}; setPrefs(next);
    run(async()=>{ await saveSettings({[key]:v}); return 'Preferência salva no servidor.'; }); };
  const prefRow=(key:string,title:string,sub:string)=>(
    <View style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
      borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14}}>
      <View style={{flex:1,gap:4}}><Text style={{color:A.text,fontWeight:'700'}}>{title}</Text>
        <Text style={{color:A.muted,fontSize:13,lineHeight:17}}>{sub}</Text></View>
      <Switch value={!!prefs[key]} onValueChange={v=>setPref(key,v)} {...switchProps(!!prefs[key])}/></View>);
  const toggleReceiveCategory=(v:boolean)=>{
    setReceiveCategoryContent(v);
    // local ja vale; servidor tolerante (rota pode nao existir ainda)
    saveMePreferences({receiveCategoryContent:v}).then(ok=>
      setNotice(ok?'Preferência salva.':'Preferência salva neste aparelho.')).catch(()=>{});
  };
  const pickNavStyle=(v:NavStyle)=>{
    setNavStyle(v);
    saveMePreferences({navStyle:v}).catch(()=>{});
  };
  const navStyleRow=(
    <View style={{gap:12}}>
      <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><LayoutPanelTop size={20} color={A.text}/>
        <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Barra de navegação</Text></View>
      <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
        {([['novo','Novo'],['classico','Clássico']] as [NavStyle,string][]).map(([key,label])=>{
          const selected=navStyle===key;
          return <Pressable key={key} onPress={()=>pickNavStyle(key)} accessibilityRole="button"
            accessibilityLabel={`Barra de navegação ${label}`} accessibilityState={{selected}}
            style={{backgroundColor:selected?A.btn:A.field,borderRadius:radius.pill,borderWidth:0,height:38,paddingHorizontal:16,justifyContent:'center'}}>
            <Text style={{color:selected?A.btnText:A.text,fontWeight:'700'}}>{label}</Text></Pressable>;})}
      </View>
      <Text style={{color:A.muted,fontSize:13.5,lineHeight:18}}>
        Novo: barra arredondada flutuante. Clássico: barra compacta e menor, colada embaixo, no estilo da barra do topo.</Text>
    </View>);
  const pickProfileImage=async(kind:'avatar'|'banner')=>{
    if(!me){ router.push('/login' as any); return; }
    const perm=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!perm.granted){ setNotice('Permita o acesso às fotos para escolher a imagem.'); return; }
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.85,allowsEditing:true,aspect:kind==='avatar'?[1,1]:[3,1]});
    if(r.canceled||!r.assets?.[0]) return; const a=r.assets[0];
    run(async()=>{ const url=await uploadMedia(a.uri,a.mimeType??'image/jpeg',a.fileName??`${kind}-${Date.now()}.jpg`);
      await updateProfile(kind==='avatar'?{avatar:url}:{banner:url}); await refresh();
      return kind==='avatar'?'Foto de perfil atualizada.':'Banner atualizado.'; }); };
  const field=(ph:string,value:string,set:(v:string)=>void,secure=false)=>(
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={A.faint}
      autoCapitalize="none" secureTextEntry={secure}
      style={{backgroundColor:A.field,color:A.text,borderRadius:14,borderWidth:0,paddingHorizontal:16,height:54,fontSize:15}}/>);
  const actionBtn=(label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} disabled={busy} style={{backgroundColor:A.btn,borderRadius:radius.pill,borderWidth:0,height:52,alignItems:'center',justifyContent:'center'}}>
      {busy?<ActivityIndicator color={A.btnText}/>:<Text style={{color:A.btnText,fontWeight:'700',fontSize:15}}>{label}</Text>}</Pressable>);
  const userRow=(id:string,right?:React.ReactNode)=>{
    const u=state.users.find(x=>x.id===id); if(!u) return null;
    return <View key={id} style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
      borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:12}}>
      <Avatar user={u} size={40} onPress={()=>router.push(`/perfil/${u.username}` as any)}/>
      <View style={{flex:1}}><View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
        <Text style={{color:A.text,fontWeight:'700'}}>{u.name}</Text><Seals user={u}/></View>
        <Text style={{color:A.muted}}>@{u.username}</Text></View>{right}</View>;
  };
  const needsAccount=['conta','amigos','seguranca','privacidade','notificacoes','privacidade2','seguranca2'];
  const body=(()=>{
    if(!me&&needsAccount.includes(sectionKey)) return <View style={{gap:12}}>
      <Text style={{color:A.muted,lineHeight:20}}>Entre na sua conta para ver e mudar isto. Como visitante, nada aqui fica editável.</Text>
      {actionBtn('Entrar',()=>router.push('/login' as any))}
    </View>;
    switch(sectionKey){
      case 'perfil': return <View style={{gap:12}}>
        {me?.bannerUrl&&!me.bannerDisabled?<Image source={{uri:me.bannerUrl}} style={{width:'100%',height:110,borderRadius:16,backgroundColor:A.field}} contentFit="cover"/>
          :<View style={{width:'100%',height:110,borderRadius:16,backgroundColor:A.field,borderWidth:0,alignItems:'center',justifyContent:'center',gap:8}}>
            <Camera size={24} color={A.muted}/><Text style={{color:A.muted,fontWeight:'700'}}>{me?.bannerDisabled?'Banner desativado':'Sem banner ainda'}</Text></View>}
        <View style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
          borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14}}>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Desativar banner</Text>
            <Text style={{color:A.muted,fontSize:13,lineHeight:17}}>Seu perfil fica sem banner, mesmo com imagem salva.</Text>
          </View>
          <Switch value={!!me?.bannerDisabled} disabled={!me||busy}
            onValueChange={v=>run(async()=>{ await updateProfile({bannerDisabled:v}); await refresh();
              return v?'Banner desativado.':'Banner ativado.'; })}
            {...switchProps(!!me?.bannerDisabled)}/>
        </View>
        <Pressable onPress={()=>pickProfileImage('banner')} disabled={busy}
          style={{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',backgroundColor:A.btn,borderRadius:radius.pill,borderWidth:0,height:52}}>
          <ImagePlus size={19} color={A.btnText}/>
          <Text style={{color:A.btnText,fontWeight:'700',fontSize:15}}>Adicionar imagem de banner</Text></Pressable>
        <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          <Avatar user={me} size={56}/>
          <Pressable onPress={()=>pickProfileImage('avatar')} disabled={busy}
            style={{flex:1,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',backgroundColor:A.field,borderRadius:radius.pill,borderWidth:0,height:52}}>
            <Camera size={18} color={A.text}/>
            <Text style={{color:A.text,fontWeight:'700',fontSize:15}}>Adicionar foto de perfil</Text></Pressable>
        </View>
      </View>;
      case 'conta': return <View style={{gap:12}}>
        <Text style={{color:A.muted,lineHeight:20}}>{me?`${me.name} · @${me.username}${me.email?` · ${me.email}`:''}`:'Você está como visitante.'}</Text>
        {me?<>{field('Novo @usuário',newUsername,setNewUsername)}
          {actionBtn('Trocar @usuário',()=>run(async()=>{
            if(!newUsername.trim()) throw new Error('Digite o novo @usuário.');
            await changeUsername(newUsername.trim().replace(/^@/,''));
            await refresh(); return '@usuário atualizado.'; }))}
          {field('Senha atual',curPw,setCurPw,true)}
          {field('Nova senha',newPw,setNewPw,true)}
          {actionBtn('Trocar senha',()=>run(async()=>{
            if(!curPw||newPw.length<6) throw new Error('Preencha a senha atual e uma nova com 6+ caracteres.');
            await changePassword(curPw,newPw); setCurPw(''); setNewPw(''); return 'Senha atualizada.'; }))}</>
        :actionBtn('Entrar',()=>router.push('/login' as any))}
      </View>;
      case 'amigos': return <View style={{gap:8}}>
        {state.suggestedUsers.length===0?<Text style={{color:A.muted}}>Nenhuma outra conta por aqui ainda.</Text>:null}
        {state.suggestedUsers.map(u=>userRow(u.id,
          <Switch key={u.id} value={closeIds.includes(u.id)}
            onValueChange={v=>{ const next=v?[...closeIds,u.id]:closeIds.filter(i=>i!==u.id);
              setCloseIds(next); run(async()=>{ await setCloseFriends(next); return 'Amigos próximos atualizados.'; }); }}
            {...switchProps(closeIds.includes(u.id))}/>))}
      </View>;
      case 'seguranca': return <View style={{gap:12}}>
        <Text style={{color:A.muted,lineHeight:20}}>Sua sessão fica guardada neste aparelho. Encerrar em todos os lugares pede login de novo em cada um.</Text>
        {actionBtn('Encerrar todas as sessões',()=>run(async()=>{
          try{ await logout(true); }catch{} setSignedIn(false); safeReplace('/login'); return 'Sessões encerradas.'; }))}
      </View>;
      case 'privacidade': return <View style={{gap:8}}>
        <Text style={{color:A.text,fontWeight:'700'}}>Silenciadas</Text>
        {state.mutedUserIds.length?state.mutedUserIds.map(id=>userRow(id))
          :<Text style={{color:A.muted}}>Nenhuma conta silenciada.</Text>}
        <Text style={{color:A.text,fontWeight:'700',paddingTop:8}}>Bloqueadas</Text>
        {state.blockedUserIds.length?state.blockedUserIds.map(id=>userRow(id))
          :<Text style={{color:A.muted}}>Nenhuma conta bloqueada.</Text>}
      </View>;
      case 'notificacoes': return <View style={{gap:8}}>
        <Text style={{color:A.muted,lineHeight:20}}>Curtidas, respostas, seguidores e Spaces aparecem na página de Notificações (sino na página inicial). Avisos fora do app ainda não existem — nada de interruptor que não faz nada.</Text></View>;
      case 'privacidade2': return <View style={{gap:8}}>
        {prefRow('privateAccount','Conta privada','Só seguidores aprovados veem seus posts')}
        {prefRow('dmRequests','Solicitações de DM','Quem não te segue cai em Solicitações')}
        {prefRow('showActive','Mostrar atividade','Exibe quando você está ativo em Mensagens e Spaces')}
        {prefRow('closeFriendsOnly','Posts só para amigos próximos','Novos posts visíveis só para a lista')}</View>;
      case 'seguranca2': return <View style={{gap:8}}>
        <Text style={{color:A.muted,lineHeight:20}}>Sua sessão fica guardada neste aparelho. Para encerrar em todos os lugares, use Segurança e sessões. Verificação em duas etapas ainda não existe — sem interruptor falso aqui.</Text></View>;
      case 'idioma': return <View style={{gap:12}}>{['Português (Brasil)','English','Español'].map(l=>(
        <Pressable key={l} onPress={()=>setPref('language',l)}
          style={{backgroundColor:(prefs.language??'Português (Brasil)')===l?A.btn:A.field,borderRadius:radius.pill,borderWidth:0,height:48,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:(prefs.language??'Português (Brasil)')===l?A.btnText:A.text,fontWeight:'700'}}>{l}</Text></Pressable>))}
        <Text style={{color:A.muted,lineHeight:20}}>A Scorp não usa sua localização.</Text></View>;
      case 'exibicao': return <View style={{gap:16}}>
        <View style={{gap:12}}>
          <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Palette size={20} color={A.text}/>
            <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Tema</Text></View>
          <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{THEME_LABELS.map(t=>{
            const selected=themeName===t.key;
            return (
            <Pressable key={t.key} onPress={()=>setThemeName(t.key)} accessibilityRole="button"
              accessibilityLabel={`Tema ${t.label}`} accessibilityState={{selected}}
              style={{backgroundColor:selected?A.btn:A.field,borderRadius:radius.pill,borderWidth:0,height:38,paddingHorizontal:16,justifyContent:'center'}}>
              <Text style={{color:selected?A.btnText:A.text,fontWeight:'700'}}>{t.label}</Text></Pressable>);})}</View>
        </View>
        {navStyleRow}
        <Pressable onPress={()=>router.push('/personalizacao' as any)} accessibilityRole="button"
          accessibilityLabel="Personalização"
          style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
            borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14,opacity:pressed?0.6:1})}>
          <Palette size={20} color={A.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Personalização</Text>
            <Text style={{color:A.muted,fontSize:13,lineHeight:17}}>Cor de destaque grátis, coração Premium, tamanho do texto e animações.</Text>
          </View>
          <View style={{width:22,height:22,borderRadius:11,backgroundColor:A.btn}}/>
        </Pressable>
        <View style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
          borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14}}>
          <Hand size={20} color={A.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Gestos nos posts</Text>
            <Text style={{color:A.muted,fontSize:13.5,lineHeight:18}}>Deslizar um post para curtir (direita) ou repostar (esquerda). Só no app.</Text>
          </View>
          <Switch value={swipeGestures} onValueChange={setSwipeGestures} {...switchProps(swipeGestures)}/>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
          borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14}}>
          <EyeOff size={20} color={A.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Ocultar métricas no feed</Text>
            <Text style={{color:A.muted,fontSize:13.5,lineHeight:18}}>Esconde curtir, repostar, comentar e os contadores embaixo dos posts do feed. Ao abrir um post, tudo continua lá.</Text>
          </View>
          <Switch value={hideFeedMetrics} onValueChange={setHideFeedMetrics} {...switchProps(hideFeedMetrics)}/>
        </View>
      </View>;
      case 'categorias': return <View style={{gap:16}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
          borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14}}>
          <Newspaper size={20} color={A.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Receber conteúdos de categorias</Text>
            <Text style={{color:A.muted,fontSize:13.5,lineHeight:18}}>
              Posts de temas (notícias, esportes, política e outros) aparecem no feed só com o conteúdo,
              no máximo 1 a cada 3 posts de pessoas, escolhidos pelo que você curte e abre.
              Desligado, o feed mostra só contas de verdade.</Text>
          </View>
          <Switch value={receiveCategoryContent} onValueChange={toggleReceiveCategory}
            {...switchProps(receiveCategoryContent)}/>
        </View>
      </View>;
      case 'liquid-glass': return <View style={{gap:16}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:A.field,
          borderRadius:14,borderWidth:0,paddingHorizontal:16,paddingVertical:14}}>
          <Droplets size={20} color={A.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:A.text,fontWeight:'700',fontSize:14.5}}>Liquid Glass</Text>
            <Text style={{color:A.muted,fontSize:13.5,lineHeight:18}}>
              Barra de navegação arredondada flutuante e botões de vidro translúcido com blur.
              Desativado por padrão: só liga se você ativar aqui.</Text>
          </View>
          <Switch value={liquidGlass} onValueChange={setLiquidGlass} {...switchProps(liquidGlass)}/>
        </View>
        <Text style={{color:A.muted,fontWeight:'700',fontSize:13,letterSpacing:0.8}}>PRÉVIA</Text>
        <View style={{backgroundColor:A.field,borderRadius:24,borderWidth:0,padding:16,gap:16}}>
          <View style={{flexDirection:'row',gap:12,justifyContent:'center'}}>
            {liquidGlass
              ?<><GlassSurface fallbackBg={A.chip} style={{paddingVertical:12,paddingHorizontal:24}}><Text style={{color:A.text,fontWeight:'700'}}>Seu feed</Text></GlassSurface>
                <GlassSurface fallbackBg={A.chip} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Plus size={22} color={A.text}/></GlassSurface></>
              :<><View style={{backgroundColor:A.chip,borderRadius:999,paddingVertical:12,paddingHorizontal:24}}><Text style={{color:A.text,fontWeight:'700'}}>Seu feed</Text></View>
                <View style={{backgroundColor:A.btn,borderRadius:999,width:44,height:44,alignItems:'center',justifyContent:'center'}}><Plus size={22} color={A.btnText}/></View></>}
          </View>
          {liquidGlass
            ?<GlassSurface fallbackBg={A.chip} style={{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-around'}}>
              <Home size={25} color={A.text}/><Search size={25} color={A.muted}/>
              <Mail size={25} color={A.muted}/><UserRound size={25} color={A.muted}/></GlassSurface>
            :<View style={{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-around'}}>
              <Home size={25} color={A.text}/><Search size={25} color={A.muted}/>
              <Mail size={25} color={A.muted}/><UserRound size={25} color={A.muted}/></View>}
          <Text style={{color:A.muted,fontSize:13,textAlign:'center',lineHeight:18}}>
            {liquidGlass?'Vidro ligado: barra arredondada, botões e modais de vidro no app todo.'
              :'Desligado: o design atual do site, sem vidro.'}</Text>
        </View>
      </View>;
      default: return <Text style={{color:A.muted,lineHeight:20}}>Esta seção abre na página própria dela.</Text>;
    }
  })();
  return <View style={{gap:16}}>
    {body}
    {notice?<Pressable onPress={()=>setNotice(null)}>
      <Text style={{color:A.muted,lineHeight:19}}>{notice}</Text></Pressable>:null}
  </View>;
}
