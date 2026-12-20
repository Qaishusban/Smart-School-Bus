import React, { useRef, useState } from 'react';
import { Alert, Linking, Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import { useLanguage } from '../i18n/LanguageContext';
import { useAppTheme } from '../theme/ThemeContext';
import { getAppUpdatePolicy } from '../services/appUpdateService';

export default function AppUpdateCheck() {
  const { isRTL, direction } = useLanguage();
  const { theme } = useAppTheme();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  async function check() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const policy = await getAppUpdatePolicy();
      if (!policy) throw new Error('policy unavailable');
      if (!policy.updateAvailable) {
        Alert.alert(isRTL ? 'لا يوجد تحديث متاح' : 'No update available',
          isRTL ? 'لا يوجد إصدار أحدث منشور في سياسة التحديث.' : 'No newer release is currently listed.');
        return;
      }
      const url = policy.storeUrl;
      Alert.alert(isRTL ? policy.titleAr : policy.titleEn, isRTL ? policy.messageAr : policy.messageEn,
        [{text: isRTL ? 'إغلاق' : 'Close', style: 'cancel'},
         ...(url ? [{text: isRTL ? 'فتح المتجر' : 'Open store', onPress: () => {
          void Linking.openURL(url).catch(() => Alert.alert(isRTL ? 'تعذر فتح المتجر' : 'Could not open store'));
         }}] : [])]);
    } catch {
      Alert.alert(isRTL ? 'تعذر التحقق من التحديث' : 'Unable to check for updates',
        isRTL ? 'تحقق من الاتصال وحاول مرة أخرى.' : 'Check your connection and try again.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return <Pressable accessibilityRole="button" accessibilityState={{busy,disabled:busy}} disabled={busy}
    onPress={() => void check()} style={{flexDirection:direction,alignItems:'center',gap:12,padding:16,marginBottom:12,borderWidth:1,borderRadius:14,borderColor:theme.colors.border,backgroundColor:theme.colors.surface}}>
    <Ionicons name="refresh-circle-outline" size={26} color="#E7A526"/>
    <Text style={{flex:1,color:theme.colors.text,fontWeight:'700'}}>{busy ? (isRTL?'جارٍ التحقق…':'Checking…') : (isRTL?'التحقق من وجود تحديثات':'Check for updates')}</Text>
    <Text style={{color:theme.colors.textSecondary}}>{Application.nativeApplicationVersion ?? '—'} ({Application.nativeBuildVersion ?? '—'})</Text>
  </Pressable>;
}
