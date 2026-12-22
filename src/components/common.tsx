import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Avatar, Seals } from './ui';
import { ScorpButton } from './buttons';
import type { User } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';
import { minTarget, ripple, springs, useReducedMotion } from '@/theme/motion';

export function Notice({text,onClose}:{text:string|null;onClose:()=>void}){
  const {theme}=useTheme();
  if(!text) return null;
  return <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar aviso"
    android_ripple={ripple(theme.dark?'rgba(255,255,255,0.14)':'rgba(0,0,0,0.08)')}
    style={({pressed})=>({backgroundColor:theme.surface,padding:12,marginHorizontal:spacing.lg,
      borderRadius:radius.md,minHeight:minTarget,justifyContent:'center',opacity:pressed?0.75:1,overflow:'hidden'})}>
    <Text style={{color:theme.text,textAlign:'center',lineHeight:19}}>{text}</Text></Pressable>;
}
export function Field({label,value,set,ph,multiline,secure}:{label?:string;value:string;set:(v:string)=>void;ph:string;multiline?:boolean;secure?:boolean}){
  const {theme}=useTheme();
  return <View style={{gap:6}}>{label?<Text style={{color:theme.muted,fontWeight:'700',fontSize:13}}>{label}</Text>:null}
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={theme.faint}
      multiline={multiline} secureTextEntry={secure} autoCapitalize="none"
      style={{backgroundColor:theme.input,color:theme.text,borderRadius:radius.md,paddingHorizontal:14,
        minHeight:multiline?96:minTarget,paddingVertical:multiline?12:0,fontSize:15,textAlignVertical:multiline?'top':'center'}}/></View>;
}
/** Ação principal da tela: filled/prominent (M3/HIG — um por tela). */
export function PrimaryBtn({label,onPress,busy,disabled}:{label:string;onPress:()=>void;busy?:boolean;disabled?:boolean}){
  return <ScorpButton label={label} onPress={onPress} busy={busy} disabled={disabled} variant="filled" role="primary"/>;
}
/** Ação secundária: tonal (M3) / capsule com fundo (HIG). */
export function GrayBtn({label,onPress}:{label:string;onPress:()=>void}){
  return <ScorpButton label={label} onPress={onPress} variant="tonal" size="s"/>;
}
export function Row({icon,title,sub,onPress,right}:{icon:React.ReactNode;title:string;sub?:string;onPress?:()=>void;right?:React.ReactNode}){
  const {theme}=useTheme();
  return <Pressable onPress={onPress} disabled={!onPress}
    accessibilityRole={onPress?'button':undefined} accessibilityLabel={title}
    android_ripple={ripple(theme.dark?'rgba(255,255,255,0.12)':'rgba(0,0,0,0.07)')}
    style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:16,paddingHorizontal:spacing.lg,
      paddingVertical:14,minHeight:minTarget,opacity:pressed?0.65:1})}>
    {icon}<View style={{flex:1,gap:2}}>
      <Text style={{color:theme.text,fontWeight:'700',fontSize:15}}>{title}</Text>
      {sub?<Text style={{color:theme.muted,fontSize:13.5,lineHeight:18}}>{sub}</Text>:null}</View>
    {right??(onPress?<ChevronRight size={20} color={theme.muted}/>:null)}</Pressable>;
}
export function SectionLabel({children}:{children:string}){
  const {theme}=useTheme();
  return <Text style={{color:theme.muted,fontWeight:'700',fontSize:12,letterSpacing:0.8,
    paddingHorizontal:spacing.lg,paddingTop:22,paddingBottom:6}}>{children}</Text>;
}
export function UserRow({user,sub,right}:{user:User;sub?:string;right?:React.ReactNode}){
  const {theme}=useTheme();
  const go=()=>{ if(user.username) router.push(`/perfil/${user.username}` as any); };
  return <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:spacing.lg,paddingVertical:11,minHeight:minTarget}}>
    <Avatar user={user} size={44} onPress={go}/>
    <Pressable style={{flex:1,minHeight:minTarget,justifyContent:'center'}} onPress={go}
      accessibilityRole="button" accessibilityLabel={`Perfil de ${user.name}`}>
      <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
        <Text style={{color:theme.text,fontWeight:'800',fontSize:15}}>{user.name}</Text><Seals user={user}/></View>
      <Text style={{color:theme.muted}}>@{user.username}{sub?` · ${sub}`:''}</Text>
      {user.bio?<Text style={{color:theme.muted,lineHeight:18}} numberOfLines={2}>{user.bio}</Text>:null}
    </Pressable>{right}</View>;
}
/**
 * Abas do site com indicador que desliza com spring espacial standard
 * (M3/HIG: só transform), ripple no Android, role/selected corretos.
 */
export function Tabs({items,value,set}:{items:string[];value:string;set:(v:string)=>void}){
  const {theme}=useTheme(); const reduced=useReducedMotion();
  const [widths,setWidths]=useState<number[]>([]);
  const x=useSharedValue(0);
  const idx=Math.max(0,items.indexOf(value));
  const cellW=widths[idx]??0;
  const target=widths.slice(0,idx).reduce((a,b)=>a+b,0)+(cellW-64)/2;
  React.useEffect(()=>{
    if(!cellW) return;
    x.value=reduced?target:withSpring(target,springs.spatialStandard);
  },[target,cellW,reduced,x]);
  const indicator=useAnimatedStyle(()=>({transform:[{translateX:x.value}]}));
  return <View accessibilityRole="tablist"
    style={{flexDirection:'row',borderBottomWidth:0.5,borderBottomColor:theme.border}}>
    {items.map((t,i)=>{ const active=value===t; return (
      <Pressable key={t} onPress={()=>set(t)} accessibilityRole="tab"
        accessibilityState={{selected:active}} accessibilityLabel={t}
        android_ripple={ripple(theme.dark?'rgba(255,255,255,0.12)':'rgba(0,0,0,0.07)')}
        onLayout={e=>{ const w=e.nativeEvent.layout.width;
          setWidths(prev=>prev[i]===w?prev:Object.assign([...prev],{[i]:w})); }}
        style={({pressed})=>({flex:1,alignItems:'center',justifyContent:'center',
          height:Math.max(50,minTarget),opacity:pressed?0.65:1})}>
        <Text style={{color:active?theme.text:theme.muted,fontWeight:active?'800':'500',fontSize:15}}>{t}</Text>
      </Pressable>); })}
    {cellW?<Animated.View style={[{position:'absolute',bottom:0,left:0,height:3,width:64,
      borderRadius:2,backgroundColor:theme.tabIndicator},indicator]}/>:null}
  </View>;
}
