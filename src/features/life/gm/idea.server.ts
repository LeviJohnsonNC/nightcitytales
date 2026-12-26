import { generateObject } from "ai";
import type { StandoffMove } from "@/engine/standoff";
import { meterTurn } from "@/lib/aiMeter";
import { createOpenAIProvider, textGenerationError, textModelFor } from "@/lib/openai.server";
import { IDEA_PROMPT } from "./ideaPrompt";
import { ideaReplySchema, type IdeaAsk, type IdeaRead, type IdeaReply } from "./ideaSchema";
import { tidy } from "./words";

const TIMEOUT_MS = 20_000;
const MOST = 320;

const NOWHERE: Partial<Record<StandoffMove, string>> = {
  leave: "They are not going to let you walk out of this one. Run for it, or think of something.",
  pay: "Money is not what they came for.",
  surrender: "There is nobody here to give yourself up to.",
  strike: "It is too late for that.",
  run: "It is too late for that.",
};

/** What the model said, held to what may come of it. */
export function readIdea(ask: IdeaAsk, reply: IdeaReply): IdeaRead {
  const said = ask.player.trim();
  const say = (text: string) => {
    const clean = tidy(text.trim());
    return clean.length > MOST ? `${clean.slice(0, MOST).replace(/\s+\S*$/, "")}...` : clean;
  };
  const usual = (move: Extract<IdeaRead, { is: "move" }>["move"]): IdeaRead =>
    ask.open.includes(move) ? { is: "move", move } : { is: "said", says: NOWHERE[move]! };
  switch (reply.is) {
    case "attack":
      return usual("strike");
    case "leave":
    case "run":
    case "pay":
    case "surrender":
      return usual(reply.is);
    case "nothing":
      return {
        is: "said",
        says: say(reply.says) || "There is nothing in that to try. What do you actually do?",
      };
  }
  const win = say(reply.win) || "It works.";
  // Nobody talks a killer round for nothing: that is always a roll, if a good one.
  if (reply.is === "works" && ask.wants !== "kill")
    return { is: "works", idea: { said, win, end: reply.end } };
  return {
    is: "roll",
    idea: {
      said,
      skillId: reply.skill,
      resisted: reply.resisted || reply.is === "works",
      fit: reply.is === "works" ? "good" : reply.fit,
      win,
      lose: say(reply.lose) || "They are not having it.",
      end: reply.end,
    },
  };
}

export async function liveIdea(
  userId: string,
  ask: IdeaAsk,
  key: string | undefined,
): Promise<IdeaRead> {
  if (!key) throw Error("AI is not configured for this app.");
  const model = textModelFor("life");
  const provider = createOpenAIProvider(key, "review");
  await meterTurn("life", userId);
  try {
    const out = await generateObject({
      model: provider(model),
      schema: ideaReplySchema,
      system: IDEA_PROMPT,
      prompt: JSON.stringify(ask),
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return readIdea(ask, ideaReplySchema.parse(out.object));
  } catch (e) {
    throw textGenerationError(e, model);
  }
}
