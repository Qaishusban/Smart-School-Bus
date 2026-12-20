import React,{useState,useEffect,useRef} from 'react';
import {Modal,Text,TextInput,View,Pressable,ScrollView,Alert,ActivityIndicator,Switch} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {useAuth} from '../hooks/useAuth';
import {useAppTheme} from '../theme/ThemeContext';
import {useLanguage} from '../i18n/LanguageContext';
import {supabase} from '../lib/supabase';
import {pinFor} from '../services/liveSession';
import {checkSchoolAccess} from '../services/schoolAccessService';
import {period,fuelValue} from '../services/driverFuel';
import {alerts,dates,numeric,mileage,fuelMissing,ordered} from '../services/fleetActions';
import Banner45 from './Banner45';
import {fuelPreview} from '../services/fleetActions';
import PageTour,{anchor} from './PageTour';
type R=Record<string,any>;
type Choice=[string,string];
export default function FleetDesk({school,schoolName='',search=''}:{school:string;schoolName?:string;search?:string}){
 const {user}=useAuth(),{isRTL:a}=useLanguage(),{theme:{colors:c}}=useAppTheme();
 const driver=user?.role==='driver',t=(ar:string,en:string)=>a?ar:en;
 const [features,F]=useState<R>({}),[tab,T]=useState(''),[data,D]=useState<R>({}),[values,V]=useState<R>({});
 const [busy,B]=useState(false),[error,E]=useState(''),[form,H]=useState(''),[month,M]=useState(0);
 const [members,S]=useState<string[]>([]);
 const [pendingOnly,only]=useState(false);
 const allPending={p_from:'1900-01-01',p_to:'9999-12-31',p_status:'pending'};
 const [pendingCounts,count]=useState<Record<string,number>>({});
 useEffect(()=>{
   if(driver||tab||!school||!user)return;
   let live=true;
   async function read(){
    const values:Record<string,number>={};
    await Promise.all(['maintenance','replacement'].map(async k=>{
     if(!features[k]||!features[k+'.approve'])return;
     try{
      const rows=await rpc('sb_admin_list_'+(k==='maintenance'?'maintenance':'replacements')+'_v1',allPending);
      values[k]=Array.isArray(rows)?rows.length:0;
     }catch{}
    }));
    if(live)count(values);
   }
   void read();const timer=setInterval(read,60000);
   return ()=>{live=false;clearInterval(timer)};
 },[driver,features,school,tab,user?.id]);
 const [selection,select]=useState<string[]>([]);
 const lock=useRef(false),epoch=useRef(0);
 const label={color:c.text,textAlign:a?'right' as const:'left' as const,fontSize:15,lineHeight:23};
 const line={flexDirection:a?'row-reverse' as const:'row' as const,alignItems:'center' as const,flexWrap:'wrap' as const,gap:8};
 const card={backgroundColor:c.surface,borderRadius:17,padding:14,gap:10,borderColor:c.border,borderWidth:1};
 const tr:Record<string,string>={fuel:'المسافة والوقود',config:'إعداد الوقود',maintenance:'الصيانة',replacement:'الباص البديل',groups:'مجموعات وتسلسل الجولات',privacy:'بلاغات أولياء الأمور'};
 const names:Record<string,string>={fuel:'Mileage & fuel',config:'Fuel setup',maintenance:'Maintenance',replacement:'Replacement bus',groups:'Trip groups & order',privacy:'Parent incident alerts'};
 const title=(k:string)=>t(tr[k],names[k]);
 const [custom,C]=useState<ReturnType<typeof period>>(),[draft,editDates]=useState(period(0));
 const range=tab==='fuel'&&custom?custom:period(month);
 async function rpc(name:string,args:R={}){
  if(!user||!school||user.school_id!==school)throw Error('SESSION');
  const token=driver?pinFor('driver',user.id):null;
  const {data,error}=await supabase.rpc(name,{...args,...(driver?{p_token:token}:{p_school_id:school})});
  if(driver&&pinFor('driver',user.id)!==token)throw Error('SESSION');
  if(error||data?.ok===false)throw Error(error?.message||'DENIED');
  return data;
 }
 useEffect(()=>{
  let live=true;F({});T('');
  if(!school||!user||user.school_id!==school)return;
  (async()=>{
   const flags:R={};
   if(!driver){
    flags.privacy=['admin','school_admin'].includes(user.role)&&(await checkSchoolAccess(user)).allowed;
    flags.groups=(await rpc('sb_can_manage_trip_groups_v1').catch(()=>false))===true;
    const codes=['fuel.configure','fuel.approve','maintenance.approve','maintenance.complete','replacement.approve'];
    await Promise.all(codes.map(async code=>{flags[code]=await rpc('sb_has_school_permission_v1',{p_permission_code:'school.fleet.'+code}).catch(()=>false)===true}));
   }
   if(!driver){
    const {data}=await supabase.rpc('get_school_effective_features',{p_school_id:school});
    const has=(code:string)=>Array.isArray(data)&&data.some(x=>x.code===code&&x.allowed===true);
    flags.privacy=flags.privacy&&has('notifications');
    flags.groups=flags.groups&&has('advanced_trip_groups');
   }
   const r=await rpc(driver?'sb_driver_fleet_features_v1':'sb_admin_fleet_features_v1');
   if(live)F({...flags,export:!driver&&r.can_export===true,fuel:!driver&&r.fuel,config:!driver&&r.fuel&&flags['fuel.configure'],maintenance:r.maintenance,replacement:r.replacement_entitled,ready:r.replacement_ready});
  })().catch(()=>{if(live)F({failed:true})});
  return ()=>{live=false;epoch.current++};
 },[school,user?.id,driver]);
 const [refresh,Rerun]=useState(0);
 useEffect(()=>{
  const version=++epoch.current;
  select([]);D({});V({});H('');E('');S([]);
  if(!tab)return;
  B(true);
  (async()=>{
   if(tab==='privacy'){
    const {data,error}=await supabase.from('school_trip_privacy_settings').select('school_id,updated_at,'+alerts.map(k=>'parent_'+k+'_enabled').join(',')).eq('school_id',school).maybeSingle();
    if(error)throw error;
    return {privacy:data??{}};
   }
   if(tab==='groups')return await rpc('admin_trip_groups_workspace_v1');
   if(tab==='config')return await rpc('sb_fleet_get_configuration_v1');
   if(tab==='fuel')return await rpc('sb_admin_fuel_report_v1',range);
   const items=await rpc('sb_'+(driver?'driver':'admin')+'_list_'+(tab==='maintenance'?'maintenance':'replacements')+'_v1',driver?{}:pendingOnly?allPending:range);
   const opts=driver?await rpc('sb_driver_fleet_options_v1'):tab==='replacement'&&features.ready&&features['replacement.approve']?await rpc('sb_admin_fleet_replacement_options_v1'):{};
   return {...opts,rows:items};
  })().then(result=>{if(version===epoch.current){D(result);V({...result.privacy})}}).catch(()=>{if(version===epoch.current)E(t('تعذر تحميل القسم. راجع الصلاحيات والاتصال.','Could not load. Check permissions and connection.'))}).finally(()=>{if(version===epoch.current)B(false)});
 },[tab,month,refresh,school,pendingOnly,custom]);
 const put=(k:string,x:any)=>V(v=>({...v,[k]:x}));
 const btn=(s:string,action:()=>void,on=false,key=s)=><Pressable key={key} accessibilityRole="button" disabled={busy} onPress={action} style={{backgroundColor:on?'#ffbf37':c.surface2,borderRadius:13,flexGrow:1,alignItems:"center",paddingHorizontal:12,paddingVertical:11,borderColor:c.border,borderWidth:1}}><Text style={{...label,color:on?'#092e44':c.text,fontWeight:'700'}}>{s}</Text></Pressable>;
 const field=(k:string,s:string,number=false)=><View><Text style={label}>{s}</Text><TextInput accessibilityLabel={s} value={values[k]??''} keyboardType={number?'decimal-pad':'default'} placeholderTextColor={c.textSecondary} onChangeText={x=>put(k,x)} style={{...label,borderColor:c.border,borderWidth:1,padding:11,borderRadius:12,backgroundColor:c.surface2}}/></View>;
 const pick=(k:string,options:Choice[])=><View style={line}>{options.map(([id,name])=>btn(name,()=>put(k,id),values[k]===id,id))}</View>;
 const switcher=(k:string,s:string)=><View key={k} style={line}><Switch accessibilityLabel={s} value={values[k]===true} onValueChange={x=>put(k,x)}/><Text style={{...label,flex:1}}>{s}</Text></View>;
 const needed=(k:string)=>{const v=String(values[k]??'').trim();if(!v)throw Error('REQUIRED');return v};
 function confirm(s:string,run:()=>Promise<any>){
  const version=epoch.current;
  Alert.alert(s,t('راجع البيانات قبل التأكيد.','Check the details before confirming.'),[{text:t('إلغاء','Cancel')},{text:t('تأكيد','Confirm'),onPress:async()=>{
   if(lock.current||version!==epoch.current||!user)return;
   B(true);lock.current=true;
   try{
    if(!(await checkSchoolAccess(user)).allowed)throw Error('ACCESS');
    if(version!==epoch.current)return;
    await run();
    if(version===epoch.current){Rerun(x=>x+1);Alert.alert(t('تم الحفظ','Saved'))}
   }catch(e:any){
    const msg=String(e?.message);
    Alert.alert(t('لم يتأكد الحفظ','Save not confirmed'),/FUEL_PRICE|FUEL_CONFIG/.test(msg)?t('راجع نوع الوقود ومعدل الحافلة والسعر الساري يوم الجولة.','Check bus rate and price effective on the trip date.'):/REVIEW_REASON/.test(msg)?t('اكتب سبب تعديل المسافة أو انخفاض التغطية.','Explain the distance or low GPS coverage.'):/ACCESS|DENIED/.test(msg)?t('تحقق من صلاحياتك واشتراك المدرسة.','Check permissions and school subscription.'):t('راجع الحقول والتواريخ والتكرار والسعة، وحدّث قبل المحاولة مجددًا.','Check fields, dates, duplicates and capacity. Refresh before retrying.'));
   }finally{lock.current=false;B(false)}
  }}]);
 }
 const act=(s:string,run:()=>Promise<any>)=>btn(s,()=>confirm(s,run),true);
 const busPick=<View style={line}>{(data.buses??[]).filter((b:R)=>b.is_active!==false).map((b:R)=>btn(t('باص ','Bus ')+b.bus_number,()=>V({bus:b.bus_id??b.id,type:b.fuel_type,rate:b.liters_per_100km==null?'':String(b.liters_per_100km)}),values.bus===(b.bus_id??b.id),b.bus_id??b.id))}</View>;
 const section=(k:string)=>{only(false);T(k);M(0)};
 const periods:Choice[]=[['morning',t('صباح','Morning')],['afternoon',t('مساء','Afternoon')]];
 const orders=ordered(data.groups??[],values.route,values.period);
 const move=(idx:number)=>{const ids=orders.map(g=>g.id);[ids[idx-1],ids[idx]]=[ids[idx],ids[idx-1]];return rpc('admin_reorder_trip_groups_v1',{p_route_id:needed('route'),p_period:needed('period'),p_group_ids:ids})};
 const openRow=(r:R)=>{H(r.id);V({km:String(r.gps_distance_km??''),cost:String(r.approved_cost??r.estimated_cost??'')})};
 const keys=Object.keys(tr).filter(k=>features[k]===true&&(!search||[tr[k],names[k],'الأسطول','fleet'].join(' ').toLowerCase().includes(search.toLowerCase())));
 if(features.failed)return <Text style={label}>{t('تعذر التحقق من خدمات الأسطول','Fleet access check failed')}</Text>;
 if(!keys.length&&!tab)return null;
 const documents=!driver&&features.export&&['fuel','maintenance','replacement'].includes(tab)&&!!data.rows?.length;
 const selected=(data.rows??[]).filter((r:R)=>selection.includes(r.id));
 async function output(mode:string){
  if(lock.current||!user||!documents||!selected.length)return;
  const version=epoch.current;
  lock.current=true;B(true);
  try{
   if(!(await checkSchoolAccess(user)).allowed)throw Error();
   const access=await rpc('sb_admin_fleet_features_v1');
   if(!access.can_export||!access[tab==='replacement'?'replacement_entitled':tab])throw Error();
   const {exportFleet}=await import('../services/fleetExport');
   if(version===epoch.current)await exportFleet(selected,schoolName,title(tab),a,mode);
  }catch{Alert.alert(t('تعذر التصدير. تحقق من الصلاحيات وتوفّر المشاركة.','Export failed. Verify permissions and sharing availability.'))}finally{lock.current=false;B(false)}
 }
 const tips:Record<string,string>={
 fuel:t('تأكد من وقود الحافلة وسعر يوم الرحلة. راجع المسافة وسجّل سبب أي تعديل قبل الاعتماد.','Check bus fuel and the trip-day price. Explain any distance change before approval.'),
 config:t('اختر الحافلة ثم النوع واللترات لكل 100 كم. أضف سعر اللتر مع تاريخ سريانه.','Choose bus, type and L/100 km. Enter a dated unit price.'),
 maintenance:driver?t('اختر الحافلة والأولوية واكتب العطل وبيّن إن كانت الحافلة متوقفة.','Choose the bus, priority, fault and availability.'):t('راجع الطلب والتكلفة، ثم اعتمد أو ارفض. سجّل الورشة والتكلفة الفعلية قبل الإغلاق.','Review the estimate. Approve or reject, then record workshop and actual cost before closeout.'),
 replacement:t('حدّد الحافلة والمسار والتواريخ والفترة. يبقى التعيين الأصلي حتى تأكيد البديل.','Check bus, route, dates and period. Assignment stays unchanged until replacement is confirmed.'),
 privacy:t('اختر ما يصل للأهل فقط ثم احفظ.','Choose incident types for parents and save.'),
 groups:t('اختر المسار والفترة، ثم أضف المجموعات ورتبها وحدّد طلابها.','Choose route and period, then create groups, order them and select students.')};
 return <View collapsable={false} ref={anchor('fleet')} style={{...card,marginVertical:12}}>
 <View style={line}><Ionicons name="bus" color="#ecac28" size={24}/><Text style={{...label,fontWeight:'900',fontSize:18}}>{t('الأسطول والتشغيل','Fleet operations')}</Text></View>
 {!driver&&Object.keys(pendingCounts).length>0&&<View style={{...card,backgroundColor:'#07354e'}}>
 <Text style={{...label,fontWeight:'900',color:'#ffce53'}}>{t('طلبات السائقين بانتظار المراجعة','Driver requests to review')} · {Object.values(pendingCounts).reduce((a,b)=>a+b,0)}</Text>
 <View style={line}>{Object.entries(pendingCounts).map(([key,n])=>btn(title(key)+' · '+n,()=>{M(0);only(true);T(key)},!!n,key))}</View>
 </View>}
 <View style={{flexDirection:a?'row-reverse':'row',gap:10,flexWrap:'wrap'}}>{keys.map(k=><Pressable key={k} onPress={()=>section(k)} style={({pressed})=>({flexBasis:'46%',flexGrow:1,padding:15,minHeight:94,gap:10,borderRadius:18,backgroundColor:pressed?'#165b71':'#0a3249',alignItems:a?'flex-end':'flex-start'})}>
 <Ionicons name={k==='fuel'?'speedometer':k==='maintenance'?'construct':k==='replacement'?'swap-horizontal':k==='groups'?'people':k==='privacy'?'notifications':'options'} size={23} color="#ffc04a"/>
 <Text style={{...label,color:'white',fontWeight:'800'}}>{title(k)}</Text>
 {!!pendingCounts[k]&&<Text style={{fontWeight:'900',color:'#ffcb56'}}>{pendingCounts[k]} · {t('بانتظار القرار','Pending')}</Text>}
 </Pressable>)}</View>
 <Modal visible={!!tab} animationType="slide" onRequestClose={()=>T('')}>
 <SafeAreaView style={{flex:1,backgroundColor:c.background,padding:14}}>
 <View ref={anchor('fleet-'+tab)} collapsable={false}><Banner45 title={title(tab)} back={()=>T('')} icon={tab==='fuel'?'speedometer':tab==='config'?'water':tab==='maintenance'?'construct':tab==='replacement'?'swap-horizontal':'people'}/></View>
 <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12,paddingTop:14,paddingBottom:88}}>
 {tab==='fuel'&&<View style={card}><View style={line}>{(['p_from','p_to'] as const).map(k=><View key={k} style={{flex:1}}><Text style={label}>{k==='p_from'?t('من','From'):t('إلى','To')}</Text><TextInput style={{color:c.text,paddingVertical:10}} value={draft[k]} onChangeText={v=>editDates({...draft,[k]:v})}/></View>)}</View>
 {btn(t('مسافات الحافلات حسب الفترة','Bus mileage by date'),()=>{try{dates(draft.p_from,draft.p_to);C({...draft})}catch{Alert.alert(t('تحقق من التواريخ','Check dates'))}},true)}
 <Text style={label}>{range.p_from} — {range.p_to}</Text></View>}
 {!driver&&['fuel','maintenance','replacement'].includes(tab)&&<View style={line}>{[0,-1].map(x=>btn(x?t('الشهر السابق','Previous month'):t('هذا الشهر','This month'),()=>{only(false);C(undefined);editDates(period(x));M(x)},!pendingOnly&&month===x&&(!custom||tab!=="fuel")))}
 {tab!=='fuel'&&features[tab+'.approve']&&btn(t('المعلّقة','Pending'),()=>only(true),pendingOnly)}</View>}
 {documents&&!busy&&<View style={line}>
 {btn(selection.length?t('مسح التحديد','Clear'):t('تحديد الكل','Select all'),()=>select(selection.length?[]:data.rows.map((r:R)=>r.id)))}
 {selected.length>0&&<>{btn('Excel · '+selected.length,()=>void output('xlsx'))}{btn('PDF',()=>void output('pdf'))}{btn(t('طباعة','Print'),()=>void output('print'),true)}</>}
 </View>}
 {busy?<ActivityIndicator/>:error?<Text style={label}>{error}</Text>:<>
 {tab==='privacy'&&data.privacy&&<View style={card}>
 <Text style={label}>{t('هذه سياسة المدرسة لبلاغات الرحلات الموجهة لأولياء الأمور. لا تغيّر إعدادات جهاز المدير ولا ترسل بلاغات قديمة.','School policy for parent trip incidents. This does not change manager device preferences or resend old alerts.')}</Text>
 {alerts.map((k,i)=>switcher('parent_'+k+'_enabled',t(['ازدحام','تأخير','عطل','حادث','طوارئ','سلوك','أخرى'][i],k)))}
 {act(t('حفظ سياسة البلاغات','Save incident policy'),async()=>{
 const patch=Object.fromEntries(alerts.map(k=>'parent_'+k+'_enabled').filter(k=>(data.privacy[k]===true)!==(values[k]===true)).map(k=>[k,values[k]===true]));
 if(!Object.keys(patch).length)throw Error('NO_CHANGE');
 const table=supabase.from('school_trip_privacy_settings');
 const q=data.privacy.school_id?table.update({...patch,updated_at:new Date().toISOString()}).eq('school_id',school):table.insert({...patch,school_id:school});
 const {data:row,error}=await q.select('school_id').single();if(error||row?.school_id!==school)throw Error('DENIED');
 })}
 </View>}
 {tab==='config'&&data.buses&&<View style={card}>{busPick}
 {pick('type',[['diesel',t('ديزل','Diesel')],['gasoline_90','90'],['gasoline_95','95'],['gasoline_other',t('بنزين آخر','Other gasoline')]])}
 {field('rate',t('لتر لكل ١٠٠ كم','Liters per 100 km'),true)}
 {act(t('حفظ معدل الباص','Save bus rate'),()=>rpc('sb_fleet_save_bus_fuel_v1',{p_bus_id:needed('bus'),p_fuel_type:needed('type'),p_liters_per_100km:numeric(needed('rate'),true)}))}
 <Text style={label}>{t('السعر يخص جميع حافلات المدرسة من نفس نوع الوقود.','Price applies to all school buses using this fuel.')}</Text>
 {field('price',t('سعر اللتر','Price/L'),true)}{field('date',t('تاريخ السريان YYYY-MM-DD','Effective YYYY-MM-DD'))}
 {act(t('حفظ السعر','Save price'),()=>rpc('sb_fleet_save_fuel_price_v1',{p_fuel_type:needed('type'),p_price_per_liter:numeric(needed('price'),true),p_effective_from:dates(needed('date'),needed('date')).p_from}))}
 {(data.prices??[]).map((p:R)=><Text key={p.id} style={label}>{p.effective_from} · {p.fuel_type} · {fuelValue(p.price_per_liter)}</Text>)}
 </View>}
 {tab==='groups'&&data.available===true&&<>
 <Text style={label}>{t('حدّد المسار والفترة. أنشئ مجموعة لكل جولة ثم عيّن الطلاب ورتّب التنفيذ على الحافلة نفسها.','Select route and period. Create groups, assign students and order runs on the same bus.')}</Text>
 <View style={line}>{data.routes.map((r:R)=>btn(r.name+' · '+r.bus_number,()=>{V({route:r.id,period:'morning'});H('')},r.id===values.route,r.id))}</View>
 {values.route&&<>
 <View style={line}>{periods.map(([id,name])=>btn(name,()=>{V({route:values.route,period:id});H('')},values.period===id))}</View>
 {orders.map((g,i)=><View key={g.id} style={card}>
 <Text style={label}>{i+1} · {a?g.name_ar:g.name_en} · {g.trip_direction==='to_school'?t('إلى المدرسة','To school'):t('إلى البيت','To home')}</Text>
 {i>0&&act(t('تقديم جولة واحدة','Move up'),()=>move(i))}
 {btn(t('طلاب المجموعة','Group students'),async()=>{
 const version=epoch.current;B(true);
 try{
 const result=await rpc('sb_get_available_students_v1',{p_group_id:g.id});
 if(epoch.current!==version)return;
 const list=result.students.filter((x:R)=>x.selected||!x.assigned_elsewhere).sort((x:R,y:R)=>x.stop_order-y.stop_order);
 H(g.id);put('list',list);S(list.filter((x:R)=>x.selected).map((x:R)=>x.student_id));
 }catch{Alert.alert(t('تعذر تحميل القائمة','Roster unavailable'))}finally{B(false)}
 })}
 {form===g.id&&<>
 {field('search',t('بحث بالاسم','Search by name'))}
 <Text style={label}>{t('ترتيب التوقف حسب الاختيار','Stop order follows selection')} · {members.length}</Text>
 {(values.list??[]).filter((x:R)=>String(x.full_name).toLowerCase().includes((values.search??'').toLowerCase())).map((x:R)=>{
 const id=x.student_id,idx=members.indexOf(id);
 return btn((idx<0?'':(idx+1)+' · ')+x.full_name,()=>S(ids=>ids.includes(id)?ids.filter(y=>y!==id):[...ids,id]),idx>=0,id)
 })}
 {members.length>0&&act(t('حفظ طلاب المجموعة','Save roster'),()=>rpc('sb_set_group_students_v1',{p_group_id:g.id,p_student_ids:members}))}
 </>}</View>)}
 <View style={card}>
 {field('number',t('رقم المجموعة الجديدة','New group number'),true)}
 {field('ar',t('الاسم العربي','Arabic name'))}{field('en',t('الاسم الإنجليزي','English name'))}
 {pick('direction',[['to_school',t('إلى المدرسة','To school')],['to_home',t('إلى البيت','To home')]])}
 {act(t('إضافة مجموعة','Add group'),()=>{const n=numeric(needed('number'),true);if(!Number.isInteger(n))throw Error('INVALID');
 return rpc('sb_save_trip_group_v1',{p_route_id:needed('route'),p_group_number:n,p_trip_period:needed('period'),p_trip_direction:needed('direction'),p_name_ar:needed('ar'),p_name_en:needed('en')})})}
 </View></>}
 </>}
 {tab==='replacement'&&!features.ready&&<Text style={label}>{t('الطلبات للمتابعة فقط. تنفيذ البديل غير مفعل على الخادم.','Requests only. Dispatch of replacement vehicles is disabled on the server.')}</Text>}
 {driver&&data.buses&&<View style={card}>
 {busPick}
 {tab==='maintenance'?<>
 {pick('kind',[['periodic',t('دورية','Periodic')],['mechanical',t('ميكانيك','Mechanical')],['electrical',t('كهرباء','Electrical')],['tires',t('إطارات','Tires')],['oil',t('زيت','Oil')],['brakes',t('فرامل','Brakes')],['accident',t('حادث','Accident')],['other',t('أخرى','Other')]])}
 {pick('priority',[['normal',t('عادية','Normal')],['urgent',t('عاجلة','Urgent')],['critical',t('حرجة','Critical')]])}
 {field('description',t('وصف العطل','Description'))}{field('cost',t('التكلفة المتوقعة','Estimate'),true)}{field('km',t('قراءة العداد بالكيلومتر','Odometer km'),true)}
 {switcher('unavailable',t('الحافلة خارج الخدمة','Vehicle unavailable'))}
 {act(t('إرسال طلب صيانة','Request maintenance'),()=>rpc('sb_driver_create_maintenance_v1',{p_bus_id:needed('bus'),p_maintenance_type:needed('kind'),p_priority:needed('priority'),p_description:needed('description'),p_estimated_cost:numeric(needed('cost')),p_odometer_km:numeric(needed('km')),p_vehicle_unavailable:!!values.unavailable}))}
 </>:<>
 {pick('route',(data.routes??[]).filter((r:R)=>r.bus_id===values.bus).map((r:R)=>[r.id,r.name]))}
 {pick('period',[...periods,['both',t('الفترتان','Both')]])}
 {field('from',t('من YYYY-MM-DD','From YYYY-MM-DD'))}{field('to',t('حتى YYYY-MM-DD','To YYYY-MM-DD'))}{field('reason',t('سبب الاستبدال','Reason'))}
 {act(t('إرسال طلب بديل','Request replacement'),()=>rpc('sb_driver_request_replacement_v1',{p_bus_id:needed('bus'),p_route_id:needed('route'),p_period:needed('period'),p_reason:needed('reason'),...dates(needed('from'),needed('to'))}))}
 </>}</View>}
 {tab==='fuel'&&data.rows?.length>0&&<FuelTotal rows={data.rows} a={a}/>}
 {tab==='fuel'&&<Text style={label}>{t('اللترات = كم معتمدة × معدل الحافلة ÷ ١٠٠. التكلفة = اللترات × سعر اللتر يوم الجولة.','Liters = approved km × rate / 100. Cost = liters × price on trip date.')}</Text>}
 {data.rows?.length===0&&<View style={{...card,paddingVertical:30,alignItems:'center'}}><View style={{backgroundColor:c.surface2,padding:20,borderRadius:60}}><Ionicons name={tab==='replacement'?'bus':'clipboard'} size={46} color="#2784c3"/><Ionicons style={{position:'absolute',bottom:0,right:0}} name="checkmark-circle" size={28} color="#129c67"/></View><Text style={{...label,fontWeight:'900',fontSize:18}}>{t('لا توجد سجلات','No records')}</Text></View>}
 {(data.rows??[]).map((r:R)=>{
 const pending=r.status==='pending_review',maintenance=tab==='maintenance';
 const decide=(action:string)=>rpc('sb_fleet_decide_maintenance_v1',{p_request_id:r.id,p_action:action,p_notes:values.note||null,p_cost:['approve','complete'].includes(action)?numeric(needed('cost')):null,p_workshop:values.workshop||null,p_ready:!!values.ready});
 return <View key={r.id} style={{...card,borderStartColor:pending||r.status==='pending'?'#e8a521':'#428883',borderStartWidth:4}}>
 {(pending||r.status==='pending')&&<Text style={{...label,color:c.text,fontWeight:'900'}}>{t('◷ بانتظار المراجعة','◷ Awaiting review')}</Text>}
 {documents&&btn(selection.includes(r.id)?t('✓ محدد','✓ Selected'):t('تحديد للتصدير','Select for export'),()=>select(v=>v.includes(r.id)?v.filter(x=>x!==r.id):[...v,r.id]),selection.includes(r.id))}
 <Text style={{...label,fontWeight:'800'}}>{r.bus_number??r.original_bus_number} · {r.trip_date??r.request_number??r.starts_on} · {r.status}</Text>
 <Text style={label}>{r.driver_name} {r.route_name} {r.description??r.reason} {r.ends_on}</Text>
 {tab==='fuel'&&<>
 <Text style={label}>GPS {fuelValue(r.gps_distance_km)} km · {r.gps_coverage_percent??'—'}%</Text>
 <Text style={label}>{fuelValue(r.approved_distance_km)} km · {fuelValue(r.estimated_liters)} L · {t('التكلفة','Cost')} {fuelValue(r.fuel_amount)}</Text>
 {pending&&fuelPreview(r)&&<Text style={{...label,fontWeight:'800'}}>{t('التقدير قبل الاعتماد','Before approval')} · {fuelPreview(r)?.liters.toFixed(3)} L · {fuelPreview(r)?.amount.toFixed(3)} JOD</Text>}
 {pending&&fuelMissing(r)&&<Text style={label}>{t('راجع نوع الوقود ومعدل الباص الفعلي والسعر الساري بتاريخ الرحلة في إعداد الوقود. استكمل فقط بعد التأكد من تطابق المعدل التاريخي.','Check actual bus fuel, rate and price on trip date. Fill only after confirming the historical rate.')}</Text>}
 {pending&&(fuelMissing(r)?features['fuel.configure']&&act(t('استكمال البيانات دون اعتماد','Fill without approval'),()=>rpc('sb_fleet_repair_pending_mileage_v1',{p_mileage_id:r.id})):features['fuel.approve']&&btn(t('مراجعة المسافة','Review mileage'),()=>openRow(r)))}
 {form===r.id&&<>{field('km',t('المسافة الفعلية كم','Actual km'),true)}{field('note',t('سبب التعديل أو نقص التغطية','Reason for adjustment or low coverage'))}
 {act(t('اعتماد المسافة','Approve mileage'),()=>rpc('sb_fleet_approve_mileage_v1',mileage(r,needed('km'),values.note??'')))}</>}
 </>}
 {maintenance&&<Text style={label}>{t('المتوقع / المعتمد / الفعلي','Estimate / approved / actual')} · {fuelValue(r.estimated_cost)} / {fuelValue(r.approved_cost)} / {fuelValue(r.actual_cost)}</Text>}
 {!driver&&maintenance&&((r.status==='pending'&&features['maintenance.approve'])||(['approved','in_progress'].includes(r.status)&&features['maintenance.complete']))&&<>
 {btn(t('قرار الصيانة','Maintenance decision'),()=>openRow(r))}
 {form===r.id&&<>
 {field('note',t('ملاحظات','Notes'))}
 {r.status==='approved'?<>{field('workshop',t('الورشة','Workshop'))}{act(t('بدء العمل','Start work'),()=>decide('start'))}</>:<>
 {field('cost',t('التكلفة','Cost'),true)}
 {r.status==='pending'?<>{act(t('اعتماد','Approve'),()=>decide('approve'))}{act(t('رفض مع السبب','Reject with reason'),()=>{needed('note');return decide('reject')})}</>:<>
 {switcher('ready',t('الحافلة جاهزة','Vehicle ready'))}{act(t('إكمال الصيانة','Complete'),()=>decide('complete'))}</>}
 </>}
 </>}
 </>}
 {!driver&&tab==='replacement'&&features.ready&&features['replacement.approve']&&r.status==='pending'&&<>
 {btn(t('مراجعة البديل','Review replacement'),()=>openRow(r))}
 {form===r.id&&<>{busPick}{pick('driver',(data.drivers??[]).map((x:R)=>[x.id,x.full_name]))}{field('note',t('ملاحظات','Notes'))}
 {act(t('اعتماد البديل مع المشرف الأصلي','Approve with original supervisor'),()=>rpc('sb_fleet_decide_replacement_v1',{p_request_id:r.id,p_action:'approve',p_bus_id:needed('bus'),p_driver_id:needed('driver'),p_teacher_mode:'original',p_notes:values.note||null}))}</>}
 </>}
 </View>
 })}
 </>}
 </ScrollView>
 <View style={{...line,justifyContent:'space-between',paddingTop:6}}>
 <View style={{flex:1,marginHorizontal:54}}>{btn(t('تحديث','Refresh'),()=>Rerun(n=>n+1))}</View>

 </View>
 {tab&&user&&<PageTour key={tab} account={user.role+'.'+user.id} screen={'fleet-'+tab} tip={tips[tab]}/>}
 </SafeAreaView></Modal>
 </View>
}

export function FuelTotal({rows,a}:{rows:R[];a:boolean}){
 const totals=new Map<string,R>();
 for(const r of rows){
  if(!r.bus_id||['rejected','cancelled'].includes(r.status))continue;
  const sum=totals.get(r.bus_id)??{bus:r.bus_number,gps:null,km:null,n:0};
  if(r.gps_distance_km!=null)sum.gps=(sum.gps??0)+Number(r.gps_distance_km);
  if(r.approved_distance_km!=null)sum.km=(sum.km??0)+Number(r.approved_distance_km);
  sum.n++;totals.set(r.bus_id,sum);
 }
 const pending=rows.filter(r=>r.status==='pending_review');
 const estimates=pending.map(r=>fuelPreview(r)).filter(x=>x!=null);
 const sum=(k:'km'|'amount'|'liters')=>estimates.reduce((n,r)=>n+(r?.[k]??0),0).toFixed(3);
 const due=rows.filter(r=>r.status==='approved').reduce((n,r)=>n+Number(r.fuel_amount??0),0);
 return <View style={{padding:16,borderRadius:18,backgroundColor:'#063753',gap:8}}>
 {[...totals].map(([id,b])=><Text key={id} style={{color:'white',textAlign:a?'right':'left',lineHeight:23}}>{a?'باص ':'Bus '}{b.bus} · {b.n} {a?'جولات':'trips'} · GPS {fuelValue(b.gps)} km · {a?'معتمد':'Approved'} {fuelValue(b.km)} km</Text>)}
 <Text style={{color:'#ffcd5a',fontWeight:'900',textAlign:a?'right':'left',fontSize:17}}>{a?'المستحق المعتمد غير المدفوع':'Approved and unpaid'} · {due.toFixed(3)} JOD</Text>
 {!!pending.length&&<Text style={{color:'white',lineHeight:23,textAlign:a?'right':'left'}}>{a?'تقدير الجولات بانتظار الاعتماد':'Estimated pending trips'} · {estimates.length}/{pending.length}{'\n'}{estimates.length?sum('km')+' km  ·  '+sum('liters')+' L  ·  '+sum('amount')+' JOD':'—'}</Text>}
 {estimates.length<pending.length&&<Text style={{color:'#ffdb85'}}>{a?'استُبعدت الجولات التي تنقصها مسافة أو معدل أو سعر.':'Incomplete mileage, rates or prices excluded.'}</Text>}
 </View>
}
