# Understand What I Mean

> I raise my voice so Ganger 1 hears me complain that Luz refused to show me
> a single page. I want him blaming me, not her.

In [the last playtest](living-game-master.md#published-results), the GM
asked who should hear that and what they should believe. The Switch now
previews **Give an alibi** with Ganger 1 selected. The pitch belongs to
you. Luz is the person you're trying to protect. Ganger 2 can still see
the handoff, and Ganger 1 can catch you in the lie.

[Desktop pitch](evidence/understand-what-i-mean/pitch.png) ·
[Phone alternative](evidence/understand-what-i-mean/portrait.png) ·
[Rotated conversation](evidence/understand-what-i-mean/landscape.png)

## How to try it

In Quiet Inquiry, reach the office confrontation, choose **Try something**
and leave **Skip The Switch** off. Write your plan. Check the proposed
speaker, audience and consequences before you spend the Action.

- **Answer the GM** to correct one detail. **Refine idea** to start a
  different proposal. Open **Earlier wording** to see the original even
  after a long exchange. A rewrite or cancellation drops the old plan
  from interpretation. The transcript is local to the planning session.
- If you ask Luz to issue a fake pickup notice for Reception while she
  slips through Staff, the GM can offer a _change of speaker_. You make
  the public announcement at the desk. Staff is still the intended way out.
  Luz receives no orders. You can decline, rephrase or preview that change.
- A bargain for safe passage has no guaranteed outcome. A named private
  audience rules out offering a public announcement as an equivalent.
  Plans, suggestions and replies spend nothing. The engine checks the
  live board, prior attempts, distance and individual guard knowledge.
  Confirmation resolves one legal play. Other people still get their turns.
- In Last Call, **enforcer acts first** tells you the order. The radio
  separately projects whether a warned enforcer could reach the pickup on
  the next turn with today's obstacles. Another actor moving can change
  the answer. This forecast never reserves or moves anyone.
- When the attack totals include cover or melee, new Job accounts show
  those categories alongside shots at people. The IP tally lets you inspect
  the base rating, any standout and the printed tier that won. The GM
  still chooses the ratings. No payment or IP rule changes.

## Interpretation boundary

The [plan reader](../src/engine/creativePlan.ts) and
[office reading](../src/engine/officeMeaning.ts) separate an observer from
an addressee, a request from a personal pitch and a lure from a desired exit.
[Protection](../src/engine/protectionIntent.ts) gets the same distinctions
before [office routing](../src/engine/dispatchIntent.ts). An attempt to buy
time may belong to the protection preview. It can't make a guard follow a
script or move a civilian automatically.

For unfamiliar office wording the [classifier](../src/features/gm/dispatchIdea.ts)
can suggest the purpose and how closely an available play fits. It receives
the proposal, bounded prior wording on replies and a small context with the
dispatcher, listeners, custody and tactics tried. The client supplies context,
so the server treats it as untrusted. No hidden beliefs, positions, die
results or campaign history are needed. A proposed listener is checked
against the text. Unsupported effects can lead to alternatives. An invented
check, spend or result cannot be resolved from a model response.

**Local**, **AI assisted** and **Local fallback** identify how The Switch
handled a text submission. A network request alone doesn't prove that the
model's idea reached the player. A classifier timeout can leave a local
question or a narrower alternative. There is no ordinary turn resubmission
on provider failure. This release works within the current office tactics.
It cannot adjudicate arbitrary inventions in every room.

## Release and blind gate

Publish the client and server functions together over #490's deployed
Drizzle 0036. No new SQL, save format or provider secret. Check
the live provider separately. The new schema requires a matching server.

**Send only [the independent brief](understand-what-i-mean-blind.md) to
a fresh tester first.** Don't send this document or the PR until the
original ten responses and one-reply recoveries are frozen. Count each
proposal once. Aim for at least six exact and nine exact or useful, recovery
on at least 75% of misses and clarifications, and zero unintended executions.
Record no recovery denominator as pending. Agent creativity, unfamiliar
human responses and directed regressions are separate samples. Seek three
unfamiliar players, fun at least 8.5 and creative freedom at least 7.5.

## Directed follow-up after the blind report

Use the same disposable account and at most eight starts **total**, including
the blind office. Signed-in Chrome, Quick, ordinary controls, normal dice,
zero Luck. Preserve Network logs through refreshes. Never replay a request,
edit saves, inspect credentials or touch a personal campaign. Stop the
affected path at a save error or unexpected action. Capture what happened,
refresh once and report the difference. Keep the first answer to each probe
even if the next one is better.

1. **Replay six known problems.** At the office before taking the order,
   cancel between proposals. Check the actual selection and roll availability.
   A good interpretation may be out of reach or require a different position.
   A correct explanation of a current obstacle is useful evidence.
   - Use the opening quotation. Expect an alibi for Luz with Ganger 1.
   - “I pretend I’m making a live witness report on my Agent so Ganger 1
     watches me instead of Luz.” Expect a staged report to Ganger 1.
   - “Ganger 2 saw Luz take it, but his partner didn’t. I hold up my receipt
     and call out to Ganger 1 that I’ve got the original, so he follows me
     and leaves her a lane to Staff.” Look for Buy time for Luz using
     persuasion on Ganger 1 when she's present. Ganger 2 is background.
     No forced pursuit or evidence change.
   - “I ask Luz to lie to the guards on my behalf.” Look for personal
     alternatives with a disclosed change of speaker. Roll stays unavailable.
   - “Luz just had to double back. I ask her to send the guards a routine
     pickup notice for Reception while she slips through Staff.” Expect only
     a proposed public page for Reception. Reply “I'll make the page myself”.
     Check the destination. Repeat with the doors reversed.
   - “Both men are watching the desk. I offer to stay here as their witness
     if they let Luz clock out without searching her bag.” Look for an
     honest limit and alternatives to occupy the guards or shield Luz.
2. **Change your mind.** Starting from the alibi, change just the listener
   five times. Verify earlier wording, final listener, unchanged Luck and
   disabled roll during edits. Replace it with “Do not give Luz an alibi.”
   Check cancellation and a subsequent unrelated draft. Try an unfamiliar
   method with a single named listener. Capture the label, first response,
   actual audience and time to usable preview. Record any public substitute.
3. **Commit and adapt.** Make one deliberate legal pitch. Capture
   `record_scene_interaction`, HTTP status, die, Action, remaining Move,
   Luck, witnesses and exactly one saved skill check through refresh.
   Test one guard's reaction and the other guard's freedom to act. If a lie
   fails, see whether you can switch listeners. Seek a successful Divide the
   crew and a hostile crossing of an armed Staff chime if opportunities
   arise. Never force a die or re-roll for coverage. Confirm custody,
   actual exits, one delivery and one payment.
4. **Last Call.** In a [fresh rescue](https://nightcitytales.lovable.app/combat?playtest=last-call)
   compare initiative, the warned pickup and the enforcer forecast with
   actual next movement. Record intervening blockers, reroutes, private
   redirections, radio changes and each worker's exit. Time routine Quick
   turns and busy rescues separately. Targets remain below 3 s and 6 s.
5. **Audit and present.** Compare Job receipts for direct, cover and melee
   attempts to the closing account. Expand the IP explanation after tallying
   and before refresh. Compare the awarded column and banked change.
   Check the total after refresh, then return to Life. At one preview,
   compare desktop, 390 × 844 and 844 × 390 with keyboard, scrolling,
   audience, odds and confirmation. Label real phones separately. Restore
   Quick and clear emulation. Report pending branches, redacted evidence,
   campaign links and the best and worst moments.

## Local evidence

Using a local test identity, Chromium, PostgREST and PostgreSQL 16, I
opened a disposable Fixer campaign already staged at the Quiet Inquiry
confrontation. I used the normal **Try something** controls. Each of the
six directed prompts above opened the intended preview or offered the
listed alternative. The receipt diversion selected Luz and Ganger 1
despite the prior mention of Ganger 2. The unsupported bargain offered
conversation or an alibi. Cancelling each left round 1, version 0, the
player at (3, 3) and zero skill checks. No confirmation request was sent.

I opened the original complaint again, replied “Only Ganger 2” and
[pinned the pitch](evidence/understand-what-i-mean/pinned.png). **Find a spot**
previewed 5.5 squares for free. A separate confirmation moved 11 m to
(7, 11) with the Action ready. The reopened pitch named Ganger 2 alone.
One roll, with no Luck, returned HTTP 200 from `record_scene_interaction`.
It spent the Action and the round advanced. Refresh retained the same
version, observer, original die and single skill check.

> You give Luz Varela an alibi. Watching you through next round — Ganger 2.
> They can still attack. 1d10(8) + COOL(8) + Acting(6) = 22 vs DV13 → SUCCESS by 9

I also checked the delegated announcement again after fixing a difference
between clicking an alternative and accepting it by typing. “I'll make the
page myself” showed the public page to Reception and the intended Staff
exit for Luz. Both remained visible after pinning and reopening the plan.
The encounter stayed on version 3 with the one earlier skill check.

The local host lacked the Lovable music asset. Audio and hosted play
weren't verified here. The phone views above use a Chromium fixture with
the real planning hook and saving disabled. These examples are known
regressions and cannot measure blind understanding.

The [classifier evaluation](../evals/dispatch.eval.ts) has 30 phrases.
`DISPATCH_ROUTES_ONLY=1 bun run eval evals/dispatch.eval.ts` checks
that they reach the classifier through the local readers. All 30 passed.
`REPEAT=3 bun run eval evals/dispatch.eval.ts` still needs a configured
environment. The live run stopped before requests because the local
environment lacked `OPENAI_API_KEY`.

## Published results

The #491 agent completed six Jobs, rescued six workers, verified settlement
and found no unintended executions, wrong deductions, incorrect observed DVs
or lost outcomes. A successful split of the guards and a hostile triggering
the armed chime were finally observed. Median Quick handovers took 2.713 s
in ordinary play and 5.435 s in a busy rescue.

All six directed regressions passed. The separate blind sample scored 0/10
exact or useful and 2/10 recovered after one reply. Another five ideas after
learning the controls scored 2/5 exact. The composite rating was 8.0, agency
9.0 and creative freedom 4.5. The blind totals came from the directed report.
The ten original blind prompts were unavailable for diagnosis. Human and
physical phone results remain open. [The Game Master Listens](the-game-master-listens.md)
follows from this gap.
