import { surface as s } from "./club";

export const vertex = `#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in vec3 colour;
layout(location=4) in float kind;
uniform mat4 view, head;
uniform float time;
out vec3 P,N,C;
out vec3 local;
out vec2 T;
flat out int id;
void main(){
  id=int(kind);
  local=p;P=p;N=normal;C=colour;T=uv;
  if(id>=${s.socket}&&id<=${s.iris}){
    P=(head*vec4(p,1.)).xyz;
    N=normalize(mat3(head)*normal);
  }
  if(id==${s.patron}){
    float r=p.x*1.14+time*3.74;
    P.z+=.06*sin(r)*smoothstep(.5,1.7,p.z);
    P.x+=.064*cos(time*2.16+p.y*5.)*smoothstep(.8,1.7,p.z);
  }
  gl_Position=view*vec4(P,1.);
}`;

// Same aperture and knurling in the standoff and on the combat model.
const iris = `    float d=length(local-vec3(-30.5,91.65,.61))*.088;
    float a=T.x*6.283185;
    float pupil=.379-dilation*.211;
    float r=d+.012*sin(8.*a-5.9*dilation);
    float ring=stripe(r-pupil-.052,.047);
    float etching=.58+.42*sin(a*39.+5.4*dilation-4.*r);
    float blades=pow(.5+.5*cos(8.*a+dilation*5.43-1.41*r),4.);
    float arc=(.052+.272*etching+.622*blades)*smoothstep(pupil,pupil+.08,r)
              *(1.-smoothstep(.77,.916,d));
    float rim=stripe(d-.933,.056)*smoothstep(-.7,.05,sin(a*3.+.24));
    float inside=stripe(d-.68,.041)*smoothstep(-.46,.21,cos(a*11.));
    float g=(1.21*ring+arc+.826*rim+.59*inside)*(.61+.42*dilation);
    float tick=smoothstep(-.34,.15,cos(a*11.));
    float lit=id==${s.iris}?g:(.172+.87*tick)*(.57+.37*dilation);
    c=vec3(.03,.02,.046)+vec3(1.085,.042,.024)*lit;
    c+=vec3(.62,.35,.11)*smoothstep(.796,1.44,lit);
    if(id==${s.emitter})c+=vec3(.014,.164,.039)*lit;
    vec2 window=vec2(cos(a),sin(a))*d;
    c+=vec3(.88,.64,.51)*stripe(length(window-vec2(.31,.292)),.119);
    c+=vec3(.37,.442,.612)*stripe(window.y-.468+window.x*.4,.063)*stripe(window.x+.211,.36);
`;
export const boardLens = `#version 300 es
precision highp float;
in vec3 P,N,C;
in vec3 local;
in vec2 T;
flat in int id;
uniform float alpha;
uniform vec3 to, key;
uniform mat4 head;
out vec4 color;
float stripe(float x,float w){return 1.-smoothstep(w*.22,w,abs(x));}
void main(){
  vec3 c;
  if(id==${s.socket}){
    vec3 n=normalize(N);
    c=C*(.42+.29*abs(dot(n,key)))+vec3(.39,.42,.47)*pow(abs(dot(reflect(-to,n),key)),18.);
  }else{
    float dilation=.79;
    ${iris}
  }
  color=vec4(min(c,vec3(1.))*alpha,alpha);
}`;

export const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 P,N,C;
in vec3 local;
in vec2 T;
flat in int id;
uniform sampler2D atlas, sign, hall, stage, dancers, nick, mirror, bottles;
uniform vec3 feet[12];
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
  c+=neon*(.043+.36*sweep)+vec3(1.,.59,.32)*(stripe(wet.x+.02,.062)*fall(wet.y*16.)*.42);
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
  float opacity=1.;
  vec3 r=reflect(-v,n);
  float pulse=.5+.5*sin(time*1.69+P.x*.86);
  if(id==${s.iris}||id==${s.emitter}){
    ${iris}
  }else if(id==${s.socket}){
    // Brushing and wear stay put when the socket turns. Edge reflections
    // travel with the camera. Keep the broad earpiece clear of lens ticks.
    vec3 pits=texture(nick,(local.xz+local.y*vec2(.587,-.632))*.029).rgb;
    float rim=pow(1.-sat(dot(n,v)),2.36);
    float top=gloss(r,vec3(-.68,.21,.74),33.);
    float strip=stripe(dot(r,vec3(.32,.24,.911))-.54,.116);
    float inner=.16+.48*sat(dot(n,normalize(vec3(-.749,-.12,.673))));
    c=C*inner+polish(r,P)*.147;
    c+=vec3(1.,.836,.711)*top*.59;
    c+=vec3(.69,.761,.92)*(rim*.249+strip*.182);
    c*=.756+.453*pits.r;
    c+=pits.b*.107;
  }else if(id==${s.stock}){
    vec2 uv=vec2(.41+T.x*.232,.088+T.y*.128);
    c=texture(bottles,uv).rgb*vec3(1.04,.748,.837);
    c+=amber*smoothstep(.17,.73,c.r)*.61;
  }else if(id==${s.clear}){
    // Clear rolled glass, with a thick foot. The whiskey and ice
    // behind it have already written their depths.
    float h=P.z-1.046;
    float edge=pow(sat(1.-dot(n,v)),2.);
    float sharp=stripe(dot(v,n)-.62,.044)+stripe(T.x-.861,.031);
    float lip=stripe(h-.103,.0031)+stripe(h-.006,.0091);
    float cut=stripe(fract(T.x*15.)-.512,.076);
    c=vec3(.263,.22,.312)+polish(r,P)*.59;
    c+=vec3(.917,.798,.711)*(sharp+.51*cut+.392*lip);
    c+=vec3(.232,.42,.52)*stripe(n.x-.418,.112);
    opacity=sat(.139+.68*edge+.64*sharp+.67*lip+.11*cut);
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
    for(int i=0;i<12;i+=2){
      vec3 heel=feet[i],line=feet[i+1]-heel;
      float s=clamp(dot(P.xy-heel.xy,line.xy)/max(.0001,dot(line.xy,line.xy)),.14,.89);
      vec3 p=heel+s*line;
      vec2 diff=(P.xy-p.xy)/(0.089+.58*p.z);
      float contact=.88*exp(-dot(diff,diff))/(1.+24.*p.z);
      vec2 trail=(P.xy-heel.xy-.41*line.xy+vec2(-.094,.213))*vec2(3.6,2.16);
      c*=(1.-contact)*(1.-.47*exp(-dot(trail,trail)));
    }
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
        c=C*vec3(.41,.213,.144)+bg*.49;
        c+=amber*(.22+cut*.13+floor*.34)*smoothstep(1.05,1.101,P.z);
        c+=vec3(.343,.32,.29)*stripe(P.z-1.149,.0038);
        c+=vec3(.32,.18,.073)*stripe(P.z-1.107,.003);
      }else if(id==${s.ice}){
        c=vec3(.792,.653,.526)+.28*vec3(1.,.68,.376)*sin(19.*dot(n,v))+.49*sheen;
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
  if(id==${s.patron})c*=.61;
  if(id==${s.tube})c*=mix(vec3(.79,.514,.64),vec3(.52,.43,.79),step(C.x,C.b));
  c=mix(c,vec3(.116,.041,.174),fog);
  color=vec4(c,opacity);
}`;
