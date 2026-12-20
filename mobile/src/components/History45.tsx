import React,{useState,useEffect,useRef} from 'react';
import {BackHandler,View,ScrollView,Pressable,Text,TextInput,Alert} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLanguage} from '../i18n/LanguageContext';
import {useAppTheme} from '../theme/ThemeContext';
import {supabase} from '../lib/supabase';
import {pinFor} from '../services/liveSession';
import {period} from '../services/driverFuel';
import {dates} from '../services/fleetActions';
import * as FS from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import Banner45 from './Banner45';
type Entry={student_id:string;student:string;period:string;day:string;round_number:number;bus_number:string;status:string;at_time:string};
export default function History45({id,school,open,close}:{id:string;school:string;open:boolean;close:()=>void}){
 const {theme:{colors:c}}=useAppTheme(),{isRTL:a}=useLanguage(),t=(ar:string,en:string)=>a?ar:en;
 const [from,F]=useState(period(0).p_from),[to,T]=useState(period(0).p_to),[shift,P]=useState(''),[student,S]=useState(''),[query,Q]=useState('');
 const [rows,R]=useState<Entry[]>(),[busy,B]=useState(false),[limit,L]=useState(30);
 const epoch=useRef(0);
 const [event,select]=useState('');
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{close();return true});return ()=>sub.remove()},[close]);
 useEffect(()=>{epoch.current++;R(undefined);S('');Q('');B(false);return ()=>{epoch.current++}},[open,id]);
 const label={color:c.text,textAlign:a?'right' as const:'left' as const,fontWeight:'700' as const};
 const line={flexDirection:a?'row-reverse' as const:'row' as const,flexWrap:'wrap' as const,gap:8};
 const input={...label,padding:12,borderRadius:13,borderWidth:1,borderColor:c.border,backgroundColor:c.surface};
 const btn=(name:string,fn:()=>void,on=false,key=name)=><Pressable key={key} onPress={fn} disabled={busy} style={{...input,flexGrow:1,backgroundColor:on?'#ffc432':c.surface}}><Text style={{...label,color:on?'#06324e':c.text,textAlign:'center'}}>{name}</Text></Pressable>;
 const title=t('سجل حركة الطلاب','Student activity');
 const shifts:Record<string,string>={morning:t('صباحي','Morning'),afternoon:t('مسائي','Afternoon'),evening:t('مسائي','Evening')};
 const state:Record<string,string>={arrived:'وصل الباص',boarded:'تم الاستلام',delivered:'تم التوصيل',absent:'غياب',excused:'بعذر'};
 async function read(){
  try{dates(from,to);if(Date.parse(to)-Date.parse(from)>92*86400000)throw Error()}catch{return Alert.alert(t('أدخل تاريخين صحيحين لفترة لا تتجاوز ٩٣ يومًا','Enter a valid range up to 93 days'))}
  const n=epoch.current;B(true);R(undefined);S('');
  try{
   const token=pinFor('driver',id);
   const {data,error}=await supabase.rpc('sb_driver_attendance_history_v1',{p_token:token,p_from:from,p_to:to});
   if(error||!Array.isArray(data))throw error;
   if(epoch.current===n&&token===pinFor('driver',id)){R(data);L(30)}
  }catch(e:any){if(epoch.current===n)Alert.alert(e?.message?.includes('NARROW_RANGE')?t('قلّل المدة لعرض كل الحركات','Select a shorter period'):t('تعذر تحميل السجل. راجع صلاحية التقارير والحضور.','Check attendance and reports access.'))}
  finally{if(n===epoch.current)B(false)}
 }
 const filtered=(rows??[]).filter(r=>(!event||event===r.status)&&(!student||student===r.student_id)&&(!shift||shift===r.period||(shift==='afternoon'&&r.period==='evening'))).sort((x,y)=>y.day.localeCompare(x.day)||x.student_id.localeCompare(y.student_id)||Date.parse(x.at_time)-Date.parse(y.at_time));
 const names=Array.from(new Map((rows??[]).map(r=>[r.student_id,r.student])).entries());
 const values=(r:Entry)=>[r.day,shifts[r.period]??r.period,r.bus_number,r.round_number,r.student,a?state[r.status]??r.status:r.status,new Date(r.at_time).toLocaleTimeString('en-GB',{timeZone:'Asia/Amman'})].map(x=>String(x??'—'));
 async function share(pdf:boolean){
  const n=epoch.current;let uri='';B(true);
  try{
   const token=pinFor('driver',id);
   const check=await supabase.rpc('sb_driver_attendance_history_v1',{p_token:token,p_from:from,p_to:to});
   if(check.error||!Array.isArray(check.data)||JSON.stringify(check.data.map((r:Entry)=>[r.student_id,...values(r)]).sort())!==JSON.stringify(rows?.map(r=>[r.student_id,...values(r)]).sort()))throw Error();
   const heading=[school,title,from+' – '+to,shifts[shift]??t('الفترتان','Both'),String(filtered.length)];
   const grid=[a?['التاريخ','الفترة','باص','جولة','الطالب','الحالة','الوقت']:['Date','Shift','Bus','Round','Student','Event','Time'],...filtered.map(values)];
   if(pdf){
    const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const tr=(row:string[])=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>';
    const html='<html dir="'+(a?'rtl':'ltr')+'"><meta charset="utf-8"><style>@page{size:A4 landscape;margin:12mm}body{font:13px Arial;color:#08344d}header{border-bottom:4px solid #ffc342}table{width:100%;border-collapse:collapse}td{padding:7px;border:1px solid #cbdce6}thead{background:#073956;color:white}tr{break-inside:avoid}tr:nth-child(even){background:#f2f7fa}</style><header>SMART SCHOOL BUS<h2>'+heading.map(esc).join(' · ')+'</h2></header><table><thead>'+tr(grid[0])+'</thead><tbody>'+grid.slice(1).map(tr).join('')+'</tbody></table></html>';
    uri=(await Print.printToFileAsync({html,width:842,height:595})).uri;
   }else{
    const book=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([['Smart School Bus'],heading,...grid]);ws['!cols']=grid[0].map((_,i)=>({wch:i===4?32:18}));
    XLSX.utils.book_append_sheet(book,ws,'History');uri=FS.cacheDirectory+'History-'+Date.now()+'.xlsx';
    await FS.writeAsStringAsync(uri,XLSX.write(book,{type:'base64',bookType:'xlsx'}),{encoding:FS.EncodingType.Base64});
   }
   if(n===epoch.current&&token===pinFor('driver',id))await Sharing.shareAsync(uri,{mimeType:pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }catch{if(n===epoch.current)Alert.alert(t('حدّث السجل قبل إعادة التصدير','Refresh before exporting again'))}
  finally{if(uri)await FS.deleteAsync(uri,{idempotent:true}).catch(()=>{});if(n===epoch.current)B(false)}
 }
 return <SafeAreaView style={{flex:1,padding:16,backgroundColor:c.background}}>
 <Banner45 title={title} back={close} icon="clipboard"/>
 <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:12,paddingVertical:16}}>
 <Text style={label}>{t('حركات رحلاتك المسجّلة فقط · بتوقيت الأردن','Your recorded trip events · Jordan time')}</Text>
 <View style={line}>{[from,to].map((v,i)=><View key={i} style={{flex:1,gap:6}}><Text style={label}>{i?t('إلى','To'):t('من','From')}</Text><TextInput editable={!busy} style={input} value={v} placeholder="YYYY-MM-DD" onChangeText={x=>{R(undefined);(i?T:F)(x.replace(/[٠-٩]/g,y=>String(y.charCodeAt(0)-1632)))}}/></View>)}</View>
 <View style={line}>{['','morning','afternoon'].map(k=>btn(shifts[k]??t('الكل','All'),()=>P(k),shift===k))}</View>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>{['',...Object.keys(state)].map(k=>btn(k?(a?state[k]:k):t('كل الحركات','All events'),()=>select(k),event===k,'action-'+k))}</ScrollView>
 {btn(busy?'…':t('عرض الحركات','Load records'),read,true)}
 {rows&&<><TextInput placeholderTextColor={c.textSecondary} style={input} placeholder={t('ابحث ثم اختر الطالب','Find and select a student')} value={query} onChangeText={Q}/>
 <ScrollView horizontal contentContainerStyle={{gap:8}}>{btn(t('كل الطلاب','All students'),()=>S(''),!student)}{names.filter(([k,v])=>k===student||String(v).toLowerCase().includes(query.trim().toLowerCase())).map(([k,v])=>btn(v||'—',()=>S(k),student===k,k))}</ScrollView>
 <Text style={label}>{t('عدد الحركات','Events')} · {filtered.length}</Text>
 {!!filtered.length&&<View style={line}>{btn('PDF',()=>share(true),true)}{btn('Excel',()=>share(false),true)}</View>}
 {filtered.slice(0,limit).map((r,i)=><View key={i} style={{...input,gap:6,borderStartWidth:4,borderStartColor:r.status==='delivered'?'#09966c':'#eab328'}}><Text style={label}>{r.student} · {values(r)[5]} · {values(r)[6]}</Text><Text style={{...label,color:c.textSecondary}}>{values(r).slice(0,4).join(' · ')}</Text></View>)}
 {limit<filtered.length&&btn(t('المزيد','More'),()=>L(limit+30))}</>}
 </ScrollView></SafeAreaView>
}
