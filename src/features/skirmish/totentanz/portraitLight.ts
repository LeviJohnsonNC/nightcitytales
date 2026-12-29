import { FINISH as F } from "@/features/likeness/models/format";

// Only for the three fitted sitters in this room. Material inputs include the
// changing expression, the real skin / fibre maps and bind coordinates in mm.
// The two side lights are the signs at the rail. Keep a warm, broad source
// above the eyeline so the moving red practical doesn't bleach skin or eyes.
export const footlights = `
  {
    bool braided=marks[3].w==7.;
    bool bearded=marks[0].y==4.;
    float faceOn=sat(dot(normal,to));
    float turnKey=smoothstep(-.42,.95,dot(normal,key));
    float back=light(dot(normal,normalize(-right+up*.31-to*.31)),2.75);
    float tube=light(dot(normal,normalize(right+up*.21-to*.48)),2.64);
    float top=light(dot(normal,normalize(up-to*.22)),3.);
    float soft=light(dot(normal,halfWay),15.);
    float sharp=light(dot(normal,halfWay),83.);
    vec3 neonEdge=vec3(1.,.139,.431)*back*(.69+.37*fixture.r)
                  +vec3(.206,.243,.554)*tube+vec3(.24,.108,.237)*top;
    if(face||part==${F.lid}){
      vec3 p=bound-vec3(0.,-2.,1666.);
      float forward=smoothstep(11.,49.,p.y);
      float high=gauss(p.z-35.,27.);
      float cheek=gauss(abs(p.x)-39.,22.)*gauss(p.z+22.,21.);
      float nose=gauss(p.x,14.)*gauss(p.z+27.,24.);
      float mouth=gauss(p.x,24.)*gauss(p.z+59.,10.);
      float bone=(.66*high+.91*cheek+nose+.7*mouth)*forward;
      float fringe=1.-smoothstep(.04,.62,faceOn);

      // Keep the pores attached to the skin through the turn. Integrate
      // them out early on the two-shot and on faces grazing the camera.
      float pixelSpan=max(length(dFdx(p)),length(dFdy(p)));
      float close=1.-smoothstep(.38,1.04,pixelSpan);
      vec3 cell=floor(p*1.31);
      float seed=hash2(cell.xy+cell.z*vec2(.73,.461));
      vec2 grainUV=p.xz+vec2(.62,-.695)*p.y;
      float stip=stipple(grainUV*1.61,.21)*close;
      float pores=((seed-.5)*.92-.88*stip)*close;
      vec3 albedo=base*(1.+pores*.131);
      float clipper=0.;
      if(bearded){
        // A feathered, closely shaved crown falls away at the temples.
        float edge=79.+.105*abs(p.x)-.743*max(0.,64.-p.y);
        clipper=smoothstep(edge-6.,edge+14.,p.z+pores*6.+1.65*sin(p.x*.15));
        clipper*=smoothstep(-11.,22.,p.z);
        albedo=mix(albedo,albedo*vec3(.714,.732,.73),clipper*(.628+pores*1.01));
        albedo*=vec3(.831,.788,.768);
      }
      float depth=dot(normal,key);
      vec3 warmth=vec3(1.,.68,.55)*gauss(depth+.15,.43);
      vec3 fillLight=vec3(.332,.263,.328)+.107*sat(.6+normal.z)+.087*warmth;
      vec3 keyLight=vec3(.64,.595,.559)*turnKey;
      vec3 skinTone=albedo*(fillLight+keyLight);
      float oil=(.25+.57*bone+.26*mouth)*(1.-.73*clipper);
      float wet=(.072*soft+.062*sharp)*oil;
      wet*=clamp(1.+pores*1.21,.08,1.68);
      skinTone+=vec3(1.,.804,.712)*wet;
      skinTone+=neonEdge*(.221*albedo+(.153+.268*fringe)*(1.-.77*nose)*(1.-.42*clipper));
      vec3 edgeTint=mix(vec3(1.,.067,.285),vec3(.235,.27,.586),smoothstep(-.17,.17,turn));
      skinTone+=edgeTint*pow(1.-faceOn,2.83)*(.59+.41*normal.z)*.63*smoothstep(30.,66.,abs(p.x));
      skinTone+=vec3(.115,.045,.037)*back*albedo;
      shade=mix(skinTone*ao,shade,.05);
    }else if(part==${F.cornea}){
      // The uncovered eye opposite Krail's prosthesis has a real pupil.
      // Leave Ember's mismatched implants visible behind her blinking lids.
      vec2 center=vec2(map.x<448.?350.:545.,402.);
      vec2 delta=map.xy-center-vec2(8.4*expression.y,1.3*min(0.,expression.z));
      float d=length(delta);
      float orbit=atan(delta.y,delta.x+.0001);
      float radial=.64+.21*cos(orbit*27.-d*.149)+.15*sin(orbit*53.+d*.31);
      float shadeLid=smoothstep(.04,.35,map.w/256.-expression.x);
      float band=gauss(d-11.4,4.2)*radial;
      vec3 pigment=mix(vec3(.045,.022,.028),vec3(.382,.185,.071),band);
      if(braided){
        vec3 tint=map.x<448.?vec3(.04,.701,1.):vec3(1.,.455,.074);
        pigment+=tint*(.72*band+.51*gauss(d-12.7,1.14)+.162*gauss(d-7.,1.2));
      }
      vec3 irisLight=mix(pigment,vec3(.025,.011,.019),smoothstep(13.4,16.4,d));
      vec3 sclera=mix(base,vec3(.596,.45,.379),.19)*.73;
      vec3 globe=mix(irisLight,sclera,smoothstep(15.9,18.,d));
      globe*=.39+.61*shadeLid;
      vec2 flash=delta-vec2(-4.4,-3.);
      globe+=vec3(.914,.755,.69)*gauss(length(flash*vec2(.79,1.)),2.38)*shadeLid;
      shade=globe+vec3(.708,.84,.97)*glint*.63;
    }else if(part==${F.strand}||part==${F.roots}||part==${F.nap}){
      float mask=part==${F.strand}?1.:.28;
      float fibre=light(1.-abs(dot(fibreTangent,halfWay)-.13),8.1);
      float tip=smoothstep(0.,1.,map.z/256.);
      float split=hash2(vec2(floor(map.x*.113),floor(map.y*.022)));
      vec3 lock=base*mix(vec3(.411,.307,.466),vec3(.894,.762,.911),turnKey);
      lock*=.82+.33*split;
      lock+=vec3(.149,.123,.158)*fibre*turnKey*mask*(.33+.67*tip);
      lock+=neonEdge*(.26+.57*(1.-faceOn))*(.82+.39*split)*mask;
      shade=mix(shade,ao*lock,braided?.88:.52);
    }else if(part==${F.scruff}){
      // On the close-up mesh, w identifies the undercoat, whiskers and
      // eyebrows. The normal portrait uses the unmodified atlas colours.
      if(map.w>=999.){
        float guardHair=step(1000.5,map.w);
        float dark=step(1001.5,map.w);
        float grain=hash2(floor(map.xy*vec2(3.,.46)));
        float curl=hash2(floor(vec2(map.x*3.+2.31*sin(map.y*.41+map.x),map.y*.094)));
        if(guardHair<.5&&map.z/256.<.08+.19*grain)discard;
        float value=mix(.07+.308*grain+.18*curl,map.z/256.,guardHair);
        vec3 salt=mix(vec3(.104,.064,.067),vec3(.55,.509,.511),pow(value,1.97));
        salt*=.856+.318*turnKey-.177*dark;
        shade=(mix(salt,base,.351-.189*guardHair)+.027*soft+.142*neonEdge)*ao;
      }
    }else if(braided&&part==${F.brass}){
      float edge=light(1.-faceOn,2.3);
      shade=vec3(.816,.341,.163)*(.333+.47*turnKey)
            +vec3(.937,.753,.681)*(sharp+.23*soft+.36*edge)+.45*neonEdge;
    }else{
      // Hold detail in graphite plates and dark cloth as they turn.
      vec3 indirect=vec3(.427,.329,.487)+turnKey*vec3(.46,.49,.413);
      vec3 room=ao*base*indirect+neonEdge*ao*(.152+.43*(1.-faceOn));
      shade=shade*(.42+.195*turnKey)+room*.39;
    }
  }
`;
