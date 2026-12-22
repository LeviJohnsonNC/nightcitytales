/** One answer from the GM. Server only: it reads people's private profiles.
 *
 * The browser sends what the campaign knows. This adds the room, the people in it
 * and the prices, asks the model, and turns the reply into prose plus things the
 * engine can act on. Prices come off the menu and an amount only from the
 * player's own words, so nothing the model writes can decide what is spent. */
import { generateObject } from "ai";
import { getSkill, resolvePosition } from "@/engine";
import { OPPOSITION } from "@/engine/eveningCheck";
import { eveningVenue, type EveningVenue } from "@/engine/eveningVenue";
import { ORDINARY_PERSON, resistSkill, TIP_MOST, turnMinutes } from "@/engine/lifeGm";
import type { TurnProvenance } from "@/engine/ledger";
import { dossierForPrompt } from "@/features/atlas/placeDossiers";
import { snapDv } from "@/features/narration/narratorRules";
import { MAX_TURN_PROMPT_CHARS, meterTurn } from "@/lib/aiMeter";
import { createOpenAIProvider, textGenerationError, textModelFor } from "@/lib/openai.server";
import { offers } from "../evening/faithful";
import { tidy } from "../evening/scene";
import { ONE_GM, ONE_GM_VERSION } from "./prompt";
import { turnSchema, type GmAnswer, type GmAsk, type GmCheck, type GmTurn } from "./schema";

const TIMEOUT_MS = 30_000;
/** A reply that failed this late gets no second try. */
const PATIENCE_MS = 20_000;

export type Reply = { turn: GmTurn; servedModel: string | null };
export type AskModel = (packet: unknown) => Promise<Reply>;

/** What the model is shown. */
export function gmPacket(ask: GmAsk, venue: EveningVenue) {
  const { location, feelings, visits, you, where, ...rest } = ask;
  const at = resolvePosition(location);
  const about = dossierForPrompt(at?.placeKey, at?.districtKey)?.text;
  const { sofar, rolled, player, tonight, ...known } = rest;
  return {
    you: {
      ...you,
      untrained: "Any other printed Cyberpunk RED Skill can still be tried, by its id.",
    },
    place: {
      name: venue.name,
      timesTheyHaveBeenHere: visits,
      ...(about && { about }),
      rooms: venue.areas.map(({ name, description, details }) => ({ name, description, details })),
    },
    where: where || venue.areas.find((a) => a.id === venue.start)!.name,
    people: venue.people.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      usually: venue.areas.find((a) => a.id === p.area)?.name,
      looks: p.appearance,
      voice: p.voice,
      wants: p.motive,
      knows: p.knowledge,
      likes: p.likes,
      dislikes: p.dislikes,
      ...(feelings[p.id] && { feelsAboutThem: feelings[p.id] }),
    })),
    prices: venue.menu.map(({ id, name, price, server }) => ({ id, name, price, server })),
    ...known,
    tonight,
    player,
    ...(sofar && { sofar }),
    ...(rolled && { rolled }),
  };
}

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** "Mirrored sunglasses", said of the Sunglasses in their pocket. */
function asCarried(carrying: readonly string[], item: string): string {
  const said = words(item);
  const held = carrying
    .map((name) => name.replace(/ \(\d+\)$/, ""))
    .filter((name) => {
      const known = words(name);
      return known.length > 0 && known.every((w) => said.includes(w));
    });
  // Two things it could be is not one thing it is.
  return held.length === 1 ? held[0]! : item;
}

const short = (text: string, max = 200) => text.trim().slice(0, max);

/** The reply, held to what the engine owns. */
export function readTurn(
  ask: GmAsk,
  venue: EveningVenue,
  turn: GmTurn,
  provenance: TurnProvenance,
): GmAnswer {
  const everybody = [...venue.people, ...ask.contacts];
  /** One key per person, whichever way they were referred to. */
  const find = (who: string) => {
    const said = who.trim().toLowerCase();
    return everybody.find((p) => p.id.toLowerCase() === said || p.name.toLowerCase() === said);
  };
  const settled = !!ask.rolled;

  /** Money leaves them only at a figure they typed, or a small one. */
  const said = new Set(offers(ask.player));
  const theirs = (amount: number) => said.has(amount) || amount <= TIP_MOST;
  let unsaid = false;

  let check: GmCheck | null = null;
  if (turn.roll && !settled) {
    const { against, win, lose, item, dv } = turn.roll;
    const wagered = Math.max(0, turn.roll.bet);
    const bet = theirs(wagered) ? wagered : 0;
    if (wagered && !bet) unsaid = true;
    const cash = wagered ? "none" : turn.roll.cash;
    // An id that is not a printed Skill still gets its roll, on the nearest thing to instinct.
    let skillId = turn.roll.skill.trim();
    try {
      getSkill(skillId);
    } catch {
      skillId = "perception";
    }
    const stakes = {
      win: short(win, 600),
      lose: short(lose, 600),
      cash,
      bet,
      item: short(item, 60),
    };
    if (against.trim()) {
      const known = find(against);
      const resist = resistSkill(skillId);
      const [statValue, skillLevel] = (known &&
        OPPOSITION[venue.location]?.[known.id]?.[resist]) ?? [
        ORDINARY_PERSON.stat,
        ORDINARY_PERSON.level,
      ];
      check = {
        skillId,
        stakes,
        opposition: {
          npcKey: known?.id ?? short(against, 60),
          npcName: known?.name ?? short(against, 60),
          skillId: resist,
          skillLevel,
          statValue,
        },
      };
    } else check = { skillId, stakes, dv: snapDv(dv) };
  }

  const costs: GmAnswer["costs"] = [];
  if (!ask.paid) {
    for (const { item, quantity } of turn.buys) {
      const asked = item.trim().toLowerCase();
      const it = venue.menu.find((i) => i.id === asked || i.name.toLowerCase() === asked);
      const many = Math.max(1, Math.min(8, quantity));
      if (it)
        costs.push({ what: many > 1 ? `${many} × ${it.name}` : it.name, amount: it.price * many });
    }
    for (const { amount, to } of settled ? [] : turn.pays) {
      if (amount <= 0) continue;
      if (theirs(amount))
        costs.push({ what: short(find(to)?.name ?? to, 60) || "handed over", amount });
      else unsaid = true;
    }
  }

  return {
    elsewhere: turn.elsewhere && !settled,
    scene: tidy(turn.scene),
    after: short(turn.after, 120),
    check,
    costs,
    unsaid,
    hands: settled
      ? []
      : turn.hands
          .map((h) => ({
            ...h,
            item: h.way === "gave" ? asCarried(ask.you.carrying, h.item) : short(h.item, 60),
            who: find(h.who)?.name ?? short(h.who, 60),
          }))
          .filter((h) => h.item),
    // The roll is the end of the turn it settles, not another one.
    minutes: turnMinutes(settled ? "moments" : turn.time),
    notes: {
      where: short(turn.where, 80),
      remember: turn.remember
        .map(({ who, fact }) => ({ who: find(who)?.id ?? short(who, 60), fact: short(fact) }))
        .filter((r) => r.who && r.fact)
        .slice(0, 6),
      warmer: turn.warmer
        .flatMap(({ who, by }) => {
          const known = find(who);
          return known && by ? [{ who: known.id, by: Math.sign(by) }] : [];
        })
        .slice(0, 4),
    },
    provenance,
  };
}

export async function answerGm(ask: GmAsk, model: string, askModel: AskModel): Promise<GmAnswer> {
  const venue = eveningVenue(ask.location);
  if (!venue) throw Error("The GM does not run this place yet.");
  const packet = gmPacket(ask, venue);
  if (JSON.stringify(packet).length > MAX_TURN_PROMPT_CHARS)
    throw Error("This conversation is too long.");
  const began = Date.now();
  const usable = async () => {
    const reply = await askModel(packet);
    // Handing a turn over writes nothing. Anything else has to be read by somebody.
    if (!reply.turn.scene.trim() && (!reply.turn.elsewhere || ask.rolled))
      throw Error("The GM could not finish the response. Try again.");
    return reply;
  };
  const { turn, servedModel } = await usable().catch((e) => {
    if (Date.now() - began > PATIENCE_MS) throw e;
    return usable();
  });
  return readTurn(ask, venue, turn, {
    narrator: "life",
    promptVersion: ONE_GM_VERSION,
    model,
    servedModel,
  });
}

/** The model behind play. `before` meters each call, retries included. */
export function gmModel(key: string, model: string, before: () => Promise<void>): AskModel {
  const provider = createOpenAIProvider(key, "review");
  return async (packet) => {
    await before();
    try {
      const out = await generateObject({
        model: provider(model),
        schema: turnSchema,
        system: ONE_GM,
        prompt: JSON.stringify(packet),
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
      return { turn: turnSchema.parse(out.object), servedModel: out.response.modelId };
    } catch (e) {
      throw textGenerationError(e, model);
    }
  };
}

export function liveAnswer(userId: string, ask: GmAsk, key: string | undefined) {
  if (!key) throw Error("AI is not configured for this app.");
  const model = textModelFor("life");
  return answerGm(
    ask,
    model,
    gmModel(key, model, () => meterTurn("life", userId)),
  );
}
