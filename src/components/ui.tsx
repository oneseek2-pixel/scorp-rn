import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleUserRound, RotateCcw } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, withRepeat, withSequence, withSpring } from 'react-native-reanimated';
import { radius, spacing, useTheme } from '@/theme';
import type { User } from '@/api/types';

/** Logo oficial "S" geométrico (favicon.svg do APK original, viewBox 340x440, fill #fff1e7). */
export function Logo({size=30}:{size?:number}){
  const {theme}=useTheme();
  return <Svg width={size*0.773} height={size} viewBox="0 0 340 440" accessibilityLabel="Scørp">
    <Path fill={theme.logo} stroke={theme.bg} strokeWidth={7} strokeLinejoin="bevel"
      d="M 170 12 L 265 108 L 269 177 L 174 183 L 287 250 L 298 319 L 184 428 L 49 322 L 55 258 L 174 257 L 53 184 L 55 113 Z"/>
    <Path fill="none" stroke={theme.bg} strokeWidth={9} strokeLinecap="square"
      d="M 174 82 L 174 183 L 269 177"/>
    <Path fill="none" stroke={theme.bg} strokeWidth={9} strokeLinecap="square" d="M 181 257 L 181 328"/>
  </Svg>;
}
export function Avatar({user,size=42,onPress}:{user?:User|null;size?:number;onPress?:()=>void}){
  const {theme}=useTheme(); const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[user?.avatarUrl]);
  const inner=user?.avatarUrl&&!failed
    ? <Image source={{uri:user.avatarUrl}} onError={()=>setFailed(true)} style={{width:size,height:size,borderRadius:size/2,backgroundColor:theme.surfaceMuted}} contentFit="cover"/>
    : <View style={{width:size,height:size,borderRadius:size/2,backgroundColor:theme.surfaceMuted,alignItems:'center',justifyContent:'center'}}>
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
/** Verificado (azul/dourado/cinza) + selo roxo simples de humano real. */
export function Seals({user,size=16}:{user:User;size?:number}){
  const {theme}=useTheme();
  if(!user.verified&&!user.humanReal) return null;
  return <View style={{flexDirection:'row',gap:3,alignItems:'center'}}>
    {user.verified?<SealIcon size={size} color={user.verified==='gold'?'#E2B719':user.verified==='gray'?'#829AAB':theme.verifiedBlue}/>:null}
    {user.humanReal?<SealIcon size={size} color={theme.human}/>:null}
  </View>;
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
      shadowColor:'#000',shadowOpacity:0.25,shadowRadius:14,shadowOffset:{width:0,height:6},elevation:6},style]}>
    {children}</BlurView>;
}
export function GrayButton({label,onPress,primary}:{label:string;onPress:()=>void;primary?:boolean}){
  const {theme,liquidGlass}=useTheme();
  if(liquidGlass&&!primary) return <PressableScale onPress={onPress}>
    <GlassSurface style={{paddingVertical:11,paddingHorizontal:20,alignItems:'center'}}>
      <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{label}</Text></GlassSurface></PressableScale>;
  return <PressableScale onPress={onPress} style={{backgroundColor:primary?theme.text:theme.button,borderRadius:radius.pill,paddingVertical:11,paddingHorizontal:20,alignItems:'center'}}>
    <Text style={{color:primary?theme.bg:theme.buttonText,fontWeight:'700',fontSize:15}}>{label}</Text></PressableScale>;
}
export function EmptyState({title,body,icon}:{title:string;body?:string;icon?:React.ReactNode}){
  const {theme}=useTheme();
  return <View style={{paddingHorizontal:spacing.xxl,paddingVertical:36,alignItems:'center',gap:10}}>
    {icon??<Logo size={36}/>}<Text style={{color:theme.text,fontWeight:'800',fontSize:20,textAlign:'center'}}>{title}</Text>
    {body?<Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>{body}</Text>:null}</View>;
}
export function ErrorState({message,onRetry}:{message:string;onRetry:()=>void}){
  const {theme}=useTheme();
  return <View style={{padding:spacing.xl,alignItems:'center',gap:12}}>
    <Text style={{color:theme.text,fontWeight:'800',fontSize:17,textAlign:'center'}}>Não deu para carregar</Text>
    <Text style={{color:theme.muted,textAlign:'center',lineHeight:20}}>{message}</Text>
    <Pressable onPress={onRetry} style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:theme.button,borderRadius:radius.pill,paddingVertical:10,paddingHorizontal:18}}>
      <RotateCcw size={16} color={theme.buttonText}/><Text style={{color:theme.buttonText,fontWeight:'700'}}>Tentar de novo</Text></Pressable>
  </View>;
}
export function SkeletonPosts({count=3}:{count?:number}){
  const {theme}=useTheme(); const o=useSharedValue(0.45);
  useEffect(()=>{o.value=withRepeat(withSequence(withTiming(0.9,{duration:650}),withTiming(0.45,{duration:650})),-1);},[o]);
  const anim=useAnimatedStyle(()=>({opacity:o.value}));
  return <Animated.View style={anim}>{Array.from({length:count}).map((_,i)=>(
    <View key={i} style={{flexDirection:'row',gap:12,padding:spacing.lg,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.border}}>
      <View style={{width:48,height:48,borderRadius:24,backgroundColor:theme.skeleton}}/>
      <View style={{flex:1,gap:9}}>
        <View style={{height:13,width:'55%',borderRadius:7,backgroundColor:theme.skeleton}}/>
        <View style={{height:13,width:'92%',borderRadius:7,backgroundColor:theme.skeleton}}/>
        <View style={{height:13,width:'70%',borderRadius:7,backgroundColor:theme.skeleton}}/>
        {i===1?<View style={{height:190,borderRadius:radius.md,backgroundColor:theme.skeleton}}/>:null}
      </View></View>))}</Animated.View>;
}
/**
 * Modal/sheet igual ao site: cinza opaco (nunca transparente nem preto
 * igual ao fundo), arredondado 28px no topo, backdrop escurecido + blur,
 * subindo de baixo, com rolagem quando o conteúdo é alto (opções do post,
 * editar perfil) e fechando ao tocar fora ou no voltar do Android.
 */
export function Sheet({visible,onClose,children}:{visible:boolean;onClose:()=>void;children:React.ReactNode}){
  const {theme,liquidGlass}=useTheme(); const insets=useSafeAreaInsets();
  const y=useSharedValue(560);
  useEffect(()=>{ if(visible){ y.value=560; y.value=withSpring(0,{damping:26,stiffness:260,mass:0.9}); } },[visible,y]);
  const anim=useAnimatedStyle(()=>({transform:[{translateY:y.value}]}));
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} keyboardVerticalOffset={0} style={{flex:1,justifyContent:'flex-end'}}>
      <BlurView intensity={theme.dark?36:28} tint={theme.dark?'dark':'light'}
        style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
      <Pressable style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:theme.overlay}}
        onPress={onClose} accessibilityLabel="Fechar"/>
      <Animated.View style={[{maxHeight:'88%',paddingTop:10,
        ...(liquidGlass
          ? {marginHorizontal:10,marginBottom:insets.bottom+10,borderRadius:34,overflow:'hidden' as const,
             borderWidth:1,borderColor:theme.dark?'rgba(255,255,255,0.28)':'rgba(255,255,255,0.65)'}
          : {backgroundColor:theme.modal,borderTopLeftRadius:28,borderTopRightRadius:28})},anim]}>
        {liquidGlass?<BlurView intensity={theme.dark?48:60} tint={theme.dark?'dark':'light'}
          style={{position:'absolute',top:0,left:0,right:0,bottom:0,
            backgroundColor:theme.dark?'rgba(36,38,43,0.55)':'rgba(255,255,255,0.45)'}}/>:null}
        <View style={{alignSelf:'center',width:42,height:5,borderRadius:3,
          backgroundColor:theme.dark?'rgba(255,255,255,0.28)':'rgba(0,0,0,0.22)',marginBottom:8}}/>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={{paddingHorizontal:spacing.xl,paddingBottom:spacing.xl+insets.bottom}}>
          {children}
        </ScrollView>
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
      <Text style={{color:theme.text,fontWeight:'800',fontSize:19,lineHeight:25}}>{title}</Text>
      {body?<Text style={{color:theme.muted,lineHeight:20}}>{body}</Text>:null}
      <Pressable onPress={onConfirm} disabled={busy}
        style={({pressed})=>({backgroundColor:danger?theme.danger:theme.publish,borderRadius:radius.pill,
          height:50,alignItems:'center',justifyContent:'center',opacity:pressed||busy?0.7:1})}>
        <Text style={{color:danger?'#fff':theme.publishText,fontWeight:'800',fontSize:15}}>{confirmLabel}</Text>
      </Pressable>
      <Pressable onPress={onClose} disabled={busy}
        style={({pressed})=>({backgroundColor:theme.button,borderRadius:radius.pill,height:50,
          alignItems:'center',justifyContent:'center',opacity:pressed?0.7:1})}>
        <Text style={{color:theme.buttonText,fontWeight:'800',fontSize:15}}>Cancelar</Text>
      </Pressable>
    </View>
  </Sheet>;
}
export const styles=StyleSheet.create({ row:{flexDirection:'row',alignItems:'center'} });
