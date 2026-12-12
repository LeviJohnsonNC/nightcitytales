/** Let the browser paint and handle input between batches of scenery, including
 * while the tab is throttled. A retired board never resumes painting. */
export async function buildScene(
  steps: Generator<void>,
  cancelled: () => boolean,
  pause = yieldToBrowser,
) {
  let deadline = performance.now() + 12;
  while (!cancelled()) {
    if (steps.next().done) return;
    if (performance.now() >= deadline) {
      await pause();
      deadline = performance.now() + 12;
    }
  }
}

function yieldToBrowser(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
}
