/**
 * The one GM in ordinary Life, wherever the character is standing.
 *
 * The player types in Life's own box and there is no mode to enter. The GM reads it
 * whole, with what the engine has decided tonight is, and answers with a scene plus
 * what that scene needs done. `gmTurn` puts the answer in the terms every Life turn
 * is applied in (lifeApplyOps.ts), so a trip, a night's sleep or a job offer has one
 * implementation whoever wrote the prose. When something is at stake it says what
 * winning and losing mean, the player rolls on Life's own card, and `settleGmCheck`
 * gathers what a second answer is written from.
 *
 * The engine owns every number here: prices, what a haul is worth, how long it
 * took, who is good at resisting. What the GM makes up about people is saved with
 * the scene and read back off the ledger (tonight.ts). No React in here.
 */
import {
  betCovered,
  cashFoundEventData,
  DEFAULT_START,
  describePosition,
  FACEDOWN_CHECK_ID,
  flagMeaning,
  workAt,
  formatLifeClock,
  getPlace,
  isRoomNamed,
  noticedWhenItFails,
  openAsks,
  readGadget,
  readGmStakes,
  resolvePosition,
  wantInWords,
  rollHaul,
  seenAsLine,
  shopsAt,
  type LifeIncome,
  type LifeSituation,
  type Observation,
  looksForWork,
} from "@/engine";
import {
  appendCampaignEvent,
  listCampaignEvents,
  legacyLifeFinds,
  updateCampaignVitals,
  type Json,
} from "@/lib/backend";
import { listSceneItems } from "@/lib/backend/chatInventory";
import { netReader, readerStatus } from "../netReader";
import { lastWorkTogether } from "@/features/campaign/previously";
import { arcSituationKey, arcTruthFor } from "@/features/campaign/arcs";
import { receiveItem } from "@/features/campaign/chatInventory";
import { flavorSubjectLabel } from "@/features/cast/flavorArt";
import { normalizeWalkOnMentions } from "@/features/cast/walkOnMention";
import { knownWalkOnNames } from "@/features/cast/walkOnNames";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import { buildCapabilitySnapshot } from "@/features/play/capabilityModel";
import { kindOf, nameFor } from "@/features/play/carriedKit";
import type { CheckRoll, PendingCheck } from "@/features/play/checkPrompt";
import { actorFor } from "@/features/play/playModel";
import { cityNotices } from "../lifeApplyOps";
import { injuryLine } from "@/features/campaign/injury";
import { acquaintanceOf, keyOf, knownAs, peopleRemember } from "@/features/campaign/people";
import { deadHere, keeperOf } from "@/features/campaign/theDead";
import { storyOf, wearing } from "@/features/campaign/you";
import { alsoHereAt } from "../alsoHere";
import { huntRoll } from "../wantOps";
import type { AgentCallSignal } from "../lifeAgentCall";
import { onLiveState, type LifeBundle, type TurnOptions } from "../lifeBundleOps";
import type { LifeContext } from "../lifeContext";
import { localForGm } from "../localWork";
import { feeInWords, jobForGm } from "../lifeJob";
import { housemateHere } from "@/features/campaign/homeGuests";
import { usableForJob } from "@/engine/inventorySlot";
import { callsBy, partnerNow, storyForGm } from "../lifeStory";
import { closenessForGm, stateForGm } from "../friendOps";
import { feudForGm } from "@/features/campaign/feud";
import { comingForGm } from "./feudTurn";
import { tiesForGm } from "@/features/campaign/ties";
import type { RolledOnJob } from "../lifeJobOps";
import type { LifeProposedAction } from "../lifeResponse";
import type { LifeTurnResult } from "../lifeTurn.server";
import { gmLifeTurnFn } from "./gmTurn.server";
import type { GmAnswer, GmAsk } from "./schema";
import {
  aroundCheck,
  besideNow,
  between,
  feelings,
  foundOn,
  outsideBefore,
  remembered,
  roomNow,
  roomsMadeUp,
  seenToOn,
  tonightFrom,
  warnedHere,
  barredHere,
  wreckedHere,
  whereabouts,
} from "./tonight";

/** Everything in Life is the GM's. Only a request for options is not: nobody lived it. */
export const gmTakes = (turn: TurnOptions): boolean => !turn.options;

/** How many made-up rooms the server is told of. The GM is shown fewer (`gmPacket`). */
const ROOMS_SENT = 20;

const some = <T>(list: readonly T[] | undefined, max: number): T[] | undefined =>
  list?.length ? withinBudget(list, max) : undefined;
/** Drop what is not there, so the GM reads only what is. */
const only = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]: Exclude<T[K], undefined>;
  };

/** Whether what they typed names somebody, by first name or in full. */
const isNamed = (said: string, name: string) =>
  new RegExp(
    `(?<!\\p{L})${name.split(" ")[0]!.replace(/[^\p{L}\p{N}]/gu, ".")}(?!\\p{L})`,
    "iu",
  ).test(said);
const knownIn = (rows: ReadonlyMap<string, LifeBundle["npcs"][number]>, key: string) => {
  const row = rows.get(key);
  return row ? [knownAs(row)] : [];
};

/** What the campaign knows, for the GM. Facts and names only: no secrets reach here. */
async function askFor(
  bundle: LifeBundle,
  context: LifeContext,
  input: string,
  turn: TurnOptions,
): Promise<GmAsk> {
  const { character, vitals, events, clock, dead, injury } = bundle;
  const here = bundle.campaign.location_key ?? DEFAULT_START;
  const { place, wire, hookOnTable } = context;
  // A job on the table is shown whole, as `offered`.
  const live = (s: LifeSituation) => s.key !== bundle.hook?.situationKey;
  const job = jobForGm(bundle);
  const reader = netReader(bundle);
  const situation = context.situation && live(context.situation) ? context.situation : null;
  const met = place?.whoIsHere;
  const { settled } = turn;
  const player = settled?.player ?? (input.trim() || turn.said?.trim() || "");
  const heardHere = warnedHere(settled?.before ?? events);
  const story = storyForGm({
    ...bundle,
    // What has already been settled is only being told. Nothing new walks in on it.
    quiet: !!settled || !!turn.options || (!!turn.resolved && !turn.arrived),
    warned: heardHere,
    cash: vitals.eurobucks,
  });
  const people = peopleRemember(bundle);
  const barred = barredHere(events, here, clock.day);
  const rows = new Map(bundle.npcs.map((n) => [keyOf(n), n]));
  /** Somebody met here is here, if this is where they work or live. */
  const from = (key: string) => {
    const was = rows.has(key) ? acquaintanceOf(rows.get(key)!)?.was : undefined;
    return was?.at === here ? was.who : undefined;
  };
  const walkOns = alsoHereAt(bundle.campaign.id, here, undefined, dead).people;
  const atWork = (key: string) => walkOns.find((p) => p.subject === from(key));
  const open = between(
    people,
    here,
    context.people.flatMap((p) => knownIn(rows, p.key)),
    clock.day,
  );
  // A reply to a job voicemail needs both the person and their actual
  // question, even when the day is full. Leave the active scene intact.
  const other = context.otherSituations.filter(live);
  const messages =
    !story && !job && player
      ? [situation, ...other].flatMap((s) => {
          if (!s?.npcKey || s.data?.["why"] !== "calls") return [];
          const caller = rows.get(s.npcKey);
          return caller && isNamed(player, caller.name) ? [{ s, name: caller.name }] : [];
        })
      : [];
  // A shared first name isn't enough to choose between two messages.
  const answering = (
    messages.length === 1
      ? messages[0]
      : messages.find(({ name }) => player.toLowerCase().includes(name.toLowerCase()))
  )?.s;
  // The ones this turn could be about come first, since only so many of them fit.
  const matters = ({ key, name }: LifeContext["people"][number]) =>
    [
      key === met?.key || !!from(key) || bundle.guests.here.some((g) => g.key === key),
      key === context.agentCall?.contactKey,
      key === context.situation?.npcKey,
      isNamed(player, name),
      open.some((b) => b.who === key && !/^(?:in|no) /.test(b.when)),
    ].some(Boolean);
  const relevant = context.people.filter(matters);
  if (answering)
    relevant.sort(
      (a, b) => Number(b.key === answering.npcKey) - Number(a.key === answering.npcKey),
    );
  const contacts = withinBudget(
    [...relevant, ...context.people.filter((p) => !matters(p))],
    PACKET_BUDGET.people,
  );
  // Somebody newly come to trust them shows it the next time the two are together, in a scene
  // somebody is living and not one that is only being told.
  const lived = !settled && !turn.options && !turn.resolved;
  const along = partnerNow(bundle)?.id;
  const housemate = housemateHere(bundle.guests);
  const beside = besideNow(events, here, clock.day);
  const together = (key: string) =>
    lived &&
    (key === met?.key ||
      beside.includes(key) ||
      !!atWork(key) ||
      key === along ||
      key === context.agentCall?.contactKey ||
      bundle.guests.here.some((g) => g.key === key));
  const inTouch = contacts.flatMap((p) => knownIn(rows, p.key));
  const familiar = place?.familiarity;
  const carried =
    bundle.campaign.phase === "job" ? bundle.inventory.filter(usableForJob) : bundle.inventory;
  const kit = buildCapabilitySnapshot({
    character,
    vitals,
    inventory: carried,
    cyberware: bundle.cyberware,
    roleState: bundle.campaign.role_state,
  });
  const actor = actorFor(character, {
    vitals,
    inventory: bundle.inventory,
    cyberware: bundle.cyberware,
    districtKey: resolvePosition(here)?.districtKey ?? null,
  });
  const finds = kit.items.flatMap((i) => {
    const find = i.quantity > 0 ? readGadget(i.itemId) : null;
    return find ? [`${find.name}: ${find.contract}`] : [];
  });
  const lying = await listSceneItems(bundle.campaign.id, here);
  const names = knownWalkOnNames(events, here);
  // Trouble walks in once a day. After that it is on their mind, wherever they go.
  const shown =
    context.inScene ||
    events.some((e) => {
      const seen = e.type === "life_narration" ? (e.data as Record<string, unknown> | null) : null;
      return !!seen && seen["situationKey"] === situation?.key && seen["day"] === clock.day;
    });
  const mind = some(
    [
      ...(situation && shown ? [situation] : []),
      ...(answering && answering !== situation ? [answering] : []),
      ...other.filter((s) => s !== answering),
    ],
    PACKET_BUDGET.otherSituations,
  )?.map((s) => `${s.title}: ${s.summary}`);
  // The ones they are talking about first, and then the ones they were in last.
  const rooms = [
    ...(story?.rooms ?? []),
    ...roomsMadeUp([...bundle.rooms, ...events]).filter(
      (r) => !story?.rooms.some((s) => s.name === r.name),
    ),
  ];
  const spokenOf = (r: { name: string }) => isRoomNamed(r.name, player);
  const madeUp = [...rooms.filter(spokenOf), ...rooms.filter((r) => !spokenOf(r))];
  // Dealing with somebody is what earns the truth of their story (`noteArcInvolvement`),
  // so the scene that does it and the fact the player is then given have to agree.
  const troubled = bundle.npcs.find(
    (n) => bundle.current?.key === arcSituationKey(n.npc_id ?? n.name),
  );

  return only({
    location: here,
    network: reader ? readerStatus(reader).slice(0, 1000) : undefined,
    place: only({
      name: getPlace(here)?.name ?? place?.where ?? here,
      district: place ? `${place.district}, ${place.area}` : "Night City",
      about: [place?.blurb, place?.dossier].filter(Boolean).join("\n") || undefined,
      streetsAre: place?.character,
      ifTheStreetNotices: place?.combatZone ? "Combat Zone. Nobody comes." : place?.response,
      gangs: some(place?.gangs, 6),
      visits: familiar?.visits ?? 0,
      theirRegular: familiar?.regular ? (true as const) : undefined,
      theyGrewUpAroundHere: familiar?.localExpert ? (true as const) : undefined,
      theyKnow: some(familiar?.known, PACKET_BUDGET.placeKnown),
      theyFound: some(place?.discovered, PACKET_BUDGET.placeKnown),
      changed: some(
        [
          ...(!job && !story ? [workAt(bundle.mapEvents, here)].flatMap((s) => s ?? []) : []),
          ...(bundle.places[here]?.flags ?? []).flatMap((flag) => flagMeaning(flag) ?? []),
        ],
        PACKET_BUDGET.placeKnown,
      ),
      wrecked: wreckedHere(events, here, clock.day)?.line,
      outside: some(outsideBefore(events, here), PACKET_BUDGET.outside),
      somethingToWorkOut: place?.deduction
        ? `What they found here adds up to something nobody has told you. Thinking it through is a deduction roll at dv ${place.deduction.dv}.`
        : undefined,
    }),
    staff: [
      ...shopsAt(here).flatMap((shop) => {
        const keeper = keeperOf(shop, dead);
        if (!keeper) return [];
        const { name, who, sex = null, age = null } = keeper;
        return [
          {
            id: shop.id,
            name,
            role: `runs ${shop.label}. ${who}`,
            looks: seenAsLine({ ...keeper, sex, age }) ?? undefined,
          },
        ];
      }),
      ...walkOns
        .filter((p) => !contacts.some((c) => atWork(c.key) === p))
        .map((p) =>
          only({
            id: p.subject,
            name: names.get(p.subject),
            role: flavorSubjectLabel(p.subject),
            looks: p.seenAs,
          }),
        ),
    ],
    sellers: place?.sellers ?? [],
    around: {
      nearest: withinBudget(place?.nearestByKind ?? [], PACKET_BUDGET.nearestByKind),
      districts: withinBudget(place?.neighbours ?? [], PACKET_BUDGET.neighbours),
      alsoClose: withinBudget(place?.nearby ?? [], PACKET_BUDGET.nearby),
    },
    you: only({
      name: character.character.handle ?? character.character.name,
      role: character.character.role,
      readsAs: context.character.appearsAs,
      whoTheyAre: storyOf(character) ?? undefined,
      wears: wearing(character, here),
      wants: bundle.want
        ? wantInWords(bundle.want, bundle.insideWith).slice(0, PACKET_BUDGET.want)
        : undefined,
      reputation: context.character.reputation,
      home: context.character.home,
      hurt:
        [
          vitals.hp_current < vitals.hp_max && `${vitals.hp_current} of ${vitals.hp_max} HP`,
          injury && `${injuryLine(injury)}, since day ${injury.day}`,
        ]
          .filter(Boolean)
          .join("; ") || undefined,
      seenTo: seenToOn(events, clock.day)
        ? "already patched up today, and there is no more to be done until tomorrow"
        : undefined,
      cash: vitals.eurobucks,
      skills: Object.fromEntries(actor.skills.map((s) => [s.skillId, s.level])),
      carrying: withinBudget(
        carried
          .filter((row) => row.quantity > 0 && row.kind !== "cyberware")
          .map(
            (row) =>
              nameFor(kindOf(row), row.item_id, row.notes) +
              (row.quantity > 1 ? ` (${row.quantity})` : ""),
          ),
        PACKET_BUDGET.capabilities,
      ),
      chrome: some(
        kit.cyberware.map((c) => c.name),
        PACKET_BUDGET.capabilities,
      ),
      ability: kit.roleAbility
        ? `${kit.roleAbility.abilityName}, Rank ${kit.roleAbility.rank}`
        : undefined,
      vehicle: kit.vehicle?.name,
      finds: some(finds, PACKET_BUDGET.gadgets),
    }),
    time: `Day ${clock.day}, ${formatLifeClock(clock)}`,
    where: whereabouts(events) || undefined,
    madeUp: some(madeUp, ROOMS_SENT),
    inRoom: roomNow(events, here)?.name,
    contacts: contacts.map((p) =>
      only({
        id: p.key,
        name: p.name,
        alsoId: from(p.key),
        role: p.role?.replace(/_/g, " "),
        readsAs: p.seenAs ?? atWork(p.key)?.seenAs,
        standing: p.standing,
        tie: p.tie,
        known: some(
          [
            ...withinBudget(
              [
                ...(together(p.key) || isNamed(player, p.name)
                  ? [lastWorkTogether(bundle.mapEvents, p.key, p.name)].flatMap(
                      (memory) => memory ?? [],
                    )
                  : []),
                ...(p.known ?? []),
              ],
              PACKET_BUDGET.npcKnown,
            ),
            ...tiesForGm(
              bundle.ties,
              bundle.npcs.find((n) => keyOf(n) === p.key),
            ),
          ],
          PACKET_BUDGET.npcKnown + PACKET_BUDGET.ties,
        ),
        guarded: p.guarded ? (true as const) : undefined,
        feelsAboutThem: p.disposition,
        hereTonight: atWork(p.key) ? ("yes" as const) : undefined,
        ...(p.key === met?.key && {
          hereTonight: met.comingOver
            ? ("coming over to them now" as const)
            : met.cameOver
              ? ("already came over" as const)
              : ("yes" as const),
          lately: met.tell,
        }),
        ...(bundle.guests.here.some((g) => g.key === p.key) && {
          hereTonight:
            housemate === p.key
              ? ("yes" as const)
              : ("their guest, asked in to their home" as const),
        }),
        trust: closenessForGm(bundle, p.key, together(p.key)),
        now:
          [
            stateForGm(
              bundle.npcs.find((n) => keyOf(n) === p.key),
              clock.day,
            ),
            feudForGm(bundle.feud, p.key, clock.day),
          ]
            .filter(Boolean)
            .join(" ") || undefined,
      }),
    ),
    dead: some(
      deadHere(dead, here)
        .slice(-PACKET_BUDGET.dead)
        .map(({ id, name, at, day }) => ({
          id,
          name,
          how: `killed in a fight at ${describePosition(at)}, day ${day}`,
        })),
      PACKET_BUDGET.dead,
    ),
    warned: some(
      [
        ...heardHere,
        ...(barred
          ? [
              {
                who: barred.who,
                over: `setting foot in ${barred.room ?? "there"} again before tomorrow`,
              },
            ]
          : []),
        // Guards who are out looking for somebody have said all they are going to.
        ...(job?.wary ? [{ who: job.wary, over: "being in there at all" }] : []),
        ...(story?.wary ?? []).filter((w) => !heardHere.some((h) => h.who === w.who)),
      ].slice(-4),
      4,
    ),
    lyingHere: lying
      .filter((row) => row.quantity > 0)
      .slice(0, 10)
      .map(
        (row) =>
          `${nameFor(row.item_kind as ReturnType<typeof kindOf>, row.item_id)}, ${row.source}`,
      ),
    feelings: {
      ...feelings(people, here),
      ...Object.fromEntries(contacts.map((p) => [p.key, p.disposition])),
    },
    remembered: remembered(people, here, inTouch),
    between: some(between(people, here, inTouch, clock.day), PACKET_BUDGET.between),
    // Trouble does not walk in on somebody halfway through a burglary. It waits outside.
    arriving:
      situation && !shown && !job?.told?.here && !story?.told.here.length
        ? `${situation.title}: ${situation.summary}${situation.npcKey ? ` (${situation.npcKey})` : ""}`
        : undefined,
    coming: (player && lived && comingForGm(bundle)) || undefined,
    onTheirMind: mind,
    behindIt: (player && troubled && arcTruthFor(troubled, bundle.campaign.id)) || undefined,
    tonightIs: context.street ?? undefined,
    record: some(
      [
        ...withinBudget(context.chronicle ?? [], PACKET_BUDGET.record),
        ...bundle.storyEnds
          .slice(-PACKET_BUDGET.storyEnds)
          .map((end) =>
            `A job they did, now over. ${[end.title, ...end.after].join(" ")}`.slice(0, 480),
          ),
      ],
      PACKET_BUDGET.record + PACKET_BUDGET.storyEnds,
    ),
    atTheCounter: some(context.counter, PACKET_BUDGET.counter),
    counter: turn.counter,
    onTheLine: context.agentCall?.contactKey,
    job: job?.told,
    story: story?.told,
    work: wire
      ? only({
          title: wire.title,
          broker: wire.brokerName,
          brokerId: wire.brokerKey,
          pays: feeInWords(wire.payout),
          asks: wire.ask,
          pitch: `${wire.brokerLine}\n${wire.pitch}`,
          where: wire.placeName ? `${wire.placeName}, ${wire.district}` : wire.district,
          theyKnow: some(wire.familiar, PACKET_BUDGET.placeKnown),
        })
      : undefined,
    local: !turn.fixedResult && !turn.settled ? localForGm(bundle, player) : undefined,
    noWork:
      (!wire && !hookOnTable && bundle.phase === "life" && !settled && looksForWork(player)) ||
      undefined,
    offered: hookOnTable
      ? only({
          title: hookOnTable.title,
          broker: hookOnTable.brokerName,
          brokerId: hookOnTable.brokerKey,
          pays: feeInWords(hookOnTable.payout),
          asks: hookOnTable.ask,
          answerBy:
            hookOnTable.dueDay !== undefined
              ? `midnight, as day ${hookOnTable.dueDay} begins`
              : undefined,
          learned: some(hookOnTable.learned, PACKET_BUDGET.placeKnown),
          stillToPush: bundle.hook
            ? openAsks(bundle.hook.terms, bundle.hook.offer).map((a) => a.ask)
            : [],
        })
      : undefined,
    tonight: tonightFrom(settled?.before ?? events, here, clock.day),
    player,
    arrived: turn.arrived,
    happened: turn.arrived ? undefined : turn.resolved,
    paid: turn.spend ? `${turn.spend.amount}eb for ${turn.spend.reason}` : undefined,
    sofar: settled?.sofar,
    rolled: settled?.rolled,
  });
}

/** They picked up their Agent, rather than it ringing. */
const PHONED = /\b(?:call|phone|ring|dial|buzz|text|message)/i;

/** What the GM answered, in the terms a Life turn is applied in. */
function asLifeTurn(
  bundle: LifeBundle,
  context: LifeContext,
  ask: GmAsk,
  answer: GmAnswer,
  heard: Observation | null | undefined,
): LifeTurnResult {
  const { check, scene, call } = answer;
  const rolls: LifeProposedAction[] = !check
    ? []
    : check.dv !== undefined
      ? [{ kind: "skill_check", skillId: check.skillId, dv: check.dv, intent: answer.after }]
      : check.skillId === FACEDOWN_CHECK_ID
        ? [
            {
              kind: "facedown",
              npcKey: check.opposition.npcKey,
              npcName: check.opposition.npcName,
              opposingCool: check.opposition.statValue,
              opposingReputation: check.opposition.skillLevel,
              intent: answer.after,
            },
          ]
        : [
            {
              kind: "opposed_check",
              skillId: check.skillId,
              npcKey: check.opposition.npcKey,
              npcName: check.opposition.npcName,
              opposingSkillId: check.opposition.skillId,
              opposingSkillLevel: check.opposition.skillLevel,
              opposingStatValue: check.opposition.statValue,
              intent: answer.after,
              ...(check.opposition.npcKey === call && { away: true as const }),
            },
          ];
  const line = context.agentCall?.contactKey;
  const rang =
    (context.wire?.brokerKey === call || (!!ask.arriving && context.situation?.npcKey === call)) &&
    !PHONED.test(ask.player);
  const signal: AgentCallSignal | undefined = !call
    ? line
      ? { state: "ended" }
      : undefined
    : call === line
      ? undefined
      : { state: "connected", contact: call, direction: rang ? "incoming" : "outgoing" };
  return {
    situation: { title: ask.place.name, description: scene },
    actions: [],
    timeSpent: answer.minutes,
    resolution: scene,
    proposedActions: [
      // The first cost for a paid story step travels with its move.
      ...answer.costs
        .slice(answer.story?.costs ? 1 : 0)
        .map(({ what, amount }) => ({ kind: "spend" as const, amount, reason: what })),
      ...answer.does,
      ...rolls,
      ...(answer.offer === "made" ? [{ kind: "hook_offer" as const }] : []),
    ],
    // How anybody feels about them now is settled with what they will remember of it.
    deltas: [],
    // What the engine already told the city about a roll is not news twice.
    observations: answer.noticed.filter((n) => n.observation !== heard),
    newSituation: null,
    question: null,
    walkOns: normalizeWalkOnMentions(answer.faces.map(({ id, ...f }) => ({ subject: id, ...f }))),
    ...(signal && { agentCall: signal }),
    provenance: answer.provenance,
  };
}

/** One turn with the GM: what it wrote, and what that needs done. */
export async function gmTurn(
  bundle: LifeBundle,
  context: LifeContext,
  input: string,
  turn: TurnOptions,
): Promise<{ answer: GmAnswer; response: LifeTurnResult }> {
  const ask = await askFor(bundle, context, input, turn);
  const said = await gmLifeTurnFn({ data: ask });
  // It has been shown once whoever it is really was in the scene.
  const shows =
    !ask.counter && ask.contacts.find((c) => c.trust?.showIt && callsBy(said.scene, c.name));
  const answer = {
    ...said,
    ...(shows && {
      showed: {
        who: shows.id,
        name: shows.name,
        step: bundle.closer.find((c) => c.key === shows.id)?.step ?? "trust",
      },
    }),
  };
  return { answer, response: asLifeTurn(bundle, context, ask, answer, turn.settled?.heard) };
}

/**
 * What came of a roll the GM asked for. The roll itself is already saved.
 *
 * What it won is settled here, before the GM is asked to write it, so the scene
 * describes the money and the thing that are really in their pocket. Hands back the
 * turn that writes it.
 */
export async function settleGmCheck(
  bundle: LifeBundle,
  pending: PendingCheck,
  roll: CheckRoll,
  /** What the engine says they learned by it: a fact of the place, a tell. */
  also: string[],
  money: LifeIncome | null = null,
  onJob: RolledOnJob | null = null,
): Promise<{ bundle: LifeBundle; turn: TurnOptions }> {
  const campaignId = bundle.campaign.id;
  const here = bundle.campaign.location_key ?? DEFAULT_START;
  const events = await listCampaignEvents(campaignId);
  const prompt =
    events.find((e) => e.id === pending.eventId) ??
    bundle.events.find((e) => e.id === pending.eventId);
  const stakes = readGmStakes(prompt?.data);
  if (!stakes) throw new Error("The roll could not be matched to its scene.");
  const live: LifeBundle = { ...(await onLiveState(bundle)), events };
  const worked = roll.result.success === true;
  const learnt = [...also, ...(onJob?.also ?? [])];
  const rolled: NonNullable<GmAsk["rolled"]> = {
    skill: pending.skillName,
    worked,
    ...(worked ? { win: stakes.win } : { lose: stakes.lose }),
    ...(learnt.length && { also: learnt }),
    ...(onJob?.got && { got: onJob.got }),
    ...(onJob?.kept && { kept: onJob.kept }),
  };

  if (money) {
    if (money.source === "bet")
      rolled.bet = money.fee ? money.fee + "eb" : "nothing. Nobody here would cover it";
    else if (worked)
      rolled.found = money.fee ? money.fee + "eb" : "nothing. There was no money in it after all";
  }
  // Saves on a database awaiting the income migration keep the old find / bet path.
  const legacy =
    !money && !live.job && !live.story && (stakes.bet || (worked && stakes.cash !== "none"))
      ? foundOn(await legacyLifeFinds(campaignId, live.clock.day), live.clock.day)
      : null;
  if (legacy !== null && !stakes.bet && worked && stakes.cash !== "none") {
    const amount = rollHaul(stakes.cash, legacy, Math.random);
    rolled.found = amount ? `${amount}eb` : "nothing. There was no money in it after all";
    if (amount) {
      await updateCampaignVitals(campaignId, { eurobucks: live.vitals.eurobucks + amount });
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: `Came away with ${amount}eb`,
        data: cashFoundEventData({ amount, day: live.clock.day }) as unknown as Json,
      });
    }
  }
  if (worked && stakes.item && !onJob?.got && !onJob?.kept) {
    const got = await receiveItem({
      campaignId,
      locationKey: here,
      requestId: pending.eventId,
      item: stakes.item,
      source: pending.opposition?.npcName ?? "here",
      events,
    });
    if (got) rolled.got = got;
    else rolled.kept = stakes.item;
  }
  if (legacy !== null && stakes.bet) {
    const amount = betCovered(stakes.bet, live.vitals.eurobucks, legacy);
    rolled.bet = amount ? `${amount}eb` : "nothing. Nobody here would cover it";
    if (amount) {
      await updateCampaignVitals(campaignId, {
        eurobucks: live.vitals.eurobucks + (worked ? amount : -amount),
      });
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: `${worked ? "Won" : "Lost"} a ${amount}eb bet`,
        data: (worked
          ? cashFoundEventData({ amount, day: live.clock.day })
          : { amount }) as unknown as Json,
      });
    }
  }
  const noticed = worked || onJob?.wiped ? null : noticedWhenItFails(pending.skillId);
  if (noticed) await cityNotices(live, [{ observation: noticed, factionId: null }], live.clock.day);

  const { before, player, sofar, paid } = aroundCheck(events, pending.eventId);
  // Asking after whoever they came here for, and getting an answer.
  const found = worked ? await huntRoll(live, `${player} ${stakes.win}`) : [];
  if (found.length) rolled.also = [...found, ...(rolled.also ?? [])];
  if (paid.length) rolled.paid = paid.slice(0, 8);
  return {
    bundle: {
      ...(await onLiveState(live)),
      job: onJob?.job ?? live.job,
      story: onJob?.story ?? live.story,
      events: await listCampaignEvents(campaignId),
      inScene: true,
    },
    turn: {
      requestId: `${pending.eventId}:after`,
      ...(money && { minutes: 0 }),
      ...(stakes.income && { fixedResult: true }),
      resolvedCheckId: pending.eventId,
      said: player,
      settled: { before, player, sofar, rolled, heard: noticed },
      // Nothing is re-rolled for the second half of one thing they did.
      oracle: {},
    },
  };
}

/** Whether a pending roll is one the GM put stakes on. */
export const isGmCheck = (bundle: LifeBundle, promptId: string): boolean =>
  !!readGmStakes(bundle.events.find((e) => e.id === promptId)?.data);
