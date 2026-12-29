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
      vec3 cell=floor(p*2.34);
      float seed=hash2(cell.xy+cell.z*vec2(.73,.461));
      vec2 grainUV=p.xz+vec2(.62,-.695)*p.y;
      float stip=stipple(grainUV*1.61,.21)*close;
      float pores=((seed-.5)*.567-.73*stip)*close;
      vec3 albedo=base*(1.+pores*.131);
      if(braided){
        float hairline=p.z+36.*(1.-smoothstep(15.,67.,p.y));
        float roots=smoothstep(28.,58.,hairline);
        float lash=gauss(abs(p.x)-31.,20.)*gauss(p.z-3.,7.)*forward;
        albedo*=vec3(1.-.551*roots,1.-.61*roots,1.-.51*roots)*(1.-.32*lash);
      }
      float clipper=0.;
      if(bearded){
        // A feathered, closely shaved crown falls away at the temples.
        float edge=79.+.105*abs(p.x)-.743*max(0.,64.-p.y);
        clipper=smoothstep(edge-6.,edge+14.,p.z+pores*6.+1.65*sin(p.x*.15));
        clipper*=smoothstep(-11.,22.,p.z);
        albedo=mix(albedo,albedo*vec3(.714,.732,.73),clipper*(.628+pores*1.01));
        albedo*=vec3(.795,.744,.723);
        float contact=gauss(length((p.xz-vec2(-30.,0.))*vec2(.98,1.1)),25.);
        float plate=smoothstep(41.,63.,-p.x)*gauss(p.z-1.,23.)*smoothstep(-6.,35.,p.y);
        albedo*=1.-.54*contact-.45*plate;
      }
      float depth=dot(normal,key);
      vec3 warmth=vec3(1.,.68,.55)*gauss(depth+.15,.43);
      vec3 fillLight=vec3(.268,.213,.271)+.098*sat(.6+normal.z)+.087*warmth;
      vec3 keyLight=vec3(.723,.68,.628)*turnKey;
      vec3 skinTone=albedo*(fillLight+keyLight);
      if(!bearded&&!braided)skinTone*=vec3(.927,.882,.867);
      float oil=(.25+.57*bone+.26*mouth)*(1.-.73*clipper);
      float wet=(.072*soft+.109*sharp)*oil;
      float sheen=light(dot(normal,normalize(halfWay+.38*right)),35.);
      wet+=.034*cheek*sheen;
      if (braided) {
        wet+=.037*cheek*sharp+.045*mouth*gauss(p.z+68.,5.1)*(.43+sharp);
        wet+=.043*light(dot(normal,normalize(key+.36*right+to)),71.)*bone;
      }
      wet*=clamp(1.+pores*1.21,.08,1.68);
      skinTone+=vec3(1.,.804,.712)*wet;
      skinTone+=neonEdge*(.221*albedo+(.194+.31*fringe)*(1.-.77*nose)*(1.-.42*clipper));
      vec3 edgeTint=mix(vec3(1.,.067,.285),vec3(.235,.27,.586),smoothstep(-.17,.17,turn));
      skinTone+=edgeTint*light(1.-faceOn,2.21)*(.659+.427*normal.z)*.96*smoothstep(29.,64.,abs(p.x));
      skinTone+=vec3(.115,.045,.037)*back*albedo;
      shade=mix(skinTone*ao,shade,.034);
    }else if(part==${F.cornea}){
      // The uncovered eye opposite Krail's prosthesis has a real pupil.
      // Leave Ember's mismatched implants visible behind her blinking lids.
      vec2 center=vec2(map.x<448.?350.:545.,402.);
      vec2 delta=map.xy-center-vec2(8.4*expression.y,1.3*min(0.,expression.z));
      float d=length(delta)*(braided?1.119:.958);
      float orbit=atan(delta.y,delta.x+.0001);
      float radial=.64+.21*cos(orbit*27.-d*.149)+.15*sin(orbit*53.+d*.31);
      float shadeLid=smoothstep(.036,.336,map.w/256.-expression.x);
      float band=gauss(d-11.1,4.1)*radial;
      vec3 pigment=mix(vec3(.031,.019,.023),vec3(.358,.164,.065),band);
      if(braided){
        vec3 tint=map.x<448.?vec3(.04,.701,1.):vec3(1.,.455,.074);
        pigment+=tint*(.74*band+.26*gauss(d-12.3,1.19)+.122*gauss(d-7.,1.2));
      }
      vec3 irisLight=mix(pigment,vec3(.025,.011,.019),smoothstep(13.4,16.4,d));
      vec3 sclera=mix(base,vec3(.575,.501,.461),.284)*.767;
      vec3 globe=mix(irisLight,sclera,smoothstep(15.9,18.,d));
      globe*=.39+.61*shadeLid;
      vec2 flash=delta-vec2(-4.4,-2.1);
      globe+=vec3(.971,.833,.761)*gauss(length(flash*vec2(.79,1.)),2.47)*(.37+.63*shadeLid);
      shade=globe+vec3(.708,.84,.97)*glint*.63;
    }else if(part==${F.roots} && map.w<0.) {
      // Separate, very fine hairs over the dark, combed feed-in.
      float rake=map.x*66.+1.8*sin(map.y*5.9+map.x*3.7);
      float line=hash2(vec2(floor(rake),floor(7.*map.y)));
      float strand=step(-1.5,map.w);
      float dye=mix(.132+.211*line,map.z/256.,strand);
      vec3 root=mix(vec3(.068,.033,.041),vec3(.43,.345,.489),dye);
      root+=vec3(.206,.097,.149)*smoothstep(.41,.94,dye);
      float flash=.039+.577*strand*smoothstep(.4,.93,dye);
      shade=root*(.57+.52*turnKey)+.042*soft+flash*neonEdge;
    }else if(part==${F.strand}||part==${F.roots}||part==${F.nap}){
      float mask=part==${F.strand}?1.:.28;
      // Measure the lengthwise direction on the actual lit surface.
      vec3 run=dFdx(map.x)*dFdy(W)-dFdy(map.x)*dFdx(W);
      float fibre=light(1.-abs(dot(run,halfWay))*inversesqrt(max(1.e-12,dot(run,run))),7.4);
      float tip=smoothstep(0.,1.,map.z/256.);
      float split=hash2(vec2(floor(map.x*.113),floor(map.y*.022)));
      vec3 lock=base*mix(vec3(.411,.307,.466),vec3(.894,.762,.911),turnKey);
      lock*=.69+.342*split;
      if(braided){
        float strand=hash2(vec2(floor(1.21*map.x),floor(.028*map.y)));
        float gradient=smoothstep(0.,.86,tip);
        lock*=vec3(1.04,.873,.96)*(.63+.41*strand+.29*gradient);
        lock+=vec3(.036,.025,.05)*turnKey;
      }
      lock+=vec3(.149,.123,.158)*fibre*turnKey*mask*(.33+.67*tip);
      lock+=neonEdge*(.31+.66*(1.-faceOn))*(.82+.39*split)*mask;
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
        vec3 salt=mix(vec3(.098,.059,.06),vec3(.637,.59,.594),pow(value,1.85));
        salt*=.78+.331*turnKey-.161*dark;
        shade=(mix(salt,base,(.29-.156*guardHair)*(1.-dark))+.015*soft+.137*neonEdge)*ao;
      }
    }else if(braided&&part==${F.brass}){
      float edge=light(1.-faceOn,2.3);
      float cut=light(abs(dot(normal,normalize(-right+to*.31+up*.24))),24.);
      shade=vec3(.76,.266,.147)*(.248+.362*turnKey)+vec3(.305,.167,.083)*soft
           +vec3(.852,.587,.41)*(sharp+.402*edge+.683*cut)+.39*neonEdge;
    }else if(part==${F.fabric}||part==${F.vest}||part==${F.guard}||part==${F.sleeve}){
      // A waxed jacket folds in broad planes. Webbing and ballistics
      // keep a finer repeat under the same grazing light.
      bool hide=part==${F.fabric};
      vec2 coord=bound.xz+bound.y*vec2(.7,-.89);
      vec2 weave=coord*vec2(2.48,3.09);
      float lod=1.-smoothstep(1.43,3.72,length(fwidth(weave)));
      float thread=sin(weave.x+weave.y)*sin(weave.y-weave.x);
      float grain=hash2(floor(coord*1.64))-.5;
      vec3 fabric=base*(.6+.47*turnKey)*ao;
      fabric*=.855+lod*(grain*.21+thread*(hide?.025:.174));
      float edge=light(1.-faceOn,2.41);
      if(hide&&bearded){
        fabric*=vec3(.79,.73,.816);
        fabric=mix(fabric,vec3(.262,.084,.085)*(.286+.65*turnKey)*ao,.21);
        fabric/=1.+.86*max(fabric.r-.22,0.);
      }
      float roughness=(.034*soft+.022*sharp)*(1.+grain*lod);
      vec3 grainLight=vec3(1.,.751,.636)*roughness+neonEdge*(.21+.53*edge)*ao;
      shade=mix(fabric+grainLight,shade,hide?.111:.198);
    }else{
      // Hold detail in graphite plates and dark cloth as they turn.
      vec3 indirect=vec3(.427,.329,.487)+turnKey*vec3(.46,.49,.413);
      vec3 room=ao*base*indirect+neonEdge*ao*(.152+.43*(1.-faceOn));
      shade=shade*(.42+.195*turnKey)+room*.39;
    }
  }
`;
