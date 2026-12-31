import { FINISH as F } from "../models/format";

/** Ember's two lenses. Anchor the orbit, under-lid shadow and water line to
 * the socket. Move just the pair of irises. The top practical reflects
 * from the curved cover and travels less than the pupil underneath it. */
export const optics = `
  if (marks[3].w==7. && part==${F.cornea}){
    float s=map.x<448.?1.:-1.;
    vec2 socket=map.xy-vec2(s>0.?350.:545.,402.);
    vec2 gaze=vec2(14.7*expression.y+s*inflection.w*3.12,
                    9.6*inflection.x+1.1*min(0.,expression.z)+.38);
    vec2 local=socket-gaze;
    float r=length(local);
    float a=atan(local.y,local.x+.0001);
    vec2 uvEye=map.zw/256.;
    float edge=smoothstep(.14,.52,abs(uvEye.x-.5));
    float upper=uvEye.y-closure();
    float bottom=smoothstep(.73,1.,uvEye.y);
    float soft=smoothstep(.0,.5,upper);
    float rim=gauss(r-16.6,1.8);
    float fibres=.55+.29*sin(a*29.+r*.32)+.16*cos(a*58.-.47*r);
    float pupil=9.36-1.03*inflection.w+.38*expression.z;
    float ring=smoothstep(pupil-.64,pupil+.84,r)*(1.-smoothstep(16.3,19.8,r));
    vec3 tint=s>0.?vec3(.104,.525,.74):vec3(.824,.412,.118);
    vec3 glass=vec3(.018,.012,.028)+.053*tint;
    float beam=.32+.36*smoothstep(-9.,12.,local.y);
    glass+=tint*(beam*(.42+.61*fibres)+.23*rim+.17*gauss(r-pupil-1.2,1.17))*ring;
    glass+=tint*.11*gauss(r-17.9,.87)*step(.12,cos(19.*a));
    vec3 white=mix(vec3(.50,.436,.426),vec3(.261,.112,.097),edge);
    vec3 eye=mix(glass,white,smoothstep(19.6,21.96,r));
    eye*=(.41+.59*soft)*(1.-.35*bottom-.24*edge);
    vec2 flash=socket-.42*gaze+vec2(4.15,1.16);
    float window=gauss(length(flash*vec2(.72,1.)),3.36);
    float spot=gauss(length(flash+vec2(.1,.62)),1.74);
    float tear=gauss(uvEye.y-.935,.034)*gauss(uvEye.x-.348,.171);
    vec3 sheen=vec3(.49,.718,1.)*window*.41+vec3(1.,.93,.81)*spot*.86;
    sheen+=vec3(.44,.172,.16)*gauss(length(flash-vec2(12.,4.61)),1.91);
    shade=eye+sheen*smoothstep(.002,.13,upper)+vec3(.115,.135,.15)*tear;
    shade*=1.-.61*closure()*closure();
  }
`;
