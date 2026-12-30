import { catMade } from "./cat";

// Only the coat number enters the worker. Transfer ownership of every buffer
// to this room, including the vertex data that changes on every pose.
self.onmessage = async ({ data }: MessageEvent<number>) => {
  const coat = await catMade(data);
  self.postMessage(coat, {
    transfer: [
      coat.mesh.data,
      coat.mesh.index.buffer,
      coat.rest,
      coat.bones.buffer,
      coat.weights.buffer,
    ],
  });
};
