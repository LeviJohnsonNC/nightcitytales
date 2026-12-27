#version 300 es
precision highp float;
precision highp int;
in vec3 wpos;
in float depth, intensity;
in vec2 signUV;
flat in int mat;
uniform float mirror, zone, time, daylight, sunset;
uniform sampler2D signs;
uniform bool hologram;
uniform vec3 pin;
out vec4 px;

float hash(vec2 p) {
    vec3 p3=fract(p.xyx*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
}

vec3 ground(vec2 pos){
    vec3 c=mat==56?vec3(.032,.095,.15):vec3(.036,.077,.142);
    // The source has separate surfaces. Keep a quiet local cast beneath
    // each skyline and pick up the active district in magenta.
    c+=.024*cos(float(mat)*.83+vec3(0.,2.,4.));
    c+=daylight*vec3(.11,.137,.137);
    if(float(mat)==zone)c+=vec3(.145,.012,.054);
    float grid=abs(fract(pos.x*7.)-.5)+abs(fract(pos.y*7.)-.5);
    float n=hash(floor(pos*72.));
    c+=vec3(.013,.02,.032)*(n+.3*smoothstep(.61,.89,grid));
    return c;
}

vec3 facade(vec2 pos,vec3 N){
    float roof=abs(N.y);
    float loft=smoothstep(.18,1.37,wpos.y);
    float rim=max(dot(N,normalize(vec3(-.4,.72,.12))),0.);
    float warm=max(dot(N,normalize(vec3(1.,.19,-.37))),0.);
    float cold=max(dot(N,normalize(vec3(-.31,.55,.86))),0.);
    float hot=1.-smoothstep(.2,2.,distance(pos,vec2(-.58,-2.45)));
    float tint=.5+.5*sin(pos.x*6.+pos.y*4.);
    vec3 steel=vec3(.075,.095,.16)+vec3(.043,.042,.054)*loft+vec3(.041,.056,.069)*roof;
    if(mat==4||mat==70)steel*=.74;
    if(mat==11||mat==36)steel*=vec3(.67,.58,.57);
    vec3 c=steel+vec3(.018,.082,.109)*cold+vec3(.008,.092,.152)*rim*(1.-hot*.52);
    c+=vec3(.192,.005,.043)*warm*(.46+tint*.39+hot*.73);
    c+=vec3(.091,-.021,.008)*hot*(.51+rim);
    c+=daylight*(vec3(.092,.134,.166)+warm*vec3(.27,.24,.147)+rim*vec3(.148,.214,.207));
    c+=sunset*vec3(.46,.158,.023)*(warm+roof*.17);
    if(mat==18||mat==19||mat==26)c+=vec3(.18,.017,.018);
    if(mat==10||mat==75)c*=vec3(.48,.74,.85);
    if(mat==75)c+=vec3(.01,.06,.23)*(.65+.35*sin(pos.x*106.+wpos.y*42.));
    float band=smoothstep(.19,.5,fract(wpos.y*26.));
    c*=.783+.185*band+.071*hash(floor(pos*113.+wpos.y*31.));
    float pane=dot(pos,vec2(abs(N.z),abs(N.x)));
    vec2 block=vec2(pane*27.,wpos.y*34.);
    if(roof<.24 && (mat==3||mat==2||mat==10) && wpos.y>.289 && hot<.26){
        vec2 tile=fract(block);
        float row=hash(floor(block));
        if(row>.773&&tile.x>.26&&tile.x<.76&&tile.y>.44&&tile.y<.88)
            c+=(row>.96?vec3(.64,.41,.12):vec3(.085,.399,.48))*(1.-.45*daylight);
    }
    return c;
}

vec3 stage(vec3 N){
    float pulse=.92+.08*sin(time*2.8+wpos.y*27.);
    if(mat==71)return vec3(1.26,.047,.025)*pulse;
    if(mat==72)return vec3(1.22,.044,.44)*pulse;
    if(mat==73)return vec3(.057,.9,1.3)*pulse;
    if(mat==74)return vec3(1.19,.72,.205);
    if(mat==76){
        float glint=pow(abs(dot(N,normalize(vec3(-.35,.75,.61)))),8.);
        return vec3(.08,.11,.36)+vec3(.19,.58,.76)*abs(N.x)
            +vec3(.84,.04,.26)*max(0.,N.y)+vec3(.82)*glint;
    }
    if(mat==77)return vec3(.41,.14,.93)*pulse;
    if(mat==78)return vec3(.29,.44,.54)+vec3(.14)*abs(N.y);
    if(mat==79)return vec3(1.42,.061,.022)*(.29+.71*smoothstep(.35,.75,sin(time*3.+wpos.z*9.)));
    if(mat>=90)return mat==90?vec3(.15,.21,.32):mat==91?vec3(.36,.84,1.23):vec3(1.21,.19,.037);
    vec3 lit=texture(signs,vec2(signUV.x,(float(mat-80)+signUV.y)/6.)).rgb;
    float scan=.23*pow(max(0.,sin(signUV.x*6.-time*2.5)),4.);
    return lit*(.86+scan)+vec3(.016,.06,.08)*scan;
}

void main(){
    vec3 N=normalize(cross(dFdx(wpos),dFdy(wpos)));
    vec2 pos=wpos.xz;
    float haze=smoothstep(3.,23.,depth)*.43;
    vec3 c;
    if(mat>=61&&mat<=68){
        vec2 uv=gl_PointCoord-vec2(.5);
        float t=length(uv)*2.;
        if(mat==68){
            float mist=hash(floor(uv*13.)+floor(pos*32.));
            px=vec4(vec3(.024,.036,.046)*intensity*(.79+.21*mist)*(1.-smoothstep(.1,1.,t)),1.);
            return;
        }
        float bright=exp(-t*t*23.)+.095*exp(-t*t*4.7);
        c=mat==61?vec3(1.4,.065,.11):mat==62?vec3(.26,.96,1.2):
            mat==63?vec3(1.17,.83,.43):mat==64?vec3(1.07,.377,.131):
            mat==65?vec3(.32,.69,.98):vec3(.96,.58,.32);
        px=vec4(c*c*bright*(1.-haze)*intensity*(1.-.46*daylight),1.);
        return;
    }
    if(mat>=71&&mat!=75)c=stage(N);
    else if(mat==0)c=vec3(.05,.71,.89);
    else if(mat==50)c=vec3(.836,.474,.188)+smoothstep(9.,30.,depth)*vec3(.54,.225,.035);
    else if(mat==51)c=vec3(.084,.283,.427)+daylight*.108;
    else if(mat==52)c=vec3(.075,.425,.62)+daylight*.112;
    else if(mat==53)c=vec3(.52,.068,.23);
    else if(mat==55||mat==56||mat==9||mat==13||mat==14||mat==21||mat==22||
        mat==25||mat==29||(mat>=32&&mat<=35)||(mat>=37&&mat<=49))c=ground(pos);
    else if(mat==5)c=vec3(.41,.93,1.);
    else if(mat==12)c=vec3(1.,.726,.35);
    else if(mat==27)c=vec3(1.,.066,.42)*(.89+.11*sin(time*2.+pos.x));
    else if(mat==24)c=vec3(1.,.28,.083);
    else c=facade(pos,N);
    // At a selected address the arrival pulse follows the shape of the
    // ground and nearby facades. It is never a second source of position.
    if(pin.z>0. && mat<60){
        float d=length(pos-pin.xy);
        float pulse=fract(time*.42);
        float lit=1.-smoothstep(.012,.24,d);
        float sweep=1.-smoothstep(.0,.013,abs(d-.07-.25*pulse));
        c+=lit*vec3(.33,.206,.022)+sweep*vec3(.39,.27,.046)*sin(pulse*3.14159);
        c+=vec3(.156,.056,.043)*lit*sin(wpos.y*88.+time*3.4);
    }
    if(hologram){
        // Let the land outside the streets dissolve into the projector.
        // Published addresses keep their ground coordinates and heights.
        float radius=length((pos-vec2(.12,-2.56))/vec2(8.8,10.4));
        float fade=1.-smoothstep(.69,1.02,radius);
        float alpha=.93;
        if(mat==0||mat==50||mat==51||mat==52||mat==53){
            if(mat==0) c=vec3(.09,1.,1.28);
            if(mat==50)c=vec3(1.22,.23,.48);
            if(mat==51)c=vec3(.09,.37,.66);
        } else if(mat==55||mat==56||mat==9||mat==13||mat==14||mat==21||mat==22||
            mat==25||mat==29||(mat>=32&&mat<=35)||(mat>=37&&mat<=49)){
            vec2 grid=abs(fract(pos*2.+.5)-.5);
            float rule=1.-smoothstep(.0,.017,min(grid.x,grid.y));
            c=vec3(.013,.082,.18)+c*.24+vec3(.01,.24,.32)*rule;
            alpha=.76;
        } else {
            float height=smoothstep(.3,2.,wpos.y);
            float top=abs(N.y);
            float shade=max(0.,dot(N,normalize(vec3(-.5,.8,.4))));
            float bright=clamp(dot(c,vec3(.4,.62,.23)),.0,1.);
            vec3 body=mix(vec3(.021,.076,.194),vec3(.064,.34,.60),shade);
            body+=vec3(.034,.205,.23)*height;
            body+=vec3(.104,.42,.435)*top;
            float window=smoothstep(.81,.92,fract(wpos.y*11.));
            body+=vec3(.046,.19,.17)*window;
            float corporate=1.-smoothstep(.15,1.74,distance(pos,vec2(-.58,-2.45)));
            body=mix(body,vec3(.79,.093,.49)*(.28+height*.5+top*.6+window*.29),corporate);
            c=mix(body,c,smoothstep(.28,.88,bright)) + vec3(.12,.28,.44)*bright;
        }
        px=vec4(c*c*fade*fade,alpha*fade);
        return;
    }
    vec3 air=vec3(.052,.108,.209)+daylight*vec3(.252,.339,.363)+sunset*vec3(.32,.154,.074);
    if(mirror>.5){
        float wave=.55+.25*sin(gl_FragCoord.y*1.47+time*1.56)+.2*hash(floor(gl_FragCoord.xy/vec2(7.,1.)));
        c=vec3(.047,.103,.151)+air*.23+c*vec3(.29,.375,.432)*wave;
    }
    c=mix(c,air,mat==50||mat==0?haze*.46:haze);
    px=vec4(c*c,1.);
}
