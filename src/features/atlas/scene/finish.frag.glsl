#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D scene;
uniform float daylight, sunset, time;
uniform vec2 direction;
uniform bool hologram;
out vec4 px;

// Reflections in the near field are mirrored geometry. At the city scale
// leave a quiet surface between the lighted quay walls.
vec3 water(){
    vec2 p=vec2(uv.x*direction.x+uv.y*direction.y,
                uv.y*direction.x-uv.x*direction.y);
    float swell=sin(p.y*32.+time*.56)+sin(p.x*17.+time*.94);
    float wind=sin(uv.y*477.+p.x*112.+swell*3.+time*1.57);
    float glint=pow(max(0.,wind),12.)*pow(max(0.,swell*.5),4.);
    vec3 color=vec3(.053,.105,.153)+vec3(.051,.145,.179)*daylight;
    color+=vec3(.028,.106,.15)*glint+vec3(.11,.035,.04)*sunset;
    color+=vec3(.008,.022,.026)*swell*.45;
    return color*color;
}

void main(){
    vec4 src=textureLod(scene,uv,0.);
    vec3 base=src.rgb+(1.-src.a)*water();
    vec3 a=textureLod(scene,uv,1.54).rgb;
    vec3 b=textureLod(scene,uv,2.78).rgb;
    vec3 c=textureLod(scene,uv,4.02).rgb;
    float minLight=daylight*.116;
    vec3 bloom=max(a-.065-minLight,vec3(0.))*.31+max(b-.044-minLight,vec3(0.))*.59
             +max(c-.027-minLight,vec3(0.))*.71;
    vec3 col=sqrt(max(vec3(0.),base+bloom*(.96-daylight*.34)));
    col=mix(vec3(dot(col,vec3(.23,.6,.17))),col,1.12);
    if(hologram){
        // The city floats over the actual room. Use land coverage for its
        // silhouette, letting emissive signs spill over the shore.
        vec3 light=sqrt(max(vec3(0.),src.rgb+bloom*.56));
        float line=.93+.07*sin(gl_FragCoord.y*1.69+time*2.3);
        float wave=fract(uv.y*.84-time*.12);
        float sweep=smoothstep(.88,.985,wave)*(1.-smoothstep(.985,1.,wave));
        float shore=max(0.,src.a-textureLod(scene,uv,1.9).a);
        light+=vec3(.15,.96,1.12)*(shore*1.37+sweep*.24)*src.a;
        // Premultiplied output. The unoccupied water is transparent.
        px=vec4(light*line,src.a);
        return;
    }
    float vignette=1.06-.52*dot(uv-.5,uv-.5);
    px=vec4(col*vignette,1.);
}
