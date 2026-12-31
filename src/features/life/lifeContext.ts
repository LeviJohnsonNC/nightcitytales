/**
 * The compact context slice the LIFE model sees each turn. Pure and
 * deterministic, like gmContext.ts: the clock, the character's real numbers,
 * the ONE situation the app selected, the standing pressures, the people who
 * matter, and what the character can actually do. Nothing else.
 */
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import { ALREADY_HERE_LINE, alsoHereNote, carryOnLine } from "@/features/narration/narratorRules";
import {
  formatLifeClock,
  formatDuration,
  partOfDay,
  renderRoleAffordanceLines,
  type GameClock,
} from "@/engine";
import type { LifeSituation, LifeClock, AgentCall } from "@/engine";

export type LifePersonSummary = {
  key: string;
  name: string;
  disposition: number;
  status: string;
  lastSeenDay?: number;
  notes?: string;
  /** Their job in the standing cast: fixer, ripperdoc, landlord, and so on. */
  role?: string;
  /** One public line on who this person is to the character. */
  standing?: string;
  /**
   * How they read on sight: what their portrait shows, which the player can see
   * and so the narrator may not contradict ("woman, older").
   */
  seenAs?: string;
  /** What the character's own Lifepath said about them, quoted. */
  tie?: string;
  /**
   * What the player has actually worked out about them. Absent facts are absent
   * on purpose: the engine holds the rest and the model is never shown it.
   */
  known?: string[];
  /**
   * True when they have noticed being worked and closed up. The boolean only:
   * how guarded they are is a number the engine keeps, and a number in a prompt
   * is a number the narrator will quote.
   */
  guarded?: boolean;
};

/**
 * A job that EXISTS — generated, seeded and reloadable — waiting for the moment
 * the fiction reaches for it. Only the part a broker would say out loud: who is
 * calling, what they claim they want, and what they say it pays. Who is really
 * paying and what is really waiting are deliberately absent, so the model cannot
 * leak them even by accident.
 */
export type LifeWireOffer = {
  title: string;
  brokerName: string;
  brokerKey: string;
  brokerLine: string;
  district: string;
  /** The building, when the job names one. */
  placeName?: string | undefined;
  /**
   * What the character already knows about that building, because they have
   * been there. Information rather than a die modifier: RED's DVs are printed,
   * and a home-field bonus would be an invented rule.
   */
  familiar?: string[] | undefined;
  pitch: string;
  ask: string;
  payout: number;
};

/** The same offer once it is on the table, plus anything the player has bought. */
export type LifeHookOnTable = LifeWireOffer & {
  dueDay?: number;
  /** Facts the player has already prised out of the broker or the street. */
  learned: string[];
};

export type LifeContext = {
  clock: GameClock;
  character: {
    name: string;
    handle?: string;
    /** Sex and how old they look, as a stranger would read them: "man, elderly". */
    appearsAs?: string;
    /** Reputation, who knows, and whether a stranger met this turn has heard of them. */
    reputation?: string;
    /** Where they live and what they eat, by name: "Studio Apartment at Dock 14 (Little China); eats Kibble". */
    home?: string;
    role: string;
    hp: number;
    hpMax: number;
    woundState: string;
    humanity?: number;
    humanityMax?: number;
    eurobucks: number;
    stats: Record<string, number>;
    skills: { skill: string; id: string; base: number }[];
  };
  /** The situation the application chose for this turn. */
  situation: LifeSituation | null;
  agentCall?: AgentCall;
  /**
   * True when that situation is the scene they are already in, rather than
   * something arriving this turn. It is then background: true, still theirs,
   * and not a topic to steer the player back onto.
   */
  inScene?: boolean;
  /** Everything else still live, so the model can keep continuity. */
  otherSituations: LifeSituation[];
  clocks: LifeClock[];
  /** Organisations with an opinion of the character, already worded. */
  standings?: string[];
  /**
   * The campaign's long memory, assembled by the engine from what it knows for
   * certain. Six lines of recent narration is the right size for a turn and
   * the wrong size for a fifty-hour campaign.
   */
  chronicle?: string[];
  people: LifePersonSummary[];
  recentEvents: string[];
  /**
   * What they bought, sold or argued over at a counter since the narrator last
   * spoke: who and what, never a price. Buying is not a turn, so without this
   * the next turn's prose did not know they were carrying anything new.
   */
  counter?: string[];
  /** The job they are on, as its card tells it. */
  job?: string[];
  capabilities?: string[];
  /** What the engine already resolved, when this turn is a follow-up. */
  resolved?: string;
  /**
   * What the player actually typed, when this turn is the follow-up to it.
   *
   * A follow-up used to be asked with an empty input, so "walk to the bar and
   * sit down at the counter" reached the arrival as "(open the moment)" and the
   * counter never happened. The engine resolved the first half; this is how the
   * narrator learns there was a second.
   */
  said?: string;
  /**
   * The job the engine has ready — present ONLY on a night the wire oracle
   * actually produced work. Its presence therefore DOES mean the offer lands
   * this turn; whether there was work at all stopped being the model's decision
   * the day this field started being gated.
   */
  wire?: LifeWireOffer | null;
  /** The offer the player is currently sitting on, during the hook phase. */
  hookOnTable?: LifeHookOnTable | null;
  /**
   * Where the character physically is, out of the Night City Atlas. Canonical
   * geography: the model narrates this place, and may not relocate the
   * character on its own.
   */
  place?: {
    where: string;
    district: string;
    area: string;
    security: string;
    gangs: string[];
    combatZone: boolean;
    /**
     * Who answers when the street notices, and how fast — from the district's
     * own printed security provider. "Militech, at once" and "NCPD (in theory),
     * nobody comes" are the same field, and the difference between them is most
     * of what makes one district feel unlike another.
     */
    response?: string;
    /** What the money looks like here, and how busy the street is. */
    character?: string;
    /** The atlas's own one-line description of this exact place. */
    blurb?: string;
    /** What has been written about where the character is standing. */
    dossier?: string;
    /**
     * How often the character has been here, and what to do about it. The same
     * place is written three different ways depending on this.
     */
    familiarity?: {
      visits: number;
      standing: "first" | "returning" | "known";
      /** Pre-worded, so the renderer never does arithmetic on days. */
      since: string;
      /**
       * They have been standing here since an earlier turn today: the place was
       * established when they walked in, whatever their standing with it.
       */
      stillHere?: boolean;
      known: string[];
      /**
       * The part of `known` that comes from being a local in this district
       * rather than from having stood here. The only kind of knowledge that can
       * be true on a first visit, and it has to be written differently: not
       * "you remember", but "you know, because this is your neighbourhood".
       */
      asALocal?: string[];
      /** How much of a local they are here, when they are one. */
      localExpert?: { level: number; districtName: string };
      /** This is their regular: the place of its kind they keep coming back to. */
      regular?: boolean;
    };
    /**
     * Hidden truths the character has FOUND here, and only those.
     *
     * The undiscovered ones are not withheld from the narrator by instruction —
     * they are never sent. A model that can see a secret will telegraph it,
     * which is why `cast.ts` releases a dossier one rung at a time, and this is
     * the same argument pointed at places.
     */
    discovered?: string[];
    /**
     * That what they have found here adds up to something, and the number it
     * is worked out against — never what it is.
     *
     * The one place this system volunteers the existence of something hidden,
     * and a principled one: a conclusion's prerequisites are other
     * discoveries, so an offer is the pay-off for looking rather than a hint
     * that something is there.
     */
    deduction?: { dv: number; count: number };

    /**
     * The ordinary business of being here, from the engine: what these places
     * actually support, each at a named venue. Given to the model so it stops
     * short of inventing a counter to buy something across.
     */
    business?: string[];
    /**
     * The sellers at this exact place, by name and what they deal in. Never
     * their stock: that is on the Counter, which the engine opens when the
     * player asks to see it.
     */
    sellers?: string[];
    /**
     * Walk-on roles already in the room, each with the face the player will be
     * shown ("\"dive-bar-tender\" (Dive Bar Tender): woman, older"). Decided by
     * the engine before the narrator writes, so the picture follows the words.
     */
    alsoHere?: string[];
    /**
     * Somebody the character knows, who happens to be here. At most one — you
     * run into a person, you do not walk into a room containing your whole
     * address book. Presence only: they are here, they want nothing, and
     * whether that becomes anything is the player's move.
     */
    whoIsHere?:
      | {
          name: string;
          key: string;
          /** The engine rolled that they come over to the character, this turn. */
          comingOver?: boolean;
          /** They are the character's guest, at home. */
          visiting?: boolean;
          /** They already came over earlier today. */
          cameOver?: boolean;
          /** What anybody could see about them lately: the visible edge of their own story. */
          tell?: string;
        }
      | undefined;
    nearby: string[];
    /**
     * Good destinations to have in mind: what is underfoot, the named geography
     * within reach, everywhere already visited, and every district. Not a fence
     * — the engine resolves any canonical place in the city.
     */
    destinations?: string[];
    /** Neighbouring districts with their real compass heading and travel time. */
    neighbours?: string[];
    /** The major roads through this district, by name. */
    streets?: string[];
    /**
     * The nearest real place of each everyday kind — "bar: Forlorn Hope, Little
     * China, 14 min on foot" — picked by the engine. When somebody gives the
     * character directions, or the player asks for "a bar", these are the
     * answers, so the narrator never has to invent a cellar three alleys down
     * that the map cannot take anyone to.
     */
    nearestByKind?: string[];
  } | null;
  /** True when the player asked what they could do, rather than doing it. */
  optionsRequested?: boolean;
  /**
   * What the dice said the street is doing tonight, when nothing else was
   * pressing. Rolled by the engine before this turn ran; the model dresses it
   * and is not allowed to overrule it.
   */
  street?: string | null;
  /**
   * A question the model asked last turn, and the answer the dice gave. It
   * arrives as something that was always true.
   */
  oracle?: { question: string; answer: string } | null;
};

function line(label: string, value: string): string {
  return `${label}: ${value}`;
}

/** The venue a situation belongs to, when it is one the ground produced. */
function placeOf(situation: LifeSituation): { name: string; atPlace: boolean } | null {
  const data = situation.data ?? {};
  const name = data["placeName"];
  if (typeof name !== "string" || !name) return null;
  return { name, atPlace: data["atPlace"] === true };
}

/** Render the Life context + the player's input into the model's user prompt. */
export function renderLifeUserPrompt(context: LifeContext, playerInput: string): string {
  const parts: string[] = [];
  const { character } = context;

  parts.push("== PHASE ==");
  parts.push(
    context.job?.length
      ? "JOB IN PROGRESS. They have already agreed. Suggest actions only, without speaking or acting for them."
      : context.hookOnTable
        ? "OFFER PENDING. They can ask questions or walk away. Leave the decision to them."
        : "LIFE. The character is between jobs. You cannot start a job, a fight or a mission. " +
          "A job may only appear as a hook_offer the player is free to refuse.",
  );

  parts.push("", "== CLOCK ==");
  parts.push(
    line(
      "Now",
      `${formatLifeClock(context.clock)} (day ${context.clock.day}, ${partOfDay(context.clock.minute)})`,
    ),
  );

  if (context.place) {
    const p = context.place;
    parts.push("", "== WHERE YOU ARE ==");
    parts.push(line("Here", p.where));
    parts.push(line("District", `${p.district} (${p.area})`));
    if (p.security) parts.push(line("Security", p.security));
    if (p.response) parts.push(line("If the street notices", p.response));
    if (p.character) parts.push(line("The look of the place", p.character));
    if (p.blurb) parts.push(line("What it is", p.blurb));
    if (p.familiarity) {
      const f = p.familiarity;
      parts.push("", "-- HOW WELL THEY KNOW THIS PLACE --");
      if (f.stillHere) {
        parts.push(ALREADY_HERE_LINE);
      } else if (f.standing === "first") {
        parts.push(
          "They have never been here before. Establish it: what it is, what it looks like, what " +
            "is going on in it. This is the one visit that gets the full picture.",
        );
      } else if (f.standing === "returning") {
        parts.push(
          `They have been here ${f.visits} times${f.since}. DO NOT ESTABLISH IT AGAIN. They know ` +
            "the layout, the smell and the staff, and telling them any of it a second time reads " +
            "as the world resetting between visits. Write what is different TONIGHT: who is in, " +
            "what has changed, the hour, the weather, what is missing.",
        );
      } else {
        parts.push(
          `They know this place cold — ${f.visits} visits${f.since}. It is furniture to them. ` +
            "Spend almost no words on the room itself. Open on the one thing that is not as they " +
            "left it, or on the person who is here, and get out of the way.",
        );
      }
      // Being a local is the one kind of knowledge that can be true on a first
      // visit, so it is stated BEFORE the standing lines are acted on: without
      // it the narrator reads "never been here" and introduces the character to
      // their own neighbourhood.
      if (f.regular) {
        parts.push(
          "This is THEIR REGULAR. The staff know them by name and know what they usually have; " +
            "somebody may start pouring or cooking it before they ask. Greet them the way a place " +
            "greets a regular: warmly, briefly, and without a speech about it.",
        );
      }
      if (f.localExpert) {
        parts.push(
          `This is their NEIGHBOURHOOD: they are a local in ${f.localExpert.districtName} ` +
            `(Local Expert ${f.localExpert.level}). They may never have been inside this ` +
            "particular building, and they still know the street it is on, who runs it, and " +
            "how things are done around here. Do not write them as a stranger to the area.",
        );
      }
      const own = f.known.filter((fact) => !(f.asALocal ?? []).includes(fact));
      if (own.length) {
        parts.push("What their own time here has taught them:");
        for (const fact of own) parts.push(`  - ${fact}`);
      }
      if (f.asALocal?.length) {
        parts.push("What they know because they are a local here, not because they have been in:");
        for (const fact of f.asALocal) parts.push(`  - ${fact}`);
      }
      if (f.known.length) {
        parts.push(
          "Those are the character's, not yours to announce. Let them act on what they already " +
            "know rather than being told it again. In particular, never have a passer-by or a " +
            "bartender explain to them something the lists above say they already know.",
        );
      }
    }
    if (p.discovered?.length) {
      parts.push("", "-- WHAT THEY HAVE FOUND HERE --");
      for (const fact of withinBudget(p.discovered, PACKET_BUDGET.placeKnown)) {
        parts.push(`  - ${fact}`);
      }
      parts.push(
        "The character searched and turned these up. They are established facts now: do not " +
          "contradict one, do not walk one back, and do not re-reveal one as though it were new. " +
          "Anything else hidden here has NOT been found, and you have not been told it — so do " +
          "not gesture at it, and never invent a discovery of your own. What is here to find is " +
          "the engine's to say, on a check.",
      );
    }
    if (p.deduction) {
      parts.push(
        "",
        "-- THERE IS SOMETHING TO BE WORKED OUT HERE --",
        "What they have found about this place adds up to something they have not said out loud " +
          "yet. You do NOT know what it is, and you must not guess at it, hint at it, or have " +
          "somebody supply it. If they stop to think it through, or ask what it all means, call " +
          `for a Deduction check at DV ${p.deduction.dv} and let the engine say what they reach.`,
      );
    }
    if (p.dossier) {
      parts.push(
        "",
        "-- WHAT IS TRUE ABOUT THIS PLACE --",
        p.dossier,
        "That is established fact about where the character is standing, and it outranks anything " +
          "you would otherwise assume from the district or from the kind of business it is. Use " +
          "it to know what is here: who runs it, what it looks like, what happens in it.",
        "It is NOT prose to reuse and it is NOT addressed to you. Some of it is written for a " +
          "reader — what the place would be useful for, what a runner might do here. Do not " +
          "narrate any of that at the player, do not quote a sentence of it, and do not invent " +
          "the people it speculates about. Describe what the character sees NOW, at this hour, " +
          "in a few sentences of your own.",
        "These facts stay true on every visit. They do not get DESCRIBED on every visit: how " +
          "much of this the player is told is set by how well they know the place, above.",
      );
    }

    if (p.whoIsHere) {
      const w = p.whoIsHere;
      parts.push(line("Somebody you know is here", `${w.name} [${w.key}]`));
      if (w.tell) {
        parts.push(
          `Something about them lately, which anybody could see: ${w.tell} Show it; do not ` +
            "explain it, and do not have them explain it. What is behind it is not yours to know.",
        );
      }
      if (w.comingOver) {
        parts.push(
          "They have seen the character and they are COMING OVER. The engine decided that before " +
            "this turn: write them crossing to the character and opening their mouth. You are not " +
            "told why. They may want something, or company, or to settle something; do not state " +
            "a motive, and do not finish the conversation for the player. End on them there, " +
            "waiting on an answer.",
        );
      } else if (w.visiting) {
        parts.push(
          "They are the character's guest: they came over to the character's own home and were " +
            "let in. They are here for the company. Do not have them arrive again, and do not " +
            "have them leave unless they are asked to.",
        );
      } else if (w.cameOver) {
        parts.push(
          "They already came over earlier this evening. They are still around unless the RECENT " +
            "lines say otherwise; do not have them make the same entrance twice.",
        );
      } else {
        parts.push(
          "They are simply here. They did not come to find the character and they want nothing " +
            "from them: write them into the scene as somebody who was already in it. Do not give " +
            "them an errand, a warning or a favour to ask — if they had one, you would have been " +
            "told.",
        );
      }
    }
    if (p.business?.length) {
      parts.push(line("Ordinary business here", p.business.join(", ")));
      parts.push(
        "That is what these places support, not a list of what the player may do. They can try " +
          "anything; those are simply the things the engine already knows are possible here.",
      );
    }
    if (p.alsoHere?.length) {
      parts.push(line("Also here", p.alsoHere.join("; ")));
      parts.push(alsoHereNote("life"));
    }
    if (p.sellers?.length) {
      parts.push(line("Selling here", p.sellers.join("; ")));
      parts.push(
        "When the player asks what is for sale, wants to browse, or asks for something to buy, " +
          'propose {"kind":"browse"} and the engine opens that seller\'s counter. Write the seller ' +
          "noticing them and nothing more: you have not seen the shelf, so never name an item, a " +
          "brand or a price that is for sale here. The person named as running it IS the " +
          "person behind the counter: use that name, and do not invent somebody else.",
      );
    }
    if (p.gangs.length) parts.push(line("Gangs", p.gangs.join(", ")));
    if (p.combatZone) parts.push(line("Note", "This is a Combat Zone. No law worth the name."));
    if (p.nearby.length) parts.push(line("Nearby places", p.nearby.join(", ")));
    if (p.streets?.length) {
      parts.push(line("Major roads through here", p.streets.join(", ")));
      parts.push(
        "Those are the arterials the atlas prints names for. The minor streets of Night City " +
          "are not written down anywhere you can see, so name one only if the player did.",
      );
    }
    if (p.neighbours?.length) {
      parts.push(
        "Districts this one BORDERS, and which way they lie (from the atlas, not from you):",
      );
      for (const n of withinBudget(p.neighbours, PACKET_BUDGET.neighbours)) parts.push(`  - ${n}`);
      parts.push(
        'Never state a compass direction that is not in that list. If the player names a direction, propose travel with "direction" and let the engine walk the map. Districts not on this list are elsewhere in the city: reachable, but not next door, and not somewhere you may point to.',
      );
    }
    if (p.destinations?.length) {
      parts.push(line("Places worth naming (use the exact name)", p.destinations.join(", ")));
    }
    if (p.nearestByKind?.length) {
      parts.push("", "-- THE NEAREST OF EACH KIND (the engine picked these) --");
      for (const n of withinBudget(p.nearestByKind, PACKET_BUDGET.nearestByKind)) {
        parts.push(`  - ${n}`);
      }
      parts.push(
        "When somebody here gives directions or recommends somewhere, it is one of these, by " +
          'name. When the player asks for a KIND of place ("find a bar", "somewhere to eat"), ' +
          'propose travel with "seek" set to that kind and let the engine take them to the ' +
          "right one.",
      );
    }
    parts.push(
      "Narrate this location by name and use only these canonical places. Do not move the " +
        "character yourself: going somewhere is a travel proposal (see the travel shape), and " +
        "never invent a street, bar or building that is not in the atlas.",
    );
  }

  parts.push("", "== CHARACTER ==");
  parts.push(
    line(
      "Who",
      `${character.name}${character.handle ? ` "${character.handle}"` : ""} — ${character.role}`,
    ),
  );
  if (character.appearsAs) parts.push(line("Reads as", character.appearsAs));
  if (character.reputation) parts.push(line("Reputation", character.reputation));
  if (character.home) parts.push(line("Home", character.home));
  const vitals = [`HP ${character.hp}/${character.hpMax} (${character.woundState})`];
  if (character.humanity !== undefined && character.humanityMax !== undefined) {
    vitals.push(`Humanity ${character.humanity}/${character.humanityMax}`);
  }
  vitals.push(`${character.eurobucks}eb`);
  parts.push(line("Vitals", vitals.join(", ")));
  parts.push(
    line(
      "STATS",
      Object.entries(character.stats)
        .map(([k, v]) => `${k.toUpperCase()} ${v}`)
        .join(", "),
    ),
  );
  if (character.skills.length) {
    parts.push(
      "",
      "== SKILLS (use the id in [brackets] as skillId; these are the only valid ids) ==",
      character.skills.map((s) => `${s.skill} [${s.id}] +${s.base}`).join(", "),
    );
  }

  if (context.capabilities?.length) {
    parts.push("", "== WHAT THEY CAN ACTUALLY DO (never propose anything outside this) ==");
    // Bounded: the kit grows every time they buy something.
    for (const c of withinBudget(context.capabilities, PACKET_BUDGET.capabilities)) {
      parts.push(`- ${c}`);
    }
  }

  // The Role as something to reach for, which the capability block above can
  // only ever take away from. Both are true at once: reach for these, and still
  // never above the Rank.
  const affordance = renderRoleAffordanceLines(character.role);
  if (affordance.length) {
    parts.push("", "== WHAT THIS ROLE REACHES FOR ==");
    for (const line of affordance) parts.push(line);
  }

  parts.push(
    "",
    context.inScene
      ? "== ON THEIR MIND (background; what the player does comes first) =="
      : "== CURRENT SITUATION (what arrives now; dress this one, do not replace it) ==",
  );
  if (context.situation) {
    const s = context.situation;
    parts.push(
      `[${s.category}] ${s.title} — ${s.summary}` +
        (s.npcKey ? ` (NPC: ${s.npcKey})` : "") +
        (s.dueDay !== undefined ? ` (comes due on day ${s.dueDay})` : "") +
        ` (severity ${s.severity}/5)`,
    );
    // A situation that belongs to a place says so. Without this the narrator
    // gets "the water truck did not make it" with no idea that the water is at
    // the carwash, and invents somewhere for it to be.
    const where = placeOf(s);
    if (where) {
      parts.push(
        where.atPlace
          ? `This is happening at ${where.name}, and the character is there. Narrate it in front of them.`
          : `This is happening at ${where.name}, elsewhere in this district. The character is not there: they have heard about it, or can see it from where they are. Getting to it is their decision, not yours.`,
      );
    }
    parts.push(
      context.inScene
        ? "They are in the middle of a scene. Answer what they just did, in the place they are " +
            "doing it. This is still true and still theirs, but do not steer them back to it: let " +
            "it surface only where what they do touches it."
        : "If the player has just done something, answer that first, then let this land in the " +
            "moment it leaves them in. If they have not, open on it.",
    );
  } else {
    parts.push(
      "Nothing is pressing. Give them a specific moment in their own life with something live " +
        "in it: a person, a sound, a thing that is happening and has not finished.",
    );
  }

  if (context.otherSituations.length) {
    parts.push("", "== ALSO OUTSTANDING (continuity only; do not switch to these) ==");
    for (const s of withinBudget(context.otherSituations, PACKET_BUDGET.otherSituations)) {
      parts.push(`- [${s.category}] ${s.title} — ${s.summary}`);
    }
  }

  const visibleClocks = context.clocks.filter((c) => !c.hidden && c.filled > 0);
  if (visibleClocks.length) {
    parts.push("", "== PRESSURE (the engine owns these; never state a number that disagrees) ==");
    for (const c of visibleClocks) parts.push(`- ${c.label}: ${c.filled}/${c.segments}`);
  }

  if (context.standings?.length) {
    parts.push("", "== WHO HAS AN OPINION ==");
    for (const line of context.standings) parts.push(`- ${line}`);
  }

  if (context.people.length) {
    parts.push(
      "",
      "== PEOPLE THEY KNOW (use these; do not invent new named faces while these exist) ==",
      "These are recurring characters. They keep their names, their voices and their grudges.",
    );
    for (const p of withinBudget(context.people, PACKET_BUDGET.people)) {
      const seen = p.lastSeenDay ? `, last dealt with day ${p.lastSeenDay}` : ", not seen yet";
      const role = p.role ? `${p.role.replace(/_/g, " ")}, ` : "";
      parts.push(
        `- ${p.name} [${p.key}] (${role}disposition ${p.disposition}, ${p.status}${seen})`,
      );
      if (p.seenAs) parts.push(`    Seen as: ${p.seenAs}`);
      if (p.standing) parts.push(`    ${p.standing}`);
      if (p.tie) parts.push(`    From their history together: ${p.tie}`);
      for (const fact of withinBudget(p.known ?? [], PACKET_BUDGET.npcKnown)) {
        parts.push(`    The player has worked out: ${fact}`);
      }
      if (p.guarded) {
        parts.push(
          "    GUARDED: they have noticed being worked on and have stopped volunteering " +
            "anything. Still civil, still dealing with the character — just careful, and " +
            "shorter than they were.",
        );
      }
      if (p.notes) parts.push(`    ${p.notes}`);
    }
    parts.push(
      "What is written above is ALL you know about these people. They have motives and " +
        "histories you have not been told; play them as people with their own business, and never " +
        "invent a want, a fear or a secret for them and state it as fact.",
    );
  }

  if (context.chronicle?.length) {
    parts.push("", "== THE RECORD SO FAR (facts; never contradict these) ==");
    for (const line of context.chronicle) parts.push(line);
  }

  if (context.recentEvents.length) {
    parts.push("", "== RECENT ==");
    for (const e of context.recentEvents) parts.push(`- ${e}`);
  }
  if (context.counter?.length) {
    parts.push("", "== AT THE COUNTER, SINCE YOU LAST SPOKE ==");
    for (const e of withinBudget(context.counter, PACKET_BUDGET.counter)) parts.push(`- ${e}`);
    parts.push(
      "That happened, at the engine's prices. Let it show in a line where it fits — the seller " +
        "wrapping it, the weight of it in a pocket, the new jacket on their shoulders — and then " +
        "go on with what the player said. Never state a price, a discount or how many.",
    );
  }

  if (context.job?.length) {
    parts.push("", "== THE JOB THEY ARE ON ==");
    for (const e of withinBudget(context.job, PACKET_BUDGET.job)) parts.push(`- ${e}`);
  }

  if (context.wire && !context.job?.length && !context.hookOnTable) {
    const w = context.wire;
    parts.push(
      "",
      "== WORK ON THE WIRE (the phone rang tonight: put THIS job on the table, this turn) ==",
      line("Job", w.title),
      line("Broker", `${w.brokerName} [${w.brokerKey}] — ${w.brokerLine}`),
      line("Where", w.placeName ? `${w.placeName}, ${w.district}` : w.district),
      line("Pays", `${w.payout}eb`),
      line("What they are asking for", w.ask),
      line("How they put it", w.pitch),
      ...(w.familiar?.length
        ? [
            "The character has been to this building before, and knows things about it that the " +
              "broker did not mention. Work what they know into how they hear the pitch; it is " +
              "recognition, not a hint, and it gives them no advantage they have not earned:",
            ...w.familiar.map((fact) => `  - ${fact}`),
          ]
        : []),
      'To put it on the table, return {"kind":"hook_offer"} and voice this in the broker\'s mouth. ' +
        "Change nothing: not the fee, not the name, not the ask.",
    );
  }

  if (context.agentCall) {
    const call = context.agentCall;
    parts.push(
      "",
      "== AGENT VOICE CALL ==",
      `${call.name} [${call.contactKey}] is connected on an ${call.direction} call. They are on the line. Dialogue is spoken to them through the Agent unless the player changes activity.`,
    );
  }

  if (context.hookOnTable) {
    const h = context.hookOnTable;
    parts.push(
      "",
      "== OFFER ALREADY ON THE TABLE ==",
      line("Job", `${h.title}, from ${h.brokerName} — ${h.payout}eb`),
      line("What they are asking for", h.ask),
    );
    if (h.dueDay !== undefined)
      parts.push(
        `The deadline to accept is midnight at the start of day ${h.dueDay}. This window applies to accepting the offer.`,
      );
    if (h.learned.length) {
      parts.push("They have since found out:");
      for (const fact of h.learned) parts.push(`- ${fact}`);
    }
    parts.push(
      "The player has not agreed to anything. They may ask about it, push on the terms, sleep on " +
        "it or walk. Taking it is a button only they can press, and nothing else about this job " +
        "is yours to state.",
    );
  }

  if (context.street) {
    parts.push(
      "",
      "== THE STREET TONIGHT (rolled; this is what the evening is) ==",
      context.street,
      "This is a fact about the world, not a suggestion. If it says nothing happens, then nothing " +
        "happens: write the quiet honestly and do not smuggle in a stranger, a phone call or a " +
        "noise in the corridor to fill it.",
    );
  }

  if (context.oracle) {
    parts.push(
      "",
      "== YOU ASKED, AND THE WORLD ANSWERED ==",
      `You asked: ${context.oracle.question}`,
      `The answer is: ${context.oracle.answer}`,
      "Treat that as established fact and write from it. Do not restate the question to the " +
        "player, do not mention dice, and do not argue with the answer.",
    );
  }

  if (context.optionsRequested) {
    parts.push(
      "",
      "== THEY ARE ASKING WHAT THEY COULD DO ==",
      ...(context.job?.length
        ? [
            "Lead with something they could do right here. Draw on their Role, real kit, earned facts or someone actually present. Last seen means memory only. Use one concrete detail per option. Include a different approach and leave room to do something unrelated. Never predict success, hint at unseen obstacles, name the best route or suggest a paid shift, wager or payout. No invented prices. Keep knownCost null.",
          ]
        : []),
      "Return 3-4 concrete actions drawn from the scene they are already standing in. Do not " +
        "advance the fiction, do not propose a check, and set timeSpent to 0: thinking about it " +
        "costs nothing.",
      "Write only what is LIVE — what has just happened, who is here, what is unfinished. The " +
        "ordinary business of these venues is added to your list by the engine, with real prices, " +
        "so do not spend an option on eating, drinking, shopping, taking a room or looking in on " +
        "the neighbours unless something tonight has made it more than that.",
      context.job?.length
        ? "The player can edit each idea before acting. Keep the words playable and brief."
        : "timeMinutes and knownCost are charged exactly as you write them. Give the honest cost of " +
            "the thing, and null for knownCost when it is not something you pay for.",
    );
  }

  if (context.resolved) {
    parts.push(
      "",
      "== ALREADY RESOLVED BY THE ENGINE ==",
      context.resolved,
      context.said
        ? "Narrate exactly this first. Do not change a number and do not re-roll it."
        : "Narrate exactly this in 1-3 sentences. Do not change a number and do not re-roll it.",
    );
    if (context.said) {
      parts.push(
        "",
        "== WHAT THE PLAYER SAID ==",
        carryOnLine(context.said),
        "A price the engine HAS given you is paid with a spend at exactly that price. No second " +
          "trip anywhere. If nothing is left to do, end on what is live in front of them. " +
          "timeSpent counts only what happens after the part above.",
      );
    }
  }

  parts.push("", "== PLAYER INPUT ==", playerInput);
  return parts.join("\n");
}

/** "20 min" for an action card — re-exported so the UI and prompt agree. */
export const describeDuration = formatDuration;
