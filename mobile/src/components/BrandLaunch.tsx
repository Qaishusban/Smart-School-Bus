import React from 'react';
import {Image} from 'react-native';
export default function BrandLaunch(){
 return <Image accessible={false} resizeMode="cover" style={{flex:1,width:'100%',height:'100%',backgroundColor:'#092e44'}} source={require('../../assets/splash-background.png')}/>;
}
