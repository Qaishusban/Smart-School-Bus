import React,{useEffect,useState} from 'react';
import {Alert,View,Text,Switch} from 'react-native';
import {supabase} from '../lib/supabase';
import {useAppTheme} from '../theme/ThemeContext';
import {useAuth} from '../hooks/useAuth';
import {checkSchoolAccess} from '../services/schoolAccessService';

export default function SchoolControls({school,ar}:{school:string;ar:boolean}){
 const {theme:{colors:c}}=useAppTheme(),{user}=useAuth();
 const [policy,set]=useState<any>(),[fuel,show]=useState<boolean>(),[busy,lock]=useState(false);
 const t=(a:string,e:string)=>ar?a:e;
 const [options,O]=useState<any>(null);
 async function options46(id?:string|null,value?:boolean){
  const {data,error}=await supabase.rpc('sb_admin_driver_options46',{p_school_id:school,p_driver_id:id??null,p_enabled:value??null});
  if(error||!data)throw Error();
  return data;
 }
 useEffect(()=>{let live=true;O(null);void options46().then(x=>{if(live)O(x)}).catch(()=>{});return ()=>{live=false}},[school,user?.id]);
 const control=(id:string|null,name:string,enabled:boolean)=><View key={id??'group'} style={{flexDirection:ar?'row-reverse':'row',alignItems:'center',padding:12,gap:12,backgroundColor:c.surface,borderRadius:15}}>
  <Text style={{flex:1,color:c.text,fontWeight:'700',textAlign:ar?'right':'left'}}>{name}</Text>
  <Switch value={enabled} disabled={busy} onValueChange={async v=>{lock(true);try{O(await options46(id,v))}catch{Alert.alert(t('تعذر حفظ الإعداد','Could not save setting'))}finally{lock(false)}}}/>
 </View>;
 const params={p_school_id:school};
 useEffect(()=>{
  let live=true;
  async function read(){
   const [p,f,access]=await Promise.all([supabase.rpc('admin_get_parent_request_policy_v1',params),supabase.rpc('sb_admin_fleet_features_v1',params),supabase.rpc('sb_has_school_permission_v1',{...params,p_permission_code:'school.fleet.fuel.configure'})]);
   if(live&&p.data?.can_edit===true)set(p.data);
   if(f.data?.fuel&&access.data===true){
    const r=await supabase.from('school_trip_privacy_settings').select('driver_fuel_visible').eq('school_id',school).maybeSingle();
    if(live&&!r.error)show(r.data?.driver_fuel_visible??true);
   }
  }
  void read().catch(()=>{});return ()=>{live=false}
 },[school]);
 function option(title:string,description:string,on:boolean,isFuel=false){
  return <View style={{padding:16,borderRadius:18,flexDirection:ar?'row-reverse':'row',gap:12,backgroundColor:c.surface,borderColor:c.border,borderWidth:1,alignItems:'center'}}>
   <View style={{flex:1,gap:5}}><Text style={{textAlign:ar?'right':'left',color:c.text,fontWeight:'800',fontSize:16}}>{title}</Text><Text style={{color:c.textSecondary,textAlign:ar?'right':'left',lineHeight:20}}>{description}</Text></View>
   <Switch disabled={busy} accessibilityLabel={title} value={on} onValueChange={value=>Alert.alert(title,value?t('تأكيد التفعيل؟','Enable this setting?'):t('تأكيد الإيقاف؟','Disable this setting?'),[{text:t('إلغاء','Cancel')},{text:t('تأكيد','Confirm'),onPress:async()=>{
    lock(true);
    try{
     if(!user||user.school_id!==school||!(await checkSchoolAccess(user)).allowed)throw Error();
     if(isFuel){
      const r=await supabase.from('school_trip_privacy_settings').upsert({school_id:school,driver_fuel_visible:value,updated_at:new Date().toISOString()},{onConflict:'school_id'}).select('driver_fuel_visible').single();
      if(r.error||r.data.driver_fuel_visible!==value)throw Error();show(value);
     }else{
      const r=await supabase.rpc('admin_set_parent_request_policy_v1',{...params,p_approval_mode:value?'automatic':'manual'});
      if(r.error||!r.data?.ok)throw Error();set({...policy,approval_mode:r.data.approval_mode});
     }
    }catch{Alert.alert(t('لم يتم تأكيد الحفظ. راجع الصلاحيات والاتصال.','Save unconfirmed. Check access and connection.'))}finally{lock(false)}
   }}])}/>
  </View>
 }
 return <View style={{gap:10}}>
 {typeof options?.group_dropoff==='boolean'&&control(null,t('السماح بتأكيد جماعي بعد نزول الجميع في المدرسة. عند الإيقاف يلزم تأكيد كل طالب.','Allow one explicit check at school after everyone gets off. Off requires individual confirmations.'),options.group_dropoff)}
 {fuel===true&&!!options?.drivers?.length&&<><Text style={{color:c.text,fontWeight:'800'}}>{t('عرض المسافة والوقود حسب السائق','Mileage and fuel by driver')}</Text>{options.drivers.map((d:any)=>control(d.id,d.name,d.enabled))}</>}
 {policy&&option(t('الموافقة التلقائية على طلبات الأهل','Auto-approve parent requests'),t('للطلبات الجديدة المؤهلة فقط. عند الإيقاف تنتظر مراجعة الإدارة.','Eligible new requests only. Turn off for manual review.'),policy.approval_mode==='automatic')}{fuel!==undefined&&option(t('عرض الوقود للسائق','Driver fuel summary'),t('يظهر لكل سائق ملخّص مسافته وتكلفته فقط.','Each driver sees only their own mileage and costs.'),fuel,true)}</View>
}
