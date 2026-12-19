export const alerts=['traffic','delay','breakdown','accident','emergency','behavior','other'];
export function fuelMissing(row:Record<string,any>){
 return !row.fuel_type||row.liters_per_100km==null||row.price_per_liter==null;
}
export function numeric(input:string,positive=false){
 const value=input.trim().replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace('٫','.');
 if(!/^\d+(\.\d+)?$/.test(value)||!Number.isFinite(+value)||(positive&&+value<=0))throw Error('INVALID_NUMBER');
 return +value;
}
export function dates(from:string,to:string){
 for(const d of [from,to])if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw Error('INVALID_DATE');
 if(from>to)throw Error('INVALID_DATE');
 return {p_from:from,p_to:to};
}
export function mileage(row:Record<string,any>,km:string,note:string){
 if(row.status!=='pending_review'||fuelMissing(row))throw Error('MILEAGE_LOCKED');
 const distance=numeric(km);
 if((row.gps_distance_km==null||distance!==Number(row.gps_distance_km)||Number(row.gps_coverage_percent??0)<80)&&!note.trim())throw Error('REVIEW_REASON_REQUIRED');
 return {p_mileage_id:row.id,p_approved_km:distance,p_notes:note.trim()||null};
}
export function ordered(groups:any[],route:string,period:string){
 return groups.filter(g=>g.is_active===true&&g.route_id===route&&g.trip_period===period).sort((a,b)=>(a.execution_order??a.group_number)-(b.execution_order??b.group_number));
}

export function fuelPreview(r:Record<string,any>){
 const km=Number(r.gps_distance_km), rate=Number(r.liters_per_100km), price=Number(r.price_per_liter);
 if(r.status!=='pending_review'||fuelMissing(r)||r.gps_distance_km==null||r.gps_distance_km===''||![km,rate,price].every(Number.isFinite)||km<0||rate<=0||price<=0)return null;
 const round=(n:number)=>Math.round((n+Number.EPSILON)*1000)/1000;
 return {km,liters:round(km*rate/100),amount:round(km*rate*price/100)};
}
