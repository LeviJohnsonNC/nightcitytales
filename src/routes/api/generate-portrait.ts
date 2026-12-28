/**
 * Portrait image generation. A server route rather than a server function:
 * The wizard requests the completed image as JSON. Earlier clients request SSE.
 * The prompt is assembled here from the facts the client sends, and
 * OPENAI_API_KEY never leaves the server.
 *
 * Being a route rather than a server function is also why this needs its auth
 * written out: `requireSupabaseAuth` is function middleware and never runs
 * here, and neither does the CSRF middleware in src/start.ts, which filters on
 * `handlerType === "serverFn"`. Every call bills an image, so the check is the
 * difference between a feature and an open tab on somebody's account.
 */
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  PORTRAIT_MOMENTS,
  PORTRAIT_SIZE,
  buildPortraitPrompt,
} from "@/features/chargen/portraitPrompt";

const Facts = z.object({
  handle: z.string().max(120).default(""),
  pronouns: z.string().max(60).default(""),
  gender: z.enum(["female", "male", "non-binary", "unspecified"]),
  age: z.number().int().min(10).max(120).nullable().default(null),
  role: z.string().max(60).nullable(),
  roleAbility: z.string().max(60).nullable(),
  facts: z.array(z.object({ label: z.string().max(60), value: z.string().max(300) })).max(20),
  build: z.string().max(80).nullable().default(null),
  wardrobe: z.array(z.string().max(160)).max(20).default([]),
  chrome: z.array(z.string().max(80)).max(20).default([]),
  armor: z.array(z.string().max(120)).max(6).default([]),
  weapon: z.string().max(80).nullable().default(null),
  humanity: z.string().max(160).nullable().default(null),
  home: z.string().max(160).nullable().default(null),
  setting: z
    .array(z.object({ label: z.string().max(60), value: z.string().max(300) }))
    .max(8)
    .default([]),
  selfDescription: z.string().max(400).default(""),
  moment: z.enum(PORTRAIT_MOMENTS).nullable().default(null),
  /** Who is to be painted, as the picture creation already has of them. */
  reference: z
    .string()
    .max(900_000)
    .regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/)
    .nullable()
    .default(null),
  stream: z.boolean().optional(),
});

const DEFAULT_PORTRAIT_MODEL = "gpt-image-2.6-flare";

const declined = (code: unknown): boolean =>
  code === "content_policy_violation" || code === "moderation_blocked";

/** Keep raw provider error messages, prompts and account details on the server. */
function portraitFailure(status: number, code: string | null, param: string | null): string {
  if (declined(code))
    return "The image service declined this description. Revise the appearance details before a retake.";
  if (status === 402) return "This app is out of OpenAI credits for portraits.";
  if (status === 429) return "The image service is busy. Wait a moment before a retake.";
  if (status === 401 || status === 403 || status === 404 || param === "model")
    return "This app cannot access its configured portrait model.";
  if (status === 400) return "OpenAI declined the portrait request (HTTP 400).";
  return "The image service could not finish the portrait. Try a retake later.";
}

function diagnosticToken(value: unknown): string | null {
  return typeof value === "string" && /^[A-Za-z0-9_.-]{1,100}$/.test(value) ? value : null;
}

const PORTRAIT_LIMIT = { limit: 12, windowMs: 5 * 60_000 };

export const Route = createFileRoute("/api/generate-portrait")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env["OPENAI_API_KEY"];
        if (!key) return new Response("AI is not configured for this app.", { status: 500 });

        // Authenticate BEFORE parsing or spending anything.
        const { requireUserId, UnauthorizedError } =
          await import("@/integrations/supabase/requestAuth.server");
        let userId: string;
        try {
          userId = await requireUserId(request);
        } catch (error) {
          if (error instanceof UnauthorizedError) {
            return new Response("Sign in to generate a portrait.", { status: 401 });
          }
          throw error;
        }

        const { takeToken } = await import("@/lib/rate-limit.server");
        const verdict = takeToken(`portrait:${userId}`, PORTRAIT_LIMIT);
        if (!verdict.allowed) {
          return new Response("That is a lot of portraits. Try again shortly.", {
            status: 429,
            headers: { "Retry-After": String(verdict.retryAfterSeconds) },
          });
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return new Response("Invalid portrait request.", { status: 400 });
        }
        const parsed = Facts.safeParse(body);
        if (!parsed.success) {
          const field = parsed.error.issues[0]?.path[0];
          const message =
            typeof field === "string"
              ? `Invalid portrait details. Check the ${field} field.`
              : "Invalid portrait request.";
          return new Response(message, { status: 400 });
        }
        const { stream = true, reference, ...facts } = parsed.data;

        const { OPENAI_BASE_URL, outOfOpenAICredit } = await import("@/lib/openai.server");
        const model = process.env["OPENAI_IMAGE_MODEL"]?.trim() || DEFAULT_PORTRAIT_MODEL;
        const paint = (from: string | null) =>
          fetch(`${OPENAI_BASE_URL}/images/${from ? "edits" : "generations"}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              model,
              prompt: buildPortraitPrompt(facts, !!from),
              ...(from && { images: [{ image_url: from }] }),
              size: `${PORTRAIT_SIZE.width}x${PORTRAIT_SIZE.height}`,
              quality: "low",
              n: 1,
              ...(stream ? { stream: true, partial_images: 1 } : {}),
            }),
          });
        let upstream: Response;
        try {
          upstream = await paint(reference);
          // A picture to work from is a help and never a condition: a service that will not take
          // one still gets the whole of them in words. What it declined to paint is not asked twice.
          if (reference && [400, 404, 415, 422].includes(upstream.status)) {
            const refused = await upstream
              .clone()
              .json()
              .catch(() => null);
            if (!declined(refused?.error?.code)) upstream = await paint(null);
          }
        } catch {
          return new Response("The darkroom is unreachable. Try again.", { status: 502 });
        }

        if (!upstream.ok || !upstream.body) {
          // Record only bounded diagnostic fields. The request ID can be matched in OpenAI logs.
          const detail = await upstream.json().catch(() => null);
          const code = diagnosticToken(detail?.error?.code);
          const param = diagnosticToken(detail?.error?.param);
          const requestId = diagnosticToken(upstream.headers.get("x-request-id"));
          console.warn("OpenAI portrait request failed", {
            model,
            status: upstream.status,
            code,
            param,
            requestId,
          });
          const status = outOfOpenAICredit(code)
            ? 402
            : upstream.ok || upstream.status >= 500
              ? 502
              : upstream.status;
          const reason = portraitFailure(status, code, param);
          return new Response(requestId ? `${reason} Reference: ${requestId}` : reason, {
            status,
            headers: requestId ? { "X-Request-Id": requestId } : {},
          });
        }
        if (!stream) {
          return new Response(upstream.body, { headers: { "Content-Type": "application/json" } });
        }
        return new Response(upstream.body, {
          headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
        });
      },
    },
  },
});
