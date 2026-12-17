import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,StyleSheet,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

export default function TransitLine({login=false}:{login?:boolean}){
 const {width}=useWindowDimensions();
 const {top}=useSafeAreaInsets();
 const progress=useRef(new Animated.Value(0)).current;
 const [reduced,setReduced]=useState(true);
 const [active,setActive]=useState(AppState.currentState==='active');
 useEffect(()=>{
   let live=true;
   AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(v)}).catch(()=>{});
   const a=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);
   const b=AppState.addEventListener('change',s=>setActive(s==='active'));
   return ()=>{live=false;a.remove();b.remove()};
 },[]);
 useEffect(()=>{
   if(reduced||!active){progress.setValue(.23);return}
   const loop=Animated.loop(Animated.timing(progress,{toValue:1,duration:login?14000:24000,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
   loop.start();return ()=>loop.stop();
 },[active,reduced,progress,login]);
 return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.strip,{top:Math.max(0,top-26),opacity:login?.78:.24}]}>
   <View style={s.track}/>
   {[.08,.34,.68,.92].map(x=><View key={x} style={[s.stop,{left:width*x}]}/>)}
   <Animated.View style={[s.vehicle,{transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[-40,width+40]})}]}]}>
     {[3,10,17].map(left=><View key={left} style={[s.window,{left}]}/>)}
     {[4,18].map(left=><View key={left} style={[s.wheel,{left}]}/>)}
   </Animated.View>
 </View>
}
const s=StyleSheet.create({
 strip:{position:'absolute',height:27,right:0,left:0,overflow:'hidden'},
 track:{position:'absolute',top:21,left:0,right:0,height:2,backgroundColor:'#599cb4'},
 stop:{position:'absolute',top:18,height:8,width:8,borderRadius:5,backgroundColor:'#fff',borderWidth:2,borderColor:'#2395ac'},
 vehicle:{position:'absolute',left:0,top:6,width:27,height:14,borderRadius:4,backgroundColor:'#ffc144',borderColor:'#143950',borderWidth:1},
 window:{position:'absolute',top:2,width:5,height:5,borderRadius:1,backgroundColor:'#133951'},
 wheel:{position:'absolute',bottom:-3,width:5,height:5,borderRadius:3,backgroundColor:'#143950'}
});

export function BrandLift({children}:{children:React.ReactNode}){
 const lift=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
   let live=true;
   const stop=()=>{lift.stopAnimation();lift.setValue(1)};
   const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>{if(v)stop()});
   AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{
     if(!live||reduce)return;
     lift.setValue(0);
     Animated.spring(lift,{toValue:1,damping:14,stiffness:96,mass:.7,useNativeDriver:true,isInteraction:false}).start();
   }).catch(()=>{});
   return ()=>{live=false;sub.remove();stop()};
 },[lift]);
 return <Animated.View style={{shadowColor:'#0e4867',shadowOpacity:.25,shadowOffset:{width:0,height:5},shadowRadius:10,transform:[{translateY:lift.interpolate({inputRange:[0,1],outputRange:[14,0]})},{scale:lift.interpolate({inputRange:[0,1],outputRange:[.85,1]})}]}}>{children}</Animated.View>
}
