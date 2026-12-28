import { getAccessToken, uploadPortrait } from "@/lib/backend";
import type { PortraitFacts } from "./portraitPrompt";

/** Ask for one finished picture. Comes back as base64, or throws with a reason to show. */
export async function askForPortrait(
  facts: PortraitFacts & { reference?: string | null },
): Promise<string> {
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
  return image;
}

/** Generate one finished PNG, show it while it uploads, and return its storage path. */
export async function generatePortrait(
  facts: PortraitFacts,
  userId: string,
  draftId: string | null,
  onImage: (dataUrl: string) => void,
): Promise<string> {
  const image = await askForPortrait(facts);
  const bytes = Uint8Array.from(atob(image), (character) => character.charCodeAt(0));
  onImage(`data:image/png;base64,${image}`);
  return uploadPortrait(userId, draftId, new Blob([bytes], { type: "image/png" }));
}
