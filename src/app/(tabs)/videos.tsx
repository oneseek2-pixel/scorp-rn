import React, { useEffect } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '@/theme';

/** Botão Vídeos abre os Curtos direto (ordem do Ítalo 02/01).
 * Sem prateleira "Explorar mais vídeos" (removida 02/01). */
export default function Videos() {
  const { theme } = useTheme();
  useEffect(() => { router.replace('/shorts' as any); }, []);
  return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
}
