# Our Time two-perspective release

Use the combined working copy, `work/our-time-connected`. It contains the shared calendar, photobooth, diary, bookshelf, and tracker used by the existing public Pages repository. The original DS-calendar root is the earlier calendar project. Keep its files and the existing production database history in place.

## Implementation

- Deena signs into her pink scrapbook room. Sarim signs into his navy room with an original desk and De Bruyne No. 17 illustration. Both rooms use the same planner and data. The theme comes from the current Auth UUID’s matching administrator-managed profile. The existing calendar, recurring edits, Together tools, diary, bookshelf, and photobooth keep their existing entry points or appear in the room navigation.
- Our Memory Wall supports titled, dated cards, multiple uploads, captions, locations, frames, stickers, personal favorites, and a larger photo view. Either calendar member can add a card. The card author can edit or delete it. The Photobooth passes a reference to the existing strip and reuses its private photos. A Memory Wall deletion removes the card and favorites. Any wall-only objects become inaccessible to members once their references are gone. Original Photobooth objects keep their existing permissions. For physical cleanup of abandoned or removed uploads, an administrator can review unreferenced keys in the `wall/` namespace and remove them through the Supabase Storage API after confirming the metadata and allowing for interrupted uploads. Existing Storage overwrite/delete restrictions still apply to app users.
- Deena can record optional mood, energy, notes, comfort, symptoms, and sleep, review monthly history, and show the selected day’s check-in in her tracker. Check-in records have an owner-only policy and no sharing control. Comfort preferences are private until Deena shares each entry with Sarim. She can revoke each choice.
- The private tracker keeps period records, corrections, cycle settings, overrides, manual phase plans, and predictions. Sarim’s tracker is read-only and returns only the categories Deena selects. Historical sharing includes start/end dates. Notes stay private. Phase date estimates exclude recorded bleeding dates, which belong to the history category. Matching personal preferences appear ahead of phase-based ideas. Generic ideas work without cycle data. Our Little World shows the daily gesture, a remembered memory and favorite if available, unread count, upcoming shared events, and account-appropriate shortcuts.
- Little Letters has themed envelopes, inbox, sent and favorites, title search, and unread indicators. The recipient’s open action records the read time atomically. The sender can edit or delete an unopened letter. After opening, both accounts retain the delivered letter. Scheduling was left out of this release.

## Files changed

| Area | Files |
| --- | --- |
| App shell and existing integrations | `src/App.tsx`, `src/components/CalendarScene.tsx`, `src/components/ScenePieces.tsx`, `src/components/Bookshelf.tsx`, `src/components/Photobooth.tsx`, `src/components/PeriodTracker.tsx` |
| Room navigation and styling | `src/components/RoomArtwork.tsx`, `src/components/RelationshipDashboard.tsx`, `src/components/RelationshipDialog.tsx`, `src/components/relationship.css` |
| Features and persistence | `src/components/MemoryWall.tsx`, `src/components/DailyCheckIn.tsx`, `src/components/ComfortPreferences.tsx`, `src/components/LittleLetters.tsx`, `src/components/SharedCycle.tsx`, `src/hooks/useRelationshipData.ts`, `src/lib/relationship.ts`, `src/data/relationshipRepository.ts`, `src/data/database.ts`, `src/data/periodRepository.ts` |
| Verification | `src/App.test.tsx`, `src/components/PeriodTracker.test.tsx`, `src/data/relationshipDatabase.test.ts`, `src/lib/relationship.test.ts`, `qa/two-perspectives-browser.mjs` |
| Release | `scripts/prepare-github-source.mjs`, `TWO_PERSPECTIVES_RELEASE.md`, `GITHUB_PAGES.md`, `PERIOD_TRACKER.md`, and the two SQL files below |

## 1. Verify and export locally

From the combined working copy:

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run prepare:github
```

Keep the full path printed by the exporter. It includes safe source, source tests, the inline artwork, and the two public migrations. It excludes account-link SQL, project metadata, QA screenshots and mocks, environment files, and actual records or private media. Review the entire staged candidate, including artwork, before publishing.

## 2. Apply the approved migrations to the existing Supabase project

The new database changes live in:

1. `supabase/migrations/202612050001_cycle_consent.sql` restores owner-only raw cycle access, adds private sharing choices, and exposes a calendar-member-checked projection to Sarim.
2. `supabase/migrations/202612050002_relationship_features.sql` adds the Memory Wall, favorites, check-ins, comfort preferences, Little Letters, and Storage policy extensions.

Both migrations are transactional. They add schema and modify policies or authorization functions while preserving existing calendar and health rows. Both leave sensitive payloads outside Realtime. Apply the database changes before deploying the frontend. The currently published tracker was designed for two linked editors. The first migration closes that access even while the old frontend is still served, so Sarim’s old tracker may show an access error during the transition. Avoid rolling back the privacy migration as part of a frontend rollback.

Use the existing private linked working copy for migration history. The public export intentionally omits the previously applied private account-link migration. Confirm the linked project in your Supabase Dashboard. Run these read-only inspections from the combined working copy:

```powershell
npx.cmd --yes supabase@2 migration list --linked
npx.cmd --yes supabase@2 db push --linked --dry-run
```

If the checkout is unlinked, run `npx.cmd --yes supabase@2 link --project-ref '<existing-project-ref>'` using the ref shown for the confirmed project. Review the exact pending migrations. The published November 21 and November 22 migrations belong in the applied column. For this upgrade, the dry run should list only the two December 5 versions above, in order. If history differs, reconcile the private local checkout against the known applied history before proceeding. Leave production records and migration history intact. [Supabase migration guidance](https://supabase.com/docs/guides/deployment/database-migrations)

Confirm a private recovery checkpoint for database metadata and rows. Record existing Storage counts and confirm the bucket is private. After explicit approval for the production migration, run:

```powershell
npx.cmd --yes supabase@2 db push --linked
npx.cmd --yes supabase@2 migration list --linked
npx.cmd --yes supabase@2 db push --linked --dry-run
```

Confirm both new versions are applied and no migrations remain pending. The push already records the applied versions. Keep the applied SQL out of the Dashboard SQL editor. Before public rollout, test the release candidate against an approved test project or the approved updated backend with the checklist below.

## 3. Update the existing public GitHub repository after approval

Use a clean clone of the existing `main`. Replace the export placeholder with the reviewed directory printed in step 1. Use a new local directory for the clone.

```powershell
$exportPath = '<full-path-to-reviewed-github-pages-source-export>'
git clone https://github.com/sarimraza773/our-time.git our-time-release
Set-Location our-time-release
git switch -c codex/two-perspective-release
Get-ChildItem -LiteralPath $exportPath -Force | Copy-Item -Destination (Get-Location) -Recurse -Force
git add -- .
node scripts/check-public-source.mjs
git status --short
git diff --cached --stat
git diff --cached --check
npm.cmd ci
npm.cmd test
npm.cmd run build
```

Review the staged changes. After approval to publish, commit them with `git commit -m "Add Our Time two-perspective rooms"`, push with `git push -u origin codex/two-perspective-release`, and merge the reviewed changes to `main`. Preserve the existing Git history.

## 4. Deploy Pages after explicit deployment approval

1. In GitHub repository settings, verify Pages uses **GitHub Actions** and the `github-pages` environment allows `main`. Ensure Actions repository variables still contain the existing Supabase HTTPS URL and public publishable key (or public legacy anon key), as documented in [GITHUB_PAGES.md](GITHUB_PAGES.md).
2. Open **Actions → Test, build and deploy Our Time to Pages → Run workflow**, select `main`, and confirm the commit is the one reviewed. The workflow tests, builds, and uploads only the static `dist` artifact. [GitHub manual workflow documentation](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
3. Open [Our Time on GitHub Pages](https://sarimraza773.github.io/our-time/), sign in with each approved account, and verify the deployed version with the checklist below.

## Local verification

- The full suite passed 271 tests across 38 files. The SQL tests ran the public migrations under distinct Deena, Sarim, unrelated and anonymous PostgreSQL roles. They verified default privacy, revocation, write denial, phase calculation parity, participant-only letters, and authenticated Storage policies.
- The configured production build and the `/our-time/` static-path check passed. Vite reported a JavaScript chunk-size warning.
- Local Chrome used synthetic accounts and a mocked Supabase HTTP endpoint. Both rooms passed at 320, 390, 768, 1024, and 1440 pixels, including 50 panel checks. The browser run also exercised refresh identity, check-ins, shared preferences and cycle data, a two-photo upload and edit, Photobooth linking, and sending, opening by emulated touch, and favoriting a letter.

## Live acceptance still required

- Use separate browser profiles with the two real accounts. Verify the correct room and all existing features on reload. Confirm the timeline and overlapping events, add and remove a disposable colored event and recurring occurrence, and verify both sessions converge through existing Realtime. Check the diary, bookshelf, Photobooth, camera permission, and Together Strip with disposable content.
- Create and edit a disposable Memory Wall card, including multiple photos, and share a separate card from an existing disposable strip. Verify the second account can open and favorite the photo, only the author can edit or delete, and the removed wall-only photo cannot be downloaded by either participant. An unrelated signed-in session and anonymous session should get no private rows or Storage objects.
- Create a disposable daily check-in, check the monthly summary, and view it alongside the selected day in Deena’s Period Tracker. Verify Sarim receives no check-in fields, even after cycle sharing is on. Add a disposable comfort preference, share it, then revoke it. Check the support page and a direct authenticated request after revocation.
- Verify the tracker is initially private. With approved disposable data, test each consent category separately, including direct raw-entry/read/write denials for Sarim, projected read-only results, explicit revocation with a fresh request, and manual override behavior without changing actual history.
- Send a disposable Little Letter, open it as the recipient, refresh the sender’s Sent view, and verify private favorites and third-account denial. Delete unopened test letters as the sender. An opened letter is retained by design, so run full open/delete-fixture lifecycle checks in staging or use an authorized administrator to remove only clearly identified disposable rows.
- Check phone touch, camera and keyboard behavior on actual devices. Local responsive browser testing uses synthetic accounts and a mocked Supabase HTTP endpoint. SQL authorization runs separately under embedded PostgreSQL roles.

