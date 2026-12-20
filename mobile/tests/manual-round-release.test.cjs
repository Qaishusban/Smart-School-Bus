const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const file=name=>fs.readFileSync(path.join(__dirname,'../',name),'utf8');
test('GPS tracking and mileage cannot be terminated by last student or school proximity without confirmation',()=>{
 const s=file('src/screens/driver/DriverMapScreen.tsx');
 assert.equal((s.match(/await endDriverTrip\(/g)||[]).length,1);
 assert.equal((s.match(/void endTrip\(/g)||[]).length,1);
 assert.doesNotMatch(s,/autoEndingRef|automatic:\s*true/);
 assert.match(s,/onPress: confirmEndTrip/);
 assert.match(s,/style:\s*'destructive',\s*onPress:\s*\(\)\s*=>\s*\{\s*void endTrip\(\)/);
 assert.match(s,/await endDriverTrip\([\s\S]*?stopTracking\(\)/);
 assert.match(s,/if \(pickedStudents.length\) \{\s*reviewBoarding\(\)/);
});
test('update check is present for all four role settings and does not claim an unknown policy is current',()=>{
 for(const role of ['driver/DriverSettingsScreen','teacher/TeacherSettingsScreen','parent/ParentSettingsScreen','admin/AdminSchoolSettingsScreen']) assert.match(file('src/screens/'+role+'.tsx'),/<AppUpdateCheck\/>/);
 const s=file('src/components/AppUpdateCheck.tsx');
 assert.match(s,/if \(!policy\) throw/);
 assert.match(s,/getAppUpdatePolicy\(\)/);
});
test('launch update check starts alongside welcome rather than serially after it',()=>{
 const s=file('App.tsx');
 assert.match(s,/<AppUpdateGate welcome=\{welcome \?/);
 assert.match(s,/SplashScreen.preventAutoHideAsync/);
 assert.match(file('src/components/Welcome45.tsx'),/onLoadEnd=\{ready\}/);
 assert.match(file('src/services/appUpdateService.ts'),/abortSignal\(controller.signal\)/);
});
