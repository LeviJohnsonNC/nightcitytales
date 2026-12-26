/**
 * Building the compact context slice the GM model sees each turn. Pure and
 * deterministic: it assembles ONLY what the model needs — the current beat, the
 * player's relevant sheet numbers, NPCs present, active objectives, and a rolling
 * summary of recent events — never the whole transcript. That bounded slice is
 * what keeps a long campaign from drifting.
 */
import { ALREADY_HERE_LINE, alsoHereNote } from "@/features/narration/narratorRules";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import { renderRoleAffordanceLines } from "@/engine";
import type { Beat, BeatExit, Mission, MissionObjective } from "@/engine";

export type GmCharacterSummary = {
  name: string;
  handle?: string;
  /** Sex and how old they look, as a stranger would read them: "man, elderly". */
  appearsAs?: string;
  /** Reputation, who knows, and whether a stranger met this turn has heard of them. */
  reputation?: string;
  role: string;
  hp: number;
  hpMax: number;
  woundState: string;
  /** Something a fight did that stays with them, in words. */
  injury?: string;
  humanity?: number;
  humanityMax?: number;
  eurobucks?: number;
  stats: Record<string, number>;
  keySkills: { skill: string; id: string; base: number }[];
  /**
   * Every skill the model may name this turn — trained skills plus the Basic
   * Skills anyone rolls at Level 0 — so it always has a real id for the action.
   */
  availableSkills?: { skill: string; id: string; base: number }[];
};

export type GmNpcSummary = {
  name: string;
  /**
   * The stable key this NPC is stored under. Printed in the context so an
   * opposed check can name the same key twice and the campaign's memory of
   * their numbers actually gets hit.
   */
  key?: string;
  disposition: number;
  status: string;
  notes?: string;
  /** One public line on who this person is to the character. */
  standing?: string;
  /** How they read on sight (what their portrait shows). The narrator may not contradict it. */
  seenAs?: string;
  /** What the character's own Lifepath said about them, quoted. */
  tie?: string;
  /**
   * What the player has actually worked out about them. Absent facts are absent
   * on purpose: the engine holds the rest and the model is never shown it.
   */
  known?: string[];
  /** True when they have noticed being worked and closed up. The boolean only. */
  guarded?: boolean;
};

export type GmContextInput = {
  mission: Mission;
  /** Agreed fee from the accepted offer. */
  agreedFee?: number;
  beat: Beat;
  /**
   * Facts this beat was holding back that the character has now FOUND, and only
   * those.
   *
   * The beat's concealed half used to live in `gmBrief`, which reaches the model
   * every turn of the beat — so on beat one of Night at the Opera the narrator
   * was told the whole solution and asked to spend four beats of investigation
   * not letting on. `JobCard.tsx` has always been careful never to render a
   * gmBrief to the player; the prompt had no such care. The undiscovered ones
   * are not withheld by instruction now: they are never sent.
   */
  discoveredBeatTruths?: string[];
  /**
   * That there is a conclusion available, and the number it is worked out
   * against — never what it is.
   *
   * The one place this system volunteers the existence of something hidden, and
   * the exception is principled: a conclusion's prerequisites are other
   * discoveries, so if it is on offer the character has already done the work.
   * The DV comes from the engine so the model is not picking a difficulty for a
   * fact it cannot see.
   */
  deduction?: { dv: number; count: number };
  availableExits: BeatExit[];
  character: GmCharacterSummary;
  objectives: MissionObjective[];
  npcsPresent: GmNpcSummary[];
  /** Rolling summary lines derived from the event ledger. */
  recentEvents: string[];
  /**
   * What the character can actually do right now — weapons and what is loaded
   * in them, kit, chrome, Role Ability Rank, and what is left of the Turn.
   * Rendered verbatim so the model stops proposing the impossible; the
   * legality gate (src/engine/legality.ts) still refuses anything that slips
   * through.
   */
  capabilities?: string[];
  battlefield?: {
    label: string;
    standingCover: string[];
    destroyedCover: string[];
    shotBlockingStructures: string[];
  };
  clock?: string;
  /** Minutes the engine budgets for the immediate narration turn. */
  turnMinutes?: number;
  /**
   * This beat has already been narrated, so the scene was set on that turn and
   * every turn after it is mid-scene. Independent of the place block, which a
   * job at a district rather than a named venue does not get.
   */
  sceneSet?: boolean;
  savedScene?: { facts: import("@/engine").SceneFacts; status: string; summary: string | null };
  /** Where the job is happening, out of the Night City Atlas. */
  place?: {
    where: string;
    district: string;
    area: string;
    security: string;
    /** The atlas's own one-line description of this exact place. */
    blurb?: string;
    /** What has been written about where the character is standing. */
    dossier?: string;
    /**
     * The staff and regulars this place has, each with the face the player will
     * be shown ("\"dive-bar-tender\" (Dive Bar Tender): woman, older"). Faces on
     * file, not a promise they are in the scene: on a Job the beat decides who is.
     */
    alsoHere?: string[];
    /**
     * How often the character has been here, and what to do about it. The same
     * place is written three different ways depending on this.
     */
    familiarity?: {
      visits: number;
      standing: "first" | "returning" | "known";
      /** Pre-worded, so the renderer never does arithmetic on days. */
      since: string;
      known: string[];
      /**
       * The part of `known` that comes from being a local in this district
       * rather than from having stood here. On a job this is the one that
       * matters most: a run into the character's own neighbourhood should not
       * brief them on ground they grew up on.
       */
      asALocal?: string[];
      /** How much of a local they are here, when they are one. */
      localExpert?: { level: number; districtName: string };
    };

    gangs: string[];
    combatZone: boolean;
    nearby: string[];
    /** Neighbouring districts with their real compass heading and travel time. */
    neighbours?: string[];
  } | null;
  /**
   * True when the player asked what they could do rather than doing something.
   * The scene does not advance on such a turn: they are thinking, not acting.
   */
  /** Whoever was in the way at this point of the job and no longer is, without a fight. */
  cleared?: string;
  optionsRequested?: boolean;
  visibleActions?: readonly string[];
  /** Clocks with something on them, already worded by the engine. */
  pressure?: string[];
  /** Organisations with an opinion, already worded by the engine. */
  standings?: string[];
  /**
   * The campaign's long memory, assembled by the engine from what it knows for
   * certain. The rolling summary is the right size for a turn and the wrong
   * size for a campaign forty hours deep.
   */
  chronicle?: string[];
  /**
   * A clock that filled and has been SPENT: this is arriving now, in this scene,
   * whether or not the beat graph expected it. The engine has already decided it
   * happened; the GM's job is to show it walking through the door.
   */
  arrived?: string | null;
  /**
   * What this job's brief left out, rolled in secret when the player took the
   * work. The GM did not choose it and cannot roll it away: it is a fact about
   * the job that has been true since before the first beat.
   */
  complication?: string | null;
  /**
   * A question the GM asked last turn, and what the dice said. It arrives as
   * something that was always true.
   */
  oracle?: { question: string; answer: string } | null;
};

export type GmContext = GmContextInput;

export function buildGmContext(input: GmContextInput): GmContext {
  return input;
}

function line(label: string, value: string): string {
  return `${label}: ${value}`;
}

/** Render the context + the player's input into the model's user prompt. */
export function renderGmUserPrompt(context: GmContext, playerInput: string): string {
  const { mission, beat, character } = context;
  const parts: string[] = [];

  parts.push("== SCENE ==");
  parts.push(line("Mission", `${mission.title} — Beat: ${beat.title} (${beat.type})`));
  if (context.clock) parts.push(line("Time", context.clock));
  if (context.turnMinutes !== undefined) {
    parts.push(
      line("Engine turn budget", `${context.turnMinutes} minutes`),
      "Describe only the immediate moment and resolved action. Use the time of day for atmosphere. Leave exact clock readings and elapsed time to the game clock. Omit timestamps in words and digits, and avoid skipping ahead or inventing a deadline.",
    );
  }
  parts.push(line("GM brief", beat.gmBrief));
  if (context.battlefield) {
    const { label, standingCover, destroyedCover, shotBlockingStructures } = context.battlefield;
    const list = (names: string[]) => {
      const shown = withinBudget(names, PACKET_BUDGET.battlefieldObstacles);
      return shown.length === 0
        ? "None"
        : shown.join(", ") +
            (shown.length < names.length ? " (additional pieces on the board)" : "");
    };
    parts.push(
      line("Live battlefield", label),
      line("Cover sections that can block shots", list(standingCover)),
      line("Destroyed sections that no longer block shots", list(destroyedCover)),
      line("Structures that can block shots", list(shotBlockingStructures)),
      "These terrain facts come from the board and hold through any check result. Describe the listed cover as present. A failed scan can leave the player unsure of the best position. A successful scan can identify existing cover. Leave exact reach and sightlines to the board preview.",
    );
  }
  if (mission.retrieval) {
    const guard = mission.force?.members[0];
    parts.push(
      "",
      "== RETRIEVAL FACTS ==",
      `The pickup is ${mission.retrieval.item} at a fixed point inside ${mission.offer?.placeName}.`,
      `There is one guard at the pickup point${guard ? `, ${guard.name}` : ""}.`,
      ...(context.agreedFee === undefined
        ? []
        : [`The agreed fee is ${context.agreedFee}eb, paid in full on delivery.`]),
      "Keep those facts through briefing and legwork. Describe the established people and location. Keep the established entrances and guard count through the result of any check. The engine's pickup scene resolves the approach to the item.",
      "Stay in the current scene and let the player choose when to move on. Omit advance_beat for this job.",
    );
  }
  if (mission.extraction) {
    const guard = mission.force?.members[0];
    parts.push(
      "",
      "== EXTRACTION FACTS ==",
      `${mission.extraction.contact} wants to leave ${mission.offer?.placeName} alive. ${guard?.name ?? "One guard"} is the only opposition at entry.`,
      "Use the live battlefield for current people, positions and wounds. The contact follows or waits by the player's command. The engine decides who reaches the exit and when the job ends.",
    );
  }
  if (context.sceneSet) parts.push(ALREADY_HERE_LINE);
  if (context.savedScene)
    parts.push(
      line(
        "SAVED SCENE (immutable; original cast, aftermath overrides it)",
        JSON.stringify(context.savedScene),
      ),
    );
  if (context.discoveredBeatTruths?.length) {
    parts.push("", "-- WHAT THEY HAVE UNCOVERED IN THIS JOB --");
    for (const fact of context.discoveredBeatTruths) parts.push(`  - ${fact}`);
    parts.push(
      "The character worked these out or found them. They are established: do not contradict " +
        "one and do not re-reveal one as though it were new. Anything else this scene is holding " +
        "back has NOT been found, and you have not been told it — so do not hint at it, and do " +
        "not decide what it is. What is here to find is the engine's to say, on a check.",
    );
  }
  if (context.deduction) {
    parts.push(
      "",
      "-- THERE IS SOMETHING TO BE WORKED OUT --",
      "What they have gathered adds up to something they have not said out loud yet. You do " +
        "NOT know what it is, and you must not guess at it, hint at it, or have an NPC supply " +
        "it. If the player stops to think it through, or asks what it all means, call for a " +
        `Deduction check at DV ${context.deduction.dv} and let the engine say what they reach.`,
    );
  }
  if (beat.readAloud) parts.push(line("Read-aloud", beat.readAloud));
  if (beat.checks?.length) {
    parts.push(
      line(
        "Checks (DV set in advance)",
        beat.checks.map((c) => `${c.skill} DV${c.dv}${c.note ? ` (${c.note})` : ""}`).join("; "),
      ),
    );
  }
  if (beat.scene)
    parts.push(
      line("ESTABLISHED SCENE FACTS (public; preserve these)", JSON.stringify(beat.scene)),
    );
  if (context.cleared)
    parts.push(
      line(
        "ALREADY DEALT WITH",
        `${context.cleared} were in the way here and no longer are. There is no fight left to start in this scene unless the player goes for somebody.`,
      ),
    );
  else if (beat.opposition?.length) parts.push(line("Opposition", beat.opposition.join("; ")));

  // WHO is waiting, settled from the job's own seed when the job was generated
  // — before the offer was pitched, argued over, or narrated. Handed over as
  // fact, the way the chronicle is: the model casts the fight it is told about
  // rather than inventing a roster to suit the scene.
  const force = context.mission.force;
  if (force && beat.encounter && !context.cleared && !mission.retrieval && !mission.extraction) {
    parts.push(
      line(
        "OPPOSITION FORCE (this IS the fight — use these profiles, this many)",
        force.members.map((m) => `${m.name} [${m.key}] profile:${m.profile.key}`).join(" | "),
      ),
    );
  }
  if (context.availableExits.length) {
    parts.push(
      line(
        mission.retrieval ? "Player choices" : "Available choices",
        context.availableExits
          .map((e) => (mission.retrieval ? e.label : `[${e.to}] ${e.label}`))
          .join(" | "),
      ),
    );
  }

  if (context.place) {
    const p = context.place;
    parts.push("", "== WHERE YOU ARE ==");
    parts.push(line("Here", p.where));
    parts.push(line("District", `${p.district} (${p.area})`));
    if (p.security) parts.push(line("Security", p.security));
    if (p.blurb) parts.push(line("What it is", p.blurb));
    if (p.familiarity) {
      const f = p.familiarity;
      parts.push("", "-- HOW WELL THEY KNOW THIS PLACE --");
      if (f.standing === "first") {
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
      if (f.localExpert) {
        parts.push(
          `This job is on their own ground: they are a local in ${f.localExpert.districtName} ` +
            `(Local Expert ${f.localExpert.level}). They may never have been inside this ` +
            "building and they still know the street, who claims it, and who answers when it " +
            "goes loud. Do not brief them on their own neighbourhood.",
        );
      }
      const own = f.known.filter((fact) => !(f.asALocal ?? []).includes(fact));
      if (own.length) {
        parts.push("What their own time here has taught them:");
        for (const fact of withinBudget(own, PACKET_BUDGET.placeKnown)) parts.push(`  - ${fact}`);
      }
      if (f.asALocal?.length) {
        parts.push("What they know because they are a local here, not because they have been in:");
        for (const fact of withinBudget(f.asALocal, PACKET_BUDGET.placeKnown)) {
          parts.push(`  - ${fact}`);
        }
      }
      if (f.known.length) {
        parts.push(
          "Those are the character's, not yours to announce. Let them act on what they already " +
            "know rather than being told it again. In particular, never have an NPC explain to " +
            "them something the lists above say they already know.",
        );
      }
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
    if (p.alsoHere?.length) {
      parts.push(line("Also here", p.alsoHere.join("; ")));
      parts.push(alsoHereNote("job"));
    }
    if (p.gangs.length) parts.push(line("Gangs", p.gangs.join(", ")));
    if (p.combatZone) parts.push(line("Note", "Combat Zone. Nobody is coming when it goes loud."));
    if (p.nearby.length) parts.push(line("Nearby places", p.nearby.join(", ")));
    if (p.neighbours?.length) {
      parts.push("Which way is which (from the atlas, not from you):");
      for (const n of withinBudget(p.neighbours, PACKET_BUDGET.neighbours)) parts.push(`  - ${n}`);
      parts.push("Never state a compass direction that is not in that list.");
    }
    parts.push("Use these canonical names. Do not invent districts or relocate the job.");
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
  const vitals = [`HP ${character.hp}/${character.hpMax} (${character.woundState})`];
  if (character.humanity !== undefined && character.humanityMax !== undefined) {
    vitals.push(`Humanity ${character.humanity}/${character.humanityMax}`);
  }
  if (character.eurobucks !== undefined) vitals.push(`${character.eurobucks}eb`);
  if (character.injury) vitals.push(character.injury);
  parts.push(line("Vitals", vitals.join(", ")));
  parts.push(
    line(
      "STATS",
      Object.entries(character.stats)
        .map(([k, v]) => `${k.toUpperCase()} ${v}`)
        .join(", "),
    ),
  );
  const skillList = character.availableSkills?.length
    ? character.availableSkills
    : character.keySkills;
  if (skillList.length) {
    parts.push(
      "",
      "== SKILLS (use the id in [brackets] as skillId; these are the only valid ids) ==",
      skillList.map((s) => `${s.skill} [${s.id}] +${s.base}`).join(", "),
    );
  }

  if (context.capabilities?.length) {
    parts.push("", "== WHAT THEY CAN ACTUALLY DO (never propose anything outside this) ==");
    // Bounded: the kit grows every time they buy something, and this block was
    // the fastest-growing thing in the packet.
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

  const activeObjectives = context.objectives.filter((o) => o.status === "active");
  if (activeObjectives.length) {
    parts.push("", "== OBJECTIVES ==");
    for (const o of withinBudget(activeObjectives, PACKET_BUDGET.objectives)) {
      parts.push(`- ${o.text}`);
    }
  }

  if (context.npcsPresent.length) {
    parts.push("", "== NPCS PRESENT (use the key in [brackets] as npcKey) ==");
    for (const npc of withinBudget(context.npcsPresent, PACKET_BUDGET.npcsPresent)) {
      const key = npc.key ? ` [${npc.key}]` : "";
      parts.push(
        `- ${npc.name}${key} (disposition ${npc.disposition}, ${npc.status})${npc.notes ? ` — ${npc.notes}` : ""}`,
      );
      if (npc.seenAs) parts.push(`    Seen as: ${npc.seenAs}`);
      if (npc.standing) parts.push(`    ${npc.standing}`);
      if (npc.tie) parts.push(`    From their history together: ${npc.tie}`);
      for (const fact of withinBudget(npc.known ?? [], PACKET_BUDGET.npcKnown)) {
        parts.push(`    The player has worked out: ${fact}`);
      }
      if (npc.guarded) {
        parts.push(
          "    GUARDED: they have noticed being worked on and have stopped volunteering " +
            "anything. Still civil, still dealing with the character — just careful.",
        );
      }
    }
    parts.push(
      "What is written above is ALL you know about these people. Never invent a want, a fear " +
        "or a secret for them and state it as fact, and never have one explain to the character " +
        "something the character already worked out.",
    );
  }

  if (context.recentEvents.length) {
    parts.push("", "== RECENT ==");
    for (const e of context.recentEvents) parts.push(`- ${e}`);
  }

  if (context.pressure?.length) {
    parts.push("", "== PRESSURE (the engine owns these; never state a number that disagrees) ==");
    for (const line of context.pressure) parts.push(`- ${line}`);
  }

  if (context.standings?.length) {
    parts.push("", "== WHO HAS AN OPINION ==");
    for (const line of context.standings) parts.push(`- ${line}`);
  }

  if (context.arrived) {
    parts.push(
      "",
      "== IT HAS CAUGHT UP WITH THEM, NOW ==",
      context.arrived,
      "This is happening in this scene. The engine has already decided it: do not ask whether it " +
        "fits the beat, do not delay it to a better moment, and do not soften it. Show it arriving, " +
        "put the player in it, and stop.",
    );
  }

  if (context.chronicle?.length) {
    parts.push("", "== THE RECORD SO FAR (facts; never contradict these) ==");
    for (const line of context.chronicle) parts.push(line);
  }

  if (context.complication && !mission.retrieval && !mission.extraction) {
    parts.push(
      "",
      "== WHAT THE BRIEF LEFT OUT (the player does not know this) ==",
      context.complication,
      "This was rolled before the job started and it is true. Build the job around it: let it show " +
        "in what is actually there — who is already inside, what is missing, who arrives — rather " +
        "than announcing it. Do not state it outright, do not let an NPC conveniently confess it, " +
        "and do not decide it is not true after all because the job is going well or badly.",
    );
  }

  if (context.oracle) {
    parts.push(
      "",
      "== YOU ASKED, AND THE WORLD ANSWERED ==",
      `You asked: ${context.oracle.question}`,
      `The answer is: ${context.oracle.answer}`,
      "Treat that as established fact and narrate from it. Do not restate the question to the " +
        "player, do not mention dice, and do not argue with the answer.",
    );
  }

  if (context.optionsRequested) {
    parts.push(
      "",
      "== THEY ARE ASKING WHAT THEY COULD DO ==",
      "Fill suggestedActions with 3-4 concrete things drawn from the scene you already " +
        "described. Do not advance the fiction, do not propose a check, and do not narrate a new " +
        "moment: restate where they are standing and stop.",
      ...(context.visibleActions?.length
        ? [
            "Offer distinct ideas. These actions are already visible:",
            ...context.visibleActions.map((label) => "- " + label),
          ]
        : []),
    );
  }

  parts.push("", "== PLAYER INPUT ==", playerInput);
  return parts.join("\n");
}
