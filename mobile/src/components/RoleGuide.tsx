import React,{useState} from 'react';
import {Text,Pressable,View} from 'react-native';
import {useLanguage} from '../i18n/LanguageContext';
import {useAppTheme} from '../theme/ThemeContext';
const guide={
 driver:[
 ['قبل الانطلاق','تأكد من الباص والمسار والفترة، واسمح بالموقع. عند تبديل الباص راجع الرقم الفعلي قبل بدء الجولة.','Before departure','Check the assigned bus, route and period. Allow location and confirm any replacement before starting.'],
 ['أثناء الجولة','أبقِ الخريطة مفتوحة. بعد التوقف الآمن اختر الطالب وسجّل الوصول ثم الركوب أو الغياب. لا تسجّل تسليمًا قبل نزول الطالب.','During the trip','Keep the map open. Once safely stopped, select a student and record arrival, boarding or absence. Confirm delivery only after drop-off.'],
 ['إنهاء الجولة والوقود','راجع الركاب وسجّل تسليم كل طالب. عند انقطاع الاتصال استعد الجولة. راجع المسافة وتغطية GPS في بطاقة الوقود بعد المعالجة والاعتماد.','Completion and fuel','Confirm every drop-off. Restore an interrupted trip. Check GPS coverage and mileage after processing and approval.']],
 parent:[
 ['تتبع الأبناء','اختر الطالب ثم التتبع. يظهر موقع الباص أثناء جولة الطالب فقط. راجع وقت آخر تحديث.','Tracking','Select a child and open tracking. Location is restricted to their active trip. Check the timestamp.'],
 ['الغياب وعدم الركوب','حدّد الطالب والمدة والفترة، وأرسل الطلب مرة واحدة. راجع القرار من الطلبات قبل تعديل التواريخ.','Requests','Choose a child, date range and period. Submit once and review the decision before editing dates.']],
 teacher:[
 ['الإشراف','راجع طلاب المسار وحالات الركوب والتسليم، ثم قارن العدد بالحضور الفعلي.','Supervision','Review route attendance and compare boarding and delivery counts with actual attendance.'],
 ['طلبات الأهالي','من الإشعارات راجع اسم الطالب والفترة ونوع الطلب قبل القبول أو الرفض. حدّث القائمة عند وجود قرار سابق.','Parent requests','Check student, dates and type in notifications before deciding. Refresh if already handled.']],
 admin:[
 ['تجهيز المدرسة','ثبّت الموقع والبيانات، وراجع الاشتراك والصلاحيات. اربط كل طالب بولي أمر وبالمسار والباص المناسبين.','School setup','Confirm location, subscription and permissions. Link each student to their guardian, route and bus.'],
 ['المتابعة والتقارير','تحقق من الجولات والبلاغات. راجع أسعار الوقود ومعدلات الباصات واعتمد المسافة من الويب بعد التدقيق.','Operations','Monitor trips and incidents. Check fuel rates and prices on the web before approving distances.']]
};
export default function RoleGuide({role}:{role:keyof typeof guide}){
 const [open,set]=useState(false);
 const {isRTL}=useLanguage();const {theme:{colors:c}}=useAppTheme();
 const text={textAlign:isRTL?'right' as const:'left' as const,color:c.text,lineHeight:23};
 return <View style={{padding:16,marginVertical:12,backgroundColor:c.surface,borderRadius:20,borderWidth:1,borderColor:c.border}}>
 <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>set(!open)} style={{minHeight:44,justifyContent:'center'}}>
 <Text style={{...text,fontWeight:'800',fontSize:17}}>{isRTL?'دليل الاستخدام':'Quick guide'}  {open?'−':'+'}</Text></Pressable>
 {open&&[...guide[role],['الحساب والإشعارات','فعّل الإشعارات من الهاتف ومن الإعدادات. استخدم تذكرني على جهازك فقط وسجّل الخروج قبل تبديل الحساب.','Account and notifications','Enable alerts in device and app settings. Use Remember me only on your device. Sign out before switching accounts.']].map(([a,b,x,y])=><View key={x} style={{marginTop:12}}><Text style={{...text,fontWeight:'700'}}>{isRTL?a:x}</Text><Text style={{...text,color:c.textSecondary}}>{isRTL?b:y}</Text></View>)}
 </View>;
}
