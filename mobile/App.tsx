import 'react-native-gesture-handler';

import React, { useEffect } from 'react';
import * as Notifications from "expo-notifications";
import { AppState, StatusBar } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from './src/contexts/AuthContext';
import { ThemeProvider, useAppTheme } from './src/theme/ThemeContext';
import { LanguageProvider } from './src/i18n/LanguageContext';
import { useAuth } from './src/hooks/useAuth';
import RootNavigator from './src/navigation/RootNavigator';
import Welcome45 from './src/components/Welcome45';
import AppUpdateGate from './src/components/AppUpdateGate';

import {
  bindRecipient,attachPushNotificationListeners,
  configurePushNotificationPresentation,
  openLastNotificationResponseIfAny,
  registerForPushNotifications,
} from './src/services/pushNotificationService';

configurePushNotificationPresentation();
// Retain native branded splash until the React welcome image has loaded.
void SplashScreen.preventAutoHideAsync().catch(() => {});

function PushBootstrap() {
  const { user,loading } = useAuth();

  useEffect(() => {
    const detach = attachPushNotificationListeners();

    return detach;
  }, []);

  useEffect(() => {
    if (!user) return;

    const linkedId =
      user.role === 'parent'
        ? user.parent_id ?? user.id
        : user.role === 'teacher'
          ? user.teacher_id ?? user.id
          : user.role === 'driver'
            ? user.driver_id ?? user.id
            : user.id;

    const identity={
      id: linkedId,
      role: user.role,
      full_name: user.full_name ?? user.name ?? null,
      username: user.username ?? null,
      school_id: user.school_id ?? null,
      route_id: user.route_id ?? null,
      bus_id: user.bus_id ?? null,
      raw:
        user.raw && typeof user.raw === 'object'
          ? (user.raw as Record<string, any>)
          : null,
    };
    bindRecipient(identity);
    void openLastNotificationResponseIfAny();
    let alive=true,running=false,retry=false,delay=6000,last=0;
    let timer:ReturnType<typeof setTimeout>|undefined;
    let queued:Notifications.DevicePushToken|undefined;
    let observed='';
    async function sync(){
      if(!alive)return;
      if(running){retry=true;return}
      running=true;
      clearTimeout(timer);
      const current=queued;queued=undefined;
      const result=await registerForPushNotifications(identity,current).catch(()=>null);
      running=false;
      if(!alive)return;
      if(result?.saved){delay=6000;last=Date.now()}
      if(retry){retry=false;void sync()}
      else if(!result?.saved&&result?.permission!=='denied'&&delay<=96000){
        timer=setTimeout(()=>{if(AppState.currentState==='active')void sync()},delay);
        delay*=2;
      }
    }
    void sync();
    const listener=Notifications.addPushTokenListener(token=>{
      const key=String(token.data);
      if(!key||key===observed)return;
      observed=key;queued=token;
      if(running){retry=true;return}
      void sync();
    });
    const focus=AppState.addEventListener('change',state=>{if(state==='active'&&Date.now()-last>60000&&!running)void sync()});
    return ()=>{alive=false;clearTimeout(timer);listener.remove();focus.remove();bindRecipient(null)};
  }, [user,loading]);

  return null;
}

function AppContent() {
  const [welcome,setWelcome]=React.useState(true);
  const done=React.useCallback(()=>setWelcome(false),[]);
  const revealWelcome=React.useCallback(()=>{ void SplashScreen.hideAsync().catch(()=>{}); },[]);
  const { isDark, theme } = useAppTheme();

  return (
    <>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.background}
      />

      <AuthProvider>
        <PushBootstrap />

        <AppUpdateGate welcome={welcome ? <Welcome45 done={done} ready={revealWelcome}/> : null}>
          <RootNavigator />
        </AppUpdateGate>
      </AuthProvider>
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider style={{flex:1,backgroundColor:'#092e44'}}>
      <ThemeProvider>
        <LanguageProvider>
          <AppContent />
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}