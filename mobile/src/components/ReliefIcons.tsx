import React from 'react';
import {Ionicons as Glyph} from '@expo/vector-icons';
export * from '@expo/vector-icons';
function Raised(props:React.ComponentProps<typeof Glyph>){
 return <Glyph {...props} style={[{textShadowColor:'rgba(6,35,57,0.30)',textShadowOffset:{width:0,height:1.3},textShadowRadius:1.6},props.style]}/>;
}
export const Ionicons=Object.assign(Raised,{glyphMap:Glyph.glyphMap});
