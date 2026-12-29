import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, RotateCcw } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { radius, spacing, useTheme } from '@/theme';
import type { User } from '@/api/types';

/** Logo Scorp: escorpião minimalista azul original (desenho próprio, sem marca alheia). */
export function Logo({size=30,color}:{size?:number;color?:string;cutColor?:string}){
  const fill=color??'#1DA1F2';
  const s=(d:string,w:number)=><Path d={d} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"/>;
  return <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityLabel="Scorp">
    {s('M215 360 175 425 147 455M270 375 245 430 217 458M325 365 320 425 292 452',26)}
    {s('M360 315C445 300 470 205 420 130',46)}
    {s('M420 130C395 95 355 80 322 94',40)}
    {s('M165 300C115 285 85 255 78 215',34)}
    {s('M78 215C50 185 48 145 72 118',30)}
    {s('M78 215C105 190 112 155 100 125',28)}
    {s('M190 335C140 345 105 330 88 300',30)}
    {s('M88 300C60 285 45 255 55 228',26)}
    {s('M88 300C112 282 120 255 112 232',24)}
    <Path fill={fill} transform="rotate(-14 260 320)" d="M130 320a130 65 0 1 0 260 0a130 65 0 1 0-260 0"/>
    <Path fill={fill} d="M292 118C310 78 338 62 362 78C372 104 356 132 330 138C312 140 298 132 292 118Z"/>
    <Path fill={fill} d="M301 108a27 27 0 1 0 54 0a27 27 0 1 0-54 0"/>
  </Svg>;
}
export const TEAM_GOLD=['scorp','oscix']; // dourado SO time/empresa oficial; conta comum nunca
export const sealKind=(user?:User|null):'gold'|'gray'|'blue'|null=>{
  if(!user) return null;
  const u=(user.username??'').replace(/^@/,'').toLowerCase();
  if(TEAM_GOLD.includes(u)) return 'gold';
  if(u==='italoo'||user.verified==='gray') return 'gray';
  if(user.verified==='blue'||user.verified===true||user.premium) return 'blue';
  return null; };
export const sealTag=(user?:User|null):string|null=>{
  const k=sealKind(user);
  if(k==='gold') return 'Empresa verificada';
  if(k==='gray') return 'Organização';
  return null; };
export function Avatar({user,size=40,onPress}:{user?:User|null;size?:number;onPress?:()=>void}){
  const {theme}=useTheme(); const [failedUrl,setFailedUrl]=useState<string|null>(null);
  const bluePlaceholder=/a46422e8b30d92c6b236|82024f1e2525f57d7095|72d647d6a32c68978716/.test(user?.avatarUrl??'');
  const failed=bluePlaceholder||(!!user?.avatarUrl&&failedUrl===user.avatarUrl);
  // dourado: quadrado bordas arredondadas (28%); demais bolota redonda
  const rad=sealKind(user)==='gold'?size*0.28:size/2;
  const initial=(user?.name||user?.username||'S').trim().charAt(0).toUpperCase()||'S';
  const official=['scorp','oscix'].includes((user?.username??'').replace(/^@/,'').toLowerCase());
  const inner=user?.avatarUrl&&!failed
    ? <Image source={{uri:user.avatarUrl}} onError={()=>setFailedUrl(user.avatarUrl??null)} style={{width:size,height:size,borderRadius:rad,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
    : <View style={{width:size,height:size,borderRadius:rad,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
        {official?<Logo size={size*0.58}/>
          :<Text style={{color:theme.text,fontWeight:'700',fontSize:Math.max(11,size*0.42),lineHeight:size*0.5}}>{initial}</Text>}</View>;
  return onPress?<Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" style={({pressed})=>({opacity:pressed?0.75:1})}>{inner}</Pressable>:inner;
}
/** Selo verificado desenhado: medalha preenchida com check vazado (igual ao site). */
export function SealIcon({color,size=16}:{color:string;size?:number}){
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Verificado">
    <Path fill={color} d="M12 1.7l2.5 2 3.1-.5 1.1 3 3 1.1-.5 3.1 2 2.5-2 2.5.5 3.1-3 1.1-1.1 3-3.1-.5-2.5 2-2.5-2-3.1.5-1.1-3-3-1.1.5-3.1-2-2.5 2-2.5-.5-3.1 3-1.1 1.1-3 3.1.5z"/>
    <Path fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" d="m8.6 12.4 2.3 2.3 4.5-4.9"/>
  </Svg>;
}
/**
 * Selo: UM modelo só em todo o app (mesmo desenho, mesmo tamanho 16),
 * sempre ao lado do nome, na mesma linha. Cor por conta:
 * dourado SÓ @scorp e @oscix; azul nas demais verificadas (gold vindo do
 * servidor em outra conta vira azul); cinza só se o dado vier gray
 * (governo/organização). Nunca dois selos: o de verificação vence o roxo
 * de humano real, que só aparece sozinho.
 */
export function Seals({user}:{user:User;size?:number}){
  const {theme}=useTheme();
  if(!user) return null;
  const kind=sealKind(user);
  if(kind==='gold') return <SealIcon size={16} color="#E2B719"/>;
  if(kind==='gray') return <SealIcon size={16} color="#829AAB"/>;
  if(kind==='blue') return <SealIcon size={16} color={theme.verifiedBlue}/>;
  if(user.humanReal) return <SealIcon size={16} color={theme.human}/>;
  return null;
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
  const glassBg=theme.name==='preto'?'rgba(20,21,24,0.94)':theme.dark?'rgba(47,51,58,0.94)':'rgba(255,255,255,0.95)';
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
 * baixo com margem, fundo só escurecido de leve SEM blur, subindo de
 * baixo, rolagem quando o conteúdo é alto, fecha ao tocar fora ou no
 * voltar do Android. Um modal por vez: quem chama usa estado único.
 */
/** Modal só existe na árvore enquanto aberto (+250ms do fade de fechar).
 * Dezenas de Modal montados invisíveis (um por post da lista) pesam e,
 * no Android, janela fantasma de modal fechado come toque da tela. */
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
      <Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:theme.overlay}}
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
      <Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:theme.overlay}}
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
export function Dropdown({visible,onClose,items}:
  {visible:boolean;onClose:()=>void;
   items:{label:string;icon?:React.ReactNode;selected?:boolean;danger?:boolean;onPress:()=>void}[]}){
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
      <Animated.View style={[{position:'absolute',left:16,right:16,bottom:insets.bottom+76,
        backgroundColor:theme.modal,borderRadius:16,borderWidth:0,elevation:0,shadowOpacity:0,
        padding:6},anim]}>
        {items.map(it=><Pressable key={it.label} accessibilityRole="menuitem" accessibilityLabel={it.label}
          accessibilityState={{selected:!!it.selected}}
          onPress={()=>{ onClose(); it.onPress(); }}
          style={({pressed})=>({height:44,flexDirection:'row',alignItems:'center',gap:12,
            paddingHorizontal:10,borderRadius:10,
            backgroundColor:pressed?theme.surfaceMuted:'transparent'})}>
          {it.icon}
          <Text numberOfLines={1} style={{flex:1,color:it.danger?'#F4212E':theme.text,
            fontSize:15,fontWeight:it.selected?'700':'500'}}>{it.label}</Text>
          {it.selected?<Check size={18} color={theme.muted}/>:null}
        </Pressable>)}
      </Animated.View>
    </Pressable></Modal>;
}
export const styles=StyleSheet.create({ row:{flexDirection:'row',alignItems:'center'} });
