import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme';
import { AppStateProvider } from '@/state/AppState';
import { ErrorBoundary } from '@/components/ErrorBoundary';

function Nav(){
  const {theme}=useTheme();
  return <>
    <StatusBar style={theme.dark?'light':'dark'}/>
    <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:theme.bg},animation:'fade',animationDuration:180,gestureEnabled:true,fullScreenGestureEnabled:true,gestureDirection:'horizontal'}}>
      <Stack.Screen name="index"/>
      <Stack.Screen name="login"/>
      <Stack.Screen name="cadastro"/>
      <Stack.Screen name="(tabs)"/>
      <Stack.Screen name="notificacoes"/>
      <Stack.Screen name="shorts" options={{animation:'fade'}}/>
      <Stack.Screen name="configuracoes"/>
      <Stack.Screen name="premium"/>
      <Stack.Screen name="menu" options={{presentation:'transparentModal',animation:'fade',animationDuration:180,contentStyle:{backgroundColor:'transparent'}}}/>
      <Stack.Screen name="compor" options={{presentation:'modal',animation:'slide_from_bottom'}}/>
      <Stack.Screen name="conversa/[id]"/>
      <Stack.Screen name="perfil/[username]"/>
      <Stack.Screen name="artigo/[id]"/>
      <Stack.Screen name="artigo-editor" options={{presentation:'modal',animation:'slide_from_bottom'}}/>
    </Stack></>;
}
export default function RootLayout(){
  // ErrorBoundary por fora dos providers: se um provider quebrar ao
  // renderizar, o fallback (leve, com contexto padrão) ainda aparece
  // em vez de o app fechar.
  return <GestureHandlerRootView style={{flex:1}}>
    <ErrorBoundary><SafeAreaProvider><ThemeProvider><AppStateProvider><Nav/></AppStateProvider></ThemeProvider></SafeAreaProvider></ErrorBoundary>
  </GestureHandlerRootView>;
}
