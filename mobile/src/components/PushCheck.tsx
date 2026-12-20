import React,{useState} from 'react';
import {getAppUpdatePolicy} from "../services/appUpdateService";
import {Alert,View,Text,Pressable,Linking} from 'react-native';
import {useAuth} from '../hooks/useAuth';
import {useLanguage} from '../i18n/LanguageContext';
import {registerForPushNotifications} from '../services/pushNotificationService';
export default function PushCheck(){
 const {user}=useAuth(),{isRTL:a}=useLanguage();
 const [state,status]=useState('');
 async function check(){
  if(!user||state==='checking')return;
  status('checking');
  const id=(user.role==='driver'?user.driver_id:user.role==='teacher'?user.teacher_id:user.role==='parent'?user.parent_id:null)??user.id;
  const r=await registerForPushNotifications({id,role:user.role,school_id:user.school_id}).catch(()=>null);
  status(r?.saved?'registered':r?.permission==='denied'?'denied':r?.issue||'failed');
 }
 const t=(ar:string,en:string)=>a?ar:en;
 const [checking,setChecking]=useState(false);
 async function update(){
  if(checking)return;
  setChecking(true);
  try{
   const p=await getAppUpdatePolicy();
   if(!p)throw Error();
   if(!p.updateAvailable)return Alert.alert(t('لديك أحدث إصدار','Up to date'),p.currentVersion);
   if(!/^https:\/\/(apps.apple.com|play.google.com|testflight.apple.com)\//.test(p.storeUrl||''))throw Error();
   Alert.alert(a?p.titleAr:p.titleEn,a?p.messageAr:p.messageEn,[{text:t('تخطي','Skip'),style:'cancel'},{text:t('تحديث','Update'),onPress:()=>void Linking.openURL(p.storeUrl!).catch(()=>Alert.alert(t('تعذر فتح المتجر','Store unavailable')))}]);
  }catch{Alert.alert(t('تعذر التحقق من الإصدار','Update check unavailable'))}finally{setChecking(false)}
 }
 return <><Pressable accessibilityRole="button" disabled={checking} onPress={update} style={{padding:16,backgroundColor:'#ffca41',borderRadius:15}}><Text style={{textAlign:'center',fontWeight:'800',color:'#092d43'}}>{checking?'…':t('التحقق من وجود تحديثات','Check for updates')}</Text></Pressable><View style={{padding:18,gap:10,borderRadius:20,backgroundColor:'#0c324b',marginVertical:12}}>
  <Text style={{color:'#fff',fontSize:17,textAlign:a?'right':'left',fontWeight:'800'}}>{t('الإشعارات الخارجية','Push notifications')}</Text>
  <Text accessibilityLiveRegion="polite" style={{color:'#e2f0f7',textAlign:a?'right':'left',lineHeight:22}}>
   {state==='registered'?t('تم تسجيل الجهاز لهذا الحساب. يبقى الاستلام حسب إعدادات التنبيهات.','Registered for this account. Delivery follows your preferences.'):state==='denied'?t('إذن الإشعارات متوقف في الهاتف.','Notifications are disabled on this device.'):state==='checking'?t('جارٍ التحقق…','Checking…'):state.includes('DEVICE')?t('تعذّر ربط الجهاز. سجّل خروج الحساب السابق على هذا الجهاز أولًا. إذا استمر التعارض تواصل مع الإدارة.','Device binding conflict. Sign out of the previous account on this device or contact support.'):state.includes('SESSION')||state==='UNAUTHORIZED'?t('جدّد الجلسة بتسجيل الخروج والدخول.','Sign out and sign in again.'):state==='EXPO_TOKEN'?t('لم نحصل على رمز الإشعارات من الهاتف. راجع اتصالك وأعد المحاولة.','Device token unavailable. Check connectivity and retry.'):state?t('تعذّر تسجيل الجهاز بالخادم. أعد المحاولة أو راجع الإدارة.','Server registration failed. Retry or contact support.'):t('تحقق من ربط هذا الجهاز دون إرسال رسالة.','Check this device without sending a message.')}
  </Text>
  <Pressable accessibilityRole="button" disabled={state==='checking'} onPress={()=>state==='denied'?void Linking.openSettings().then(()=>status('')):void check()} style={{borderRadius:13,padding:13,backgroundColor:'#ffc54a'}}>
   <Text style={{textAlign:'center',fontWeight:'800',color:'#092d43'}}>{state==='checking'?'…':state==='denied'?t('إعدادات الهاتف','Device settings'):t('فحص وتحديث التسجيل','Check and renew registration')}</Text>
  </Pressable>
 </View></>
}
