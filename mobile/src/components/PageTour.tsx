import React,{useEffect,useState} from 'react';
import {BackHandler,StyleSheet,Pressable,Text,View,Switch,ScrollView,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useLanguage} from '../i18n/LanguageContext';
import {steps} from './tourSteps';
import {Ionicons} from '@expo/vector-icons';

const targets=new Map<string,any>();
const memory=new Map<string,string>();
export function anchor(name:string){
 return (node:any)=>{if(node)targets.set(name,node);else targets.delete(name)};
}
function save(key:string,value:string){
 memory.set(key,value);
 void AsyncStorage.setItem(key,value).catch(()=>{});
}
type Rect={left:number;top:number;width:number;height:number};
export default function PageTour({account,screen,tip}:{account:string;screen:string;tip?:string}){
 const {isRTL:ar}=useLanguage();
 const safe=useSafeAreaInsets();
 const {width,height}=useWindowDimensions();
 const [auto,enable]=useState(true);
 const [step,go]=useState(-1);
 const overlay=React.useRef<View>(null);
 const [rect,mark]=useState<Rect|null>(null);
 const pref='bus.guide.v4.'+account;
 const seen=pref+'.'+screen;
 const list=tip?[{key:screen,text:tip}]:steps(screen,ar);
 useEffect(()=>{if(step<0)return;const sub=BackHandler.addEventListener('hardwareBackPress',()=>{go(-1);return true});return ()=>sub.remove()},[step]);
 if(screen==='DriverHome'&&targets.has('fuel'))list.push({key:'fuel',text:ar?'تحت بطاقة الرحلة افتح المسافة والوقود وقارن الشهرين. تظهر اللترات بعد اعتماد المسافة.':'Below the trip, open Mileage & fuel to compare months. Liters appear after mileage approval.'});
 const target=list[step]?.key;
 useEffect(()=>{if(step>=0&&!target)go(-1)},[target,step]);
 useEffect(()=>{
  let live=true;
  Promise.all([pref,seen].map(k=>memory.get(k)??AsyncStorage.getItem(k).catch(()=>null))).then(([setting,visited])=>{
   if(!live)return;
   enable(setting!=='off');
   if(setting!=='off'&&!visited&&!/DriverMap/.test(screen)){go(0);save(seen,'1')}
  });
  return ()=>{live=false};
 },[pref,seen,screen]);
 useEffect(()=>{
  mark(null);
  if(!target)return;
  let live=true;
  const scroll=targets.get('scroll-'+screen);
  const inner=scroll?.getInnerViewRef?.();
  if(inner&&/^(modules|module-|start$|fuel$|fleet$)/.test(target)){
   targets.get(target)?.measureLayout?.(inner,(_:number,y:number)=>{
    if(live&&Number.isFinite(y))scroll.scrollTo({y:Math.max(0,y-30),animated:false});
   },()=>{});
  }
  const measure=()=>(targets.get(target)??targets.get('tab-'+target))?.measureInWindow?.((x:number,y:number,w:number,h:number)=>{
   overlay.current?.measureInWindow((ox,oy)=>{
   x-=ox;y-=oy;
   if(!live||!w||x<0||y<0||y+h>height||x+w>width+1)return;
   const left=Math.max(0,x-8),top=Math.max(0,y-8);
   mark({left,top,width:Math.min(width-left,w+16),height:Math.min(height-top,h+16)});
   });
  });
  const timers=[80,400,900].map(ms=>setTimeout(measure,ms));
  return ()=>{live=false;timers.forEach(clearTimeout)};
 },[target,width,height,screen,step,safe.top,safe.bottom]);
 const close=()=>go(-1);
 const direction=ar?'row-reverse':'row';
 const align=ar?'right':'left';
 const mask='#021927B8';
 const frame=(left:number,top:number,w:number,h:number)=><View style={{position:'absolute',left,top,width:w,height:h,backgroundColor:mask}}/>;
 const button=(text:string,action:()=>void,accent=false)=><Pressable accessibilityRole="button" onPress={action} style={{minHeight:42,justifyContent:'center',borderRadius:14,paddingHorizontal:13,backgroundColor:accent?'#ffc348':'#204459'}}><Text style={{fontWeight:'700',color:accent?'#092839':'white'}}>{text}</Text></Pressable>;
 return <>
 <Pressable accessibilityRole="button" accessibilityLabel={ar?'شرح الصفحة':'Page tour'} hitSlop={4} onPress={()=>{save(seen,'1');go(0)}} style={({pressed})=>({position:'absolute',bottom:tip?10:safe.bottom+(screen==='DriverMap'?139:height<480?58:76),...(ar?{right:12}:{left:12}),elevation:7,zIndex:20,shadowColor:'#031b30',shadowOpacity:.24,shadowRadius:6,shadowOffset:{width:0,height:4},borderRadius:24,borderWidth:2,borderColor:'#fff',width:44,height:44,alignItems:'center',justifyContent:'center',backgroundColor:pressed?'#10617b':'#0a3045'})}>
  <Ionicons name="compass" color="#ffc348" size={27}/>
 </Pressable>
 {target&&<View style={{...StyleSheet.absoluteFillObject,zIndex:500,elevation:32}} onStartShouldSetResponder={()=>true}>
  <View collapsable={false} ref={overlay} accessibilityViewIsModal style={{flex:1,justifyContent:rect&&rect.top<height/2?'flex-end':'flex-start',paddingTop:safe.top+12,paddingBottom:safe.bottom+12}}>
   {rect?<>
    {frame(0,0,width,rect.top)}{frame(0,rect.top,rect.left,rect.height)}
    {frame(rect.left+rect.width,rect.top,width-rect.left-rect.width,rect.height)}
    {frame(0,rect.top+rect.height,width,height-rect.top-rect.height)}
    <View style={{...rect,position:'absolute',borderColor:'#ffca52',borderWidth:3,borderRadius:12}}/>
   </>:frame(0,0,width,height)}
   <ScrollView style={{flexGrow:0,maxHeight:'65%',width:'92%',maxWidth:530,alignSelf:'center',borderWidth:1,borderColor:'#5896a7',borderRadius:24,backgroundColor:'#092e44'}} contentContainerStyle={{padding:18,gap:14}}>
    <Text accessibilityRole="header" style={{textAlign:align,color:'#ffd065',fontSize:18,fontWeight:'800'}}>{ar?'دليل الصفحة':'Page guide'}   {step+1} / {list.length}</Text>
    <Text accessibilityLiveRegion="polite" style={{textAlign:align,color:'white',fontSize:16,lineHeight:25}}>{list[step].text}</Text>
    <View style={{flexDirection:direction,alignItems:'center',gap:10}}><Switch accessibilityLabel={ar?'ظهور تلقائي':'Automatic guide'} value={auto} onValueChange={v=>{enable(v);save(pref,v?'on':'off')}}/><Text style={{color:'#c6e6ee',flex:1,textAlign:align}}>{ar?'تلقائي للصفحات الجديدة':'Show on new pages'}</Text></View>
    <View style={{flexDirection:direction,gap:8,flexWrap:'wrap',justifyContent:'space-between'}}>
     {button(ar?'تخطّي':'Skip',close)}
     {step>0&&button(ar?'السابق':'Back',()=>go(step-1))}
     {step+1<list.length?button(ar?'التالي':'Next',()=>go(step+1),true):button(ar?'فهمت':'Done',close,true)}
    </View>
   </ScrollView>
  </View>
 </View>}
 </>
}
