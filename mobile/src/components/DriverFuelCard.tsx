import {fuelPreview} from '../services/fleetActions';
import {FuelTotal} from './FleetDesk';
import {anchor} from './PageTour';
import {pinFor} from '../services/liveSession';
import {supabase} from '../lib/supabase';
import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {driverFuel,fuelValue} from '../services/driverFuel';
import {useAppTheme} from '../theme/ThemeContext';
import AppCard from './ui/AppCard';

export default function DriverFuelCard({id,rtl}:{id:string;rtl:boolean}){
  const {theme}=useAppTheme();
  const c=theme.colors;
  const t=(ar:string,en:string)=>rtl?ar:en;
  const line={flexDirection:rtl?'row-reverse' as const:'row' as const,alignItems:'center' as const,gap:10};
  const label={color:c.text,textAlign:rtl?'right' as const:'left' as const};
  const [allowed,permit]=useState<boolean|null>();
  const [attempt,again]=useState(0);
  useEffect(()=>{
    let live=true;
    async function check(){
      try {
        const token=pinFor('driver',id);
        const {data,error}=await supabase.rpc('sb_driver_fleet_features_v1',{p_token:token});
        if(live)permit(!error&&typeof data?.fuel==='boolean'&&pinFor('driver',id)===token?data.fuel:null);
      } catch {if(live)permit(null)}
    }
    void check();
    const timer=setInterval(check,120000);
    return ()=>{live=false;clearInterval(timer)};
  },[id,attempt]);
  const [open,toggle]=useState(false);
  const [month,choose]=useState(0);
  const [refresh,retry]=useState(0);
  const [limit,more]=useState(5);
  const [result,set]=useState<Awaited<ReturnType<typeof driverFuel>>|null>();
  useEffect(()=>{
    if(!allowed)return;
    let active=true;
    set(undefined);more(5);
    driverFuel(id,month).then(data=>{if(active)set(data)}).catch(()=>{if(active)set(null)});
    return ()=>{active=false};
  },[allowed,id,month,refresh]);
  if(allowed===null)return <Pressable accessibilityRole="button" style={{padding:16}} onPress={()=>{permit(undefined);again(x=>x+1)}}><Text style={label}>{t('تعذر التحقق من خدمة الوقود. اضغط لإعادة المحاولة','Fuel access unavailable. Tap to retry')}</Text></Pressable>;
  if(!allowed)return null;
  const provisional=result?.rows.map(r=>fuelPreview(r)).filter(x=>x!=null)??[];
  const summary=provisional.length?t('تقديري · ','Estimate · ')+provisional.reduce((n,x)=>n+(x?.km??0),0).toFixed(2)+' km · '+provisional.reduce((n,x)=>n+(x?.amount??0),0).toFixed(3)+' JOD':null;
  return <AppCard style={{marginVertical:14}}>
    <Pressable ref={anchor('fuel')} accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>{if(open)choose(0);toggle(!open)}}
      style={({pressed})=>({...line,backgroundColor:'#093952',padding:16,borderRadius:18,overflow:'hidden',transform:[{scale:pressed?.985:1}]})}>
      <View pointerEvents="none" style={{position:'absolute',width:146,height:146,borderRadius:73,borderWidth:20,borderColor:'#FFFFFF0E',right:30,top:-72}}/>
      <Ionicons name="speedometer-outline" color="#FFD273" size={28}/>
      <View style={{flex:1}}>
        <Text style={{...label,color:'#fff',fontSize:17,fontWeight:'800'}}>{t('المسافة والوقود','Mileage & fuel')}</Text>
        <Text style={{...label,color:'#C6E7F2'}}>{summary?summary:result?.rows.length?`${result.liters} ${t('لتر','L')}  ·  ${result.km} ${t('كم','km')}`:t('ملخص الشهر · عرض التفاصيل','This month · Details')}</Text>
      </View>
      <Ionicons name={open?'chevron-up':'chevron-down'} color="#fff" size={18}/>
    </Pressable>
    {open&&<View style={{gap:14,marginTop:14}}>
      <View style={line}>
        {[0,-1].map(m=><Pressable key={m} accessibilityRole="button" accessibilityState={{selected:m===month}}
          onPress={()=>{if(m!==month){set(undefined);choose(m)}}}
          style={{flex:1,minHeight:44,justifyContent:'center',backgroundColor:m===month?c.accent:c.surface2,borderRadius:14}}>
          <Text style={{color:m===month?'#09283C':c.text,textAlign:'center',fontWeight:'700'}}>{m===0?t('هذا الشهر','This month'):t('الشهر السابق','Last month')}</Text>
        </Pressable>)}
        <Pressable accessibilityRole="button" accessibilityLabel={t('تحديث','Refresh')} onPress={()=>retry(x=>x+1)} style={{padding:12}}>
          <Ionicons name="refresh" size={20} color={c.primary}/>
        </Pressable>
      </View>
      <Text style={{...label,color:c.textSecondary}}>{t('GPS مسافة مسجّلة وليست معتمدة. اللترات = المسافة المعتمدة × معدل الباص ÷ ١٠٠. التكلفة = اللترات × سعر يوم الرحلة.','GPS is measured distance. Liters = approved km × rate / 100. Cost = liters × trip-day price.')}</Text>
      {result===undefined?<ActivityIndicator color={c.primary}/>:!result?<Text style={label}>{t('التقرير غير متاح. تحقق من الاتصال وتفعيل خدمة الوقود.','Report unavailable. Check connectivity and fuel access.')}</Text>:
        !result.rows.length?<Text style={label}>{t('لا توجد جولات محتسبة لهذه الفترة. قد تستغرق المعالجة عدة دقائق.','No processed trips for this period. Processing can take several minutes.')}</Text>:<>
        <FuelTotal rows={result.rows} a={rtl}/>
        <View style={{...line,flexWrap:'wrap'}}>
          {[[t('كم معتمدة','Approved km'),result.km],[t('لترات','Liters'),result.liters],[t('مستحق','Payable'),result.payable],[t('مدفوع','Paid'),result.paid]].map(([key,value])=>
            <View key={key} style={{flexGrow:1,flexBasis:'43%',backgroundColor:c.surface2,padding:12,borderRadius:16}}>
              <Text style={{...label,color:c.textSecondary}}>{key}</Text>
              <Text style={{...label,fontSize:18,fontWeight:'800',fontVariant:['tabular-nums']}}>{value}</Text>
            </View>)}
        </View>
        <Text style={label}>{t('بانتظار المراجعة','Pending review')} · {result.pending}</Text>
        {result.rows.slice(0,limit).map(row=><View key={row.id} style={{borderTopWidth:1,borderColor:c.border,paddingTop:12,gap:4}}>
          <Text style={{...label,fontWeight:'700'}}>{row.route_name} · {row.bus_number} · {row.trip_date}</Text>
          <Text style={{...label,color:c.textSecondary}}>GPS {fuelValue(row.gps_distance_km)} km · {t('التغطية','Coverage')} {row.gps_coverage_percent??'—'}%</Text>
          <Text style={label}>{row.status==='pending_review'?t('بانتظار اعتماد المسافة','Distance pending approval'):
            fuelValue(row.approved_distance_km)+' km · '+fuelValue(row.estimated_liters)+' L · '+t('التكلفة','Cost')+' '+fuelValue(row.fuel_amount)}</Text>
        </View>)}
        {result.rows.length>limit&&<Pressable accessibilityRole="button" onPress={()=>more(n=>n+5)} style={{padding:12}}><Text style={label}>{t('عرض المزيد','Show more')}</Text></Pressable>}
      </>}
    </View>}
  </AppCard>;
}
