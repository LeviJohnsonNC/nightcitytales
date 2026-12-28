/** Surface finishes occupy the same articulated parts for all variants.
 * Map sleeve art on the bind-pose upper/lower axes, clear of the fingers. */
export const augment = `
uniform vec4 limbs;
uniform sampler2D titaniumMap;
uniform sampler2D inkMap;

vec3 tattoo(vec3 skin) {
 if(marks[1].z!=3.)return skin;
 vec3 p=vec3(abs(bound.x),bound.yz)-vec3(381.2,-57.82,1238.89);
 vec3 outwards=vec3(.73248,-.0897,.67485);
 float level=dot(p,normalize(vec3(.657,.143,-.691)));
 float d=mix(dot(p,vec3(.664,-.126,-.737)),dot(p,vec3(.644,.412,-.645)),smoothstep(-53.,51.,level));
 if(d>261.)return skin;
 vec3 toward=mix(vec3(.151,.988,-.0325),vec3(-.22,.907,.359),smoothstep(-53.,51.,d));
 float a=atan(dot(toward,p),dot(outwards,p)+.001);
 vec2 coord=vec2((bound.x>0.?.251:.751)+a*.078,(d+337.)/578.);
 float pigment=texture(inkMap,coord,-.31).r;
 float boundary=smoothstep(-338.,-300.,d)*(1.-smoothstep(204.,226.,d));
 float edge=band(d,193.,3.)+band(d,207.,1.8);
 float weight=sat((1.-pigment)*boundary*.83+edge*.82);
 vec3 ink=vec3(.079,.084,.11)*(.4+.91*skin);
 return mix(skin,ink,weight);
}

vec3 chromeFinish(vec3 tex,bool leg,inout float glossy,inout float hard){
 float type=leg?(bound.x>0.?limbs.z:limbs.w):(bound.x>0.?limbs.x:limbs.y);
 float l=dot(tex,vec3(.24,.63,.13));
 float lamp=smoothstep(.11,.37,tex.g-tex.r)*smoothstep(.16,.39,tex.b-tex.r);
 if(type==2.){
    vec3 enamel=vec3(.86,.296,.067)*(l*1.57+.123);
    tex=mix(tex,enamel,smoothstep(.113,.37,l));
    glossy=.081; hard=38.;
 }else if(type==3.){
    tex=mix(tex,vec3(.82,.92,1.)*min(1.,l*1.49),.73);
    glossy=.49; hard=88.;
 }else if(leg){
    tex*=vec3(.91,.94,1.025);glossy=.188;hard=59.;
 }
 return mix(tex,paint[9]*1.33,lamp);
}
`;
