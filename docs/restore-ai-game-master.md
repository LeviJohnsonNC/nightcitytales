# Restore the AI Game Master

> Written about the older fight board, which was taken out in December 2026 with its `/combat`
> page ([what replaced it](skirmish.md)). The code is in the history of this repository.

**Testing blind?** Read only the [independent brief](understand-what-i-mean-blind.md)
until the first reports are frozen. Use separate testers for Quiet Inquiry
and Last Call. Keep the directed examples below out of both conversations.

## What happened on #494

In the office, two of ten unfamiliar ideas earned useful alternatives.
In the garage all ten missed. No exact first reading or confirmed AI-assisted
review appeared in either sample. The directed run captured eight HTTP 200
responses whose contents were much less encouraging.

- The general reader reported a provider rejection three times. The previous
  adapter requested JSON mode without forwarding the schema. The scene prompt
  didn't explicitly ask for JSON, a problem for that mode.
- Four office calls ended with a generic failure. The scene schema required
  a fifth field. The prompt example omitted it. The hosted responses didn't
  establish which validation step failed.
- Protection received participant data with an unknown method. This can be a
  legitimate correction to an existing review. The game still needs to check
  that the proposed edit follows from what the player actually said.

A Warehouse request to talk the guard out of fighting reached the ordinary GM
turn instead. It wrote a Journal entry and left a required check. Normal GM
narration working says very little about whether the three review paths work.
No one should use the old diagnostic campaign to test a clean player turn.
The public appeal control worked in three settings. All four completed Jobs
paid correctly.

## What changed

**Review for free** and Enter can open a preview, show a clarification or
stage an order. Neither can submit a normal turn. A player can still send
an order with **Use normal turn…** then **Confirm normal turn**. Read the
quoted order first. Going back lets you change it. A changed encounter
version replaces the composer. The dedicated board controls retain their
own confirmation and cost rules. Free means no in-game cost. Model calls
still use the server's normal account limits and provider credits.

The three readers request strict JSON schemas through the server. Each
proposed reading is checked again against the player's wording, the public
roster and the engine. A model cannot supply dice, costs, game commands or
new scene facts. Local decisions stay local. An assisted label means the
game accepted a model interpretation. A fallback includes a short reason
such as a rejected request, invalid response or unmatched method. No raw
provider error, secret, campaign log or account ID belongs in the diagnosis.

Scout reports the actual endpoints of each sightline and any blocking
object. Pickup visibility counts squares screened from all standing opponents
at this moment. It cannot predict every later position. Asking to create
cover can lead to a protective position preview. This build doesn't add
movable scenery, a vehicle, a ceasefire, a cash transfer or a new ally.
The player chooses whether a proposed alternative is acceptable.

Earlier wording stays in the current conversation. **Restore previous review**
steps back through up to six drafts. A failed protective amendment holds the
prior selections and disables commitment until the player restores or resolves
the draft. Closing a review or refreshing can discard drafts. Committed rolls
and campaign state never participate in undo.

## Release checks

Publish the client and server functions together. No SQL or new secret.
For provider verification, run the following in a checkout with the server
key configured and the published GM model selected. It makes paid requests.

```sh
REPEAT=3 npm run eval -- evals/scene.eval.ts evals/dispatch.eval.ts evals/protection.eval.ts
```

The offline routing run with `DISPATCH_ROUTES_ONLY=1` covers only the scene
and dispatch eval files. Transport tests inspect real SDK requests with
simulated replies. The 20 proposals and 20 corrections in
`src/engine/__tests__/proposals494.ts` are regression material. Passing their
safety checks cannot establish creativity scores or model availability.

### Directed pass after the blind tests

Use disposable signed-in campaigns, normal dice, Quick playback and no Luck.
Keep the original results unchanged. Capture the first proposal, response,
selected roles, source and reason, request duration, and sanitized application
result if available. Exclude tokens, headers and private account details.
Record round, positions, HP, Action, Move, custody, Luck, cash, Journal count
and any mandatory prompt before, after and on refresh. Cancel previews.
Stop the affected path on an unexpected write, confirmation or required roll.

1. In a new [Warehouse](https://nightcitytales.lovable.app/combat?playtest=warehouse)
   fight, use Try something. Enter “I ask the depot guard to walk away from
   this fight and go home in one piece.” Expect a free private request.
   No group appeal selected, narration, Journal write or check. Revise to
   “Check my line of sight instead”, restore, close and refresh. Type a direct
   pickup order. Back out at confirmation. Try **Use normal turn…** and back
   out again. Compare every value with the starting state.
2. Probe each reader in the original disposable settings. Use ordinary
   review controls. No roll is necessary. Save each response before moving on.

   | Reader     | Where and what to enter                                                                                             | What to inspect                                                                                                       |
   | ---------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
   | General    | Last Call, Try something. “How about a patch of shade for Ren on that final stretch?”                               | Who benefits, limits on altering the scene, current sightlines and whether any suggested alternative serves that goal |
   | Protection | Last Call, Protect someone. “I belt out a show tune at the enforcer while Kit gets clear”                           | Acting, enforcer and Kit. Change only the worker, then only the listener. Check Restore.                              |
   | Office     | Quiet Inquiry, The Switch. “I drone on to Ganger 1 about last decade’s tax codes until he stops checking the desk.” | Preserve the method and listener. A compromise must be explicit. Change the listener without losing the purpose.      |

   Look for at least one **AI assisted** review per reader. A local result
   can be useful but leaves that provider check open. Try one novel paraphrase
   if necessary. Report the actual fallback category. Never count HTTP 200
   alone as success. If provider failures recur, preserve the evidence and
   continue only the local safety and gameplay checks.

3. In the garage ask which workers the lookout can see in the glass. Compare
   each named pair to the board. Ask to tip a counter over for Ren. Check
   the explanation and preview, then cancel. Ask about another way out.
   Compare the current screened squares with the marked pickups. No new
   object, route, crew signal, movement or Action should appear.
4. In the office ask for a temporary pause with the paper left in place.
   Check that nobody takes it. Ask the guards to join forces against their
   employer. Narrow the audience to just one guard. No automatic change to
   distrust between guards, no silent public audience. Restore and cancel.
5. Recheck the [public appeal and follow-through](open-ended-combat.md#walk-away)
   in a suitable fight, including a committed Action, refresh and individual
   Morale decisions. Audit the rescue, evidence custody, peaceful route,
   payments, IP and return to Life where reached. Leave unobserved dice
   branches pending. Repeat a long revision at 390 × 844 and 844 × 390.
   Verify the close button, reply box, restored choices and confirmation are
   reachable. Report physical-device and independent human results separately.
