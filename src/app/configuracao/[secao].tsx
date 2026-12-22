import React from 'react';
import { ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SettingsSectionBody, settingsMeta } from '@/components/SettingsSections';
import { spacing, useTheme } from '@/theme';

/** Página própria de cada opção das Configurações. */
export default function ConfiguracaoSecao(){
  const {secao}=useLocalSearchParams<{secao:string}>(); const {theme}=useTheme();
  const meta=settingsMeta(secao??'');
  return <SafeAreaView edges={['top']} style={{flex:1,backgroundColor:theme.bg}}>
    <ScreenHeader title={meta?.title??'Configurações'} subtitle={meta?.sub}/>
    <ScrollView contentContainerStyle={{padding:spacing.lg,paddingBottom:60}}>
      <SettingsSectionBody sectionKey={secao??''}/>
    </ScrollView>
  </SafeAreaView>;
}
