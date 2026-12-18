import React from 'react';
import {Text,View,Pressable} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useAppTheme} from '../theme/ThemeContext';
import {useLanguage} from '../i18n/LanguageContext';
export default function WaitingMap({retry,failed}:{retry:()=>void;failed?:boolean}){
 const {theme:{colors:c}}=useAppTheme(),{isRTL:a}=useLanguage();
 return <View style={{flex:1,padding:26,backgroundColor:c.background,alignItems:'center',justifyContent:'center',gap:16}}>
 <Ionicons name="bus" size={48} color="#e9a625"/>
 <Text style={{fontSize:21,fontWeight:'800',textAlign:'center',color:c.text}}>{failed?(a?'تعذر التحقق من الرحلة':'Unable to verify trip'):(a?'بانتظار رحلة نشطة':'Waiting for an active trip')}</Text>
 <Text style={{color:c.textSecondary,lineHeight:24,textAlign:'center'}}>{a?'تظهر الخريطة عند بدء السائق الجولة المرتبطة بحسابك وتأكيد التتبّع، وتغلق عند انتهائها.':'The map opens after your assigned trip starts and tracking is verified. It closes when the trip ends.'}</Text>
 <Pressable accessibilityRole="button" onPress={retry} style={{backgroundColor:'#ffbf37',borderRadius:16,padding:14}}><Text style={{color:'#062b42',fontWeight:'800'}}>{a?'تحديث':'Refresh'}</Text></Pressable></View>
}
