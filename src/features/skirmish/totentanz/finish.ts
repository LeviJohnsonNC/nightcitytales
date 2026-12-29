/** Circle of confusion from actual scene depth. Keep a crisp foreground
 * edge against a soft background and pull focus without swapping imagery. */
import { near, far } from "./lens";

export const cover = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
export const grade = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D scene,z;
uniform mat4 view;
uniform vec2 pixel;
uniform vec3 eye;
uniform float focus, iris, time, intensity;
uniform mat4 head;
float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float at(vec2 p){
  float d=texture(z,p).r;
  return ${near * far}/(${far.toFixed(1)}-d*${far - near});
}
float coc(float d){
  // Hold the near braid, far iris and the cheek between them.
  // Continue to rack to the gun and the opposing shoulder beyond that.
  float offset=d-focus;
  return sign(offset)*min(1.,max(0.,abs(offset)-.059)/d);
}
vec3 lens(float d,float c,float k){
  vec3 raw=textureLod(scene,uv,0.).rgb;
  float r=abs(c)*iris;
  float radius=min(19.,r/pixel.y);
  // Lift the optical centres slightly for a bright out-of-focus practical.
  if(radius<.52){
    // Subpixel strand, beard and eyelash edges. Only soften in the
    // direction of an edge, never down a crease in the texture.
    vec3 nw=textureLod(scene,uv-pixel*.625,0.).rgb;
    vec3 ne=textureLod(scene,uv+vec2(.625,-.625)*pixel,0.).rgb;
    vec3 sw=textureLod(scene,uv+vec2(-.625,.625)*pixel,0.).rgb;
    vec3 se=textureLod(scene,uv+pixel*.625,0.).rgb;
    vec3 luma=vec3(.299,.587,.114);
    vec2 slope=vec2(dot(nw+ne-sw-se,luma),dot(ne+se-nw-sw,luma));
    float contrast=length(slope);
    if(contrast<.098)return raw;
    vec2 tangent=pixel*slope/contrast;
    vec3 along=.5*(textureLod(scene,uv+.58*tangent,0.).rgb+textureLod(scene,uv-.58*tangent,0.).rgb);
    return mix(raw,along,.72*smoothstep(.098,.36,contrast));
  }
  float bias=clamp(log2(radius*.41),0.,2.63);
  float w=1.;
  vec3 sum=raw;
  vec2 v=vec2(cos(k),sin(k));
  mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
  for(int i=0;i<12;i++){
    v=turn*v;
    vec2 p=uv+v*pixel*sqrt((float(i)+.6)/12.)*radius;
    float w0=1.-smoothstep(.033,.225,(d-at(p))/d);
    vec3 s=textureLod(scene,p,bias).rgb;
    w0*=.96+1.92*pow(max(s.b,s.r),3.);
    sum+=w0*s;
    w+=w0;
  }
  return mix(raw,sum/w,smoothstep(.52,1.75,radius));
}
// A pair of samples on either side cancels a sloping cheek. A lip,
// eyelash, cable or collar that stands proud occludes one side. Work
// in metres so the shade does not crawl as a portrait fills the frame.
float recess(float d,vec2 delta,float width){
  vec2 diff=d-vec2(at(uv+delta),at(uv-delta));
  vec2 slopes=diff*inversesqrt(width*width+diff*diff);
  // Ignore the pair at silhouettes. One-sided rejection would ink a rim
  // along an otherwise smooth skull or a shoulder against the room.
  float valid=1.-smoothstep(.021,.058,max(abs(diff.x),abs(diff.y)));
  return valid*max(0.,slopes.x+slopes.y-.22);
}
vec3 hot(vec2 p,float level){
  vec3 c=textureLod(scene,p,level).rgb;
  return c*smoothstep(.424,.888,max(c.r,max(c.g,c.b)));
}
// Moving shafts in the space between the lens and the nearest surface.
// Integrate the closest approach of a viewing ray and a lamp's axis.
float cone(vec3 ray,vec3 bulb,vec3 dir,float reach){
  vec3 rel=bulb-eye;
  float parallel=dot(dir,ray);
  float along=(dot(rel,ray)-dot(dir,rel)*parallel)/max(.004,1.-parallel*parallel);
  float h=max(0.,along*parallel-dot(dir,rel));
  float delta=length(along*ray-rel-dir*h);
  float w=.084+h*.158;
  return smoothstep(.31,1.91,along)*smoothstep(.0,.76,reach-along)
    *(1.-smoothstep(.06,w*1.9,delta))*(1.-smoothstep(3.2,5.9,h));
}
void main(){
  float depth=at(uv);
  float g=noise(gl_FragCoord.xy);
  vec3 c=lens(depth,coc(depth),g*6.28);
  vec3 fog=hot(uv,3.)*.20;
  vec3 bloom=hot(uv,4.);
  for(int j=1;j<=3;j++){
    vec2 o=vec2(float(j)*13.*pixel.x,0.);
    fog+=.034*(hot(uv+o,2.8)+hot(uv-o,2.8));
  }
  vec3 axisX=vec3(view[0].x,view[1].x,view[2].x);
  vec3 axisY=vec3(view[0].y,view[1].y,view[2].y);
  vec3 axisW=vec3(view[0].w,view[1].w,view[2].w);
  float span=2.*depth/length(axisY-dot(axisY,axisW)*axisW);
  if(span<1.09&&abs(depth-focus)<.37){
    vec2 unitUV=vec2(pixel.x/pixel.y,1.)/max(span,.1);
    float shade=recess(depth,unitUV*vec2(.0019,.00083),.0021)
               +recess(depth,unitUV*vec2(-.0014,.0034),.0037)
               +recess(depth,unitUV*vec2(.00327,-.0052),.0062)
               +recess(depth,unitUV*vec2(.007,.0031),.0078);
    float contact=(1.-smoothstep(.72,1.09,span))*(1.-smoothstep(.14,.37,abs(depth-focus)));
    c*=1.-min(.32,shade*.117)*contact;
  }
  vec3 xx=axisX-dot(axisX,axisW)*axisW;
  vec3 yy=axisY-dot(axisY,axisW)*axisW;
  vec3 dir=axisW+xx*((2.*uv.x-1.)-dot(axisX,axisW))/dot(xx,xx)
    +yy*((2.*uv.y-1.)-dot(axisY,axisW))/dot(yy,yy);
  vec3 ray=normalize(dir);
  float reach=depth*length(dir);
  vec3 mag=vec3(.59,.034,.231),indigo=vec3(.231,.056,.58);
  c+=mag*cone(ray,vec3(3.21,.24,3.43),normalize(vec3(-.34+.37*sin(time*1.21),.09,-1.)),reach)*.43;
  c+=indigo*cone(ray,vec3(-3.7,-.51,3.81),normalize(vec3(.41,.28+.27*sin(time*1.31),-1.)),reach)*.58;
  c+=mag*cone(ray,vec3(-1.99,1.44,3.26),normalize(vec3(.37+.207*sin(time*1.63),-.16,-1.)),reach)*.34;
  c+=bloom*vec3(.13,.083,.175)+fog*vec3(.39,.261,.447);
  // Track the light in the assembly, including occlusion. The housing
  // throws a narrow shadow onto his skin just outside the socket.
  vec3 lamp=(head*vec4(-30.5,91.65,.61,1.)).xyz;
  vec4 clip=view*vec4(lamp,1.);
  vec2 projected=.5+.5*clip.xy/max(.01,clip.w);
  if(clip.w>.076&&all(lessThan(abs(projected-.5),vec2(.5)))){
    float along=clip.w-at(projected);
    float visible=(1.-smoothstep(.003,.014,along))*smoothstep(-.03,-.004,-along-.008);
    vec2 d=(uv-projected)*vec2(pixel.y/pixel.x,1.)*(clip.w*2./length(yy))/.011;
    float facing=smoothstep(.02,.72,dot(-ray,normalize(mat3(head)*vec3(-.263,1.,.073))));
    float glow=visible*facing;
    float ring=length(d);
    vec3 rel=eye+depth*dir-lamp;
    float local=length(rel);
    float steel=1.-smoothstep(.02,.047,local);
    float under=smoothstep(.012,.023,depth-clip.w);
    c*=1.-.47*steel*under;
    c+=vec3(.076,.007,.004)*steel*(1.-smoothstep(.041,.06,local))*intensity;
    float streak=1./(1.+d.y*d.y*81.+d.x*d.x*.025);
    float lift=.17/(1.+1.62*ring*ring)+.061*streak;
    c+=vec3(1.,.12,.077)*lift*glow*(.29+.82*intensity);
  }
  // Shoulder in the highlights, blue-black toe, very fine film grain.
  c=c*(1.267-.181*c)-.038;
  c+=vec3(.021,.019,.044)*(1.-smoothstep(.02,.48,c.g));
  vec2 a=(uv-.5)*vec2(.96,1.);
  c*=1.-.42*smoothstep(.056,.64,dot(a,a));
  c+=(g-.5)*.012;
  color=vec4(c,1.);
}`;

export const dustVertex = `#version 300 es
uniform mat4 view;
uniform float time,density;
out float light;
float random(float seed){return fract(sin(seed*91.73+2.19)*917.78);}
void main(){
  float n=float(gl_VertexID);
  vec3 p=vec3(random(n),random(n+.23),random(n+.79))*vec3(7.,3.3,2.42)-vec3(3.5,1.21,-.44);
  p.x+=sin(n+time*.41)*.36;
  p.z+=cos(n+time*.26)*.24;
  gl_Position=view*vec4(p,1.);
  light=.57*(.5+.5*cos(n+time*2.62))*smoothstep(.43,1.31,gl_Position.w);
  gl_PointSize=clamp(density*(1.+3.26*random(n+.45))/max(.24,gl_Position.w),1.,6.);
}`;
export const dustFragment = `#version 300 es
precision highp float;
in float light;
out vec4 color;
void main(){
  float a=1.-smoothstep(.07,.5,length(gl_PointCoord-.5));
  color=vec4(.96,.56,.45,a*light);
}`;
