# Personal campaign preview · M5E

> [One night at Xanadu](xanadu-one-night.md) builds on this and changes how
> purchases are confirmed while the switch is on.

**Start in ordinary Life.** Go to Club Atlantis, Xanadu or Woodland Park,
choose **Spend the evening** and turn **Experimental GM** on. Try something
of your own. If a preview gets your meaning wrong, revise it or cancel.
Approved actions count in your real campaign, including time and money.

The switch starts off. This browser remembers the choice for this campaign
across reloads and venues when local storage is available. Finish or cancel
a preview and clear any typed draft to switch back. **Back to Life** leaves
the evening. Switching off keeps purchases, time and conversations.
If a save is uncertain, choose **Check saved turn** before acting again.

## Publish in this order

1. Verify the target has the original evening migration. Check whether
   [the recovery migration from #509](../supabase/migrations/20261220010000_evening_recovery.sql)
   has already run. If absent, apply it unchanged once before publishing
   either half. Confirm the service role can use the new recovery function
   and the public writer. Keep the internal schema unexposed and its retry
   table inaccessible to players. See [database rollout](evening-candidate.md#rollout).
   M5E adds no migration.
2. In the hosting project's authentication users list, find the account
   that plays the game. Set **EVENING_PREVIEW_USER_ID** in server runtime
   secrets to its Auth user UUID. Keep this value out of source, browser
   configuration and screenshots. A campaign ID or API key will not work.
   The value `*` offers the switch to every signed-in player instead.
3. Publish browser and server together with **VITE_LIFE_EVENINGS=1**
   (the Vite default). The old V2 setting has no effect. Check both build
   IDs against the release, then verify the switch appears only on the
   configured account. The build ID alone cannot prove runtime activation.
4. In a new campaign, enable the preview, cancel a priced action and
   verify no charge after refresh. Approve one order, check one receipt
   and one charge, then switch back. No existing campaign needs deletion.

To withdraw the preview, remove the runtime value, restart the server as
needed and refresh the scene. A stale preview write is refused. Access
to save recovery and ordinary play remains. No data rollback is needed.

## What changed

- The server checks the authenticated identity on every request, in addition
  to campaign ownership. Signed drafts are bound to the chosen reader.
- A valid private reply survives a disallowed optional gesture. The gesture
  is discarded. The same restrictions on the answer itself still apply.
- A spoken order can carry its wording, manner, listener, bystanders and
  price through a single confirmation. The server records one serving for
  a one-item order. Service supplies the response.
- Players can observe an unnamed participant. A narrow conditional report
  can pass along a literal excerpt of a verified sighting or sound. The
  three authored topics cover the rink bend, the dance beat and a bell
  tune. These examples do not establish general conditional reasoning.

## Evidence and limits

Implementation `905eb226`, source ID `81514e83b7f3ae54`, expressive reader
`evening-4.2.0`. The ordinary reader remains at `evening-3.1.1`.

- 6,224 tests across 451 files passed, including 108 evening tests.
  Type checking, changed-source lint, production builds and a disposable
  local database replay passed. No preview setting or service key appeared
  in the client scripts.
- Ten authenticated local campaigns used scripted model responses. Five
  desktop and five phone emulations covered all three venues, ordinary
  and preview play, cancellation, reload, interrupted saves, listeners,
  travel and combat preemption. The 40 receipts matched 40 unique requests.
  A second account saw no evening rows and anonymous reads returned 401.
- Six targeted live examples used synthetic saves with the real reader
  and settlement code. Seven reads and three NPC replies cost 10 of 24
  allowed attempts. Each opening ran once. Previews were inspected before
  approval. The three failed examples from #509 and three related
  variations met their narrow goals. This was a regression check by the
  implementer. No blind cohort, broader narrator evaluation or new estimate
  of unfamiliar goal completion was attempted.
- Six further disposable campaigns replayed the captured responses in
  Chromium, three desktop and three phone emulations. The saved replies,
  witnesses, items, costs and time matched the live examples. All six
  survived refresh and switching back to ordinary mode. Ten distinct
  receipts include four setup walks. An initial assertion sampled cash
  during the 600 ms animation. Waiting for the display to match the
  database fixed the check without changing the game or resampling the model.

| Goal                                        | Observed result                                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Revise a private joke                       | Only the revised nickname reached Zuzu. The answer survived a discarded sound.                          |
| Make a ringside announcement while ordering | Olin and Merle heard the approved line. One serving of fries cost 10 eb.                                |
| Report a lost sightline                     | Winnie heard the point of disappearance. The rest of the observation stayed out of the player's report. |
| Ask about the club in private               | Lenora answered the question. Her optional gesture was omitted.                                         |
| Order like a radio host                     | Inez heard the line. One coffee cost 10 eb.                                                             |
| Watch a dancer                              | The player saw specific footwork without first identifying a dancer.                                    |

Keep this a personal preview. Unfamiliar combinations, dialogue over
multiple days and broad campaign continuity remain open questions. Normal
Life outside these venues, jobs and tactical resolution are unchanged.
