import {pinFor} from './liveSession';
import {supabase} from '../lib/supabase';

export function period(offset:number,now=new Date()){
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Amman'}).format(now);
  const [year,month]=day.split('-').map(Number);
  const date=(d:number)=>new Date(Date.UTC(year,month-1+offset,d)).toISOString().slice(0,10);
  return {p_from:date(1),p_to:offset===0?day:new Date(Date.UTC(year,month+offset,0)).toISOString().slice(0,10)};
}

export function fuelValue(value:unknown){
  return value==null||value===''||!Number.isFinite(Number(value))?'—':Number(value).toFixed(3);
}

export async function driverFuel(id:string,offset:number){
  const range=period(offset);
  const token=pinFor('driver',id);
  const {data,error}=await supabase.rpc('sb_driver_fuel_report_v1',{...range,p_token:token});
  if(error)throw error;
  if(pinFor('driver',id)!==token)throw Error('SESSION_CHANGED');
  if(!data||data.error||data.ok===false)throw Error('FUEL_UNAVAILABLE');
  if(!Array.isArray(data.rows))throw Error('INVALID_FUEL_REPORT');
  const rows=data.rows as Record<string,any>[];
  const approved=rows.some(row=>row.approved_distance_km!=null);
  return {range,rows,liters:fuelValue(approved?data.estimated_liters:null),
    km:fuelValue(approved?data.approved_distance_km:null),pending:Number(data.pending_count??0),
    payable:fuelValue(data.payable_amount),paid:fuelValue(data.paid_amount)};
}
