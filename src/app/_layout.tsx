import React from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme';
import { AppStateProvider } from '@/state/AppState';

function Nav(){
  const {theme}=useTheme();
  return <>
    <StatusBar style={theme.dark?'light':'dark'}/>
    <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:theme.bg},animation:Platform.OS==='ios'?'ios_from_right':'default',animationDuration:300,gestureEnabled:true,fullScreenGestureEnabled:true,gestureDirection:'horizontal'}}>
      <Stack.Screen name="index"/>
      <Stack.Screen name="login"/>
      <Stack.Screen name="cadastro"/>
      <Stack.Screen name="(tabs)"/>
      <Stack.Screen name="notificacoes"/>
      <Stack.Screen name="shorts" options={{animation:'fade',animationDuration:250}}/>
      <Stack.Screen name="configuracoes"/>
      <Stack.Screen name="premium"/>
      <Stack.Screen name="menu" options={{presentation:'modal',animation:'slide_from_left'}}/>
      <Stack.Screen name="compor" options={{presentation:'modal',animation:'slide_from_bottom',animationDuration:400}}/>
      <Stack.Screen name="conversa/[id]"/>
      <Stack.Screen name="perfil/[username]"/>
    </Stack></>;
}
export default function RootLayout(){
  return <GestureHandlerRootView style={{flex:1}}>
    <SafeAreaProvider><ThemeProvider><AppStateProvider><Nav/></AppStateProvider></ThemeProvider></SafeAreaProvider>
  </GestureHandlerRootView>;
}
