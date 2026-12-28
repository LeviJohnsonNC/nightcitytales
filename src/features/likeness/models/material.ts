import { BONES } from "@/features/play/people/bones";
import { FINISH as F } from "./format";

export const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec4 uv;
layout(location=3) in vec3 material;
layout(location=4) in vec3 joints;
layout(location=5) in vec4 flex;

uniform mat4 view;
uniform mat4 skin[${BONES.length}];
uniform vec4 expression;
uniform vec4 hand[2];
uniform vec3 arc[2];
uniform float pocket;
out vec3 N;
out vec3 W;
out vec3 bound;
out vec4 map;
out vec2 finish;
flat out int part;
void main() {
  vec3 local=p;
  if(flex.x>=0.0){
    int j=int(flex.x+0.5);
    if(j==9)local+=flex.yzw*pocket;
    else if(j==8)local+=flex.yzw*expression.x;
    else {
      // A knuckle closes along an arc. Straight interpolation alone
      // shortens the distal phalanx half way through the movement.
      float t=hand[j/4][j%4];
      local+=flex.yzw*t+arc[j/4]*4.*t*(1.-t)*smoothstep(9.,76.,length(flex.yzw));
    }
  }
  if(int(material.z+.5)==${F.head}&&p.y>33.){
    vec2 brow=(uv.xy-vec2(uv.x<448.?347.:548.,351.))/vec2(67.,22.);
    vec2 mouth=(uv.xy-vec2(uv.x<448.?381.:514.,602.))/vec2(33.,21.);
    local.z+=expression.z*1.72*exp(-dot(brow,brow))+expression.w*1.4*exp(-dot(mouth,mouth));
  }
  mat4 bone=skin[int(joints.x+0.5)]*(1.-joints.z)+skin[int(joints.y+0.5)]*joints.z;
  vec4 world=bone*vec4(local*.001,1.);
  gl_Position=view*world;
  W=world.xyz;
  bound=p;
  N=mat3(bone)*n;
  map=uv;
  finish=material.xy;
  part=int(material.z+.5);
}`;

export const fragment = `#version 300 es
precision highp float;
in vec3 N;
in vec3 W;
in vec3 bound;
in vec4 map;
in vec2 finish;
flat in int part;
uniform sampler2D portrait;
uniform sampler2D outfit;
uniform sampler2D crown;
uniform sampler2D hide;
uniform sampler2D sleeves;
uniform sampler2D hardware;
uniform vec3 key, to, right, up, low, high, warm, cool;
uniform float alpha;
uniform bool flatPass;
uniform vec4 expression;
uniform vec4 flash;
uniform vec3 source, fixture, bounce;
uniform float cut;
out vec4 color;
float sat(float f){return clamp(f,0.,1.);}
float light(float n,float power){return pow(sat(n),power);}
float band(float x,float centre,float w){return 1.-smoothstep(0.,w,abs(x-centre));}
vec3 swatch(sampler2D art, vec2 size, vec4 uv, float by){
  vec3 a=texture(art,uv.xy/size,-.32).rgb;
  vec3 b=texture(art,uv.zw/size,-.32).rgb;
  return mix(a,b,by);
}

void main(){
  if(flatPass){color=vec4(0.,0.,0.,alpha);return;}
  vec3 normal=normalize(N);
  float facing=sat(dot(normal,to));
  float fres=light(1.-facing,2.7);
  vec4 uv=map;
  float by=finish.x, ao=finish.y;
  vec3 base=vec3(.085,.073,.076);
  float glossy=.04, hard=24., glint=0.;
  bool scalp=part==${F.head};
  bool neck=part==${F.neck};
  bool face=part==${F.face}||scalp||neck;
  bool hair=part==${F.hair};
  bool metal=part==${F.alloy} || part==${F.bright};
  float cornea=0.;
  if(part==${F.lid}){
    vec3 skin=texture(portrait,uv.zw/vec2(1774.,887.)).rgb;
    base=mix(texture(portrait,uv.xy/vec2(1774.,887.)).rgb,skin*vec3(.66,.549,.5),by);
    glossy=.02;
  }else if(face || hair){
    vec2 eye=vec2(uv.x<448.?350.:545.,402.);
    vec2 offset=uv.xy-eye;
    cornea=(1.-smoothstep(.77,1.,length(offset/vec2(43.,13.))))*(1.-by)*(1.-expression.x*.94);
    uv.x-=expression.y*7.*cornea;
    base=swatch(portrait,vec2(1774,887),uv,by);
    if(scalp||neck){
      vec3 raw=vec3(bound.x,-bound.y-2.,1666.-bound.z)/.321+vec3(0.,1360.,400.);

      vec2 rear=vec2(456.+raw.x*.92,clamp(raw.z+6.-max(raw.z-612.,0.)*.62,34.,752.));
      vec3 back=texture(crown,rear/vec2(1774.,887.),-.4).rgb;
      float behind=smoothstep(1432.,1554.,raw.y);
      if(neck)behind=smoothstep(1389.,1516.,raw.y);
      base=mix(base,back,behind);
      vec2 top=vec2(1323.+raw.x*1.13,393.+(1379.-raw.y)*1.086);
      vec3 hairUp=texture(crown,top/vec2(1774.,887.),-.39).rgb;
      base=mix(base,hairUp,(1.-smoothstep(49.,126.,raw.z)));
    }
    if(face){
      vec2 dir=uv.xy-eye;
      float wet=1.-smoothstep(10.,19.,length(dir));
      float point=length(dir-vec2(-5.+dot(key,right)*4.,-4.));
      glint+=cornea*wet*band(point,0.,2.6)*.55;
      glossy=.039+cornea*.16;hard=28.+cornea*67.;
      base*=vec3(1.036,1.006,.993);
    }else{base=mix(base,vec3(.079,.058,.051),.28);glossy=.016;hard=24.;}
  }else if(part==${F.panel}||part==${F.prop}){
    base=swatch(hardware,vec2(1536,1024),uv,by);
    bool plate=part==${F.prop};
    hard=plate?51.:24.;
    glossy=plate?.112:.043;
    if(plate){
      float led=smoothstep(.22,.52,max(base.b-base.r,base.r-base.b))*smoothstep(.49,.81,max(base.r,base.b));
      base+=led*base*.62;
    }
  }else if(part==${F.jacket}){
    base=swatch(hide,vec2(1774,887),uv,by);
    glossy=.044;hard=36.;
    float red=smoothstep(.024,.19,base.r-base.g);
    base*=mix(vec3(1.),vec3(1.033,.907,.829),red);
  }else if(part==${F.cloth}||part==${F.hide}||part==${F.skin}||metal){
    if(metal||part==${F.skin})base=swatch(sleeves,vec2(1536,1024),uv,by);
    else base=swatch(outfit,vec2(1536,1024),uv,by);
    if(part==${F.hide}) {glossy=.072;hard=34.;}
    if(part==${F.cloth}) {glossy=.019;hard=13.;}
    if(part==${F.skin}) {base*=vec3(.93,.84,.79);glossy=.033;hard=27.;}
    if(metal){
      base*=part==${F.bright}?vec3(.82,.87,.93):vec3(.72,.76,.8);
      glossy=.23;hard=62.;
    }
  }else if(part==${F.frame}){
    base=vec3(.112,.115,.129);glossy=.21;hard=71.;
  }else if(part==${F.brass}){
    base=vec3(.58,.298,.131);glossy=.35;hard=41.;
  }else if(part==${F.lining}){
    base=vec3(.445,.074,.048);glossy=.062;hard=45.;
  }else if(part==${F.nickel}){base=vec3(.39,.375,.362);glossy=.4;hard=73.;}
  else if(part==${F.ink}){base=vec3(.047,.035,.032);glossy=.041;}
  else if(part==${F.glow}) {base=vec3(0.,.72,.92);glint=.26;}
  vec3 r=reflect(-to,normal);
  float x=dot(r,right),y=dot(r,up);
  vec3 bandlight=vec3(.69,.79,.86)*band(y,.42,.087)+
      warm*(band(x,-.42,.056)+band(x,-.51,.014))+
      cool*(band(x,.62,.13)+band(x,.86,.026));
  if(part==${F.lens}){
    base=vec3(.096,.046,.041)+(1.-smoothstep(-.75,.88,uv.y))*vec3(.139,.044,.024);
    base+=vec3(.083,.084,.117)*band(y,.17,.08)+.105*bandlight;
    glossy=.31;hard=116.;
  }
  // Printed diffuse values already contain short-range detail. Re-light the
  // large planes in the local environment, preserving that fine contrast.
  float lightness=dot(base,vec3(.24,.68,.08));
  vec3 tint=mix(low,high,smoothstep(.05,1.65,W.z));
  vec3 halfWay=normalize(key+to);
  float around=.54+.46*sat(.4+dot(normal,key));
  float ambient=.88+.12*normal.z;
  vec3 fill=mix(vec3(.82,.88,.99),vec3(1.02,.95,.90),sat(normal.z+.53));
  vec3 shade=base*mix(fill,tint,.53)*(.44*ambient+.69*around)*ao;
  float spec=light(dot(normal,halfWay),hard)*glossy;
  shade+=mix(tint,vec3(1.,.92,.84),.65)*spec*ao*(.42+min(lightness*2.3,1.));

  float turn=dot(normal,right);
  vec3 edge=warm*light(dot(normal,normalize(-right+up*.46-to*.26)),3.6);
  edge+=cool*light(dot(normal,normalize(right+up*.26-to*.24)),3.6);
  float strength=part==${F.lining}?.065:metal?.75:hair?.14:part==${F.ink}?.065:part==${F.rubber}?.085:face?.27:.33;
  shade+=(edge+fres*mix(warm,cool,smoothstep(-.55,.55,turn))*.36)*strength*ao;
  if(metal)shade+=bandlight*.25+vec3(.17,.16,.14)*band(y,.85,.32);
  if(part==${F.prop})shade+=.045*bandlight*ao;
  if(part==${F.frame})shade+=.122*bandlight;
  if(part==${F.nickel})shade+=.19*bandlight*ao;
  if(part==${F.lens})shade+=.096*bandlight;
  shade+=glint;
  shade+=ao*fixture*(light(dot(normal,bounce),2.)*(.28*base+.19*fres)+glossy*light(dot(r,bounce),10.));
  if(flash.w>0.){
    vec3 d=source-W;
    float d2=dot(d,d);
    vec3 incoming=d*inversesqrt(max(.0001,d2));
    vec3 reflected=flash.rgb*flash.a*mix(.16,1.,smoothstep(cut-.18,cut+.18,W.z));
    float spark=light(dot(normal,normalize(incoming+to)),hard);
    shade+=reflected*ao*((.21+.8*base)*(.21+.79*sat(dot(normal,incoming)))/(.38+1.4*d2)
      +glossy*spark*4./(.8+d2));
  }
  color=vec4(clamp(shade,0.,1.)*alpha,alpha);
}`;
