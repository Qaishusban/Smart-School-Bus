import {pinFor} from './liveSession';
import {supabase} from '../lib/supabase';
import type {DriverTripContext,DriverTripPosition,DriverRouteStudent} from './driverTripService';

export function ammanMode(date=new Date()):'to_school'|'to_home'{
  const hour=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',hour:'2-digit',hourCycle:'h23'}).format(date);
  return Number(hour)<12?'to_school':'to_home';
}
export async function driverRpc(name:string,args:Record<string,unknown>={},id?:string){
  const token=pinFor('driver',id);
  const {data,error}=await supabase.rpc(name,{...args,p_token:token});
  if(error)throw error;
  if(pinFor('driver',id)!==token||data?.ok!==true) throw Error(data?.error||'ROUND_UNAVAILABLE');
  return data;
}
export async function restore(driverId?:string,busId?:string|null,routeId?:string|null){
 const data=await driverRpc('driver_restore_round_v2',{},driverId);
 if(data.active&&((driverId&&data.trip.driver_id!==driverId)||(busId&&data.trip.bus_id!==busId)||(routeId&&data.trip.route_id!==routeId)))throw Error('ROUND_CONTEXT_CHANGED');
 return data;
}
const coords=(p?:DriverTripPosition|null)=>({p_lat:p?.latitude??null,p_lng:p?.longitude??null});
export async function beginRound(c:DriverTripContext,p?:DriverTripPosition|null){
 const current=await restore(c.driverId,c.busId,c.routeId);
 if(current.active)return current.trip.event;
 const next=await driverRpc('driver_next_bus_round_v1',{p_bus_id:c.busId},c.driverId);
 if(!next.has_next&&next.reason!=='NO_CONFIGURED_GROUPS')throw Error(next.reason||'NO_NEXT_ROUND');
 if(next.route_id&&next.route_id!==c.routeId)throw Error('NEXT_ROUTE_CHANGED');
 const mode=next.round_direction??ammanMode();
 const res=await driverRpc('driver_start_round_v2',{p_bus_id:c.busId,p_route_id:c.routeId,p_round_period:next.round_period??(mode==='to_school'?'morning':'afternoon'),p_round_direction:mode,p_group_id:next.group_id??null,...coords(p)},c.driverId);
 return res.event;
}
export async function roundAction(c:DriverTripContext,name:string,args:Record<string,unknown>){
 const round=await restore(c.driverId,c.busId,c.routeId);
 if(!round.active)throw Error('ROUND_NOT_ACTIVE');
 return driverRpc(name,{...args,p_round_id:round.round_id},c.driverId);
}
export async function finishRound(c:DriverTripContext,p?:DriverTripPosition|null){
 const res=await roundAction(c,'driver_end_round_v2',coords(p));return res.event;
}
export function roster(data:any,legacy:DriverRouteStudent[]):DriverRouteStudent[]{
 if(!data.active)return legacy;
 return data.students.map((row:any)=>{
   const old=legacy.find(x=>x.student_id===row.student_id);
   return {...old,route_student_id:old?.route_student_id??row.student_id,route_id:data.trip.route_id,student_id:row.student_id,
     order_index:row.order_index,student:{...old?.student,...row,id:row.student_id},parent_id:old?.parent_id??null,parent_name:old?.parent_name??null,parent_phone:old?.parent_phone??null,
     latest_status:row.attendance_status??null,latest_status_at:row.attendance_at??null,instruction_status:row.exclusion_reason??null,
     instruction_note:old?.instruction_note??null,is_excluded:row.is_excluded===true};
 });
}

// A native subscription can resolve after logout, unmount or a vehicle change.
export function driverWatch() {
  let generation=0;
  let release:(()=>void)|undefined;
  function stop(){
    generation++;
    const old=release;
    release=undefined;
    old?.();
  }
  async function start(driverId:string, register:(current:()=>boolean)=>Promise<()=>void>){
    stop();
    const version=generation;
    const token=pinFor('driver',driverId);
    function current(){
      if(version!==generation)return false;
      try{return pinFor('driver',driverId)===token;}catch{return false;}
    }
    const remove=await register(current);
    if(!current())remove();
    else release=remove;
  }
  return {start,stop};
}
