import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleUserRound, RotateCcw } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { radius, sheetColors, spacing, ThemeCtx, useTheme, type Theme } from '@/theme';
import type { User } from '@/api/types';

/** Logo oficial "S" geométrico (favicon.svg do APK original, viewBox 340x440, fill #fff1e7). */
export function Logo({size=30,color,cutColor}:{size?:number;color?:string;cutColor?:string}){
  const {theme}=useTheme(); const fill=color??theme.logo; const cut=cutColor??(color?'#101317':theme.bg);
  return <Svg width={size*0.773} height={size} viewBox="0 0 340 440" accessibilityLabel="Scorp">
    <Path fill={fill} stroke={cut} strokeWidth={7} strokeLinejoin="bevel"
      d="M 170 12 L 265 108 L 269 177 L 174 183 L 287 250 L 298 319 L 184 428 L 49 322 L 55 258 L 174 257 L 53 184 L 55 113 Z"/>
    <Path fill="none" stroke={cut} strokeWidth={9} strokeLinecap="square"
      d="M 174 82 L 174 183 L 269 177"/>
    <Path fill="none" stroke={cut} strokeWidth={9} strokeLinecap="square" d="M 181 257 L 181 328"/>
  </Svg>;
}
export const TEAM_GOLD=['scorp','scorpe','scorpsteps','oscix','muforce','italo','italoyy'];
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
export function Avatar({user,size=42,onPress}:{user?:User|null;size?:number;onPress?:()=>void}){
  const {theme}=useTheme(); const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[user?.avatarUrl]);
  // dourado: quadrado bordas arredondadas (28%); demais bolota redonda
  const rad=sealKind(user)==='gold'?size*0.28:size/2;
  const inner=user?.avatarUrl&&!failed
    ? <Image source={{uri:user.avatarUrl}} onError={()=>setFailed(true)} style={{width:size,height:size,borderRadius:rad,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
    : <View style={{width:size,height:size,borderRadius:rad,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
        <CircleUserRound size={size*0.72} color={theme.muted}/></View>;
  return onPress?<Pressable onPress={onPress} hitSlop={6}>{inner}</Pressable>:inner;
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
  return <Animated.View style={anim}><Pressable onPress={onPress} disabled={disabled} accessibilityLabel={accessibilityLabel}
    onPressIn={()=>{s.value=withTiming(0.96,{duration:90});}}
    onPressOut={()=>{s.value=withSpring(1,{damping:18,stiffness:320});}}
    style={style}>{children}</Pressable></Animated.View>;
}
/**
 * Liquid Glass (opt-in, desativado por padrão): vidro translúcido com blur,
 * brilho de borda e sombra suave, igual ao iOS novo. Desligado, é só a
 * superfície normal do design do site.
 */
export function GlassSurface({children,style,corner=999,fallbackBg}:
  {children?:React.ReactNode;style?:any;corner?:number;fallbackBg?:string}){
  const {theme,liquidGlass}=useTheme();
  if(!liquidGlass) return <View style={[{backgroundColor:fallbackBg??theme.button,borderRadius:corner},style]}>{children}</View>;
  return <BlurView intensity={theme.dark?42:55} tint={theme.dark?'dark':'light'}
    style={[{borderRadius:corner,overflow:'hidden',borderWidth:1,
      borderColor:theme.dark?'rgba(255,255,255,0.28)':'rgba(255,255,255,0.65)',
      backgroundColor:theme.dark?'rgba(255,255,255,0.10)':'rgba(255,255,255,0.35)',
      shadowColor:'#000',shadowOpacity:0.16,shadowRadius:12,shadowOffset:{width:0,height:6},elevation:6},style]}>
    {children}</BlurView>;
}
export function GrayButton({label,onPress,primary}:{label:string;onPress:()=>void;primary?:boolean}){
  const {theme,liquidGlass}=useTheme();
  if(liquidGlass&&!primary) return <PressableScale onPress={onPress}>
    <GlassSurface style={{paddingVertical:12,paddingHorizontal:24,alignItems:'center'}}>
      <Text style={{color:theme.text,fontWeight:'600',fontSize:15}}>{label}</Text></GlassSurface></PressableScale>;
  return <PressableScale onPress={onPress} style={{backgroundColor:primary?theme.text:theme.button,borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:24,alignItems:'center'}}>
    <Text style={{color:primary?theme.bg:theme.buttonText,fontWeight:'600',fontSize:15}}>{label}</Text></PressableScale>;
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
    <Pressable onPress={onRetry} style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.button,borderRadius:radius.pill,paddingVertical:12,paddingHorizontal:16}}>
      <RotateCcw size={16} color={theme.buttonText}/><Text style={{color:theme.buttonText,fontWeight:'600'}}>Tentar de novo</Text></Pressable>
  </View>;
}
/** Bloco do skeleton com brilho deslizando (shimmer) só dentro dele. */
function SkeletonBlock({style,delay=0}:{style:any;delay?:number}){
  const {theme}=useTheme();
  const [w,setW]=useState(0);
  const x=useSharedValue(0);
  useEffect(()=>{
    x.value=0;
    x.value=withDelay(delay,withRepeat(
      withTiming(1,{duration:1150,easing:Easing.inOut(Easing.ease)}),-1,false));
  },[x,delay]);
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
  const {theme}=useTheme();
  return <View>{Array.from({length:count}).map((_,i)=>(
    <View key={i} style={{flexDirection:'row',gap:12,padding:spacing.lg,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.border}}>
      <SkeletonBlock delay={i*140} style={{width:48,height:48,borderRadius:24}}/>
      <View style={{flex:1,gap:8}}>
        <SkeletonBlock delay={i*140+60} style={{height:13,width:'55%',borderRadius:7}}/>
        <SkeletonBlock delay={i*140+120} style={{height:13,width:'92%',borderRadius:7}}/>
        <SkeletonBlock delay={i*140+180} style={{height:13,width:'70%',borderRadius:7}}/>
        {i===1?<SkeletonBlock delay={i*140+240} style={{height:190,borderRadius:radius.md}}/>:null}
      </View></View>))}</View>;
}
/**
 * Dentro do sheet (cinza #2A2D31) o conteúdo é sempre claro, mesmo no
 * tema branco: quem usa Sheet escreve com theme.text/muted/button do tema
 * atual, então no tema claro as cores já calculadas são remapeadas para a
 * paleta do sheet e os componentes filhos recebem o tema do sheet via
 * contexto. Nos temas escuros nada muda (texto já é claro).
 */
function sheetStyle(style:any,theme:Theme):any{
  if(!style||typeof style!=='object') return style;
  if(Array.isArray(style)) return style.map(x=>sheetStyle(x,theme));
  const out={...style};
  const eq=(v:any,c:string)=>typeof v==='string'&&v.toLowerCase()===c.toLowerCase();
  const darkBg=eq(out.backgroundColor,theme.text)||eq(out.backgroundColor,theme.publish);
  if(eq(out.backgroundColor,theme.button)||eq(out.backgroundColor,theme.surfaceMuted)
    ||eq(out.backgroundColor,theme.input)||eq(out.backgroundColor,theme.skeleton))
    out.backgroundColor=sheetColors.button;
  else if(eq(out.backgroundColor,theme.surface)) out.backgroundColor=sheetColors.surface;
  else if(darkBg) out.backgroundColor=sheetColors.publish;
  else if(eq(out.backgroundColor,theme.bg)) out.backgroundColor=sheetColors.bg;
  if(darkBg&&(eq(out.color,theme.publishText)||eq(out.color,theme.bg)
    ||eq(out.color,'#fff')||eq(out.color,'#ffffff'))) out.color=sheetColors.publishText;
  else if(eq(out.color,theme.text)||eq(out.color,theme.buttonText)
    ||eq(out.color,'#000')||eq(out.color,'#000000')) out.color=sheetColors.text;
  else if(eq(out.color,theme.muted)) out.color=sheetColors.muted;
  else if(eq(out.color,theme.faint)) out.color=sheetColors.faint;
  for(const k of Object.keys(out)){
    if(k==='borderColor'||k.startsWith('border')&&k.endsWith('Color')){
      if(eq(out[k],theme.border)) out[k]=sheetColors.border;
    }
  }
  return out;
}
function sheetNode(node:React.ReactNode,theme:Theme):React.ReactNode{
  return React.Children.map(node,child=>{
    if(!React.isValidElement(child)) return child;
    const props:any={...(child.props as any)};
    if(props.style!==undefined)
      props.style=typeof props.style==='function'
        ?(st:any)=>sheetStyle(props.style(st),theme)
        :sheetStyle(props.style,theme);
    for(const k of ['color','fill','stroke']){
      if(typeof props[k]==='string'){
        const v=props[k].toLowerCase();
        if(v===theme.text.toLowerCase()||v===theme.buttonText.toLowerCase()
          ||v==='#000'||v==='#000000') props[k]=sheetColors.text;
        else if(v===theme.muted.toLowerCase()) props[k]=sheetColors.muted;
        else if(v===theme.faint.toLowerCase()) props[k]=sheetColors.faint;
      }
    }
    if(typeof props.placeholderTextColor==='string') props.placeholderTextColor=sheetColors.faint;
    if(props.children!==undefined) props.children=sheetNode(props.children,theme);
    return React.cloneElement(child,props);
  });
}
/**
 * Modal/sheet igual ao site: cinza opaco #2A2D31 independente do tema
 * (também sem Liquid Glass), arredondado (cantos 24) e descolado de baixo
 * com margem lateral/inferior, backdrop escurecido + blur, subindo de
 * baixo, rolagem quando o conteúdo é alto, fecha ao tocar fora ou no
 * voltar do Android.
 */
export function Sheet({visible,onClose,children}:{visible:boolean;onClose:()=>void;children:React.ReactNode}){
  const ctx=useTheme(); const {theme}=ctx; const insets=useSafeAreaInsets();
  const y=useSharedValue(560);
  useEffect(()=>{ if(visible){ y.value=560; y.value=withSpring(0,{damping:26,stiffness:260,mass:0.9}); } },[visible,y]);
  const anim=useAnimatedStyle(()=>({transform:[{translateY:y.value}]}));
  const content=theme.dark?children:sheetNode(children,theme);
  const inner=<ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={{paddingHorizontal:spacing.xl,paddingBottom:spacing.xl}}>
      {content}
    </ScrollView>;
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} keyboardVerticalOffset={0} style={{flex:1,justifyContent:'flex-end'}}>
      <BlurView intensity={theme.dark?36:28} tint={theme.dark?'dark':'light'}
        style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
      <Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:theme.overlay}}
        onPress={onClose} accessibilityLabel="Fechar"/>
      <Animated.View style={[{maxHeight:'88%',paddingTop:12,marginHorizontal:12,
        marginBottom:insets.bottom+12,borderRadius:24,overflow:'hidden',
        backgroundColor:theme.modal},anim]}>
        <View style={{alignSelf:'center',width:42,height:5,borderRadius:3,
          backgroundColor:'rgba(255,255,255,0.28)',marginBottom:8}}/>
        {theme.dark?inner
          :<ThemeCtx.Provider value={{...ctx,theme:{...theme,...sheetColors,dark:true,
              bg:sheetColors.bg,modal:sheetColors.bg}}}>{inner}</ThemeCtx.Provider>}
      </Animated.View>
    </KeyboardAvoidingView></Modal>;
}
/** Confirmação no mesmo sheet cinza do site (excluir, bloquear, encerrar…). */
export function ConfirmSheet({visible,title,body,confirmLabel,danger,onConfirm,onClose,busy}:
  {visible:boolean;title:string;body?:string;confirmLabel:string;danger?:boolean;
   onConfirm:()=>void;onClose:()=>void;busy?:boolean}){
  const {theme}=useTheme();
  return <Sheet visible={visible} onClose={onClose}>
    <View style={{gap:12}}>
      <Text style={{color:theme.text,fontWeight:'700',fontSize:19,lineHeight:25}}>{title}</Text>
      {body?<Text style={{color:theme.muted,lineHeight:20}}>{body}</Text>:null}
      <Pressable onPress={onConfirm} disabled={busy}
        style={({pressed})=>({backgroundColor:danger?theme.danger:theme.publish,borderRadius:radius.pill,
          height:50,alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
        <Text style={{color:danger?'#fff':theme.publishText,fontWeight:'600',fontSize:15}}>{confirmLabel}</Text>
      </Pressable>
      <Pressable onPress={onClose} disabled={busy}
        style={({pressed})=>({backgroundColor:theme.button,borderRadius:radius.pill,height:50,
          alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
        <Text style={{color:theme.buttonText,fontWeight:'600',fontSize:15}}>Cancelar</Text>
      </Pressable>
    </View>
  </Sheet>;
}
export const styles=StyleSheet.create({ row:{flexDirection:'row',alignItems:'center'} });
