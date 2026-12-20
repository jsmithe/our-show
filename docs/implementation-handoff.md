# Implementation handoff

See the [product vision](product-vision.md) for intent and the [README](../README.md) for setup and deployment.

## Architecture and behavior

- Next.js App Router, TypeScript, Node.js 24, Vercel Hobby. The original plain HTML/CSS/JavaScript GitHub Pages proof of concept is historical, not the current implementation baseline.
- Household, shared Shelf, stable viewer/title identities, per-viewer preferences and watch progress, and separate Tonight state remain browser-local. No accounts or cloud sync. Unknown preference is not dislike; adding a title does not imply liking it.
- The first-run **Add our shows** screen leads with TMDB TV search and offers manual TV entry, YouTube channel entry and backup restore. The footer allows an empty Shelf and switches to **Go to Tonight** with a saved count after the first add. Keep legacy starter IDs and artwork readable for existing households and backups.
- Search uses server-side credentials, timeouts, caching and best-effort request limits. Never expose tokens to clients.
- Existing households open Tonight directly. Shared fit takes precedence; completed shows remain eligible. Pass, undo, confirm and reopen do not mutate long-term preferences. Temporary decisions reset by local calendar day.
- Household service selection is optional: Netflix, Prime Video, Disney+, Hulu and Paramount+ (U.S.). Tonight and the confirmed pick display qualified TMDB/JustWatch subscription hints. Unknown availability remains eligible; provider matches do not alter order or eligibility. Search availability remains unknown. See [provider validation](research/streaming-availability-validation.md) for limitations and repeatable smoke test.
- New channels keep ordinary manual title records so older v2 clients can read and edit the household. The optional top-level `youtubeChannels` map associates stable title IDs with canonical YouTube URLs or `null` for name-only channels. Shelf link edits preserve viewer history and decisions. The reader still validates earlier inline channel records strictly.
- On restore, ignore malformed maps, removed titles and ineligible IDs. Normalize valid links and keep channels with unusable links as name-only entries. Without a map, older manual records appear as ordinary titles. Matching channel names or links prevent duplicate adds. TV titles have separate duplicate checks. Channels skip provider lookups and YouTube metadata requests.
- Preserve valid v1 records during v2 migration, and use explicit household backup/restore across origins. Do not automatically seed real households with demo data.
- Preserve the mobile-first layout and artwork swipe with accessible position announcements. Review prototype artwork rights before public release.

## Validation and next steps

Run the README's test, typecheck and build commands. Use deterministic fixtures and isolated browser storage. Test mobile onboarding, search and manual entry, viewer preferences, persistence, pass/undo/confirm/reopen, backup restore, and both Tonight action buttons on short viewports. Check availability failure and unknown states without affecting recommendations. The authenticated provider sample evidence is recorded in the validation report; it does not guarantee playback entitlement.

Couch test: start empty, gather a few familiar options, then try Tonight when the kids disagree. Observe whether an older option prompts recognition before the parent supplies a compromise. Record friction and whether a choice was made. Use findings to decide whether a dedicated compromise workflow is needed. Split-vote reminders, viewing fatigue, fairness/turn-taking, and separate new-show discovery remain exploratory; see the product vision.

## Historical design references

Source: [design issue #19](https://github.com/jsmithe/chatgpt-test/issues/19), [prototype PR #21](https://github.com/jsmithe/chatgpt-test/pull/21). These are reference material, not the current implementation baseline. Reminder timing and vote thresholds are exploratory, not requirements.

- [Tonight after a pass](mockups/puffin-rock-tonight.webp)
- [Split-vote reminder sheet](mockups/bluey-split-vote.webp)
- [Inline reminder](mockups/bluey-reminder.webp)
- Original illustrative catalog and artwork, legacy fixture, and mockups are historical design inputs. The prototype's reported 14 tests and Chromium walkthrough were not tests of this app.
