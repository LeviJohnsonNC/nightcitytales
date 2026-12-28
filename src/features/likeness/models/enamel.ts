/** The same worn ceramic can be regimental paint, orange polymer or
 * brushed nickel, with exposed substrate where the finish has failed. */
export const enamel = `
uniform sampler2D shieldMap;
uniform vec3 headDye[3];
uniform vec4 headFit;
vec3 ceramic(vec4 uv,float by,bool visor){
 vec3 source=swatch(shieldMap,vec2(1774,887),uv,by);
 float steel=smoothstep(.32,.69,source.b);
 float l=dot(source,vec3(.28,.61,.11));
 float cut=smoothstep(.061,.42,source.r-source.b);
 float shine=smoothstep(.55,.89,source.r);
 vec3 plate=visor?source:mix(source,headDye[0]*clamp((l-.027)*3.51,0.,1.4),.41);
 plate=mix(plate,source,steel);
 plate=mix(plate,mix(headDye[1],headDye[2]*1.6,shine)*source.r,cut);
 if(headFit.w>0.) {
   float line=band(bound.z+bound.x*.757,1641.+9.*sin(.082*bound.y),1.2);
   float chip=smoothstep(.29,.62,headFit.w+line*1.23+noise3d(bound*.013)*.61-.42);
   plate=mix(plate,vec3(.22,.193,.17),.57*chip);
 }
 return plate;
}
`;
