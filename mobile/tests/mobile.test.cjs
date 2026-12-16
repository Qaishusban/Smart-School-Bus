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
 const notifications={getPermissionsAsync:async()=>({status:'granted'}),setNotificationHandler(){},getExpoPushTokenAsync:async()=>({data:'mock'}),clearLastNotificationResponseAsync:async()=>{},getLastNotificationResponseAsync:async()=>({notification:{request:{identifier:'one',content:{data:{role:'teacher'}}}}})};
 const ref={isReady:()=>true,getRootState:()=>({routeNames:['RoleSelection']}),dispatch:x=>history.push(x)};
 const deps={'../lib/supabase':{supabase},'expo-constants':{expoConfig:{extra:{eas:{projectId:'test'}},ios:{buildNumber:'20'}}},'expo-secure-store':{setItemAsync:async(k,v)=>store.set(k,v),getItemAsync:async k=>store.get(k),deleteItemAsync:async k=>store.delete(k)},'expo-crypto':{getRandomBytesAsync:async n=>require('node:crypto').randomBytes(n)},'expo-notifications':notifications,'react-native':{Platform:{OS:'ios'}},'@react-navigation/native':{CommonActions:{navigate:x=>x},createNavigationContainerRef:()=>ref}};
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
 await push.openLastNotificationResponseIfAny();assert.equal(history.length,0);
 ref.getRootState=()=>({routeNames:['TeacherTabs']});
 nav.flushPendingNotificationNavigation();await push.openLastNotificationResponseIfAny();
 nav.openRoleNotifications('driver');assert.equal(history.length,1);assert.equal(history[0].params.screen,'TeacherNotifications');
});
test('native build wins over stale Expo metadata',async()=>{
 const {deps,supabase}=setup();
 deps['expo-application']={nativeBuildVersion:'24',nativeApplicationVersion:'1.1'};
 const query={select:()=>query,eq:()=>query,maybeSingle:async()=>({data:{platform:'ios',latest_version:'1.1',minimum_build:22,latest_build:24,store_url:null,title_ar:null,title_en:null,message_ar:null,message_en:null,is_active:true}})};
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
