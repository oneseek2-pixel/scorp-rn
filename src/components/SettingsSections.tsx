import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { BadgeCheck, Bell, Camera, CircleHelp, Droplets, EyeOff, FileLock2, Globe, Hand, Home, ImagePlus, Lock, Mail, Palette, Plus, Search, ShieldCheck, UserRound, Users, UsersRound } from 'lucide-react-native';
import { Avatar, GlassSurface, Seals } from '@/components/ui';
import { changePassword, changeUsername, getCloseFriends, logout, saveSettings, setCloseFriends, updateProfile, uploadMedia } from '@/api/client';
import { useAppState } from '@/state/AppState';
import { radius, useTheme, type ThemeName } from '@/theme';

export interface SettingsMeta { key:string; title:string; sub:string; Icon:any; href?:string; }
export const SETTINGS_META:SettingsMeta[]=[
  {key:'perfil',Icon:ImagePlus,title:'Foto e banner do perfil',sub:'Adicionar imagem de banner e foto de perfil'},
  {key:'conta',Icon:UserRound,title:'Sua conta',sub:'Dados, @ exclusivo, senha e sair'},
  {key:'premium',Icon:BadgeCheck,title:'Verificação e planos',sub:'Assinatura Premium e selos oficiais',href:'/premium'},
  {key:'amigos',Icon:Users,title:'Amigos próximos',sub:'Quem vê seus posts só para amigos próximos'},
  {key:'seguranca',Icon:ShieldCheck,title:'Segurança e sessões',sub:'Encerrar sessões em outros aparelhos'},
  {key:'privacidade',Icon:Lock,title:'Privacidade',sub:'Contas silenciadas e bloqueadas'},
  {key:'afiliados',Icon:UsersRound,title:'Afiliados e conta secundária',sub:'Conta vinculada ao lado do seu selo',href:'/afiliados'},
  {key:'notificacoes',Icon:Bell,title:'Notificações',sub:'Interações, Spaces e alertas'},
  {key:'privacidade2',Icon:Lock,title:'Privacidade e chat',sub:'Conta privada, DMs e status'},
  {key:'seguranca2',Icon:ShieldCheck,title:'Segurança e criptografia',sub:'2FA, confirmação extra e sessões'},
  {key:'idioma',Icon:Globe,title:'Idioma e região',sub:'Português (Brasil)'},
  {key:'exibicao',Icon:Palette,title:'Exibição e acessibilidade',sub:'Tema Branco ou Escuro, gestos nos posts e métricas do feed'},
  {key:'personalizacao',Icon:Palette,title:'Personalização',sub:'Tema, cor de destaque, coração Premium e tamanho do texto',href:'/personalizacao'},
  {key:'liquid-glass',Icon:Droplets,title:'Liquid Glass',sub:'Barra arredondada e botões de vidro — desativado por padrão'},
  {key:'lgpd',Icon:FileLock2,title:'Privacidade e seus dados (LGPD)',sub:'Exportar dados e consentimentos',href:'/lgpd'},
  {key:'ajuda',Icon:CircleHelp,title:'Central de Ajuda',sub:'FAQ, status e chamados',href:'/ajuda'},
];
export const settingsMeta=(key:string)=>SETTINGS_META.find(s=>s.key===key);

const THEME_LABELS:{key:ThemeName;label:string}[]=[{key:'branco',label:'Branco'},{key:'escuro',label:'Escuro'}];

/** Corpo de cada página de Configurações (cada opção abre a página dela). */
export function SettingsSectionBody({sectionKey}:{sectionKey:string}){
  const {theme,themeName,setThemeName,accent,swipeGestures,setSwipeGestures,hideFeedMetrics,setHideFeedMetrics,liquidGlass,setLiquidGlass}=useTheme();
  const {state,setSignedIn,refresh}=useAppState();
  const [notice,setNotice]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [newUsername,setNewUsername]=useState(''); const [curPw,setCurPw]=useState(''); const [newPw,setNewPw]=useState('');
  const [closeIds,setCloseIds]=useState<string[]>(state.closeFriendIds);
  const [prefs,setPrefs]=useState<Record<string,any>>({});
  useEffect(()=>{ setPrefs(state.settings??{}); },[state.settings]);
  useEffect(()=>{ getCloseFriends().then(setCloseIds).catch(()=>{}); },[]);
  const me=state.me;
  const run=async(fn:()=>Promise<string>)=>{ setBusy(true); setNotice(null);
    try{ setNotice(await fn()); }catch(e:any){ setNotice(e?.message??'Não foi possível agora.'); }
    finally{ setBusy(false); } };
  const setPref=(key:string,v:any)=>{ const next={...prefs,[key]:v}; setPrefs(next);
    run(async()=>{ await saveSettings({[key]:v}); return 'Preferência salva no servidor.'; }); };
  const prefRow=(key:string,title:string,sub:string)=>(
    <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
      <View style={{flex:1,gap:4}}><Text style={{color:theme.text,fontWeight:'700'}}>{title}</Text>
        <Text style={{color:theme.muted,fontSize:13,lineHeight:17}}>{sub}</Text></View>
      <Switch value={!!prefs[key]} onValueChange={v=>setPref(key,v)}
        trackColor={{false:theme.surfaceMuted,true:accent}} thumbColor={'#fff'}/></View>);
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
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
      autoCapitalize="none" secureTextEntry={secure}
      style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:16,height:48,fontSize:15}}/>);
  const actionBtn=(label:string,onPress:()=>void)=>(
    <Pressable onPress={onPress} disabled={busy} style={{backgroundColor:theme.publish,borderRadius:radius.pill,height:46,alignItems:'center',justifyContent:'center'}}>
      {busy?<ActivityIndicator color={theme.publishText}/>:<Text style={{color:theme.publishText,fontWeight:'800'}}>{label}</Text>}</Pressable>);
  const userRow=(id:string,right?:React.ReactNode)=>{
    const u=state.users.find(x=>x.id===id); if(!u) return null;
    return <View key={id} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8}}>
      <Avatar user={u} size={40} onPress={()=>router.push(`/perfil/${u.username}` as any)}/>
      <View style={{flex:1}}><View style={{flexDirection:'row',gap:4,alignItems:'center'}}>
        <Text style={{color:theme.text,fontWeight:'700'}}>{u.name}</Text><Seals user={u}/></View>
        <Text style={{color:theme.muted}}>@{u.username}</Text></View>{right}</View>;
  };
  const body=(()=>{
    switch(sectionKey){
      case 'perfil': return <View style={{gap:12}}>
        {me?.bannerUrl?<Image source={{uri:me.bannerUrl}} style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.surface}} contentFit="cover"/>
          :<View style={{width:'100%',height:110,borderRadius:16,backgroundColor:theme.bannerEmpty,alignItems:'center',justifyContent:'center',gap:8}}>
            <Camera size={24} color={theme.muted}/><Text style={{color:theme.muted,fontWeight:'700'}}>Sem banner ainda</Text></View>}
        <Pressable onPress={()=>pickProfileImage('banner')} disabled={busy}
          style={{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',backgroundColor:theme.publish,borderRadius:radius.pill,height:48}}>
          <ImagePlus size={19} color={theme.publishText}/>
          <Text style={{color:theme.publishText,fontWeight:'800'}}>Adicionar imagem de banner</Text></Pressable>
        <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          <Avatar user={me} size={56}/>
          <Pressable onPress={()=>pickProfileImage('avatar')} disabled={busy}
            style={{flex:1,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',backgroundColor:theme.button,borderRadius:radius.pill,height:48}}>
            <Camera size={18} color={theme.buttonText}/>
            <Text style={{color:theme.buttonText,fontWeight:'800'}}>Adicionar foto de perfil</Text></Pressable>
        </View>
      </View>;
      case 'conta': return <View style={{gap:12}}>
        <Text style={{color:theme.muted,lineHeight:20}}>{me?`${me.name} · @${me.username}${me.email?` · ${me.email}`:''}`:'Você está como visitante.'}</Text>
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
      case 'amigos': return <View style={{gap:4}}>
        {state.suggestedUsers.length===0?<Text style={{color:theme.muted}}>Nenhuma outra conta por aqui ainda.</Text>:null}
        {state.suggestedUsers.map(u=>userRow(u.id,
          <Switch key={u.id} value={closeIds.includes(u.id)}
            onValueChange={v=>{ const next=v?[...closeIds,u.id]:closeIds.filter(i=>i!==u.id);
              setCloseIds(next); run(async()=>{ await setCloseFriends(next); return 'Amigos próximos atualizados.'; }); }}
            trackColor={{false:theme.surfaceMuted,true:accent}} thumbColor={'#fff'}/>))}
      </View>;
      case 'seguranca': return <View style={{gap:12}}>
        <Text style={{color:theme.muted,lineHeight:20}}>Sua sessão fica guardada neste aparelho. Encerrar em todos os lugares pede login de novo em cada um.</Text>
        {actionBtn('Encerrar todas as sessões',()=>run(async()=>{
          await logout(true); setSignedIn(false); router.replace('/login' as any); return 'Sessões encerradas.'; }))}
      </View>;
      case 'privacidade': return <View style={{gap:8}}>
        <Text style={{color:theme.text,fontWeight:'700'}}>Silenciadas</Text>
        {state.mutedUserIds.length?state.mutedUserIds.map(id=>userRow(id))
          :<Text style={{color:theme.muted}}>Nenhuma conta silenciada.</Text>}
        <Text style={{color:theme.text,fontWeight:'700',paddingTop:8}}>Bloqueadas</Text>
        {state.blockedUserIds.length?state.blockedUserIds.map(id=>userRow(id))
          :<Text style={{color:theme.muted}}>Nenhuma conta bloqueada.</Text>}
      </View>;
      case 'notificacoes': return <View>
        {prefRow('notifPush','Avisos no aparelho','Seguidores, curtidas, mensagens e recomendações')}
        {prefRow('notifSpaces','Spaces ao vivo','Quando contas que você segue abrirem Spaces')}
        {prefRow('notifSounds','Sinais sonoros','Sons sutis nos Spaces e interações')}</View>;
      case 'privacidade2': return <View>
        {prefRow('privateAccount','Conta privada','Só seguidores aprovados veem seus posts')}
        {prefRow('dmRequests','Solicitações de DM','Quem não te segue cai em Solicitações')}
        {prefRow('showActive','Mostrar atividade','Exibe quando você está ativo em Mensagens e Spaces')}
        {prefRow('closeFriendsOnly','Posts só para amigos próximos','Novos posts visíveis só para a lista')}</View>;
      case 'seguranca2': return <View>
        {prefRow('twoFactor','Verificação em duas etapas','Exige confirmação extra por e-mail ou telefone')}
        {prefRow('loginAlerts','Alertas de login','Avisar quando entrarem na sua conta')}
        <Text style={{color:theme.muted,lineHeight:19,paddingTop:8}}>
          Mensagens usam a chave pública da sua conta (publicKeyJwk) quando disponível.</Text></View>;
      case 'idioma': return <View style={{gap:12}}>{['Português (Brasil)','English','Español'].map(l=>(
        <Pressable key={l} onPress={()=>setPref('language',l)}
          style={{backgroundColor:(prefs.language??'Português (Brasil)')===l?theme.publish:theme.button,borderRadius:radius.pill,height:44,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:(prefs.language??'Português (Brasil)')===l?theme.publishText:theme.buttonText,fontWeight:'700'}}>{l}</Text></Pressable>))}
        {prefRow('approxLocation','Localização aproximada','Para idioma e região do conteúdo')}</View>;
      case 'exibicao': return <View style={{gap:16}}>
        <View style={{gap:12}}>
          <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Palette size={20} color={theme.text}/>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:14.5}}>Tema</Text></View>
          <View style={{flexDirection:'row',gap:8}}>{THEME_LABELS.map(t=>(
            <Pressable key={t.key} onPress={()=>setThemeName(t.key)}
              style={{backgroundColor:themeName===t.key?theme.publish:theme.button,borderRadius:radius.pill,height:38,paddingHorizontal:16,justifyContent:'center'}}>
              <Text style={{color:themeName===t.key?theme.publishText:theme.buttonText,fontWeight:'700'}}>{t.label}</Text></Pressable>))}</View>
        </View>
        <Pressable onPress={()=>router.push('/personalizacao' as any)} accessibilityRole="button"
          accessibilityLabel="Personalização"
          style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,opacity:pressed?0.6:1})}>
          <Palette size={20} color={accent}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:14.5}}>Personalização</Text>
            <Text style={{color:theme.muted,fontSize:13,lineHeight:17}}>Cor de destaque grátis, coração Premium, tamanho do texto e animações.</Text>
          </View>
          <View style={{width:22,height:22,borderRadius:11,backgroundColor:accent}}/>
        </Pressable>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <Hand size={20} color={theme.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:14.5}}>Gestos nos posts</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>Deslizar um post para curtir (direita) ou repostar (esquerda). Só no app.</Text>
          </View>
          <Switch value={swipeGestures} onValueChange={setSwipeGestures}
            trackColor={{false:theme.surfaceMuted,true:accent}} thumbColor={'#fff'}/>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <EyeOff size={20} color={theme.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:14.5}}>Ocultar métricas no feed</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>Esconde curtir, repostar, comentar e os contadores embaixo dos posts do feed. Ao abrir um post, tudo continua lá.</Text>
          </View>
          <Switch value={hideFeedMetrics} onValueChange={setHideFeedMetrics}
            trackColor={{false:theme.surfaceMuted,true:accent}} thumbColor={'#fff'}/>
        </View>
      </View>;
      case 'liquid-glass': return <View style={{gap:16}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <Droplets size={20} color={theme.text}/>
          <View style={{flex:1,gap:4}}>
            <Text style={{color:theme.text,fontWeight:'700',fontSize:14.5}}>Liquid Glass</Text>
            <Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>
              Barra de navegação arredondada flutuante e botões de vidro translúcido com blur.
              Desativado por padrão: só liga se você ativar aqui.</Text>
          </View>
          <Switch value={liquidGlass} onValueChange={setLiquidGlass}
            trackColor={{false:theme.surfaceMuted,true:accent}} thumbColor={'#fff'}/>
        </View>
        <Text style={{color:theme.muted,fontWeight:'700',fontSize:12,letterSpacing:0.8}}>PRÉVIA</Text>
        <View style={{backgroundColor:theme.surface,borderRadius:24,padding:16,gap:16}}>
          <View style={{flexDirection:'row',gap:12,justifyContent:'center'}}>
            {liquidGlass
              ?<><GlassSurface style={{paddingVertical:12,paddingHorizontal:24}}><Text style={{color:theme.text,fontWeight:'700'}}>Seu feed</Text></GlassSurface>
                <GlassSurface style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Plus size={22} color={theme.text}/></GlassSurface></>
              :<><View style={{backgroundColor:theme.button,borderRadius:999,paddingVertical:12,paddingHorizontal:24}}><Text style={{color:theme.buttonText,fontWeight:'700'}}>Seu feed</Text></View>
                <View style={{backgroundColor:theme.publish,borderRadius:999,width:44,height:44,alignItems:'center',justifyContent:'center'}}><Plus size={22} color={theme.publishText}/></View></>}
          </View>
          {liquidGlass
            ?<GlassSurface style={{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-around'}}>
              <Home size={25} color={theme.text}/><Search size={25} color={theme.muted}/>
              <Mail size={25} color={theme.muted}/><UserRound size={25} color={theme.muted}/></GlassSurface>
            :<View style={{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-around'}}>
              <Home size={25} color={theme.text}/><Search size={25} color={theme.muted}/>
              <Mail size={25} color={theme.muted}/><UserRound size={25} color={theme.muted}/></View>}
          <Text style={{color:theme.muted,fontSize:13,textAlign:'center',lineHeight:18}}>
            {liquidGlass?'Vidro ligado: barra arredondada, botões e modais de vidro no app todo.'
              :'Desligado: o design atual do site, sem vidro.'}</Text>
        </View>
      </View>;
      default: return <Text style={{color:theme.muted,lineHeight:20}}>Esta seção abre na página própria dela.</Text>;
    }
  })();
  return <View style={{gap:16}}>
    {body}
    {notice?<Pressable onPress={()=>setNotice(null)}>
      <Text style={{color:theme.muted,lineHeight:19}}>{notice}</Text></Pressable>:null}
  </View>;
}
