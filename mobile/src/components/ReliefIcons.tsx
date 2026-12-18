import React from 'react';
import Glyph from '@expo/vector-icons/Ionicons';

function Raised(props:React.ComponentProps<typeof Glyph>){
 const depth=(props.size??20)>=22?2:1;
 return <Glyph {...props} style={[{textShadowColor:'rgba(5,30,49,.38)',textShadowOffset:{width:0,height:depth},textShadowRadius:depth},props.style]}/>;
}
export const Ionicons=Object.assign(Raised,{glyphMap:Glyph.glyphMap});
