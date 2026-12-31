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
  if(pass==2){pixel=vec4(.008,.078,.094,1.);return;}
  if(pass==0 && layer>.5) discard;
  float rim = pow(1.-min(facing,1.),2.7);
  float noise=grain(floor(gl_FragCoord.xy));
  float grid=smoothstep(.92,1.,cos(world.y*2.2));
  float brightness=1.+.4*(noise-.5);
  if(pass==0) {
    float value=.11+.25*pow(max(0.,light),2.)+rim*.77;
    pixel=vec4(vec3(.016,.71,1.)*value*brightness+vec3(.36,.19,.13)*rim,1.);
  } else if(layer<.5){
    float value=.02+.42*rim;
    pixel=vec4(vec3(.05,.8,1.)*value*brightness,1.);
  } else {
    float value=.022+.55*rim+.02*grid+pow(noise,16.)*.18;
    pixel=vec4(vec3(.02,.93,1.)*value*brightness,1.);
  }
}`;

export type Painter = { draw: (view: View) => void; dispose: () => void };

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
    draw: ({ matrix: m, s, c }) => {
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
        gl.uniform1i(pass, 2);
        gl.drawArrays(gl.LINES, 0, model.hair.length / 3);
      }
      gl.disable(gl.BLEND);
    },
    dispose: () => {
      for (const b of [bones, indices, hair]) gl.deleteBuffer(b);
      gl.deleteProgram(program);
    },
  };
}

// The same anatomy and camera on a device without hardware acceleration.
// A point scan costs one projection per sample rather than a software
// depth buffer. Touch, keyboard and the implant inspector work unchanged.
function pointCloud(canvas: HTMLCanvasElement, { vertices, hair }: ScanModel): Painter {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("No canvas");
  return {
    dispose: () => {},
    draw: ({ matrix: m, s, c }) => {
      const { width, height } = canvas;
      const pixels = ctx.createImageData(width, height);
      const data = pixels.data;
      function sample(x: number, y: number, z: number, light: number) {
        const px = Math.floor(((1 + m[0]! * x + m[8]! * z + m[12]!) * width) / 2);
        const py = Math.floor(((1 - m[5]! * y - m[13]!) * height) / 2);
        if (px < 0 || px >= width || py < 0 || py >= height) return;
        const i = (py * width + px) * 4;
        data[i]! += light * 0.21;
        data[i + 1]! += light;
        data[i + 2]! += light * 1.28;
        data[i + 3] = 255;
      }
      for (let i = 0; i < vertices.length; i += 7) {
        const dot = Math.abs(vertices[i + 3]! * s + vertices[i + 5]! * c);
        sample(
          vertices[i]!,
          vertices[i + 1]!,
          vertices[i + 2]!,
          (vertices[i + 6] ? 35 : 78) + 140 * (1 - dot) ** 2,
        );
      }
      for (let i = 0; i < hair.length; i += 3) sample(hair[i]!, hair[i + 1]!, hair[i + 2]!, 26);
      ctx.putImageData(pixels, 0, 0);
    },
  };
}

export function createPainter(canvas: HTMLCanvasElement, model: ScanModel): Painter {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
  if (!gl) return pointCloud(canvas, model);
  return hologram(gl, model);
}
