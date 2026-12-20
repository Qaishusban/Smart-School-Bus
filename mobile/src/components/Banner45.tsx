import React from 'react';
import {Image,Pressable,View,Text} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useLanguage} from '../i18n/LanguageContext';
import {useAppTheme} from '../theme/ThemeContext';
export default function Banner45({title,icon,back}:{title:string;icon:React.ComponentProps<typeof Ionicons>['name'];back?:()=>void}){
 const {isRTL:a}=useLanguage(),{theme:{colors:c}}=useAppTheme();
 return <View style={{backgroundColor:c.surface,borderRadius:22,borderWidth:1,borderColor:c.border,overflow:'hidden'}}>
 <View style={{width:68,height:3,backgroundColor:'#115776',alignSelf:'center',borderEndWidth:22,borderEndColor:'#ffc42b'}}/>
 <View style={{position:'absolute',top:-43,right:a?-33:undefined,left:a?undefined:-33,backgroundColor:'#ffc43842',width:96,height:76,borderRadius:42}}/>
 <View style={{flexDirection:a?'row-reverse':'row',alignItems:'center',gap:8,paddingHorizontal:10,minHeight:72}}>
 <View style={{width:'26%',height:60,overflow:'hidden',justifyContent:'center'}}><Image resizeMode="contain" source={require('../../assets/smart-school-bus-logo-transparent.png')} style={{width:'100%',height:104,transform:[{scale:1.22}]}}/></View>
 <Text style={{flex:1,textAlign:'center',fontWeight:'900',fontSize:17,color:c.text}}>{title}</Text>
 <Ionicons name={icon} size={24} color="#efaa05"/>
 {back&&<Pressable accessibilityLabel={a?'رجوع':'Back'} accessibilityRole="button" onPress={back} style={{backgroundColor:c.surface2,padding:11,borderRadius:14}}><Ionicons name={a?'chevron-back':'chevron-forward'} size={22} color={c.text}/></Pressable>}</View>
 <View style={{width:65,height:3,backgroundColor:'#ffc12b'}}/></View>
}
