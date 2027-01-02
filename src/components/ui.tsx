import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, RotateCcw, X } from 'lucide-react-native';
import Svg, { G, Path } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { radius, spacing, useTheme } from '@/theme';
import type { SealKind, User } from '@/api/types';
export type { SealKind };

/** Logo Scorp: "S" diagonal (path do Ítalo). O vermelho original vira
 * BRANCO no tema Preto e PRETO no tema Branco (theme.logo); quem está
 * sobre fundo fixo passa color explícito (ex.: auth preta).
 * ALINHADA (Ítalo, 2026-12-29): caixa QUADRADA 512x512 igual à do site,
 * respiro igual nos quatro lados e centro óptico compensado (a massa do
 * desenho pende ~3 unidades p/ direita). width=height=size: alinha com
 * avatar/botão/texto em qualquer linha, sem fração de pixel. */
export const LOGO_PATH='M475 1 L468 0 L165 264 L160 264 L155 260 L153 256 L155 224 L159 212 L166 201 L197 172 L206 168 L228 163 L253 149 L336 74 L337 70 L335 66 L320 55 L304 47 L279 39 L252 36 L210 39 L173 48 L135 65 L107 85 L82 109 L68 127 L53 152 L46 168 L38 194 L33 230 L33 253 L40 303 L40 356 L35 385 L25 419 L0 474 L0 480 L2 483 L10 484 L173 338 L306 221 L313 221 L317 224 L319 228 L319 240 L316 270 L305 291 L276 318 L263 324 L246 327 L236 331 L216 344 L148 407 L148 416 L154 422 L172 433 L207 446 L240 450 L265 449 L300 443 L328 433 L355 419 L371 408 L388 393 L414 363 L422 350 L434 326 L444 295 L449 259 L449 232 L447 208 L439 161 L439 138 L447 88 L463 41 L477 11 L477 4 Z';
export function Logo({size=30,color}:{size?:number;color?:string;cutColor?:string}){
  const {theme}=useTheme();
  // Logo nova da imagem do dono (site 31/12), antiga apagada:
  // branca no Preto, preta no Branco (tint sobre o PNG transparente).
  return <Image source={require('../../assets/logo-new.png')}
    accessibilityLabel="Scorp" contentFit="contain"
    tintColor={color??theme.logo}
    style={{width:size,height:size}}/>;
}
/** Mistura duas cores #RRGGBB (t=0 -> a, t=1 -> b). */
export function mixColor(a:string,b:string,t:number){
  const pa=parseInt(a.replace('#',''),16), pb=parseInt(b.replace('#',''),16);
  if(!Number.isFinite(pa)||!Number.isFinite(pb)) return a;
  const k=Math.max(0,Math.min(1,t));
  const ch=(s:number)=>Math.round(((pa>>s)&255)+(((pb>>s)&255)-((pa>>s)&255))*k);
  return `#${[16,8,0].map(s=>ch(s).toString(16).padStart(2,'0')).join('')}`;
}
/** Carregamento/pull-refresh SEM spin e SEM deslocar: a logo fica fixa
 * e só muda de cor de leve, em animação suave (vai e volta). */
export function LoadingLogo({size=40,color}:{size?:number;color?:string}){
  const {theme}=useTheme();
  const [t,setT]=useState(0);
  useEffect(()=>{
    const start=Date.now();
    const id=setInterval(()=>setT((Math.sin((Date.now()-start)/460)+1)/2),60);
    return ()=>clearInterval(id);
  },[]);
  const base=color??theme.logo;
  return <View accessibilityLabel="Carregando" accessibilityRole="progressbar">
    <Logo size={size} color={mixColor(base,theme.muted,t*0.55)}/></View>;
}
/** Logo Premium: o "S" com o SELO de verificação (nunca coroa,
 * em lugar nenhum do app). Composição centrada DENTRO da caixa do ícone: o S
 * sobe/recua de leve e o selo fecha o canto inferior direito sem vazar
 * nem encostar embaixo, então alinha pelo centro com os outros ícones
 * e botões da linha em qualquer tamanho. Assinatura compatível com
 * ícone Lucide (size/color) p/ menu/listas/topbar. */
export function PremiumLogo({size=30,color}:{size?:number;color?:string;strokeWidth?:number}){
  return <View accessibilityLabel="Scorp Premium"
    style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
    <View style={{transform:[{translateX:-size*0.06},{translateY:-size*0.04}]}}>
      <Logo size={size*0.92} color={color}/>
    </View>
    <View style={{position:'absolute',right:0,bottom:0}}>
      <SealIcon size={size*0.44} kind="premium"/>
    </View>
  </View>;
}
/**
 * SELOS — FONTE ÚNICA (regra 29/12): três selos, um por conta.
 *   empresa  = DOURADO (empresas e contas oficiais da Scorp)
 *   politico = BRANCO  (políticos; check/contorno escuros p/ ler no
 *                       tema Branco sem deixar de ser branco)
 *   premium  = AZUL    (Premium ativo; azul não é mais humano real —
 *                       humano real virou só a tag de texto no perfil)
 * Cor, check, título e texto moram SÓ aqui: SealIcon recebe `kind`,
 * nunca cor solta, e nenhuma tela redefine cor de selo.
 * Precedência: empresa > politico > premium (selo explícito do
 * servidor vence o Premium, como o dourado/cinza venciam o azul).
 */
export const SEAL_CATALOG:Record<SealKind,{
  color:string; check:string; outline?:string;
  title:string; tag:string|null; body:string}> = {
  empresa:{ color:'#E2B719', check:'#FFFFFF',
    title:'Dourado · empresas', tag:'Empresa verificada',
    body:'Empresas e contas oficiais da Scorp verificadas.' },
  politico:{ color:'#FFFFFF', check:'#0F1419', outline:'#0F1419',
    title:'Branco · políticos', tag:'Político',
    body:'Políticos verificados pela equipe da Scorp.' },
  premium:{ color:'#1D9BF0', check:'#FFFFFF',
    title:'Azul · Premium', tag:null,
    body:'Conta com Premium ativo. É o selo que o Premium ativa na sua conta.' },
};
export const SEAL_ORDER:SealKind[]=['premium','empresa','politico'];
export const TEAM_EMPRESA=['s','oscix','empresas']; // oficiais da Scorp = empresa (dourado); @scorp apagado, virou @s
export const sealKind=(user?:User|null):SealKind|null=>{
  if(!user) return null;
  const u=(user.username??'').replace(/^@/,'').toLowerCase();
  if(TEAM_EMPRESA.includes(u)||user.verified==='empresa') return 'empresa';
  if(u==='italoo'||user.verified==='politico') return 'politico';
  if(!user.verifiedHidden&&(user.verified==='premium'||user.verified===true||user.premium)) return 'premium';
  return null; };
export const sealTag=(user?:User|null):string|null=>{
  const k=sealKind(user);
  return k?SEAL_CATALOG[k].tag:null; };
/** Sala/canal oficial (empresa): gold/empresa do servidor, @s ou o
 * canal @scorp_atualizacoes (preservado). */
export const isEmpresaRoom=(room?:{verified?:string;handle?:string}|null):boolean=>
  !!room&&(room.verified==='gold'||room.verified==='empresa'||
    room.handle==='s'||room.handle==='scorp_atualizacoes');
export function Avatar({user,size=40,onPress}:{user?:User|null;size?:number;onPress?:()=>void}){
  const {theme}=useTheme(); const [failedUrl,setFailedUrl]=useState<string|null>(null);
  const bluePlaceholder=/a46422e8b30d92c6b236|82024f1e2525f57d7095|72d647d6a32c68978716/.test(user?.avatarUrl??'');
  const failed=bluePlaceholder||(!!user?.avatarUrl&&failedUrl===user.avatarUrl);
  // empresa (dourado): levemente quadrado bordas arredondadas (24%); demais bolota redonda
  const rad=sealKind(user)==='empresa'?size*0.24:size/2;
  const initial=(user?.name||user?.username||'S').trim().charAt(0).toUpperCase()||'S';
  const uname=(user?.username??'').replace(/^@/,'').toLowerCase();
  const official=TEAM_EMPRESA.includes(uname);
  // Avatar que e a LOGO (asset) ou @s sem foto utilizavel: logo branca
  // sobre preto nos dois temas (marca), nunca imagem quebrada/invisivel.
  const logoAvatar=/(^|\/)assets\/(logo|scorpe_avatar)\.(svg|png)/i.test(user?.avatarUrl??'')||
    (uname==='s'&&(!user?.avatarUrl||failed||/default_avatar/i.test(user?.avatarUrl??'')));
  const inner=logoAvatar
    ? <View style={{width:size,height:size,borderRadius:rad,backgroundColor:'#111214',alignItems:'center',justifyContent:'center'}}>
        <Logo size={size*0.62} color="#FFFFFF"/></View>
    : user?.avatarUrl&&!failed
    ? <Image source={{uri:user.avatarUrl}} onError={()=>setFailedUrl(user.avatarUrl??null)} style={{width:size,height:size,borderRadius:rad,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
    : <View style={{width:size,height:size,borderRadius:rad,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
        {official?<Logo size={size*0.58}/>
          :<Text style={{color:theme.text,fontWeight:'700',fontSize:Math.max(11,size*0.42),lineHeight:size*0.5}}>{initial}</Text>}</View>;
  return onPress?<Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" style={({pressed})=>({opacity:pressed?0.75:1})}>{inner}</Pressable>:inner;
}
/** Selo verificado desenhado: medalha preenchida com check (igual ao
 * site). Só recebe `kind` — cor/check/contorno vêm do SEAL_CATALOG. */
export function SealIcon({kind,size=16}:{kind:SealKind;size?:number}){
  const s=SEAL_CATALOG[kind];
  return <Svg width={size} height={size} viewBox="0 0 24 24"
    accessibilityLabel={`Verificado · ${s.title}`}>
    <Path fill={s.color} stroke={s.outline} strokeWidth={s.outline?1.1:0}
      d="M12 1.7l2.5 2 3.1-.5 1.1 3 3 1.1-.5 3.1 2 2.5-2 2.5.5 3.1-3 1.1-1.1 3-3.1-.5-2.5 2-2.5-2-3.1.5-1.1-3-3-1.1.5-3.1-2-2.5 2-2.5-.5-3.1 3-1.1 1.1-3 3.1.5z"/>
    <Path fill="none" stroke={s.check} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" d="m8.6 12.4 2.3 2.3 4.5-4.9"/>
  </Svg>;
}
/**
 * Selo da conta: UM modelo só em todo o app (mesmo desenho, tamanho 16),
 * sempre ao lado do nome, na mesma linha, cor do SEAL_CATALOG:
 * dourado empresas, branco políticos, azul Premium. Nunca dois selos.
 * Humano real não tem selo (azul é do Premium): fica a tag de texto
 * no perfil.
 */
export function Seals({user,size=16}:{user:User;size?:number}){
  if(!user) return null;
  const kind=sealKind(user);
  // alinhado com o nome: sobe 1px (sem isso fica baixo na linha)
  return kind?<View style={{transform:[{translateY:-1}]}}><SealIcon size={size} kind={kind}/></View>:null;
}
/** Micro-interação estilo Meta: encolhe de leve ao tocar (só transform/opacity). */
export function PressableScale({onPress,children,style,disabled,accessibilityLabel}:
  {onPress?:()=>void;children:React.ReactNode;style?:any;disabled?:boolean;accessibilityLabel?:string}){
  const s=useSharedValue(1);
  const anim=useAnimatedStyle(()=>({transform:[{scale:s.value}]}));
  // Animação de toque nunca pode derrubar o toque: se o worklet falhar,
  // o botão continua funcionando sem o encolhimento.
  const pressIn=()=>{ try{
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated é mutável por design
    s.value=withTiming(0.96,{duration:90}); }catch{} };
  const pressOut=()=>{ try{
    // eslint-disable-next-line react-hooks/immutability -- shared value do reanimated é mutável por design
    s.value=withSpring(1,{damping:18,stiffness:320}); }catch{} };
  return <Animated.View style={anim}><Pressable onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel}
    accessibilityRole="button" accessibilityState={{disabled:!!disabled}} hitSlop={8}
    onPressIn={pressIn} onPressOut={pressOut}
    style={({pressed})=>[style,{opacity:disabled?0.45:pressed?0.82:1}]}>{children}</Pressable></Animated.View>;
}
/**
 * Liquid Glass (opt-in, desativado por padrão): vidro translúcido leve,
 * sem contorno. Desligado, é só a superfície normal do design do site.
 * Android: SEM BlurView nativo (expo-blur) — no aparelho o blur nativo
 * derrubava o app ao montar/tocar botões de vidro; aqui é só uma View
 * translúcida (vidro transparente leve, sem contorno). iOS mantém o
 * BlurView, que lá é estável.
 */
export function GlassSurface({children,style,corner=999,fallbackBg}:
  {children?:React.ReactNode;style?:any;corner?:number;fallbackBg?:string}){
  const {theme,liquidGlass}=useTheme();
  if(!liquidGlass) return <View style={[{backgroundColor:fallbackBg??theme.button,borderRadius:corner},style]}>{children}</View>;
  const glassBg=theme.name==='preto'?'rgba(30,32,36,0.94)':theme.dark?'rgba(47,51,58,0.94)':'rgba(255,255,255,0.95)';
  if(Platform.OS!=='ios') return <View
    style={[{borderRadius:corner,overflow:'hidden',backgroundColor:glassBg},style]}>{children}</View>;
  return <BlurView intensity={theme.dark?42:55} tint={theme.dark?'dark':'light'}
    style={[{borderRadius:corner,overflow:'hidden',backgroundColor:glassBg,
      shadowColor:'#000',shadowOpacity:0.16,shadowRadius:12,shadowOffset:{width:0,height:6}},style]}>
    {children}</BlurView>;
}
/** Superfície de vidro das folhas/modais e pílulas flutuantes: iOS com
 * BlurView leve; Android SEM BlurView nativo (derrubava o app) — só a
 * View translúcida na cor do tema que quem chama passa no style, sem
 * contorno. Mesmo padrão do GlassSurface acima. */
export function GlassSheetSurface({children,style}:
  {children?:React.ReactNode;style?:any;intensity?:number}){
  // Sem BlurView em nenhuma plataforma: o blur desenhava linha branca
  // ao redor da folha (reclamação 29/12) e derrubava o Android.
  // Superfície opaca na cor do tema, sem contorno/sombra/borda.
  return <View style={[{borderWidth:0,elevation:0,shadowOpacity:0},style]}>{children}</View>;
}
export function GrayButton({label,onPress,primary}:{label:string;onPress:()=>void;primary?:boolean}){
  const {theme,liquidGlass}=useTheme();
  if(liquidGlass&&!primary) return <PressableScale onPress={onPress}>
    <GlassSurface style={{paddingVertical:14,paddingHorizontal:24,alignItems:'center',minHeight:50,justifyContent:'center'}}>
      <Text style={{color:theme.text,fontWeight:'600',fontSize:15}}>{label}</Text></GlassSurface></PressableScale>;
  return <PressableScale onPress={onPress} style={{backgroundColor:primary?theme.publish:theme.surfaceMuted,borderRadius:radius.pill,paddingVertical:14,paddingHorizontal:24,alignItems:'center',minHeight:50,justifyContent:'center'}}>
    <Text style={{color:primary?theme.publishText:theme.text,fontWeight:'600',fontSize:15}}>{label}</Text></PressableScale>;
}
export function EmptyState({title,body,icon}:{title:string;body?:string;icon?:React.ReactNode}){
  const {theme}=useTheme();
  return <View style={{paddingHorizontal:spacing.xxl,paddingVertical:32,alignItems:'center',gap:12}}>
    {icon??<Logo size={36}/>}<Text style={{color:theme.text,fontWeight:'700',fontSize:20,textAlign:'center'}}>{title}</Text>
    {body?<Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>{body}</Text>:null}</View>;
}
export function ErrorState({message,onRetry}:{message:string;onRetry:()=>void}){
  const {theme}=useTheme();
  return <View style={{padding:spacing.xl,alignItems:'center',gap:12}}>
    <Text style={{color:theme.text,fontWeight:'700',fontSize:17,textAlign:'center'}}>Não deu para carregar</Text>
    <Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>{message}</Text>
    <Pressable onPress={onRetry} style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.surfaceMuted,borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
      <RotateCcw size={16} color={theme.text}/><Text style={{color:theme.text,fontWeight:'600'}}>Tentar de novo</Text></Pressable>
  </View>;
}
/** Bloco do skeleton com brilho deslizando (shimmer) só dentro dele. */
function SkeletonBlock({style,delay=0}:{style:any;delay?:number}){
  const {theme}=useTheme();
  const [w,setW]=useState(0);
  const x=useSharedValue(0);
  useEffect(()=>{ try{
    x.value=0;
    x.value=withDelay(delay,withRepeat(
      withTiming(1,{duration:1150,easing:Easing.inOut(Easing.ease)}),-1,false));
  }catch{} },[x,delay]);
  const shine=useAnimatedStyle(()=>({
    transform:[{translateX:-w*0.7+x.value*(w*1.7)},{skewX:'-18deg'}],
  }));
  return <View onLayout={e=>setW(e.nativeEvent.layout.width)}
    style={[{backgroundColor:theme.skeleton,overflow:'hidden'},style]}>
    {w>0?<Animated.View style={[{position:'absolute',top:0,bottom:0,left:0,width:w*0.55,
      backgroundColor:theme.dark?'rgba(255,255,255,0.13)':'rgba(255,255,255,0.65)'},shine]}/>:null}
  </View>;
}
export function SkeletonPosts({count=3}:{count?:number}){
  return <View>{Array.from({length:count}).map((_,i)=>(
    <View key={i} style={{flexDirection:'row',gap:12,padding:spacing.lg}}>
      <SkeletonBlock delay={i*140} style={{width:40,height:40,borderRadius:20}}/>
      <View style={{flex:1,gap:8}}>
        <SkeletonBlock delay={i*140+60} style={{height:13,width:'55%',borderRadius:7}}/>
        <SkeletonBlock delay={i*140+120} style={{height:13,width:'92%',borderRadius:7}}/>
        <SkeletonBlock delay={i*140+180} style={{height:13,width:'70%',borderRadius:7}}/>
        {i===1?<SkeletonBlock delay={i*140+240} style={{height:190,borderRadius:radius.md}}/>:null}
      </View></View>))}</View>;
}
/**
 * Modal/sheet igual ao site atual (regras 28/12): folha na cor do tema
 * (Cinza escuro/Preto/Branco — theme.modal), arredondada e descolada de
 * baixo com margem, fundo com desfoque leve e escuro (Italo 29/12), subindo de
 * baixo, rolagem quando o conteúdo é alto, fecha ao tocar fora ou no
 * voltar do Android. Um modal por vez: quem chama usa estado único.
 */
/** Modal só existe na árvore enquanto aberto (+250ms do fade de fechar).
 * Dezenas de Modal montados invisíveis (um por post da lista) pesam e,
 * no Android, janela fantasma de modal fechado come toque da tela. */
/** Fundo do modal: desfoque LEVE e ESCURO (Italo 29/12 23:33).
 * iOS: BlurView leve tint dark atras do veu preto theme.overlay.
 * Android: SEM BlurView nativo (derrubava o app) — so o veu escuro. */
export function ModalBackdrop(){
  if(Platform.OS!=='ios') return null;
  return <BlurView intensity={18} tint="dark" pointerEvents="none"
    style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>;
}
export function useModalMounted(visible:boolean){
  const [mounted,setMounted]=useState(visible);
  useEffect(()=>{
    // eslint-disable-next-line react-hooks/set-state-in-effect -- montar modal ao abrir
    if(visible){ setMounted(true); return; }
    const t=setTimeout(()=>setMounted(false),250);
    return ()=>clearTimeout(t);
  },[visible]);
  return mounted||visible;
}
export function Sheet({visible,onClose,children}:{visible:boolean;onClose:()=>void;children:React.ReactNode}){
  const {theme}=useTheme(); const insets=useSafeAreaInsets();
  const mounted=useModalMounted(visible);
  const y=useSharedValue(240);
  useEffect(()=>{ if(visible){ try{ y.value=240; y.value=withSpring(0,{damping:30,stiffness:340,mass:0.85}); setTimeout(()=>{try{y.value=0;}catch{}},220); }
    catch{ try{ y.value=0; }catch{} } } },[visible,y]);
  const anim=useAnimatedStyle(()=>({transform:[{translateY:y.value}]}));
  if(!mounted) return null;
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} keyboardVerticalOffset={0} style={{flex:1,justifyContent:'flex-end'}}>
      <ModalBackdrop/><Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:theme.overlay}}
        onPress={onClose} accessibilityLabel="Fechar"/>
      <Animated.View style={[{maxHeight:'82%',zIndex:999,elevation:0,shadowOpacity:0,borderWidth:0,paddingTop:16,marginHorizontal:8,
        marginBottom:insets.bottom+8,borderRadius:24,overflow:'hidden',
        backgroundColor:theme.modal},anim]}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={{paddingHorizontal:spacing.lg,paddingBottom:spacing.lg}}>
          {children}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView></Modal>;
}
/** Tela cheia (DM, ordem do Ítalo 02/01): pressionar abre PÁGINA
 * inteira, sem modal/folha flutuando e sem animação geleia. */
export function FullScreenSheet({visible,onClose,title,children}:
  {visible:boolean;onClose:()=>void;title?:string;children:React.ReactNode}){
  const {theme}=useTheme(); const insets=useSafeAreaInsets();
  if(!visible) return null;
  return <Modal visible={visible} transparent={false} animationType="none"
    presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
    <View style={{flex:1,backgroundColor:theme.bg,paddingTop:insets.top}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:12,height:54,
        paddingHorizontal:spacing.lg}}>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button"
          accessibilityLabel="Fechar"
          style={({pressed})=>({width:38,height:38,borderRadius:999,
            backgroundColor:theme.surfaceMuted,alignItems:'center',
            justifyContent:'center',opacity:pressed?0.65:1})}>
          <X size={20} color={theme.text}/></Pressable>
        {title?<Text numberOfLines={1} style={{flex:1,color:theme.text,
          fontWeight:'800',fontSize:17}}>{title}</Text>:null}
      </View>
      <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'}
        style={{flex:1}}>
        <ScrollView keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{paddingHorizontal:spacing.lg,
            paddingBottom:insets.bottom+24,paddingTop:8}}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View></Modal>;
}
/** Confirmação centrada (vídeo 0:42): ~85% largura, raio 24, cinza
 * #16181C sem borda/linha branca; destrutivo vermelho pill h48,
 * cancelar outline h48. Vermelho só destrutivo (deixar de seguir). */
export function ConfirmSheet({visible,title,body,confirmLabel,danger,onConfirm,onClose,busy}:
  {visible:boolean;title:string;body?:string;confirmLabel:string;danger?:boolean;
   onConfirm:()=>void;onClose:()=>void;busy?:boolean}){
  const {theme}=useTheme(); const mounted=useModalMounted(visible);
  const scale=useSharedValue(0.95);
  useEffect(()=>{ if(visible){ try{ scale.value=0.95;
    scale.value=withTiming(1,{duration:160}); }catch{} } },[visible,scale]);
  const anim=useAnimatedStyle(()=>({transform:[{scale:scale.value}]}));
  if(!mounted) return null;
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:24}}>
      <ModalBackdrop/><Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:theme.overlay}}
        onPress={onClose} accessibilityLabel="Fechar"/>
      <Animated.View style={[{width:'100%',maxWidth:340,backgroundColor:theme.modal,borderRadius:24,
        borderWidth:0,elevation:0,shadowOpacity:0,padding:20,gap:12},anim]}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:20,lineHeight:25}}>{title}</Text>
        {body?<Text style={{color:theme.muted,fontSize:15,lineHeight:20}}>{body}</Text>:null}
        <Pressable onPress={onConfirm} disabled={busy} accessibilityRole="button" accessibilityLabel={confirmLabel}
          style={({pressed})=>({backgroundColor:danger?'#F4212E':theme.publish,borderRadius:radius.pill,
            height:48,alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
          <Text style={{color:danger?'#fff':theme.publishText,fontWeight:'700',fontSize:15}}>{confirmLabel}</Text>
        </Pressable>
        <Pressable onPress={onClose} disabled={busy} accessibilityRole="button" accessibilityLabel="Cancelar"
          style={({pressed})=>({backgroundColor:'transparent',borderWidth:1,
            borderColor:theme.dark?'#536471':theme.border,borderRadius:radius.pill,height:48,
            alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
          <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>Cancelar</Text>
        </Pressable>
      </Animated.View>
    </View></Modal>;
}
/** Dropdown cinza sem linha branca (spec): nasce scale/fade, raio 16,
 * padding 6-8, item h44, ícone 18 + texto 15, check à direita. */
export function Dropdown({visible,onClose,items,anchor='bottom'}:
  {visible:boolean;onClose:()=>void;anchor?:'bottom'|'top';
   items:{label:string;sub?:string;icon?:React.ReactNode;selected?:boolean;danger?:boolean;onPress:()=>void}[]}){
  const {theme}=useTheme(); const insets=useSafeAreaInsets();
  const mounted=useModalMounted(visible);
  const scale=useSharedValue(0.95); const op=useSharedValue(0);
  useEffect(()=>{ if(visible){ try{ scale.value=0.95; op.value=0;
    scale.value=withTiming(1,{duration:150}); op.value=withTiming(1,{duration:150}); }catch{} } },
    [visible,scale,op]);
  const anim=useAnimatedStyle(()=>({opacity:op.value,transform:[{scale:scale.value}]}));
  if(!mounted) return null;
  return <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
    <Pressable style={{flex:1,backgroundColor:'transparent'}} onPress={onClose} accessibilityLabel="Fechar menu">
      <Animated.View style={[{position:'absolute',
        ...(anchor==='top'
          ?{right:12,top:insets.top+54,width:292,maxWidth:'86%'}
          :{left:16,right:16,bottom:insets.bottom+76}),
        backgroundColor:theme.modal,borderRadius:16,borderWidth:0,elevation:0,shadowOpacity:0,
        padding:6},anim]}>
        {items.map(it=><Pressable key={it.label} accessibilityRole="menuitem" accessibilityLabel={it.label}
          accessibilityState={{selected:!!it.selected}}
          onPress={()=>{ onClose(); it.onPress(); }}
          style={({pressed})=>({minHeight:44,flexDirection:'row',alignItems:'center',gap:12,
            paddingHorizontal:10,paddingVertical:it.sub?8:0,borderRadius:10,
            backgroundColor:pressed?theme.surfaceMuted:'transparent'})}>
          {it.icon}
          <View style={{flex:1,minWidth:0,gap:1}}>
            <Text numberOfLines={1} style={{color:it.danger?'#F4212E':theme.text,
              fontSize:15,fontWeight:it.selected?'700':'500'}}>{it.label}</Text>
            {it.sub?<Text numberOfLines={2} style={{color:theme.muted,fontSize:13,lineHeight:17}}>{it.sub}</Text>:null}
          </View>
          {it.selected?<Check size={18} color={theme.muted}/>:null}
        </Pressable>)}
      </Animated.View>
    </Pressable></Modal>;
}
export const styles=StyleSheet.create({ row:{flexDirection:'row',alignItems:'center'} });

/** Folha do selo: "Conta verificada", tipo do selo, desde quando
 * (só com data real do servidor) e upgrade Premium p/ quem não é. */
export function SealSheet({user,visible,onClose,onUpgrade}:
  {user:User|null;visible:boolean;onClose:()=>void;onUpgrade?:()=>void}){
  const {theme}=useTheme();
  const kind=sealKind(user);
  const since=user?.verifiedSince?new Date(user.verifiedSince):null;
  const sinceText=since&&!Number.isNaN(since.getTime())
    ?since.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}):null;
  return <Sheet visible={visible&&!!kind} onClose={onClose}>
    {kind&&user?<View style={{alignItems:'center',gap:10,paddingTop:8}}>
      <SealIcon kind={kind} size={54}/>
      <Text style={{color:theme.text,fontWeight:'800',fontSize:20}}>Conta verificada</Text>
      <Text style={{color:theme.muted,fontWeight:'700',fontSize:14}}>{SEAL_CATALOG[kind].title}</Text>
      <Text style={{color:theme.muted,textAlign:'center',lineHeight:20,paddingHorizontal:12}}>
        @{user.username} · {SEAL_CATALOG[kind].body}</Text>
      {sinceText?<Text style={{color:theme.muted,fontSize:14}}>Verificada desde {sinceText}</Text>:null}
      {onUpgrade?<Pressable onPress={onUpgrade} accessibilityRole="button" accessibilityLabel="Assinar o Premium"
        style={{alignSelf:'stretch',backgroundColor:theme.publish,borderRadius:radius.pill,height:52,
          alignItems:'center',justifyContent:'center',marginTop:6}}>
        <Text style={{color:theme.publishText,fontWeight:'800',fontSize:15}}>Assinar o Premium</Text>
      </Pressable>:null}
    </View>:null}
  </Sheet>;
}
