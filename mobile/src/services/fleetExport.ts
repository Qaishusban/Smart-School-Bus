import * as FS from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
type Row=Record<string,any>;
const fields=[
 ['request_number','رقم الطلب','Request'],['trip_date','التاريخ','Date'],['bus_number','الحافلة','Bus'],['original_bus_number','الأصلية','Original bus'],['replacement_bus_number','البديلة','Replacement'],['driver_name','السائق','Driver'],['replacement_driver_name','السائق البديل','Substitute'],['route_name','المسار','Route'],['starts_on','من','From'],['ends_on','إلى','To'],['trip_period','الفترة','Period'],['reason','السبب','Reason'],['maintenance_type','الصيانة','Maintenance'],['description','الوصف','Description'],['priority','الأولوية','Priority'],['workshop','الورشة','Workshop'],['estimated_cost','التقدير','Estimate'],['approved_cost','المعتمد','Budget'],['actual_cost','الفعلي','Cost'],['fuel_type','الوقود','Fuel'],['gps_distance_km','كم GPS','GPS km'],['gps_coverage_percent','التغطية %','Coverage %'],['approved_distance_km','كم معتمدة','Approved km'],['liters_per_100km','لتر / 100 كم','L / 100 km'],['price_per_liter','سعر اللتر','Unit price'],['estimated_liters','لترات','Liters'],['fuel_amount','التكلفة','Fuel cost'],['status','الحالة','Status'],['notes','ملاحظات','Notes']
];
export async function exportFleet(rows:Row[],school:string,title:string,ar:boolean,mode:string){
 const cols=fields.filter(([k])=>rows.some(r=>r[k]!=null));
 const headers=cols.map(c=>c[ar?1:2]),body=rows.map(r=>cols.map(([k])=>r[k]??'—'));
 const date=new Date().toISOString().slice(0,10);
 if(!rows.length||!cols.length)throw Error();
 if(mode==='xlsx'){
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([['Smart School Bus',school,title,date],headers,...body]);
  ws['!cols']=cols.map(()=>({wch:22}));XLSX.utils.book_append_sheet(wb,ws,'Fleet');
  const uri=FS.cacheDirectory+'Fleet-'+Date.now()+'.xlsx';
  await FS.writeAsStringAsync(uri,XLSX.write(wb,{type:'base64',bookType:'xlsx'}),{encoding:FS.EncodingType.Base64});
  try{await Sharing.shareAsync(uri,{mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',UTI:'org.openxmlformats.spreadsheetml.sheet'})}finally{await FS.deleteAsync(uri,{idempotent:true})}return
 }
 const esc=(v:unknown)=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const html='<html dir="'+(ar?'rtl':'ltr')+'"><meta charset="utf-8"><style>@page{size:A4;margin:15mm}body{font:14px Arial;color:#10334a}article+article{break-before:page}header{border-bottom:4px solid #efaf28;padding:15px 0}b{color:#116079}table{width:100%;border-collapse:collapse}td,th{padding:8px;border:1px solid #d8e2e8;text-align:start;overflow-wrap:anywhere}th{background:#edf4f8;width:34%}tr{break-inside:avoid}footer{margin-top:40px;border-top:1px solid;padding-top:10px}</style>'+body.map((r,i)=>'<article><header><b>SMART SCHOOL BUS　 /　'+esc(school)+'</b><h2>'+esc(title)+'</h2>'+date+'　·　'+(i+1)+' / '+rows.length+'</header><table>'+r.map((v,k)=>'<tr><th>'+esc(headers[k])+'</th><td>'+esc(v)+'</td></tr>').join('')+'</table><footer>'+(ar?'مراجعة الإدارة وتوقيعها':'Management review and signature')+'</footer></article>').join('')+'</html>';
 if(mode==='print')return Print.printAsync({html});
 const {uri}=await Print.printToFileAsync({html});
 try{await Sharing.shareAsync(uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf'})}finally{await FS.deleteAsync(uri,{idempotent:true})}
}
