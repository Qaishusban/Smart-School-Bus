import React,{useEffect,useRef} from 'react';
import {Animated,ImageBackground,Image,Text,View,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
export default function Welcome45({done,ready}:{done:()=>void;ready:()=>void}){
 const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  const anim=Animated.timing(progress,{toValue:1,duration:5000,useNativeDriver:false});
  anim.start();const timer=setTimeout(()=>{ready();done()},5000);
  return ()=>{clearTimeout(timer);anim.stop()};
 },[done,progress,ready]);
 return <ImageBackground source={require('../../assets/splash-background.png')} resizeMode="cover" onLoadEnd={ready} style={{...StyleSheet.absoluteFillObject,backgroundColor:'#286495',zIndex:200}}>
  <SafeAreaView style={{flex:1,backgroundColor:'rgba(2,29,54,.21)',alignItems:'center',paddingHorizontal:20,justifyContent:'space-evenly'}}>
   <Image resizeMode="contain" source={require('../../assets/smart-school-bus-logo-transparent.png')} style={{width:'54%',height:'19%'}}/>
   <View style={{alignItems:'center'}}><Text adjustsFontSizeToFit numberOfLines={1} style={{...white,fontSize:30}}>رحلة آمنة .. لمستقبل أفضل</Text>
   <Text style={{...white,fontSize:15}}>A safer journey. A brighter future.</Text></View>
   <View style={{flex:1,maxHeight:'30%'}}/>
   <View style={{flexDirection:'row',width:'100%',maxWidth:520,paddingVertical:18,borderRadius:24,backgroundColor:'rgba(4,30,50,.87)'}}>
    {(['shield-checkmark','people','stats-chart'] as const).map((name,i)=><View key={name} style={{flex:1,alignItems:'center',gap:6}}>
    <View style={{padding:10,borderRadius:25,backgroundColor:['#067d59','#1766b2','#a7782b'][i]}}><Ionicons name={name} size={22} color="white"/></View>
    <Text adjustsFontSizeToFit numberOfLines={1} style={white}>{['أمان أكثر','تواصل أفضل','مستقبل أشرق'][i]}</Text>
    <Text style={{...white,fontSize:10}}>{['Safer','Better Connection','Brighter Future'][i]}</Text></View>)}
   </View>
   <Text style={{...white,fontSize:19}}>جاري التحميل…</Text>
   <View style={{width:'90%',height:7,backgroundColor:'#ffffff80',borderRadius:8,overflow:'hidden'}}><Animated.View style={{height:7,backgroundColor:'#ffc444',width:progress.interpolate({inputRange:[0,1],outputRange:['0%','100%']})}}/></View>
   <Text style={{...white,letterSpacing:3,fontSize:10}}>SMART SCHOOL BUS</Text>
  </SafeAreaView>
 </ImageBackground>
}
const white={color:'#fff',fontWeight:'800' as const,fontSize:14,textShadowColor:'#06253a99',textShadowRadius:6,textShadowOffset:{width:0,height:2}};
