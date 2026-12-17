const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const path=require('path');
const icons=path.resolve(__dirname,'src/components/ReliefIcons.tsx');
const source=path.resolve(__dirname,'src')+path.sep;
config.resolver.resolveRequest=(ctx,name,platform)=>{
  if(name==='@expo/vector-icons' && ctx.originModulePath.startsWith(source) && ctx.originModulePath!==icons)
    return {type:'sourceFile',filePath:icons};
  return ctx.resolveRequest(ctx,name,platform);
};
module.exports = config;
