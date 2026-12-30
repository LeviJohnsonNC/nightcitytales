import { BONES } from "@/features/play/people/bones";
import { CAP_PI, CAP_ROWS, FINISH as F, SHOULDER_TWIST } from "./format";
import { bind } from "./hands";

export const armShape = `
// The first component is the displacement. Its negative slope
// rotates the highlights as muscle moves under the skin.
vec2 swell(float d,float center,float width,float mm) {
  return arch(d,center,width)*mm*vec2(1.,2.*(d-center)/(width*width));
}
// Tendon and bone vary less with training than the muscle belly.
// Use the same build and frame as the jacket. Leave a gradual return
// to the exact bind radius under the strap at the wrist.
float armTaper(){
  float lean=1.-smoothstep(-.135,.02,reg[2].w);
  float built=smoothstep(.01,.14,reg[2].w);
  return (.075+.486*reg[2].z)*(1.-.84*built)+.357*lean;
}
// One continuous coordinate along the upper arm and forearm. The
// relaxed mesh owns the silhouette. The elbow hinge shortens the
// biceps, gathers the inside crease and keeps the outside rounded.
void armBend(vec3 source, inout vec3 p, inout vec3 n, inout vec3 joints, inout float ao) {
  bool right=source.x>0.;
  vec3 side=vec3(right?1.:-1.,1.,1.);
  int a=right?${BONES.indexOf("armR")}:${BONES.indexOf("armL")};
  int b=right?${BONES.indexOf("foreR")}:${BONES.indexOf("foreL")};
  vec3 u=side*vec3(${bind.armR.y.join(",")});
  vec3 v=side*vec3(${bind.foreR.y.join(",")});
  vec3 from=source-1000.*side*vec3(${bind.foreR.o.join(",")});
  float lower=smoothstep(-59.,52.,.5*dot(from,u+v));
  vec3 axis=normalize(mix(u,v,lower));
  float d=dot(from,axis);
  if(d>224.||d< -284.)return;
  vec3 radial=from-axis*d;
  vec3 dir=radial/max(1.,length(radial));
  vec3 fold=-normalize(mix(vec3(${bind.armR.z.join(",")}),vec3(${bind.foreR.z.join(",")}),lower))*side;
  float face=dot(dir,fold);
  float bend=smoothstep(.015,1.29,1.-dot(mat3(skin[a])*u,mat3(skin[b])*v));
  float taper=armTaper();
  if(joints.x==${BONES.indexOf("chest")}.)taper*=smoothstep(.005,.89,joints.z);
  float mass=.96+reg[2].w-.19*reg[2].z-.26*taper;
  float inner=smoothstep(-.16,.8,face);
  float outer=1.-smoothstep(-.9,-.23,face);
  float edge=max(0.,1.-face*face);
  // Distribute the fold over more rows as the elbow closes.
  float width=mix(62.,107.,bend);
  if(abs(d)<width){
    float soft=smoothstep(-width,width,d);
    float w=joints.x==float(b)?1.:joints.z;
    joints=vec3(float(a),float(b),mix(w,soft,inner*bend));
  }
  vec2 crease=swell(d,-9.,26.,(1.8+2.1*bend)*inner);
  vec2 shape=swell(d,-112.-29.*bend,56.,(3.3+5.6*bend)*(.87*inner+.36*edge))
    +swell(d,-117.,72.,(4.3-2.4*bend)*outer)
    +swell(d,-59.,29.,edge*(2.3+1.6*bend))
    +swell(d,3.,27.,(3.1+8.6*bend)*outer)-crease
    +swell(d,76.,53.,(1.9+1.3*bend)*(.71+.29*inner))
    +swell(d,164.,44.,1.5)-swell(d,38.,34.,bend*(.8+8.7*inner));
  float w=smoothstep(-220.,-159.,d)*(1.-smoothstep(188.,224.,d));
  // Take the most volume out of the muscle belly. Leave enough
  // at the insertion and elbow to connect the two halves of a lean arm.
  vec2 fit=swell(d,-227.,56.,1.)+swell(d,-132.,89.,8.97)+swell(d,-53.,57.,2.57)
    +swell(d,81.,80.,7.56)+swell(d,159.,45.,4.32);
  float seam=smoothstep(-284.,-237.,d)*(1.-smoothstep(168.,221.,d));
  vec2 delta=w*mass*shape-fit*seam*taper
    +seam*(swell(d,-197.,64.,2.57+3.25*taper)+swell(d,-27.,41.,2.06+2.18*inner));
  p+=dir*delta.x;
  n=normalize(n+axis*delta.y);
  ao*=1.-w*(.092*crease.x+.046*arch(d,-179.,37.)*edge);
}

// The cuff follows the bend, while the thumb can turn all the way
// around a handle. Interpolating both bone matrices flattens the
// sleeve on a quarter turn and can fold it inside out on a half turn.
void cuff(vec3 joints,vec3 p,vec3 n,inout vec3 point,inout vec3 normal){
  vec3 side=vec3(sign(p.x),1.,1.);
  mat4 fore=skin[int(joints.x)];
  mat3 palm=mat3(skin[int(joints.y)]);
  vec3 axis=side*vec3(${bind.foreR.y.join(",")});
  vec3 pivot=side*vec3(${bind.handR.o.join(",")});
  vec3 swing=cross(mat3(fore)*axis,palm*axis)*(.52*joints.z);
  float k=1./(1.+sqrt(max(0.,1.-dot(swing,swing))));
  vec3 r=mat3(fore)*(p*.001-pivot);
  // The palm has the same two bone indices. Return to its original
  // skinning under the strap before reaching the knuckles.
  float under=1.-smoothstep(.7,1.,joints.z);
  vec3 aim=mat3(fore)*n;
  point=mix(point,(fore*vec4(pivot,1.)).xyz+r+cross(swing,r+k*cross(swing,r)),under);
  normal=mix(normal,aim+cross(swing,aim+k*cross(swing,aim)),under);
}

void shoulder(float sideX,vec3 joints,vec3 delta,inout vec3 point,inout vec3 material){
  // Drive the corrective from the humerus in chest space. Turning
  // the whole actor or leaning to one side must not flex the arm.
  mat3 torso=mat3(skin[${BONES.indexOf("chest")}]);
  mat4 arm=skin[int(joints.y)];
  vec3 side=vec3(sign(sideX),1.,1.);
  vec3 axis=mat3(arm)*(side*vec3(${bind.armR.y.join(",")}));
  vec3 dir=transpose(torso)*axis;
  float outwards=side.x*dir.x;
  float reach=smoothstep(.12,.68,dir.y-.77*outwards)*(1.-smoothstep(.06,.44,outwards));
  point+=torso*delta*.001*reach;
  vec3 pivot=(arm*vec4(side*vec3(${bind.armR.o.join(",")}),1.)).xyz;
  float lift=smoothstep(.32,.81,dir.y);
  float roll=smoothstep(.0,.22,joints.z)*(1.-smoothstep(.54,1.,joints.z));
  float raised=roll*max(reach,lift);
  if(material.z==${F.skin}.){
    float top=4.*joints.z*(1.-joints.z);
    float taper=armTaper();
    vec3 alongArm=point-pivot;
    vec3 barrel=alongArm-axis*dot(axis,alongArm);
    vec3 outward=barrel/max(.001,length(barrel));
    float flank=abs(dot(torso[1],outward));
    float tighten=.036+.084*taper+(.02+.06*taper)*flank;
    point-=top*(1.-.74*lift)*(barrel*tighten+torso*vec3(side.x*.005,.001,.009)*taper);
    N=mix(N,outward,roll*(.31+.23*taper));
  }
  if(lift>0. && curl.x>0.){
    // A raised arm needs a different curve from the dropped one.
    // Fit the first tangent to the yoke and the last to the upper arm.
    // Keep the high point over the joint as the humerus rolls inward.
    float u=curl.x/${CAP_ROWS}.;
    float t=curl.y*${Math.PI / CAP_PI};
    float s=sin(t), c=cos(t);
    float mass=1.+reg[2].w*.51-.119*reg[2].z;
    vec3 x=mat3(arm)*(side*vec3(${bind.armR.x.join(",")}));
    vec3 z=mat3(arm)*(side*vec3(${bind.armR.z.join(",")}));
    vec3 outer=-x*${Math.cos(SHOULDER_TWIST)}+z*${Math.sin(SHOULDER_TWIST)};
    vec3 front=-x*${Math.sin(SHOULDER_TWIST)}-z*${Math.cos(SHOULDER_TWIST)};
    vec3 ring=s*outer+c*front;
    vec3 copyN=N;
    vec3 seam=fitTo(vec3(side.x*(149.+23.*s*s),-16.+78.*c,1428.5+66.5*s),joints.x,copyN);
    vec3 root=(skin[int(joints.x)]*vec4(seam*.001,1.)).xyz;
    vec3 A=root+torso*vec3(side.x*(.065+.006*s),.018-.013*s+.011*c,.021*s-.007+.022*c);
    vec3 endPoint=pivot+(.118-.032*s)*axis+mass*(.056*s*outer+.064*c*front);
    vec3 lateral=normalize(side.x*cross(axis,torso[2]));
    vec3 high=side.x*cross(lateral,axis);
    vec3 around=s*lateral+c*high;
    vec3 B=pivot+axis*(.033-.023*s)+mass*(.086*around+.028*ring)
                  +torso*vec3(side.x*(.016-.019*s),-.016,.002+.011*s);
    // The guide falls away at both ends. The authored positions
    // and normals are shared by the two pieces at each seam.
    float h=1.-u;
    vec3 curve=root*h*h*h+3.*h*u*mix(A,B,u)+endPoint*u*u*u;
    point=mix(point,curve,lift*smoothstep(.025,.225,u)*(1.-smoothstep(.62,.995,u)));
  }
  vec3 radial=point-pivot+torso*vec3(.008*side.x,.039,.023)*lift;
  radial-=axis*max(0.,dot(radial,axis));
  N=mix(N,radial/max(.001,length(radial)),.92*raised);
  if(material.z==${F.skin}.)material.y=mix(material.y,1.,.56*raised);
}
`;
