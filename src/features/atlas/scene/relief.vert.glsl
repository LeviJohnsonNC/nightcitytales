#version 300 es
precision highp float;

layout(location=0) in vec4 position;
layout(location=1) in vec4 motion;
layout(location=2) in vec2 roadEdge;
uniform vec3 center, right, up, back;
uniform vec4 lens;
uniform float mirror, time,shift;
uniform bool hologram;
out vec3 wpos;
out float depth, intensity;
out vec2 signUV;
flat out int mat;

void main(){
    mat=int(position.w);
    vec3 wp=position.xyz;
    intensity=1.;
    signUV=motion.xy;
    float phase=fract(time*motion.w+motion.z);
    float size=.057;
    if(mat>=70 && mat<=79 && motion.w<0.){
        if(mat==78){
            float a=time*(2.8+fract(motion.z*16.)*1.4), c=cos(a), s=sin(a);
            wp.xz=motion.xz+mat2(c,-s,s,c)*(wp.xz-motion.xz);
        }
        float nearRoof=1.-smoothstep(1.05,1.45,distance(center.xz,motion.xz));
        wp=mix(motion.xyz,wp,nearRoof*(1.-smoothstep(3.6,5.7,lens.z)));
    } else if(mat==61 || mat==62){
        size*=1.22;
        intensity=.78+.2*sin(time*2.1+motion.z*40.);
    } else if(mat>=63 && mat<=66){
        wp.xz+=motion.xy*phase;
        if(motion.w!=0.) intensity=smoothstep(.0,.12,min(phase,1.-phase));
        size*=mat>=65?.72:1.;
    } else if(mat==68){
        wp.xy+=vec2(motion.x*phase*phase,motion.y*phase);
        wp.z+=.033*sin(phase*8.)*phase;
        intensity=sin(phase*3.14159);
        size=.053+.29*phase;
    } else if(mat==76){
        float a=time*.73, c=cos(a), s=sin(a);
        wp.xz=motion.xz+mat2(c,-s,s,c)*(wp.xz-motion.xz);
        wp.y+=.009*sin(time*2.);
    } else if(mat>=90){
        wp.xz+=motion.xy*phase;
        wp.y+=.031*sin(time+motion.z*33.);
    }
    if(mat==0 || mat==50 || mat==52){
        wp.xz+=roadEdge*smoothstep(10.,42.,lens.z)*(mat==50?2.65:1.95);
    }
    // Vertical exaggeration makes the skyline legible in a tabletop view.
    if(hologram) wp.y+=max(0.,wp.y-.26)*.92;
    wpos=wp;
    if(mirror>0.){
        wp.y=.1214-wp.y;
        float ripple=sin(wp.z*118.+time*1.9)+sin(wp.x*160.-time);
        wp.xz+=vec2(.003,.002)*ripple;
    }
    vec3 delta=wp-center;
    depth=lens.z-dot(delta,back);
    gl_Position=vec4(dot(delta,right)*lens.x+depth*shift,dot(delta,up)*lens.y,depth*1.00028-.044,depth);
    gl_PointSize=clamp(lens.w*size/max(.01,depth),2.,lens.w*(mat==68?.21:.041));
}
