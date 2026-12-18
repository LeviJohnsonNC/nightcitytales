# Blind playtest packet check

Use Python 3.10+ in the **game checkout being tested**. Keep the sheets outside Git.
A private draft folder contains only Office.md, Garage.md, Bargaining.md and
Conversation.md. Each sheet uses `HOLD_FOR_BUILD` twice, once in its Client and
Server line and once in the stop rule. Keep directed probes, coordinator notes,
playtest results and the reviewer worksheet elsewhere.

```sh
python3 tools/playtests/blind.py "$drafts"
# After verifying the intended deployed revision against both client and server
python3 tools/playtests/blind.py "$drafts" --build "$revision" --render "$new_folder"
python3 tools/playtests/blind.py "$new_folder" --build "$revision"
```

The checker validates the expected launcher, free review or ordinary turn,
required controls against the source, draft order, start and submission limits,
and some common crossovers between the sheets. The build argument is supplied
by the coordinator. Rendering only substitutes that ID in a new local directory.

**Before release**, inspect each sheet for leaked answers or ambiguous directions.
Rehearse the intended setup, response, reply and exit controls in a separate
authorized session. Check that free reviews have no side effects. Treat Say as
an ordinary Life turn that needs separate authorization. Stop on missing or
mismatched controls. A static check cannot establish runtime visibility, save
integrity, tester independence or deployment status. Give each fresh tester only
their assigned sheet and wait for all blind reports before any follow-up.
