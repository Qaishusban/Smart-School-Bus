import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,StyleSheet,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

export default function TransitLine({login=false}:{login?:boolean}){
 const {top}=useSafeAreaInsets();
 return <View pointerEvents="none" accessible={false} style={{position:'absolute',top:Math.max(0,top-3),alignSelf:'center',width:login?'36%':'22%',height:3,borderRadius:4,overflow:'hidden',flexDirection:'row'}}>
  <View style={{flex:3,backgroundColor:'#176884'}}/><View style={{flex:1,backgroundColor:'#ffb82f'}}/><View style={{flex:1,backgroundColor:'#45b6ac'}}/>
 </View>
}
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
