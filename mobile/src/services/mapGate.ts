type Row=Record<string,any>;
export function linkedRound(child:Row,parentId:string,school:string){
 const r=child.trackingRound,p=child.lastTrackingPoint;
 return !!school&&!!parentId&&child.parent?.id===parentId&&child.student?.school_id===school&&
 r?.active===true&&r.ok===true&&!!r.round_id&&r.school_id===school&&r.student_id===child.student.id&&
 !!r.bus_id&&r.bus_id===child.bus?.id&&p?.school_id===school&&p.bus_id===r.bus_id&&
 p.trip_event_id===r.round_id&&Date.parse(p.recorded_at)>=Date.parse(r.started_at);
}
export const starts=['start','started','trip_start','trip_started','round_start','round_started','start_trip'];
export const boundaries=[...starts,'end','ended','trip_end','trip_ended','round_end','round_ended','end_trip','trip_completed','completed','trip_cancelled','cancelled'];
export function liveForRoute(event:Row|null,point:Row|null,route:string,bus:string,school:string){
 return !!route&&!!bus&&!!school&&!!event?.id&&starts.includes(event.type)&&event.bus_id===bus&&event.school_id===school&&
 event.route_id===route&&point?.bus_id===bus&&Date.parse(point.updated_at)>=Date.parse(event.created_at);
}
