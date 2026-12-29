import { getAccessToken } from "@/lib/backend";
import type { PortraitFacts } from "./portraitPrompt";

const KINDS: [string, string][] = [
  ["iVBOR", "png"],
  ["/9j/", "jpeg"],
  ["UklGR", "webp"],
];

/** Ask for one finished picture. Comes back as it was painted, or throws with a reason to show. */
export async function askForPortrait(
  facts: PortraitFacts & { reference?: string | null },
): Promise<Blob> {
  const token = await getAccessToken();
  const response = await fetch("/api/generate-portrait", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ ...facts, stream: false }),
  });
  if (!response.ok) {
    const message = response.headers.get("content-type")?.startsWith("text/plain")
      ? await response.text()
      : "";
    throw new Error(message || `Portrait generation failed (HTTP ${response.status}).`);
  }

  const result = await response.json();
  const image = result?.data?.[0]?.b64_json;
  if (typeof image !== "string" || !image)
    throw new Error("The image service returned no portrait.");
  const kind = KINDS.find(([start]) => image.startsWith(start))?.[1] ?? "png";
  const bytes = Uint8Array.from(atob(image), (character) => character.charCodeAt(0));
  return new Blob([bytes], { type: `image/${kind}` });
}
