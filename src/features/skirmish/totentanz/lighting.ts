import { surface as s } from "./club";

// In the character material, before the highlight shoulder. W is the
// position in metres relative to the actor. The model's room lights remain
// unchanged everywhere outside this program.
export const footlights = `
  {
    float pool=dot(normal,key);
    float sideKey=smoothstep(-.19,.76,pool);
    float bounced=smoothstep(.08,.91,dot(normal,normalize(vec3(.13,.89,-.36))));
    float wheel=smoothstep(-.51,.72,W.y);
    vec3 spill=mix(vec3(.41,.28,.51),vec3(.94,.85,.91),sideKey);
    float crown=1.-smoothstep(1.697,1.856,W.z);
    shade*=spill*(.79+.2*crown);
    float grazing=pow(1.-sat(dot(normal,to)),1.75);
    vec3 bounceLight=vec3(1.,.092,.039)*(.28+fixture.r*.76);
    shade+=ao*bounced*bounceLight*(.37*base+vec3(.138,.082,.091)*grazing);
    vec3 stageBlue=vec3(.079,.519,1.);
    float cyan=light(dot(normal,normalize(vec3(-.73,-.651,.641))),2.82);
    shade+=stageBlue*cyan*ao*(base*.44+grazing*.31);
    vec3 contour=normal.y>0.?bounceLight:stageBlue;
    shade+=contour*grazing*ao*(.112+glossy*.376)*(.61+.39*wheel);
    float sweat=light(dot(normal,normalize(key+to)),57.);
    shade+=vec3(1.,.624,.4)*sweat*(face?.154:.038)*ao;
    if(face)shade+=glint*.33;
  }
`;

export const vertex = `#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec3 colour;
layout(location=4) in float kind;
uniform mat4 view, head;
uniform float time;
out vec3 P,N,C;
out vec2 T;
flat out int id;
void main(){
  id=int(kind);
  P=p;N=normal;C=colour;T=uv;
  if(id>=${s.socket}){
    P=(head*vec4(p,1.)).xyz;
    N=normalize(mat3(head)*normal);
  }
  if(id==${s.patron}){
    float r=floor(p.x*1.8)+time*3.72;
    P.z+=.06*sin(r)*smoothstep(.5,1.7,p.z);
    P.x+=.064*cos(time*2.16+p.y*5.)*smoothstep(.8,1.7,p.z);
  }
  gl_Position=view*vec4(P,1.);
}`;

export const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 P,N,C;
in vec2 T;
flat in int id;
uniform sampler2D atlas, sign, hall, stage, dancers, nick, mirror;
uniform vec3 eye,hand;
uniform float dilation;
uniform mat4 head;
uniform float time;
uniform vec2 pixel;
out vec4 color;
const vec3 violet=vec3(.51,.096,1.);
const vec3 neon=vec3(1.,.039,.167);
const vec3 amber=vec3(1.,.39,.098);
float sat(float x){return clamp(x,0.,1.);}
float stripe(float x,float w){return 1.-smoothstep(w*.22,w,abs(x));}
float gloss(vec3 r,vec3 v,float k){return pow(max(.0001,dot(r,normalize(v))),k);}
float fall(float d){return 1./(1.+d*d);}
vec3 polish(vec3 r,vec3 p){
  float c=sin(time*1.34);
  vec2 m=p.xy+r.xy*clamp((2.44-p.z)/max(.1,r.z),0.,9.);
  float cage=1.-smoothstep(.168,.375,abs(fract(m.x/1.644+.5)-.5)*1.644);
  vec3 bulbs=vec3(1.,.398,.28)*cage*(.17*stripe(m.y-1.41,.494)+1.27*stripe(m.y-1.41,.124));
  bulbs*=smoothstep(.08,.48,r.z);
  vec3 red=neon*(gloss(r,vec3(.16*c,.82,.48),5.)*.48+gloss(r,vec3(.41*c,.91,.38),41.)*.71);
  vec3 club=violet*(gloss(r,vec3(-.87,-.42,.3),17.)+.174);
  club+=vec3(1.,.72,.51)*gloss(r,vec3(-.72,.12,.26),114.)*.83;
  return club+red+bulbs;
}
vec3 rail(vec3 v){
  vec2 d=P.xy*vec2(.824,1.51);
  vec3 pit=texture(nick,d).rgb;
  vec3 grain=texture(nick,d*vec2(.38,1.21)+.44).rgb;
  float ripple=texture(nick,d*.424).g;
  vec2 wet=P.xy-vec2(-.057,.469);
  float ring=stripe(length(wet*vec2(1.,1.04))-.044,.004)*(.22+pit.r);
  float puddle=smoothstep(.455,.764,ripple)*.65;
  vec2 scuff=(pit.rg-.5)*.026+(grain.rb-.5)*vec2(.018,.052);
  vec3 n=normalize(vec3(scuff,1.));
  vec3 r=reflect(-v,n);
  vec3 lights=polish(r,P);
  vec2 uv=gl_FragCoord.xy*pixel;
  vec3 reflection=texture(mirror,uv+scuff*.23).rgb;
  float sweep=stripe(P.x+P.y*.61-.76*sin(time*1.624),.39);
  vec3 base=vec3(.33,.301,.32)*(.27+.51*grain.r+.37*pit.g);
  vec3 c=base*.74+(.53+.27*puddle)*reflection+.119*lights;
  c+=neon*(.043+.16*sweep)+vec3(1.,.59,.32)*(stripe(wet.x+.02,.062)*fall(wet.y*16.)*.42);
  c*=.78+.22*pit.r+.16*pit.b;
  c+=pit.b*(.1+lights*.57)+ring*vec3(.42,.26,.21);
  vec2 a=(P.xy-hand.xy-vec2(.068,-.017))*vec2(9.,16.);
  c*=1.-.74*exp(-dot(a,a))*sat(1.-abs(hand.z-1.083)*6.);
  c*=1.-.9*(1.-smoothstep(.031,.068,length(wet)));
  return c;
}
void main(){
  vec3 v=normalize(eye-P),n=normalize(N);
  float dist=length(eye-P);
  if(dot(n,v)<0.)n=-n;
  vec3 c;
  vec3 r=reflect(-v,n);
  float pulse=.5+.5*sin(time*1.69+P.x*.86);
  if(id==${s.iris}||id==${s.emitter}){
    vec3 centre=(head*vec4(-30.5,91.65,.61,1.)).xyz;
    float d=length(P-centre)*99.;
    float ring=stripe(d-.83,.13)+.84*stripe(d-.47*dilation-.27,.105);
    float blades=pow(.5+.5*cos(50.265*T.x+dilation*5.19),3.);
    float glow=(.49*dilation+ring*.72+.19*blades+.31)*(1.-smoothstep(.92,1.2,d));
    float lit=id==${s.iris}?glow:.52+dilation*.43;
    c=vec3(1.89,.115,.028)*lit;
    c+=vec3(.93,.35,.083)*smoothstep(.8,1.42,lit);
    c+=vec3(.77,.62,.399)*gloss(r,vec3(-1.,-.4,.43),99.);
  }else if(id==${s.socket}){
    vec3 streak=polish(r,P);
    c=C*(.25+.54*sat(n.z))+.44*streak;
    c+=vec3(1.,.74,.58)*gloss(r,vec3(-.91,-.36,.58),41.);
    c+=vec3(.28,.61,.92)*pow(1.-sat(dot(n,v)),2.)*.64;
  }else if(id==${s.sign}){
    c=texture(sign,T).rgb;
    c*=vec3(.938+.13*pulse,.89,.991);
    c+=neon*max(0.,c.r-.52)*.47;
  }else if(id==${s.hall}||id==${s.stage}||id==${s.club}){
    vec2 uv=T;
    if(id==${s.hall})c=texture(hall,uv).rgb;
    else if(id==${s.stage})c=texture(stage,uv).rgb;
    else c=texture(dancers,uv).rgb;
    c*=vec3(.927,.791,.928)+.39*pulse;
    c+=.122*violet*stripe(P.y-1.17*sin(time*.86)-P.z*.42,.95);
  }else if(id==${s.floor}){
    vec2 uv=fract(P.xy/2.88);
    c=texture(atlas,uv*.496+.002).rgb*vec3(.81,.61,.94);
    c+=polish(r,P)*c.r*.49;
    c*=.48+.51*smoothstep(.0,.6,abs(P.y-.3));
  }else if(id==${s.sticker}||id==${s.speaker}){
    c=texture(atlas,T*.481+(id==${s.sticker}?vec2(.008,.509):vec2(.509,.509))).rgb;
    c*=vec3(.54,.237,.39)+.24*polish(r,P);
  }else if(id==${s.bar}){
    c=rail(v);
  }else if(id==${s.tube}){
    c=C*(1.25+.12*pulse)+vec3(.31,.24,.19)*pow(sat(dot(n,v)),2.);
  }else if(id==${s.patron}){
    float rim=pow(sat(1.-dot(n,v)),2.);
    c=vec3(.054,.019,.052)+.085*neon*(1.+n.z)+rim*mix(neon,violet,pulse)*.47;
  }else {
    vec3 sheen=polish(r,P);
    float grazing=pow(sat(1.-dot(n,v)),2.);
    float stripeA=stripe(fract(T.x*3.+.71)-.5,.065);
    if(id==${s.glass}||id==${s.drink}||id==${s.ice}){
      float cut=sin(T.x*75.398);
      float edge=pow(sat(1.-dot(n,v)),3.);
      if(id==${s.drink}){
        vec3 bg=texture(dancers,vec2(.163+.27*abs(r.x),.22+.5*T.y)).rgb;
        float floor=1.-smoothstep(1.05,1.139,P.z);
        c=C*vec3(.36,.241,.207)+bg*.55;
        c+=amber*(.22+cut*.13+floor*.34)*smoothstep(1.05,1.101,P.z);
        c+=vec3(.343,.32,.29)*stripe(P.z-1.149,.0038);
        c+=vec3(.32,.18,.073)*stripe(P.z-1.107,.003);
      }else if(id==${s.ice}){
        c=vec3(.697,.394,.193)+sheen*.18;
      }else{
        c=C*(.88+.2*pulse)+C*C*1.05*stripe(T.y-.925,.23);
      }
      c+=sheen*(.19+.43*grazing)+vec3(.42,.32,.272)*stripeA;
      c+=vec3(.76,.394,.18)*stripe(dot(n,v)-.555,.055)+vec3(.514,.207,.123)*edge;
    }else if(id==${s.label}){
      c=C*(.229+.46*sat(n.z-n.y))*(.72+.20*sin(T.y*99.));
    }else {
      float diffuse=.27+.24*sat(n.z+.24)+.15*sat(-n.y);
      vec2 uv=vec2(dot(P,vec3(.73,-.45,.06)),P.z*.67+.19*P.y);
      vec3 dust=texture(nick,uv).rgb;
      c=C*(diffuse+.09*pulse)*vec3(1.,.64,.83);
      c+=sheen*(id==${s.rubber}?.037:.36+.22*grazing);
      c*=.656+dust.r*.39+.58*dust.b;
      c+=dust.b*(.094+.27*sheen);
    }
  }
  float fog=1.-exp(-max(0.,dist-1.05)*.054);
  if(id<${s.socket}&&id!=${s.tube}&&id!=${s.sign})c*=vec3(.69,.575,.76);
  if(id==${s.patron})c*=.27;
  if(id==${s.tube})c*=mix(vec3(.79,.514,.64),vec3(.52,.43,.79),step(C.x,C.b));
  c=mix(c,vec3(.116,.041,.174),fog);
  color=vec4(c,1.);
}`;
