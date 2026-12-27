import { camera } from "./camera";
import { pictures, sculpt } from "./renderer";

async function study(canvas: HTMLCanvasElement, art: string[]) {
  return camera(canvas, await pictures(...art), sculpt(location.search.includes("room")));
}
declare global {
  interface Window {
    art: string[];
    model: Awaited<ReturnType<typeof study>>;
  }
}
const here = window;
const canvas = document.querySelector("canvas")!;
canvas.width = window.innerWidth * 2;
canvas.height = window.innerHeight * 2;
void study(canvas, here.art).then((m) => {
  here.model = m;
  let angle = 22,
    glasses = false;
  const render = () => m.draw({ angle, glasses, height: 0.286, centre: 1.663, pitch: 3 });
  render();
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    angle -= e.movementX * 0.43;
    render();
  };
  window.onkeydown = (e) => {
    if (e.key === "g") glasses = !glasses;
    else if (e.key === "ArrowLeft") angle -= 12;
    else if (e.key === "ArrowRight") angle += 12;
    else return;
    render();
  };
});
