# Period Tracker — private records and selective sharing

The two-perspective upgrade uses Deena’s existing period tracker and its recorded history. Deena can manage the tracker from her room. Sarim’s room presents a read-only view of individually shared categories.

## Access and data ownership

- `cycle_tracker_owner_id()` derives ownership from the authenticated UUID and administrator-managed Deena profile. RLS protects each direct read and write to actual entries, settings, phase plans and prediction records. Existing validation and optimistic edit protections remain active.
- The read-only `read_shared_cycle` RPC checks Sarim’s profile and calendar link, then projects only the allowed fields. The choices start private for both existing and new data. Sharing history returns dates, and raw notes always stay with Deena. Sharing has no effect on check-ins.
- Deena can change these choices through **Manage cycle sharing**. Revocation and membership removal take effect on the next request. Sarim’s panel refreshes on open and window focus, with a manual refresh control. No health payload is published through the calendar topics.
- Deena can delete individual entries. Deleting all tracker data through the confirmation also clears the sharing choices.

## Dates and estimation

SQL `date` columns and `YYYY-MM-DD` strings preserve date-only information. Arithmetic uses a fixed UTC calculation zone; Today follows the planner’s Kuala Lumpur timezone. Cycle day 1 is the actual recorded start. Confirmed historical bleeding takes priority over predictions, and an ongoing entry stays open until an end is recorded.

Initial suggestions are a 28-day cycle, five-day period and 14-day luteal estimate, clearly labeled as defaults rather than personal measurements. History mode withholds a forecast until three period starts exist. Manual mode is explicit. History uses the median of the latest six intervals; a range over seven days adds uncertainty. Those are product heuristics, not validated medical thresholds. A blank optional luteal input uses the stated 14-day suggestion.

The displayed ovulation window is a three-day calendar estimate around the next forecast minus the configured luteal estimate, **not a validated fertile window**. Incompatible boundaries remain uncertain. The displayed post-bleeding follicular segment is part of the broader biological follicular phase. A passed/missed forecast does not log bleeding or reset cycle day. New actual starts reanchor predictions; stale forecast overrides are ignored. Resetting an override never changes actual history.

Calendar estimates cannot confirm ovulation, pregnancy, biological phase or safe contraceptive days. See [NHS cycle information](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/).

## Additive migrations

| Version | Purpose |
| --- | --- |
| `202611220001_custom_event_colors.sql` | Extends existing color constraints to include hex values. |
| `202611220002_private_period_tracker.sql` | Creates the original tables, date validation and owner-only policies. |
| `202611220003_shared_period_tracker.sql` | Resolves the common owner and replaces owner-only policies with linked Deena/Sarim editor access; adds shared-tracker deletion RPC. |
| `202611220004_phase_plans_and_predictions.sql` | Adds manual phase plans, saved automatic predictions, configurable future phase durations, confirm/dismiss RPCs and reconciliation triggers. |
| `202612050001_cycle_consent.sql` | Restores owner-only raw tracker access and adds individually authorized summary fields. |
| `202612050002_relationship_features.sql` | Adds the owner-only check-in and comfort preference tables used alongside the tracker. |

The December upgrade preserves the previous migration files and recorded data. The newer access policy supersedes the November linked-editor policy.

## Release and acceptance

Follow the [two-perspective release checklist](TWO_PERSPECTIVES_RELEASE.md) for migration, publication, and real-account testing. Embedded PostgreSQL exercises consent defaults, category projection, revocation, direct raw read/write denial, and calculation parity. Real hosted API behavior, real account sign-in, and physical-device behavior require separate acceptance.


## Manually setting all four phases

**Set phases** opens a date-only editor for Menstruation, Follicular, Ovulation and Luteal. Each phase has a day count, start date and end date. Changing a duration shifts later phases; editing a date updates its day count. Plans must include all four phases in order, without overlaps, and fit within 120 days. Gaps are allowed for uncertain days. The first phase begins on the selected cycle start. Saved cycles can be reopened from the saved-plan selector, updated or removed after confirmation.

Plans are stored separately from actual bleeding. Dashboard, month inspection and timeline use this priority: actual recorded bleeding, manually set phase dates, an active automatic predicted period, then calendar estimates. Manually set ovulation dates remain **Manually set**, never biologically confirmed. Ending an open actual period may be necessary before a different phase can appear today.

**Use these durations for future cycles** stores all four inclusive day counts, sets a manual cycle length equal to their sum and uses menstruation duration for forecasts. Gaps between exact phase dates are not counted in that future duration total. This resets the next-period override. Cycle settings can reset future phase durations or change back to history; exact saved plans remain available. Custom future cycles require a 10–120-day total and a 1–30-day menstruation segment. These input limits are product validation, not a claim about biological normality.

## Automatic logging after three recorded starts

The requested threshold is **three actual recorded period starts**, including a third period that is still ongoing. Phase plans, notes, setting changes and forecasts do not count as starts. Automatic logging is enabled by default once that threshold is reached and can be paused in Cycle settings.

A separate `cycle_predictions` row is saved for the next expected period. For example, three actual starts on Jan 1, Jan 29 and Feb 26 produce a March 26 forecast for a 28-day estimate. It appears as **Predicted · Upcoming**, then **Predicted · Expected in progress** when its expected dates arrive. Because the date range is stored ahead of time, this display transition needs neither an open browser nor a background cron task. Reconciliation runs on actual-record/settings writes and Deena’s authenticated refresh. No scheduled external automation or health notification is created.

The system keeps one forecast per latest actual-cycle anchor. It does not endlessly manufacture periods after an unconfirmed prediction and does not use predictions to train the cycle estimate. The next forecast follows a new actual start. Repeated refreshes leave one forecast per actual-cycle anchor. Pausing, correcting actual records, changing a forecast or removing a cycle supersedes relevant automatic logs rather than rewriting confirmed history. A dismissed forecast stays dismissed unless its predicted date is explicitly changed.

**Confirm / correct bleeding dates** requires an explicit action and actual dates no later than Today. Confirmation atomically creates a real period entry and links the original prediction to it. Future end dates are not prefilled as actual bleeding. **Did not happen / Dismiss** changes only the forecast. Unconfirmed automatic rows never create actual `period_entries`, reset the actual history or establish ovulation, pregnancy or contraception safety.

## New schema and access details

`cycle_phase_plans` stores one JSON date plan per cycle start. `cycle_predictions` stores predicted/dismissed/confirmed/superseded logs with a link to the actual record only after confirmation. Both use the server-resolved owner for RLS. Deena can read the tables and use the owner-resolving write RPCs. Clients cannot directly forge a prediction's confirmed status, supply a target owner, or call the internal reconciler. Phase writes and forecast actions reject stale server timestamps. Plan validation, three-start eligibility, date/overlap checks and atomic confirmation run in PostgreSQL. Delete all removes phase plans and predicted logs as well as actual entries/settings.

`202611220004` is additive and does not alter previous migration files, replay prior SQL or create actual health entries during migration. Before it is installed, the frontend keeps existing logging/settings available and disables the new controls with a schema-update message. Production application still requires separate approval. Embedded SQL/SDK/UI tests validate the new paths; live authenticated two-account and physical-device acceptance remain separate.


### November 22 release history

The phase-planning migration `202611220004` was applied after explicit approval, following a dry-run that listed only that version. Existing actual records were not populated or changed by the migration. The full local suite passed 257 tests, including the three-start threshold, idempotency, manual phase dates, corrected confirmation, stale writes, anonymous/outsider denial and compatibility while schema updates are pending. Live real-account and physical-device acceptance remains unverified.
