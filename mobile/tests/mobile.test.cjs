const test=require('node:test'), assert=require('node:assert/strict');
const ts=require('typescript'),fs=require('node:fs'),path=require('node:path');
const load=(file,deps)=>{
  const source=fs.readFileSync(path.join(__dirname,'../src',file+'.ts'),'utf8');
  const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}});
  const result={};
  Function('exports','require',outputText)(result,name=>{
    if(!(name in deps)) throw Error('Unexpected module '+name);
    return deps[name];
  });
  return result;
};
const id='12345678-4321-4000-8000-000000000001';
function setup(){
 const calls=[],store=new Map(),history=[];
 const supabase={rpc:async(n,a)=>{calls.push([n,a]);return {data:{ok:true,role:'parent',user_id:id,school_id:'A',request:{id:1},preferences:a.p_preferences}}}};
 const notifications={getPermissionsAsync:async()=>({status:'granted'}),setNotificationHandler(){},getExpoPushTokenAsync:async()=>({data:'mock'}),clearLastNotificationResponseAsync:async()=>{},getLastNotificationResponseAsync:async()=>({notification:{request:{identifier:'one',content:{data:{recipient_role:'teacher',recipient_linked_id:id,school_id:'A'}}}}})};
 const ref={isReady:()=>true,getRootState:()=>({routeNames:['RoleSelection']}),dispatch:x=>history.push(x)};
 const deps={'../lib/supabase':{supabase},'expo-constants':{expoConfig:{extra:{eas:{projectId:'test'}},ios:{buildNumber:'20'}}},'expo-secure-store':{setItemAsync:async(k,v)=>store.set(k,v),getItemAsync:async k=>store.get(k),deleteItemAsync:async k=>store.delete(k)},'expo-crypto':{getRandomBytesAsync:async n=>require('node:crypto').randomBytes(n)},'expo-notifications':notifications,'react-native':{Platform:{OS:'ios'}},'@react-navigation/native':{CommonActions:{navigate:x=>x},createNavigationContainerRef:()=>ref}};
 deps['../lib/sessionTransport']=load('lib/sessionTransport',{});
 const session=deps['./liveSession']=load('services/liveSession',deps);
 const nav=deps['../navigation/navigationRef']=load('navigation/navigationRef',deps);
 const push=load('services/pushNotificationService',deps);
 return {session,nav,push,notifications,calls,ref,history,deps,supabase};
}
for(const role of ['driver','teacher','parent','school_admin']){
 test(role+' device registration and logout',async()=>{
  const {session,push,calls}=setup(),user={role,id};
  const token=role==='school_admin'?null:'test-session';
  if(token)session.setActivePin(user,token);
  assert.equal((await push.registerForPushNotifications(user)).saved,true);
  await push.deactivatePushForUser(user,token);
  assert.deepEqual(calls.map(x=>x[0]),['enroll_push_device_v1','register_push_device_v2','unregister_push_device_v2']);
  const credential=calls[0][1];
  assert.match(credential.p_device_id,/^sb2_[a-f0-9]{32}$/);
  assert.match(credential.p_device_secret,/^[a-f0-9]{64}$/);
  assert.deepEqual(credential,calls[2][1]); assert.equal(credential.p_token,token);
  assert.equal(await push.getSavedExpoPushToken(),undefined);
 });
}
test('session identity, expiry and non-persistent preferences',async()=>{
 const {session,calls}=setup(),user={id,role:'parent',school_id:'A'};
 session.setActivePin(user,'session');
 assert.equal(await session.validatePin(user,'session'),true);
 assert.equal(await session.validatePin({...user,school_id:'B'},'session'),false);
 assert.equal(await session.validatePin({...user,role:'teacher'},'session'),false);
 await session.writePreferences('parent',id,{mute_all:true});
 assert.equal(calls.at(-1)[1].p_token,'session');
 session.setActivePin(null);
 await assert.rejects(session.readPreferences('parent',id),/SESSION_NOT_FOUND/);
});
test('logout during push registration cancels pending writes',async()=>{
 const {session,push,notifications,calls}=setup(),user={role:'driver',id};
 session.setActivePin(user,'t');
 let finish,ready;
 const pending=new Promise(r=>ready=r);
 notifications.getExpoPushTokenAsync=()=>new Promise(r=>{finish=r;ready()});
 const started=push.registerForPushNotifications(user);
 await pending; await push.deactivatePushForUser(user,'t');
 finish({data:'late'});assert.equal((await started).saved,false);assert.equal(calls.length,0);
});
test('tap deferred until matching role is mounted and handled once',async()=>{
 const {push,ref,nav,history}=setup();
 push.bindRecipient({role:'teacher',id,school_id:'A'});
 await push.openLastNotificationResponseIfAny();assert.equal(history.length,0);
 ref.getRootState=()=>({routeNames:['TeacherTabs']});
 nav.flushPendingNotificationNavigation();await push.openLastNotificationResponseIfAny();
 nav.openRoleNotifications('driver');assert.equal(history.length,1);assert.equal(history[0].params.screen,'TeacherNotifications');
});
test('native build wins over stale Expo metadata',async()=>{
 const {deps,supabase}=setup();
 deps['expo-application']={nativeBuildVersion:'24',nativeApplicationVersion:'1.1'};
 const query={select:()=>query,eq:()=>query,abortSignal:(signal)=>{assert.ok(signal instanceof AbortSignal);return query},maybeSingle:async()=>({data:{platform:'ios',latest_version:'1.1',minimum_build:22,latest_build:24,store_url:null,title_ar:null,title_en:null,message_ar:null,message_en:null,is_active:true}})};
 supabase.from=()=>query;
 const policy=await load('services/appUpdateService',deps).getAppUpdatePolicy();
 assert.equal(policy.currentBuild,24);assert.equal(policy.forceUpdate,false);
});
test('parent absence and bus exemptions use scoped APIs',async()=>{
 const {session,calls,deps}=setup();
 session.setActivePin({id,role:'parent'},'test');
 const req=load('services/parentRequestService',deps);
 const args={parentId:id,studentId:'test',dateFrom:'2026-12-20',dateTo:'2026-12-21',requestType:'absence',tripPeriod:'morning'};
 await req.createParentRequest(args);
 assert.equal(calls[0][0],'parent_create_request_v2');assert.equal(calls[0][1].p_trip_direction,'to_school');
 await req.updateParentRequest({...args,requestId:'test',requestType:'no_bus',tripPeriod:'afternoon'});
 assert.equal(calls[1][0],'parent_update_request_v2');assert.equal(calls[1][1].p_trip_direction,'to_home');
 await assert.rejects(req.createParentRequest({...args,parentId:'other'}),/SESSION_NOT_FOUND/);
});
test('tracking uses authenticated children, filters foreign and duplicate rows and handles no trip',async()=>{
 const {session,supabase,deps}=setup();
 session.setActivePin({id,role:'parent'},'session');
 const child={id:'child',school_id:'A',route_id:'R'};
 supabase.rpc=async(name,args)=>{
   assert.equal(args.p_token,'session');
   if(name==='parent_dashboard')return {data:{ok:true,parent:{id,school_id:'A'},students:[child,child,{...child,id:'other',school_id:'B'}],routes:[{id:'R',school_id:'A'}]}};
   assert.equal(name,'parent_active_tracking_round_v1');
   return {data:{ok:true,active:false}};
 };
 const blank={select:()=>blank,eq:()=>blank,limit:()=>blank,order:()=>blank,maybeSingle:async()=>({data:null})};
 supabase.from=()=>blank;
 const {getParentTrackingChildren}=load('services/busService',deps);
 const rows=await getParentTrackingChildren(id);
 assert.equal(rows.length,1);assert.equal(rows[0].route.id,'R');assert.equal(rows[0].liveLocation,null);
 await assert.rejects(getParentTrackingChildren('different'),/SESSION_NOT_FOUND/);
});
function roundFixture(){
 const {session,supabase,deps}=setup();
 session.setActivePin({role:'driver',id},'driver-token');
 const rounds=deps['./roundSession']=load('services/roundSession',deps);
 const context={driverId:id,busId:'bus',routeId:'route'};
 const active={ok:true,active:true,round_id:'round',trip:{driver_id:id,bus_id:'bus',route_id:'route',event:{id:'start'}},students:[{student_id:'one',attendance_status:'boarded',order_index:1,is_excluded:false}]};
 return {session,supabase,deps,rounds,context,active};
}
test('Amman switches at noon regardless of device time zone',()=>{
 const {rounds}=roundFixture();
 assert.equal(rounds.ammanMode(new Date('2026-12-16T08:59:59Z')),'to_school');
 assert.equal(rounds.ammanMode(new Date('2026-12-16T09:00:00Z')),'to_home');
});
test('start uses assigned group and direction from server',async()=>{
 const {rounds,supabase,context}=roundFixture();
 supabase.rpc=async(name,args)=>{
  assert.equal(args.p_token,'driver-token');
  if(name==='driver_restore_round_v2')return {data:{ok:true,active:false}};
  if(name==='driver_round_configuration_v2')return {data:{ok:true,driver_id:id,school_id:context.schoolId,round_engine_v2_enabled:true}};
  if(name==='driver_next_bus_round_v1')return {data:{ok:true,has_next:true,route_id:'route',group_id:'G',round_direction:'to_home',round_period:'afternoon'}};
  assert.equal(name,'driver_start_round_v2');
  assert.equal(args.p_group_id,'G');assert.equal(args.p_round_period,'afternoon');
  assert.equal(args.p_lat,31);return {data:{ok:true,event:{id:'start'}}};
 };
 assert.equal((await rounds.beginRound(context,{latitude:31,longitude:35})).id,'start');
});
test('resume without duplicate start, isolate route and end matching round',async()=>{
 const {rounds,supabase,context,active}=roundFixture();
 supabase.rpc=async(name,args)=>{
  if(name==='driver_restore_round_v2')return {data:active};
  assert.equal(name,'driver_end_round_v2');assert.equal(args.p_round_id,'round');
  return {data:{ok:true,event:{id:'end'}}};
 };
 assert.equal((await rounds.beginRound(context)).id,'start');
 await assert.rejects(rounds.finishRound({...context,busId:'other'}),/CONTEXT_CHANGED/);
 const rows=rounds.roster(active,[{student_id:'other'}]);
 assert.deepEqual(rows.map(r=>[r.student_id,r.latest_status]),[['one','boarded']]);
 assert.equal((await rounds.finishRound(context)).id,'end');
});
test('driver excuses only apply to authorized excluded students',async()=>{
 const {supabase,deps}=roundFixture();
 const service=load('services/driverExcuseService',deps);
 supabase.rpc=async(name,args)=>{
  assert.equal(name,'driver_list_parent_requests_v2');assert.equal(args.p_trip_period,'afternoon');
  return {data:{ok:true,requests:['one','two','other'].map(student_id=>({student_id,status:'approved',transport_excluded:student_id!=='two',trip_period:'both'}))}};
 };
 const rows=await service.getApprovedDriverExcuses({tripMode:'to_home',studentIds:['one','two']});
 assert.deepEqual(rows.map(x=>x.student_id),['one']);
});
test('teacher decision requires current teacher and server acceptance',async()=>{
 const {session,supabase,deps,calls}=setup();
 const service=load('services/parentRequestDecisionService',deps);
 const args={actor:'teacher',actorId:id,schoolId:'A',requestId:'one',decision:'approved'};
 await assert.rejects(service.decideParentRequest(args),/SESSION_NOT_FOUND/);
 session.setActivePin({role:'teacher',id},'teacher-token');
 await service.decideParentRequest(args);
 assert.deepEqual(calls[0],['teacher_decide_parent_request_v2',{p_token:'teacher-token',p_request_id:'one',p_decision:'approved'}]);
 supabase.rpc=async()=>({error:{message:'REQUEST_ALREADY_DECIDED'}});
 await assert.rejects(service.decideParentRequest(args),/request_already_decided/);
});
function pointFixture(){
 const {supabase,deps,session}=setup();
 session.setActivePin({id,role:'parent'},'current');
 const round={ok:true,active:true,round_id:'R',bus_id:'B',student_id:'S',school_id:'A',started_at:'2026-12-17T05:00:00Z'};
 const point={school_id:'A',bus_id:'B',trip_event_id:'R',lat:31,lng:35,recorded_at:'2026-12-17T05:01:00Z'};
 const query={select:()=>query,setHeader:(key,val)=>{assert.equal(key,'x-smart-bus-session');assert.equal(val,'current');return query},
 eq:()=>query,gte:()=>query,order:()=>query,limit:()=>query,maybeSingle:async()=>({data:point})};
 supabase.from=name=>{assert.equal(name,'bus_tracking_points');return query};
 supabase.rpc=async(name,args)=>{assert.equal(name,'parent_active_tracking_round_v1');assert.equal(args.p_student_id,'S');return {data:round}};
 const {parentPoint}=load('services/busService',deps);
 return {read:()=>parentPoint(id,'S',round),round,point,session,supabase};
}
test('map: accepts matching active trip point',async()=>{
 const f=pointFixture();assert.equal(await f.read(),f.point);
});
for(const [key,value] of Object.entries({bus_id:'other',school_id:'other',trip_event_id:'previous',recorded_at:'2026-12-16T05:00:00Z'})){
 test('map: rejects mismatched '+key,async()=>{
  const f=pointFixture();f.point[key]=value;assert.equal(await f.read(),null);
 });
}
test('map: reject trip closed during fetch',async()=>{
 const f=pointFixture();f.supabase.rpc=async()=>({data:{...f.round,active:false}});
 assert.equal(await f.read(),null);
});
test('map: reject session changed during fetch',async()=>{
 const f=pointFixture();f.supabase.rpc=async()=>{f.session.setActivePin({role:'parent',id},'new');return {data:f.round}};
 assert.equal(await f.read(),null);
});
test('map: reject inactive trip before reading coordinates',async()=>{
 const f=pointFixture();f.round.active=false;f.supabase.from=()=>assert.fail();
 assert.equal(await f.read(),null);
});
test('GPS: remove delayed watch after trip stops and ignore stale events',async()=>{
 const {rounds}=roundFixture(),watch=rounds.driverWatch();
 let finish,valid,removed=0;
 const started=watch.start(id,current=>{valid=current;return new Promise(r=>finish=r)});
 watch.stop();finish(()=>removed++);await started;
 assert.equal(valid(),false);assert.equal(removed,1);
});
test('GPS: a replacement watch survives a delayed old subscription',async()=>{
 const {rounds,session}=roundFixture(),watch=rounds.driverWatch();
 let resolve,valid,removed=[];
 const old=watch.start(id,()=>new Promise(r=>resolve=r));
 await watch.start(id,async current=>{valid=current;return ()=>removed.push('new')});
 resolve(()=>removed.push('old'));await old;
 assert.equal(valid(),true);assert.deepEqual(removed,['old']);
 session.setActivePin(null);assert.equal(valid(),false);
 watch.stop();watch.stop();assert.deepEqual(removed,['old','new']);
});
function fuelScreen(){
 const f=roundFixture();
 f.deps['./roundSession']=f.rounds;
 return {...f,fuel:load('services/driverFuel',f.deps)};
}
test('fuel: Amman month and prior month boundary',()=>{
 const {fuel}=fuelScreen(),day=new Date('2026-12-31T21:30:00Z');
 assert.deepEqual(fuel.period(0,day),{p_from:'2027-01-01',p_to:'2027-01-01'});
 assert.deepEqual(fuel.period(-1,day),{p_from:'2026-12-01',p_to:'2026-12-31'});
 assert.equal(fuel.period(-1,new Date('2024-03-05')).p_to,'2024-02-29');
});
test('fuel: distinguish pending from zero and display server rounding',async()=>{
 const {supabase,fuel}=fuelScreen();
 const data={rows:[{approved_distance_km:null}],estimated_liters:0,payable_amount:0,pending_count:1};
 supabase.rpc=async(n,a)=>{assert.equal(n,'sb_driver_fuel_report_v1');assert.equal(a.p_token,'driver-token');return {data}};
 assert.equal((await fuel.driverFuel(id,0)).liters,'—');
 data.rows[0].approved_distance_km=0;
 assert.equal((await fuel.driverFuel(id,0)).liters,'0.000');
 data.estimated_liters='25.019';data.payable_amount='17.638';
 assert.equal((await fuel.driverFuel(id,0)).payable,'17.638');
});
test('fuel: reject wrong driver and session switch',async()=>{
 const {supabase,session,fuel}=fuelScreen();
 await assert.rejects(fuel.driverFuel('other',0),/SESSION_NOT_FOUND/);
 supabase.rpc=async()=>{session.setActivePin(null);return {data:{ok:true,rows:[]}}};
 await assert.rejects(fuel.driverFuel(id,0),/SESSION_NOT_FOUND/);
});

test('Legacy school uses scoped trip events and never calls next v2',async()=>{
 const {rounds,supabase,context}=roundFixture();
 supabase.rpc=async(name,args)=>{
 if(name==='driver_restore_round_v2')return {data:{ok:true,active:false}};
 if(name==='driver_round_configuration_v2')return {data:{ok:true,driver_id:id,school_id:context.schoolId,round_engine_v2_enabled:false,effective_engine:'legacy'}};
 assert.equal(name,'driver_trip_event_v1');assert.equal(args.p_action,'start');
 return {data:{ok:true,event:{id:'legacy'}}};
 };
 assert.equal((await rounds.beginRound(context)).id,'legacy');
});
test('Protected columns excluded, session scoped to project and cleared on sign-out',async()=>{
 const transport=load('lib/sessionTransport',{}), send=transport.tableFetch('https://test.invalid');
 const original=global.fetch;
 global.fetch=async(url,options)=>({url,headers:new Headers(options?.headers)});
 try{
 for(const table of ['teachers','drivers','parents']){
 const url='https://test.invalid/rest/v1/'+table+'?select=*&school_id=eq.QA';
 const r=await send(url);
 assert.ok(r.url.includes('school_id=eq.QA'));assert.match(r.url,/full_name/);assert.doesNotMatch(r.url,/pin|password|token|\*/);
 }
 transport.bindSession('demo');
 for(const url of ['https://test.invalid.evil/rest/v1/students','https://test.invalid/auth/v1/token','https://test.invalid/rest/v1/rpc/pin_login']){
 assert.equal((await send(url)).headers.get('x-smart-bus-session'),null);
 }
 const address='https://test.invalid/rest/v1/students';
 assert.equal((await send(address)).headers.get('x-smart-bus-session'),'demo');
 transport.bindSession();
 assert.equal((await send(address)).headers.get('x-smart-bus-session'),null);
 }finally{global.fetch=original}
});
test('Driver dashboard resolves assigned bus, route, plate and school with engine off',async()=>{
 const f=roundFixture();
 const {getDriverDashboard}=load('services/driverService',f.deps);
 const options={ok:true,school_id:'A',driver_id:id,buses:[{bus_id:'bus',bus_number:'3'}],routes:[{bus_id:'bus',route_id:'route',route_name:'R'}]};
 f.supabase.rpc=async name=>{
 if(name==='driver_round_configuration_v2')return {data:{...options,active_round:{active:false},round_engine_v2_enabled:false}};
 assert.equal(name,'driver_round_options_v2');return {data:options}
 };
 const rows={drivers:{id,school_id:'A'},buses:{id:'bus',school_id:'A',plate_number:'QA'},schools:{id:'A',name:'QA Connect 1612'},routes:{id:'route',school_id:'A',name:'R'}};
 f.supabase.from=t=>{const q={eq:()=>q,select:()=>q,limit:()=>q,order:()=>q,maybeSingle:()=>({data:rows[t]}),data:[]};return q};
 const d=await getDriverDashboard({...f.context,schoolId:'A'});
 assert.equal(d.school.name,'QA Connect 1612');assert.equal(d.bus.plate_number,'QA');assert.equal(d.route.id,'route');
 await assert.rejects(getDriverDashboard({...f.context,schoolId:'other'}),/CONTEXT_CHANGED/);
});
test('Actual PostgREST client projects admin map and parent queries without protected fields',async()=>{
 const transport=load('lib/sessionTransport',{}),original=global.fetch;
 const seen=[];
 global.fetch=async(input,init)=>{
  const url=new URL(input),table=url.pathname.split('/').pop();
  seen.push([table,url.searchParams.get('select'),url.searchParams.get('school_id')]);
  return new Response(JSON.stringify(table==='schools'?{id:'A'}:[]),{status:200,headers:{'content-type':'application/json'}});
 };
 try{
 const supabase=require('@supabase/supabase-js').createClient('https://test.invalid','mock',{global:{fetch:transport.tableFetch('https://test.invalid')},auth:{persistSession:false,autoRefreshToken:false}});
 const service=load('services/adminPremiumService',{'../lib/supabase':{supabase}});
 await service.getAdminMapData('A');await service.listAdminRows('parents','A');
 for(const name of ['parents','teachers']){
 const [,fields,scope]=seen.find(([table])=>table===name);
 assert.equal(scope,'eq.A');assert.match(fields,/full_name/);assert.doesNotMatch(fields,/\*|password|token|pin/);
 }
 }finally{global.fetch=original}
});
test('Reject stale explicit session before sending a request and discard replies after logout',async()=>{
 const t=load('lib/sessionTransport',{}),send=t.tableFetch('https://test.invalid');
 const old=global.fetch,url='https://test.invalid/rest/v1/students';
 try{
 let calls=0;
 global.fetch=async()=>{calls++;t.bindSession();return new Response('[]')};
 t.bindSession('new');
 await assert.rejects(send(url,{headers:{'x-smart-bus-session':'old'}}),/SESSION_CHANGED/);
 assert.equal(calls,0);
 await assert.rejects(send(url),/SESSION_CHANGED/);
 assert.equal(calls,1);
 }finally{global.fetch=old}
});
test('Active replacement bus and route take priority over login defaults, no cross-school restore',async()=>{
 const f=roundFixture(),{getDriverDashboard}=load('services/driverService',f.deps);
 const trip={driver_id:id,school_id:'A',bus_id:'replacement',route_id:'original',event:{id:'ongoing'}};
 const options={ok:true,school_id:'A',driver_id:id,buses:[{bus_id:'bus'}],routes:[{bus_id:'bus',route_id:'different'}]};
 f.supabase.rpc=async name=>{
 assert.equal(name,'driver_round_configuration_v2');
 return {data:{...options,options,active_round:{active:true,trip},round_engine_v2_enabled:true}};
 };
 f.supabase.from=t=>{const q={eq:()=>q,select:()=>q,limit:()=>q,order:()=>q,maybeSingle:()=>({data:null}),data:[]};return q};
 const d=await getDriverDashboard({...f.context,schoolId:'A'});
 assert.equal(d.bus.id,'replacement');assert.equal(d.route.id,'original');assert.equal(d.activeTrip.id,'ongoing');
 trip.school_id='B';
 await assert.rejects(getDriverDashboard({...f.context,schoolId:'A'}),/CONTEXT_CHANGED/);
});

test('fuel: fail closed for invalid reports, errors and changed token',async()=>{
 const {supabase,session,fuel}=fuelScreen();
 for(const data of [null,{}, {ok:false,rows:[]},{error:'denied',rows:[]}]){
   supabase.rpc=async()=>({data});
   await assert.rejects(fuel.driverFuel(id,0));
 }
 supabase.rpc=async()=>{session.setActivePin({id,role:'driver'},'new');return {data:{rows:[]}}};
 await assert.rejects(fuel.driverFuel(id,0),/SESSION_CHANGED/);
});
test('page guide: signed-in screens have specific Arabic and English instructions',()=>{
 const {steps}=load('components/tourSteps',{});
 const routes=['DriverHome','DriverMap','DriverStudents','DriverSettings','DriverNotifications','DriverIncidents'];
 for(const role of ['Parent','Admin','Teacher']){
  const source=fs.readFileSync(path.join(__dirname,'../src/navigation/'+role+'Navigator.tsx'),'utf8');
  for(const [,route] of source.matchAll(/\b[A-Z_]+: '([a-zA-Z]+)'/g))if(!route.endsWith('Tabs'))routes.push(route);
 }
 assert.ok(routes.length>=35);
 for(const route of routes){
  const ar=steps(route,true),en=steps(route,false);
  assert.equal(ar[0].key,route);
  assert.match(ar[0].text,/[\u0600-\u06ff]/);
  assert.doesNotMatch(en[0].text,/Review page details/,route);
  assert.deepEqual(ar.map(s=>s.key),en.map(s=>s.key));
 }
 assert.ok(steps('DriverHome',false).some(s=>s.key==='start'));
});
const {linkedRound,liveForRoute}=load('services/mapGate',{});
const {mileage,dates,numeric,ordered}=load('services/fleetActions',{});
const startTime='2026-12-14T08:00:00Z';
const child={parent:{id:'P'},student:{school_id:'S',id:'C'},bus:{id:'B'},trackingRound:{round_id:'T',active:true,ok:true,student_id:'C',school_id:'S',bus_id:'B',started_at:startTime},lastTrackingPoint:{school_id:'S',bus_id:'B',trip_event_id:'T',recorded_at:startTime}};
test('parent requires linked round and verified point',()=>{
 assert.equal(linkedRound(child,'P','S'),true);
 for(const change of [{active:false},{ok:false},{school_id:'other'},{student_id:'other'},{bus_id:'other'},{round_id:'other'}])assert.ok(!linkedRound({...child,trackingRound:{...child.trackingRound,...change}},'P','S'));
 assert.ok(!linkedRound({...child,lastTrackingPoint:null},'P','S'));
 assert.ok(!linkedRound(child,'other','S'));
});
test('supervisor requires current route start and fresh point',()=>{
 const e={id:'T',type:'trip_started',school_id:'S',bus_id:'B',route_id:'R',created_at:startTime},p={bus_id:'B',updated_at:startTime};
 assert.ok(liveForRoute(e,p,'R','B','S'));
 for(const change of [{type:'ended'},{type:'cancelled'},{route_id:'X'},{school_id:'X'},{bus_id:'X'}])assert.ok(!liveForRoute({...e,...change},p,'R','B','S'));
 assert.ok(!liveForRoute(e,{...p,updated_at:'2026-12-13'},'R','B','S'));
 assert.ok(!liveForRoute(null,p,'R','B','S'));
});
test('fuel setup, coverage review, closed lock and Arabic input',()=>{
 const r={id:1,status:'pending_review',gps_distance_km:9.96,gps_coverage_percent:75.78,fuel_type:'diesel',price_per_liter:0.7,liters_per_100km:25};
 for(const k of ['fuel_type','price_per_liter','liters_per_100km'])assert.throws(()=>mileage({...r,[k]:null},'9.96','reason'),/LOCKED/);
 assert.throws(()=>mileage(r,'9.96',' '),/REASON/);
 assert.throws(()=>mileage({...r,status:'approved'},'10','a'),/LOCKED/);
 assert.equal(mileage(r,'٩٫٩٦٠','review').p_approved_km,9.96);
 for(const input of ['','-1','77x','Infinity'])assert.throws(()=>numeric(input));
 assert.throws(()=>dates('2026-02-29','2026-03-01'));
 assert.throws(()=>dates('2026-03-02','2026-03-01'));
});
test('same route groups respect period, activation, execution order',()=>{
 const g={route_id:'R',trip_period:'morning',is_active:true};
 assert.deepEqual(ordered([{...g,execution_order:2},{...g,is_active:false},{...g,trip_period:'evening'},{...g,execution_order:1}],'R','morning').map(x=>x.execution_order),[1,2]);
});
test('push presentation and tap require the same school, user and role',()=>{
 const {push,history,ref}=setup();
 const data={recipient_linked_id:id,recipient_role:'admin',school_id:'A'};
 assert.equal(push.matchesRecipient(data),false);
 push.bindRecipient({id,role:'school_admin',school_id:'A'});
 assert.equal(push.matchesRecipient(data),true);
 for(const changes of [{school_id:'B'},{recipient_role:'driver'},{recipient_linked_id:'other'}])assert.equal(push.matchesRecipient({...data,...changes}),false);
 ref.getRootState=()=>({routeNames:['AdminTabs']});
 push.bindRecipient(null);
 assert.equal(push.matchesRecipient(data),false);
 assert.equal(history.length,0);
});
test('lost end response rechecks active state without a second mutation',async()=>{
 const {rounds,supabase,context,active}=roundFixture();let ends=0;
 supabase.rpc=async n=>{if(n==='driver_restore_round_v2')return {data:ends?{ok:true,active:false}:active};ends++;throw Error('timeout')};
 assert.equal((await rounds.finishRound(context)).already_closed,true);assert.equal(ends,1);
});
test('completion cannot skip onboard or unresolved students',async()=>{
 const {rounds,supabase,context,active}=roundFixture();
 for(const error of ['STUDENTS_STILL_ON_BUS','ROUND_STUDENTS_INCOMPLETE']){
  supabase.rpc=async n=>({data:n==='driver_restore_round_v2'?active:{ok:false,error}});
  await assert.rejects(rounds.finishRound(context),new RegExp(error));
 }
});
test('fuel estimates use trip price, skip missing data and exclude settled rows',()=>{
 const f=load('services/fleetActions',{}).fuelPreview;
 const row={status:'pending_review',gps_distance_km:125,liters_per_100km:20,price_per_liter:.7,fuel_type:'diesel'};
 assert.deepEqual(f(row),{km:125,liters:25,amount:17.5});
 for(const delta of [{status:'approved'},{status:'paid'},{price_per_liter:null},{gps_distance_km:null},{liters_per_100km:0}])assert.equal(f({...row,...delta}),null);
});
test('device failure reason kept but no token delivered to UI',async()=>{
 const {push,supabase}=setup();
 supabase.rpc=async n=>n==='enroll_push_device_v1'?{data:{ok:true}}:{data:{ok:false,error:'TOKEN_BOUND_TO_OTHER_DEVICE'}};
 const r=await push.registerForPushNotifications({id,role:'school_admin',school_id:'A'});
 assert.equal(r.issue,'TOKEN_BOUND_TO_OTHER_DEVICE');assert.equal(r.saved,false);assert.equal(r.token,null);
});
test('one stable anonymous installation id for token refresh; no role or secret in Expo options',async()=>{
 const {push,notifications,calls}=setup(), options=[];
 notifications.getExpoPushTokenAsync=async o=>{options.push(o);return {data:'mock'}};
 const u={id,role:'school_admin'};
 await push.registerForPushNotifications(u);
 await push.registerForPushNotifications(u,{type:'ios',data:'refreshed'});
 assert.equal(options[0].deviceId,options[1].deviceId);
 assert.match(options[1].deviceId,/^[a-f0-9-]{36}$/);
 assert.equal(options[1].devicePushToken.data,'refreshed');
 assert.ok(!JSON.stringify(options).includes(calls[0][1].p_device_secret));
 assert.ok(!JSON.stringify(options).includes(id));
});
test('estimated cost rounds once per trip at 3 decimals',()=>{
 const f=load('services/fleetActions',{}).fuelPreview;
 const x=f({status:'pending_review',gps_distance_km:9.96,liters_per_100km:18,price_per_liter:.73,fuel_type:'diesel'});
 assert.equal(x.amount,1.309);
});
