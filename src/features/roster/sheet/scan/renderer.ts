import { softwareScan } from "./software";
import type { ScanModel } from "./anatomy";
import type { View } from "./projection";

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float shell;
uniform mat4 camera;
uniform vec2 angle;
out float layer;
out float facing;
out float light;
out vec3 world;
void main(){
  gl_Position=camera*vec4(position,1.);
  vec3 n=normalize(normal);
  facing=abs(dot(n,vec3(angle.x,0.,angle.y)));
  light=dot(n,vec3(-.72*angle.y,.69,.72*angle.x));
  world=position;
  layer=shell;
}`;

const fragment = `#version 300 es
precision highp float;
in float layer;
in float facing;
in float light;
in vec3 world;
out vec4 pixel;
uniform int pass;

float grain(vec2 p) {
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
void main(){
  if(pass>=2){pixel=pass==3 ? vec4(.135,.007,.05,1.) : vec4(.006,.067,.087,1.);return;}
  if(pass==0 && layer>.5) discard;
  float rim = pow(1.-min(facing,1.),2.7);
  float noise=grain(floor(gl_FragCoord.xy));
  float grid=smoothstep(.92,1.,cos(world.y*2.2));
  float brightness=1.+.25*(noise-.5);
  if(pass==0) {
    float value=.105+.34*pow(max(0.,light),2.)+rim*.67;
    pixel=vec4(vec3(.055,.73,1.)*value*brightness+vec3(.36,.19,.13)*rim,1.);
  } else if(layer<.5){
    float value=.014+.35*rim;
    pixel=vec4(vec3(.05,.8,1.)*value*brightness,1.);
  } else {
    float value=.014+.47*rim+.017*grid+pow(noise,12.)*.051;
    pixel=vec4(vec3(.02,.93,1.)*value*brightness,1.);
  }
}`;

export type Painter = {
  software?: boolean;
  draw: (view: View, techhair: boolean) => void;
  dispose: () => void;
};

function hologram(gl: WebGL2RenderingContext, model: ScanModel): Painter {
  const program = gl.createProgram();
  if (!program) throw Error("No shader program");
  function compile(type: number, source: string) {
    const shader = gl.createShader(type);
    if (!shader) throw Error("No shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? "Scan shader");
    gl.attachShader(program!, shader);
    gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER, vertex);
  compile(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? "Scan shader link");
  const matrix = gl.getUniformLocation(program, "camera");
  const angle = gl.getUniformLocation(program, "angle");
  const pass = gl.getUniformLocation(program, "pass");
  gl.useProgram(program);
  function upload(target: number, values: Float32Array | Uint32Array) {
    const buffer = gl.createBuffer();
    if (!buffer) throw Error("No scan buffer");
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, values, gl.STATIC_DRAW);
    return buffer;
  }
  const bones = upload(gl.ARRAY_BUFFER, model.vertices);
  const indices = upload(gl.ELEMENT_ARRAY_BUFFER, model.triangles);
  const hair = upload(gl.ARRAY_BUFFER, model.hair);
  gl.blendFunc(gl.ONE, gl.ONE);
  return {
    draw: ({ matrix: m, s, c }, techhair) => {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(matrix, false, m);
      gl.uniform2f(angle, s, c);
      gl.bindBuffer(gl.ARRAY_BUFFER, bones);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
      }
      // Bones shade each other, then a low-energy X-ray pass brings back
      // the far ribs and outlines the skin without hiding the structures.
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1i(pass, 0);
      gl.drawElements(gl.TRIANGLES, model.triangles.length, gl.UNSIGNED_INT, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.uniform1i(pass, 1);
      gl.drawElements(gl.TRIANGLES, model.triangles.length, gl.UNSIGNED_INT, 0);
      if (model.hair.length) {
        gl.bindBuffer(gl.ARRAY_BUFFER, hair);
        gl.disableVertexAttribArray(1);
        gl.disableVertexAttribArray(2);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.uniform1i(pass, techhair ? 3 : 2);
        gl.drawArrays(gl.LINES, 0, model.hair.length / 3);
      }
      gl.disable(gl.BLEND);
    },
    dispose: () => {
      for (const b of [bones, indices, hair]) gl.deleteBuffer(b);
      gl.deleteProgram(program);
      // Each visit mounts a fresh canvas. Release this context before the
      // browser has to evict an older one belonging to another scene.
      if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export function createPainter(model: ScanModel, allowGPU: boolean) {
  if (allowGPU) {
    const canvas = document.createElement("canvas");
    try {
      const gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: true,
        failIfMajorPerformanceCaveat: true,
      });
      if (gl) return { canvas, painter: hologram(gl, model) };
    } catch {
      // A driver may expose a context but fail to compile. Canvas rendering
      // modes are permanent, so use a fresh surface for the fallback.
    }
  }
  const canvas = document.createElement("canvas");
  return { canvas, painter: softwareScan(canvas, model) };
}
