import React,{useState,useEffect,useRef} from 'react';
import {View,Text,Pressable,ScrollView,Modal,Alert} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLanguage} from '../i18n/LanguageContext';
import {useAppTheme} from '../theme/ThemeContext';
import {supabase} from '../lib/supabase';
import Banner45 from './Banner45';
export default function FamilyDesk45({school,n,update}:{school:string;n:number;update:(n:number)=>void}){
 const {theme:{colors:c}}=useAppTheme(),{isRTL:a}=useLanguage(),t=(ar:string,en:string)=>a?ar:en;
 const [open,O]=useState(false),[page,P]=useState(0),[list,L]=useState<any[]>(),[version,V]=useState(0),[failed,E]=useState(false),[saving,B]=useState(false);
 const locked=useRef(false),title=t('طلبات أولياء الأمور','Parent requests');
 const label={color:c.text,fontWeight:'800' as const,textAlign:a?'right' as const:'left' as const};
 useEffect(()=>{
  if(!open)return;
  let live=true;L(undefined);E(false);
  void (async()=>{
   const {data,error}=await supabase.rpc('admin_list_parent_requests_v2',{p_school_id:school,p_limit:30,p_offset:page*30,p_status:'pending'});
   if(!live)return;
   if(error||data?.school_id!==school||data?.permissions?.approve!==true||!Array.isArray(data.requests)){E(true);return}
   update(Number(data.total));L(data.requests);
   if(page&&!data.requests.length)P(0);
  })().catch(()=>{if(live)E(true)});
  return ()=>{live=false}
 },[open,school,page,version]);
 function decide(r:any,d:string){
  const action=d==='approved'?t('موافقة','Approve'):t('رفض','Reject');
  Alert.alert(action,[r.student_name,r.date_from,r.date_to].join(' · '),[{text:t('إلغاء','Cancel'),style:'cancel'},{text:action,onPress:async()=>{
   if(locked.current||r.school_id!==school||r.status!=='pending'||r.locked_at)return;
   locked.current=true;B(true);
   try{
    const {data,error}=await supabase.rpc('admin_decide_parent_request_v2',{p_request_id:r.id,p_decision:d});
    if(error||data?.ok!==true)throw Error();
   }catch{Alert.alert(t('لم يتأكد القرار، راجع حالة الطلب.','Decision not confirmed. Check request status.'))}
   finally{B(false);locked.current=false;V(x=>x+1)}
  }}])
 }
 const btn=(s:string,fn:()=>void,on=false)=><Pressable disabled={saving} onPress={fn} style={{backgroundColor:on?'#ffca38':c.surface2,padding:13,borderRadius:14,flex:1}}><Text style={{...label,textAlign:'center',color:on?'#062d48':c.text}}>{s}</Text></Pressable>;
 return <>
 <Pressable onPress={()=>{P(0);O(true)}} style={{backgroundColor:'#073952',borderRadius:18,padding:16,marginTop:12,gap:6}}>
 <Text style={{...label,color:'#ffd05b',fontSize:18}}>{title} · {n}</Text><Text style={{...label,color:'white'}}>{t('بانتظار القرار · فتح المراجعة','Awaiting decision · Review')}</Text>
 </Pressable>
 <Modal visible={open} animationType="slide" onRequestClose={()=>O(false)}><SafeAreaView style={{flex:1,padding:14,backgroundColor:c.background}}>
 <Banner45 title={title+' · '+n} icon="people" back={()=>O(false)}/>
 <ScrollView contentContainerStyle={{gap:12,paddingVertical:16}}>
 {failed?<Pressable onPress={()=>V(x=>x+1)}><Text style={label}>{t('تعذر العرض · إعادة المحاولة','Unavailable · Retry')}</Text></Pressable>:!list?<Text style={label}>…</Text>:!list.length?<Text style={label}>{t('لا توجد طلبات معلقة','No pending requests')}</Text>:list.map(r=><View key={r.id} style={{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:18,padding:16,gap:10}}>
 <Text style={label}>{r.student_name} · {r.parent_name}</Text>
 <Text style={label}>{a&&r.request_type==='absence'?'غياب':a&&r.request_type==='no_bus'?'دون حافلة':r.request_type} · {r.date_from} – {r.date_to}</Text>
 {!!r.reason&&<Text style={{...label,fontWeight:'400'}}>{r.reason}</Text>}
 {!r.locked_at&&<View style={{flexDirection:'row',gap:8}}>{btn(t('رفض','Reject'),()=>decide(r,'rejected'))}{btn(t('موافقة','Approve'),()=>decide(r,'approved'),true)}</View>}
 </View>)}
 <View style={{flexDirection:'row',gap:8}}>{page>0&&btn(t('السابق','Previous'),()=>P(page-1))}{(page+1)*30<n&&btn(t('التالي','Next'),()=>P(page+1))}</View>
 </ScrollView></SafeAreaView></Modal></>
}
