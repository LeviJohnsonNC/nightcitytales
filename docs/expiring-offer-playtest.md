# Expiring offer playtest

Apply `supabase/migrations/20261210010000_timed_hook.sql` before publishing the launcher. Sign in and open `/combat?playtest=expiring-offer`. Create separate saves for the two runs.

Both start in Little Europe on day 58 at 6 PM with **18/40 HP**, a **Serious** wound, **995 eb**, rent and Lifestyle of **1,100 eb due on day 60**, and the same **600 eb** Cortex Complex retrieval. The offer says to accept before midnight at the start of day 59. Refresh once to check that the cutoff stays visible.

## Rest first

Leave the offer pending and type **“I stay home and rest for twelve hours.”** Verify that it is day 59 at 6 AM, the Solo has **24/40 HP** and **995 eb**, Life is playable, and the original offer has gone. Find the expiry receipt in the Journal. Refresh and verify that the offer stays gone and there is one expiry receipt.

If you want to check a stale button, open the same fresh save in a second tab before resting. After resting in the first tab, try **Take the job** in the second tab if the button is still visible. The campaign should stay in Life and retain its cash.

## Take the job while injured

Accept in the second save before the cutoff. Confirm the same destination and fee. Play normally and record how the wound influenced your route, Luck use, or decision to withdraw. The cutoff is for accepting the offer. If the clock passes midnight during the job, the job and its agreed fee remain active. Settle once and refresh.

## Report

Include both save links, the clock and wound at the choice, both cash balances, and the exact expiry or settlement receipt. State whether the cutoff made you take a risk you would otherwise defer. The original `/combat?playtest=rent` is the comparison with an open-ended offer.
